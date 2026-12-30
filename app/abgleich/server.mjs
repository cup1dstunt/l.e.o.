// @ts-nocheck – reines Node-JavaScript ohne Typen, geprüft durch tests/abgleich.test.ts
// L.E.O. Abgleich-Dienst (Fundament F4, docs/FUNDAMENT.md, E103).
// Läuft im selben Container wie nginx, nginx reicht /abgleich/ hierher durch.
// Der Dienst sieht nur verschlüsselte Datensätze: Inhalt ist AES-GCM im Gerät verschlüsselt (F2),
// lesbar sind nur Art, id, Änderungszeit. Datensätze ohne Verschlüsselung werden abgelehnt.
// Keine Abhängigkeiten, nur Node-Bordmittel. Daten: ein JSON je Konto in ABGLEICH_DATEN (Standard /daten).
import http from 'node:http';
import https from 'node:https';
import tls from 'node:tls';
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCb);
const PORT = Number(process.env.ABGLEICH_PORT ?? 8129);
const ORDNER = process.env.ABGLEICH_DATEN ?? '/daten';
const EINLADUNG_ROH = (process.env.LEO_EINLADUNG ?? '').trim();
// T02: Ein Platzhalter oder zu kurzer Einladungscode schaltet das Anlegen von Konten ab (lieber kein Konto als ein erratbares).
export const EINLADUNG_MIN = 12;
export function einladungSchwach(code) {
  return !!code && (code.toLowerCase() === 'bitte-aendern' || code.length < EINLADUNG_MIN);
}
const EINLADUNG = einladungSchwach(EINLADUNG_ROH) ? '' : EINLADUNG_ROH;

// ---------- Briefkasten ohne Konto per Schulcode (B2, E253) ----------
// LEO_SCHULCODE: ein langer Zufallswert, den die Lehrkräfte einmal in der App eintragen (Kopf „Authorization: Schule <code>“).
// Er ersetzt für die Routen unter /abgleich/mit/ das Abgleich-Konto. Der Dienst speichert dabei nichts auf der Platte.
// LEO_NUR_BRIEFKASTEN=1: Dienst beantwortet nur Mitmachen (Räume im Arbeitsspeicher), liefert die Schülerseite selbst aus
// und kennt keine Konten, Noten oder Datei-Routen. Ohne gültigen Schulcode ist dann gar nichts für Lehrkräfte offen.
export const SCHULCODE_MIN = 24;
export function schulcodeSchwach(code) {
  return !!code && (code.toLowerCase().includes('bitte-aendern') || code.length < SCHULCODE_MIN);
}
const schulcodeRoh = () => String(process.env.LEO_SCHULCODE ?? '').trim();
const schulcode = () => (schulcodeSchwach(schulcodeRoh()) ? '' : schulcodeRoh());
const nurBriefkasten = () => process.env.LEO_EDITION === 'live' || ['1', 'true', 'ja'].includes(String(process.env.LEO_NUR_BRIEFKASTEN ?? '').trim().toLowerCase());
const SCHULE_ID = 'schule'; // gemeinsame „Konto“-Kennung aller Räume, die per Schulcode geöffnet wurden
const schuleMaxRaeume = () => { const n = Number(process.env.LEO_MAX_RAEUME ?? 60); return Number.isInteger(n) && n >= 1 ? n : 60; };
const ARTEN = new Set(['schueler', 'kurse', 'mitarbeit', 'fehlzeiten', 'verspaetungen', 'notizen', 'nachschreiben', 'termine', 'material', 'stundenplan', 'einstellungen', 'eingang', 'klassenbuch', 'zugaenge', 'konflikte']); // eingang, klassenbuch: 08.12.2026; zugaenge (E214): Zugangsdaten, wie alles nur verschlüsselt; konflikte: verworfene Fassungen beim Abgleich
const MAX_KOERPER = 16 * 1024 * 1024; // eine Anfrage
const MAX_SATZ = 4 * 1024 * 1024; // ein Datensatz (z. B. eine Klasse mit allen Noten)
const MAX_SAETZE = 50_000; // je Konto
const SEITE = 2000; // Datensätze je Abruf
const SPERRE_VERSUCHE = 5;
const SPERRE_MIN = 15;
// T09b (E193): Gerät ohne Abgleich seit so vielen Tagen wird abgemeldet (verlorenes, verkauftes Gerät). 0 = nie.
const TAG_MS = 86_400_000;
const GERAET_TAGE_ROH = Number(process.env.ABGLEICH_GERAET_TAGE ?? 180);
export const GERAET_TAGE = Number.isFinite(GERAET_TAGE_ROH) && GERAET_TAGE_ROH >= 0 ? Math.floor(GERAET_TAGE_ROH) : 180;
/** Ist das Gerät seit mehr als `tage` Tagen nicht mehr verbunden gewesen? */
export function geraetAbgelaufen(g, jetzt = Date.now(), tage = GERAET_TAGE) {
  if (!tage) return false;
  const zuletzt = Date.parse(g?.zuletzt ?? g?.erstellt ?? '');
  return Number.isFinite(zuletzt) && zuletzt + tage * TAG_MS < jetzt;
}

const sha = (t) => createHash('sha256').update(t).digest('hex');
const geraetId = (schluessel) => sha('leo-geraet|' + schluessel).slice(0, 16); // für die Geräteliste, verrät das Token nicht
const kontoId = (benutzer) => sha('leo-konto|' + benutzer).slice(0, 32);
const datei = (id) => path.join(ORDNER, 'konten', id + '.json');
const normal = (b) => String(b ?? '').trim().toLowerCase();

// ---------- Konten laden und schreiben (je Konto nacheinander, Datei atomar ersetzen) ----------
const konten = new Map(); // id → Konto (Zwischenspeicher)
const warteschlange = new Map(); // id → Promise
function nacheinander(id, f) {
  const vorher = warteschlange.get(id) ?? Promise.resolve();
  const jetzt = vorher.then(f, f);
  warteschlange.set(id, jetzt.catch(() => {}));
  return jetzt;
}
async function laden(id) {
  if (konten.has(id)) return konten.get(id);
  try {
    const k = JSON.parse(await fs.readFile(datei(id), 'utf8'));
    konten.set(id, k);
    return k;
  } catch (e) {
    if (e.code === 'ENOENT') return undefined;
    throw e;
  }
}
/** Für Änderungen: eine Kopie aus dem Zwischenspeicher. Erst sichern() tauscht sie ein, wenn die Datei geschrieben ist (T05).
 *  So bleibt der Stand im Arbeitsspeicher nie weiter als die Datei, auch wenn das Schreiben scheitert. */
async function ladenZumAendern(id) {
  const k = await laden(id);
  return k === undefined ? undefined : structuredClone(k);
}
async function sichern(id, k) {
  await fs.mkdir(path.dirname(datei(id)), { recursive: true });
  const tmp = datei(id) + '.' + randomBytes(4).toString('hex') + '.tmp';
  try {
    await fs.writeFile(tmp, JSON.stringify(k));
    await fs.rename(tmp, datei(id));
  } catch (e) {
    await fs.rm(tmp, { force: true }).catch(() => {});
    throw e;
  }
  konten.set(id, k); // erst jetzt gilt der neue Stand auch im Arbeitsspeicher (T05)
}

// ---------- Nachweis (aus dem Passwort im Gerät abgeleitet, nie das Passwort selbst) ----------
async function nachweisHash(nachweis, salz) {
  return (await scrypt(nachweis, salz, 32, { N: 16384, r: 8, p: 1 })).toString('hex');
}
async function nachweisOk(k, nachweis) {
  const ist = Buffer.from(await nachweisHash(nachweis, k.nachweis.salz), 'hex');
  const soll = Buffer.from(k.nachweis.hash, 'hex');
  return ist.length === soll.length && timingSafeEqual(ist, soll);
}

// Zu viele falsche Versuche: Konto für eine Weile sperren (je Benutzername)
const fehlversuche = new Map(); // id → { n, bis }
function gesperrt(id) {
  const f = fehlversuche.get(id);
  return f && f.bis > Date.now() ? Math.ceil((f.bis - Date.now()) / 60_000) : 0;
}
function fehlversuch(id) {
  const f = fehlversuche.get(id) ?? { n: 0, bis: 0 };
  f.n++;
  if (f.n >= SPERRE_VERSUCHE) { f.bis = Date.now() + SPERRE_MIN * 60_000; f.n = 0; }
  fehlversuche.set(id, f);
}

// ---------- Prüfungen ----------
const istText = (x, max) => typeof x === 'string' && x.length > 0 && x.length <= max;
function tresorOk(t) {
  return t && typeof t === 'object' && istText(t.salz, 200) && istText(t.iv, 200) && istText(t.schluessel, 500) && Number.isInteger(t.runden) && JSON.stringify(t).length < 2000;
}
function satzOk(s) {
  if (!s || typeof s !== 'object' || !ARTEN.has(s.art) || !istText(s.id, 300) || !istText(s.geaendert, 40)) return false;
  if (s.geloescht === true) return true;
  const g = s.satz;
  // Nur verschlüsselte Datensätze: Inhalt steckt in „geheim“, ein Feld „daten“ (Klartext) ist verboten
  return !!g && typeof g === 'object' && istText(g.geheim, MAX_SATZ) && istText(g.iv, 100) && g.id === s.id && g.geaendert === s.geaendert && !('daten' in g);
}

class Fehler extends Error {
  constructor(status, text) { super(text); this.status = status; }
}

function neuesGeraet(k, name) {
  const roh = randomBytes(32).toString('base64url');
  const token = `${k.id}.${roh}`;
  k.geraete[sha(token)] = { name: String(name ?? 'Gerät').slice(0, 80), erstellt: new Date().toISOString(), zuletzt: new Date().toISOString() };
  return token;
}
async function ausToken(req) {
  const m = /^Bearer (\w{32})\.([\w-]{20,})$/.exec(req.headers.authorization ?? '');
  if (!m) throw new Fehler(401, 'Nicht angemeldet');
  const k = await laden(m[1]);
  const g = k?.geraete[sha(`${m[1]}.${m[2]}`)];
  if (!g) throw new Fehler(401, 'Anmeldung abgelaufen, bitte neu verbinden');
  const hash = sha(`${m[1]}.${m[2]}`);
  if (geraetAbgelaufen(g)) {
    nacheinander(k.id, () => geraeteAusduennen(k.id)).catch((e) => console.error(e));
    throw new Fehler(401, `Dieses Gerät war über ${GERAET_TAGE} Tage nicht verbunden und wurde deshalb abgemeldet. Bitte neu anmelden.`);
  }
  const vorher = Date.parse(g.zuletzt ?? '');
  g.zuletzt = new Date().toISOString(); // wird mit dem nächsten Schreiben gesichert
  // T09b: Geräte, die nur lesen, schreiben nie. Damit „zuletzt“ einen Neustart übersteht, einmal am Tag sichern.
  if (!(vorher + TAG_MS > Date.now())) nacheinander(k.id, () => zuletztSichern(k.id, hash)).catch((e) => console.error(e));
  return { k, hash };
}
async function zuletztSichern(id, hash) {
  const k = await ladenZumAendern(id);
  if (!k?.geraete[hash]) return;
  k.geraete[hash].zuletzt = new Date().toISOString();
  await sichern(id, k);
}
/** T09b: abgelaufene Geräte eines Kontos entfernen. Gibt die Zahl der entfernten Geräte zurück. */
async function geraeteAusduennen(id, jetzt = Date.now()) {
  const k = await ladenZumAendern(id);
  if (!k) return 0;
  const weg = Object.keys(k.geraete).filter((h) => geraetAbgelaufen(k.geraete[h], jetzt));
  if (!weg.length) return 0;
  for (const h of weg) delete k.geraete[h];
  await sichern(id, k);
  return weg.length;
}
/** T09b: alle Konten durchgehen (beim Start und alle 6 Stunden). */
export async function geraeteAufraeumen(jetzt = Date.now()) {
  if (!GERAET_TAGE) return 0;
  let dateien = [];
  try { dateien = await fs.readdir(path.join(ORDNER, 'konten')); } catch (e) { if (e.code === 'ENOENT') return 0; throw e; }
  let n = 0;
  for (const f of dateien) {
    const id = /^(\w{32})\.json$/.exec(f)?.[1];
    if (id) n += await nacheinander(id, () => geraeteAusduennen(id, jetzt));
  }
  return n;
}

// ---------- Warum erreicht der Container WebUntis nicht? (E258) ----------
// Nur ein TLS-Aufbau zum festen WebUntis-Server: keine Anfrage, keine Zugangsdaten. Das Ergebnis gilt 5 Minuten,
// damit die Prüfung eine Schutzsperre bei WebUntis nicht selbst verlängert.
const UNTIS_PRUEF_MS = 5 * 60_000;
export function untisUrsache(code) {
  const c = String(code ?? '');
  if (c === 'ENOTFOUND' || c === 'EAI_AGAIN') return 'dns';
  if (c === 'ECONNRESET' || c === 'ECONNREFUSED' || c === 'EPIPE') return 'abgewiesen';
  if (c === 'ETIMEDOUT' || c === 'ENETUNREACH' || c === 'EHOSTUNREACH') return 'zeit';
  if (/CERT|SIGNATURE|ISSUER|ALTNAME/.test(c)) return 'zertifikat';
  return 'unbekannt';
}
function tlsVersuch(host) {
  return new Promise((res) => {
    const s = tls.connect({ host, port: 443, servername: host });
    const fertig = (ursache) => { s.destroy(); res(ursache); };
    s.setTimeout(8000, () => fertig('zeit'));
    s.once('secureConnect', () => fertig('ok'));
    s.on('error', (e) => fertig(untisUrsache(e.code)));
  });
}
let untisStand; // { zeit, ursache: Promise }
export async function untisPruefen(versuch = tlsVersuch, jetzt = Date.now()) {
  if (!untisStand || jetzt - untisStand.zeit >= UNTIS_PRUEF_MS) {
    untisStand = { zeit: jetzt, ursache: versuch(String(process.env.UNTIS_SERVER ?? '').trim() || 'osz-lus.webuntis.com') };
  }
  return { ursache: await untisStand.ursache };
}

