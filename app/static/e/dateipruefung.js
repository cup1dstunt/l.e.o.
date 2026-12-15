// Formatprüfung für Galerie-Abgaben (PDF, PPTX, ODP, DOCX, JPG, PNG). Reines Browser-JavaScript, damit die
// statische Schülerseite (/m/) und die Lehrkraft-App dieselbe Logik nutzen. Kein Virenscanner: geprüft wird nur die
// äußere Struktur (Signatur, Container, Pflichtteile, Rahmen, Längen, Abschluss), nicht ob Inhalte schadfrei sind.
// Keine Allokation anhand von Dateiangaben, keine Ausführung von Inhalten. Bilder werden nie konvertiert.
// ODP und DOCX: ZIP mit zentralem Verzeichnis, passenden Pflichtteilen und ohne Makros, ActiveX, Skripte oder
// eingebettete OLE-Objekte. Der Inhalt der XML-Teile wird nicht ausgeführt und nicht entpackt (außer der
// ODP-Pflichtteil `mimetype`, der unkomprimiert und exakt benannt sein muss).

export const MAX_GALERIE_BYTES = 10 * 1024 * 1024;
const ODP_MIME = 'application/vnd.oasis.opendocument.presentation';

/**
 * Kanonischer Typ aus dem Dateinamen. .jpeg und .JPG werden zu 'jpg', .PNG zu 'png'.
 * @param {string} dateiname
 * @returns {'pdf' | 'pptx' | 'odp' | 'docx' | 'jpg' | 'png' | null}
 */
export function galerieTyp(dateiname) {
  const s = String(dateiname ?? '');
  const i = s.lastIndexOf('.');
  if (i < 0) return null;
  const endung = s.slice(i + 1).toLowerCase();
  if (endung === 'pdf') return 'pdf';
  if (endung === 'pptx') return 'pptx';
  if (endung === 'odp') return 'odp';
  if (endung === 'docx') return 'docx';
  if (endung === 'jpg' || endung === 'jpeg') return 'jpg';
  if (endung === 'png') return 'png';
  return null;
}

/**
 * Prüft die Struktur einer einzelnen Galerie-Datei. `daten` darf ein Uint8Array-Ausschnitt mit Offset sein.
 * @param {Uint8Array} daten
 * @param {string} typ
 * @returns {boolean}
 */
export function galerieFormat(daten, typ) {
  if (!(daten instanceof Uint8Array) || !daten.length || daten.length > MAX_GALERIE_BYTES) return false;
  if (typ === 'pdf') return pdfOk(daten);
  if (typ === 'pptx') return pptxOk(daten);
  if (typ === 'odp') return odpOk(daten);
  if (typ === 'docx') return docxOk(daten);
  if (typ === 'png') return pngOk(daten);
  if (typ === 'jpg') return jpegOk(daten);
  return false;
}

/** @param {Uint8Array} d */
function pdfOk(d) {
  const lesen = (/** @type {Uint8Array} */ teil) => new TextDecoder().decode(teil);
  return lesen(d.subarray(0, 5)) === '%PDF-' && lesen(d.subarray(d.length > 1024 ? d.length - 1024 : 0)).includes('%%EOF');
}

/**
 * @typedef {{ name: string, methode: number, komprimiert: number, unkomprimiert: number, flags: number, offset: number, datenStart: number }} ZipEintrag
 * @typedef {{ eintraege: Map<string, ZipEintrag> }} ZipInhalt
 */

const ZIP_VERBOTEN = /vbaProject|activeX|(^|\/)\.\.(\/|$)|^\/|\\|(^|\/)(Basic|Scripts|customUI|embeddings)(\/|$)|(^|\/)Object( \d+)?(\/|$)|(^|\/)ObjectReplacements(\/|$)/i;

/**
 * Liest nur das zentrale Verzeichnis und prüft die äußeren Grenzen. Entpackt nichts und legt keine Puffer anhand
 * von Größenangaben an. Liefert die Einträge oder null bei beschädigter Struktur.
 * @param {Uint8Array} d
 * @returns {ZipInhalt | null}
 */
