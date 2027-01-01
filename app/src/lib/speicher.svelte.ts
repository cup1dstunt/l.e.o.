import { liveLeeren, liveStart } from './speicher/liveSitzung.ts';
import { LIVE, geraeteKey } from './edition.ts';
// Lokaler Speicher: alle Daten in IndexedDB dieses Browsers.
// F1 je Objektart, F2 verschlüsselt (über HTTPS oder localhost), F3 Sicherung und Tagesstände,
// F4 Abgleich mit dem Dienst auf dem Unraid, der nur verschlüsselte Datensätze sieht (docs/FUNDAMENT.md).
import { pfadMuster } from './fehlerprotokoll.ts';
import { stundenSitzung } from './liveStunde.ts';
import { schnellVergessen } from './schnellnotiz.svelte.ts';
import { loeschen as loeschenFn } from './loeschen.ts';
import { beispielDaten } from './beispiel.ts';
import { leereDaten } from './startdaten.ts';
import { testklasseEntfernen } from './stundenzeit.ts';
import { hashen, neuesSalz } from './sicherheit.ts';
import * as tresorFn from './tresor.ts';
import * as passkeyFn from './passkey.ts';
import type { PasskeyEintrag } from './passkey.ts';
import type { Tresor, Datenschluessel, GeheimSatz, GeheimText } from './tresor.ts';
import type { Daten, Kurs, Material } from './typen.ts';
import { ARTEN, kennungenEindeutig, zerlegen, standUnveraendert, unterschied, datensatz, zusammensetzen, schluessel as satzSchluessel, type Art, type Datensatz } from './ablage.ts';
import * as sich from './sicherung.ts';
import type { Stand, Ueberblick, SicherungsDatei } from './sicherung.ts';
import { entscheiden, kursMischen, schuelerMischen, einstellungenMischen, rufen, geraetName, DienstFehler, uhr, UHR_GRENZE, type FernSatz, type Anmeldung, type Aenderungen, type Senden } from './abgleich.ts';
import { briefkastenVon } from './briefkasten.ts';
import { journalVerschluesseln, journalEntschluesseln } from './journal.ts';
import { datensatzKonflikt, konfliktFingerabdruck, konfliktId, konfliktAnwenden, type Konflikt, type KonfliktFund, type KonfliktSammler } from './konflikte.ts';
import { zeige, undoAenderungMelden, undoVergessen } from './hinweis.svelte.ts';
import { DB, DB_ALT, oeffnen, holen, alle, vorgang, lesenAlt, schliessen, type Speicher } from './speicher/db.ts';
import { migrieren, kursMigrieren } from './speicher/migration.ts';
import { dateienSenden, dateienUmschluesseln, dateienAufraeumen } from './speicher/dateien.ts';
// Ausgelagerte Bausteine (EF11): Seiten importieren weiter alles aus $lib/speicher.svelte.
export { hinweis, zeige, undoVerlauf, hinweisRueckgaengig, rueckgaengig } from './hinweis.svelte.ts';
export { dateiAblegen, dateiStand, dateiHolen, dateienAufraeumen, materialOeffnen } from './speicher/dateien.ts';

// Build-Konstante: Live braucht weder Namen noch den Generator der Fantasieschule.
const startdaten = LIVE ? () => leereDaten(true) : beispielDaten;

