// QA 2A (Claude): synthetische Gegenproben zur WebUntis-Übernahme. Nur erfundene Daten aus docs/qa/deepseek, kein Netz.
// Aufruf: LEO_APP=<Pfad zu app/> TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2a-claude/proben.mts
// LEO_APP zeigt auf die zu prüfende Arbeitskopie (main oder Prüfbranch). Ohne Angabe: app/ neben diesem Skript.
// Jede Zeile: Kennung | beobachtet | Soll-Urteil. Der Lauf endet immer mit Exitcode 0, er misst nur.
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { machSitzung, schuelerAus } from '../deepseek/mock.ts';
import { planA, buchA } from '../deepseek/szenario.ts';
import { uhr, uhrEin, uhrAus } from '../deepseek/qa.ts';

const APP = resolve(process.env.LEO_APP ?? new URL('../../../app', import.meta.url).pathname);
const lade = (p: string) => import(pathToFileURL(resolve(APP, 'src/lib', p)).href);
const { beispielDaten } = await lade('beispiel.ts');
const { bekanntAus, holen } = await lade('untisimport.ts');
const { geprueftUebernehmen, Pruefstopp, datencheck } = await lade('untisimport/datencheck.ts');
const { uebernehmen } = await lade('untisimport/zusammenfuehren.ts');
const auto = await lade('untisauto.ts');

const opt = { beispielEntfernen: true, benutzer: 'lehrkraft', schule: 'testschule' };
const optA = { beispielEntfernen: false, benutzer: 'lehrkraft', schule: 'testschule' };
const welt = (extra: any = {}) => ({ plan: planA(), buch: buchA(), schueler: schuelerAus(), ...extra });
const NAMEN = ['Alex', 'Gleich', 'Mia', 'Ohne', 'Noa', 'Lena', 'Wechsel', 'Ben', 'Fokus', 'Jonas', 'Klein', 'Nina', 'Muster', 'Quinn', 'Pohl'];
const zeilen: string[] = [];
const sag = (k: string, text: string) => { zeilen.push(k); console.log(`${k.padEnd(5)}| ${text}`); };
let alleMeldungen: string[] = [];

type Lauf = { ok: boolean; art: string; meldung: string; unveraendert: boolean; aufrufe: Map<string, number>; paket?: any; ergebnis?: any };
/** Ein kompletter Import wie im Browser: holen → geprueftUebernehmen. `modus`: 'auto' ohne Dialog, 'hand' mit „Ja“ im Dialog. */
async function lauf(d: any, w: any, modus: 'auto' | 'hand', o = opt, gewicht: any = {}): Promise<Lauf> {
  const vorher = JSON.stringify(d);
  const s = machSitzung(w);
  let paket: any;
  try {
    paket = await holen(s.sitzung as any, () => {}, { bekannt: bekanntAus(d), leitung: { hand: [], listen: {} }, ...gewicht });
    const ergebnis = geprueftUebernehmen(d, paket, o, modus === 'hand' ? () => true : undefined);
    return { ok: true, art: 'ok', meldung: '', unveraendert: false, aufrufe: s.aufrufe, paket, ergebnis };
  } catch (e) {
    const m = (e as Error).message;
    alleMeldungen.push(m);
    return { ok: false, art: e instanceof Pruefstopp ? 'Pruefstopp' : 'Error', meldung: m, unveraendert: JSON.stringify(d) === vorher, aufrufe: s.aufrufe, paket };
  }
}
const frisch = async () => { const d = beispielDaten(new Date()); const l = await lauf(d, welt(), 'hand'); if (!l.ok) throw new Error('Ausgangslauf: ' + l.meldung); return d; };
const kurz = (l: Lauf) => l.ok ? `ok (Schüler ${l.ergebnis.schueler}, Fehlzeiten ${l.ergebnis.fehlzeiten})` : `${l.art}: „${l.meldung.slice(0, 70)}“, Stand unverändert=${l.unveraendert}`;
const rows = (extra: any[]) => schuelerAus({ extra });
const fremd = (id: any, key: string, extra: any = {}) => ({ id, key, foreName: 'Frei', longName: 'Erfunden' + key, name: 'Erfunden' + key, gender: 'male', birthDate: '2009-01-01', ...extra });

