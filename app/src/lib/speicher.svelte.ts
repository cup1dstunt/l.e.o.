// Lokaler Speicher: alle Daten in IndexedDB dieses Browsers.
// F1 je Objektart, F2 verschlüsselt (über HTTPS oder localhost), F3 Sicherung und Tagesstände,
// F4 Abgleich mit dem Dienst auf dem Unraid, der nur verschlüsselte Datensätze sieht (docs/FUNDAMENT.md).
import { loeschen as loeschenFn } from './loeschen.ts';
import { beispielDaten } from './beispiel.ts';
import { testklasseEntfernen } from './stundenzeit.ts';
import { hashen, neuesSalz } from './sicherheit.ts';
import * as tresorFn from './tresor.ts';
import * as passkeyFn from './passkey.ts';
import type { PasskeyEintrag } from './passkey.ts';
import type { Tresor, Datenschluessel, GeheimSatz, GeheimText } from './tresor.ts';
import type { Daten, Kurs, Material } from './typen.ts';
import { MAX_DATEI, dateienInBenutzung, zeigbar } from './material.ts';
import { ARTEN, kennungenEindeutig, zerlegen, unterschied, datensatz, zusammensetzen, schluessel as satzSchluessel, type Art, type Datensatz } from './ablage.ts';
import { ausVorlage, alleUmstellen } from './sitzplan.ts';
import { rasterTexteUmstellen } from './raster.ts';
import { bausteineUmstellen } from './bausteine.ts';
import { kaSchluesselAngleichen } from './bildungsgang.ts';
import * as sich from './sicherung.ts';
import type { Stand, Ueberblick, SicherungsDatei } from './sicherung.ts';
import { entscheiden, kursMischen, einstellungenMischen, rufen, geraetName, DienstFehler, uhr, UHR_GRENZE, type FernSatz, type Anmeldung, type Aenderungen, type Senden } from './abgleich.ts';
import { undoMerken, undoAusfuehren, undoPerHinweis, undoAenderung, undoLeeren, type UndoStand } from './undo.ts';

/** Ältere Sicherungen (0.4) auf den aktuellen Stand bringen. */
function migrieren(d: Daten): Daten {
  d.verspaetungen ??= [];
  d.nachschreiben ??= [];
  d.termine ??= [];
  d.material ??= [];
  d.eingang ??= [];
  d.klassenbuch ??= [];
  d.zugaenge ??= [];
  d.einstellungen.liveAnsicht ??= 'sitzplan';
  // Live-Stunde (E175): Sitzplan ist jetzt Standard, einmalig umstellen; danach gilt wieder die eigene Wahl
  if (!d.einstellungen.liveSitzplanStandard) { d.einstellungen.liveAnsicht = 'sitzplan'; d.einstellungen.liveSitzplanStandard = true; }
  d.einstellungen.sperreMinuten ??= 15;
  d.einstellungen.eingerichtet ??= true; // vorhandene Daten aus der Zeit vor dem Einrichtungsassistenten
  rasterTexteUmstellen(d.einstellungen.raster); // Kopien alter Vorlagen: Lehrkrafttext ohne Ich-Form (E127)
  bausteineUmstellen(d.einstellungen.bausteine); // „macht in der Gruppe kaum mit“ → „lenkt andere ab“ (E152)
  for (const k of d.kurse) kursMigrieren(k);
  alleUmstellen(d); // Sitzpläne: jedes Feld ein freier Platz, Leerspalten werden Gänge (E162)
  return d;
}
function kursMigrieren(k: Kurs) {
  k.gewichte.klausuren = 0.5;
  k.gewichte.sonstige = 0.5;
  if (!k.sitzplan) k.sitzplan = ausVorlage('reihen');
  kaSchluesselAngleichen(k); // KA-Klassen ohne Noten: Englisch, Deutsch, Mathe, WLSK nach FOS (E213)
}

// ---------- IndexedDB ----------
// Der alte Gesamtblock („leo-prototyp“/„alles“) wird beim ersten Start übernommen (F1).
const DB_ALT = 'leo-prototyp';
const DB = 'leo';
// Speicher außer den Objektarten: tresor (verpackter Schlüssel, Abgleich-Verbindung; Zugangsdaten bis E214),
// staende (F3, automatische Stände), ausgang (F4, noch nicht gesendete Änderungen)
type Speicher = Art | 'tresor' | 'staende' | 'ausgang' | 'dateien'; // dateien: Inhalte der Dateiablage (V14)

