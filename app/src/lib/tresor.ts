// Fundament F2 (docs/FUNDAMENT.md): Verschlüsselung im Gerät mit dem L.E.O.-Passwort.
// Aufbau: Ein zufälliger Datenschlüssel (AES-GCM, 256 Bit) verschlüsselt jeden Datensatz einzeln.
// Der Datenschlüssel selbst liegt nur verpackt vor, verschlüsselt mit einem Schlüssel aus dem Passwort (PBKDF2-SHA256).
// So muss beim Passwortwechsel nur der verpackte Schlüssel neu geschrieben werden, und später (F4)
// können mehrere Geräte denselben Datenschlüssel nutzen.
// Läuft nur, wo der Browser WebCrypto anbietet: über HTTPS oder auf localhost.
import type { Datensatz } from './ablage.ts';

type Bytes = Uint8Array<ArrayBuffer>;
export const RUNDEN = 600_000; // PBKDF2-Wiederholungen (Empfehlung OWASP 2023 für SHA-256)

export interface Tresor {
  id: 'haupt';
  v: 1;
  salz: string; // Base64
  runden: number;
  iv: string; // Base64
  schluessel: string; // verpackter Datenschlüssel, Base64
  rettung?: Rettung; // zweite Verpackung desselben Datenschlüssels mit dem Wiederherstellungscode (Y1)
}

export interface Rettung {
  salz: string;
  runden: number;
  iv: string;
  schluessel: string;
  erstellt: string; // ISO-Zeit
  konto?: string; // Benutzername, für den der Server den Code kennt (nur mit Abgleich)
}

/** Verschlüsselter Datensatz: Kopfdaten lesbar (für Abgleich F4), Inhalt verschlüsselt. */
export interface GeheimSatz extends Omit<Datensatz, 'daten'> {
  iv: string;
  geheim: string;
}

export const verfuegbar = () => typeof crypto !== 'undefined' && !!crypto.subtle;

const b64 = (b: ArrayBuffer | Uint8Array) => {
  const u = b instanceof Uint8Array ? b : new Uint8Array(b);
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
};
// EF12: Beim Entsperren läuft das für jeden Datensatz zweimal; Uint8Array.from mit Rückruf je Zeichen war spürbar langsam
const unb64 = (s: string): Uint8Array<ArrayBuffer> => {
  const roh = atob(s);
  const u = new Uint8Array(roh.length);
  for (let i = 0; i < roh.length; i++) u[i] = roh.charCodeAt(i);
  return u;
};
const zufall = (n: number) => crypto.getRandomValues(new Uint8Array(n));
const text = new TextEncoder();
const lies = new TextDecoder();

async function ausPasswort(passwort: string, salz: Bytes, runden: number): Promise<CryptoKey> {
  const roh = await crypto.subtle.importKey('raw', text.encode(passwort), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salz, iterations: runden }, roh, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

async function verpacken(dek: Bytes, passwort: string, runden: number): Promise<Tresor> {
  const salz = zufall(16);
  const iv = zufall(12);
  const kek = await ausPasswort(passwort, salz, runden);
  const pack = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: text.encode('leo-tresor-1') }, kek, dek);
  return { id: 'haupt', v: 1, salz: b64(salz), runden, iv: b64(iv), schluessel: b64(pack) };
}

const alsSchluessel = (roh: Bytes) => crypto.subtle.importKey('raw', roh, 'AES-GCM', false, ['encrypt', 'decrypt']);

/** Legt einen neuen Datenschlüssel an. Gibt den Tresor (zum Speichern) und den Rohschlüssel (für diese Sitzung) zurück. */
export async function einrichten(passwort: string, runden = RUNDEN) {
  const roh = zufall(32);
  return { tresor: await verpacken(roh, passwort, runden), roh };
}

/** Nachweis für den Abgleich-Dienst (F4): aus Passwort und Benutzername abgeleitet, eigener Zweck.
 *  Der Dienst bekommt nie das Passwort und kann aus dem Nachweis den Datenschlüssel nicht öffnen. */
export async function nachweis(passwort: string, benutzer: string, runden = RUNDEN): Promise<string> {
  const roh = await crypto.subtle.importKey('raw', text.encode(passwort), 'PBKDF2', false, ['deriveBits']);
  const salz = text.encode('leo-abgleich-nachweis|' + benutzer.trim().toLowerCase());
  return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salz, iterations: runden }, roh, 256));
}

/** Holt mit dem Passwort den Rohschlüssel aus dem Tresor. Falsches Passwort: null. */
export async function oeffnen(t: Tresor, passwort: string): Promise<Bytes | null> {
  const kek = await ausPasswort(passwort, unb64(t.salz), t.runden);
  try {
    return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(t.iv), additionalData: text.encode('leo-tresor-1') }, kek, unb64(t.schluessel)));
  } catch {
    return null;
  }
}

/** Neues Passwort: derselbe Datenschlüssel, neu verpackt. Falsches altes Passwort: null. */
export async function umpacken(t: Tresor, alt: string, neu: string): Promise<Tresor | null> {
  const roh = await oeffnen(t, alt);
  return roh ? neuVerpacken(t, roh, neu) : null;
}

