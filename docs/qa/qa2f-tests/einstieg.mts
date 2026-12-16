// QA 2F: Einstieg fuer den eigenen, unabhaengigen Pruefsatz F1 bis F5.
// Aufruf (vollstaendig, inklusive Browserfaellen):
//   TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2f-tests/einstieg.mts --gruppe alle --seed 20261216 --ausgabe /tmp/qa2f-20261216 --browser
// Exit 0: alle Faelle bestanden. Exit 1: fachliche Fehler oder fachlich offene Faelle.
// Exit 2: Aufruffehler, blockierte Pflichtpruefung, nicht ausfuehrbarer Test oder Infrastrukturfehler.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { uhr, uhrEin, uhrAus } from './hilfen.mts';
import { FallSammler, type FallErgebnis, type Status } from './fall.mts';
import { laufeF1 } from './f1.mts';
import { laufeF2 } from './f2.mts';
import { laufeF3 } from './f3.mts';
import { laufeF4 } from './f4.mts';

const GRUPPEN = ['F1', 'F2', 'F3', 'F4'] as const;
type Gruppe = typeof GRUPPEN[number];
const WURZEL = resolve(import.meta.dirname, '../..');
const BROWSER_DATEI = resolve(import.meta.dirname, 'browser.mts');

function nutzung(fehler?: string): never {
  if (fehler) console.error('Aufruffehler: ' + fehler);
  console.error('Aufruf: node --experimental-strip-types docs/qa/qa2f-tests/einstieg.mts --gruppe <F1..F4|alle> [--fall <ID>] [--seed <n>] [--ausgabe <verzeichnis>] [--browser|--ohne-browser]');
  process.exit(2);
}
function arg(name: string): string | undefined {
  const i = process.argv.indexOf('--' + name);
  if (i < 0) return undefined;
  const v = process.argv[i + 1];
  if (v === undefined || v.startsWith('--')) nutzung('--' + name + ' braucht einen Wert.');
  return v;
}
if (process.argv.includes('--hilfe') || process.argv.includes('-h')) {
  console.log('Gruppen: F1 (Identitaet), F2 (Bedienung/Speicherung, Funktion und Browser), F3 (Datenverlust/Abrufreihenfolge), F4 (Bewertung der 14 Altfaelle).');
  console.log('Browserfaelle laufen mit --browser und brauchen app/build-test (VITE_LEO_TESTHAKEN=1 LEO_AUSGABE=build-test vite build).');
  process.exit(0);
}

const seedText = arg('seed') ?? '20261216';
if (!/^\d+$/.test(seedText)) nutzung('--seed muss eine ganze Zahl sein.');
const seed = Number(seedText);
const fallId = arg('fall')?.trim();
if (fallId !== undefined && !fallId) nutzung('--fall darf nicht leer sein.');
const gruppeRoh = arg('gruppe');
let gruppen: Gruppe[];
if (gruppeRoh === undefined) {
  if (fallId) {
    if (fallId.startsWith('B-')) nutzung('Browserfaelle laufen separat: node docs/qa/qa2f-tests/browser.mts --seed ' + seed + ' [--fall ' + fallId + ']');
    const praefix = fallId.split('-')[0].toUpperCase();
    if (!GRUPPEN.includes(praefix as Gruppe)) nutzung('Unbekannte Fall-ID: ' + fallId);
    gruppen = [praefix as Gruppe];
  } else gruppen = [...GRUPPEN];
} else {
  if (!gruppeRoh.trim()) nutzung('--gruppe darf nicht leer sein.');
  const teile = gruppeRoh.split(',').map((x) => x.trim().toUpperCase()).filter(Boolean);
  if (!teile.length) nutzung('--gruppe darf nicht leer sein.');
  if (teile.includes('ALLE')) gruppen = [...GRUPPEN];
  else {
    for (const g of teile) if (!GRUPPEN.includes(g as Gruppe)) nutzung('Unbekannte Gruppe: ' + g + ' (erlaubt: F1, F2, F3, F4, alle)');
    gruppen = [...new Set(teile)] as Gruppe[];
  }
}
if (fallId && !fallId.startsWith('B-') && gruppen.length === 1 && !fallId.toUpperCase().startsWith(gruppen[0] + '-')) nutzung('--fall ' + fallId + ' passt nicht zu --gruppe ' + gruppen[0]);

const ausgabe = arg('ausgabe') ? resolve(arg('ausgabe')!) : mkdtempSync(join(tmpdir(), 'qa2f-lauf-'));
mkdirSync(ausgabe, { recursive: true });

let stand = 'unbekannt';
try { stand = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: WURZEL, encoding: 'utf8' }).trim(); } catch { /* ohne git */ }
let appBaum = '';
try { appBaum = execFileSync('git', ['rev-parse', 'HEAD:app'], { cwd: WURZEL, encoding: 'utf8' }).trim(); } catch { /* ohne git */ }