function zipOeffnen(d) {
  const lesen = (/** @type {Uint8Array} */ teil) => new TextDecoder().decode(teil);
  const v = new DataView(d.buffer, d.byteOffset, d.byteLength);
  if (d.length < 22 || v.getUint32(0, true) !== 0x04034b50) return null;
  for (let ende = d.length - 22; ende >= Math.max(0, d.length - 65557); ende--) {
    if (v.getUint32(ende, true) !== 0x06054b50 || ende + 22 + v.getUint16(ende + 20, true) !== d.length) continue;
    const anzahl = v.getUint16(ende + 10, true);
    const cdGroesse = v.getUint32(ende + 12, true);
    const cdStart = v.getUint32(ende + 16, true);
    if (cdStart > ende || cdStart + cdGroesse !== ende) return null;
    let pos = cdStart;
    const eintraege = new Map();
    for (let n = anzahl; n > 0; n--) {
      if (pos + 46 > ende || v.getUint32(pos, true) !== 0x02014b50) return null;
      const flags = v.getUint16(pos + 8, true);
      const methode = v.getUint16(pos + 10, true);
      const komprimiert = v.getUint32(pos + 20, true);
      const unkomprimiert = v.getUint32(pos + 24, true);
      const laenge = v.getUint16(pos + 28, true);
      const extra = v.getUint16(pos + 30, true) + v.getUint16(pos + 32, true);
      const offset = v.getUint32(pos + 42, true);
      if (pos + 46 + laenge + extra > ende) return null;
      if (flags & 1) return null; // verschlüsselte ZIP-Einträge werden nicht unterstützt
      if (methode !== 0 && methode !== 8) return null;
      const name = lesen(d.subarray(pos + 46, pos + 46 + laenge));
      if (name.includes('\0') || ZIP_VERBOTEN.test(name) || eintraege.has(name)) return null;
      if (offset + 30 > cdStart || v.getUint32(offset, true) !== 0x04034b50) return null;
      const lName = v.getUint16(offset + 26, true);
      const lExtra = v.getUint16(offset + 28, true);
      if (offset + 30 + lName + lExtra > cdStart) return null;
      if (v.getUint16(offset + 8, true) !== methode) return null;
      if (lesen(d.subarray(offset + 30, offset + 30 + lName)) !== name) return null;
      if (offset + 30 + lName + lExtra + komprimiert > cdStart) return null;
      if (!(flags & 8)) {
        if (v.getUint32(offset + 18, true) !== komprimiert || v.getUint32(offset + 22, true) !== unkomprimiert) return null;
      }
      eintraege.set(name, { name, methode, komprimiert, unkomprimiert, flags, offset, datenStart: offset + 30 + lName + lExtra });
      pos += 46 + laenge + extra;
    }
    if (pos !== ende) return null;
    return { eintraege };
  }
  return null;
}

/** @param {ZipInhalt} z @param {string} name */
function zipHatAlle(z, name) {
  return z.eintraege.has(name);
}

/** @param {ZipInhalt} z @param {string} name */
function zipHatInhalt(z, name) {
  const e = z.eintraege.get(name);
  return !!e && e.unkomprimiert > 0;
}

/** @param {Uint8Array} d @param {ZipInhalt} z @param {string} name */
function zipStoredBytes(d, z, name) {
  const e = z.eintraege.get(name);
  if (!e || e.methode !== 0 || e.komprimiert !== e.unkomprimiert || e.unkomprimiert > 100) return null;
  if (e.datenStart + e.komprimiert > d.length) return null;
  return d.subarray(e.datenStart, e.datenStart + e.komprimiert);
}

/** @param {Uint8Array} d */
function pptxOk(d) {
  const z = zipOeffnen(d);
  if (!z) return false;
  return ['[Content_Types].xml', 'ppt/presentation.xml', 'ppt/slides/slide1.xml'].every((name) => zipHatAlle(z, name));
}

/** @param {Uint8Array} d */
function odpOk(d) {
  const z = zipOeffnen(d);
  if (!z) return false;
  if (!['META-INF/manifest.xml', 'content.xml', 'styles.xml'].every((name) => zipHatInhalt(z, name))) return false;
  const mime = z.eintraege.get('mimetype');
  if (!mime || mime.offset !== 0) return false;
  const bytes = zipStoredBytes(d, z, 'mimetype');
  if (!bytes) return false;
  return new TextDecoder().decode(bytes) === ODP_MIME;
}

