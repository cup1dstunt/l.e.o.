// D-01 (QA 3, Codex-Nachbesserung): Das ausstehende Journal in `sessionStorage` darf keinen Klartext enthalten.
// Es wird synchron mit dem Datenschlüssel des Kontos (32 Byte, rohAktiv) verschlüsselt und authentifiziert:
// ChaCha20 (RFC 8439) + HMAC-SHA256 (Encrypt-then-MAC). Der Schlüssel stammt aus dem Tresor/Konto; ein anderes
// Konto oder eine andere Sitzung ohne diesen Schlüssel kann das Journal weder lesen noch unbemerkt ändern.
// Synchron, weil `speichern()` und `journalSetzen()` vor einem sofortigen Neuladen ohne Warten fertig sein müssen.
import { sha256 } from './sicherheit.ts';

const FORMAT = 'leo-journal-1';
const text = new TextEncoder();
const lies = new TextDecoder();

const b64 = (b: Uint8Array) => {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
};
const unb64 = (s: string): Uint8Array => {
  const roh = atob(s);
  const u = new Uint8Array(roh.length);
  for (let i = 0; i < roh.length; i++) u[i] = roh.charCodeAt(i);
  return u;
};

function verbinden(a: Uint8Array, b: Uint8Array): Uint8Array {
  const out = new Uint8Array(a.length + b.length);
  out.set(a);
  out.set(b, a.length);
  return out;
}

function hmac(key: Uint8Array, data: Uint8Array): Uint8Array {
  let k = key.length > 64 ? sha256(key) : key;
  const block = new Uint8Array(64);
  block.set(k);
  const innen = new Uint8Array(64 + data.length);
  const aussen = new Uint8Array(64 + 32);
  for (let i = 0; i < 64; i++) { innen[i] = block[i] ^ 0x36; aussen[i] = block[i] ^ 0x5c; }
  innen.set(data, 64);
  aussen.set(sha256(innen), 64);
  return sha256(aussen);
}

const rotl = (x: number, n: number) => ((x << n) | (x >>> (32 - n))) >>> 0;
function viertel(s: Uint32Array, a: number, b: number, c: number, d: number) {
  s[a] = (s[a] + s[b]) >>> 0; s[d] = rotl(s[d] ^ s[a], 16);
  s[c] = (s[c] + s[d]) >>> 0; s[b] = rotl(s[b] ^ s[c], 12);
  s[a] = (s[a] + s[b]) >>> 0; s[d] = rotl(s[d] ^ s[a], 8);
  s[c] = (s[c] + s[d]) >>> 0; s[b] = rotl(s[b] ^ s[c], 7);
}
function chachaBlock(key: Uint8Array, nonce: Uint8Array, zaehler: number): Uint8Array {
  const start = new Uint32Array(16);
  start[0] = 0x61707865; start[1] = 0x3320646e; start[2] = 0x79622d32; start[3] = 0x6b206574;
  const kv = new DataView(key.buffer, key.byteOffset, key.byteLength);
  for (let i = 0; i < 8; i++) start[4 + i] = kv.getUint32(i * 4, true);
  start[12] = zaehler >>> 0;
  const nv = new DataView(nonce.buffer, nonce.byteOffset, nonce.byteLength);
  for (let i = 0; i < 3; i++) start[13 + i] = nv.getUint32(i * 4, true);
  const s = new Uint32Array(start);
  for (let r = 0; r < 10; r++) {
    viertel(s, 0, 4, 8, 12); viertel(s, 1, 5, 9, 13); viertel(s, 2, 6, 10, 14); viertel(s, 3, 7, 11, 15);
    viertel(s, 0, 5, 10, 15); viertel(s, 1, 6, 11, 12); viertel(s, 2, 7, 8, 13); viertel(s, 3, 4, 9, 14);
  }
  const out = new Uint8Array(64);
  const ov = new DataView(out.buffer);
  for (let i = 0; i < 16; i++) ov.setUint32(i * 4, (s[i] + start[i]) >>> 0, true);
  return out;
}
function chacha20(key: Uint8Array, nonce: Uint8Array, daten: Uint8Array): Uint8Array {
  const out = new Uint8Array(daten.length);
  for (let pos = 0, z = 1; pos < daten.length; pos += 64, z++) {
    const block = chachaBlock(key, nonce, z);
    const n = Math.min(64, daten.length - pos);
    for (let i = 0; i < n; i++) out[pos + i] = daten[pos + i] ^ block[i];
  }
  return out;
}

const schluesselPaar = (roh: Uint8Array) => ({
  enc: hmac(roh, text.encode(FORMAT + '|enc')),
  mac: hmac(roh, text.encode(FORMAT + '|mac'))
});

/** Verschlüsselt den Journaltext (Einträge) mit dem Rohschlüssel des Kontos. Liefert eine JSON-Hülle. */
export function journalVerschluesseln(roh: Uint8Array, inhalt: string, nonce?: Uint8Array): string {
  if (roh.length !== 32) throw new Error('Journal-Schlüssel muss 32 Byte lang sein.');
  const n = nonce ?? crypto.getRandomValues(new Uint8Array(12));
  if (n.length !== 12) throw new Error('Journal-Nonce muss 12 Byte lang sein.');
  const { enc, mac } = schluesselPaar(roh);
  const c = chacha20(enc, n, text.encode(inhalt));
  const m = hmac(mac, verbinden(verbinden(text.encode(FORMAT), n), c));
  return JSON.stringify({ v: 1, n: b64(n), c: b64(c), m: b64(m) });
}

/** Öffnet eine Journalhülle. Falscher Schlüssel, beschädigte Hülle oder veränderte Daten: null. */
export function journalEntschluesseln(roh: Uint8Array, huelle: string): string | null {
  try {
    if (roh.length !== 32) return null;
    const j = JSON.parse(huelle);
    if (!j || j.v !== 1 || typeof j.n !== 'string' || typeof j.c !== 'string' || typeof j.m !== 'string') return null;
    const n = unb64(j.n), c = unb64(j.c), m = unb64(j.m);
    if (n.length !== 12 || m.length !== 32) return null;
    const { enc, mac } = schluesselPaar(roh);
    const soll = hmac(mac, verbinden(verbinden(text.encode(FORMAT), n), c));
    let diff = 0;
    for (let i = 0; i < 32; i++) diff |= soll[i] ^ m[i];
    if (diff) return null;
    return lies.decode(chacha20(enc, n, c));
  } catch { return null; }
}