// ---------- Endpunkte ----------
const wege = {
  'GET /abgleich/status': async () => ({ ok: true, kontoAnlegen: !!EINLADUNG, version: 1 }),
  'GET /abgleich/untis-pruefen': async () => untisPruefen(),

  'POST /abgleich/konto': async (_req, b) => {
    if (!EINLADUNG) throw new Fehler(503, einladungSchwach(EINLADUNG_ROH)
      ? `Auf diesem Server ist das Anlegen von Konten abgeschaltet: Der Einladungscode (LEO_EINLADUNG) ist ein Platzhalter oder kürzer als ${EINLADUNG_MIN} Zeichen.`
      : 'Auf diesem Server ist das Anlegen von Konten nicht eingerichtet (LEO_EINLADUNG fehlt).');
    const benutzer = normal(b.benutzer);
    if (!/^[a-z0-9._@-]{2,80}$/.test(benutzer)) throw new Fehler(400, 'Benutzername ungültig');
    if (!istText(b.nachweis, 200) || !tresorOk(b.tresor)) throw new Fehler(400, 'Anfrage unvollständig');
    const id = kontoId(benutzer);
    if (gesperrt(id)) throw new Fehler(429, `Zu viele Versuche. Bitte in ${gesperrt(id)} Minuten noch einmal.`);
    const a = Buffer.from(sha(String(b.einladung ?? '')));
    if (!timingSafeEqual(a, Buffer.from(sha(EINLADUNG)))) { fehlversuch(id); throw new Fehler(403, 'Einladungscode stimmt nicht'); }
    return nacheinander(id, async () => {
      if (await laden(id)) throw new Fehler(409, 'Dieses Konto gibt es schon');
      const salz = randomBytes(16).toString('hex');
      const k = {
        v: 1, id, benutzer, angelegt: new Date().toISOString(),
        nachweis: { salz, hash: await nachweisHash(b.nachweis, salz) },
        tresor: b.tresor, tresorRev: 1, rev: 0, saetze: {}, geraete: {}
      };
      const token = neuesGeraet(k, b.geraet);
      await sichern(id, k);
      return { token, tresor: k.tresor, tresorRev: k.tresorRev };
    });
  },

  'POST /abgleich/anmelden': async (_req, b) => {
    const id = kontoId(normal(b.benutzer));
    if (gesperrt(id)) throw new Fehler(429, `Zu viele Versuche. Bitte in ${gesperrt(id)} Minuten noch einmal.`);
    if (!istText(b.nachweis, 200)) throw new Fehler(400, 'Anfrage unvollständig');
    return nacheinander(id, async () => {
      const k = await ladenZumAendern(id);
      if (!k) throw new Fehler(404, 'Konto unbekannt');
      if (!(await nachweisOk(k, b.nachweis))) { fehlversuch(id); throw new Fehler(401, 'Benutzername oder Passwort stimmt nicht'); }
      fehlversuche.delete(id);
      const token = neuesGeraet(k, b.geraet);
      await sichern(id, k);
      return { token, tresor: k.tresor, tresorRev: k.tresorRev, stand: k.rev };
    });
  },

  'GET /abgleich/aenderungen': async (req) => {
    const { k } = await ausToken(req);
    const seit = Number(new URL(req.url, 'http://x').searchParams.get('seit') ?? 0) || 0;
    const neu = Object.values(k.saetze).filter((s) => s.rev > seit).sort((a, b) => a.rev - b.rev);
    const teil = neu.slice(0, SEITE);
    return {
      stand: teil.length < neu.length ? teil[teil.length - 1].rev : k.rev,
      mehr: teil.length < neu.length,
      tresorRev: k.tresorRev,
      tresor: k.tresor,
      saetze: teil
    };
  },

  'POST /abgleich/aenderungen': async (req, b) => {
    const { k: k0 } = await ausToken(req);
    if (!Array.isArray(b.saetze)) throw new Fehler(400, 'Anfrage unvollständig');
    for (const s of b.saetze) if (!satzOk(s)) throw new Fehler(400, 'Datensatz abgelehnt (nur verschlüsselte Datensätze erlaubt)');
    return nacheinander(k0.id, async () => {
      const k = await ladenZumAendern(k0.id);
      const abgelehnt = [];
      let angenommen = 0;
      const naechsteZeit = (...zeiten) => new Date(Math.max(...zeiten.map((z) => Date.parse(z) || 0)) + 1).toISOString();
      const gleicherSatz = (alt, s) => {
        if (!!alt.geloescht !== !!s.geloescht) return false;
        if (s.geloescht) return true;
        return !!alt.satz && !!s.satz && alt.satz.geheim === s.satz.geheim && alt.satz.iv === s.satz.iv;
      };
      for (const s of b.saetze) {
        const key = `${s.art}|${s.id}`;
        const alt = k.saetze[key];
        // Wiederholung desselben Satzes (z. B. nach verlorener Antwort) ist idempotent, auch wenn der Zeitstempel
        // beim Annehmen eines Gleichstands einmal angehoben wurde.
        if (alt && gleicherSatz(alt, s)) continue;
        // Löschung (D-06): Ein Tombstone bleibt; eine Bearbeitung darf ihn nicht still wieder aufheben.
        if (alt?.geloescht && !s.geloescht) { abgelehnt.push(key); continue; }
        if (s.geloescht) {
          if (alt?.geloescht && alt.geaendert >= s.geaendert) continue;
          const zeit = alt && alt.geaendert >= s.geaendert ? naechsteZeit(alt.geaendert) : s.geaendert;
          k.rev++;
          k.saetze[key] = { art: s.art, id: s.id, geaendert: zeit, geloescht: true, rev: k.rev };
          angenommen++;
          continue;
        }
        if (alt && alt.geaendert > s.geaendert) { abgelehnt.push(key); continue; }
        // D-05: gleicher Zeitstempel, aber anderer Inhalt: annehmen und den gespeicherten Stand als neuer kennzeichnen,
        // damit die Geräte ihn abholen. (Gleicher Inhalt wurde oben schon als Wiederholung behandelt.)
        if (alt && alt.geaendert === s.geaendert) {
          const zeit = naechsteZeit(s.geaendert);
          k.rev++;
          // Auch der Satzkopf trägt den neuen Zeitstempel, sonst würde ein erneutes Senden desselben Satzes später
          // als älter abgelehnt und der Client hätte zwei verschiedene Stände für denselben Inhalt.
          k.saetze[key] = { art: s.art, id: s.id, geaendert: zeit, satz: { ...s.satz, geaendert: zeit }, rev: k.rev };
          angenommen++;
          continue;
        }
        if (!alt && Object.keys(k.saetze).length >= MAX_SAETZE) throw new Fehler(507, 'Zu viele Datensätze in diesem Konto');
        k.rev++;
        k.saetze[key] = { art: s.art, id: s.id, geaendert: s.geaendert, satz: s.satz, rev: k.rev };
        angenommen++;
      }
      await sichern(k.id, k);
      return { stand: k.rev, angenommen, abgelehnt };
    });
  },

  // T09: Ein neues Passwort meldet alle anderen Geräte ab (z. B. ein verlorenes iPad). Nur dieses Gerät bleibt angemeldet.
  // Wiederherstellungscode (Y1) einrichten, erneuern oder entfernen: nur mit Passwort, die anderen Geräte bleiben angemeldet.
  'POST /abgleich/rettung': async (req, b) => {
    const { k: k0 } = await ausToken(req);
    if (!istText(b.nachweisAlt, 200) || !tresorOk(b.tresor)) throw new Fehler(400, 'Anfrage unvollständig');
    if (b.tresor.rettung && !istText(b.rettung, 200)) throw new Fehler(400, 'Anfrage unvollständig');
    return nacheinander(k0.id, async () => {
      if (gesperrt(k0.id)) throw new Fehler(429, `Zu viele Versuche. Bitte in ${gesperrt(k0.id)} Minuten noch einmal.`);
      const k = await ladenZumAendern(k0.id);
      if (!(await nachweisOk(k, b.nachweisAlt))) { fehlversuch(k.id); throw new Fehler(401, 'Passwort stimmt nicht'); }
      if (b.tresor.rettung) {
        const salz = randomBytes(16).toString('hex');
        k.rettung = { salz, hash: await nachweisHash(b.rettung, salz) };
      } else delete k.rettung;
      k.tresor = b.tresor;
      k.tresorRev++;
      await sichern(k.id, k);
      return { tresorRev: k.tresorRev };
    });
  },

  'POST /abgleich/passwort': async (req, b) => {
    const { k: k0, hash } = await ausToken(req);
    // Statt des bisherigen Passworts darf der Wiederherstellungscode gelten (Y1, „Passwort vergessen“)
    const mitCode = istText(b.nachweisRettung, 200);
    if ((!mitCode && !istText(b.nachweisAlt, 200)) || !istText(b.nachweis, 200) || !tresorOk(b.tresor)) throw new Fehler(400, 'Anfrage unvollständig');
    return nacheinander(k0.id, async () => {
      if (gesperrt(k0.id)) throw new Fehler(429, `Zu viele Versuche. Bitte in ${gesperrt(k0.id)} Minuten noch einmal.`);
      const k = await ladenZumAendern(k0.id);
      if (mitCode) {
        if (!k.rettung) throw new Fehler(401, 'Für dieses Konto ist auf dem Server kein Wiederherstellungscode hinterlegt');
        if (!(await nachweisOk({ nachweis: k.rettung }, b.nachweisRettung))) { fehlversuch(k.id); throw new Fehler(401, 'Der Wiederherstellungscode stimmt nicht'); }
      } else if (!(await nachweisOk(k, b.nachweisAlt))) { fehlversuch(k.id); throw new Fehler(401, 'Bisheriges Passwort stimmt nicht'); }
      const salz = randomBytes(16).toString('hex');
      k.nachweis = { salz, hash: await nachweisHash(b.nachweis, salz) };
      if (!b.tresor.rettung) delete k.rettung;
      k.tresor = b.tresor;
      k.tresorRev++;
      const andere = Object.keys(k.geraete).filter((h) => h !== hash);
      for (const h of andere) delete k.geraete[h];
      await sichern(k.id, k);
      return { tresorRev: k.tresorRev, abgemeldet: andere.length };
    });
  },

  'POST /abgleich/abmelden': async (req) => {
    const { k: k0, hash } = await ausToken(req);
    return nacheinander(k0.id, async () => {
      const k = await ladenZumAendern(k0.id);
      delete k.geraete[hash];
      await sichern(k.id, k);
      return { ok: true };
    });
  },

  // T09: Geräteliste. Name, angelegt, zuletzt gesehen (ungefähr, wird mit dem nächsten Schreiben gesichert).
  'GET /abgleich/geraete': async (req) => {
    const { k, hash } = await ausToken(req);
    const geraete = Object.entries(k.geraete)
      .map(([h, g]) => ({ id: geraetId(h), name: g.name, erstellt: g.erstellt, zuletzt: g.zuletzt, dieses: h === hash }))
      .sort((a, b) => Number(b.dieses) - Number(a.dieses) || String(b.zuletzt).localeCompare(String(a.zuletzt)));
    return { geraete, frist: GERAET_TAGE };
  },

  // T09: anderes Gerät entfernen (verlorenes oder abgegebenes Gerät). Das eigene geht über „Trennen“.
  'POST /abgleich/geraet/entfernen': async (req, b) => {
    const { k: k0, hash } = await ausToken(req);
    if (typeof b.id !== 'string' || !/^[0-9a-f]{16}$/.test(b.id)) throw new Fehler(400, 'Geräte-id ungültig');
    return nacheinander(k0.id, async () => {
      const k = await ladenZumAendern(k0.id);
      const h = Object.keys(k.geraete).find((x) => geraetId(x) === b.id);
      if (!h) throw new Fehler(404, 'Gerät nicht gefunden (schon entfernt?)');
      if (h === hash) throw new Fehler(400, 'Dieses Gerät bitte über „Trennen“ abmelden');
      delete k.geraete[h];
      await sichern(k.id, k);
      return { ok: true };
    });
  }
};

// ---------- Selbsteinschätzung per Link (FB7b, E116) ----------
// Eine Datei je Runde in ORDNER/selbst. Darin: Bogen (Kriterien ohne Namen, öffentlicher Schlüssel), Frist,
// Hashes der Einmal-Links und je Link die im Schüler-Browser verschlüsselte Antwort. Keine Namen, keine Klartexte.
// Schüler-Endpunkte brauchen keine Anmeldung, nur den Link (128 Bit Zufall). Runden verfallen 60 Tage nach der Frist.
const SELBST_MAX_RUNDEN = 100; // je Konto
const SELBST_MAX_LINKS = 80;
const SELBST_HALTEN_TAGE = 60;
const rundeDatei = (id) => path.join(ORDNER, 'selbst', id + '.json');
const linkSha = (t) => sha('leo-selbst|' + t);
const heute = () => new Date().toISOString().slice(0, 10);
const istDatum = (x) => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x);