/** @param {Uint8Array} d */
function docxOk(d) {
  const z = zipOeffnen(d);
  if (!z) return false;
  return ['[Content_Types].xml', '_rels/.rels', 'word/document.xml'].every((name) => zipHatInhalt(z, name));
}

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const PNG_CRC = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  PNG_CRC[n] = c >>> 0;
}
/** @param {Uint8Array} d @param {number} von @param {number} bis */
function pngCrc(d, von, bis) {
  let c = 0xffffffff;
  for (let i = von; i < bis; i++) c = PNG_CRC[(c ^ d[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** @param {Uint8Array} d */
function pngOk(d) {
  if (d.length < 8 + 25 + 12) return false;
  for (let i = 0; i < 8; i++) if (d[i] !== PNG_SIG[i]) return false;
  const dv = new DataView(d.buffer, d.byteOffset, d.byteLength);
  let pos = 8, ihdr = false, idat = 0, iend = false;
  while (pos + 12 <= d.length) {
    const laenge = dv.getUint32(pos, false);
    if (laenge > 0x7fffffff || pos + 12 + laenge > d.length) return false;
    for (let k = 4; k < 8; k++) {
      const c = d[pos + k];
      if (!((c >= 65 && c <= 90) || (c >= 97 && c <= 122))) return false;
    }
    const name = String.fromCharCode(d[pos + 4], d[pos + 5], d[pos + 6], d[pos + 7]);
    const datenEnde = pos + 8 + laenge;
    if (pngCrc(d, pos + 4, datenEnde) !== dv.getUint32(datenEnde, false)) return false;
    if (!ihdr) {
      if (name !== 'IHDR' || laenge !== 13) return false;
      const w = dv.getUint32(pos + 8, false), h = dv.getUint32(pos + 12, false);
      if (!w || !h || w > 0x7fffffff || h > 0x7fffffff) return false;
      const bit = d[pos + 16], farbe = d[pos + 17], komp = d[pos + 18], filter = d[pos + 19], inter = d[pos + 20];
      const erlaubt = farbe === 0 ? [1, 2, 4, 8, 16] : farbe === 2 ? [8, 16] : farbe === 3 ? [1, 2, 4, 8] : farbe === 4 ? [8, 16] : farbe === 6 ? [8, 16] : [];
      if (!erlaubt.includes(bit) || komp !== 0 || filter !== 0 || (inter !== 0 && inter !== 1)) return false;
      ihdr = true;
    } else if (name === 'IHDR') return false;
    if (name === 'IDAT') idat += laenge;
    if (name === 'IEND') {
      if (laenge !== 0) return false;
      iend = true;
      pos += 12;
      break;
    }
    pos += 12 + laenge;
  }
  return ihdr && idat > 0 && iend && pos === d.length;
}

/** @param {Uint8Array} d */
function jpegOk(d) {
  const len = d.length;
  if (len < 4 || d[0] !== 0xff || d[1] !== 0xd8) return false;
  let pos = 2, rahmen = false, scan = false, bilddaten = 0;
  while (pos < len) {
    if (d[pos] !== 0xff) return false;
    while (pos < len && d[pos] === 0xff) pos++;
    if (pos >= len) return false;
    const marker = d[pos++];
    if (marker === 0x00 || marker === 0xd8) return false;
    // Das Bild endet mit EOI. Weitere Bytes dahinter werden abgelehnt, sonst lässt sich ein
    // beliebiger Anhang (HTML, ZIP, Skript) an ein gültiges Foto hängen. PNG prüft dasselbe
    // (IEND muss am Dateiende liegen).
    if (marker === 0xd9) return pos === len && rahmen && scan && bilddaten > 0;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (pos + 2 > len) return false;
    const segLen = (d[pos] << 8) | d[pos + 1];
    if (segLen < 2 || pos + segLen > len) return false;
    const istSof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (istSof) {
      if (segLen < 8) return false;
      const teile = d[pos + 7];
      if (!teile || segLen !== 8 + 3 * teile) return false;
      const h = (d[pos + 3] << 8) | d[pos + 4];
      const w = (d[pos + 5] << 8) | d[pos + 6];
      if (!h || !w) return false;
      rahmen = true;
      pos += segLen;
    } else if (marker === 0xda) {
      if (!rahmen) return false;
      const teile = d[pos + 2];
      if (!teile || segLen !== 6 + 2 * teile) return false;
      scan = true;
      pos += segLen;
      let weiter = false;
      while (pos < len) {
        if (d[pos] !== 0xff) { bilddaten++; pos++; continue; }
        let q = pos + 1;
        while (q < len && d[q] === 0xff) q++;
        if (q >= len) return false;
        const m = d[q];
        if (m === 0x00) { pos = q + 1; continue; }
        if (m >= 0xd0 && m <= 0xd7) { pos = q + 1; continue; }
        if (m === 0xd9) return q + 1 === len && rahmen && scan && bilddaten > 0;
        pos = q - 1;
        weiter = true;
        break;
      }
      if (!weiter && pos >= len) return false;
    } else {
      pos += segLen;
    }
  }
  return false;
}