const module: Record<Gruppe, (s: FallSammler) => Promise<void>> = { F1: laufeF1, F2: laufeF2, F3: laufeF3, F4: laufeF4 };
const alle: FallErgebnis[] = [];
const gruppenErgebnis: Record<string, any> = {};
const gruppenFehler: Record<string, string> = {};
const t0 = performance.now();
uhrEin();
uhr('2026-11-13T13:00:00+01:00');
try {
  for (const g of gruppen) {
    const sammler = new FallSammler(g, stand, seed, { nurFall: fallId, jsonPfad: join(ausgabe, `faelle-${g}.jsonl`) });
    const tg0 = performance.now();
    try { await module[g](sammler); }
    catch (e) {
      gruppenFehler[g] = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
      console.error(`Gruppenfehler ${g}: ${gruppenFehler[g]}`);
    }
    if (fallId && sammler.gesehen.size === 0) {
      console.error('Aufruffehler: Fall-ID nicht gefunden oder keine Ausfuehrung: ' + fallId + ' in ' + g);
      process.exitCode = 2;
    }
    alle.push(...sammler.ergebnisse);
    const z = sammler.zusammenfassung();
    const dauer = Math.round(performance.now() - tg0);
    gruppenErgebnis[g] = { counts: z, dauerMs: dauer, faelle: sammler.ergebnisse.length };
    console.log(`\n${g}: bestanden=${z.bestanden} Fehler=${z.Fehler} fachlich offen=${z['fachlich offen']} blockiert=${z.blockiert} nicht ausführbar=${z['nicht ausführbar']} (${dauer} ms)`);
  }
} finally {
  uhrAus();
}

// Browserfaelle (F2) laufen als eigener Prozess gegen die gebaute Test-App.
const browserGewuenscht = gruppen.includes('F2') && !fallId && !process.argv.includes('--ohne-browser') && (process.argv.includes('--browser') || gruppen.length === GRUPPEN.length || gruppen.length === 1);
let browserLauf: any = { gelaufen: false };
if (browserGewuenscht) {
  const browserJsonl = join(ausgabe, 'browser-faelle.jsonl');
  let bExit = 0;
  try {
    execFileSync(process.execPath, ['--experimental-strip-types', BROWSER_DATEI, '--seed', String(seed), '--ausgabe', ausgabe], {
      cwd: WURZEL, env: { ...process.env, TZ: process.env.TZ ?? 'Europe/Berlin' }, stdio: 'inherit'
    });
  } catch (e: any) { bExit = typeof e?.status === 'number' ? e.status : 1; }
  browserLauf = { gelaufen: true, exit: bExit, jsonl: browserJsonl };
  if (existsSync(browserJsonl)) {
    for (const zeile of readFileSync(browserJsonl, 'utf8').split('\n')) {
      if (!zeile.trim()) continue;
      try {
        const e = JSON.parse(zeile) as FallErgebnis;
        alle.push(e);
        if (!gruppenErgebnis['F2']) gruppenErgebnis['F2'] = { counts: {}, dauerMs: 0, faelle: 0 };
        gruppenErgebnis['F2'].faelle++;
      } catch { gruppenFehler['F2-browser-json'] = 'Ungueltige Zeile in browser-faelle.jsonl'; }
    }
  } else if (bExit !== 0) {
    alle.push({ id: 'B-F2-00', gruppe: 'F2', methode: 'browser', stand, seed, titel: 'Browserlauf nicht ausfuehrbar', soll: 'browser.mts liefert Ergebnisse', ist: 'kein browser-faelle.jsonl, Exit ' + bExit, status: 'nicht ausführbar', reproduktion: `TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2f-tests/browser.mts --seed ${seed} --ausgabe ${ausgabe}` });
  }
  // Gruppen-Zaehler aus allen F2-Browserergebnissen neu bilden
  const bF2 = alle.filter((e) => e.gruppe === 'F2' && e.methode === 'browser');
  const bz: Record<Status, number> = { bestanden: 0, Fehler: 0, 'fachlich offen': 0, blockiert: 0, 'nicht ausführbar': 0 };
  for (const e of bF2) bz[e.status]++;
  if (gruppenErgebnis['F2']) gruppenErgebnis['F2'].countsBrowser = bz;
}

if (fallId && fallId.startsWith('B-')) { /* wird oben abgefangen */ }

const z: Record<Status, number> = { bestanden: 0, Fehler: 0, 'fachlich offen': 0, blockiert: 0, 'nicht ausführbar': 0 };
for (const e of alle) z[e.status]++;
const dauerMs = Math.round(performance.now() - t0);
const unvollstaendig = Object.keys(gruppenFehler).length > 0 || z.blockiert > 0 || z['nicht ausführbar'] > 0;
const exit = process.exitCode === 2 ? 2 : unvollstaendig ? 2 : (z.Fehler || z['fachlich offen']) ? 1 : 0;
console.log(`\nGESAMT [${stand}] App ${appBaum} Node ${process.version} TZ=${process.env.TZ ?? ''} seed=${seed}: bestanden=${z.bestanden} Fehler=${z.Fehler} fachlich offen=${z['fachlich offen']} blockiert=${z.blockiert} nicht ausführbar=${z['nicht ausführbar']} (${dauerMs} ms)`);
console.log('Ausgabe: ' + ausgabe);

writeFileSync(join(ausgabe, 'uebersicht-lauf.json'), JSON.stringify({
  stand, appBaum, node: process.version, tz: process.env.TZ ?? '', seed, ausgabe, gruppen,
  dauerMs, counts: z, gruppenErgebnis, gruppenFehler, browser: browserLauf, status: exit, faelle: alle
}, null, 2) + '\n');
writeFileSync(join(ausgabe, 'faelle-kompakt.json'), JSON.stringify({
  stand, appBaum, seed, counts: z, gruppen: gruppenErgebnis, browser: browserLauf,
  nichtBestanden: alle.filter((e) => e.status !== 'bestanden').map((e) => ({ id: e.id, gruppe: e.gruppe, methode: e.methode, status: e.status, titel: e.titel, soll: e.soll, ist: e.ist, auswirkung: e.auswirkung, minimal: e.minimal, minimalBeispiel: e.minimalBeispiel, origStatus: e.origStatus }))
}, null, 2) + '\n');
if (!process.exitCode) process.exitCode = exit;
