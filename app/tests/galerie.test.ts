// Galerie-Dateien: Formatprüfung, Typen, Beschriftung und gleiche Logik
// in Lehrkraft-App (src/lib/mitmachen.ts) und statischer Schülerseite (static/e/dateipruefung.js).
// Testbilder: tests/testbilder/klein.png und klein.jpg, selbst erzeugt (2×2 Pixel, keine personenbezogenen Daten).
// Testdateien: tests/testdateien/klein.docx und klein.odp, minimale gültige Container ohne echte Daten.
// Aufruf: npm test
import { readFileSync } from 'node:fs';
import { galerieFormat as appFormat, galerieTyp as appTyp, MAX_GALERIE_BYTES, wertSaeubern } from '../src/lib/mitmachen.ts';
import { zipSchreiben } from '../src/lib/zip.ts';
// @ts-ignore – reines Browser-Modul der Schülerseite
import * as schueler from '../static/e/dateipruefung.js';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

const png = new Uint8Array(readFileSync(new URL('./testbilder/klein.png', import.meta.url)));
const jpg = new Uint8Array(readFileSync(new URL('./testbilder/klein.jpg', import.meta.url)));
const odp = new Uint8Array(readFileSync(new URL('./testdateien/klein.odp', import.meta.url)));
const docx = new Uint8Array(readFileSync(new URL('./testdateien/klein.docx', import.meta.url)));

// ---------- Dateiendungen und kanonische Typen ----------
const typen: [string, string | null][] = [
  ['plakat.PNG', 'png'], ['foto.jpg', 'jpg'], ['foto.JPG', 'jpg'], ['foto.JPEG', 'jpg'], ['foto.Jpeg', 'jpg'],
  ['bericht.pdf', 'pdf'], ['folien.PPTX', 'pptx'], ['folien.ODP', 'odp'], ['brief.DOCX', 'docx'],
  ['brief.docx', 'docx'], ['makro.docm', null], ['bild.gif', null], ['notiz.txt', null], ['ohne-endung', null],
  ['foto.jpg.html', null]
];
for (const [name, soll] of typen) {
  gleich('Typ App ' + name, appTyp(name), soll);
  gleich('Typ Schüler ' + name, schueler.galerieTyp(name), soll);
}

