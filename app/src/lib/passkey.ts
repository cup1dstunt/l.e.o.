// Passkey-Anmeldung (E215): zusätzlich zum L.E.O.-Passwort, das Passwort bleibt.
// Die Daten sind mit dem Datenschlüssel verschlüsselt (tresor.ts). Ein Passkey kann ihn nur öffnen,
// wenn der Passkey ein Geheimnis liefert, das sonst niemand kennt: die WebAuthn-Erweiterung PRF.
// Aus diesem Geheimnis (32 Byte, je Passkey und Salz fest) wird per HKDF ein Schlüssel abgeleitet,
// der eine Kopie des Datenschlüssels verpackt. Die Kopie liegt nur auf diesem Gerät (Speicher „tresor“,
// id `passkey-…`) und verlässt es nie, auch nicht zum Server. Ohne PRF (älterer Browser, manche
// Sicherheitsschlüssel) lässt sich kein Passkey einrichten; dann bleibt es beim Passwort.
// Der Server prüft keine Signatur: Wer den Passkey nicht hat, bekommt das PRF-Geheimnis nicht und kann
// die Kopie nicht öffnen. Das reicht, weil der Passkey hier nur entsperrt, was schon auf dem Gerät liegt.

type Bytes = Uint8Array<ArrayBuffer>;

export interface PasskeyEintrag {
  id: string; // 'passkey-' + Kennung (base64url)
  kennung: string; // Credential-ID, base64url
  salz: string; // PRF-Eingabe, Base64
  iv: string;
  schluessel: string; // verpackter Datenschlüssel, Base64
  name: string; // z. B. „iPad, Safari“
  erstellt: string; // ISO-Zeit
  benutzt?: string;
}

export class PasskeyFehler extends Error {
  grund: 'abgebrochen' | 'kein-prf' | 'unbekannt' | 'passt-nicht' | 'nicht-moeglich';
  constructor(grund: PasskeyFehler['grund'], text: string) {
    super(text);
    this.grund = grund;
  }
}

const text = new TextEncoder();
const b64 = (u: Uint8Array) => { let s = ''; for (const x of u) s += String.fromCharCode(x); return btoa(s); };
const unb64 = (s: string): Bytes => { const r = atob(s); const u = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) u[i] = r.charCodeAt(i); return u; };
export const b64url = (u: Uint8Array) => b64(u).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unb64url = (s: string) => unb64(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4));
const zufall = (n: number) => crypto.getRandomValues(new Uint8Array(n));
const ZWECK = 'leo-passkey-1';

/** Geht nur in einem sicheren Kontext (HTTPS oder localhost) und wenn der Browser WebAuthn kann. */
export function passkeyMoeglich(): boolean {
  return typeof window !== 'undefined' && window.isSecureContext && typeof PublicKeyCredential !== 'undefined' && !!navigator.credentials && !!crypto?.subtle;
}

/** Schlüssel zum Verpacken aus dem PRF-Geheimnis (HKDF-SHA256). */
async function ausPrf(prf: ArrayBuffer | Uint8Array, salz: Bytes): Promise<CryptoKey> {
  const roh = await crypto.subtle.importKey('raw', prf instanceof Uint8Array ? (prf as Bytes) : new Uint8Array(prf), 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: salz, info: text.encode(ZWECK) }, roh, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

/** Verpackt den Datenschlüssel mit dem PRF-Geheimnis. Ohne Browser testbar. */
export async function verpacken(roh: Bytes, prf: ArrayBuffer | Uint8Array, kennung: string, salz: Bytes, name: string): Promise<PasskeyEintrag> {
  const iv = zufall(12);
  const k = await ausPrf(prf, salz);
  const pack = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: text.encode(ZWECK + '|' + kennung) }, k, roh);
  return { id: 'passkey-' + kennung, kennung, salz: b64(salz), iv: b64(iv), schluessel: b64(new Uint8Array(pack)), name, erstellt: new Date().toISOString() };
}

/** Öffnet die Kopie des Datenschlüssels. Falsches Geheimnis: null. */
export async function auspacken(e: PasskeyEintrag, prf: ArrayBuffer | Uint8Array): Promise<Bytes | null> {
  try {
    const k = await ausPrf(prf, unb64(e.salz));
    return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(e.iv), additionalData: text.encode(ZWECK + '|' + e.kennung) }, k, unb64(e.schluessel)));
  } catch {
    return null;
  }
}

function fehlerUebersetzen(e: unknown): PasskeyFehler {
  if (e instanceof PasskeyFehler) return e;
  const n = (e as DOMException)?.name;
  if (n === 'NotAllowedError' || n === 'AbortError') return new PasskeyFehler('abgebrochen', 'Abgebrochen. Du kannst es noch einmal versuchen oder das Passwort nehmen.');
  if (n === 'InvalidStateError') return new PasskeyFehler('nicht-moeglich', 'Für dieses Gerät ist schon ein Passkey eingerichtet.');
  if (n === 'SecurityError') return new PasskeyFehler('nicht-moeglich', 'Passkeys gehen nur über die HTTPS-Adresse von L.E.O.');
  return new PasskeyFehler('unbekannt', 'Passkey ging nicht: ' + ((e as Error)?.message || String(e)));
}

