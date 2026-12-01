// ZIP schreiben ohne Komprimierung (Methode 0, „stored“), z. B. für den Lernfeld-Export (E169).
// Gelesen wird mit zipLesen aus xlsx.ts. Reine Funktionen, tests/curriculum.test.ts.

const TAB = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(b: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = TAB[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Dateien (Name → Inhalt) als ZIP-Archiv. Namen in UTF-8 (Bit 11). */
export function zipSchreiben(dateien: [string, Uint8Array][], jetzt = new Date()): Uint8Array {
  const zeit = (jetzt.getHours() << 11) | (jetzt.getMinutes() << 5) | (jetzt.getSeconds() >> 1);
  const tag = ((jetzt.getFullYear() - 1980) << 9) | ((jetzt.getMonth() + 1) << 5) | jetzt.getDate();
  const enc = new TextEncoder();
  const teile: Uint8Array[] = [];
  const verzeichnis: Uint8Array[] = [];
  let pos = 0;
  for (const [name, inhalt] of dateien) {
    const n = enc.encode(name);
    const crc = crc32(inhalt);
    const kopf = new Uint8Array(30 + n.length);
    const v = new DataView(kopf.buffer);
    v.setUint32(0, 0x04034b50, true); v.setUint16(4, 20, true); v.setUint16(6, 0x0800, true); v.setUint16(8, 0, true); v.setUint16(10, zeit, true); v.setUint16(12, tag, true);
    v.setUint32(14, crc, true); v.setUint32(18, inhalt.length, true); v.setUint32(22, inhalt.length, true);
    v.setUint16(26, n.length, true); kopf.set(n, 30);
    const z = new Uint8Array(46 + n.length);
    const w = new DataView(z.buffer);
    w.setUint32(0, 0x02014b50, true); w.setUint16(4, 20, true); w.setUint16(6, 20, true); w.setUint16(8, 0x0800, true); w.setUint16(12, zeit, true); w.setUint16(14, tag, true);
    w.setUint32(16, crc, true); w.setUint32(20, inhalt.length, true); w.setUint32(24, inhalt.length, true);
    w.setUint16(28, n.length, true); w.setUint32(42, pos, true); z.set(n, 46);
    teile.push(kopf, inhalt);
    verzeichnis.push(z);
    pos += kopf.length + inhalt.length;
  }
  const vlaenge = verzeichnis.reduce((a, x) => a + x.length, 0);
  const ende = new Uint8Array(22);
  const e = new DataView(ende.buffer);
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, dateien.length, true); e.setUint16(10, dateien.length, true);
  e.setUint32(12, vlaenge, true); e.setUint32(16, pos, true);
  const alle = [...teile, ...verzeichnis, ende];
  const out = new Uint8Array(alle.reduce((a, x) => a + x.length, 0));
  let p = 0;
  for (const x of alle) { out.set(x, p); p += x.length; }
  return out;
}