function oeffnenAlt(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB_ALT, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('daten');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
let dbOffen: Promise<IDBDatabase> | undefined;
function oeffnen(): Promise<IDBDatabase> {
  dbOffen ??= new Promise((res, rej) => {
    const r = indexedDB.open(DB, 8); // 2: tresor (F2), 3: staende + ausgang (F3, F4), 4: nachschreiben (F8), 5: termine (E115), 6: material + dateien (V14), 7: eingang + klassenbuch, 8: zugaenge (E214)
    r.onupgradeneeded = () => {
      for (const s of [...ARTEN, 'tresor', 'staende', 'dateien']) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: 'id' });
      if (!r.result.objectStoreNames.contains('ausgang')) r.result.createObjectStore('ausgang', { keyPath: 'key' });
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbOffen;
}
const anfrage = <T>(r: IDBRequest<T>) => new Promise<T>((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
async function holen<T>(s: Speicher, id: string): Promise<T | undefined> {
  const db = await oeffnen();
  return anfrage(db.transaction(s).objectStore(s).get(id));
}
async function alle<T>(s: Speicher): Promise<T[]> {
  const db = await oeffnen();
  return anfrage(db.transaction(s).objectStore(s).getAll());
}
/** Ein Schreibvorgang über mehrere Speicher. f darf nicht auf anderes warten (IndexedDB schließt den Vorgang sonst). */
async function vorgang(speicher: Speicher[], f: (t: IDBTransaction) => void): Promise<void> {
  const db = await oeffnen();
  await new Promise<void>((res, rej) => {
    const t = db.transaction(speicher, 'readwrite');
    f(t);
    t.oncomplete = () => res();
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error ?? new Error('Speichern abgebrochen'));
  });
}
async function lesenAlt(): Promise<Daten | undefined> {
  const db = await oeffnenAlt();
  const r = await anfrage(db.transaction('daten').objectStore('daten').get('alles'));
  db.close();
  return r;
}

async function lesen(): Promise<Daten | undefined> {
  const saetze = new Map<Art, Datensatz[]>();
  for (const art of ARTEN) saetze.set(art, await Promise.all((await alle<unknown>(art)).map((x) => offen(art, x))));
  return zusammensetzen(saetze);
}
async function offen(art: Art, x: unknown): Promise<Datensatz> {
  if (!tresorFn.istGeheim(x)) return x as Datensatz;
  if (!schluessel) throw new Error('Daten sind verschlüsselt, Schlüssel fehlt.');
  return tresorFn.entschluesseln(schluessel, art, x);
}

// ---------- Zustand ----------
let schluessel: Datenschluessel | undefined; // nur im Arbeitsspeicher, solange entsperrt
let rohAktiv: Uint8Array<ArrayBuffer> | undefined; // derselbe Schlüssel als Bytes (zum Merken und Vergleichen)
let tresor: Tresor | undefined;
let zuletzt = new Map<Art, Map<string, string>>(); // Stand der letzten erfolgreichen Speicherung

interface Verbindung { id: 'abgleich'; benutzer: string; token: string; stand: number; tresorRev: number }
// basis: zuletzt abgeglichener Stand einer Klasse (verschlüsselt), damit beim Konflikt je Note entschieden werden kann
interface Ausgang { key: string; art: Art; id: string; geaendert: string; geloescht?: true; basis?: GeheimSatz }
let verbindung: Verbindung | undefined;

export const app = $state<{ d: Daten | null; gespeichert: boolean; fehler: string; bereit: boolean; verschluesselt: boolean }>({
  d: null, gespeichert: true, fehler: '', bereit: false, verschluesselt: false
});
/** Abgleich-Zustand für die Oberfläche (F4). */
export const abgleich = $state({ verbunden: false, benutzer: '', laeuft: false, zuletzt: '', fehler: '', warten: 0, online: true, abgemeldet: 0, uhr: 0 });
let uhrGewarnt = false; // EF10: Hinweis zur Geräteuhr höchstens einmal je Sitzung

// T12: Tagesstand sichtbar machen. zuletzt = ISO-Zeit des neuesten Tagesstands im Gerät, fehler = letzter Fehlschlag.
export const tagesstandLage = $state({ zuletzt: '', fehler: '' });

/** Noch nicht gesendete Änderungen neu zählen (Speicherstand, P2). */
async function wartenZaehlen() {
  try { abgleich.warten = verbindung ? (await alle<Ausgang>('ausgang')).length : 0; } catch { /* Anzeige, nicht kritisch */ }
}
/** Netz kommt und geht (Speicherstand, P2). Kommt es wieder, gleich abgleichen. */
export function netzMelden(online: boolean) {
  const vorher = abgleich.online;
  abgleich.online = online;
  if (online && !vorher) abgleichPlanen(500);
}
/** Kann dieser Browser verschlüsseln? Über http://IP nicht, über HTTPS und localhost ja. */
export const kannVerschluesseln = () => tresorFn.verfuegbar();

async function schreiben(d: Daten, neuerTresor?: Tresor) {
  const neu = zerlegen(d);
  const { schreiben: s, loeschen } = unterschied(neuerTresor ? new Map() : zuletzt, neu);
  if (!s.length && !loeschen.length && !neuerTresor) return 0;
  const jetzt = new Date();
  // Erst alles verschlüsseln, dann in einem Vorgang schreiben
  const k = schluessel;
  const saetze = await Promise.all(s.map(async (x) => {
    const satz = datensatz(x.id, x.json, x.pos, jetzt);
    return { art: x.art, satz: k ? await tresorFn.verschluesseln(k, x.art, satz) : satz };
  }));
  const vormerken = !!verbindung; // verbunden: Änderungen für den Abgleich vormerken
  // Klassen: bisherigen Stand als gemeinsame Basis mitmerken (nur wenn noch keine Änderung aussteht, siehe unten)
  const basen = new Map<string, GeheimSatz>();
  if (vormerken && k && !neuerTresor) for (const x of s) {
    const vorher = x.art === 'kurse' ? zuletzt.get('kurse')?.get(x.id) : undefined;
    if (vorher) basen.set(x.id, await tresorFn.verschluesseln(k, 'kurse', datensatz(x.id, vorher, x.pos, jetzt)));
  }
  await vorgang([...ARTEN, 'tresor', 'ausgang'], (t) => {
    for (const x of saetze) {
      t.objectStore(x.art).put(x.satz);
      if (!vormerken) continue;
      const eintrag: Ausgang = { key: `${x.art}|${x.satz.id}`, art: x.art, id: x.satz.id, geaendert: x.satz.geaendert };
      const ausgang = t.objectStore('ausgang');
      if (x.art !== 'kurse') { ausgang.put(eintrag); continue; }
      // Steht schon eine Änderung aus, bleibt deren Basis (der letzte abgeglichene Stand)
      const r = ausgang.get(eintrag.key);
      r.onsuccess = () => {
        const basis = (r.result as Ausgang | undefined)?.basis ?? (r.result ? undefined : basen.get(x.satz.id));
        ausgang.put(basis ? { ...eintrag, basis } : eintrag);
      };
    }
    for (const x of loeschen) {
      t.objectStore(x.art).delete(x.id);
      if (vormerken) t.objectStore('ausgang').put({ key: `${x.art}|${x.id}`, art: x.art, id: x.id, geaendert: jetzt.toISOString(), geloescht: true } satisfies Ausgang);
    }
    if (neuerTresor) t.objectStore('tresor').put(neuerTresor);
  });
  zuletzt = neu;
  return s.length + loeschen.length;
}

// T04: Woher kommen doppelte Kennungen? Jede Reparatur mit dem letzten Vorgang davor im Gerät merken (höchstens 20),
// damit sich die Ursache später finden lässt. Nur Kennungen und Zeiten, keine Namen. Ansehen: localStorage „leo-doppelt“.
let letzterVorgang = 'start';
export function vorgangMerken(v: string) { letzterVorgang = v; }
function doppeltProtokollieren(doppelt: { art: string; alt: string; neu: string }[]) {
  try {
    const alt = JSON.parse(localStorage.getItem('leo-doppelt') ?? '[]');
    const neu = doppelt.map((x) => ({ zeit: new Date().toISOString(), art: x.art, alt: x.alt, neu: x.neu, vorgang: letzterVorgang, pfad: location.pathname }));
    localStorage.setItem('leo-doppelt', JSON.stringify([...alt, ...neu].slice(-20)));
    console.warn('L.E.O.: doppelte Kennungen repariert', neu);
  } catch { /* nur Protokoll */ }
}

let zeitgeber: ReturnType<typeof setTimeout> | undefined;
let offenesSpeichern: Promise<void> = Promise.resolve();
let angehalten = false; // während das Gerät den Schlüssel eines Kontos übernimmt, wird nichts geschrieben
export function speichern() {
  if (angehalten) return;
  undoAenderung(undo); // jede Änderung zählt, damit Strg+Z nichts Neueres überschreibt
  undoZeigen();
  app.gespeichert = false;
  clearTimeout(zeitgeber);
  zeitgeber = setTimeout(() => (offenesSpeichern = jetztSpeichern()), 300);
}
async function jetztSpeichern(nachsicht = false) {
  zeitgeber = undefined;
  if (!app.d || angehalten) return;
  try {
    const doppelt = kennungenEindeutig(app.d);
    if (doppelt.length) doppeltProtokollieren(doppelt);
    if (doppelt.length) zeige(`${doppelt.length} doppelte Kennung${doppelt.length > 1 ? 'en' : ''} repariert (${doppelt.map((x) => x.alt).slice(0, 3).join(', ')}), nichts überschrieben`);
    // EF12: direkt zerlegen statt erst alles zu kopieren ($state.snapshot kostete mit Jahresdaten fast eine Sekunde je Speichern).
    // zerlegen macht aus jedem Datensatz ohnehin einen JSON-Text; der ist vom Proxy unabhängig.
    const n = await schreiben(app.d);
    // EF3: Fand die Nachsicht etwas, hat eine Seite speichern() vergessen. Gesichert ist es jetzt, die Stelle bleibt im Protokoll.
    if (nachsicht && n) console.warn('L.E.O.: ungespeicherte Änderung nachgesichert', { anzahl: n, pfad: location.pathname, vorgang: letzterVorgang });
    letzterVorgang = 'eingabe'; // was danach doppelt wird, kam aus einer normalen Eingabe
    app.gespeichert = true;
    app.fehler = '';
    if (verbindung) { await wartenZaehlen(); abgleichPlanen(3000); }
  } catch (e) {
    app.fehler = 'Speichern fehlgeschlagen: ' + (e as Error).message;
  }
}
/**
 * Sicherheitsnetz (EF3): Unterschied zum zuletzt Geschriebenen prüfen und schreiben, auch wenn keine Seite speichern() gerufen hat.
 * Läuft beim Verlassen/Hintergrund und jede Minute. Ohne Änderung schreibt es nichts.
 */
export function nachsichern() {
  if (zeitgeber || !app.d || angehalten) return;
  offenesSpeichern = offenesSpeichern.then(() => jetztSpeichern(true));
}
async function fertigSpeichern() {
  if (zeitgeber) { clearTimeout(zeitgeber); offenesSpeichern = jetztSpeichern(); }
  await offenesSpeichern;
}

/**
 * Sofort sichern (E172): wenn die App in den Hintergrund geht, der Tab schließt oder gesperrt wird.
 * Schreibt ohne die übliche kurze Wartezeit und schickt die Änderungen gleich an den Server,
 * damit das nächste Gerät den Stand schon hat (sonst erst, wenn dieses Gerät wieder geöffnet wird).
 */
export async function sofortSichern() {
  nachsichern();
  await fertigSpeichern();
  if (!verbindung || !schluessel || !app.d || angehalten) return;
  await abgleichen();
  // Lief gerade schon ein Abgleich, sind die letzten Änderungen evtl. noch nicht dabei: einmal nachschieben
  if (abgleich.warten && !abgleich.fehler) await abgleichen();
}

// Der entsperrte Schlüssel bleibt in diesem Tab (sessionStorage), damit Neuladen nicht abmeldet.
// Er verfällt mit der Sperre, beim Schließen des Tabs und nach der Sperrzeit ohne Lebenszeichen.
const MERK = 'leo-schluessel';
function merken(roh: Uint8Array<ArrayBuffer>) {
  rohAktiv = roh;
  try { sessionStorage.setItem(MERK, JSON.stringify({ roh: tresorFn.rohText(roh), zeit: Date.now(), min: app.d?.einstellungen.sperreMinuten ?? 15 })); } catch { /* egal */ }
}
/** Lebenszeichen: hält den gemerkten Schlüssel frisch, solange gearbeitet wird. */
export function lebenszeichen() {
  try {
    const m = JSON.parse(sessionStorage.getItem(MERK) ?? 'null');
    if (m) sessionStorage.setItem(MERK, JSON.stringify({ ...m, zeit: Date.now(), min: app.d?.einstellungen.sperreMinuten ?? m.min }));
  } catch { /* egal */ }
}
function gemerkt(): Uint8Array<ArrayBuffer> | undefined {
  try {
    const m = JSON.parse(sessionStorage.getItem(MERK) ?? 'null');
    if (m && (m.min <= 0 || Date.now() - m.zeit < m.min * 60_000)) return tresorFn.rohAusText(m.roh);
    sessionStorage.removeItem(MERK);
  } catch { /* egal */ }
  return undefined;
}

async function datenLesen() {
  const d = await lesen();
  zuletzt = d ? zerlegen(d) : new Map();
  app.d = d ? migrieren(d) : beispielDaten();
}

/** Nach dem Entsperren: Tagesstand anlegen, gemerkte Zugangsdaten verschlüsseln, abgleichen. */
function nachEntsperren() {
  // Stand ist Zugabe und darf nichts aufhalten, ein Fehler wird aber in der Speicherstand-Anzeige sichtbar (T12)
  tagesstand().then(() => { tagesstandLage.fehler = ''; }, (e) => { tagesstandLage.fehler = (e as Error)?.message || 'unbekannter Fehler'; }).finally(tagesstandZuletztLesen);
  geheimUebernehmen().catch(() => {});
  dateienAufraeumen().catch(() => {});
  if (verbindung) abgleichPlanen(200);
}

export async function laden() {
  try {
    tresor = await holen<Tresor>('tresor', 'haupt');
    verbindung = await holen<Verbindung>('tresor', 'abgleich');
    abgleich.verbunden = !!verbindung;
    abgleich.benutzer = verbindung?.benutzer ?? '';
    if (tresor) {
      app.verschluesselt = true;
      const roh = gemerkt();
      if (roh) {
        try { schluessel = await tresorFn.schluesselAus(roh); rohAktiv = roh; await datenLesen(); nachEntsperren(); }
        catch { schluessel = undefined; rohAktiv = undefined; app.d = null; }
      }
      app.bereit = true;
      if (app.d) speichern();
      return;
    }
    let alt = await lesen();
    if (alt) zuletzt = zerlegen(alt);
    else alt = await lesenAlt().catch(() => undefined); // erster Start nach F1: alten Block übernehmen
    app.d = alt ? migrieren(alt) : beispielDaten();
    if (navigator.storage?.persist) navigator.storage.persist(); // Browser bitten, die Daten nicht zu löschen
  } catch (e) {
    app.fehler = 'Lokaler Speicher nicht verfügbar, Änderungen gehen beim Schließen verloren.';
    app.d = beispielDaten();
  }
  app.bereit = true;
  speichern();
}

/** Erstmals verschlüsseln: neuer Schlüssel, alle Datensätze verschlüsselt neu geschrieben, dann alter Klartext-Block gelöscht. */
async function verschluesselungEinrichten(passwort: string) {
  await fertigSpeichern();
  const { tresor: t, roh } = await tresorFn.einrichten(passwort);
  delete app.d!.einstellungen.passwort; // ab jetzt prüft der Tresor das Passwort
  const stand = $state.snapshot(app.d) as Daten;
  schluessel = await tresorFn.schluesselAus(roh);
  try {
    await schreiben(stand, t);
  } catch (e) {
    schluessel = undefined;
    throw e;
  }
  tresor = t;
  app.verschluesselt = true;
  merken(roh);
  await staendeUmschluesseln(undefined, schluessel); // ohne HTTPS angelegte Tagesstände jetzt verschlüsseln
  await dateienUmschluesseln(undefined, schluessel);
  // Probe: verschlüsselt gelesen muss dasselbe herauskommen, erst dann den unverschlüsselten Rückfall löschen
  const probe = await lesen();
  if (JSON.stringify(probe) === JSON.stringify(stand)) indexedDB.deleteDatabase(DB_ALT);
  nachEntsperren();
}

/** Erstes Passwort festlegen. */
export async function festlegen(passwort: string) {
  const salz = neuesSalz();
  app.d!.einstellungen.passwort = { salz, hash: hashen(passwort, salz) };
  if (kannVerschluesseln()) await verschluesselungEinrichten(passwort);
  else { speichern(); nachEntsperren(); }
}

/** Anmelden. Gibt zurück, ob das Passwort stimmt. Verschlüsselt beim ersten Anmelden über HTTPS die Daten. */
export async function entsperren(passwort: string): Promise<{ ok: boolean; neuVerschluesselt?: boolean }> {
  if (tresor) {
    const roh = await tresorFn.oeffnen(tresor, passwort);
    if (!roh) return { ok: false };
    await mitSchluesselEntsperren(roh);
    return { ok: true };
  }
  const p = app.d?.einstellungen.passwort;
  if (!p || hashen(passwort, p.salz) !== p.hash) return { ok: false };
  if (kannVerschluesseln()) { await verschluesselungEinrichten(passwort); return { ok: true, neuVerschluesselt: true }; }
  nachEntsperren();
  return { ok: true };
}

async function mitSchluesselEntsperren(roh: Uint8Array<ArrayBuffer>) {
  schluessel = await tresorFn.schluesselAus(roh);
  if (!app.d) {
    try { await datenLesen(); } catch (e) { schluessel = undefined; app.d = null; throw e; }
  }
  merken(roh);
  speichern();
  nachEntsperren();
}

// Passkeys (E215): je Gerät eine verpackte Kopie des Datenschlüssels im Speicher „tresor“ (id `passkey-…`).
// Sie verlässt das Gerät nicht (kein Abgleich, nicht in Sicherungen). Das Passwort bleibt immer gültig.
export async function passkeysLesen(): Promise<PasskeyEintrag[]> {
  try { return (await alle<PasskeyEintrag>('tresor')).filter((x) => x.id.startsWith('passkey-')); } catch { return []; }
}

/** Passkey für dieses Gerät einrichten. Leerer Text = geklappt, sonst die Fehlermeldung. */
export async function passkeyEinrichten(): Promise<string> {
  if (!tresor || !rohAktiv) return 'Passkeys gehen nur mit verschlüsselten Daten (HTTPS-Adresse) und wenn L.E.O. entsperrt ist.';
  try {
    const e = await passkeyFn.passkeyAnlegen(rohAktiv, verbindung?.benutzer ?? '', geraetName());
    await vorgang(['tresor'], (t) => t.objectStore('tresor').put(e));
    return '';
  } catch (e) {
    return (e as Error).message;
  }
}

export async function passkeyEntfernen(id: string) {
  const e = await holen<PasskeyEintrag>('tresor', id);
  await vorgang(['tresor'], (t) => t.objectStore('tresor').delete(id));
  if (e) await passkeyFn.vergessenMelden(e.kennung);
}

/** Mit Passkey entsperren. Leerer Text = geklappt, sonst die Fehlermeldung. */
export async function mitPasskeyEntsperren(): Promise<string> {
  if (!tresor) return 'Auf diesem Gerät gibt es nichts zu entsperren.';
  try {
    const { roh, eintrag } = await passkeyFn.passkeyOeffnen(await passkeysLesen());
    try {
      await mitSchluesselEntsperren(roh);
    } catch {
      return 'Der Passkey passt nicht mehr zu den Daten auf diesem Gerät. Bitte mit dem Passwort entsperren und den Passkey unter Mehr › Schutz neu einrichten.';
    }
    eintrag.benutzt = new Date().toISOString();
    vorgang(['tresor'], (t) => t.objectStore('tresor').put(eintrag)).catch(() => {});
    return '';
  } catch (e) {
    return (e as Error).message;
  }
}

/** Sperren: offene Änderungen schreiben, dann Schlüssel und Daten aus dem Arbeitsspeicher nehmen. */
export async function sperren() {
  undoLeeren(undo); undoZeigen();
  try { sessionStorage.removeItem(MERK); } catch { /* egal */ }
  if (!tresor || !app.d) return;
  await fertigSpeichern();
  // vor dem Sperren noch an den Server, höchstens 4 Sekunden warten (offline läuft es beim Entsperren nach)
  if (verbindung && schluessel) await Promise.race([sofortSichern().catch(() => {}), new Promise((r) => setTimeout(r, 4000))]);
  schluessel = undefined;
  rohAktiv = undefined;
  app.d = null;
  zuletzt = new Map();
}

/** Passwort ändern. Leerer Text = geklappt, sonst die Fehlermeldung. */
export async function passwortAendern(alt: string, neu: string): Promise<string> {
  if (tresor) {
    const t = await tresorFn.umpacken(tresor, alt, neu);
    if (!t) return 'Bisheriges Passwort stimmt nicht';
    if (verbindung) {
      // Mit Abgleich gilt das Passwort auf allen Geräten: erst der Server, dann dieses Gerät
      try {
        const r = await rufen<{ tresorRev: number; abgemeldet?: number }>('passwort', {
          token: verbindung.token,
          body: { nachweisAlt: await tresorFn.nachweis(alt, verbindung.benutzer), nachweis: await tresorFn.nachweis(neu, verbindung.benutzer), tresor: t }
        });
        verbindung.tresorRev = r.tresorRev;
        abgleich.abgemeldet = r.abgemeldet ?? 0; // T09: andere Geräte sind jetzt abgemeldet, Mehr zeigt das an
      } catch (e) {
        return 'Passwort nicht geändert: ' + (e as Error).message + '. Mit Abgleich geht das nur, wenn der Server erreichbar ist.';
      }
    }
    const v = verbindung ? { ...verbindung } : undefined;
    await vorgang(['tresor'], (tx) => { tx.objectStore('tresor').put(t); if (v) tx.objectStore('tresor').put(v); });
    tresor = t;
    return '';
  }
  const p = app.d!.einstellungen.passwort;
  if (p && hashen(alt, p.salz) !== p.hash) return 'Bisheriges Passwort stimmt nicht';
  const salz = neuesSalz();
  app.d!.einstellungen.passwort = { salz, hash: hashen(neu, salz) };
  speichern();
  return '';
}

export async function zuruecksetzen() {
  await fertigSpeichern();
  await standAnlegen('vorher').catch(() => {}); // wiederherstellbar unter Mehr › Daten und Geräte
  const alt = app.d?.einstellungen;
  app.d = beispielDaten();
  app.d.einstellungen.passwort = alt?.passwort; // Anmeldung bleibt (verschlüsselt prüft der Tresor, dann ist pw leer)
  // Modulauswahl und Einrichtung bleiben, sonst käme der Einrichtungsassistent erneut
  app.d.einstellungen.module = alt?.module;
  app.d.einstellungen.herkunft = alt?.herkunft;
  app.d.einstellungen.eingerichtet = alt?.eingerichtet ?? true;
  if (tresor) delete app.d.einstellungen.passwort;
  speichern();
}

/** Vor größeren Schritten (Halbjahreswechsel, E143) einen Stand ablegen, wiederherstellbar unter Mehr › Daten und Geräte. */
export async function standVorher() {
  await fertigSpeichern();
  await standAnlegen('vorher').catch(() => {});
}

/**
 * Löschkonzept (EF13): fällige Daten löschen. Vorher ein Stand (bleibt höchstens 30 Tage), danach gleich abgleichen,
 * damit die anderen Geräte und der Server die Daten auch löschen. Gibt den Plan zurück, nach dem gelöscht wurde.
 */
export async function faelligesLoeschen(heute: string) {
  if (!app.d) return null;
  await standVorher();
  const plan = loeschenFn(app.d, heute);
  vorgangMerken('loeschen');
  speichern();
  await sofortSichern();
  return plan;
}

/** Testklasse entfernen (E126), vorher einen Stand ablegen. */
export async function testklasseWeg(id: string) {
  await fertigSpeichern();
  await standAnlegen('vorher').catch(() => {});
  if (testklasseEntfernen(app.d!, id)) speichern();
}

/** Einrichtung (docs/MODULE.md): ohne Beispieldaten anfangen. Einstellungen bleiben, alle Klassen und Einträge gehen. */
export async function leerStarten() {
  await fertigSpeichern();
  await standAnlegen('vorher').catch(() => {}); // wiederherstellbar unter Mehr › Daten und Geräte
  const d = app.d!;
  d.schueler = []; d.kurse = []; d.mitarbeit = []; d.fehlzeiten = []; d.verspaetungen = [];
  d.notizen = []; d.nachschreiben = []; d.termine = []; d.stundenplan = [];
  speichern();
}

// =====================================================================
// F3: Sicherung (E102)
// =====================================================================

function herunterladen(inhalt: string, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([inhalt], { type: 'application/json' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Inhalt der Sicherungsdatei: verschlüsselt, sobald der Browser es kann (auch für den Datei-Modus, E187). */
export async function sicherungInhalt(): Promise<{ text: string; verschluesselt: boolean; daten: Daten }> {
  await fertigSpeichern();
  const d = $state.snapshot(app.d) as Daten;
  if (schluessel && tresor) return { text: JSON.stringify(await sich.dateiBauen(schluessel, tresor, d)), verschluesselt: true, daten: d };
  delete d.zugaenge; // Zugangsdaten nie im Klartext in eine Datei (E214)
  return { text: JSON.stringify(d, null, 1), verschluesselt: false, daten: d };
}

/** Sicherungsdatei herunterladen. Gibt zurück, ob verschlüsselt. */
export async function exportieren(): Promise<boolean> {
  const datum = sich.tag(new Date());
  const r = await sicherungInhalt();
  herunterladen(r.text, r.verschluesselt ? `leo-sicherung-${datum}.json` : `leo-sicherung-${datum}-unverschluesselt.json`);
  return r.verschluesselt;
}
export { herunterladen as dateiHerunterladen };

export type DateiErgebnis = { daten: Daten; ueberblick: Ueberblick; erstellt?: string; verschluesselt: boolean } | { passwort: true } | { fehler: string };

/** Sicherungsdatei lesen, ohne etwas zu ändern (Vorschau). Mit anderem Schlüssel verschlüsselt: Passwort nötig. */
export async function dateiLesen(datei: File, passwort?: string): Promise<DateiErgebnis> {
  let j: any;
  try { j = JSON.parse(await datei.text()); } catch { return { fehler: 'Das ist keine L.E.O.-Sicherung.' }; }
  let d: Daten | null;
  const verschluesselt = sich.istVerschluesselteDatei(j);
  if (verschluesselt) {
    if (!kannVerschluesseln()) return { fehler: 'Verschlüsselte Sicherung: bitte L.E.O. über die HTTPS-Adresse öffnen.' };
    d = await sich.dateiOeffnen(j as SicherungsDatei, schluessel, passwort);
    if (!d) return passwort === undefined ? { passwort: true } : { fehler: 'Passwort passt nicht zu dieser Sicherung.' };
  } else d = j;
  if (d?.version !== 1 || !Array.isArray(d.kurse)) return { fehler: 'Das ist keine L.E.O.-Sicherung.' };
  return { daten: d, ueberblick: sich.ueberblick(d), erstellt: j.erstellt, verschluesselt };
}

/** Daten einspielen (Datei oder Stand). Vorher wird der jetzige Stand als „vorher“ abgelegt. */
export async function einspielen(d: Daten) {
  vorgangMerken('einspielen');
  await fertigSpeichern();
  if (app.d) await standAnlegen('vorher');
  const pw = app.d?.einstellungen.passwort;
  undoLeeren(undo); undoZeigen();
  app.d = migrieren(JSON.parse(JSON.stringify(d))); // d kann ein $state-Proxy sein (structuredClone geht damit nicht)
  if (pw) app.d.einstellungen.passwort = pw; // eigenes Passwort behalten
  if (tresor) delete app.d.einstellungen.passwort; // verschlüsselt prüft der Tresor das Passwort
  if (!schluessel) app.d.zugaenge = []; // unverschlüsselt keine Zugangsdaten in der Datenbank (E214)
  speichern();
  await fertigSpeichern();
}

async function standAnlegen(anlass: Stand['anlass']) {
  if (!app.d) return;
  const s = await sich.standBauen(schluessel, $state.snapshot(app.d) as Daten, anlass);
  const vorhanden = await alle<Stand>('staende');
  const weg = sich.ueberzaehlig([...vorhanden.filter((x) => x.id !== s.id), s]);
  await vorgang(['staende'], (t) => {
    t.objectStore('staende').put(s);
    for (const id of weg) t.objectStore('staende').delete(id);
  });
}

/** Neuesten Tagesstand für die Anzeige lesen (T12). */
async function tagesstandZuletztLesen() {
  try {
    const t = (await alle<Stand>('staende')).filter((s) => s.anlass === 'taeglich').map((s) => s.erstellt).sort();
    tagesstandLage.zuletzt = t[t.length - 1] ?? '';
  } catch { /* nur Anzeige */ }
}

/** Einmal am Tag, beim ersten Entsperren: Stand im Gerät ablegen (die letzten 7 bleiben). */
async function tagesstand() {
  if (!app.d) return;
  if (await holen<Stand>('staende', sich.tag(new Date()))) return;
  await standAnlegen('taeglich');
}

export async function staendeListe(): Promise<Pick<Stand, 'id' | 'erstellt' | 'anlass'>[]> {
  return (await alle<Stand>('staende')).map(({ id, erstellt, anlass }) => ({ id, erstellt, anlass })).sort((a, b) => b.erstellt.localeCompare(a.erstellt));
}
export async function standLesen(id: string): Promise<{ daten: Daten; ueberblick: Ueberblick } | null> {
  const s = await holen<Stand>('staende', id);
  if (!s) return null;
  const daten = await sich.standOeffnen(s, schluessel);
  return { daten, ueberblick: sich.ueberblick(daten) };
}
export const jetzigerUeberblick = () => (app.d ? sich.ueberblick($state.snapshot(app.d) as Daten) : null);

/** Stände mit neuem Schlüssel neu verschlüsseln (Verschlüsselung eingerichtet oder Schlüssel vom Konto übernommen). */
async function staendeUmschluesseln(alt: Datenschluessel | undefined, neu: Datenschluessel) {
  const neue: Stand[] = [];
  for (const s of await alle<Stand>('staende')) {
    try { neue.push(await sich.standMitSchluessel(s, await sich.standOeffnen(s, alt), neu)); } catch { /* nicht lesbarer Stand fällt weg */ }
  }
  await vorgang(['staende'], (t) => {
    t.objectStore('staende').clear();
    for (const s of neue) t.objectStore('staende').put(s);
  });
}

// ---------- Gemerkte Zugangsdaten (WebUntis-Schlüssel, IServ-Passwort und -Links, E214) ----------
// Mit Verschlüsselung gehören sie zu den Daten (Art „zugaenge“): verschlüsselt mit dem Datenschlüssel wie Noten,
// in Sicherungen, Tagesständen und der Datei für den USB-Stick, und mit dem Konto auf jedem angemeldeten Gerät.
// Der Abgleich-Dienst sieht nur Verschlüsseltes. Ohne Verschlüsselung (http://IP) bleiben sie wie bisher nur in diesem Browser.
// Bis E214 lagen sie nur im Speicher „tresor“ dieses Geräts (id `geheim-…`); geheimUebernehmen holt sie von dort.
const geheimAlt = (name: string) => `leo-${name}-geheim`; // ohne HTTPS (und bis 0.5) unverschlüsselt im localStorage
const ZUGANG_NAMEN = /^(untis|untis-zugang|iserv|iserv-passwort|iserv-feed-[\w-]+)$/;
export async function geheimHolen(name: string): Promise<string> {
  if (schluessel && app.d) {
    const z = app.d.zugaenge?.find((x) => x.id === name);
    if (z) return z.wert;
    const g = await holen<GeheimText & { id: string }>('tresor', 'geheim-' + name); // noch nicht übernommen
    if (g) { try { return await tresorFn.textEntschluesseln(schluessel, 'leo-geheim|' + name, g); } catch { return ''; } }
    return '';
  }
  try { return localStorage.getItem(geheimAlt(name)) ?? ''; } catch { return ''; }
}
export async function geheimSetzen(name: string, wert: string | null) {
  if (!schluessel || !app.d) {
    try { wert ? localStorage.setItem(geheimAlt(name), wert) : localStorage.removeItem(geheimAlt(name)); } catch { /* privat */ }
    return;
  }
  zugangSchreiben(app.d, name, wert);
  speichern();
  await vorgang(['tresor'], (t) => t.objectStore('tresor').delete('geheim-' + name));
  try { localStorage.removeItem(geheimAlt(name)); } catch { /* egal */ }
}
function zugangSchreiben(d: Daten, name: string, wert: string | null) {
  const liste = (d.zugaenge ??= []);
  const i = liste.findIndex((x) => x.id === name);
  if (!wert) { if (i >= 0) liste.splice(i, 1); return; }
  if (i >= 0) { if (liste[i].wert !== wert) liste[i].wert = wert; }
  else liste.push({ id: name, wert });
}
/** Zugangsdaten aus dem Gerät (Tresor bis E214, localStorage ohne HTTPS bis 0.5) in die Daten holen.
 *  Was das Konto schon hat, gewinnt: ein neues Gerät überschreibt nichts mit älteren eigenen Werten. */
async function geheimUebernehmen() {
  if (!schluessel || !app.d) return;
  const d = app.d;
  const k = schluessel;
  const alt = (await alle<GeheimText & { id: string }>('tresor')).filter((x) => x.id.startsWith('geheim-'));
  let geaendert = false;
  for (const g of alt) {
    const name = g.id.slice(7);
    if (d.zugaenge?.some((x) => x.id === name)) continue;
    try { zugangSchreiben(d, name, await tresorFn.textEntschluesseln(k, 'leo-geheim|' + name, g)); geaendert = true; } catch { /* anderer Schlüssel: fällt weg */ }
  }
  const lokal: string[] = [];
  try { for (let i = 0; i < localStorage.length; i++) { const key = localStorage.key(i); if (key?.startsWith('leo-') && key.endsWith('-geheim') && ZUGANG_NAMEN.test(key.slice(4, -7))) lokal.push(key); } } catch { /* privat */ }
  for (const key of lokal) {
    const name = key.slice(4, -7);
    let w: string | null = null;
    try { w = localStorage.getItem(key); } catch { /* egal */ }
    if (w && !d.zugaenge?.some((x) => x.id === name)) { zugangSchreiben(d, name, w); geaendert = true; }
  }
  if (geaendert) { speichern(); await fertigSpeichern(); }
  if (alt.length) await vorgang(['tresor'], (t) => { for (const g of alt) t.objectStore('tresor').delete(g.id); });
  for (const key of lokal) try { localStorage.removeItem(key); } catch { /* egal */ }
  if (geaendert) zugaengeMelden();
}
/** Zugangsdaten haben sich geändert (übernommen oder vom Konto gekommen): WebUntis und IServ sollen gleich loslegen. */
function zugaengeMelden() {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('leo-zugaenge'));
}
async function geheimeUmschluesseln(alt: Datenschluessel, neu: Datenschluessel) {
  const liste = (await alle<GeheimText & { id: string }>('tresor')).filter((x) => x.id.startsWith('geheim-'));
  const neue: (GeheimText & { id: string })[] = [];
  for (const g of liste) {
    const zweck = 'leo-geheim|' + g.id.slice(7);
    try { neue.push({ id: g.id, ...(await tresorFn.textVerschluesseln(neu, zweck, await tresorFn.textEntschluesseln(alt, zweck, g))) }); } catch { /* fällt weg */ }
  }
  await vorgang(['tresor'], (t) => { for (const g of liste) t.objectStore('tresor').delete(g.id); for (const g of neue) t.objectStore('tresor').put(g); });
}

// =====================================================================
// F4: Abgleich (E103)
// =====================================================================

let abgleichZeit: ReturnType<typeof setTimeout> | undefined;
export function abgleichPlanen(ms = 0) {
  if (!verbindung) return;
  clearTimeout(abgleichZeit);
  abgleichZeit = setTimeout(() => abgleichen(), ms);
}
let laufend: Promise<void> | undefined;
/** Holt Neues vom Server und schickt eigene Änderungen. Läuft nie doppelt. */
export function abgleichen(): Promise<void> {
  laufend ??= abgleichJetzt().finally(() => (laufend = undefined));
  return laufend;
}

async function verbindungSchreiben() {
  if (!verbindung) return;
  const v = { ...verbindung };
  await vorgang(['tresor'], (t) => t.objectStore('tresor').put(v));
}

async function abgleichJetzt() {
  const v = verbindung;
  const k = schluessel;
  if (!v || !k || !app.d || angehalten) return;
  abgleich.laeuft = true;
  try {
    await fertigSpeichern();
    for (;;) {
      const a = await rufen<Aenderungen>('aenderungen?seit=' + v.stand, { token: v.token });
      if (verbindung !== v || schluessel !== k) return; // inzwischen getrennt oder gesperrt
      if (a.tresorRev > v.tresorRev) {
        // Passwort wurde auf einem anderen Gerät geändert: neu verpackten Schlüssel übernehmen
        tresor = a.tresor;
        v.tresorRev = a.tresorRev;
        await vorgang(['tresor'], (t) => t.objectStore('tresor').put(a.tresor));
      }
      await eingang(a.saetze, k);
      v.stand = a.stand;
      await verbindungSchreiben();
      if (!a.mehr) break;
    }
    const wieder = await ausgangSenden(v);
    await dateienSenden(v, k);
    abgleich.zuletzt = new Date().toISOString();
    abgleich.fehler = '';
    abgleich.uhr = uhr.abweichung;
    if (Math.abs(uhr.abweichung) > UHR_GRENZE && !uhrGewarnt) {
      uhrGewarnt = true;
      zeige(`Die Uhr dieses Geräts geht ${Math.round(Math.abs(uhr.abweichung) / 60_000)} Minuten ${uhr.abweichung > 0 ? 'vor' : 'nach'}. Bitte „Uhrzeit automatisch“ einschalten, sonst kann beim Abgleich eine ältere Eingabe gewinnen.`);
    }
    if (wieder) abgleichPlanen(1000); // Server hatte inzwischen Neueres: gleich noch einmal holen
  } catch (e) {
    const abgelaufen = e instanceof DienstFehler && e.status === 401;
    abgleich.fehler = abgelaufen ? 'Anmeldung beim Server abgelaufen, bitte unter Mehr › Daten und Geräte neu verbinden.' : (e as Error).message;
    if (!abgelaufen) abgleichPlanen(60_000);
  } finally {
    await wartenZaehlen();
    abgleich.laeuft = false;
  }
}

/**
 * Datensätze vom Server einarbeiten: in IndexedDB schreiben und in app.d einspielen.
 * R8: Wird währenddessen getippt, liegt die Eingabe erst im Speicher und noch nicht in IndexedDB. Deshalb vorher alles
 * sichern und neu entscheiden, wenn in der Zwischenzeit wieder etwas ungesichert ist (eine Klasse wird dann zellweise
 * gemischt statt überschrieben). Was trotzdem in letzter Millisekunde getippt wurde, bleibt im Speicher stehen.
 */
async function eingang(saetze: FernSatz[], k: Datenschluessel) {
  if (!saetze.length) return;
  vorgangMerken('abgleich');
  for (let versuch = 0; ; versuch++) {
    await fertigSpeichern();
    if (await eingangVersuch(saetze, k, versuch < 3)) return;
  }
}

/** Ein Durchgang. Gibt false zurück, wenn neu entschieden werden muss, weil inzwischen etwas ungesichert ist. */
async function eingangVersuch(saetze: FernSatz[], k: Datenschluessel, nochmalErlaubt: boolean): Promise<boolean> {
  const lokal = new Map<string, GeheimSatz>();
  for (const art of ARTEN) for (const x of await alle<GeheimSatz>(art)) lokal.set(`${art}|${x.id}`, x);
  const aus = new Map((await alle<Ausgang>('ausgang')).map((x) => [x.key, x]));
  const schreibe: { art: Art; id: string; satz?: GeheimSatz }[] = [];
  const ausWeg: string[] = [];
  const ausNeu: Ausgang[] = [];
  const ins: { art: Art; id: string; satz: Datensatz | null }[] = [];
  for (const f of saetze) {
    if (!(ARTEN as readonly string[]).includes(f.art)) continue;
    const art = f.art as Art;
    const key = `${art}|${f.id}`;
    const l = lokal.get(key);
    const a = aus.get(key);
    const kopf = l ? { geaendert: l.geaendert } : a ? { geaendert: a.geaendert, geloescht: true } : undefined;
    const e = entscheiden(art, f, kopf, !!a);
    if (e === 'nichts') { if (a && a.geaendert === f.geaendert) ausWeg.push(key); continue; }
    // Einstellungen: WebUntis-Stand immer vom jüngeren Abgleich behalten, egal welches Gerät zuletzt etwas geändert hat
    if (art === 'einstellungen' && l && !f.geloescht && (e === 'uebernehmen' || e === 'behalten')) {
      const ls = await tresorFn.entschluesseln(k, art, l);
      const fs = await tresorFn.entschluesseln(k, art, f.satz!);
      const sieger = (e === 'uebernehmen' ? fs : ls).daten as Daten['einstellungen'];
      const gemischt = einstellungenMischen(ls.daten as Daten['einstellungen'], fs.daten as Daten['einstellungen'], e === 'uebernehmen');
      if (JSON.stringify(gemischt.untis) !== JSON.stringify(sieger.untis) || JSON.stringify(gemischt.leitung) !== JSON.stringify(sieger.leitung)) {
        const zeit = new Date(Math.max(Date.now(), Date.parse(f.geaendert) + 1, Date.parse(l.geaendert) + 1));
        const neu = datensatz(f.id, JSON.stringify(gemischt), ls.pos, zeit);
        schreibe.push({ art, id: f.id, satz: await tresorFn.verschluesseln(k, art, neu) });
        ausNeu.push({ key, art, id: f.id, geaendert: neu.geaendert, basis: f.satz });
        ins.push({ art, id: f.id, satz: neu });
        continue;
      }
    }
    if (e === 'behalten') continue;
    if (e === 'uebernehmen') {
      if (a) ausWeg.push(key);
      if (f.geloescht) { if (l) { schreibe.push({ art, id: f.id }); ins.push({ art, id: f.id, satz: null }); } continue; }
      schreibe.push({ art, id: f.id, satz: f.satz });
      ins.push({ art, id: f.id, satz: await tresorFn.entschluesseln(k, art, f.satz!) });
      continue;
    }
    // mischen: Klasse auf beiden Geräten geändert, Noten-Zellen einzeln zusammenführen
    const ls = await tresorFn.entschluesseln(k, art, l!);
    const fs = await tresorFn.entschluesseln(k, art, f.satz!);
    const bs = a?.basis ? await tresorFn.entschluesseln(k, art, a.basis).catch(() => undefined) : undefined;
    const gemischt = kursMischen(ls.daten as Kurs, fs.daten as Kurs, f.geaendert > l!.geaendert, bs?.daten as Kurs | undefined);
    const zeit = new Date(Math.max(Date.now(), Date.parse(f.geaendert) + 1, Date.parse(l!.geaendert) + 1));
    const neu = datensatz(f.id, JSON.stringify(gemischt), ls.pos, zeit);
    schreibe.push({ art, id: f.id, satz: await tresorFn.verschluesseln(k, art, neu) });
    ausNeu.push({ key, art, id: f.id, geaendert: neu.geaendert, basis: f.satz }); // neue Basis: der Stand vom Server
    ins.push({ art, id: f.id, satz: neu });
  }
  if (nochmalErlaubt && zeitgeber !== undefined) return false; // inzwischen getippt: erst sichern, dann neu entscheiden
  await vorgang([...ARTEN, 'ausgang'], (t) => {
    for (const x of schreibe) x.satz ? t.objectStore(x.art).put(x.satz) : t.objectStore(x.art).delete(x.id);
    for (const key of ausWeg) t.objectStore('ausgang').delete(key);
    for (const x of ausNeu) t.objectStore('ausgang').put(x);
  });
  if (app.d) for (const x of ins) if (!ungesichert(x.art, x.id)) imSpeicherEinspielen(x.art, x.id, x.satz);
  if (ins.some((x) => x.art === 'zugaenge')) zugaengeMelden(); // E214: z. B. WebUntis-Schlüssel von einem anderen Gerät
  return true;
}

/** Hat dieser Datensatz im Speicher eine Änderung, die noch nicht geschrieben ist? Dann bleibt sie stehen (R8). */
function ungesichert(art: Art, id: string): boolean {
  if (zeitgeber === undefined || !app.d) return false;
  const liste = art === 'einstellungen' ? [app.d.einstellungen] : ((app.d as any)[art] as any[]);
  const x = liste.find((y) => satzSchluessel(art, y) === id);
  const alt = zuletzt.get(art)?.get(id);
  return !!x && alt !== undefined && JSON.stringify($state.snapshot(x)) !== alt;
}

/** Einen Datensatz in app.d ersetzen, ohne das Objekt auszutauschen (Seiten halten Verweise darauf). */
function imSpeicherEinspielen(art: Art, id: string, satz: Datensatz | null) {
  undoAenderung(undo); // Änderung vom anderen Gerät: ältere Rückgängig-Schritte nicht mehr darüber ausführen
  undoZeigen();
  const d = app.d!;
  const merke = (json: string | null) => {
    const m = zuletzt.get(art) ?? new Map<string, string>();
    json === null ? m.delete(id) : m.set(id, json);
    zuletzt.set(art, m);
  };
  const ersetzen = (ziel: any, neu: any) => {
    for (const key of Object.keys(ziel)) if (!(key in neu)) delete ziel[key];
    Object.assign(ziel, neu);
  };
  if (art === 'einstellungen') {
    if (!satz) return;
    ersetzen(d.einstellungen, satz.daten);
    merke(JSON.stringify($state.snapshot(d.einstellungen)));
    return;
  }
  const liste = (d as any)[art] as any[];
  const i = liste.findIndex((x) => satzSchluessel(art, x) === id);
  if (!satz) { if (i >= 0) liste.splice(i, 1); merke(null); return; }
  const neu = satz.daten as any;
  if (art === 'kurse') kursMigrieren(neu);
  if (i >= 0 && (typeof neu !== 'object' || neu === null)) {
    liste[i] = neu; // klassenbuch: Text statt Objekt
    merke(JSON.stringify(neu));
  } else if (i >= 0) {
    ersetzen(liste[i], neu);
    merke(JSON.stringify($state.snapshot(liste[i])));
  } else {
    liste.splice(Math.min(satz.pos, liste.length), 0, neu);
    merke(JSON.stringify(neu));
  }
}

/** Vorgemerkte Änderungen senden. Gibt zurück, ob der Server bei einigen Neueres hatte. */
async function ausgangSenden(v: Verbindung): Promise<boolean> {
  const aus = await alle<Ausgang>('ausgang');
  let abgelehnt = false;
  for (let i = 0; i < aus.length; i += 300) {
    const saetze: FernSatz[] = [];
    for (const a of aus.slice(i, i + 300)) {
      const satz = a.geloescht ? undefined : await holen<GeheimSatz>(a.art, a.id);
      if (satz && !tresorFn.istGeheim(satz)) continue; // unverschlüsselt verlässt nichts das Gerät
      saetze.push(satz ? { art: a.art, id: a.id, geaendert: satz.geaendert, satz } : { art: a.art, id: a.id, geaendert: a.geaendert, geloescht: true });
    }
    if (!saetze.length) continue;
    const r = await rufen<Senden>('aenderungen', { token: v.token, body: { saetze } });
    if (r.abgelehnt.length) abgelehnt = true;
    const nochDa = new Map((await alle<Ausgang>('ausgang')).map((x) => [x.key, x]));
    await vorgang(['ausgang'], (t) => {
      for (const s of saetze) {
        const key = `${s.art}|${s.id}`;
        // Nur austragen, was angenommen wurde und seitdem nicht schon wieder geändert ist
        if (!r.abgelehnt.includes(key) && nochDa.get(key)?.geaendert === s.geaendert) t.objectStore('ausgang').delete(key);
      }
    });
  }
  return abgelehnt;
}

async function allesVormerken() {
  const eintraege: Ausgang[] = [];
  for (const art of ARTEN) for (const x of await alle<GeheimSatz>(art)) eintraege.push({ key: `${art}|${x.id}`, art, id: x.id, geaendert: x.geaendert });
  await vorgang(['ausgang'], (t) => { for (const e of eintraege) t.objectStore('ausgang').put(e); });
}

export type VerbindenErgebnis = { ok: true; neuLaden?: boolean } | { ok: false; fehler: string; neu?: boolean };
const normal = (b: string) => b.trim().toLowerCase();

async function verbundenAb(benutzer: string, a: Anmeldung) {
  await fertigSpeichern();
  verbindung = { id: 'abgleich', benutzer, token: a.token, stand: 0, tresorRev: a.tresorRev };
  await verbindungSchreiben();
  await allesVormerken();
  abgleich.verbunden = true;
  abgleich.benutzer = benutzer;
  abgleich.fehler = '';
  await abgleichen();
}

/** Dieses Gerät mit dem Konto auf dem Server verbinden (Mehr › Daten und Geräte).
 *  Konto unbekannt: mit Einladungscode anlegen, dieses Gerät bringt seine Daten mit.
 *  Konto vorhanden: dieses Gerät übernimmt Schlüssel und Stand vom Server, der bisherige Stand bleibt als Stand erhalten. */
export async function verbinden(benutzer: string, passwort: string, einladung?: string): Promise<VerbindenErgebnis> {
  vorgangMerken('verbinden');
  benutzer = normal(benutzer);
  if (!tresor || !schluessel || !app.d) return { ok: false, fehler: 'Abgleich geht nur über HTTPS und mit verschlüsselten Daten.' };
  const nachweis = await tresorFn.nachweis(passwort, benutzer);
  let a: Anmeldung;
  try {
    a = await rufen<Anmeldung>('anmelden', { body: { benutzer, nachweis, geraet: geraetName() } });
  } catch (e) {
    if (!(e instanceof DienstFehler) || e.message !== 'Konto unbekannt') return { ok: false, fehler: (e as Error).message };
    if (!einladung) return { ok: false, neu: true, fehler: '' };
    if (!(await tresorFn.oeffnen(tresor, passwort))) return { ok: false, fehler: 'Für das erste Gerät bitte das L.E.O.-Passwort dieses Geräts verwenden.' };
    try {
      a = await rufen<Anmeldung>('konto', { body: { benutzer, nachweis, tresor, einladung, geraet: geraetName() } });
    } catch (e2) {
      return { ok: false, fehler: (e2 as Error).message };
    }
    await verbundenAb(benutzer, a);
    return { ok: true };
  }
  const roh = await tresorFn.oeffnen(a.tresor, passwort);
  if (!roh) return { ok: false, fehler: 'Das Passwort öffnet den Schlüssel auf dem Server nicht.' };
  if (rohAktiv && tresorFn.rohText(roh) === tresorFn.rohText(rohAktiv)) {
    // Dasselbe Konto wie vorher (z. B. nach „Trennen“): einfach weiter abgleichen
    await verbundenAb(benutzer, a);
    return { ok: true };
  }
  try {
    await kontoUebernehmen(benutzer, roh, a);
  } catch (e) {
    return { ok: false, fehler: (e as Error).message };
  }
  return { ok: true, neuLaden: true };
}

/** Neues Gerät: gleich beim Start mit dem Konto anmelden, statt erst ein eigenes Passwort festzulegen. */
export async function mitKontoAnmelden(benutzer: string, passwort: string): Promise<{ ok: boolean; fehler?: string }> {
  benutzer = normal(benutzer);
  if (!kannVerschluesseln()) return { ok: false, fehler: 'Geht nur über die HTTPS-Adresse.' };
  try {
    const a = await rufen<Anmeldung>('anmelden', { body: { benutzer, nachweis: await tresorFn.nachweis(passwort, benutzer), geraet: geraetName() } });
    const roh = await tresorFn.oeffnen(a.tresor, passwort);
    if (!roh) return { ok: false, fehler: 'Das Passwort öffnet den Schlüssel auf dem Server nicht.' };
    await kontoUebernehmen(benutzer, roh, a);
    return { ok: true };
  } catch (e) {
    return { ok: false, fehler: e instanceof DienstFehler && e.message === 'Konto unbekannt' ? 'Dieses Konto gibt es auf dem Server nicht.' : (e as Error).message };
  }
}

/** Schlüssel und Stand vom Konto übernehmen. Erst wird alles geholt und geprüft, dann ersetzt.
 *  Der bisherige Stand dieses Geräts bleibt als Stand („vorher“) erhalten. */
async function kontoUebernehmen(benutzer: string, roh: Uint8Array<ArrayBuffer>, a: Anmeldung) {
  const kNeu = await tresorFn.schluesselAus(roh);
  const fern: FernSatz[] = [];
  let stand = 0;
  let t = a.tresor;
  let tRev = a.tresorRev;
  if (a.stand) for (;;) {
    const r = await rufen<Aenderungen>('aenderungen?seit=' + stand, { token: a.token });
    fern.push(...r.saetze);
    stand = r.stand;
    t = r.tresor;
    tRev = r.tresorRev;
    if (!r.mehr) break;
  }
  const behalten = fern.filter((f) => !f.geloescht && (ARTEN as readonly string[]).includes(f.art));
  for (const f of behalten) await tresorFn.entschluesseln(kNeu, f.art, f.satz!); // passt alles zum Schlüssel? Sonst bricht es hier ab, ohne etwas zu ändern

  await fertigSpeichern();
  angehalten = true;
  try {
    const kAlt = schluessel;
    const frisch = !tresor && !app.d?.einstellungen.passwort; // neues Gerät mit Beispieldaten
    await staendeUmschluesseln(kAlt, kNeu);
    await dateienUmschluesseln(kAlt, kNeu);
    if (kAlt) await geheimeUmschluesseln(kAlt, kNeu);
    schluessel = kNeu;
    if (app.d && !frisch) await standAnlegen('vorher');
    verbindung = { id: 'abgleich', benutzer, token: a.token, stand, tresorRev: tRev };
    if (!behalten.length && app.d) {
      // Konto ohne Daten: dieses Gerät bringt seine Daten mit, neu verschlüsselt
      delete app.d.einstellungen.passwort;
      await schreiben($state.snapshot(app.d) as Daten, t);
      await verbindungSchreiben();
      await allesVormerken();
    } else {
      const v = { ...verbindung };
      await vorgang([...ARTEN, 'tresor', 'ausgang'], (tx) => {
        for (const art of ARTEN) tx.objectStore(art).clear();
        tx.objectStore('ausgang').clear();
        for (const f of behalten) tx.objectStore(f.art as Art).put(f.satz);
        tx.objectStore('tresor').put(t);
        tx.objectStore('tresor').put(v);
      });
    }
    // Neuer Datenschlüssel vom Konto: alte Passkey-Kopien öffnen ihn nicht (E215), neu einrichten
    const alteKeys = await passkeysLesen();
    if (alteKeys.length) await vorgang(['tresor'], (tx) => { for (const p of alteKeys) tx.objectStore('tresor').delete(p.id); });
    tresor = t;
    app.verschluesselt = true;
    merken(roh);
    abgleich.verbunden = true;
    abgleich.benutzer = benutzer;
    abgleich.fehler = '';
    await datenLesen();
    indexedDB.deleteDatabase(DB_ALT);
  } finally {
    angehalten = false;
  }
  nachEntsperren();
}

/** Abgleich auf diesem Gerät beenden. Die Daten bleiben im Gerät, auf dem Server bleibt das Konto. */
export async function trennen() {
  const v = verbindung;
  verbindung = undefined;
  abgleich.verbunden = false;
  abgleich.fehler = '';
  abgleich.warten = 0;
  clearTimeout(abgleichZeit);
  if (v) rufen('abmelden', { token: v.token, body: {} }).catch(() => { /* offline: schadet nicht */ });
  await vorgang(['tresor', 'ausgang'], (t) => { t.objectStore('tresor').delete('abgleich'); t.objectStore('ausgang').clear(); });
}

/**
 * Fremder Rechner (E143): Beim Abmelden alles von diesem Gerät löschen. Mit Abgleich wird vorher gesendet;
 * bleibt etwas ungesendet, kommt `warten` zurück und erst `trotzdem` löscht auch das. Danach liegt nichts mehr von
 * L.E.O. im Browser: keine Daten, keine Stände, keine Dateien, kein Schlüssel, keine gemerkten Zugänge.
 * Die App-Hülle im Zwischenspeicher bleibt (sie enthält keine persönlichen Daten).
 */
export async function geraetLeeren(trotzdem = false): Promise<{ ok: boolean; warten?: number }> {
  await fertigSpeichern();
  if (verbindung) {
    if (abgleich.online) await abgleichen().catch(() => { /* zählt unten */ });
    const n = await ausstehend();
    if (n && !trotzdem) return { ok: false, warten: n };
    const v = verbindung;
    verbindung = undefined;
    abgleich.verbunden = false;
    abgleich.warten = 0;
    clearTimeout(abgleichZeit);
    await rufen('abmelden', { token: v.token, body: {} }).catch(() => { /* offline: Anmeldung verfällt auf dem Server */ });
  }
  angehalten = true; // ab hier wird nichts mehr geschrieben
  clearTimeout(zeitgeber);
  schluessel = undefined;
  rohAktiv = undefined;
  tresor = undefined;
  zuletzt = new Map();
  const db = await dbOffen?.catch(() => undefined);
  db?.close();
  dbOffen = undefined;
  const weg = (name: string) => new Promise<void>((res) => {
    const r = indexedDB.deleteDatabase(name);
    r.onsuccess = r.onerror = () => res();
    r.onblocked = () => setTimeout(res, 1500); // anderer Tab hält die Datenbank offen: sie wird gelöscht, sobald er schließt
  });
  await weg(DB);
  await weg(DB_ALT);
  try { for (const k of Object.keys(localStorage)) if (k.startsWith('leo')) localStorage.removeItem(k); } catch { /* privat */ }
  try { sessionStorage.clear(); } catch { /* egal */ }
  return { ok: true };
}

/** Ein Gerät, das mit dem Konto verbunden ist (T09). zuletzt ist ungefähr: der Server sichert es beim nächsten Schreiben. */
export interface Geraet { id: string; name: string; erstellt: string; zuletzt: string; dieses: boolean }
/** Geräteliste des Kontos (Mehr › Daten und Geräte). frist: nach so vielen Tagen ohne Abgleich meldet der Server ein Gerät ab (T09b, 0 = nie). */
export async function geraeteListe(): Promise<{ geraete: Geraet[]; frist: number }> {
  if (!verbindung) return { geraete: [], frist: 0 };
  const r = await rufen<{ geraete: Geraet[]; frist?: number }>('geraete', { token: verbindung.token });
  return { geraete: r.geraete, frist: r.frist ?? 0 };
}
/** Anderes Gerät abmelden, z. B. ein verlorenes iPad. Es muss sich danach mit dem Passwort neu verbinden. */
export async function geraetEntfernen(id: string): Promise<void> {
  if (!verbindung) return;
  await rufen('geraet/entfernen', { token: verbindung.token, body: { id } });
}

/** Anzahl noch nicht gesendeter Änderungen (für die Anzeige). */
export async function ausstehend(): Promise<number> {
  return (await alle<Ausgang>('ausgang')).length;
}

/** Erreichbarkeit des Dienstes und ob Konten angelegt werden können. */
export async function dienstStatus(): Promise<{ ok: boolean; kontoAnlegen: boolean }> {
  try { return await rufen('status'); } catch { return { ok: false, kontoAnlegen: false }; }
}

// ---------- Dateiablage (V14): Inhalte im Speicher „dateien“, verschlüsselt mit dem Datenschlüssel ----------
// Angaben zum Material sind die Datenart `material`, hier liegt nur der Inhalt. verschluesselt = mit Datenschlüssel,
// oben = liegt (so) auf dem Server, weg = gelöscht, beim nächsten Abgleich auch auf dem Server entfernen.
interface DateiSatz { id: string; typ: string; groesse: number; verschluesselt: boolean; inhalt?: ArrayBuffer; oben?: boolean; weg?: true }

const dateiFehler = (t: string) => new Error(t);
async function dateiRoh(id: string, inhalt: ArrayBuffer): Promise<{ verschluesselt: boolean; inhalt: ArrayBuffer }> {
  if (!schluessel) return { verschluesselt: false, inhalt };
  return { verschluesselt: true, inhalt: (await tresorFn.dateiVerschluesseln(schluessel, id, inhalt)).buffer };
}

/** Datei ablegen. Gibt die Datei-id zurück; die Angaben (Material) legt die Oberfläche an. */
export async function dateiAblegen(f: File): Promise<{ id: string; name: string; typ: string; groesse: number }> {
  if (f.size > MAX_DATEI) throw dateiFehler(`${f.name} ist größer als 15 MB.`);
  const id = 'd' + Date.now().toString(36) + crypto.getRandomValues(new Uint32Array(2)).join('').slice(0, 10);
  const typ = f.type || 'application/octet-stream';
  const r = await dateiRoh(id, await f.arrayBuffer());
  await vorgang(['dateien'], (t) => t.objectStore('dateien').put({ id, typ, groesse: f.size, ...r } satisfies DateiSatz));
  if (verbindung) abgleichPlanen(500);
  return { id, name: f.name, typ, groesse: f.size };
}

/** Wo liegt der Inhalt? hier = auf diesem Gerät; oben = auch auf dem Server; fehlt = nicht auf diesem Gerät. */
export async function dateiStand(ids: string[]): Promise<Record<string, 'hier' | 'oben' | 'fehlt'>> {
  const out: Record<string, 'hier' | 'oben' | 'fehlt'> = {};
  for (const id of ids) {
    const x = await holen<DateiSatz>('dateien', id);
    out[id] = !x?.inhalt || x.weg ? 'fehlt' : x.oben ? 'oben' : 'hier';
  }
  return out;
}

/** Inhalt holen: aus diesem Gerät, sonst vom Server (dann hier behalten). */
export async function dateiHolen(id: string, typ: string): Promise<Blob> {
  let x = await holen<DateiSatz>('dateien', id);
  if (!x?.inhalt || x.weg) {
    if (!verbindung || !schluessel) throw dateiFehler('Die Datei liegt auf einem anderen Gerät. Mit Abgleich (Mehr › Daten und Geräte) kommt sie hierher.');
    let r: Response;
    try { r = await fetch('/abgleich/datei?id=' + encodeURIComponent(id), { headers: { authorization: 'Bearer ' + verbindung.token }, cache: 'no-store' }); }
    catch { throw dateiFehler('Server nicht erreichbar, die Datei liegt nicht auf diesem Gerät.'); }
    if (!r.ok) throw dateiFehler(r.status === 404 ? 'Die Datei ist noch nicht auf dem Server. Das Gerät, auf dem sie liegt, lädt sie beim nächsten Abgleich hoch.' : `Datei konnte nicht geladen werden (Fehler ${r.status}).`);
    const inhalt = await r.arrayBuffer();
    x = { id, typ, groesse: Math.max(0, inhalt.byteLength - 28), verschluesselt: true, inhalt, oben: true };
    await tresorFn.dateiEntschluesseln(schluessel, id, inhalt); // passt der Schlüssel? Sonst nicht speichern
    await vorgang(['dateien'], (t) => t.objectStore('dateien').put(x!));
  }
  let roh = x.inhalt!;
  if (x.verschluesselt) {
    if (!schluessel) throw dateiFehler('L.E.O. ist gesperrt.');
    roh = await tresorFn.dateiEntschluesseln(schluessel, id, roh);
  }
  return new Blob([roh], { type: x.typ || typ });
}

/** Nicht mehr gebrauchte Inhalte entfernen (beim Entsperren, damit „Rückgängig“ in der Sitzung noch geht). */
export async function dateienAufraeumen() {
  if (!app.d) return;
  const gebraucht = dateienInBenutzung(app.d.material ?? []);
  const alleD = await alle<DateiSatz>('dateien');
  const weg = alleD.filter((x) => !x.weg && !gebraucht.has(x.id));
  if (!weg.length) return;
  await vorgang(['dateien'], (t) => {
    for (const x of weg) x.oben ? t.objectStore('dateien').put({ id: x.id, typ: x.typ, groesse: 0, verschluesselt: x.verschluesselt, weg: true } satisfies DateiSatz) : t.objectStore('dateien').delete(x.id);
  });
}

/** Neu abgelegte Inhalte hochladen, gelöschte auf dem Server entfernen. Nur verschlüsselte verlassen das Gerät. */
async function dateienSenden(v: Verbindung, k: Datenschluessel) {
  const gebraucht = app.d ? dateienInBenutzung(app.d.material ?? []) : new Set<string>();
  for (const x of await alle<DateiSatz>('dateien')) {
    if (verbindung !== v || schluessel !== k) return;
    const url = '/abgleich/datei?id=' + encodeURIComponent(x.id);
    const kopf = { authorization: 'Bearer ' + v.token };
    if (x.weg) {
      if (gebraucht.has(x.id)) continue; // inzwischen wieder benutzt (z. B. vom anderen Gerät kopiert)
      const r = await fetch(url, { method: 'DELETE', headers: kopf }).catch(() => null);
      if (r?.ok) await vorgang(['dateien'], (t) => t.objectStore('dateien').delete(x.id));
      continue;
    }
    if (x.oben || !x.verschluesselt || !x.inhalt || !gebraucht.has(x.id)) continue;
    const r = await fetch(url, { method: 'PUT', headers: { ...kopf, 'content-type': 'application/octet-stream' }, body: x.inhalt }).catch(() => null);
    if (!r) return; // offline: beim nächsten Abgleich
    if (r.ok) await vorgang(['dateien'], (t) => t.objectStore('dateien').put({ ...x, oben: true }));
    else if (r.status === 507) { abgleich.fehler = 'Speicherplatz für Dateien auf dem Server ist voll.'; return; }
  }
}

/** Neuer Schlüssel (Verschlüsselung eingerichtet oder Konto übernommen): Inhalte neu verschlüsseln, neu hochladen. */
async function dateienUmschluesseln(alt: Datenschluessel | undefined, neu: Datenschluessel) {
  const neue: DateiSatz[] = [];
  for (const x of await alle<DateiSatz>('dateien')) {
    if (x.weg || !x.inhalt) continue; // Löschauftrag galt dem alten Konto
    try {
      const klar = x.verschluesselt ? (alt ? await tresorFn.dateiEntschluesseln(alt, x.id, x.inhalt) : null) : x.inhalt;
      if (!klar) continue;
      neue.push({ ...x, verschluesselt: true, oben: false, inhalt: (await tresorFn.dateiVerschluesseln(neu, x.id, klar)).buffer });
    } catch { /* nicht lesbar: fällt weg */ }
  }
  await vorgang(['dateien'], (t) => { t.objectStore('dateien').clear(); for (const x of neue) t.objectStore('dateien').put(x); });
}

/** Material öffnen. Das Fenster geht sofort auf (sonst blockt Safari), der Inhalt kommt nach. */
export async function materialOeffnen(m: Material, herunterladen = false): Promise<boolean> {
  if (m.art === 'link') {
    if (m.url) window.open(m.url, '_blank', 'noopener');
    return !!m.url;
  }
  if (!m.datei) return false;
  const zeigen = !herunterladen && zeigbar(m.datei.typ);
  const w = zeigen ? window.open('', '_blank') : null;
  try {
    const blob = await dateiHolen(m.datei.id, m.datei.typ);
    const url = URL.createObjectURL(blob);
    setTimeout(() => URL.revokeObjectURL(url), 5 * 60_000);
    if (w) w.location.href = url;
    else {
      const a = document.createElement('a');
      a.href = url;
      a.download = m.datei.name;
      document.body.append(a);
      a.click();
      a.remove();
    }
    return true;
  } catch (e) {
    w?.close();
    zeige((e as Error).message);
    return false;
  }
}

export const neueId = () => Math.random().toString(36).slice(2, 10);

// Hinweisleiste unten mit „Rückgängig“ (DESIGN 1.5: nichts unterbricht) und mehrstufigem Verlauf (Strg+Z)
export const hinweis = $state<{ text: string; rueck?: () => void; n: number }>({ text: '', n: 0 });
// Kein $state: der Verlauf wird nirgends angezeigt, und die Rückgängig-Funktionen sollen keine Proxys werden.
const undo: UndoStand = { verlauf: [], z: 0 };
/** Für den Rückgängig-Knopf: wie viele Schritte gehen gerade sicher zurück, und welcher ist der nächste. */
export const undoVerlauf = $state<{ n: number; text: string }>({ n: 0, text: '' });
function undoZeigen() {
  const oben = undo.verlauf[undo.verlauf.length - 1];
  const n = oben && oben.z === undo.z ? undo.verlauf.length : 0;
  if (undoVerlauf.n !== n) undoVerlauf.n = n;
  const text = n ? oben.text : '';
  if (undoVerlauf.text !== text) undoVerlauf.text = text;
}
let hz: ReturnType<typeof setTimeout> | undefined;
export function zeige(text: string, rueck?: () => void) {
  // Erst nach dem laufenden Klick merken: manche Stellen speichern nach zeige(), der Zähler soll den Schritt enthalten.
  if (rueck) queueMicrotask(() => { undoMerken(undo, text, rueck); undoZeigen(); });
  hinweis.text = text;
  hinweis.rueck = rueck;
  hinweis.n++;
  clearTimeout(hz);
  hz = setTimeout(() => (hinweis.text = ''), 5000);
}
export function hinweisRueckgaengig() {
  const fn = hinweis.rueck;
  if (!fn) return;
  hinweis.text = '';
  hinweis.rueck = undefined;
  undoPerHinweis(undo, fn);
  undoZeigen();
}
export function rueckgaengig(): boolean {
  const eintrag = undoAusfuehren(undo);
  undoZeigen();
  if (!eintrag) return false;
  hinweis.rueck = undefined;
  zeige(eintrag === 'veraltet' ? 'Nicht rückgängig gemacht: Seitdem wurde etwas anderes geändert.' : `Rückgängig: ${eintrag.text}`);
  return true;
}

/** Aufruf an den eigenen Server mit der Anmeldung des Abgleichs, z. B. für die Selbsteinschätzung (E116). */
export async function dienstRufen<T>(pfad: string, body: unknown): Promise<T> {
  if (!verbindung) throw new DienstFehler(401, 'Nicht mit dem Server verbunden (Mehr › Daten und Geräte)');
  return rufen<T>(pfad, { token: verbindung.token, body });
}