type PrfErgebnis = { enabled?: boolean; results?: { first?: ArrayBuffer } };
const prfAus = (c: PublicKeyCredential) => (c.getClientExtensionResults() as { prf?: PrfErgebnis }).prf;

/** Fragt den Passkey nach seinem PRF-Geheimnis. Liefert die Kennung des benutzten Passkeys mit. */
async function abfragen(eintraege: { kennung: string; salz: Bytes }[]): Promise<{ kennung: string; prf: ArrayBuffer }> {
  const evalByCredential: Record<string, { first: Bytes }> = {};
  for (const e of eintraege) evalByCredential[e.kennung] = { first: e.salz };
  const c = (await navigator.credentials.get({
    publicKey: {
      challenge: zufall(32), // der Server prüft nichts, die Sicherheit kommt aus dem PRF-Geheimnis
      allowCredentials: eintraege.map((e) => ({ type: 'public-key' as const, id: unb64url(e.kennung) })),
      userVerification: 'required',
      timeout: 120_000,
      extensions: { prf: { evalByCredential } } as AuthenticationExtensionsClientInputs
    }
  })) as PublicKeyCredential | null;
  if (!c) throw new PasskeyFehler('abgebrochen', 'Abgebrochen.');
  const kennung = b64url(new Uint8Array(c.rawId));
  const prf = prfAus(c)?.results?.first;
  if (!prf) throw new PasskeyFehler('kein-prf', 'Dieser Passkey kann L.E.O. nicht entschlüsseln (die Erweiterung PRF fehlt). Bitte das Passwort nehmen.');
  return { kennung, prf };
}

/** Neuen Passkey anlegen und den Datenschlüssel damit verpacken. */
export async function passkeyAnlegen(roh: Bytes, konto: string, geraet: string): Promise<PasskeyEintrag> {
  if (!passkeyMoeglich()) throw new PasskeyFehler('nicht-moeglich', 'Passkeys gehen nur über die HTTPS-Adresse von L.E.O. und in einem aktuellen Browser.');
  const salz = zufall(32);
  let c: PublicKeyCredential | null;
  try {
    c = (await navigator.credentials.create({
      publicKey: {
        rp: { name: 'L.E.O.' },
        user: { id: zufall(16), name: konto || 'L.E.O.', displayName: `L.E.O. (${geraet})` },
        challenge: zufall(32),
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { residentKey: 'preferred', userVerification: 'required' },
        timeout: 120_000,
        extensions: { prf: { eval: { first: salz } } } as AuthenticationExtensionsClientInputs
      }
    })) as PublicKeyCredential | null;
  } catch (e) {
    throw fehlerUebersetzen(e);
  }
  if (!c) throw new PasskeyFehler('abgebrochen', 'Abgebrochen.');
  const kennung = b64url(new Uint8Array(c.rawId));
  const p = prfAus(c);
  if (!p || p.enabled === false) {
    await vergessenMelden(kennung);
    throw new PasskeyFehler('kein-prf', 'Dieser Browser oder Passwort-Manager kann mit Passkeys nicht entschlüsseln (PRF fehlt). Es bleibt beim Passwort. Tipp: aktuelles Safari (iOS 18) oder Chrome/Edge mit Google-Passwortmanager.');
  }
  let prf = p.results?.first;
  if (!prf) {
    // Viele Browser liefern das Geheimnis erst beim Anmelden: einmal direkt nachfragen
    try {
      prf = (await abfragen([{ kennung, salz }])).prf;
    } catch (e) {
      await vergessenMelden(kennung);
      throw fehlerUebersetzen(e);
    }
  }
  return verpacken(roh, prf, kennung, salz, geraet);
}

/** Mit einem der eingerichteten Passkeys den Datenschlüssel holen. */
export async function passkeyOeffnen(eintraege: PasskeyEintrag[]): Promise<{ roh: Bytes; eintrag: PasskeyEintrag }> {
  if (!eintraege.length) throw new PasskeyFehler('nicht-moeglich', 'Auf diesem Gerät ist kein Passkey eingerichtet.');
  let antwort: { kennung: string; prf: ArrayBuffer };
  try {
    antwort = await abfragen(eintraege.map((e) => ({ kennung: e.kennung, salz: unb64(e.salz) })));
  } catch (e) {
    throw fehlerUebersetzen(e);
  }
  const eintrag = eintraege.find((e) => e.kennung === antwort.kennung);
  const roh = eintrag ? await auspacken(eintrag, antwort.prf) : null;
  if (!eintrag || !roh) throw new PasskeyFehler('passt-nicht', 'Dieser Passkey passt nicht zu L.E.O. auf diesem Gerät. Bitte mit dem Passwort entsperren und den Passkey unter Mehr › Schutz neu einrichten.');
  return { roh, eintrag };
}

/** Dem Passwort-Manager sagen, dass es den Passkey nicht mehr gibt (wo der Browser das kann). */
export async function vergessenMelden(kennung: string) {
  const P = PublicKeyCredential as unknown as { signalUnknownCredential?: (o: { rpId: string; credentialId: string }) => Promise<void> };
  try { await P.signalUnknownCredential?.({ rpId: location.hostname, credentialId: kennung }); } catch { /* egal */ }
}