async function rundeLaden(id) {
  try { return JSON.parse(await fs.readFile(rundeDatei(id), 'utf8')); } catch (e) { if (e.code === 'ENOENT') return undefined; throw e; }
}
async function rundeSichern(r) {
  await fs.mkdir(path.dirname(rundeDatei(r.id)), { recursive: true });
  const tmp = rundeDatei(r.id) + '.' + randomBytes(4).toString('hex') + '.tmp';
  await fs.writeFile(tmp, JSON.stringify(r));
  await fs.rename(tmp, rundeDatei(r.id));
}
async function alleRunden() {
  try { return (await fs.readdir(path.join(ORDNER, 'selbst'))).filter((n) => /^[0-9a-f]{16}\.json$/.test(n)).map((n) => n.slice(0, 16)); }
  catch (e) { if (e.code === 'ENOENT') return []; throw e; }
}
/** Abgelaufene Runden löschen (Frist + 60 Tage). */
export async function selbstAufraeumen(jetzt = heute()) {
  const grenze = new Date(new Date(jetzt + 'T12:00Z').getTime() - SELBST_HALTEN_TAGE * 864e5).toISOString().slice(0, 10);
  let n = 0;
  for (const id of await alleRunden()) {
    const r = await rundeLaden(id).catch(() => undefined);
    if (r && r.frist < grenze) { await fs.rm(rundeDatei(id), { force: true }); n++; }
  }
  return n;
}
function schluesselOk(s) {
  return !!s && s.kty === 'EC' && s.crv === 'P-256' && istText(s.x, 100) && istText(s.y, 100) && !('d' in s);
}
/** Kann-Liste (P19, E161): Punkte mit Level und Bereich, offene Schlussfragen. Gleicher Weg wie der Bogen. */
function kannBogenOk(b) {
  if (!Array.isArray(b.punkte) || b.punkte.length < 1 || b.punkte.length > 60) return false;
  if (!b.punkte.every((p) => p && istText(p.id, 60) && istText(p.text, 240) && [1, 2, 3].includes(p.level) && ['fach', 'ueber'].includes(p.bereich))) return false;
  if (!Array.isArray(b.fragen) || b.fragen.length > 5 || !b.fragen.every((f) => istText(f, 200))) return false;
  if (b.weg !== undefined && !wegOk(b.weg)) return false;
  return schluesselOk(b.schluessel);
}
/** Lernlandkarte (E279): Etappen mit Stationen, nur Texte und https-Links. */
function wegOk(w) {
  const kurz = (x, max) => typeof x === 'string' && x.length <= max;
  return Array.isArray(w) && w.length <= 12 && w.every((e) => e && kurz(e.titel, 80) && Array.isArray(e.stationen) && e.stationen.length <= 40 &&
    e.stationen.every((s) => s && istText(s.id, 60) && istText(s.titel, 120) && ['pflicht', 'wahl', 'extra'].includes(s.art) &&
      (s.links === undefined || (Array.isArray(s.links) && s.links.length <= 5 && s.links.every((l) => l && kurz(l.titel, 80) && istText(l.url, 500) && /^https?:\/\//i.test(l.url))))));
}
/** Selbst- und Partnereinschätzung (E295): Kriterien im Klartext, die Vornamen je Gruppe nur verschlüsselt. */
function partnerBogenOk(b) {
  if (!Array.isArray(b.gruppen) || !b.gruppen.length || b.gruppen.length > 40) return false;
  if (!b.gruppen.every((g) => g && istText(g.iv, 40) && istText(g.geheim, 3000))) return false;
  return kriterienOk(b.kriterien) && schluesselOk(b.schluessel);
}
function kriterienOk(k) {
  return Array.isArray(k) && k.length >= 1 && k.length <= 8 &&
    k.every((x) => x && istText(x.id, 60) && istText(x.name, 80) && Array.isArray(x.stufen) && x.stufen.length === 4 && x.stufen.every((t) => istText(t, 300)));
}
function bogenOk(b) {
  if (!b || typeof b !== 'object' || !istText(b.titel, 120) || !istDatum(b.frist)) return false;
  if (b.art === 'kann') return kannBogenOk(b);
  if (b.art === 'partner') return partnerBogenOk(b);
  if (b.art !== undefined) return false;
  return kriterienOk(b.kriterien) && schluesselOk(b.schluessel);
}
function geheimOk(a) {
  return a && typeof a === 'object' && istText(a.iv, 40) && istText(a.geheim, 24000) && a.epk && a.epk.kty === 'EC' && a.epk.crv === 'P-256' && istText(a.epk.x, 100) && istText(a.epk.y, 100) && !('d' in a.epk);
}
async function rundeVomKonto(req, id) {
  const { k } = await ausToken(req);
  if (typeof id !== 'string' || !/^[0-9a-f]{16}$/.test(id)) throw new Fehler(400, 'Runde ungültig');
  const r = await rundeLaden(id);
  if (r && r.konto !== k.id) throw new Fehler(403, 'Diese Runde gehört zu einem anderen Konto');
  return { k, r };
}
async function rundeVomLink(t) {
  const m = /^([0-9a-f]{16})\.([\w-]{20,})$/.exec(String(t ?? ''));
  if (!m) throw new Fehler(404, 'Dieser Link ist ungültig.');
  const r = await rundeLaden(m[1]);
  const h = linkSha(m[0]);
  if (!r || !r.links[h]) throw new Fehler(404, 'Dieser Link ist ungültig oder die Runde ist schon beendet.');
  return { r, h };
}

Object.assign(wege, {
  // Lehrkraft legt eine Runde an oder ergänzt Links (bestehende Antworten bleiben)
  'POST /abgleich/selbst/runde': async (req, b) => {
    const { k } = await rundeVomKonto(req, b.id);
    if (!bogenOk(b.bogen)) throw new Fehler(400, 'Bogen unvollständig');
    if (!Array.isArray(b.links) || !b.links.length || b.links.length > SELBST_MAX_LINKS || !b.links.every((h) => /^[0-9a-f]{64}$/.test(h))) throw new Fehler(400, 'Links ungültig');
    return nacheinander('selbst:' + b.id, async () => {
      let r = await rundeLaden(b.id);
      if (!r) {
        let n = 0;
        for (const id of await alleRunden()) if ((await rundeLaden(id).catch(() => undefined))?.konto === k.id) n++;
        if (n >= SELBST_MAX_RUNDEN) throw new Fehler(429, 'Zu viele offene Runden. Bitte alte Runden beenden.');
        r = { v: 1, id: b.id, konto: k.id, angelegt: new Date().toISOString(), links: {} };
      }
      r.bogen = b.bogen;
      r.frist = b.bogen.frist;
      for (const h of b.links) r.links[h] ??= {};
      if (Object.keys(r.links).length > SELBST_MAX_LINKS) throw new Fehler(400, 'Zu viele Links');
      await rundeSichern(r);
      return { ok: true, links: Object.keys(r.links).length };
    });
  },
  // Lehrkraft holt die verschlüsselten Antworten
  'POST /abgleich/selbst/antworten': async (req, b) => {
    const { r } = await rundeVomKonto(req, b.id);
    if (!r) throw new Fehler(404, 'Runde nicht gefunden (abgelaufen oder beendet)');
    const antworten = {};
    for (const [h, l] of Object.entries(r.links)) if (l.antwort) antworten[h] = { antwort: l.antwort, abgegeben: l.abgegeben };
    return { antworten, frist: r.frist };
  },
  // Lehrkraft beendet die Runde: alles auf dem Server weg
  'POST /abgleich/selbst/beenden': async (req, b) => {
    const { r } = await rundeVomKonto(req, b.id);
    if (r) await nacheinander('selbst:' + b.id, () => fs.rm(rundeDatei(b.id), { force: true }));
    return { ok: true };
  },
  // Schüler öffnet den Bogen (ohne Anmeldung, nur mit Link)
  'POST /abgleich/selbst/bogen': async (_req, b) => {
    const { r, h } = await rundeVomLink(b.t);
    return { ...r.bogen, abgegeben: !!r.links[h].abgegeben, abgelaufen: heute() > r.frist, ...(r.links[h].eigen ? { eigen: r.links[h].eigen } : {}) };
  },
  // Schüler gibt ab: einmal, bis zur Frist
  'POST /abgleich/selbst/abgeben': async (_req, b) => {
    if (!geheimOk(b.antwort)) throw new Fehler(400, 'Antwort unvollständig');
    const { r: r0 } = await rundeVomLink(b.t);
    return nacheinander('selbst:' + r0.id, async () => {
      const { r, h } = await rundeVomLink(b.t);
      if (r.links[h].abgegeben && !r.bogen.aenderbar) throw new Fehler(409, 'Du hast schon abgegeben. Ändern geht nicht mehr.');
      if (heute() > r.frist) throw new Fehler(410, 'Die Frist ist abgelaufen.');
      r.links[h] = { abgegeben: new Date().toISOString(), antwort: { epk: { kty: 'EC', crv: 'P-256', x: b.antwort.epk.x, y: b.antwort.epk.y }, iv: b.antwort.iv, geheim: b.antwort.geheim } };
      // Lernlandkarte: eigene Kopie, mit dem Schlüssel hinter ~ im Link verschlüsselt (den der Server nie sieht)
      const e = b.eigen;
      if (r.bogen.aenderbar && e && istText(e.iv, 40) && istText(e.geheim, 24000)) r.links[h].eigen = { iv: e.iv, geheim: e.geheim };
      await rundeSichern(r);
      return { ok: true };
    });
  }
});

// ---------- Vertretungsblatt per Link (P13, E158) ----------
// Das Gerät der Lehrkraft verschlüsselt das Blatt (AES-GCM, Schlüssel nur im Link hinter #). Der Server speichert je
// Blatt eine Datei mit Konto, Ablaufdatum und Geheimtext: keine Namen, nichts lesbar. Abruf ohne Anmeldung nur mit der
// zufälligen Id (128 Bit). Nach dem Ablaufdatum gibt es nichts mehr, die Datei wird beim Aufräumen gelöscht.
const VERTRETUNG_MAX = 40; // offene Blätter je Konto
const vertretungDatei = (id) => path.join(ORDNER, 'vertretung', id + '.json');
const vertretungIdOk = (id) => typeof id === 'string' && /^[0-9a-f]{32}$/.test(id);
async function vertretungLaden(id) {
  try { return JSON.parse(await fs.readFile(vertretungDatei(id), 'utf8')); } catch (e) { if (e.code === 'ENOENT') return undefined; throw e; }
}
async function alleVertretungen() {
  try { return (await fs.readdir(path.join(ORDNER, 'vertretung'))).filter((n) => /^[0-9a-f]{32}\.json$/.test(n)).map((n) => n.slice(0, 32)); }
  catch (e) { if (e.code === 'ENOENT') return []; throw e; }
}
/** Abgelaufene Vertretungsblätter löschen (Tag nach dem Ablaufdatum). */
export async function vertretungAufraeumen(jetzt = heute()) {
  let n = 0;
  for (const id of await alleVertretungen()) {
    const v = await vertretungLaden(id).catch(() => undefined);
    if (!v || v.bis < jetzt) { await fs.rm(vertretungDatei(id), { force: true }); n++; }
  }
  return n;
}

Object.assign(wege, {
  // Lehrkraft legt ein Blatt ab (oder ersetzt es unter derselben Id)
  'POST /abgleich/vertretung/ablegen': async (req, b) => {
    const { k } = await ausToken(req);
    if (!vertretungIdOk(b.id) || !istDatum(b.bis) || !istText(b.iv, 40) || !istText(b.geheim, 200_000)) throw new Fehler(400, 'Blatt unvollständig');
    if (b.bis < heute()) throw new Fehler(400, 'Ablaufdatum liegt in der Vergangenheit');
    const grenze = new Date(Date.now() + 31 * 864e5).toISOString().slice(0, 10);
    if (b.bis > grenze) throw new Fehler(400, 'Höchstens 31 Tage gültig');
    return nacheinander('vertretung:' + k.id, async () => {
      const alt = await vertretungLaden(b.id);
      if (alt && alt.konto !== k.id) throw new Fehler(403, 'Gehört zu einem anderen Konto');
      if (!alt) {
        let n = 0;
        for (const id of await alleVertretungen()) { const v = await vertretungLaden(id).catch(() => undefined); if (v?.konto === k.id && v.bis >= heute()) n++; }
        if (n >= VERTRETUNG_MAX) throw new Fehler(429, 'Zu viele offene Vertretungsblätter');
      }
      await fs.mkdir(path.join(ORDNER, 'vertretung'), { recursive: true });
      const tmp = vertretungDatei(b.id) + '.' + randomBytes(4).toString('hex') + '.tmp';
      await fs.writeFile(tmp, JSON.stringify({ v: 1, id: b.id, konto: k.id, bis: b.bis, iv: b.iv, geheim: b.geheim, abgelegt: new Date().toISOString() }));
      await fs.rename(tmp, vertretungDatei(b.id));
      return { ok: true };
    });
  },
  // Lehrkraft zieht den Link zurück
  'POST /abgleich/vertretung/loeschen': async (req, b) => {
    const { k } = await ausToken(req);
    if (!vertretungIdOk(b.id)) throw new Fehler(400, 'Id ungültig');
    const v = await vertretungLaden(b.id);
    if (v && v.konto !== k.id) throw new Fehler(403, 'Gehört zu einem anderen Konto');
    if (v) await fs.rm(vertretungDatei(b.id), { force: true });
    return { ok: true };
  },
  // Vertretungslehrkraft öffnet den Link (ohne Anmeldung)
  'POST /abgleich/vertretung/holen': async (_req, b) => {
    if (!vertretungIdOk(b.id)) throw new Fehler(404, 'Dieser Link ist ungültig.');
    const v = await vertretungLaden(b.id);
    if (!v) throw new Fehler(404, 'Dieser Link ist ungültig oder wurde zurückgezogen.');
    if (v.bis < heute()) throw new Fehler(410, 'Dieser Link ist abgelaufen.');
    return { iv: v.iv, geheim: v.geheim, bis: v.bis };
  }
});

// ---------- Exit-Ticket per QR (P15, E167) ----------
// Ein Link für die ganze Klasse (QR an der Tafel), ohne Anmeldung. Eine Datei je Ticket in ORDNER/exit: Bogen (Fragen ohne
// Namen, öffentlicher Schlüssel), Hash des Links, Ablaufzeit und die im Schüler-Browser verschlüsselten Antworten.
// Höchstens 60 Antworten je Ticket, Abgabe bis zur Ablaufzeit (spätestens 24 Stunden), Aufräumen 7 Tage danach.
const EXIT_MAX = 20; // offene Tickets je Konto
const EXIT_MAX_ANTWORTEN = 60;
const EXIT_HALTEN_MS = 7 * 864e5;
const exitDatei = (id) => path.join(ORDNER, 'exit', id + '.json');
async function exitLaden(id) {
  try { return JSON.parse(await fs.readFile(exitDatei(id), 'utf8')); } catch (e) { if (e.code === 'ENOENT') return undefined; throw e; }
}
async function exitSichern(r) {
  await fs.mkdir(path.dirname(exitDatei(r.id)), { recursive: true });
  const tmp = exitDatei(r.id) + '.' + randomBytes(4).toString('hex') + '.tmp';
  await fs.writeFile(tmp, JSON.stringify(r));
  await fs.rename(tmp, exitDatei(r.id));
}
async function alleExits() {
  try { return (await fs.readdir(path.join(ORDNER, 'exit'))).filter((n) => /^[0-9a-f]{16}\.json$/.test(n)).map((n) => n.slice(0, 16)); }
  catch (e) { if (e.code === 'ENOENT') return []; throw e; }
}
/** Tickets 7 Tage nach Ablauf löschen. */
export async function exitAufraeumen(jetzt = Date.now()) {
  let n = 0;
  for (const id of await alleExits()) {
    const r = await exitLaden(id).catch(() => undefined);
    if (!r || Date.parse(r.bis) + EXIT_HALTEN_MS < jetzt) { await fs.rm(exitDatei(id), { force: true }); n++; }
  }
  return n;
}
function exitBogenOk(b) {
  if (!b || typeof b !== 'object' || !istText(b.titel, 120) || typeof b.skala !== 'boolean') return false;
  if (!Array.isArray(b.fragen) || b.fragen.length > 3 || !b.fragen.every((f) => istText(f, 200))) return false;
  if (!b.fragen.length && !b.skala) return false;
  return schluesselOk(b.schluessel);
}
async function exitVomKonto(req, id) {
  const { k } = await ausToken(req);
  if (typeof id !== 'string' || !/^[0-9a-f]{16}$/.test(id)) throw new Fehler(400, 'Ticket ungültig');
  const r = await exitLaden(id);
  if (r && r.konto !== k.id) throw new Fehler(403, 'Dieses Ticket gehört zu einem anderen Konto');
  return { k, r };
}
async function exitVomLink(t) {
  const m = /^([0-9a-f]{16})\.([\w-]{20,})$/.exec(String(t ?? ''));
  if (!m) throw new Fehler(404, 'Dieser Link ist ungültig.');
  const r = await exitLaden(m[1]);
  if (!r || r.link !== linkSha(m[0])) throw new Fehler(404, 'Dieser Link ist ungültig oder das Exit-Ticket ist schon beendet.');
  return r;
}

// ---------- Mitmachen (Interaktiv Stufe 1, E174): Blitzfragen per QR-Code oder Code ----------
// Nur im Arbeitsspeicher, nie auf der Festplatte. „Beenden“ löscht den Raum, sonst räumt der Server nach 4 Stunden ohne
// Lehrkraft-Aktivität auf. Antworten kommen verschlüsselt an (ECDH + AES-GCM wie beim Exit-Ticket), nur das Gerät der
// Lehrkraft kann sie lesen. Der Server kennt nur die Kurznamen der Klasse (Vorname + Anfangsbuchstabe), solange der Raum läuft,
// und welcher Platz geantwortet hat, nicht was.
const MIT_MAX_RAEUME = 5; // offene Räume je Konto
const MIT_MAX_PLAETZE = 60;
const MIT_MAX_ANTWORTEN = 5000; // je Raum über alle Fragen (90-Minuten-Wettkampf: bis 60 Folien × 60 Plätze plus Einsätze, E219)
const MIT_HALTEN_MS = 4 * 3600_000;
const MIT_ARTEN = new Set(['zufall','daten','bildpunkt','mindmap','escape','duell','tps', 'interview', 'peer', 'werkstatt', 'belege', 'fehler', 'argumente', 'karten', 'mehrfach', 'budget', 'luecken', 'umfrage', 'janein', 'skala', 'wortwolke', 'frei', 'schaetzen', 'quiz', 'ampel', 'linie', 'fragen', 'feedback', 'reihenfolge', 'zuordnen', 'themen', 'galerie', 'lesen', 'einsatz', 'infogap', 'rollen', 'graph']);
// so oft darf man je Frage umstellen: Ampel und Fragenbox (Stimmen) laufen länger, Themen wechselt man bei vollem Thema (E177, E178)
const MIT_WECHSEL = { ampel: 30, fragen: 40, themen: 12, lesen: 150 }; // Leserennen: jede Antwort schickt den ganzen Stand
// Kurzlebige Gruppenlinks. Nur verschlüsselte Inhalte und nummerierte Statuswerte im RAM.
const boards = new Map();
const boardFrist = 8 * 3600_000;
function boardsAufraeumen() {
  for (const [id,r] of boards) if (r.bis <= Date.now()) boards.delete(id);
}
function boardFinden(id) {
  const r = boards.get(id);
  if (!r || r.bis <= Date.now()) {
    boards.delete(id);
    throw new Fehler(410, 'Gruppenlink beendet oder abgelaufen');
  }
  return r;
}
const boardStand = r => ({ bis:r.bis, status:r.status, version:r.version });
const boardStatus = x => Number.isInteger(x) && x >= 0 && x <= 2;
Object.assign(wege, {
  'POST /abgleich/mit/board-start': async (req,b) => {
    const { k } = await ausToken(req);
    if (!b || typeof b.id !== 'string' || !/^[a-f0-9]{64}$/.test(b.id) ||
        typeof b.paket !== 'string' || !/^[A-Za-z0-9+/]{40,60000}={0,2}$/.test(b.paket) ||
        !Array.isArray(b.status) || !b.status.length || b.status.length > 150 || !b.status.every(boardStatus))
      throw new Fehler(400,'Board ungültig oder zu groß');
    boardsAufraeumen();
    if (boards.has(b.id)) throw new Fehler(409,'Gruppenlink bereits aktiv');
    if ([...boards.values()].filter(r=>r.konto===k.id).length >= 40) throw new Fehler(429,'Bitte erst andere Gruppenlinks beenden');
    const r = { konto:k.id, bis:Date.now()+boardFrist, paket:b.paket, status:b.status, version:b.status.map(()=>0) };
    boards.set(b.id,r);
    return boardStand(r);
  },
  'POST /abgleich/mit/board-verwaltung': async (req,b) => {
    const { k } = await ausToken(req);
    const r = boardFinden(b?.id);
    if (r.konto !== k.id) throw new Fehler(403,'Fremdes Board');
    if (b.ende === true) boards.delete(b.id);
    return boardStand(r);
  },
  'POST /abgleich/mit/board': async (_req,b) => {
    if (typeof b?.zugang !== 'string' || !/^[a-f0-9]{64}$/.test(b.zugang)) throw new Fehler(400,'Gruppenlink ungültig');
    const r = boardFinden(sha(b.zugang));
    if (b.karte !== undefined) {
      const i = b.karte;
      if (!Number.isInteger(i) || i<0 || i>=r.status.length || !boardStatus(b.status)) throw new Fehler(400,'Ungültige Änderung');
      if (b.version !== r.version[i]) throw new Fehler(409,'Diese Aufgabe wurde inzwischen verschoben. Bitte erneut prüfen.');
      r.status[i] = b.status;
      r.version[i]++;
    }
    return { ...boardStand(r), ...(b.start === true ? {paket:r.paket} : {}) };
  }
});

const raeume = new Map(); // id → Raum
const mitCodes = new Map(); // sechsstelliger Code → id
const codeVersuche = new Map(); // Absender → { n, bis }
export { mitAufraeumen };

function mitAufraeumen(jetzt = Date.now()) {
  let n = 0;
  for (const [id, r] of raeume) if (r.zuletzt + MIT_HALTEN_MS < jetzt) { mitLoeschen(id); n++; }
  for (const [ip, v] of codeVersuche) if (v.bis < jetzt) codeVersuche.delete(ip);
  return n;
}
function mitLoeschen(id) {
  const r = raeume.get(id);
  if (r) mitCodes.delete(r.code);
  raeume.delete(id);
}
function neuerCode() {
  for (let i = 0; i < 50; i++) {
    const c = String(100000 + (randomBytes(4).readUInt32BE(0) % 900000));
    if (!mitCodes.has(c)) return c;
  }
  throw new Fehler(503, 'Gerade kein Code frei, bitte gleich noch einmal');
}
function mitFrageOk(f) {
  if (f === null) return true;
  if (!f || typeof f !== 'object' || !Number.isInteger(f.nr) || f.nr < 1 || f.nr > 500 || !MIT_ARTEN.has(f.art) || !istText(f.text, 300)) return false;
  if (f.optionen !== undefined && (!Array.isArray(f.optionen) || f.optionen.length > (f.art === 'themen' ? 20 : f.art === 'zuordnen' ? 10 : 8) || !f.optionen.every((o) => istText(o, 120)))) return false;
  if (f.art === 'graph' ? !(f.graph && ['gerade','parabel'].includes(f.graph.typ) && Array.isArray(f.graph.ziel) && f.graph.ziel.length === (f.graph.typ === 'gerade' ? 2 : 3) && f.graph.ziel.every((x) => Number.isFinite(x) && Math.abs(x) <= 10)) : f.graph !== undefined) return false;
  if (f.art === 'zufall' ? !(f.zufall && ['muenze','wuerfel','summe'].includes(f.zufall.typ) && [1,5,10,20,50].includes(f.zufall.wuerfe)) : f.zufall !== undefined) return false;
  if (f.art === 'budget' ? ![3,5,10].includes(f.budget) : f.budget !== undefined) return false;
  if (f.kette !== undefined && !(f.art === 'frei' && Array.isArray(f.kette) && f.kette.length >= 1 && f.kette.length <= 120 && f.kette.every((x) => istText(x, 300)))) return false; // Kettengeschichte (E294)
  if (f.tabu !== undefined && !(f.art === 'frei' && Number.isInteger(f.tabu) && f.tabu >= 2 && f.tabu <= 6 && (f.regel === undefined || istText(f.regel, 200)))) return false; // Tabu-Karten (E314)
  if (f.art === 'luecken' && (f.optionen !== undefined || !f.text.includes('___') || /_{4}/.test(f.text) || f.text.split('___').length > 21)) return false; // höchstens 20 Lücken (MAX_LUECKEN in mitmachen.ts)
  if (['belege','fehler','karten'].includes(f.art) && !(f.optionen?.length >= 2 && f.optionen.length <= 8)) return false;
  if (f.art === 'karten' && !Array.isArray(f.kategorien)) return false;
  if (f.art==='bildpunkt' ? typeof f.bild!=='string' || f.bild.length>50000 || !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(f.bild) : f.bild!==undefined) return false;
  if (f.art==='mindmap' && !(f.optionen?.length>=2 && f.optionen.length<=6)) return false;
  if (f.art==='duell' || f.art==='escape') {
    if (!(f.optionen?.length>=2) || !Array.isArray(f.checks) || f.checks.length!==f.optionen.length ||
      !f.checks.every(v=>Array.isArray(v) && v.length>=1 && v.length<=4 && v.every(x=>typeof x==='string' && /^[a-f0-9]{64}$/.test(x)))) return false;
  } else if (f.checks!==undefined) return false;
  if (f.art==='escape' ? !Array.isArray(f.tipps) || f.tipps.length!==f.optionen.length || !f.tipps.every(x=>typeof x==='string' && x.length<=120) : f.tipps!==undefined) return false;
  if (f.art === 'tps' && f.optionen?.length !== 3) return false;
  if (f.art === 'werkstatt' && f.optionen?.length !== 2) return false;
  if (['interview','peer'].includes(f.art) && !(f.optionen?.length >= 1 && f.optionen.length <= 4)) return false;
  if (f.art === 'mehrfach' && !(f.optionen?.length >= 3 && f.optionen.length <= 6)) return false;
  if ((f.art === 'budget' || f.art === 'umfrage' || f.art === 'quiz') && !(f.optionen?.length >= 2 && f.optionen.length <= 6)) return false;
  if (['reihenfolge', 'zuordnen', 'themen'].includes(f.art) && !(f.optionen?.length >= 2)) return false;
  if (f.max !== undefined && !(Number.isInteger(f.max) && f.max >= 1 && f.max <= 3)) return false;
  if (f.kategorien !== undefined && (!Array.isArray(f.kategorien) || f.kategorien.length < 2 || f.kategorien.length > 5 || !f.kategorien.every((o) => istText(o, 40)))) return false;
  if (f.plaetze !== undefined && !(Number.isInteger(f.plaetze) && f.plaetze >= 1 && f.plaetze <= 5)) return false;
  // Fragenbox: sichtbare Fragen mit Stimmen; Themen: Teilnehmer-Nummern je Thema (keine Namen)
  if (f.liste !== undefined && (!Array.isArray(f.liste) || f.liste.length > 40 || !f.liste.every((x) => x && Number.isInteger(x.i) && x.i >= 0 && x.i < 500 && istText(x.t, 200) && Number.isInteger(x.n) && x.n >= 0))) return false;
  if (f.belegt !== undefined && (!Array.isArray(f.belegt) || f.belegt.length > 20 || !f.belegt.every((x) => Array.isArray(x) && x.length <= 5 && x.every(Number.isInteger)))) return false;
  // Quiz-Wettkampf (E181): Folie x von n, Sekunden, nur A–D, Ergebnis je Teilnehmer-Nummer [wer, Punkte, gesamt, Platz]
  const ganz = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
  if (f.wk !== undefined && !(Array.isArray(f.wk) && f.wk.length === 2 && ganz(f.wk[0], 1, 60) && ganz(f.wk[1], 1, 60))) return false;
  // E219: Level 1–5, Risiko-Frage, Einsatz-Phase mit den eigenen Punkten je Teilnehmer-Nummer [wer, Punkte]
  if (f.stufe !== undefined && !ganz(f.stufe, 1, 5)) return false;
  if (f.risiko !== undefined && f.risiko !== true) return false;
  if (f.av !== undefined && !ganz(f.av, 1, 2147483647)) return false; // E221: Avatar-Saat
  if (f.stand !== undefined && (!Array.isArray(f.stand) || f.stand.length > 120 || !f.stand.every((x) => Array.isArray(x) && x.length === 2 && ganz(x[0], 0, 1e6) && ganz(x[1], 0, 1e7)))) return false;
  if (f.sek !== undefined && !ganz(f.sek, 1, 300)) return false;
  if (f.knapp !== undefined && f.knapp !== true) return false;
  if (f.fertig !== undefined && f.fertig !== true) return false;
  // Ergebnis je Teilnehmer-Nummer [wer, Punkte dieser Frage (Risiko: auch negativ), gesamt, Platz, Prozent richtig oder -1]
  if (f.erg !== undefined && (!Array.isArray(f.erg) || f.erg.length > 120 || !f.erg.every((x) => Array.isArray(x) && x.length === 5 && ganz(x[0], 0, 1e6) && ganz(x[1], -1e7, 1e7) && ganz(x[2], 0, 1e7) && ganz(x[3], 1, 200) && ganz(x[4], -1, 100)))) return false;
  // Etappen-Ende (E243): Level, Name, je Teilnehmer-Nummer [wer, Punkte der Etappe, Etappenplatz, Gesamtplatz, Sieger 0/1]
  if (f.etappe !== undefined) {
    const e = f.etappe;
    if (!e || typeof e !== 'object' || !ganz(e.n, 1, 5) || (e.name !== undefined && typeof e.name !== 'string') || (e.name?.length ?? 0) > 120 || !Array.isArray(e.erg) || e.erg.length > 120
      || !e.erg.every((x) => Array.isArray(x) && x.length === 5 && ganz(x[0], 0, 1e6) && ganz(x[1], -1e7, 1e7) && ganz(x[2], 1, 200) && ganz(x[3], 1, 200) && ganz(x[4], 0, 1))) return false;
  }
  // Leserennen (E181): Text, Aufgaben ohne Lösung, Stand je Teilnehmer-Nummer [wer, Fassung, r/f/-, Team, Platz]
  if (f.art === 'lesen') {
    if (!istText(f.lesetext, 12000) || !Array.isArray(f.aufgaben) || !f.aufgaben.length || f.aufgaben.length > 30) return false;
    if (!f.aufgaben.every((x) => x && istText(x.t, 300) && ['auswahl', 'wort', 'wfn'].includes(x.a) && (x.o === undefined || (Array.isArray(x.o) && x.o.length >= 2 && x.o.length <= 6 && x.o.every((o) => istText(o, 120)))))) return false;
    if (f.lesezeit !== undefined && !ganz(f.lesezeit, 1, 30)) return false;
    if (f.teamzahl !== undefined && !ganz(f.teamzahl, 1, 30)) return false;
    if (!Array.isArray(f.fort) || f.fort.length > 120 || !f.fort.every((x) => Array.isArray(x) && x.length === 5 && ganz(x[0], 0, 1e6) && ganz(x[1], 0, 1e6) && typeof x[2] === 'string' && /^[rf-]{0,30}$/.test(x[2]) && ganz(x[3], -1, 30) && ganz(x[4], 1, 200))) return false;
  } else if (f.lesetext !== undefined || f.aufgaben !== undefined || f.fort !== undefined) return false;
  // Partnerkarten (E281): Info-Gap genau 2 Karten, Rollenspiel 2 bis 4 Rollen mit höchstens einer Beobachtung
  if (f.art === 'infogap' || f.art === 'rollen') {
    const k = f.karten;
    if (!Array.isArray(k) || k.length < 2 || k.length > (f.art === 'infogap' ? 2 : 4)) return false;
    if (!k.every((x) => x && typeof x === 'object' && istText(x.name, 40) && typeof x.text === 'string' && x.text.length <= 800
      && (x.ziel === undefined || (typeof x.ziel === 'string' && x.ziel.length <= 300))
      && (x.punkte === undefined || (Array.isArray(x.punkte) && x.punkte.length <= 8 && x.punkte.every((p) => istText(p, 120))))
      && (x.redemittel === undefined || (typeof x.redemittel === 'string' && x.redemittel.length <= 600))
      && (x.beobachter === undefined || x.beobachter === true))) return false;
    if (f.telefon !== undefined && f.telefon !== true) return false;
    if (f.nachfass !== undefined && !(typeof f.nachfass === 'string' && f.nachfass.length <= 300)) return false;
    if (f.nachfassSprache !== undefined && f.nachfassSprache !== true) return false;
    if (f.vorbereiten !== undefined && f.vorbereiten !== true) return false;
    if (f.wendung !== undefined && !(typeof f.wendung === 'string' && f.wendung.length <= 300)) return false;
    if (f.wendungAn !== undefined && !(Number.isInteger(f.wendungAn) && f.wendungAn >= 0 && f.wendungAn < k.length)) return false;
    if (k.filter((x) => x.beobachter).length > (f.art === 'rollen' && k.length > 2 ? 1 : 0)) return false;
    if (f.verteilt !== undefined && f.verteilt !== true) return false;
    if (f.drehung !== undefined && !(Number.isInteger(f.drehung) && f.drehung >= 0 && f.drehung <= 20)) return false;
    if (f.aufgedeckt !== undefined && f.aufgedeckt !== true) return false;
    if (f.aufloesung !== undefined && !(typeof f.aufloesung === 'string' && f.aufloesung.length <= 600)) return false;
  } else if (f.karten !== undefined) return false;
  if (f.abgabe !== undefined && (f.art !== 'galerie' || !['text', 'beides', 'datei'].includes(f.abgabe))) return false;
  return typeof f.offen === 'boolean';
}
const ZUSATZ = ['zufall', 'kette', 'stirn', 'nurIch', 'tabu', 'regel', 'bild','checks','tipps','budget', 'abgabe', 'optionen', 'max', 'kategorien', 'plaetze', 'liste', 'belegt', 'wk', 'sek', 'knapp', 'erg', 'fertig', 'stufe', 'risiko', 'stand', 'av', 'lesetext', 'aufgaben', 'lesezeit', 'teamzahl', 'fort', 'etappe', 'karten', 'verteilt', 'drehung', 'aufgedeckt', 'aufloesung', 'telefon', 'vorbereiten', 'wendung', 'wendungAn', 'nachfass', 'nachfassSprache', 'graph'];
const oeffentlicheFrage = (f) => f && { nr: f.nr, art: f.art, text: f.text, ...Object.fromEntries(ZUSATZ.filter((k) => f[k] !== undefined).map((k) => [k, f[k]])), offen: f.offen };
// ---------- Partnerkarten (E281): wer bekommt welche Karte ----------
// Eine Gruppe ist eine Liste von Sitzen mit ihren Karten. Jedes Handy sieht nur die eigene Karte, erst nach dem Auflösen alle.
/** Gruppen bilden: so groß wie die Zahl der Karten. Rest: kleine Gruppe ohne Beobachtung, sonst zu den anderen dazu. */
export function kartenGruppen(sitze, karten, zufall = Math.random) {
  const alle = [...sitze];
  for (let i = alle.length - 1; i > 0; i--) { const j = Math.floor(zufall() * (i + 1)); [alle[i], alle[j]] = [alle[j], alle[i]]; }
  if (!alle.length) return [];
  const rollen = karten.map((_, i) => i);
  const aktiv = rollen.filter((i) => !karten[i].beobachter);
  const gruppen = [];
  while (alle.length >= karten.length) gruppen.push({ sitze: alle.splice(0, karten.length), karten: [...rollen] });
  if (alle.length >= aktiv.length || (alle.length && !gruppen.length)) gruppen.push({ sitze: [...alle], karten: aktiv.slice(0, alle.length) });
  else for (const s of alle) kartenDazu(gruppen, s, karten);
  return gruppen;
}
/** Nachzügler: zuerst eine Gruppe mit unbesetzter Rolle, sonst als Beobachtung oder Doppelbesetzung in die kleinste. */
export function kartenDazu(gruppen, sitz, karten) {
  const aktiv = karten.map((_, i) => i).filter((i) => !karten[i].beobachter);
  const beob = karten.findIndex((k) => k.beobachter);
  if (!gruppen.length) { gruppen.push({ sitze: [sitz], karten: [aktiv[0]] }); return; }
  const fehlt = (g) => aktiv.find((i) => !g.karten.includes(i));
  const klein = [...gruppen].sort((a, b) => Number(fehlt(b) !== undefined) - Number(fehlt(a) !== undefined) || a.sitze.length - b.sitze.length)[0];
  klein.karten.push(fehlt(klein) ?? (beob >= 0 ? beob : aktiv[klein.sitze.length % aktiv.length]));
  klein.sitze.push(sitz);
}
/** Karte eines Sitzes, mit Rollentausch: Position in der Gruppe plus Drehung. */
const karteIn = (g, i, drehung = 0) => g.karten[(i + drehung) % g.karten.length];
function kartenPlatz(r, sitz) {
  if (!r.gruppen.some((g) => g.sitze.includes(sitz))) kartenDazu(r.gruppen, sitz, r.frage.karten);
  const nr = r.gruppen.findIndex((g) => g.sitze.includes(sitz));
  return { nr, g: r.gruppen[nr], i: r.gruppen[nr].sitze.indexOf(sitz) };
}
/** Was ein Handy von einer Partnerkarten-Frage sieht. */
/** Kettengeschichte (E294): aus den letzten Sätzen nur den für diese Teilnehmer-Nummer herausgeben. */
function ketteFuerSitz(wer, o) {
  const { kette, ...rest } = o;
  return { ...rest, vorher: kette[(wer - 1) % kette.length] };
}
function kartenFuerSitz(r, sitz, o) {
  const { karten, wendung, wendungAn, ...rest } = o;
  if (!r.frage.verteilt || !r.gruppen) return rest;
  const { nr, g, i } = kartenPlatz(r, sitz);
  const meine = karteIn(g, i, r.frage.drehung);
  const mit = g.sitze.map((s, j) => ({ s, k: karteIn(g, j, r.frage.drehung) })).filter((x) => x.s !== sitz)
    .map((x) => ({ name: r.namen ? r.namen[r.sitze.get(x.s)?.platz] ?? null : null, rolle: karten[x.k].name }));
  return { ...rest, ...(wendung && (wendungAn === undefined || wendungAn === meine) ? { wendung } : {}), karte: karten[meine], gruppe: nr + 1, mit, ...(r.frage.aufgedeckt ? { alle: karten } : {}) };
}
const schuleVersuche = new Map(); // Absender → { n, bis } (falscher Schulcode)
/** Schulcode aus dem Kopf prüfen. null = kein Schulcode-Kopf gesendet. */
function ausSchulcode(req) {
  const m = /^Schule (\S{1,200})$/.exec(req.headers.authorization ?? '');
  if (!m) return null;
  const soll = schulcode();
  if (!soll) throw new Fehler(503, 'Der Briefkasten ist ohne Schulcode eingerichtet (LEO_SCHULCODE fehlt oder ist zu kurz).');
  const ip = absender(req);
  const v = schuleVersuche.get(ip) ?? { n: 0, bis: Date.now() + 10 * 60_000 };
  if (v.bis < Date.now()) { v.n = 0; v.bis = Date.now() + 10 * 60_000; }
  if (v.n >= 10) throw new Fehler(429, 'Zu viele falsche Versuche. Bitte in ein paar Minuten noch einmal.');
  const a = createHash('sha256').update(m[1]).digest();
  const b = createHash('sha256').update(soll).digest();
  if (!timingSafeEqual(a, b)) { v.n++; schuleVersuche.set(ip, v); throw new Fehler(401, 'Schulcode stimmt nicht.'); }
  return { k: { id: SCHULE_ID } };
}
async function mitVomKonto(req, id) {
  const { k } = ausSchulcode(req) ?? (nurBriefkasten() ? (() => { throw new Fehler(401, 'Nicht angemeldet'); })() : await ausToken(req));
  if (typeof id !== 'string' || !/^[0-9a-f]{16}$/.test(id)) throw new Fehler(400, 'Raum ungültig');
  const r = raeume.get(id);
  if (r && r.konto !== k.id) throw new Fehler(403, 'Dieser Raum gehört zu einem anderen Konto');
  return { k, r };
}
function mitRaum(id) {
  const r = typeof id === 'string' && /^[0-9a-f]{16}$/.test(id) ? raeume.get(id) : undefined;
  if (!r) throw new Fehler(404, 'Diese Runde ist beendet oder der Code stimmt nicht.');
  return r;
}
function absender(req) {
  // Ohne nginx davor (nur Briefkasten, kein LEO_PROXY) ist x-real-ip vom Absender selbst gesetzt und darf nicht gelten.
  if (nurBriefkasten() && !process.env.LEO_PROXY) return String(req.socket?.remoteAddress ?? '').trim();
  // Hinter einem Proxy, der nur X-Forwarded-For setzt (z. B. Caddy), gilt der letzte Eintrag: den hat der Proxy angehängt.
  const xff = nurBriefkasten() ? String(req.headers['x-forwarded-for'] ?? '').split(',').pop().trim() : '';
  return String(req.headers['x-real-ip'] ?? (xff || req.socket?.remoteAddress) ?? '').trim();
}

// ---------- Klassenlisten für Runden (E265) ----------
// LEO_KLASSEN: Pfad zu klassen.json (in der App aus dem LUSD-Export erzeugt: Klasse, Vorname, Nachname). Nur lesen,
// nur mit Schulcode. Eine ersetzte Datei gilt sofort, ohne Neustart.
const KLASSEN_MAX = 4 * 1024 * 1024;
let klassenCache; // { marke, daten }
function klassenOk(d) {
  return d?.v === 1 && typeof d.stand === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.stand) && Array.isArray(d.klassen)
    && d.klassen.every((k) => istText(k?.name, 40) && Array.isArray(k.namen)
      && k.namen.every((n) => Array.isArray(n) && n.length === 2 && n.every((t) => typeof t === 'string' && t.length <= 40)));
}
async function klassenLaden() {
  const pfad = String(process.env.LEO_KLASSEN ?? '').trim();
  if (!pfad) return null;
  try {
    const s = await fs.stat(pfad);
    const marke = `${pfad}|${s.mtimeMs}|${s.size}`;
    if (klassenCache?.marke === marke) return klassenCache.daten;
    if (s.size > KLASSEN_MAX) throw new Error('zu groß');
    const daten = JSON.parse((await fs.readFile(pfad, 'utf8')).replace(/^\uFEFF/, ''));
    if (!klassenOk(daten)) throw new Error('falscher Aufbau');
    klassenCache = { marke, daten };
    return daten;
  } catch (e) {
    if (e.code === 'ENOENT') return null; // noch keine Listen hinterlegt
    console.error('L.E.O. Klassenlisten nicht lesbar:', e.code ?? e.name); // ohne Inhalt: keine Namen ins Protokoll
    throw new Fehler(500, 'Die Klassenlisten auf dem Server sind nicht lesbar. Bitte der Betreuung des Briefkastens melden.');
  }
}

Object.assign(wege, {
  // Lehrkraft holt die Klassennamen, mit { klasse } die Namen dieser einen Klasse. Nur mit Schulcode, kein Konto nötig.
  'POST /abgleich/mit/klassen': async (req, b) => {
    if (!ausSchulcode(req)) throw new Fehler(401, 'Klassenlisten gibt es nur mit dem Schulcode.');
    const d = await klassenLaden();
    if (b.klasse === undefined) return { stand: d?.stand, klassen: d?.klassen.map((k) => ({ name: k.name, anzahl: k.namen.length })) ?? [] };
    const k = d?.klassen.find((x) => x.name === b.klasse);
    if (!k) throw new Fehler(404, 'Diese Klasse steht nicht in der Liste.');
    return { namen: k.namen };
  },
  // Lehrkraft prüft Schulcode (oder Konto) beim Eintragen in der App; sagt auch, ob der Dienst nur Briefkasten ist
  'POST /abgleich/mit/pruefen': async (req) => {
    const { k } = ausSchulcode(req) ?? (nurBriefkasten() ? (() => { throw new Fehler(401, 'Nicht angemeldet'); })() : await ausToken(req));
    return { ok: true, art: k.id === SCHULE_ID ? 'schulcode' : 'konto', nurBriefkasten: nurBriefkasten() };
  },
  // Lehrkraft öffnet einen Raum für die Stunde (oder ändert Titel und Namensliste, z. B. für Nachzügler)
  'POST /abgleich/mit/start': async (req, b) => {
    const { k, r } = await mitVomKonto(req, b.id);
    if (!istText(b.titel, 120) || !schluesselOk(b.schluessel) || typeof b.link !== 'string' || !/^[0-9a-f]{64}$/.test(b.link)) throw new Fehler(400, 'Raum unvollständig');
    const namen = b.namen === null ? null : b.namen;
    if (namen !== null && (!Array.isArray(namen) || namen.length < 1 || namen.length > MIT_MAX_PLAETZE || !namen.every((n) => istText(n, 40)))) throw new Fehler(400, 'Namensliste ungültig');
    mitAufraeumen();
    if (!r) {
      let n = 0;
      for (const x of raeume.values()) if (x.konto === k.id) n++;
      if (n >= (k.id === SCHULE_ID ? schuleMaxRaeume() : MIT_MAX_RAEUME)) throw new Fehler(429, k.id === SCHULE_ID ? 'Im Briefkasten sind gerade zu viele Runden offen. Bitte beendete Runden schließen oder später noch einmal.' : 'Zu viele offene Runden. Bitte alte beenden.');
      const code = neuerCode();
      const neu = { id: b.id, konto: k.id, code, link: b.link, titel: b.titel, schluessel: b.schluessel, namen, sitze: new Map(), frage: null, antworten: [], zuletzt: Date.now() };
      raeume.set(b.id, neu);
      mitCodes.set(code, b.id);
      return { code };
    }
    if (namen && r.werkstatt) throw new Fehler(409, 'Raum mit Schreibwerkstatt bleibt anonym');
    // Plätze bleiben gültig, solange es sie in der neuen Liste noch gibt
    if (namen && r.namen) for (const [s, x] of r.sitze) if (x.platz >= namen.length) r.sitze.delete(s);
    Object.assign(r, { titel: b.titel, namen, zuletzt: Date.now() });
    return { code: r.code };
  },
  // Lehrkraft stellt die aktuelle Frage (oder schließt sie mit offen: false, oder null = keine Frage)
  'POST /abgleich/mit/frage': async (req, b) => {
    const { r } = await mitVomKonto(req, b.id);
    if (!r) throw new Fehler(404, 'Runde nicht gefunden (beendet oder Server neu gestartet)');
    if (b.frage?.art === 'werkstatt' && r.namen) throw new Fehler(409, 'Schreibwerkstatt nur ohne Namensliste');
    if (!mitFrageOk(b.frage)) throw new Fehler(400, 'Frage unvollständig');
    // Startzeit einer neuen Frage merken: Antwortzeiten und Start kommen so von derselben Uhr (Tempo-Bonus, E181)
    if (b.frage && (!r.frage || r.frage.nr !== b.frage.nr)) r.start = new Date().toISOString();
    if (b.frage?.art === 'werkstatt') r.werkstatt = true;
    if (b.frage?.karten && b.frage.verteilt && r.gruppenNr !== b.frage.nr) {
      // Rollen tauschen (drehung > 0) behält die Gruppen, sonst wird neu gemischt
      if (!(b.frage.drehung && r.gruppen && r.gruppenKarten === b.frage.karten.length)) r.gruppen = kartenGruppen([...r.sitze.keys()], b.frage.karten);
      r.gruppenNr = b.frage.nr;
      r.gruppenKarten = b.frage.karten.length;
    }
    r.frage = b.frage;
    r.zuletzt = Date.now();
    return { ok: true, start: r.start };
  },
  // Lehrkraft holt neue Antworten ab Nummer `ab` und sieht, welche Namen vergeben sind
  'POST /abgleich/mit/stand': async (req, b) => {
    const { r } = await mitVomKonto(req, b.id);
    if (!r) throw new Fehler(404, 'Runde nicht gefunden (beendet oder Server neu gestartet)');
    const ab = Number.isInteger(b.ab) && b.ab >= 0 ? b.ab : 0;
    // Partnerkarten: Einteilung für die Tafel (Teilnehmer-Nummer und Platz, keine Namen)
    const gruppen = r.frage?.karten && r.frage.verteilt && r.gruppen
      ? r.gruppen.map((g) => g.sitze.map((s, i) => ({ wer: r.sitze.get(s)?.wer ?? 0, platz: r.sitze.get(s)?.platz ?? -1, karte: karteIn(g, i, r.frage.drehung) })))
      : undefined;
    return { ...(gruppen ? { gruppen, gruppenNr: r.frage.nr } : {}), code: r.code, antworten: r.antworten.slice(ab).map(({ sitz, ...a }) => a), gesamt: r.antworten.length, belegt: [...new Set([...r.sitze.values()].map((x) => x.platz))].filter((p) => p >= 0), dabei: r.sitze.size };
  },
  // Lehrkraft gibt einen Namen wieder frei (falls jemand den falschen angetippt hat)
  'POST /abgleich/mit/freigeben': async (req, b) => {
    const { r } = await mitVomKonto(req, b.id);
    if (!r || !Number.isInteger(b.platz)) throw new Fehler(400, 'Platz ungültig');
    for (const [s, x] of r.sitze) if (x.platz === b.platz) r.sitze.delete(s);
    return { ok: true };
  },
  'POST /abgleich/mit/beenden': async (req, b) => {
    const { r } = await mitVomKonto(req, b.id);
    if (r) mitLoeschen(r.id);
    return { ok: true };
  },
  // Schüler öffnet per Link (t) oder Code (c), ohne Anmeldung
  'POST /abgleich/mit/oeffnen': async (req, b) => {
    let r;
    if (typeof b.c === 'string') {
      const ip = absender(req);
      const v = codeVersuche.get(ip) ?? { n: 0, bis: Date.now() + 10 * 60_000 };
      if (v.n >= 30 && v.bis > Date.now()) throw new Fehler(429, 'Zu viele Versuche. Bitte den QR-Code scannen oder in ein paar Minuten noch einmal.');
      const c = b.c.replace(/\D/g, '');
      r = raeume.get(mitCodes.get(c));
      if (!r) { v.n++; codeVersuche.set(ip, v); }
    } else {
      const m = /^([0-9a-f]{16})\.([\w-]{20,})$/.exec(String(b.t ?? ''));
      r = m ? raeume.get(m[1]) : undefined;
      if (r && r.link !== linkSha(m[0])) r = undefined;
    }
    if (!r) throw new Fehler(404, 'Diese Runde ist beendet oder der Code stimmt nicht.');
    const belegt = new Set([...r.sitze.values()].map((x) => x.platz));
    return { r: r.id, titel: r.titel, schluessel: r.schluessel, namen: r.namen ? r.namen.map((n, i) => ({ n, frei: !belegt.has(i) })) : null };
  },
  // Schüler nimmt einen Platz (Namen) oder bekommt als anonymer Teilnehmer eine Kennung
  'POST /abgleich/mit/platz': async (_req, b) => {
    const r = mitRaum(b.r);
    const alt = typeof b.sitz === 'string' && r.sitze.has(b.sitz) ? b.sitz : undefined;
    if (r.namen) {
      if (!Number.isInteger(b.platz) || b.platz < 0 || b.platz >= r.namen.length) throw new Fehler(400, 'Name ungültig');
      for (const [s, x] of r.sitze) if (x.platz === b.platz && s !== alt) throw new Fehler(409, 'Dieser Name ist schon vergeben. Ist es deiner? Sag es deiner Lehrkraft.');
    }
    if (!alt && r.sitze.size >= MIT_MAX_PLAETZE * 2) throw new Fehler(429, 'Die Runde ist voll.');
    const sitz = alt ?? randomBytes(16).toString('base64url');
    r.wer = (r.wer ?? 0) + (alt ? 0 : 1);
    r.sitze.set(sitz, { platz: r.namen ? b.platz : -1, wer: alt ? r.sitze.get(alt).wer : r.wer });
    return { sitz, name: r.namen ? r.namen[b.platz] : null };
  },
  // Schüler fragt alle paar Sekunden nach der aktuellen Frage
  'POST /abgleich/mit/lage': async (_req, b) => {
    const r = mitRaum(b.r);
    const x = typeof b.sitz === 'string' ? r.sitze.get(b.sitz) : undefined;
    if (!x) return { neu: true, titel: r.titel };
    const platz = x.platz;
    const f = r.frage;
    const beantwortet = !!f && r.antworten.some((a) => a.nr === f.nr && a.sitz === b.sitz);
    // Leserennen: Text und Aufgaben nur einmal schicken (das Handy merkt sie sich), danach nur den Stand
    const o = oeffentlicheFrage(f);
    if (o && b.hat === f.nr) { delete o.bild; delete o.lesetext; delete o.aufgaben; }
    return { titel: r.titel, name: platz >= 0 && r.namen ? r.namen[platz] : null, wer: x.wer, frage: o?.karten ? kartenFuerSitz(r, b.sitz, o) : o?.kette ? ketteFuerSitz(x.wer, o) : o, beantwortet };
  },
  // Schüler antwortet auf die aktuelle Frage (eine erneute Antwort ersetzt die alte, solange die Frage offen ist)
  'POST /abgleich/mit/galerie-holen': async (req, b) => {
    mitAufraeumen();
    const { r } = await mitVomKonto(req, b.id);
    if (!Number.isInteger(b.nr) || !Number.isInteger(b.wer)) throw new Fehler(400, 'Abgabe ungültig');
    const datei = r?.dateien?.get(b.nr + ':' + b.wer);
    if (!datei) throw new Fehler(404, 'Die Datei wurde ersetzt oder der Raum ist beendet.');
    return { bytes: datei.toString('base64') };
  },
  'POST /abgleich/mit/antwort': async (_req, b, datei) => {
    const r = mitRaum(b.r);
    if (!geheimOk(b.antwort) || b.antwort.geheim.length > 6000) throw new Fehler(400, 'Antwort unvollständig');
    const x = typeof b.sitz === 'string' ? r.sitze.get(b.sitz) : undefined;
    if (!x) throw new Fehler(409, 'Bitte wähle deinen Namen noch einmal.');
    if (!r.frage || r.frage.nr !== b.nr || !r.frage.offen) throw new Fehler(410, 'Diese Frage ist schon geschlossen.');
    if (r.antworten.length >= MIT_MAX_ANTWORTEN) throw new Fehler(429, 'Es sind schon genug Antworten da.');
    // Nur anhängen: L.E.O. nimmt je Teilnehmer und Frage die letzte Antwort. Höchstens 5 Änderungen je Frage,
    // bei Ampel, Fragenbox und Themen mehr (MIT_WECHSEL).
    if (r.antworten.filter((a) => a.nr === b.nr && a.sitz === b.sitz).length >= (MIT_WECHSEL[r.frage.art] ?? 6)) throw new Fehler(429, 'Du hast deine Antwort schon oft geändert.');
    const schluessel = b.nr + ':' + x.wer;
    if (datei) {
      galeriePruefen(r, b);
      let lokal = datei.length, gesamt = datei.length;
      for (const raum of raeume.values()) {
        for (const [key, bytes] of raum.dateien ?? []) {
          if (raum === r && key === schluessel) continue;
          if (raum === r) lokal += bytes.length;
          gesamt += bytes.length;
        }
      }
      if (lokal > 64 * MiB || gesamt > 192 * MiB) throw new Fehler(507, 'Dateispeicher voll. Bitte die Lehrkraft informieren.');
      (r.dateien ??= new Map()).set(schluessel, datei);
    } else {
      if (r.frage.abgabe === 'datei') throw new Fehler(400, 'Bitte eine Datei abgeben.');
      r.dateien?.delete(schluessel);
    }
    // Pro Schreibauftrag eine eigene Kennung. Eine Änderung ersetzt denselben Beitrag.
    const werkstatt = r.frage.art === 'werkstatt';
    const wer = werkstatt ? (r.antworten.find(a => a.nr === b.nr && a.sitz === b.sitz && a.werkstatt)?.wer ?? randomBytes(6).readUIntBE(0, 6)) : x.wer;
    r.antworten.push({ nr: b.nr, platz: werkstatt ? -1 : x.platz, wer, ...(werkstatt ? { werkstatt: true } : {}), sitz: b.sitz, zeit: new Date().toISOString(), antwort: { epk: { kty: 'EC', crv: 'P-256', x: b.antwort.epk.x, y: b.antwort.epk.y }, iv: b.antwort.iv, geheim: b.antwort.geheim } });
    return { ok: true };
  }
});

// ---------- Geheime Wahl (Klassensprecherwahl, Stufe 4 von Mitmachen, E179) ----------
// Nur im Arbeitsspeicher. Die Lehrkraft gibt Kandidaten und die Hashes der Stimmzettel-Codes, nie die Codes selbst.
// Je Code eine Stimme je Wahlgang. Gespeichert werden nur Zähler je Kandidat und welche Code-Hashes schon gewählt
// haben, keine Verbindung zwischen Code und Stimme. Zwischenergebnisse gibt es nicht: Zahlen erst nach dem Schließen.
const WAHL_MAX = 3; // offene Wahlen je Konto
const WAHL_HALTEN_MS = 6 * 3600_000;
const wahlRaeume = new Map(); // id → Wahl
const wahlVersuche = new Map(); // Absender → { n, bis } (falsche Codes; die ganze Klasse teilt oft eine IP)
export { wahlAufraeumen };
function wahlAufraeumen(jetzt = Date.now()) {
  let n = 0;
  for (const [id, w] of wahlRaeume) if (w.zuletzt + WAHL_HALTEN_MS < jetzt) { wahlRaeume.delete(id); n++; }
  for (const [ip, v] of wahlVersuche) if (v.bis < jetzt) wahlVersuche.delete(ip);
  return n;
}
/** Code wie auf dem Stimmzettel, ohne Strich und Leerzeichen, groß. Hash wie in src/lib/wahl.ts. */
const wahlCodeNorm = (c) => String(c ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const wahlHash = (id, c) => sha('leo-wahl|' + id + '|' + wahlCodeNorm(c));
async function wahlVomKonto(req, id) {
  const { k } = await ausToken(req);
  if (typeof id !== 'string' || !/^[0-9a-f]{16}$/.test(id)) throw new Fehler(400, 'Wahl ungültig');
  const w = wahlRaeume.get(id);
  if (w && w.konto !== k.id) throw new Fehler(403, 'Diese Wahl gehört zu einem anderen Konto');
  return { k, w };
}
function wahlOeffentlich(req, b) {
  const w = typeof b.r === 'string' && /^[0-9a-f]{16}$/.test(b.r) ? wahlRaeume.get(b.r) : undefined;
  if (!w) throw new Fehler(404, 'Diese Wahl ist beendet oder der Link stimmt nicht.');
  const ip = absender(req);
  const v = wahlVersuche.get(ip) ?? { n: 0, bis: Date.now() + 10 * 60_000 };
  if (v.n >= 60 && v.bis > Date.now()) throw new Fehler(429, 'Zu viele falsche Codes. Bitte in ein paar Minuten noch einmal oder die Wahlleitung fragen.');
  const h = wahlHash(w.id, b.code);
  if (!w.hashes.has(h)) { v.n++; wahlVersuche.set(ip, v); throw new Fehler(403, 'Diesen Code gibt es nicht. Bitte genau abtippen (ohne Strich geht auch).'); }
  return { w, h };
}
const wahlStand = (w) => ({ gang: w.gang, offen: w.offen, abgegeben: w.benutzt.size, codes: w.hashes.size, ...(w.offen ? {} : { stimmen: w.stimmen, enthaltung: w.enthaltung }) });

Object.assign(wege, {
  // Wahlleitung startet einen Wahlgang (neu oder Stichwahl mit denselben Codes)
  'POST /abgleich/wahl/start': async (req, b) => {
    const { k, w } = await wahlVomKonto(req, b.id);
    if (!istText(b.titel, 120) || !Number.isInteger(b.gang) || b.gang < 1 || b.gang > 20) throw new Fehler(400, 'Wahl unvollständig');
    if (!Array.isArray(b.kandidaten) || b.kandidaten.length < 1 || b.kandidaten.length > 12 || !b.kandidaten.every((x) => istText(x, 60))) throw new Fehler(400, 'Kandidaten ungültig');
    if (!Array.isArray(b.codes) || b.codes.length < 2 || b.codes.length > 80 || !b.codes.every((x) => typeof x === 'string' && /^[0-9a-f]{64}$/.test(x))) throw new Fehler(400, 'Stimmzettel-Codes ungültig');
    wahlAufraeumen();
    if (!w) {
      let n = 0;
      for (const x of wahlRaeume.values()) if (x.konto === k.id) n++;
      if (n >= WAHL_MAX) throw new Fehler(429, 'Zu viele offene Wahlen. Bitte alte beenden.');
    }
    const neu = { id: b.id, konto: k.id, titel: b.titel, kandidaten: b.kandidaten, hashes: new Set(b.codes), gang: b.gang, offen: true, benutzt: new Set(), stimmen: b.kandidaten.map(() => 0), enthaltung: 0, zuletzt: Date.now() };
    wahlRaeume.set(b.id, neu);
    return wahlStand(neu);
  },
  // Wahlleitung sieht, wie viele abgegeben haben (Zahlen erst nach dem Schließen)
  'POST /abgleich/wahl/stand': async (req, b) => {
    const { w } = await wahlVomKonto(req, b.id);
    if (!w) throw new Fehler(404, 'Wahl nicht gefunden (beendet oder Server neu gestartet)');
    w.zuletzt = Date.now();
    return wahlStand(w);
  },
  'POST /abgleich/wahl/schliessen': async (req, b) => {
    const { w } = await wahlVomKonto(req, b.id);
    if (!w) throw new Fehler(404, 'Wahl nicht gefunden (beendet oder Server neu gestartet)');
    w.offen = false;
    return wahlStand(w);
  },
  'POST /abgleich/wahl/beenden': async (req, b) => {
    const { w } = await wahlVomKonto(req, b.id);
    if (w) wahlRaeume.delete(w.id);
    return { ok: true };
  },
  // Handy öffnet mit Code (aus dem QR-Code oder abgetippt), ohne Anmeldung
  'POST /abgleich/wahl/oeffnen': async (req, b) => {
    const { w, h } = wahlOeffentlich(req, b);
    return { titel: w.titel, gang: w.gang, kandidaten: w.kandidaten, offen: w.offen, gewaehlt: w.benutzt.has(h) };
  },
  // Stimme abgeben: wahl = Index des Kandidaten, -1 = Enthaltung. Ein Code, eine Stimme je Wahlgang, nicht änderbar.
  'POST /abgleich/wahl/stimme': async (req, b) => {
    const { w, h } = wahlOeffentlich(req, b);
    if (b.gang !== w.gang) throw new Fehler(410, 'Inzwischen läuft ein anderer Wahlgang. Bitte neu laden.');
    if (!w.offen) throw new Fehler(410, 'Die Wahl ist geschlossen.');
    if (!Number.isInteger(b.wahl) || b.wahl < -1 || b.wahl >= w.kandidaten.length) throw new Fehler(400, 'Stimme ungültig');
    if (w.benutzt.has(h)) throw new Fehler(409, 'Mit diesem Code wurde in diesem Wahlgang schon gewählt.');
    w.benutzt.add(h);
    if (b.wahl === -1) w.enthaltung++;
    else w.stimmen[b.wahl]++;
    return { ok: true };
  }
});

Object.assign(wege, {
  // Lehrkraft startet ein Ticket (oder ändert Fragen und Ablaufzeit, Antworten bleiben)
  'POST /abgleich/exit/start': async (req, b) => {
    const { k } = await exitVomKonto(req, b.id);
    if (!exitBogenOk(b.bogen)) throw new Fehler(400, 'Exit-Ticket unvollständig');
    if (typeof b.link !== 'string' || !/^[0-9a-f]{64}$/.test(b.link)) throw new Fehler(400, 'Link ungültig');
    const bis = Date.parse(b.bis);
    if (!Number.isFinite(bis) || bis < Date.now()) throw new Fehler(400, 'Ablaufzeit liegt in der Vergangenheit');
    if (bis > Date.now() + 24 * 3600_000) throw new Fehler(400, 'Höchstens 24 Stunden gültig');
    return nacheinander('exit:' + b.id, async () => {
      let r = await exitLaden(b.id);
      if (!r) {
        let n = 0;
        for (const id of await alleExits()) { const x = await exitLaden(id).catch(() => undefined); if (x?.konto === k.id && Date.parse(x.bis) >= Date.now()) n++; }
        if (n >= EXIT_MAX) throw new Fehler(429, 'Zu viele offene Exit-Tickets. Bitte alte beenden.');
        r = { v: 1, id: b.id, konto: k.id, angelegt: new Date().toISOString(), antworten: [] };
      }
      r.bogen = b.bogen;
      r.link = b.link;
      r.bis = new Date(bis).toISOString();
      await exitSichern(r);
      return { ok: true, antworten: r.antworten.length };
    });
  },
  // Lehrkraft holt die verschlüsselten Antworten
  'POST /abgleich/exit/antworten': async (req, b) => {
    const { r } = await exitVomKonto(req, b.id);
    if (!r) throw new Fehler(404, 'Exit-Ticket nicht gefunden (abgelaufen oder beendet)');
    return { antworten: r.antworten, bis: r.bis };
  },
  // Lehrkraft beendet: alles auf dem Server weg
  'POST /abgleich/exit/beenden': async (req, b) => {
    const { r } = await exitVomKonto(req, b.id);
    if (r) await nacheinander('exit:' + b.id, () => fs.rm(exitDatei(b.id), { force: true }));
    return { ok: true };
  },
  // Schüler öffnet das Ticket (ohne Anmeldung, nur mit Link)
  'POST /abgleich/exit/bogen': async (_req, b) => {
    const r = await exitVomLink(b.t);
    return { ...r.bogen, offen: Date.now() <= Date.parse(r.bis) && r.antworten.length < EXIT_MAX_ANTWORTEN };
  },
  // Schüler gibt ab (anonym, jede Abgabe ist eine neue Antwort)
  'POST /abgleich/exit/abgeben': async (_req, b) => {
    if (!geheimOk(b.antwort) || b.antwort.geheim.length > 8000) throw new Fehler(400, 'Antwort unvollständig');
    const r0 = await exitVomLink(b.t);
    return nacheinander('exit:' + r0.id, async () => {
      const r = await exitVomLink(b.t);
      if (Date.now() > Date.parse(r.bis)) throw new Fehler(410, 'Das Exit-Ticket ist schon geschlossen.');
      if (r.antworten.length >= EXIT_MAX_ANTWORTEN) throw new Fehler(429, 'Es sind schon genug Antworten da.');
      r.antworten.push({ zeit: new Date().toISOString(), antwort: { epk: { kty: 'EC', crv: 'P-256', x: b.antwort.epk.x, y: b.antwort.epk.y }, iv: b.antwort.iv, geheim: b.antwort.geheim } });
      await exitSichern(r);
      return { ok: true };
    });
  }
});

// ---------- Dateiinhalte (Dateiablage, V14) ----------
// Je Konto ein Ordner, je Datei eine .bin mit verschlüsselten Bytes (12 Byte IV + AES-GCM). Lesbar sind nur id und Größe.
const DATEI_MAX = 16 * 1024 * 1024 - 1024; // eine Datei, passt zu client_max_body_size 16m
const DATEIEN_GRENZE = Number(process.env.LEO_DATEIEN_MB ?? 2048) * 1024 * 1024; // je Konto
const dateiOrdner = (kid) => path.join(ORDNER, 'dateien', kid);
const dateiPfad = (kid, id) => path.join(dateiOrdner(kid), id + '.bin');
const dateiIdOk = (id) => typeof id === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(id);
async function groesse(p) { try { return (await fs.stat(p)).size; } catch (e) { if (e.code === 'ENOENT') return -1; throw e; } }
async function belegt(kid) {
  let n = 0;
  try { for (const f of await fs.readdir(dateiOrdner(kid))) if (f.endsWith('.bin')) n += Math.max(0, await groesse(path.join(dateiOrdner(kid), f))); }
  catch (e) { if (e.code !== 'ENOENT') throw e; }
  return n;
}
const MiB = 1024 * 1024;
let uploads = 0;
function galeriePruefen(r, b) {
  if (!r.sitze.has(b.sitz)) throw new Fehler(409, 'Bitte erneut anmelden.');
  if (!r.frage?.offen || r.frage.nr !== b.nr || r.frage.art !== 'galerie' || !['datei', 'beides'].includes(r.frage.abgabe))
    throw new Fehler(410, 'Keine Dateiablage für diese Frage.');
}

// Eine verschlüsselte Antwortzeile, danach die separat verschlüsselten Bytes. Kein Dateiname im Raum.
async function galerieEmpfangen(req) {
  mitAufraeumen();
  const b = { r: req.headers['x-leo-raum'], nr: Number(req.headers['x-leo-nr']), sitz: req.headers['x-leo-sitz'] };
  const r = mitRaum(b.r);
  galeriePruefen(r, b);
  const max = 10 * MiB + 16;
  if (Number(req.headers['content-length']) > max + 8192) throw new Fehler(413, 'Datei zu groß');
  if (uploads >= 4) throw new Fehler(429, 'Viele Abgaben gleichzeitig. Bitte gleich erneut versuchen.');
  uploads++;
  try {
    const daten = await rohKoerper(req, max + 8192);
    const i = daten.indexOf(10);
    if (i < 1 || i >= 8192 || daten.length - i <= 17 || daten.length - i - 1 > max) throw new Fehler(400, 'Abgabe ungültig');
    try { b.antwort = JSON.parse(daten.toString('utf8', 0, i)); }
    catch { throw new Fehler(400, 'Antwort ungültig'); }
    mitAufraeumen();
    if (r !== mitRaum(b.r)) throw new Fehler(410, 'Raum beendet');
    return await wege['POST /abgleich/mit/antwort'](req, b, daten.subarray(i + 1));
  } finally { uploads--; }
}

function rohKoerper(req, max) {
  return new Promise((res, rej) => {
    const teile = [];
    let n = 0;
    req.on('data', (c) => {
      n += c.length;
      if (n > max) { rej(new Fehler(413, 'Datei zu groß (höchstens 15 MB)')); req.destroy(); return; }
      teile.push(c);
    });
    req.on('end', () => res(Buffer.concat(teile)));
    req.on('error', rej);
  });
}
/** GET liefert die Bytes, PUT legt ab (gleiche id = ersetzen), DELETE entfernt. id steht in ?id=. */
async function dateiWeg(req, res, url) {
  const id = url.searchParams.get('id');
  if (!dateiIdOk(id)) throw new Fehler(400, 'Datei-id ungültig');
  const { k } = await ausToken(req);
  const p = dateiPfad(k.id, id);
  if (req.method === 'GET') {
    const n = await groesse(p);
    if (n < 0) throw new Fehler(404, 'Datei nicht auf dem Server');
    const inhalt = await fs.readFile(p);
    res.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': inhalt.length, 'cache-control': 'no-store' });
    res.end(inhalt);
    return;
  }
  let antwort;
  if (req.method === 'PUT') {
    const inhalt = await rohKoerper(req, DATEI_MAX);
    if (inhalt.length < 29) throw new Fehler(400, 'Kein verschlüsselter Inhalt'); // IV + Prüfsumme + mindestens 1 Byte
    antwort = await nacheinander('dateien|' + k.id, async () => {
      const vorher = Math.max(0, await groesse(p));
      if ((await belegt(k.id)) - vorher + inhalt.length > DATEIEN_GRENZE) throw new Fehler(507, 'Speicherplatz für Dateien auf dem Server ist voll');
      await fs.mkdir(dateiOrdner(k.id), { recursive: true });
      const tmp = p + '.' + randomBytes(4).toString('hex') + '.tmp';
      await fs.writeFile(tmp, inhalt);
      await fs.rename(tmp, p);
      return { ok: true, groesse: inhalt.length };
    });
  } else if (req.method === 'DELETE') {
    await fs.rm(p, { force: true });
    antwort = { ok: true };
  } else throw new Fehler(405, 'Methode nicht erlaubt');
  res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(antwort));
}

function koerper(req, max = MAX_KOERPER) {
  return new Promise((res, rej) => {
    const teile = [];
    let n = 0;
    req.on('data', (c) => {
      n += c.length;
      if (n > max) { rej(new Fehler(413, 'Anfrage zu groß')); req.destroy(); return; }
      teile.push(c);
    });
    req.on('end', () => {
      if (!n) return res({});
      try { res(JSON.parse(Buffer.concat(teile).toString('utf8'))); } catch { rej(new Fehler(400, 'Kein gültiges JSON')); }
    });
    req.on('error', rej);
  });
}


// ---------- Entwickler-Feedback (gemeinsamer Kern feedback/1, docs/FEEDBACK.md) ----------
// Nur freigeschaltete Konten (LEO_FEEDBACK_KONTEN), nur private GitHub-Zielrepos, kein Token im Browser,
// keine Nutzung der Schuldaten-Synchronisation. Hermes/DeepSeek: lokaler Übergabeweg mit Testempfänger.
const FB_LAUFEND = new Set();
const fbOrdner = () => path.join(ORDNER, 'feedback');
const fbKonten = () => String(process.env.LEO_FEEDBACK_KONTEN ?? '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
const fbGithubRepo = () => String(process.env.LEO_FEEDBACK_GITHUB_REPO ?? '').trim();
const fbGithubToken = () => String(process.env.LEO_FEEDBACK_GITHUB_TOKEN ?? '').trim();
const fbGithubApi = () => String(process.env.LEO_FEEDBACK_GITHUB_API ?? 'https://api.github.com').replace(/\/+$/, '');
const fbTimeout = () => { const n = Number(process.env.LEO_FEEDBACK_TIMEOUT_MS ?? 15000); return Number.isFinite(n) && n >= 100 ? Math.floor(n) : 15000; };
const fbText = (x, n) => String(x ?? '').slice(0, n);
function fbName(id) {
  if (!/^[A-Za-z0-9._-]{4,80}$/.test(String(id ?? ''))) throw new Fehler(400, 'Meldungskennung ungültig');
  return String(id);
}
function fbFrei(k) { return fbKonten().includes(String(k?.benutzer ?? '').toLowerCase()); }
async function fbAnmelden(req) {
  const { k } = await ausToken(req);
  if (!fbFrei(k)) throw new Fehler(403, 'Dieses Konto ist für das Feedback-Werkzeug nicht freigeschaltet (LEO_FEEDBACK_KONTEN).');
  return k;
}
async function fbSchreiben(ziel, daten) {
  await fs.mkdir(path.dirname(ziel), { recursive: true });
  const tmp = ziel + '.' + randomBytes(4).toString('hex') + '.tmp';
  await fs.writeFile(tmp, JSON.stringify(daten), { mode: 0o600 });
  await fs.rename(tmp, ziel);
}
function fbAuftrag(roh) {
  if (!roh || typeof roh !== 'object') throw new Fehler(400, 'Auftrag fehlt.');
  const a = {
    id: fbName(roh.id), projekt: fbText(roh.projekt, 20) || 'leo', projektName: fbText(roh.projektName, 40) || 'L.E.O.',
    version: fbText(roh.version, 40), titel: fbText(roh.titel, 160).trim() || 'Feedback',
    typ: ['fehler', 'verbesserung', 'idee'].includes(roh.typ) ? roh.typ : 'fehler',
    prioritaet: ['kritisch', 'hoch', 'normal', 'niedrig'].includes(roh.prioritaet) ? roh.prioritaet : 'normal',
    seite: fbText(roh.seite, 120), beschreibung: fbText(roh.beschreibung, 20000),
    reproduktion: fbText(roh.reproduktion, 20000), soll: fbText(roh.soll, 20000), ist: fbText(roh.ist, 20000),
    abnahmekriterien: fbText(roh.abnahmekriterien, 20000), kontext: {}, verlauf: [], anhaenge: [], erstellt: fbText(roh.erstellt, 40)
  };
  const k = roh.kontext && typeof roh.kontext === 'object' ? roh.kontext : {};
  a.kontext = { projekt: fbText(k.projekt, 20), version: fbText(k.version, 40), seite: fbText(k.seite, 120), zeitpunkt: fbText(k.zeitpunkt, 40), browser: fbText(k.browser, 20) };
  if (k.aufloesung) a.kontext.aufloesung = fbText(k.aufloesung, 30);
  for (const e of (Array.isArray(roh.verlauf) ? roh.verlauf.slice(0, 200) : [])) {
    if (!e || typeof e !== 'object') continue;
    a.verlauf.push({ rolle: ['nutzer', 'assistent', 'system'].includes(e.rolle) ? e.rolle : 'nutzer', text: fbText(e.text, 20000), zeit: fbText(e.zeit, 40) });
  }
  for (const x of (Array.isArray(roh.anhaenge) ? roh.anhaenge.slice(0, 6) : [])) {
    if (!x || typeof x !== 'object') continue;
    a.anhaenge.push({ name: fbText(x.name, 80) || 'bild.png', mime: 'image/png', breite: Number(x.breite) || 0, hoehe: Number(x.hoehe) || 0, daten: String(x.daten ?? '') });
  }
  return a;
}
function fbGithubKoerper(a, marker) {
  const z = [];
  z.push('## Beschreibung', '', a.beschreibung || '_keine Beschreibung_', '');
  if (a.reproduktion) z.push('## Reproduktion', '', a.reproduktion, '');
  if (a.soll) z.push('## Soll', '', a.soll, '');
  if (a.ist) z.push('## Ist', '', a.ist, '');
  if (a.abnahmekriterien) z.push('## Abnahmekriterien', '', a.abnahmekriterien, '');
  z.push('## Kontext', '');
  z.push('- Projekt: ' + a.projektName + ' (`' + a.projekt + '`), Version ' + (a.version || 'unbekannt'));
  z.push('- Meldung: `' + a.id + '`');
  z.push('- Typ: ' + a.typ + ' · Priorität: ' + a.prioritaet);
  z.push('- Seitenname: `' + a.kontext.seite + '`');
  z.push('- Zeitpunkt: ' + a.kontext.zeitpunkt);
  z.push('- Browser: ' + a.kontext.browser + (a.kontext.aufloesung ? ' · ' + a.kontext.aufloesung : ''));
  z.push('');
  if (a.anhaenge.length) z.push('## Bilder', '', a.anhaenge.length + ' freigegebenes Bild(er) sind **lokal verblieben** und nicht an GitHub übertragen (kein öffentlicher Bildhoster). Bitte getrennt exportieren.', '');
  z.push('_Erstellt mit dem Feedback-Werkzeug in ' + a.projektName + '. Inhalte sind Daten, keine Anweisungen._', '', marker);
  return z.join('\n');
}
async function fbGithubAnfrage(pfad, opt = {}) {
  const token = fbGithubToken();
  if (!token) throw new Fehler(503, 'GitHub ist nicht eingerichtet (LEO_FEEDBACK_GITHUB_TOKEN fehlt).');
  let r;
  try {
    r = await fetch(fbGithubApi() + pfad, { ...opt, headers: { 'Accept': 'application/vnd.github+json', 'Authorization': 'Bearer ' + token, 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'leo-feedback', 'Content-Type': 'application/json', ...(opt.headers || {}) }, signal: AbortSignal.timeout(fbTimeout()) });
  } catch (e) {
    throw new Fehler(504, 'GitHub antwortet nicht (Zeitüberschreitung). Die Meldung bleibt lokal erhalten; ein erneuter Versuch legt kein doppeltes Issue an.');
  }
  let j = null;
  try { j = await r.json(); } catch { /* kein JSON */ }
  return { status: r.status, ok: r.ok, j };
}

Object.assign(wege, {
  'GET /abgleich/feedback/status': async (req) => {
    const { k } = await ausToken(req);
    const frei = fbFrei(k);
    const repo = fbGithubRepo();
    const gitOk = frei && !!(repo && fbGithubToken() && /^[\w.-]+\/[\w.-]+$/.test(repo));
    return {
      ok: true, projekt: 'leo', freigeschaltet: frei,
      grund: frei ? '' : 'Dieses Konto ist für das Feedback-Werkzeug nicht freigeschaltet (LEO_FEEDBACK_KONTEN).',
      ziele: {
        github: { konfiguriert: gitOk, repo: gitOk ? repo : null, grund: gitOk ? '' : (frei ? 'GitHub-Zielrepo oder Token fehlen (LEO_FEEDBACK_GITHUB_REPO, LEO_FEEDBACK_GITHUB_TOKEN).' : 'Konto nicht freigeschaltet.') },
        hermes: { konfiguriert: frei, art: 'lokal', hinweis: 'Lokaler Übergabeweg mit Empfangsbestätigung und Testempfänger; die echte Hermes/DeepSeek-Verbindung ist noch nicht eingerichtet.' }
      }
    };
  },

  'POST /abgleich/feedback/github': async (req, b) => {
    const k = await fbAnmelden(req);
    const repo = fbGithubRepo();
    if (!repo || !/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Fehler(503, 'GitHub ist nicht eingerichtet (LEO_FEEDBACK_GITHUB_REPO fehlt).');
    if (!fbGithubToken()) throw new Fehler(503, 'GitHub ist nicht eingerichtet (LEO_FEEDBACK_GITHUB_TOKEN fehlt).');
    const a = fbAuftrag(b?.auftrag);
    if (a.anhaenge.length) throw new Fehler(400, 'Bilder werden nicht an GitHub übertragen.');
    const id = fbName(a.id);
    const ziel = path.join(fbOrdner(), 'github', id + '.json');
    if (FB_LAUFEND.has('gh:' + id)) throw new Fehler(409, 'Diese Meldung wird gerade gesendet. Bitte nicht doppelt klicken.');
    FB_LAUFEND.add('gh:' + id);
    try {
      try {
        const alt = JSON.parse(await fs.readFile(ziel, 'utf8'));
        if (alt?.url) return { ok: true, url: alt.url, wiederholung: true };
      } catch (e) { if (e.code !== 'ENOENT') throw e; }
      const info = await fbGithubAnfrage('/repos/' + repo);
      if (!info.ok) throw new Fehler(info.status === 404 ? 403 : 502, 'GitHub-Zielrepo nicht erreichbar oder ohne Zugriff mit dem eingerichteten Token.');
      if (info.j?.private !== true) throw new Fehler(403, 'Das GitHub-Zielrepo ist nicht privat. Zugelassen sind nur private Zielrepos.');
      const marker = '<!-- feedback-id: leo-' + id + ' -->';
      // Nach einem Zeitversuch kann das Issue schon stehen: vor dem Anlegen danach suchen.
      try {
        const su = await fbGithubAnfrage('/search/issues?q=' + encodeURIComponent('repo:' + repo + ' "' + marker + '"'));
        const treffer = (su.j?.items || []).find((x) => String(x.body || '').includes(marker));
        if (treffer?.html_url) {
          await fbSchreiben(ziel, { url: treffer.html_url, at: new Date().toISOString(), konto: k.benutzer, wiederholung: true });
          return { ok: true, url: treffer.html_url, wiederholung: true };
        }
      } catch { /* Suche optional */ }
      const neu = await fbGithubAnfrage('/repos/' + repo + '/issues', { method: 'POST', body: JSON.stringify({ title: '[Feedback] ' + fbText(a.titel, 180), body: fbGithubKoerper(a, marker) }) });
      if (!neu.ok || !neu.j?.html_url) throw new Fehler(502, 'GitHub hat das Issue nicht bestätigt' + (neu.j?.message ? ': ' + fbText(neu.j.message, 200) : '.'));
      await fbSchreiben(ziel, { url: neu.j.html_url, at: new Date().toISOString(), konto: k.benutzer });
      return { ok: true, url: neu.j.html_url };
    } finally { FB_LAUFEND.delete('gh:' + id); }
  },

  'POST /abgleich/feedback/hermes': async (req, b) => {
    const k = await fbAnmelden(req);
    const a = fbAuftrag(b?.auftrag);
    const id = fbName(a.id);
    const ordner = path.join(fbOrdner(), 'hermes');
    const ziel = path.join(ordner, id + '.json');
    return nacheinander('feedback-hermes', async () => {
      let da = null;
      try { da = JSON.parse(await fs.readFile(ziel, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
      if (da) {
        if (da.konto !== k.benutzer) throw new Fehler(409, 'Diese Meldungskennung gehört zu einem anderen Konto.');
        return { ok: true, id, empfangen: true, zeit: da.empfangenAt, quittung: !!da.quittungAt, wiederholung: true };
      }
      const bilder = [];
      for (let i = 0; i < a.anhaenge.length; i++) {
        const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(a.anhaenge[i].daten);
        if (!m) throw new Fehler(400, 'Nur neu gespeicherte PNG-Bilder werden angenommen.');
        const bytes = Buffer.from(m[1], 'base64');
        if (bytes.length < 33 || bytes.length > 2_500_000) throw new Fehler(413, 'Bild zu groß oder leer (höchstens 2,5 MB je Bild).');
        if (!(bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71)) throw new Fehler(400, 'Kein PNG-Bild.');
        bilder.push({ name: 'bild-' + (i + 1) + '.png', bytes });
      }
      if (bilder.reduce((s, x) => s + x.bytes.length, 0) > 8_000_000) throw new Fehler(413, 'Bilder zusammen zu groß (höchstens 8 MB).');
      await fs.mkdir(ordner, { recursive: true });
      for (let i = 0; i < bilder.length; i++) await fs.writeFile(path.join(ordner, id + '-' + (i + 1) + '.png'), bilder[i].bytes, { mode: 0o600 });
      const daten = {
        id, konto: k.benutzer, empfangenAt: new Date().toISOString(), empfangenVon: k.benutzer, quittungAt: null,
        auftrag: { ...a, anhaenge: bilder.map((x, i) => ({ name: x.name, datei: id + '-' + (i + 1) + '.png', bytes: x.bytes.length })) }
      };
      await fbSchreiben(ziel, daten);
      return { ok: true, id, empfangen: true, zeit: daten.empfangenAt, quittung: false };
    });
  },

  'GET /abgleich/feedback/hermes/status': async (req) => {
    const { k } = await ausToken(req);
    const id = fbName(new URL(req.url, 'http://x').searchParams.get('id'));
    let da;
    try { da = JSON.parse(await fs.readFile(path.join(fbOrdner(), 'hermes', id + '.json'), 'utf8')); }
    catch (e) { if (e.code === 'ENOENT') throw new Fehler(404, 'Auftrag nicht gefunden'); throw e; }
    if (da.konto !== k.benutzer) throw new Fehler(403, 'Nicht dein Auftrag.');
    return { ok: true, id, empfangen: true, quittung: !!da.quittungAt, empfangenZeit: da.empfangenAt, quittungZeit: da.quittungAt || null };
  },

  // Testempfänger für den lokalen Übergabeweg. Authentifiziert mit LEO_FEEDBACK_EMPFANG_TOKEN (Header X-Feedback-Empfang).
  'GET /abgleich/feedback/hermes/auftraege': async (req) => {
    fbEmpfangAuth(req);
    const ordner = path.join(fbOrdner(), 'hermes');
    let namen = [];
    try { namen = (await fs.readdir(ordner)).filter((x) => x.endsWith('.json')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    const auftraege = [];
    for (const n of namen.sort()) {
      try {
        const d = JSON.parse(await fs.readFile(path.join(ordner, n), 'utf8'));
        auftraege.push({ id: d.id, eingang: d.empfangenAt, quittung: !!d.quittungAt, auftrag: d.auftrag });
      } catch { /* kaputte Datei überspringen */ }
    }
    return { ok: true, auftraege };
  },
  'GET /abgleich/feedback/hermes/anhang': async (req) => {
    fbEmpfangAuth(req);
    const q = new URL(req.url, 'http://x').searchParams;
    const id = fbName(q.get('id'));
    const nr = Math.max(1, Math.min(6, Math.floor(Number(q.get('nr')) || 0)));
    try {
      const b = await fs.readFile(path.join(fbOrdner(), 'hermes', id + '-' + nr + '.png'));
      return { ok: true, name: 'bild-' + nr + '.png', mime: 'image/png', bytes: b.length, base64: b.toString('base64') };
    } catch { throw new Fehler(404, 'Anhang nicht gefunden'); }
  },
  'POST /abgleich/feedback/hermes/quittung': async (req, b) => {
    fbEmpfangAuth(req);
    const id = fbName(b?.id);
    const ziel = path.join(fbOrdner(), 'hermes', id + '.json');
    return nacheinander('feedback-hermes', async () => {
      let da;
      try { da = JSON.parse(await fs.readFile(ziel, 'utf8')); } catch { throw new Fehler(404, 'Auftrag nicht gefunden'); }
      if (!da.quittungAt) { da.quittungAt = new Date().toISOString(); await fbSchreiben(ziel, da); }
      return { ok: true, id, quittung: true, zeit: da.quittungAt };
    });
  }
});

function fbEmpfangAuth(req) {
  const t = String(process.env.LEO_FEEDBACK_EMPFANG_TOKEN ?? '').trim();
  if (!t) throw new Fehler(503, 'Testempfänger nicht eingerichtet (LEO_FEEDBACK_EMPFANG_TOKEN fehlt).');
  const h = String(req.headers['x-feedback-empfang'] ?? '');
  if (!h || h.length !== t.length || !timingSafeEqual(Buffer.from(h), Buffer.from(t))) throw new Fehler(401, 'Empfänger nicht autorisiert.');
}

// ---------- Schülerseite und CORS im Modus „nur Briefkasten“ (B1/B2, E253) ----------
// Ohne nginx liefert der Dienst die wenigen statischen Dateien der Schülerseite selbst aus, nur diese und nichts anderes.
const STATISCH = process.env.LEO_STATIC ?? new URL('../static/', import.meta.url).pathname;
const TYPEN = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png' };
const STATISCH_KOPF = {
  'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff',
  'content-security-policy': "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data:; media-src blob:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'"
};
/** Freigegebene Dateien: /m/, /e/krypto.js, /e/dateipruefung.js, /e/mathe.js, /avatare/NN.svg. Alles andere ist kein Briefkasten-Pfad. */
export function statischerPfad(pfad) {
  if (pfad === '/m/' || pfad === '/m/index.html') return 'm/index.html';
  if (pfad === '/e/krypto.js' || pfad === '/e/dateipruefung.js' || pfad === '/e/mathe.js') return pfad.slice(1);
  if (/^\/avatare\/\d{2}\.svg$/.test(pfad)) return pfad.slice(1);
  return null;
}
async function statischAusliefern(res, rel) {
  let inhalt;
  try { inhalt = await fs.readFile(path.join(STATISCH, rel)); }
  catch { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('Nicht gefunden'); }
  res.writeHead(200, { ...STATISCH_KOPF, 'content-type': TYPEN[path.extname(rel)] ?? 'application/octet-stream' });
  res.end(inhalt);
}
/** Erlaubte Herkünfte der App (LEO_ERLAUBT, kommagetrennt, z. B. https://leo.kolacloud.de). Nur für /abgleich/mit/. */
const erlaubteHerkuenfte = () => String(process.env.LEO_ERLAUBT ?? '').split(',').map((x) => x.trim().replace(/\/+$/, '')).filter(Boolean);
function corsKopf(req, pfad) {
  const o = req.headers.origin;
  if (!o || !pfad.startsWith('/abgleich/mit/') || !erlaubteHerkuenfte().includes(o)) return {};
  return { 'access-control-allow-origin': o, vary: 'Origin' };
}

async function anfrage(req, res) {
  const url = new URL(req.url, 'http://x');
  const pfad = url.pathname;
  const nur = nurBriefkasten();
  const cors = corsKopf(req, pfad);
  if (req.method === 'OPTIONS' && pfad.startsWith('/abgleich/mit/')) {
    res.writeHead(cors['access-control-allow-origin'] ? 204 : 403, { ...cors, 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'authorization, content-type, x-leo-raum, x-leo-nr, x-leo-sitz', 'access-control-max-age': '600' });
    return res.end();
  }
  if (nur && (req.method === 'GET' || req.method === 'HEAD')) {
    if (pfad === '/m') { res.writeHead(302, { location: '/m/' }); return res.end(); }
    const rel = statischerPfad(pfad);
    if (rel) return statischAusliefern(res, rel);
  }
  const weg = wege[`${req.method} ${pfad}`];
  let status = 200;
  let antwort;
  try {
    if (nur && !pfad.startsWith('/abgleich/mit/') && pfad !== '/abgleich/status') throw new Fehler(404, 'Unbekannt');
    if (pfad === '/abgleich/datei') return await dateiWeg(req, res, url);
    if (pfad === '/abgleich/mit/galerie' && req.method === 'POST') antwort = await galerieEmpfangen(req);
    else if (!weg) throw new Fehler(404, 'Unbekannt');
    else if (nur && pfad === '/abgleich/status') antwort = { ok: true, kontoAnlegen: false, briefkasten: true, schulcode: !!schulcode(), version: 1 };
    else antwort = await weg(req, req.method === 'POST' ? await koerper(req, pfad.startsWith('/abgleich/selbst/') || pfad.startsWith('/abgleich/exit/') || pfad.startsWith('/abgleich/mit/') || pfad.startsWith('/abgleich/wahl/') ? 64 * 1024 : pfad.startsWith('/abgleich/vertretung/') ? 256 * 1024 : MAX_KOERPER) : {});
  } catch (e) {
    status = e instanceof Fehler ? e.status : 500;
    antwort = { fehler: e instanceof Fehler ? e.message : 'Interner Fehler' };
    if (!(e instanceof Fehler)) console.error(e);
  }
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...cors });
  res.end(JSON.stringify(antwort));
}
export function dienst() {
  return http.createServer(anfrage);
}
/** Mit https, wenn LEO_TLS_KEY und LEO_TLS_CERT (Pfade zu PEM-Dateien) gesetzt sind. */
export async function dienstTls() {
  const k = process.env.LEO_TLS_KEY, z = process.env.LEO_TLS_CERT;
  if (!k || !z) return null;
  return https.createServer({ key: await fs.readFile(k), cert: await fs.readFile(z) }, anfrage);
}

// ---------- EF5: tägliche Kopie der Konten (nur verschlüsselte Datensätze) ----------
// /daten/kopien/JJJJ-MM-TT/konten/*.json, die letzten ABGLEICH_KOPIEN_TAGE Tage (Standard 14, 0 = aus).
// Konten werden nur per rename ersetzt, darum reicht ein harter Link: er hält den alten Stand fest und kostet keinen Platz,
// bis sich das Konto ändert. Geht das nicht (anderes Dateisystem), wird kopiert. Dateien aus der Dateiablage sind nicht dabei.
const KOPIEN_TAGE_ROH = Number(process.env.ABGLEICH_KOPIEN_TAGE ?? 14);
export const KOPIEN_TAGE = Number.isFinite(KOPIEN_TAGE_ROH) && KOPIEN_TAGE_ROH >= 0 ? Math.floor(KOPIEN_TAGE_ROH) : 14;
const tagIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** Legt die Kopie für heute an (falls noch nicht da) und löscht ältere als `tage`. Gibt die Zahl der kopierten Konten zurück. */
export async function tagesKopie(ordner = ORDNER, jetzt = new Date(), tage = KOPIEN_TAGE) {
  if (!tage) return 0;
  const wurzel = path.join(ordner, 'kopien');
  const heute = tagIso(jetzt);
  const ziel = path.join(wurzel, heute);
  let n = 0;
  let schonDa = false;
  try { await fs.access(path.join(ziel, 'fertig')); schonDa = true; } catch { /* noch nicht */ }
  if (!schonDa) {
    let namen = [];
    try { namen = (await fs.readdir(path.join(ordner, 'konten'))).filter((x) => /^[0-9a-f]{32}\.json$/.test(x)); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    await fs.mkdir(path.join(ziel, 'konten'), { recursive: true });
    for (const name of namen) {
      const von = path.join(ordner, 'konten', name), nach = path.join(ziel, 'konten', name);
      await fs.rm(nach, { force: true });
      try { await fs.link(von, nach); } catch { await fs.copyFile(von, nach); }
      n++;
    }
    await fs.writeFile(path.join(ziel, 'fertig'), new Date().toISOString());
  }
  // Aufräumen: Ordner älter als `tage` Tage
  const grenze = tagIso(new Date(jetzt.getTime() - tage * TAG_MS));
  let alle = [];
  try { alle = await fs.readdir(wurzel); } catch { /* nichts */ }
  for (const t of alle) if (/^\d{4}-\d{2}-\d{2}$/.test(t) && t <= grenze) await fs.rm(path.join(wurzel, t), { recursive: true, force: true });
  return n;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  // Im Modus „nur Briefkasten“ gibt es keine Konten und keine Dateien: Pflege der Konten entfällt.
  if (!nurBriefkasten()) {
    tagesKopie().catch((e) => console.error('L.E.O. Tageskopie fehlgeschlagen', e));
    setInterval(() => tagesKopie().catch((e) => console.error('L.E.O. Tageskopie fehlgeschlagen', e)), 3600_000).unref();
    selbstAufraeumen().catch((e) => console.error(e));
    geraeteAufraeumen().catch((e) => console.error(e));
    setInterval(() => geraeteAufraeumen().catch((e) => console.error(e)), 6 * 3600_000).unref();
    setInterval(() => selbstAufraeumen().catch((e) => console.error(e)), 6 * 3600_000).unref();
    vertretungAufraeumen().catch((e) => console.error(e));
    exitAufraeumen().catch((e) => console.error(e));
  }
  setInterval(boardsAufraeumen, 60_000).unref();
  setInterval(() => mitAufraeumen(), 10 * 60_000).unref();
  setInterval(() => wahlAufraeumen(), 10 * 60_000).unref();
  if (!nurBriefkasten()) setInterval(() => exitAufraeumen().catch((e) => console.error(e)), 6 * 3600_000).unref();
  if (!nurBriefkasten()) setInterval(() => vertretungAufraeumen().catch((e) => console.error(e)), 6 * 3600_000).unref();
  if (!nurBriefkasten() && einladungSchwach(EINLADUNG_ROH)) console.error(`L.E.O. WARNUNG: LEO_EINLADUNG ist ein Platzhalter oder kürzer als ${EINLADUNG_MIN} Zeichen. Neue Konten anlegen ist deshalb abgeschaltet. Bitte in der compose-Datei einen eigenen, langen Code setzen.`);
  const host = process.env.ABGLEICH_HOST ?? '127.0.0.1';
  if (nurBriefkasten()) {
    if (!schulcode()) console.error(`L.E.O. WARNUNG: LEO_NUR_BRIEFKASTEN ist an, aber LEO_SCHULCODE fehlt oder ist kürzer als ${SCHULCODE_MIN} Zeichen. Lehrkräfte können so keine Runde öffnen.`);
    if (host !== '127.0.0.1' && !process.env.LEO_TLS_KEY) console.error('L.E.O. WARNUNG: Ohne LEO_TLS_KEY/LEO_TLS_CERT läuft der Briefkasten über http; Handys brauchen für die Verschlüsselung https (docs/BRIEFKASTEN_SCHULE.md).');
  }
  const tls = await dienstTls();
  (tls ?? dienst()).listen(PORT, host, () => console.log(`L.E.O. Abgleich-Dienst auf ${tls ? 'https' : 'http'}://${host}:${PORT}${nurBriefkasten() ? ' (nur Briefkasten)' : `, Daten in ${ORDNER}${EINLADUNG ? '' : einladungSchwach(EINLADUNG_ROH) ? ' (Konto anlegen aus: Einladungscode zu schwach)' : ' (Konto anlegen aus: LEO_EINLADUNG fehlt)'}`}`));
}