// ---------- Gültige Bilder und Formatbindung ----------
const faelle: [string, Uint8Array, string, boolean][] = [
  ['PNG gültig', png, 'png', true],
  ['JPG gültig', jpg, 'jpg', true],
  ['PNG als JPG abgelehnt', png, 'jpg', false],
  ['JPG als PNG abgelehnt', jpg, 'png', false],
  ['PNG als PDF abgelehnt', png, 'pdf', false],
  ['PNG als PPTX abgelehnt', png, 'pptx', false],
  ['JPG als PDF abgelehnt', jpg, 'pdf', false],
  ['JPG als PPTX abgelehnt', jpg, 'pptx', false],
  ['leer PNG', new Uint8Array(0), 'png', false],
  ['leer JPG', new Uint8Array(0), 'jpg', false],
  ['abgeschnitten PNG', png.slice(0, png.length - 1), 'png', false],
  ['abgeschnitten PNG 20', png.slice(0, png.length - 20), 'png', false],
  ['abgeschnitten JPG Ende', jpg.slice(0, jpg.length - 2), 'jpg', false],
  ['abgeschnitten JPG Mitte', jpg.slice(0, 100), 'jpg', false],
  ['HTML als PNG', new TextEncoder().encode('<html><script>alert(1)</script></html>'), 'png', false],
  ['HTML als JPG', new TextEncoder().encode('<!doctype html><p>x</p>'), 'jpg', false],
  ['SVG als PNG', new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><rect/></svg>'), 'png', false],
  ['PDF als PNG', new TextEncoder().encode('%PDF-1.4\n%%EOF'), 'png', false],
  ['PDF als JPG', new TextEncoder().encode('%PDF-1.4\n%%EOF'), 'jpg', false],
  ['ODP gültig', odp, 'odp', true],
  ['DOCX gültig', docx, 'docx', true],
  ['ODP als DOCX abgelehnt', odp, 'docx', false],
  ['DOCX als ODP abgelehnt', docx, 'odp', false],
  ['ODP als PPTX abgelehnt', odp, 'pptx', false],
  ['DOCX als PPTX abgelehnt', docx, 'pptx', false],
  ['ODP als PDF abgelehnt', odp, 'pdf', false],
  ['DOCX als PDF abgelehnt', docx, 'pdf', false],
  ['PDF als ODP abgelehnt', new TextEncoder().encode('%PDF-1.4\n%%EOF'), 'odp', false],
  ['PDF als DOCX abgelehnt', new TextEncoder().encode('%PDF-1.4\n%%EOF'), 'docx', false],
  ['PNG als ODP abgelehnt', png, 'odp', false],
  ['JPG als DOCX abgelehnt', jpg, 'docx', false]
];
for (const [name, daten, typ, soll] of faelle) {
  gleich('App ' + name, appFormat(daten, typ), soll);
  gleich('Schüler ' + name, schueler.galerieFormat(daten, typ), soll);
  gleich('gleich App/Schüler ' + name, appFormat(daten, typ), schueler.galerieFormat(daten, typ));
}

// ---------- PNG-Struktur: Längen, IHDR, Prüfsummen, Abschluss ----------
/** Offset des Längenfelds eines PNG-Chunks. */
function pngChunk(b: Uint8Array, name: string) {
  let pos = 8;
  while (pos + 12 <= b.length) {
    const len = ((b[pos] << 24) | (b[pos + 1] << 16) | (b[pos + 2] << 8) | b[pos + 3]) >>> 0;
    if (String.fromCharCode(b[pos + 4], b[pos + 5], b[pos + 6], b[pos + 7]) === name) return pos;
    pos += 12 + len;
  }
  throw new Error('Chunk fehlt: ' + name);
}
const pngDefekt = (name: string, f: (b: Uint8Array) => Uint8Array, soll: boolean) => {
  const b = f(png.slice());
  gleich('PNG ' + name + ' App', appFormat(b, 'png'), soll);
  gleich('PNG ' + name + ' Schüler', schueler.galerieFormat(b, 'png'), soll);
};
pngDefekt('IHDR-Länge zu groß', (b) => { b[11] = 0x7f; return b; }, false);
pngDefekt('IHDR-Breite null', (b) => { b[16] = b[17] = b[18] = b[19] = 0; return b; }, false);
pngDefekt('IHDR-Farbe ungültig', (b) => { b[25] = 9; return b; }, false);
pngDefekt('IDAT-Länge über Dateiende', (b) => {
  const i = pngChunk(b, 'IDAT');
  for (let k = 0; k < 4; k++) b[i + k] = 0x7f;
  return b;
}, false);
pngDefekt('IDAT-Prüfsumme falsch', (b) => { const i = pngChunk(b, 'IDAT'); b[i + 4 + 4] ^= 0xff; return b; }, false);
pngDefekt('ohne IEND', (b) => b.slice(0, b.length - 12), false);
pngDefekt('Bytes nach IEND', (b) => new Uint8Array([...b, 0]), false);
gleich('PNG ohne image data', (() => {
  // gültiger IHDR + IEND, aber kein IDAT: gleiches Verfahren wie dateipruefung.js, nur als Gegenprobe
  const basis = png.slice(0, 8);
  const ihdrEnde = 8 + 12 + 13;
  const ihdr = png.slice(8, ihdrEnde);
  const iend = png.slice(png.length - 12);
  return appFormat(new Uint8Array([...basis, ...ihdr, ...iend]), 'png');
})(), false);

// ---------- JPEG-Struktur: Rahmen, Längen, Bilddaten, Abschluss ----------
const jpgDefekt = (name: string, f: (b: Uint8Array) => Uint8Array, soll: boolean) => {
  const b = f(jpg.slice());
  gleich('JPG ' + name + ' App', appFormat(b, 'jpg'), soll);
  gleich('JPG ' + name + ' Schüler', schueler.galerieFormat(b, 'jpg'), soll);
};
jpgDefekt('Länge 1 im Segment', (b) => { b[4] = 0; b[5] = 1; return b; }, false);
jpgDefekt('Segmentlänge über Dateiende', (b) => { b[4] = 0xff; b[5] = 0xff; return b; }, false);
jpgDefekt('Rahmenhöhe null', (b) => {
  // In SOF0 steht die Höhe 3 Bytes nach dem Längenfeld (FF C0 00 11 08 HH HH WW WW ...)
  const i = b.findIndex((x, k) => x === 0xff && b[k + 1] === 0xc0);
  if (i >= 0) b[i + 5] = b[i + 6] = 0;
  return b;
}, false);
jpgDefekt('ohne EOI', (b) => b.slice(0, b.length - 2), false);
jpgDefekt('EOI fehlt Mitte', (b) => b.slice(0, Math.max(4, b.findIndex((x, k) => x === 0xff && b[k + 1] === 0xda) + 10)), false);
// Das Bild endet mit EOI. Alles danach ist ein Anhang (polyglotte Datei) und wird abgelehnt, wie bei PNG.
const anhang = (b: Uint8Array, bytes: Uint8Array) => { const c = new Uint8Array(b.length + bytes.length); c.set(b); c.set(bytes, b.length); return c; };
jpgDefekt('HTML-Anhang hinter EOI', (b) => anhang(b, new TextEncoder().encode('<!doctype html><script>alert(1)</script>')), false);
jpgDefekt('ein Nullbyte hinter EOI', (b) => anhang(b, Uint8Array.of(0)), false);
jpgDefekt('Füllbyte hinter EOI', (b) => anhang(b, Uint8Array.of(0xff)), false);
jpgDefekt('zweites EOI', (b) => anhang(b, Uint8Array.of(0xff, 0xd9)), false);

// ---------- Größengrenze ----------
gleich('Übergröße PNG', appFormat(new Uint8Array(MAX_GALERIE_BYTES + 1), 'png'), false);
gleich('Übergröße JPG', appFormat(new Uint8Array(MAX_GALERIE_BYTES + 1), 'jpg'), false);
gleich('Übergröße Schüler', schueler.galerieFormat(new Uint8Array(MAX_GALERIE_BYTES + 1), 'jpg'), false);
const pdfExakt = new Uint8Array(MAX_GALERIE_BYTES);
pdfExakt.set(new TextEncoder().encode('%PDF-1.4\n'));
pdfExakt.set(new TextEncoder().encode('\n%%EOF'), MAX_GALERIE_BYTES - 6);
gleich('PDF exakte Grenze', [appFormat(pdfExakt, 'pdf'), schueler.galerieFormat(pdfExakt, 'pdf')], [true, true]);
// 10 MiB exakt: gültige Kommentar-Segmente (COM) vor dem Bild. Aufgefüllt wird also im Bild, nicht
// hinter EOI; ein Anhang hinter EOI ist abgelehnt.
function jpgMitGroesse(ziel: number) {
  const out = new Uint8Array(ziel);
  out[0] = 0xff; out[1] = 0xd8;
  let pos = 2, hinzu = ziel - jpg.length;
  while (hinzu > 0) {
    const nutz = Math.min(65533, hinzu - 4);       // COM: 2 Byte Marker, 2 Byte Länge, Nutzlast
    if (nutz <= 0) throw new Error('Rest lässt sich nicht als Segment füllen');
    const seg = new Uint8Array(nutz + 4);
    seg[0] = 0xff; seg[1] = 0xfe;
    seg[2] = (nutz + 2) >> 8; seg[3] = (nutz + 2) & 255;
    out.set(seg, pos); pos += seg.length; hinzu -= seg.length;
  }
  out.set(jpg.subarray(2), pos);
  return out;
}
const jpgExakt = jpgMitGroesse(MAX_GALERIE_BYTES);
gleich('JPG Größe', jpgExakt.length, MAX_GALERIE_BYTES);
gleich('JPG exakte Grenze', [appFormat(jpgExakt, 'jpg'), schueler.galerieFormat(jpgExakt, 'jpg')], [true, true]);
gleich('JPG über Grenze', appFormat(jpgMitGroesse(MAX_GALERIE_BYTES + 1), 'jpg'), false);

// PNG exakte Grenze: gültige Zusatz-Chunk vor IEND, Gesamtgröße genau 10 MiB.
const crcTabelle = new Uint32Array(256);
for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcTabelle[n] = c >>> 0; }
function crc32(d: Uint8Array) { let c = 0xffffffff; for (const x of d) c = crcTabelle[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function pngMitGroesse(ziel: number) {
  const kopf = png.slice(0, png.length - 12); // ohne IEND
  const iend = png.slice(png.length - 12);
  const platz = ziel - kopf.length - 12 - iend.length; // Chunk gesamt: 4 Länge + 4 Typ + Daten + 4 CRC
  const daten = new Uint8Array(platz);
  daten.set(new TextEncoder().encode('Kommentar\0'));
  const typ = new TextEncoder().encode('tEXt');
  const chunk = new Uint8Array(12 + platz);
  const dv = new DataView(chunk.buffer);
  dv.setUint32(0, platz, false);
  chunk.set(typ, 4);
  chunk.set(daten, 8);
  const pruef = new Uint8Array(4 + platz); pruef.set(typ); pruef.set(daten, 4);
  dv.setUint32(8 + platz, crc32(pruef), false);
  return new Uint8Array([...kopf, ...chunk, ...iend]);
}
const pngExakt = pngMitGroesse(MAX_GALERIE_BYTES);
gleich('PNG Größe', pngExakt.length, MAX_GALERIE_BYTES);
gleich('PNG exakte Grenze', [appFormat(pngExakt, 'png'), schueler.galerieFormat(pngExakt, 'png')], [true, true]);
gleich('PNG über Grenze', appFormat(pngMitGroesse(MAX_GALERIE_BYTES + 1), 'png'), false);

// ---------- Uint8Array-Ausschnitt mit Offset ----------
for (const [name, daten, typ] of [['PNG', png, 'png'], ['JPG', jpg, 'jpg']] as [string, Uint8Array, string][]) {
  const gross = new Uint8Array(daten.length + 37);
  gross.fill(0xaa);
  gross.set(daten, 19);
  const ausschnitt = gross.subarray(19, 19 + daten.length);
  gleich(name + ' Ausschnitt Offset App', appFormat(ausschnitt, typ), true);
  gleich(name + ' Ausschnitt Offset Schüler', schueler.galerieFormat(ausschnitt, typ), true);
}

// ---------- ODP und DOCX: Pflichtteile, Makros, aktive Inhalte, defekte Archive ----------
const enc = new TextEncoder();
const zipAus = (teile: [string, string | Uint8Array][]) => zipSchreiben(teile.map(([name, inhalt]) => [name, typeof inhalt === 'string' ? enc.encode(inhalt) : inhalt]));
const odpTeile: [string, string][] = [
  ['mimetype', 'application/vnd.oasis.opendocument.presentation'],
  ['META-INF/manifest.xml', '<manifest:manifest/>'],
  ['content.xml', '<office:document-content/>'],
  ['styles.xml', '<office:document-styles/>']
];
const docxTeile: [string, string][] = [
  ['[Content_Types].xml', '<Types/>'],
  ['_rels/.rels', '<Relationships/>'],
  ['word/document.xml', '<w:document/>']
];
const pptxTeile: [string, string][] = [
  ['[Content_Types].xml', '<Types/>'],
  ['ppt/presentation.xml', '<p:presentation/>'],
  ['ppt/slides/slide1.xml', '<p:sld/>']
];
const pruefeZip = (name: string, teile: [string, string][], typ: string, soll: boolean) => {
  const b = zipAus(teile);
  gleich(name + ' App', appFormat(b, typ), soll);
  gleich(name + ' Schüler', schueler.galerieFormat(b, typ), soll);
};
gleich('Testdateien ODP und DOCX App/Schüler', [appFormat(odp, 'odp'), schueler.galerieFormat(odp, 'odp'), appFormat(docx, 'docx'), schueler.galerieFormat(docx, 'docx')], [true, true, true, true]);
gleich('PPTX weiter gültig', [appFormat(zipAus(pptxTeile), 'pptx'), appFormat(zipAus(pptxTeile), 'odp'), appFormat(zipAus(pptxTeile), 'docx')], [true, false, false]);
pruefeZip('ODP Pflichtteile vollständig', odpTeile, 'odp', true);
pruefeZip('ODP ohne styles.xml', odpTeile.filter(([n]) => n !== 'styles.xml'), 'odp', false);
pruefeZip('ODP ohne content.xml', odpTeile.filter(([n]) => n !== 'content.xml'), 'odp', false);
pruefeZip('ODP ohne manifest', odpTeile.filter(([n]) => n !== 'META-INF/manifest.xml'), 'odp', false);
pruefeZip('ODP ohne mimetype', odpTeile.filter(([n]) => n !== 'mimetype'), 'odp', false);
pruefeZip('ODP mimetype falsch', [['mimetype', 'application/vnd.oasis.opendocument.text'], ...odpTeile.slice(1)], 'odp', false);
pruefeZip('ODP mimetype nicht zuerst', [odpTeile[1], odpTeile[0], ...odpTeile.slice(2)], 'odp', false);
pruefeZip('DOCX Pflichtteile vollständig', docxTeile, 'docx', true);
pruefeZip('DOCX ohne document.xml', docxTeile.filter(([n]) => n !== 'word/document.xml'), 'docx', false);
pruefeZip('DOCX mit leerem Dokumentteil', [...docxTeile.filter(([n]) => n !== 'word/document.xml'), ['word/document.xml', '']], 'docx', false);
pruefeZip('ODP mit leerem Inhaltsteil', [...odpTeile.filter(([n]) => n !== 'content.xml'), ['content.xml', '']], 'odp', false);
pruefeZip('DOCX ohne Beziehungen', docxTeile.filter(([n]) => n !== '_rels/.rels'), 'docx', false);
pruefeZip('DOCX ohne Content-Types', docxTeile.filter(([n]) => n !== '[Content_Types].xml'), 'docx', false);
pruefeZip('DOCX mit Makro', [...docxTeile, ['word/vbaProject.bin', 'x']], 'docx', false);
pruefeZip('DOCX mit ActiveX', [...docxTeile, ['word/activeX/activeX1.xml', 'x']], 'docx', false);
pruefeZip('DOCX mit eingebettetem Objekt', [...docxTeile, ['word/embeddings/oleObject1.bin', 'x']], 'docx', false);
pruefeZip('DOCX mit Zusatz-UI', [...docxTeile, ['customUI/customUI.xml', 'x']], 'docx', false);
pruefeZip('ODP mit Makro', [...odpTeile, ['Basic/Standard/Module1.xml', 'x']], 'odp', false);
pruefeZip('ODP mit Skript', [...odpTeile, ['Scripts/script.js', 'x']], 'odp', false);
pruefeZip('ODP mit eingebettetem Objekt', [...odpTeile, ['Object 1/content.xml', 'x']], 'odp', false);
pruefeZip('ODP mit Objektvorschau', [...odpTeile, ['ObjectReplacements/1', 'x']], 'odp', false);
pruefeZip('doppelter Archiveintrag', [...docxTeile, ['word/document.xml', '<w:document/>']], 'docx', false);
pruefeZip('Pfadausbruch im Archiv', [...docxTeile, ['../evil.xml', 'x']], 'docx', false);
pruefeZip('absoluter Pfad im Archiv', [...docxTeile, ['/evil.xml', 'x']], 'docx', false);
pruefeZip('Rückstrich im Archiv', [...docxTeile, ['word' + String.fromCharCode(92) + 'evil.xml', 'x']], 'docx', false);
gleich('ODP abgeschnitten', [appFormat(odp.slice(0, -1), 'odp'), schueler.galerieFormat(odp.slice(0, -1), 'odp')], [false, false]);
gleich('DOCX abgeschnitten', [appFormat(docx.slice(0, -1), 'docx'), schueler.galerieFormat(docx.slice(0, -1), 'docx')], [false, false]);
const docxKaputt = docx.slice();
docxKaputt[docxKaputt.length - 1] ^= 0x7f;
gleich('DOCX beschädigter Abschluss', appFormat(docxKaputt, 'docx'), false);
gleich('HTML als ODP/DOCX', [appFormat(enc.encode('<html></html>'), 'odp'), appFormat(enc.encode('<html></html>'), 'docx')], [false, false]);
for (const [name, daten, typ] of [['ODP', odp, 'odp'], ['DOCX', docx, 'docx']] as [string, Uint8Array, string][]) {
  const gross = new Uint8Array(daten.length + 37);
  gross.fill(0xaa);
  gross.set(daten, 19);
  const ausschnitt = gross.subarray(19, 19 + daten.length);
  gleich(name + ' Ausschnitt Offset App', appFormat(ausschnitt, typ), true);
  gleich(name + ' Ausschnitt Offset Schüler', schueler.galerieFormat(ausschnitt, typ), true);
}
function zipMitGroesse(teile: [string, string][], ziel: number) {
  const basis = teile.map(([name, inhalt]): [string, Uint8Array] => [name, enc.encode(inhalt)]);
  const mitLeer = zipSchreiben([...basis, ['padding.bin', new Uint8Array(0)]]);
  const fuell = new Uint8Array(ziel - mitLeer.length);
  return zipSchreiben([...basis, ['padding.bin', fuell]]);
}
const odpExakt = zipMitGroesse(odpTeile, MAX_GALERIE_BYTES);
const docxExakt = zipMitGroesse(docxTeile, MAX_GALERIE_BYTES);
gleich('ODP exakte Grenze', [odpExakt.length, appFormat(odpExakt, 'odp'), schueler.galerieFormat(odpExakt, 'odp')], [MAX_GALERIE_BYTES, true, true]);
gleich('DOCX exakte Grenze', [docxExakt.length, appFormat(docxExakt, 'docx'), schueler.galerieFormat(docxExakt, 'docx')], [MAX_GALERIE_BYTES, true, true]);
gleich('ODP über Grenze', appFormat(new Uint8Array(MAX_GALERIE_BYTES + 1), 'odp'), false);
gleich('DOCX über Grenze', appFormat(new Uint8Array(MAX_GALERIE_BYTES + 1), 'docx'), false);

// ---------- wertSaeubern: neue Typen, Beschriftung, andere Arten unverändert ----------
const schluessel = 'A'.repeat(43) + '=';
const iv = 'B'.repeat(16);
const f = { art: 'galerie' as const, abgabe: 'datei' as const };
for (const [typ, soll] of [['jpg', 'Bild abgegeben'], ['png', 'Bild abgegeben'], ['pdf', 'PDF abgegeben'], ['pptx', 'Präsentation abgegeben'], ['odp', 'Präsentation abgegeben'], ['docx', 'Dokument abgegeben']] as const) {
  gleich('Galerie sauber ' + typ, wertSaeubern(f, { datei: { typ, key: schluessel, iv } }), { t: soll, datei: { typ, key: schluessel, iv } });
}
gleich('Galerie sauber jpeg nicht kanonisch', wertSaeubern(f, { datei: { typ: 'jpeg', key: schluessel, iv } }), null);
gleich('Galerie sauber gif abgelehnt', wertSaeubern(f, { datei: { typ: 'gif', key: schluessel, iv } }), null);
gleich('Galerie sauber docm abgelehnt', wertSaeubern(f, { datei: { typ: 'docm', key: schluessel, iv } }), null);
gleich('Galerie Bild mit Kommentar', wertSaeubern(f, { g: ' Gruppe 2 ', t: ' Unser Plakat ', datei: { typ: 'png', key: schluessel, iv } }),
  { g: 'Gruppe 2', t: 'Unser Plakat', datei: { typ: 'png', key: schluessel, iv } });
gleich('Textabgabe weiter erlaubt', wertSaeubern({ art: 'galerie', abgabe: 'beides' }, { t: 'Text' }), { t: 'Text' });
gleich('Text im Dateimodus abgelehnt', wertSaeubern(f, { t: 'nur Text' }), null);
// Kein Originaldateiname im gespeicherten Objekt, auch wenn er mitgeschickt würde.
gleich('Galerie speichert keinen Dateinamen', wertSaeubern(f, { datei: { typ: 'png', key: schluessel, iv, name: 'klasse-foto.png' } }),
  { t: 'Bild abgegeben', datei: { typ: 'png', key: schluessel, iv } });

console.log(`galerie: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