uhrEin();
try {
  uhr('2026-11-25T13:00:00+01:00');
  console.log(`# App: ${APP}\n# Node ${process.version}, TZ ${process.env.TZ ?? '(unset)'}\n`);

  // ---- A: gültiger Import, manuell und automatisch, speichern und neu laden --------------------------------------
  { const d = beispielDaten(new Date());
    const a = await lauf(d, welt(), 'hand');
    const nachLaden = JSON.parse(JSON.stringify(d));            // Speicherung + erneutes Laden (JSON-Rundlauf, wie speicher/db)
    const b = await lauf(nachLaden, welt(), 'auto', optA);      // automatischer Aufrufer ohne Dialog
    const c = await lauf(nachLaden, welt(), 'hand', optA);
    sag('A1', `gültig manuell: ${kurz(a)} | nach Neuladen automatisch: ${kurz(b)} | nochmals manuell: ${kurz(c)}`);
    const unt = (x: any) => x.schueler.map((s: any) => `${s.id}:${s.untisId}`).sort().join();
    sag('A2', `Schüler-Kennungen nach Wiederholung gleich: ${unt(d) === unt(nachLaden)} (Soll true)`); }

  // ---- B: ungültige Schülerliste, fremde Zeilen außerhalb der eigenen Klassen --------------------------------------
  const faelle: [string, any[], string][] = [
    ['B1', [fremd(9001, 'X1'), fremd(9001, 'X2')], 'Doppelte ID zweier fremder Personen (keine eigene Klasse)'],
    ['B2', [fremd(undefined, 'X3')], 'ID fehlt, Zeile gehört keiner eigenen Klasse und hat einen eigenen Schlüssel'],
    ['B3', [fremd(9002, 'X4'), fremd('9002', 'X5')], 'ID als Zahl und als Text doppelt (fremd)'],
    ['B4', [fremd('0501', 'X6')], 'führende Null im Text (fremd)'],
    ['B5', [fremd(' 9003', 'X7')], 'Leerzeichen im Text (fremd)'],
    ['B6', [fremd(9004.0, 'X8')], 'ID 9004.0 (in JSON identisch zu 9004, gültig)'],
    ['B7', [fremd(-5, 'X9')], 'negative ID (fremd)'],
    ['B8', [fremd(null, 'Y1')], 'ID null (fremd)'],
    ['B9', [fremd(2 ** 53, 'Y2')], 'ID jenseits sicherer Ganzzahl (fremd)'],
  ];
  for (const [k, extra, was] of faelle) {
    const dA = await frisch(), dH = await frisch();
    const a = await lauf(dA, welt({ schueler: rows(extra) }), 'auto', optA);
    const h = await lauf(dH, welt({ schueler: rows(extra) }), 'hand', optA);
    const doppelteIds = new Set(dA.schueler.map((x: any) => x.id)).size !== dA.schueler.length;
    sag(k, `${was}${doppelteIds ? ' [danach zwei Personen mit gleicher Kennung im Bestand!]' : ''}\n       automatisch → ${kurz(a)}\n       manuell+Ja  → ${kurz(h)}`);
  }

  // ---- B-bis: dieselbe Zeile, aber auf eine eigene Person bezogen -------------------------------------------------
  { // Zeile ohne ID, aber mit dem Schlüssel einer Person aus dem Klassenbuch (Z9 wie in probe-import.mts)
    const w = welt({ schueler: rows([{ key: 'Z9', foreName: 'Ohne', longName: 'Id', name: 'Id', gender: 'male', birthDate: '2008-01-01' }]),
      buch: [...buchA(), { studentId: 'Z9', datum: '2026-11-03', beginn: 800, art: 'offen', roh: { studentId: 'Z9', date: 20261103, startTime: 800, teacherIds: [77], excuseStatus: '', absenceReason: 'Abw oM', absentTime: 90 } }] });
    const d = await frisch(); const l = await lauf(d, w, 'auto', optA);
    sag('B10', `fehlende ID, vom Klassenbuch über den Schlüssel referenziert (eigene Klasse) → ${kurz(l)}`); }
  { const d = await frisch();
    const extra = [{ id: 1005, key: 'B5kopie', foreName: 'Ben', longName: 'Fokus', name: 'Fokus', gender: 'male', birthDate: '2008-05-06' }];
    sag('B11', `ID einer eigenen Person doppelt → ${kurz(await lauf(d, welt({ schueler: rows(extra) }), 'hand', optA))}`); }
  { // alle IDs als Dezimaltext: gleicher Import wie mit Zahlen?
    const a = beispielDaten(new Date()), b = beispielDaten(new Date());
    const la = await lauf(a, welt(), 'hand'), lb = await lauf(b, welt({ schueler: schuelerAus().map((s: any) => ({ ...s, id: String(s.id) })) }), 'hand');
    const gleich = la.ok && lb.ok && JSON.stringify(la.paket.schueler) === JSON.stringify(lb.paket.schueler) && JSON.stringify(la.paket.fehlzeiten) === JSON.stringify(lb.paket.fehlzeiten);
    sag('B12', `alle IDs als Dezimaltext → Paket gleich wie mit Zahlen: ${gleich}; ${kurz(lb)}`); }

  // ---- C: Alternative „defekte Zeile weglassen“, nur mit Nachweis -------------------------------------------------
  { // Nachweis 1: Weglassen einer nicht referenzierten defekten Zeile ergibt exakt das Paket ohne diese Zeile
    const defekt = [fremd(9001, 'X1'), fremd(9001, 'X2')];
    const sauber = await holen(machSitzung(welt()).sitzung as any, () => {}, { leitung: { hand: [], listen: {} } });
    const mitFilter = async (w: any) => { const s = machSitzung(w); const r = s.sitzung.r;
      s.sitzung.r = async (m: string, p: any) => { const x = await r(m, p); return m === 'getStudents' ? omitDefekt(x) : x; };
      return holen(s.sitzung as any, () => {}, { leitung: { hand: [], listen: {} } }); };
    const gleich = JSON.stringify(await mitFilter(welt({ schueler: rows(defekt) }))) === JSON.stringify(sauber);
    // Nachweis 2: lokal vorhandene Personen (untisId) und die Kennung in Klassenbuch/Bericht dürfen nie betroffen sein
    const d = await frisch(); const lokaleIds = new Set(d.schueler.map((s: any) => s.untisId).filter(Boolean));
    const beruehrt = defekt.some((z) => lokaleIds.has(z.id));
    sag('C1', `unreferenzierte defekte Fremdzeilen weggelassen → Paket identisch zum Paket ohne sie: ${gleich}; lokale Personen berührt: ${beruehrt} (Soll true/false)`); }
  { // Gegenprobe: dieselbe Auslassung bei einer EIGENEN Person täuscht einen Austritt vor
    const d = await frisch(); const vorher = d.kurse.reduce((n: number, k: any) => n + k.schueler.length, 0);
    const extra = [{ id: 1005, key: 'B5kopie', foreName: 'Ben', longName: 'Fokus', name: 'Fokus', gender: 'male', birthDate: '2008-05-06' }];
    const s = machSitzung(welt({ schueler: rows(extra) })); const r = s.sitzung.r;
    s.sitzung.r = async (m: string, p: any) => { const x = await r(m, p); return m === 'getStudents' ? omitDefekt(x) : x; };
    const p = await holen(s.sitzung as any, () => {}, { bekannt: bekanntAus(d), leitung: { hand: [], listen: {} } });
    const e = geprueftUebernehmen(d, p, optA, () => true);
    const nachher = d.kurse.reduce((n: number, k: any) => n + k.schueler.length, 0);
    sag('C2', `Auslassung beider Zeilen mit ID 1005 (eigene Person): Paketschüler=${p.schueler.length} (statt 25), Kursplätze ${vorher}→${nachher}, aufgeräumt=${e.aufgeraeumt}, WebUntis-Fehlzeiten=${e.fehlzeiten} (statt 15), Warnungen=${JSON.stringify(d.einstellungen.untis.datencheck.warnungen)} → bei referenzierter Zeile geht Information verloren, ohne dass jemand es merkt`); }

  // ---- D: lokaler Altbestand und direkte Übernahme ---------------------------------------------------------------
  const lokalFall: [string, (d: any) => void, string][] = [
    ['D1', (d) => { d.schueler.push({ ...d.schueler.find((s: any) => s.untisId === 1001), id: 'kopie1001' }); }, 'lokal zwei Personen mit derselben untisId (z. B. Dublette nach Zwei-Geräte-Abgleich)'],
    ['D2', (d) => { d.schueler.find((s: any) => s.untisId === 1001).untisId = '1001'; }, 'lokale untisId als Text'],
    ['D3', (d) => { d.schueler.find((s: any) => s.untisId === 1001).untisId = null; }, 'lokale untisId null'],
    ['D4', (d) => { delete d.schueler.find((s: any) => s.untisId === 1001).untisId; }, 'lokale Person trägt Kennung u1001 ohne untisId, WebUntis liefert 1001 (Kennungskollision)'],
  ];
  for (const [k, ver, was] of lokalFall) {
    const dA = await frisch(), dM = beispielDaten(new Date()); ver(dA);
    const w = welt();
    const a = await lauf(dA, w, 'auto', optA);
    const h = await lauf(dA, w, 'hand', optA);
    let wiederholt = '';
    for (let i = 0; i < 3; i++) wiederholt += (await lauf(dA, w, 'auto', optA)).ok ? 'ok ' : 'Stopp ';
    const doppelteIds = new Set(dA.schueler.map((x: any) => x.id)).size !== dA.schueler.length;
    sag(k, `${was}${doppelteIds ? ' [danach zwei Personen mit gleicher Kennung im Bestand!]' : ''}\n       automatisch → ${kurz(a)}\n       manuell+Ja  → ${kurz(h)}\n       3 Wiederholungen → ${wiederholt}`);
    void dM;
  }
  { // direkte Übernahme (ohne holen) mit Altbestand
    const d = await frisch(); const p = await holen(machSitzung(welt()).sitzung as any, () => {}, { bekannt: bekanntAus(d), leitung: { hand: [], listen: {} } });
    const dop = structuredClone(p); dop.schueler.push({ ...dop.schueler[0] });
    const v = JSON.stringify(d); let m = '';
    try { uebernehmen(d, dop, optA); m = 'kein Stopp'; } catch (e) { m = (e as Error).message.slice(0, 60); }
    sag('D5', `uebernehmen() direkt mit doppeltem Paketeintrag → ${m}; Stand unverändert=${JSON.stringify(d) === v}`);
    const d2 = await frisch(); const v2 = JSON.stringify(d2);
    const falsch = structuredClone(p); (falsch.fehlzeiten[0] as any).untisId = 424242;   // Fehlzeit einer Person, die nicht im Paket steht
    let m2 = ''; try { uebernehmen(d2, falsch, optA); m2 = 'angenommen'; } catch (e) { m2 = 'Stopp: ' + (e as Error).message.slice(0, 50); }
    sag('D6', `uebernehmen() mit Fehlzeit zu unbekannter untisId → ${m2} (verwaist wird still verworfen? Fehlzeiten vorher ${d2.fehlzeiten.length}, nachher ${d2.fehlzeiten.length})`); void v2; }
  { // Zwei-Geräte-Simulation (Vereinigung nach Kennung, wie mischenListe in abgleich.ts): Dublette entsteht
    const basis = beispielDaten(new Date());
    const geraetA = structuredClone(basis), geraetB = structuredClone(basis);
    geraetA.schueler.push({ id: 'x-bfs26-1-gleich-alex', vorname: 'Alex', nachname: 'Gleich', geburt: '', geschlecht: 'm', mailDienst: '', herkunft: 'datei' });
    geraetA.kurse.push({ ...geraetA.kurse[0], id: 'datei-kurs', untis: undefined, schueler: ['x-bfs26-1-gleich-alex'] });
    await lauf(geraetA, welt(), 'hand'); await lauf(geraetB, welt(), 'hand');
    const vereint = new Map<string, any>(); for (const s of [...geraetA.schueler, ...geraetB.schueler]) vereint.set(s.id, s);
    const mit1001 = [...vereint.values()].filter((s) => s.untisId === 1001).map((s) => s.id);
    const folge = await lauf({ ...geraetB, schueler: [...vereint.values()] }, welt(), 'auto', optA);
    sag('D7', `Datei-Person (Gerät A, Namensabgleich) + u1001 (Gerät B) nach Vereinigung: Personen mit untisId 1001 = ${mit1001.join(' / ')} → nächster Import: ${kurz(folge)}`); }

  // ---- E: gewechselte Schule, widersprüchliche Daten, Namensabgleich aus Datei -----------------------------------
  { const d = await frisch();
    const w = welt({ schueler: schuelerAus({ name: { 1001: { vorname: 'Fremd', nachname: 'Person' } }, birth: { 1001: '1999-09-09' } }) });
    const a = await lauf(structuredClone(d), w, 'auto', { ...optA, schule: 'andere-schule' });
    const h = await lauf(d, w, 'hand', { ...optA, schule: 'andere-schule' });
    const p = d.schueler.find((s: any) => s.untisId === 1001);
    sag('E1', `Schule gewechselt, gleiche Kennung 1001 → andere Person: automatisch → ${kurz(a)}\n       manuell+Ja → ${kurz(h)}; lokale Person 1001 heißt jetzt „${p?.vorname} ${p?.nachname}“, Geburt ${p?.geburt} (alte Zellen/Noten bleiben an derselben lokalen Kennung ${p?.id})`); }
  { const d = beispielDaten(new Date());
    d.schueler.push({ id: 'x-bfs26-1-ohne-mia', vorname: 'Mia', nachname: 'Ohne', geburt: '1999-01-01', geschlecht: 'w', mailDienst: '', herkunft: 'datei' });
    d.kurse.push({ ...d.kurse[0], id: 'datei-kurs', untis: undefined, schueler: ['x-bfs26-1-ohne-mia'] });
    const l = await lauf(d, welt(), 'auto');
    const m = d.schueler.find((s: any) => s.id === 'x-bfs26-1-ohne-mia');
    sag('E2', `Dateiperson Mia Ohne (Geburt 1999-01-01) und WebUntis-Mia Ohne (Geburt 2008-02-20) → ${kurz(l)}; zusammengeführt: untisId=${m?.untisId}, Geburt bleibt ${m?.geburt}, Warnung des Datenchecks: ${d.einstellungen.untis?.datencheck?.warnungen.length ?? '?'} Stück`); }

  // ---- F: Folgerisiken gekürzte Klassenbücher / Stundenpläne -----------------------------------------------------
  for (const [k, n] of [['F1', 3], ['F2', 5], ['F3', 8], ['F4', 12]] as const) {
    const d = await frisch(); const vor = d.fehlzeiten.filter((f: any) => f.quelle === 'untis').length;
    const buch = buchA().filter((z: any) => z.art !== 'verspaetung'); const fz = buch.filter((z: any) => z.art !== 'offen' || true);
    const w = welt({ buch: buchA().slice(0, buchA().length - n) });
    const l = await lauf(d, w, 'auto', optA);
    const nach = d.fehlzeiten.filter((f: any) => f.quelle === 'untis').length;
    sag(k, `Klassenbuch um letzte ${n} Zeile(n) gekürzt → ${l.ok ? 'angenommen' : l.art + ' (' + l.meldung.slice(0, 80) + ')'}, WebUntis-Fehlzeiten ${vor}→${nach}; Buchzeilen gesamt ${buchA().length}`);
    void fz;
  }

  // ---- G: automatische Wiederholung und Last --------------------------------------------------------------------
  { const d = await frisch(); const w = welt({ schueler: rows([fremd(9001, 'X1'), fremd(9001, 'X2')]) });
    const l = await lauf(d, w, 'auto', optA);
    const calls = [...l.aufrufe].map(([m, n]) => `${m}×${n}`).join(' ');
    const lage = (jetzt: number, letzter: number) => auto.faellig({ an: true, zugangGemerkt: true, erstUebernahme: true, online: true, laeuft: false, abgerufen: new Date(Date.now() - 5 * 36e5).toISOString(), letzterFehler: letzter, angehalten: false }, jetzt);
    const t0 = Date.now();
    sag('G1', `ein fehlgeschlagener Lauf holt: ${calls}\n       fällig 5 min nach Fehler: ${lage(t0 + 5 * 6e4, t0)}, 11 min: ${lage(t0 + 11 * 6e4, t0)}; Fehlerart der Meldung: ${auto.fehlerArt(undefined, 'schluessel')} → angehalten=${auto.anhalten(auto.fehlerArt(undefined, 'schluessel'))}`); }

  // ---- J: Reihenfolge Dialog / ID-Stopp ------------------------------------------------------------------
  { const d = await frisch(); d.schueler.push({ ...d.schueler.find((x: any) => x.untisId === 1001), id: 'kopie1001' });
    let dialoge = 0; const s = machSitzung(welt());
    const p = await holen(s.sitzung as any, () => {}, { bekannt: bekanntAus(d), leitung: { hand: [], listen: {} } });
    let m = ''; try { geprueftUebernehmen(d, p, { ...optA, schule: 'andere-schule' }, () => { dialoge++; return true; }); m = 'kein Stopp'; } catch (e) { m = (e as Error).message.slice(0, 60); }
    sag('J1', `Altbestand mit Dublette + Schulwechsel, manuell: Dialoge gezeigt=${dialoge} (Lehrkraft bestätigt „trotzdem übernehmen“), danach: „${m}“`);
    const d2 = await frisch(); d2.schueler.push({ ...d2.schueler.find((x: any) => x.untisId === 1001), id: 'kopie1001' });
    const l = await lauf(d2, welt(), 'auto', { ...optA, schule: 'andere-schule' });
    sag('J2', `dasselbe automatisch → ${l.art}: „${l.meldung.slice(0, 60)}…“ (der ID-Fehler bleibt verdeckt, bis der Schulwechsel geklärt ist)`); }

  // ---- H: personenbezogene Angaben in Meldungen --------------------------------------------------------------------
  const treffer = alleMeldungen.filter((m) => NAMEN.some((n) => new RegExp('\\b' + n + '\\b').test(m)) || /\d{4}/.test(m) || /(BFS|FOS) \d/.test(m));
  sag('H1', `${alleMeldungen.length} Fehlermeldungen aus allen Läufen, davon mit Name, Ziffernfolge ≥4 oder Klassenkürzel: ${treffer.length}${treffer.length ? ' → ' + treffer.slice(0, 2).map((m) => '„' + m.slice(0, 90) + '“').join(' | ') : ''}`);
} finally { uhrAus(); }

function omitDefekt(rows: any[]): any[] {
  const zahl = (x: any) => typeof x === 'number' && Number.isSafeInteger(x) && x > 0;
  const n = new Map<string, number>();
  for (const s of rows) n.set(String(s?.id), (n.get(String(s?.id)) ?? 0) + 1);
  return rows.filter((s) => (zahl(s?.id) || (typeof s?.id === 'string' && /^[1-9][0-9]*$/.test(s.id))) && (n.get(String(s.id)) ?? 0) === 1);
}
console.log(`\n${zeilen.length} Fälle ausgegeben`);