async function lesen(): Promise<Daten | undefined> {
  const saetze = new Map<Art, Datensatz[]>();
  for (const art of ARTEN) saetze.set(art, await Promise.all((await alle<unknown>(art)).map((x) => offen(art, x))));
  const daten = zusammensetzen(saetze);
  if (LIVE && !daten && (tresor || ARTEN.some(art => saetze.get(art)?.length))) {
    throw new Error('Gespeicherte Einstellungen fehlen. Der Bestand bleibt unverändert.');
  }
  return daten;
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

export interface Verbindung { id: 'abgleich'; benutzer: string; token: string; stand: number; tresorRev: number }
// basis: zuletzt abgeglichener Stand einer Klasse (verschlüsselt), damit beim Konflikt je Note entschieden werden kann
interface Ausgang { key: string; art: Art; id: string; geaendert: string; geloescht?: true; basis?: GeheimSatz }
let verbindung: Verbindung | undefined;
/** Für ausgelagerte Bausteine (Dateiablage): Schlüssel und Verbindung, solange entsperrt bzw. verbunden. */
export const geoeffnet = () => ({ schluessel, verbindung });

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
  // Klassen, Personen und Einstellungen brauchen beim Zusammenführen den letzten gemeinsamen Stand je Datensatz.
  const basen = new Map<string, GeheimSatz>();
  if (vormerken && k && !neuerTresor) for (const x of s) {
    if (x.art !== 'kurse' && x.art !== 'schueler' && x.art !== 'einstellungen') continue;
    const vorher = zuletzt.get(x.art)?.get(x.id);
    if (vorher) basen.set(`${x.art}|${x.id}`, await tresorFn.verschluesseln(k, x.art, datensatz(x.id, vorher, x.pos, jetzt)));
  }
  await vorgang([...ARTEN, 'tresor', 'ausgang'], (t) => {
    for (const x of saetze) {
      t.objectStore(x.art).put(x.satz);
      if (!vormerken) continue;
      const eintrag: Ausgang = { key: `${x.art}|${x.satz.id}`, art: x.art, id: x.satz.id, geaendert: x.satz.geaendert };
      const ausgang = t.objectStore('ausgang');
      if (x.art !== 'kurse' && x.art !== 'schueler' && x.art !== 'einstellungen') { ausgang.put(eintrag); continue; }
      // Steht schon eine Änderung aus, bleibt deren Basis (der letzte abgeglichene Stand)
      const r = ausgang.get(eintrag.key);
      r.onsuccess = () => {
        const basis = (r.result as Ausgang | undefined)?.basis ?? (r.result ? undefined : basen.get(`${x.art}|${x.satz.id}`));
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
    const alt = JSON.parse(localStorage.getItem(geraeteKey('leo-doppelt')) ?? '[]');
    const neu = doppelt.map((x) => ({ zeit: new Date().toISOString(), art: x.art, alt: x.alt, neu: x.neu, vorgang: letzterVorgang, pfad: pfadMuster(location.pathname) }));
    localStorage.setItem(geraeteKey('leo-doppelt'), JSON.stringify([...alt, ...neu].slice(-20)));
    console.warn('L.E.O.: doppelte Kennungen repariert', neu);
  } catch { /* nur Protokoll */ }
}

let zeitgeber: ReturnType<typeof setTimeout> | undefined;
let offenesSpeichern: Promise<boolean> = Promise.resolve(true);
let angehalten = false; // während das Gerät den Schlüssel eines Kontos übernimmt, wird nichts geschrieben

// D-01 (QA 3): Eine Eingabe kann verloren gehen, wenn der Tab direkt nach `speichern()` neu geladen wird,
// bevor die 300-ms-Wartezeit oder der asynchrone IndexedDB-Vorgang fertig ist. Deshalb liegt der noch nicht
// gespeicherte Unterschied synchron in `sessionStorage` (dieser Tab, verschwindet beim Schließen und Sperren).
// Der Inhalt ist mit dem Datenschlüssel des Kontos verschlüsselt und authentifiziert (journal.ts), nie im Klartext.
// Beim nächsten Start wird er in den geladenen Bestand übernommen und gleich normal nachgespeichert.
const JOURNAL = 'leo-ausstehend';
interface JournalEintrag { art: Art; id: string; pos?: number; json?: string; geloescht?: true }
let journalStand = 0;
function journalSetzen() {
  if (typeof sessionStorage === 'undefined' || !app.d) return;
  try {
    const neu = zerlegen(app.d);
    const { schreiben: s, loeschen } = unterschied(zuletzt, neu);
    if (!s.length && !loeschen.length) { sessionStorage.removeItem(geraeteKey(JOURNAL)); return; }
    // Ohne Datenschlüssel (unverschlüsselter Modus) wird kein Klartext-Journal geschrieben.
    if (!rohAktiv) { sessionStorage.removeItem(geraeteKey(JOURNAL)); return; }
    const eintraege: JournalEintrag[] = [
      ...s.map((x) => ({ art: x.art, id: x.id, pos: x.pos, json: x.json })),
      ...loeschen.map((x) => ({ art: x.art, id: x.id, geloescht: true as const }))
    ];
    sessionStorage.setItem(geraeteKey(JOURNAL), journalVerschluesseln(rohAktiv, JSON.stringify({ v: journalStand, eintraege })));
  } catch { /* seltener Fall: kein sessionStorage/Platz. Das normale Speichern bleibt. */ }
}
// MS1: Das Vergleichen aller Datensätze dauert mit großem Bestand Sekunden. Es läuft deshalb erst, nachdem die Seite
// neu gezeichnet ist. Wird sie vorher verlassen (Neuladen, Tab zu, App-Wechsel), holen die Lauscher unten es sofort nach.
let journalUhr: ReturnType<typeof setTimeout> | undefined;
let journalBild: number | undefined;
function journalVergessen() {
  if (journalUhr !== undefined) clearTimeout(journalUhr);
  if (journalBild !== undefined) cancelAnimationFrame(journalBild);
  journalUhr = journalBild = undefined;
}
function journalPlanen() {
  journalStand++; // sofort: ein laufender Schreibvorgang darf das Journal dieser Änderung nicht wegräumen
  if (journalUhr !== undefined) return;
  journalUhr = setTimeout(journalNachholen, 200); // falls kein Bild gezeichnet wird (Tab im Hintergrund)
  if (typeof requestAnimationFrame === 'function') {
    journalBild = requestAnimationFrame(() => {
      journalBild = undefined;
      clearTimeout(journalUhr);
      journalUhr = setTimeout(journalNachholen, 0); // nach dem Zeichnen
    });
  }
}
function journalNachholen() {
  if (journalUhr === undefined) return;
  journalVergessen();
  journalSetzen();
}
if (typeof window !== 'undefined') {
  addEventListener('pagehide', journalNachholen, true);
  addEventListener('beforeunload', journalNachholen, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) journalNachholen(); }, true);
  document.addEventListener('freeze', journalNachholen, true);
}
function journalLesen(): JournalEintrag[] {
  try {
    if (!rohAktiv) { sessionStorage.removeItem(geraeteKey(JOURNAL)); return []; }
    const huelle = sessionStorage.getItem(geraeteKey(JOURNAL));
    if (!huelle) return [];
    const klar = journalEntschluesseln(rohAktiv, huelle);
    if (klar === null) { sessionStorage.removeItem(geraeteKey(JOURNAL)); return []; } // fremdes Konto, alte Klartextform oder beschädigt
    const j = JSON.parse(klar);
    return Array.isArray(j?.eintraege) ? j.eintraege : [];
  } catch { return []; }
}
function journalLeeren() {
  journalVergessen();
  try { sessionStorage.removeItem(geraeteKey(JOURNAL)); } catch { /* egal */ }
}
function journalAnwenden(d: Daten, eintraege: JournalEintrag[]) {
  for (const e of eintraege) {
    if (!(ARTEN as readonly string[]).includes(e.art)) continue;
    if (e.art === 'einstellungen') {
      if (e.json) { try { d.einstellungen = JSON.parse(e.json); } catch { /* kaputter Eintrag */ } }
      continue;
    }
    const liste = (d as any)[e.art];
    if (!Array.isArray(liste)) { if (!e.geloescht && e.json) { try { (d as any)[e.art] = [JSON.parse(e.json)]; } catch { /* egal */ } } continue; }
    const i = liste.findIndex((x: any) => satzSchluessel(e.art, x) === e.id);
    if (e.geloescht) { if (i >= 0) liste.splice(i, 1); continue; }
    if (!e.json) continue;
    try {
      const x = JSON.parse(e.json);
      if (i >= 0) liste[i] = x; else liste.splice(Math.min(e.pos ?? liste.length, liste.length), 0, x);
    } catch { /* kaputter Eintrag */ }
  }
}

export function speichern() {
  if (angehalten) return;
  undoAenderungMelden(); // jede Änderung zählt, damit Strg+Z nichts Neueres überschreibt
  app.gespeichert = false;
  journalPlanen();
  clearTimeout(zeitgeber);
  zeitgeber = setTimeout(() => { zeitgeber = undefined; offenesSpeichern = jetztSpeichern(); }, 300);
}
async function jetztSpeichern(nachsicht = false): Promise<boolean> {
  zeitgeber = undefined;
  if (!app.d || angehalten) return true;
  const stand = journalStand;
  try {
    const doppelt = kennungenEindeutig(app.d);
    if (doppelt.length) doppeltProtokollieren(doppelt);
    if (doppelt.length) zeige(`${doppelt.length} doppelte Kennung${doppelt.length > 1 ? 'en' : ''} repariert (${doppelt.map((x) => x.alt).slice(0, 3).join(', ')}), nichts überschrieben`);
    // EF12: direkt zerlegen statt erst alles zu kopieren ($state.snapshot kostete mit Jahresdaten fast eine Sekunde je Speichern).
    // zerlegen macht aus jedem Datensatz ohnehin einen JSON-Text; der ist vom Proxy unabhängig.
    const n = await schreiben(app.d);
    // EF3: Fand die Nachsicht etwas, hat eine Seite speichern() vergessen. Gesichert ist es jetzt, die Stelle bleibt im Protokoll.
    if (nachsicht && n) console.warn('L.E.O.: ungespeicherte Änderung nachgesichert', { anzahl: n, pfad: pfadMuster(location.pathname), vorgang: letzterVorgang });
    letzterVorgang = 'eingabe'; // was danach doppelt wird, kam aus einer normalen Eingabe
    app.gespeichert = true;
    app.fehler = '';
    if (journalStand === stand) journalLeeren();
    if (verbindung) { await wartenZaehlen(); abgleichPlanen(3000); }
    return true;
  } catch (e) {
    journalLeeren(); // D-02/T1-B07: ein gescheiterter Schreibvorgang darf nach dem Neuladen nicht doch als neuer Stand erscheinen
    app.fehler = 'Speichern fehlgeschlagen: ' + (e as Error).message;
    return false;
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
async function fertigSpeichern(): Promise<boolean> {
  if (zeitgeber) { clearTimeout(zeitgeber); zeitgeber = undefined; offenesSpeichern = jetztSpeichern(); }
  return await offenesSpeichern;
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
  try { sessionStorage.setItem(geraeteKey(MERK), JSON.stringify({ roh: tresorFn.rohText(roh), zeit: Date.now(), min: app.d?.einstellungen.sperreMinuten ?? 15 })); } catch { /* egal */ }
}
/** Lebenszeichen: hält den gemerkten Schlüssel frisch, solange gearbeitet wird. */
export function lebenszeichen() {
  try {
    const m = JSON.parse(sessionStorage.getItem(geraeteKey(MERK)) ?? 'null');
    if (m) sessionStorage.setItem(geraeteKey(MERK), JSON.stringify({ ...m, zeit: Date.now(), min: app.d?.einstellungen.sperreMinuten ?? m.min }));
  } catch { /* egal */ }
}
function gemerkt(): Uint8Array<ArrayBuffer> | undefined {
  try {
    const m = JSON.parse(sessionStorage.getItem(geraeteKey(MERK)) ?? 'null');
    if (m && (m.min <= 0 || Date.now() - m.zeit < m.min * 60_000)) return tresorFn.rohAusText(m.roh);
    sessionStorage.removeItem(geraeteKey(MERK));
  } catch { /* egal */ }
  return undefined;
}

async function datenLesen(wiederstart = false) {
  const d = await lesen();
  zuletzt = d ? zerlegen(d) : new Map();
  const daten = d ? migrieren(d) : startdaten();
  const journal = journalLesen();
  if (journal.length) journalAnwenden(daten, journal);
  // Ein offenes Journal muss auch bei identischem Inhalt regulär quittiert werden.
  const speichernNoetig = !wiederstart || !d || journal.length > 0 || !standUnveraendert(daten, zuletzt);
  app.d = daten;
  return speichernNoetig;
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
  if (LIVE && !await liveStart()) return;
  try {
    tresor = await holen<Tresor>('tresor', 'haupt');
    verbindung = LIVE ? undefined : await holen<Verbindung>('tresor', 'abgleich');
    abgleich.verbunden = !!verbindung;
    abgleich.benutzer = verbindung?.benutzer ?? '';
    if (tresor) {
      app.verschluesselt = true;
      let speichernNoetig = false;
      const roh = gemerkt();
      if (roh) {
        try { schluessel = await tresorFn.schluesselAus(roh); rohAktiv = roh; speichernNoetig = await datenLesen(true); nachEntsperren(); }
        catch { schluessel = undefined; rohAktiv = undefined; app.d = null; }
      }
      app.bereit = true;
      // Y2: Bei unverändertem Wiederstart die beiden teuren Durchläufe über
      // reaktive Daten (Journal und Speichern) vermeiden. Abgleich bleibt aktiv.
      if (app.d && speichernNoetig) setTimeout(speichern, 100);
      else if (app.d && verbindung) void wartenZaehlen();
      return;
    }
    let alt = await lesen();
    if (alt) zuletzt = zerlegen(alt);
    else alt = await lesenAlt().catch(() => undefined); // erster Start nach F1: alten Block übernehmen
    const daten = alt ? migrieren(alt) : startdaten();
    const journal = journalLesen();
    if (journal.length) journalAnwenden(daten, journal);
    app.d = daten;
    if (navigator.storage?.persist) navigator.storage.persist(); // Browser bitten, die Daten nicht zu löschen
  } catch (e) {
    if (LIVE) angehalten = true; // Ein Lesefehler ist kein Erststart.
    app.fehler = 'Lokaler Speicher nicht verfügbar, Änderungen gehen beim Schließen verloren.';
    app.d = startdaten();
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
  if (LIVE && angehalten) throw new Error('Speicher nicht lesbar. Bitte neu laden.');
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
  rohAktiv = roh;
  if (!app.d) {
    try { await datenLesen(); } catch (e) { schluessel = undefined; rohAktiv = undefined; app.d = null; throw e; }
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
  undoVergessen();
  schnellVergessen();
  if (LIVE) stundenSitzung.schliessen();
  try { sessionStorage.removeItem(geraeteKey(MERK)); } catch { /* egal */ }
  if (!tresor || !app.d) return;
  await fertigSpeichern();
  // vor dem Sperren noch an den Server, höchstens 4 Sekunden warten (offline läuft es beim Entsperren nach)
  if (verbindung && schluessel) await Promise.race([sofortSichern().catch(() => {}), new Promise((r) => setTimeout(r, 4000))]);
  journalLeeren(); // keine unverschlüsselten ausstehenden Änderungen nach dem Sperren im Tab lassen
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

// ---------- Wiederherstellungscode (Y1) ----------
/** Stand des Codes für Mehr › Schutz und den Anmeldebildschirm. */
export function rettungStand(): { erstellt: string; serverFehlt: boolean } | null {
  const r = tresor?.rettung;
  return r ? { erstellt: r.erstellt, serverFehlt: !!verbindung && r.konto !== verbindung.benutzer } : null;
}

async function tresorUebernehmen(t: Tresor) {
  const v = verbindung ? { ...verbindung } : undefined;
  await vorgang(['tresor'], (tx) => { tx.objectStore('tresor').put(t); if (v) tx.objectStore('tresor').put(v); });
  tresor = t;
}

/** Code neu anlegen (code=true) oder entfernen. Verlangt das Passwort, damit das niemand an einem offen liegenden Gerät tut. */
export async function rettungscodeSetzen(passwort: string, neu: boolean): Promise<{ code: string } | { fehler: string }> {
  if (!tresor) return { fehler: 'Geht nur mit verschlüsselten Daten (HTTPS-Adresse).' };
  const roh = await tresorFn.oeffnen(tresor, passwort);
  if (!roh) return { fehler: 'Das Passwort stimmt nicht.' };
  const code = neu ? tresorFn.neuerCode() : '';
  let t: Tresor;
  if (neu) t = await tresorFn.mitRettung(tresor, roh, code, verbindung?.benutzer);
  else { t = { ...tresor }; delete t.rettung; }
  if (verbindung) {
    try {
      const r = await rufen<{ tresorRev: number }>('rettung', {
        token: verbindung.token,
        body: { nachweisAlt: await tresorFn.nachweis(passwort, verbindung.benutzer), tresor: t, ...(neu ? { rettung: await tresorFn.nachweis(tresorFn.codeNorm(code), verbindung.benutzer) } : {}) }
      });
      verbindung.tresorRev = r.tresorRev;
    } catch (e) {
      const alt = (e as DienstFehler).status === 404 ? 'Der Server kennt den Wiederherstellungscode noch nicht, bitte zuerst den Server aktualisieren.' : (e as Error).message + '. Mit Abgleich geht das nur, wenn der Server erreichbar ist.';
      return { fehler: 'Nicht gespeichert: ' + alt };
    }
  }
  await tresorUebernehmen(t);
  return { code };
}

/** Passwort vergessen: mit dem Code entsperren und gleich ein neues Passwort setzen. Leerer Text = geklappt. */
export async function mitCodeZuruecksetzen(code: string, neu: string): Promise<string> {
  if (!tresor?.rettung) return 'Auf diesem Gerät ist kein Wiederherstellungscode eingerichtet.';
  const roh = await tresorFn.codeOeffnen(tresor, code);
  if (!roh) return 'Der Code passt nicht. Bitte Zeichen für Zeichen vergleichen.';
  const t = await tresorFn.neuVerpacken(tresor, roh, neu);
  if (verbindung) {
    try {
      const r = await rufen<{ tresorRev: number; abgemeldet?: number }>('passwort', {
        token: verbindung.token,
        body: { nachweisRettung: await tresorFn.nachweis(tresorFn.codeNorm(code), verbindung.benutzer), nachweis: await tresorFn.nachweis(neu, verbindung.benutzer), tresor: t }
      });
      verbindung.tresorRev = r.tresorRev;
      abgleich.abgemeldet = r.abgemeldet ?? 0;
    } catch (e) {
      return 'Passwort nicht geändert: ' + (e as Error).message + '. Mit Abgleich geht das nur, wenn der Server erreichbar ist.';
    }
  }
  await tresorUebernehmen(t);
  await mitSchluesselEntsperren(roh);
  return '';
}

export async function zuruecksetzen() {
  await fertigSpeichern();
  await standAnlegen('vorher').catch(() => {}); // wiederherstellbar unter Mehr › Daten und Geräte
  const alt = app.d?.einstellungen;
  app.d = startdaten();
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
  if (d.konflikte?.length) d.konflikte = [];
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
  if (LIVE) throw new Error('Vollsicherungen gibt es nur in L.E.O.');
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

/** Sicherungsdaten mit Pflichtfeldern prüfen (QA 3, D-07): unvollständige Dateien sauber ablehnen. */
function istDatenform(d: any): d is Daten {
  if (!d || typeof d !== 'object' || d.version !== 1) return false;
  for (const f of ['schueler', 'kurse', 'mitarbeit', 'fehlzeiten', 'notizen']) if (!Array.isArray(d[f])) return false;
  if (!d.einstellungen || typeof d.einstellungen !== 'object' || Array.isArray(d.einstellungen)) return false;
  for (const f of ['verspaetungen', 'nachschreiben', 'termine', 'material', 'eingang', 'klassenbuch', 'zugaenge', 'konflikte']) {
    if (d[f] !== undefined && !Array.isArray(d[f])) return false;
  }
  return true;
}

/** Sicherungsdatei lesen, ohne etwas zu ändern (Vorschau). Mit anderem Schlüssel verschlüsselt: Passwort nötig. */
export async function dateiLesen(datei: File, passwort?: string): Promise<DateiErgebnis> {
  if (LIVE) return { fehler: 'Persönliche Sicherungen nur in L.E.O. öffnen.' };
  let j: any;
  try { j = JSON.parse(await datei.text()); } catch { return { fehler: 'Das ist keine L.E.O.-Sicherung.' }; }
  let d: Daten | null;
  const verschluesselt = sich.istVerschluesselteDatei(j);
  try {
    if (verschluesselt) {
      if (!kannVerschluesseln()) return { fehler: 'Verschlüsselte Sicherung: bitte L.E.O. über die HTTPS-Adresse öffnen.' };
      d = await sich.dateiOeffnen(j as SicherungsDatei, schluessel, passwort);
      if (!d) return passwort === undefined ? { passwort: true } : { fehler: 'Passwort passt nicht zu dieser Sicherung.' };
    } else d = j;
  } catch { return { fehler: 'Das ist keine L.E.O.-Sicherung.' }; }
  if (!istDatenform(d)) return { fehler: 'Das ist keine L.E.O.-Sicherung.' };
  try {
    return { daten: d, ueberblick: sich.ueberblick(d), erstellt: j?.erstellt, verschluesselt };
  } catch { return { fehler: 'Das ist keine L.E.O.-Sicherung.' }; }
}

/** Daten einspielen (Datei oder Stand). Vorher wird der jetzige Stand als „vorher“ abgelegt. */
export async function einspielen(d: Daten) {
  if (LIVE) throw new Error('Persönliche Sicherungen nur in L.E.O. öffnen.');
  vorgangMerken('einspielen');
  await fertigSpeichern();
  if (app.d) await standAnlegen('vorher');
  const alt = app.d;
  const pw = app.d?.einstellungen.passwort;
  const altJournal = (() => { try { return sessionStorage.getItem(geraeteKey(JOURNAL)); } catch { return null; } })();
  undoVergessen();
  app.d = migrieren(JSON.parse(JSON.stringify(d))); // d kann ein $state-Proxy sein (structuredClone geht damit nicht)
  if (pw) app.d.einstellungen.passwort = pw; // eigenes Passwort behalten
  if (tresor) delete app.d.einstellungen.passwort; // verschlüsselt prüft der Tresor das Passwort
  if (!schluessel) app.d.zugaenge = []; // unverschlüsselt keine Zugangsdaten in der Datenbank (E214)
  speichern();
  const ok = await fertigSpeichern();
  if (!ok) {
    // D-02: Der Schreibvorgang ist gescheitert (z. B. Speicherplatz). Der alte Bestand bleibt, keine Erfolgsmeldung.
    app.d = alt;
    app.gespeichert = true;
    try { altJournal === null ? sessionStorage.removeItem(geraeteKey(JOURNAL)) : sessionStorage.setItem(geraeteKey(JOURNAL), altJournal); } catch { /* egal */ }
    throw new Error(app.fehler.replace(/^Speichern fehlgeschlagen:\s*/, '') || 'Der Bestand konnte nicht gespeichert werden.');
  }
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
// E260: Tagesmerker des WebUntis-Abgleichs, verschlüsselt und nur auf diesem Gerät (nicht im Abgleich, nicht in Sicherungen).
export const untisMerkerAblage = {
  async lesen(): Promise<string> {
    if (!schluessel) return '';
    const g = await holen<GeheimText & { id: string }>('tresor', 'untis-merker');
    return g ? await tresorFn.textEntschluesseln(schluessel, 'leo-untis-merker', g) : '';
  },
  async schreiben(text: string | null): Promise<void> {
    if (angehalten) return;
    if (text === null) { await vorgang(['tresor'], (t) => t.objectStore('tresor').delete('untis-merker')); return; }
    if (!schluessel) return;
    const g = await tresorFn.textVerschluesseln(schluessel, 'leo-untis-merker', text);
    await vorgang(['tresor'], (t) => t.objectStore('tresor').put({ id: 'untis-merker', ...g }));
  }
};
export async function geheimHolen(name: string): Promise<string> {
  if (schluessel && app.d) {
    const z = app.d.zugaenge?.find((x) => x.id === name);
    if (z) return z.wert;
    const g = await holen<GeheimText & { id: string }>('tresor', 'geheim-' + name); // noch nicht übernommen
    if (g) { try { return await tresorFn.textEntschluesseln(schluessel, 'leo-geheim|' + name, g); } catch { return ''; } }
    return '';
  }
  try { return localStorage.getItem(geraeteKey(geheimAlt(name))) ?? ''; } catch { return ''; }
}
export async function geheimSetzen(name: string, wert: string | null) {
  if (!schluessel || !app.d) {
    try { wert ? localStorage.setItem(geraeteKey(geheimAlt(name)), wert) : localStorage.removeItem(geraeteKey(geheimAlt(name))); } catch { /* privat */ }
    return;
  }
  zugangSchreiben(app.d, name, wert);
  speichern();
  await vorgang(['tresor'], (t) => t.objectStore('tresor').delete('geheim-' + name));
  try { localStorage.removeItem(geraeteKey(geheimAlt(name))); } catch { /* egal */ }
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
  if (LIVE) return;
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
let abgelehntRunden = 0;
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
    let abgelehnt = await ausgangSenden(v);
    if (abgelehnt.length) {
      // Der Server hat zu diesen Sätzen etwas Neueres oder eine Löschung, die dieses Gerät nie bekommen hat
      // (z. B. weil sie vor dem letzten Abgleichstand lag). Genau diese Sätze einmal vollständig holen und neu entscheiden,
      // sonst bleiben sie für immer im Ausgang und der Abgleich läuft im Sekundentakt weiter.
      await abgelehnteKlaeren(v, k, new Set(abgelehnt));
      abgelehnt = (await alle<Ausgang>('ausgang')).map((x) => x.key).filter((key) => abgelehnt.includes(key));
    }
    const wieder = abgelehnt.length > 0;
    await dateienSenden(v, k);
    abgleich.zuletzt = new Date().toISOString();
    abgleich.fehler = '';
    abgleich.uhr = uhr.abweichung;
    if (Math.abs(uhr.abweichung) > UHR_GRENZE && !uhrGewarnt) {
      uhrGewarnt = true;
      zeige(`Die Uhr dieses Geräts geht ${Math.round(Math.abs(uhr.abweichung) / 60_000)} Minuten ${uhr.abweichung > 0 ? 'vor' : 'nach'}. Bitte „Uhrzeit automatisch“ einschalten, sonst kann beim Abgleich eine ältere Eingabe gewinnen.`);
    }
    if (wieder) {
      // Hat sich nach der Klärung nichts gelöst, nicht im Sekundentakt weiterlaufen
      abgelehntRunden++;
      if (abgelehntRunden >= 3) {
        abgleich.fehler = `${abgelehnt.length} Änderung${abgelehnt.length === 1 ? '' : 'en'} nimmt der Server nicht an (er hat Neueres oder eine Löschung). L.E.O. versucht es in einer Minute erneut.`;
        abgleichPlanen(60_000);
      } else abgleichPlanen(1000);
    } else abgelehntRunden = 0;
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
  const konfliktFunde: KonfliktFund[] = [];
  const sammle: KonfliktSammler = (x) => konfliktFunde.push(x);
  let geloeschtHinweis = false;
  for (const f of saetze) {
    if (!(ARTEN as readonly string[]).includes(f.art)) continue;
    const art = f.art as Art;
    const key = `${art}|${f.id}`;
    const l = lokal.get(key);
    const a = aus.get(key);
    const inhalt = (x?: GeheimSatz) => (x && tresorFn.istGeheim(x) ? `${x.iv}|${x.geheim}` : undefined);
    const kopf = l
      ? { geaendert: l.geaendert, inhalt: inhalt(l) }
      : a ? { geaendert: a.geaendert, geloescht: true } : undefined;
    const e = entscheiden(art, { geaendert: f.geaendert, geloescht: f.geloescht, inhalt: f.geloescht ? undefined : inhalt(f.satz) }, kopf, !!a);
    if (e === 'nichts') { if (a && a.geaendert === f.geaendert) ausWeg.push(key); continue; }
    // Einstellungen: Karten (Gespräche, Zeiträume …) und WebUntis-/Klassenleitungsstand zusammenführen (D-03)
    if (art === 'einstellungen' && l && !f.geloescht && (e === 'uebernehmen' || e === 'behalten')) {
      const ls = await tresorFn.entschluesseln(k, art, l);
      const fs = await tresorFn.entschluesseln(k, art, f.satz!);
      const bs = a?.basis ? await tresorFn.entschluesseln(k, art, a.basis).catch(() => undefined) : undefined;
      const sieger = (e === 'uebernehmen' ? fs : ls).daten as Daten['einstellungen'];
      const gemischt = einstellungenMischen(ls.daten as Daten['einstellungen'], fs.daten as Daten['einstellungen'], e === 'uebernehmen', bs?.daten as Daten['einstellungen'] | undefined, sammle);
      if (JSON.stringify(gemischt) !== JSON.stringify(sieger)) {
        const zeit = new Date(Math.max(Date.now(), Date.parse(f.geaendert) + 1, Date.parse(l.geaendert) + 1));
        const neu = datensatz(f.id, JSON.stringify(gemischt), ls.pos, zeit);
        schreibe.push({ art, id: f.id, satz: await tresorFn.verschluesseln(k, art, neu) });
        ausNeu.push({ key, art, id: f.id, geaendert: neu.geaendert, basis: f.satz }); // neue Basis: der Stand vom Server
        ins.push({ art, id: f.id, satz: neu });
        continue;
      }
    }
    // Konflikt bei nicht feldweise mischbaren Datensätzen (z. B. Notiz gelöscht gegen bearbeitet) sichern,
    // bevor die verworfene Fassung im Speicher verschwindet. Feldkonflikte melden die Mischfunktionen selbst.
    if (art !== 'einstellungen' && art !== 'konflikte' && e !== 'mischen') {
      const potenziell = (e === 'uebernehmen' && !!a && !!l && !a.geloescht) ||
        (e === 'behalten' && !!a && (!!a.geloescht || (!!l && !f.geloescht && f.geaendert === l.geaendert)));
      if (potenziell) {
        let lokalDaten: unknown;
        if (l) {
          try { lokalDaten = (await tresorFn.entschluesseln(k, art, l)).daten; } catch { /* unlesbar */ }
        }
        let fernDaten: unknown;
        if (!f.geloescht && f.satz) {
          try { fernDaten = (await tresorFn.entschluesseln(k, art, f.satz)).daten; } catch { /* unlesbar */ }
        }
        const lokalStand = l ? { geaendert: l.geaendert, daten: lokalDaten } : a ? { geaendert: a.geaendert, geloescht: true } : undefined;
        const fund = datensatzKonflikt(art, f.id, e, lokalStand, !!a, { geaendert: f.geaendert, geloescht: f.geloescht, daten: fernDaten });
        if (fund) sammle(fund);
      }
    }
    if (e === 'behalten') continue;
    if (e === 'uebernehmen') {
      if (a) ausWeg.push(key);
      if (f.geloescht) { if (l && !a?.geloescht) geloeschtHinweis = true; if (l) { schreibe.push({ art, id: f.id }); ins.push({ art, id: f.id, satz: null }); } continue; }
      schreibe.push({ art, id: f.id, satz: f.satz });
      ins.push({ art, id: f.id, satz: await tresorFn.entschluesseln(k, art, f.satz!) });
      continue;
    }
    // mischen: Klasse (Zellen) oder Person (Felder) auf beiden Geräten geändert
    const ls = await tresorFn.entschluesseln(k, art, l!);
    const fs = await tresorFn.entschluesseln(k, art, f.satz!);
    const bs = a?.basis ? await tresorFn.entschluesseln(k, art, a.basis).catch(() => undefined) : undefined;
    const fernNeuer = f.geaendert > l!.geaendert;
    const gemischt = art === 'schueler'
      ? schuelerMischen(ls.daten as any, fs.daten as any, fernNeuer, bs?.daten as any, sammle)
      : kursMischen(ls.daten as Kurs, fs.daten as Kurs, fernNeuer, bs?.daten as Kurs | undefined, sammle);
    const zeit = new Date(Math.max(Date.now(), Date.parse(f.geaendert) + 1, Date.parse(l!.geaendert) + 1));
    const neu = datensatz(f.id, JSON.stringify(gemischt), ls.pos, zeit);
    schreibe.push({ art, id: f.id, satz: await tresorFn.verschluesseln(k, art, neu) });
    ausNeu.push({ key, art, id: f.id, geaendert: neu.geaendert, basis: f.satz }); // neue Basis: der Stand vom Server
    ins.push({ art, id: f.id, satz: neu });
  }
  if (nochmalErlaubt && zeitgeber !== undefined) return false; // inzwischen getippt: erst sichern, dann neu entscheiden
  let konfliktHinweis = '';
  if (konfliktFunde.length) {
    const bekannt = new Set<string>();
    try {
      for (const g of await alle<GeheimSatz>('konflikte')) {
        try {
          const d = (await tresorFn.entschluesseln(k, 'konflikte', g)).daten as Konflikt;
          if (d && typeof d === 'object') bekannt.add(konfliktFingerabdruck(d));
        } catch { /* unlesbarer Altkonflikt */ }
      }
    } catch { /* Speicher nicht lesbar, unten wird trotzdem geschrieben */ }
    for (const f of saetze) if (f.art === 'konflikte' && !f.geloescht && f.satz) {
      try {
        const d = (await tresorFn.entschluesseln(k, 'konflikte', f.satz)).daten as Konflikt;
        if (d && typeof d === 'object') bekannt.add(konfliktFingerabdruck(d));
      } catch { /* unlesbarer Konflikt vom Server */ }
    }
    let neuAnzahl = 0;
    for (const fund of konfliktFunde) {
      if (fund.art === 'konflikte' || (fund.verworfen === undefined && fund.behalten === undefined)) continue;
      const fp = konfliktFingerabdruck(fund);
      if (bekannt.has(fp)) continue;
      bekannt.add(fp);
      const id = konfliktId(fund);
      const erstellt = new Date().toISOString();
      const inhalt: Konflikt = { id, ...fund, erstellt };
      const ds = datensatz(id, JSON.stringify(inhalt), 0, new Date(erstellt));
      schreibe.push({ art: 'konflikte', id, satz: await tresorFn.verschluesseln(k, 'konflikte', ds) });
      ausNeu.push({ key: `konflikte|${id}`, art: 'konflikte', id, geaendert: ds.geaendert });
      ins.push({ art: 'konflikte', id, satz: ds });
      neuAnzahl++;
    }
    if (neuAnzahl) konfliktHinweis = neuAnzahl === 1
      ? '1 Konflikt beim Abgleich: Die verworfene Fassung bleibt unter Mehr › Daten und Geräte wiederherstellbar.'
      : `${neuAnzahl} Konflikte beim Abgleich: Die verworfenen Fassungen bleiben unter Mehr › Daten und Geräte wiederherstellbar.`;
  }
  await vorgang([...ARTEN, 'ausgang'], (t) => {
    for (const x of schreibe) x.satz ? t.objectStore(x.art).put(x.satz) : t.objectStore(x.art).delete(x.id);
    for (const key of ausWeg) t.objectStore('ausgang').delete(key);
    for (const x of ausNeu) t.objectStore('ausgang').put(x);
  });
  if (app.d) for (const x of ins) if (!ungesichert(x.art, x.id)) imSpeicherEinspielen(x.art, x.id, x.satz);
  if (ins.some((x) => x.art === 'zugaenge')) zugaengeMelden(); // E214: z. B. WebUntis-Schlüssel von einem anderen Gerät
  if (geloeschtHinweis) zeige('Eine Änderung wurde auf einem anderen Gerät gelöscht und hier verworfen.');
  if (konfliktHinweis) zeige(konfliktHinweis);
  return true;
}

/** Hat dieser Datensatz im Speicher eine Änderung, die noch nicht geschrieben ist? Dann bleibt sie stehen (R8). */
function ungesichert(art: Art, id: string): boolean {
  if (zeitgeber === undefined || !app.d) return false;
  const liste = art === 'einstellungen' ? [app.d.einstellungen] : ((((app.d as any)[art] ?? []) as any[]));
  const x = liste.find((y) => satzSchluessel(art, y) === id);
  const alt = zuletzt.get(art)?.get(id);
  return !!x && alt !== undefined && JSON.stringify($state.snapshot(x)) !== alt;
}

/** Einen Datensatz in app.d ersetzen, ohne das Objekt auszutauschen (Seiten halten Verweise darauf). */
function imSpeicherEinspielen(art: Art, id: string, satz: Datensatz | null) {
  undoAenderungMelden(); // Änderung vom anderen Gerät: ältere Rückgängig-Schritte nicht mehr darüber ausführen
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
  if (!Array.isArray((d as any)[art])) (d as any)[art] = [];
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

/** Holt den kompletten Serverstand und entscheidet nur für die abgelehnten Sätze neu. */
async function abgelehnteKlaeren(v: Verbindung, k: Datenschluessel, keys: Set<string>) {
  let seit = 0;
  const treffer: FernSatz[] = [];
  for (;;) {
    const a = await rufen<Aenderungen>('aenderungen?seit=' + seit, { token: v.token });
    for (const f of a.saetze) if (keys.has(`${f.art}|${f.id}`)) treffer.push(f);
    seit = a.stand;
    if (!a.mehr) break;
  }
  if (verbindung !== v || schluessel !== k) return;
  await eingang(treffer, k);
}

/** Vorgemerkte Änderungen senden. Gibt die Schlüssel zurück, bei denen der Server Neueres hatte. */
async function ausgangSenden(v: Verbindung): Promise<string[]> {
  const aus = await alle<Ausgang>('ausgang');
  const abgelehnt: string[] = [];
  for (let i = 0; i < aus.length; i += 300) {
    const saetze: FernSatz[] = [];
    for (const a of aus.slice(i, i + 300)) {
      const satz = a.geloescht ? undefined : await holen<GeheimSatz>(a.art, a.id);
      if (satz && !tresorFn.istGeheim(satz)) continue; // unverschlüsselt verlässt nichts das Gerät
      saetze.push(satz ? { art: a.art, id: a.id, geaendert: satz.geaendert, satz } : { art: a.art, id: a.id, geaendert: a.geaendert, geloescht: true });
    }
    if (!saetze.length) continue;
    const r = await rufen<Senden>('aenderungen', { token: v.token, body: { saetze } });
    abgelehnt.push(...r.abgelehnt);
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

/** Offene Konflikte für die Anzeige unter Mehr › Daten und Geräte. */
export function konflikteOffen(): Konflikt[] {
  return app.d?.konflikte ?? [];
}

/** Die beim Abgleich verworfene Fassung eines Konflikts wiederherstellen und wieder abgleichen. */
export async function konfliktWiederherstellen(id: string): Promise<string> {
  if (!app.d) return 'Keine Daten geladen.';
  const liste = (app.d.konflikte ??= []);
  const i = liste.findIndex((k) => k.id === id);
  if (i < 0) return 'Konflikt nicht gefunden.';
  const k = liste[i];
  const fehler = konfliktAnwenden(app.d, k);
  if (fehler) return fehler;
  liste.splice(i, 1);
  app.d.konflikte = liste;
  speichern();
  const ok = await fertigSpeichern();
  if (!ok) return app.fehler.replace(/^Speichern fehlgeschlagen:\s*/, '') || 'Speichern fehlgeschlagen.';
  if (verbindung) await sofortSichern().catch(() => {});
  zeige('Verworfene Fassung wiederhergestellt.');
  return '';
}

/** Einen Konflikt endgültig verwerfen (die verworfene Fassung wird gelöscht). */
export async function konfliktVerwerfen(id: string): Promise<void> {
  if (!app.d?.konflikte) return;
  const i = app.d.konflikte.findIndex((k) => k.id === id);
  if (i < 0) return;
  app.d.konflikte.splice(i, 1);
  speichern();
  const ok = await fertigSpeichern();
  if (ok && verbindung) await sofortSichern().catch(() => {});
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
  if (LIVE) return { ok: false, fehler: 'Konten nur in L.E.O. verbinden.' };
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
  if (LIVE) return { ok: false, fehler: 'Konten nur in L.E.O. verbinden.' };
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
  journalLeeren(); // beim Kontowechsel gehören ausstehende Änderungen des alten Kontos nicht in den neuen Tab-Stand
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
  if (LIVE) {
    await liveLeeren();
    return { ok: true };
  }
  await schliessen();
  const weg = (name: string) => new Promise<void>((res) => {
    const r = indexedDB.deleteDatabase(name);
    r.onsuccess = r.onerror = () => res();
    r.onblocked = () => setTimeout(res, 1500); // anderer Tab hält die Datenbank offen: sie wird gelöscht, sobald er schließt
  });
  await weg(DB);
  await weg(DB_ALT);
  try { for (const k of Object.keys(localStorage)) if (k.startsWith('leo')) localStorage.removeItem(k); } catch { /* privat */ }
  try { for (const k of Object.keys(sessionStorage)) if (k.startsWith('leo')) sessionStorage.removeItem(k); } catch { /* egal */ }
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
  if (LIVE) return { ok: false, kontoAnlegen: false };
  try { return await rufen('status'); } catch { return { ok: false, kontoAnlegen: false }; }
}

export const neueId = () => Math.random().toString(36).slice(2, 10);

/** Aufruf an den eigenen Server mit der Anmeldung des Abgleichs, z. B. für die Selbsteinschätzung (E116). */
export async function dienstRufen<T>(pfad: string, body: unknown): Promise<T> {
  if (!verbindung) throw new DienstFehler(401, 'Nicht mit dem Server verbunden (Mehr › Daten und Geräte)');
  return rufen<T>(pfad, { token: verbindung.token, body });
}

/** Mitmach-Aufruf für eine Runde (E259): im Schul-Briefkasten mit dem Schulcode, sonst an den eigenen Server.
 *  Der Schulcode geht nur an die eingetragene Adresse, nie an eine andere. */
export async function mitRufen<T>(raum: { bk?: boolean; basis: string }, pfad: string, body: unknown): Promise<T> {
  if (!raum.bk) return dienstRufen<T>(pfad, body);
  const k = app.d && briefkastenVon(app.d.einstellungen);
  if (!k) throw new DienstFehler(401, 'Der Schulcode fehlt (Mehr › Daten und Geräte › Schul-Briefkasten)');
  if (k.adresse !== raum.basis) throw new DienstFehler(409, `Diese Runde läuft in einem anderen Briefkasten (${raum.basis}).`);
  return rufen<T>(pfad, { basis: k.adresse, schule: k.code, body });
}
/** Kann dieses Gerät die Runde bedienen? Ohne Runde: Kann es eine neue öffnen? */
export function mitBereit(raum?: { bk?: boolean }): boolean {
  const k = !!app.d && !!briefkastenVon(app.d.einstellungen);
  return raum ? (raum.bk ? k : abgleich.verbunden) : k || abgleich.verbunden;
}