/** Neues Passwort für einen schon geöffneten Schlüssel; ein Wiederherstellungscode bleibt gültig. */
export async function neuVerpacken(t: Tresor, roh: Bytes, neu: string): Promise<Tresor> {
  const n = await verpacken(roh, neu, t.runden);
  return t.rettung ? { ...n, rettung: t.rettung } : n;
}

// ---------- Wiederherstellungscode (Y1) ----------
// Zufälliger Code zum Ausdrucken (120 Bit), der denselben Datenschlüssel öffnet, wenn das Passwort vergessen ist.
// Zeichenvorrat ohne I, L, O, U (Crockford), damit beim Abtippen nichts verwechselt wird.
const CODE_ZEICHEN = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export function neuerCode(): string {
  const r = zufall(24);
  let s = '';
  for (let i = 0; i < r.length; i++) s += CODE_ZEICHEN[r[i] & 31];
  return s.match(/.{4}/g)!.join('-');
}
/** Getippten Code vereinheitlichen (Leerzeichen, Striche, Kleinschreibung, verwechselbare Zeichen). */
export const codeNorm = (s: string) => s.toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');

export async function mitRettung(t: Tresor, roh: Bytes, code: string, konto?: string, jetzt = new Date()): Promise<Tresor> {
  const v = await verpacken(roh, codeNorm(code), t.runden);
  return { ...t, rettung: { salz: v.salz, runden: v.runden, iv: v.iv, schluessel: v.schluessel, erstellt: jetzt.toISOString(), ...(konto ? { konto } : {}) } };
}
export async function codeOeffnen(t: Tresor, code: string): Promise<Bytes | null> {
  const r = t.rettung;
  return r ? oeffnen({ id: 'haupt', v: 1, salz: r.salz, runden: r.runden, iv: r.iv, schluessel: r.schluessel }, codeNorm(code)) : null;
}

export type Datenschluessel = CryptoKey;
export const schluesselAus = (roh: Bytes): Promise<Datenschluessel> => alsSchluessel(roh);
export const rohText = (roh: Bytes) => b64(roh);
export const rohAusText = (s: string) => unb64(s);

// Art und id gehen als Zusatzdaten in die Prüfsumme ein: ein Datensatz lässt sich nicht unbemerkt umhängen.
const zusatz = (art: string, s: { id: string; v: number }) => text.encode(`${art}|${s.id}|${s.v}`);

export async function verschluesseln(k: Datenschluessel, art: string, s: Datensatz): Promise<GeheimSatz> {
  const { daten, ...kopf } = s;
  const iv = zufall(12);
  const g = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: zusatz(art, s) }, k, text.encode(JSON.stringify(daten)));
  return { ...kopf, iv: b64(iv), geheim: b64(g) };
}

export async function entschluesseln(k: Datenschluessel, art: string, g: GeheimSatz): Promise<Datensatz> {
  const { iv, geheim, ...kopf } = g;
  const roh = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv), additionalData: zusatz(art, g) }, k, unb64(geheim));
  return { ...kopf, daten: JSON.parse(lies.decode(roh)) };
}

export const istGeheim = (x: unknown): x is GeheimSatz => !!x && typeof (x as GeheimSatz).geheim === 'string';

// Ganze Texte (Sicherung F3, gemerkte Zugangsdaten) mit dem Datenschlüssel; der Zweck geht in die Prüfsumme ein.
export interface GeheimText { iv: string; geheim: string }
export async function textVerschluesseln(k: Datenschluessel, zweck: string, inhalt: string): Promise<GeheimText> {
  const iv = zufall(12);
  const g = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: text.encode(zweck) }, k, text.encode(inhalt));
  return { iv: b64(iv), geheim: b64(g) };
}
export async function textEntschluesseln(k: Datenschluessel, zweck: string, g: GeheimText): Promise<string> {
  return lies.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(g.iv), additionalData: text.encode(zweck) }, k, unb64(g.geheim)));
}

// Dateiinhalte (Dateiablage, V14): roh verschlüsselt, ohne Base64. Format: 12 Byte IV + Geheimtext.
// Die Datei-id geht in die Prüfsumme ein, ein Inhalt lässt sich nicht unbemerkt einem anderen Material unterschieben.
const dateiZusatz = (id: string) => text.encode(`leo-datei|${id}`);
export async function dateiVerschluesseln(k: Datenschluessel, id: string, inhalt: ArrayBuffer): Promise<Uint8Array<ArrayBuffer>> {
  const iv = zufall(12);
  const g = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: dateiZusatz(id) }, k, inhalt));
  const out = new Uint8Array(12 + g.length);
  out.set(iv, 0);
  out.set(g, 12);
  return out;
}
export async function dateiEntschluesseln(k: Datenschluessel, id: string, roh: ArrayBuffer | Uint8Array): Promise<ArrayBuffer> {
  const u = roh instanceof Uint8Array ? roh : new Uint8Array(roh);
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12), additionalData: dateiZusatz(id) }, k, u.slice(12));
}
