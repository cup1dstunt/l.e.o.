// @ts-nocheck
// QA 3: Einstieg für die ausführbaren Prüfungen.
// Aufruf (aus dem Repo-Stamm, Node 24, TZ=Europe/Berlin):
//   node --experimental-strip-types docs/qa/qa3-tests/einstieg.mts --gruppe alle --seed 20261217 --ausgabe /tmp/qa3-20261217 [--browser] [--fall ID]
// Exit 0: alle Fälle bestanden. Exit 1: Fehler/offen/blockiert. Exit 2: Aufruf- oder Infrastrukturfehler.
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { SEEDS, synthese, pruefsumme } from './daten.mts';
import { logikFaelle, type FallDefinition, type FallTeil } from './logik.mts';

function arg(name: string): string | undefined {
  const i = process.argv.indexOf('--' + name);
  if (i < 0) return undefined;
  const v = process.argv[i + 1];
  if (v === undefined || v.startsWith('--')) {
    console.error('Aufruffehler: --' + name + ' braucht einen Wert.');
    process.exit(2);
  }
  return v;
}
if (process.argv.includes('--hilfe') || process.argv.includes('-h')) {
  console.log('Aufruf: node --experimental-strip-types docs/qa/qa3-tests/einstieg.mts --gruppe T1|T2|T3|T4|alle --seed 20261217 --ausgabe <verzeichnis> [--fall <ID>] [--browser]');
  process.exit(0);
}
const gruppe = arg('gruppe') ?? 'alle';
if (!['T1', 'T2', 'T3', 'T4', 'alle'].includes(gruppe)) {
  console.error('Aufruffehler: --gruppe muss T1, T2, T3, T4 oder alle sein.');
  process.exit(2);
}
const seedText = arg('seed') ?? String(SEEDS[0]);
if (!/^\d+$/.test(seedText) || !SEEDS.includes(Number(seedText) as any)) {
  console.error(`Aufruffehler: --seed muss einer der festen Seeds ${SEEDS.join(', ')} sein.`);
  process.exit(2);
}
const seed = Number(seedText);
const ausgabe = resolve(arg('ausgabe') ?? `/tmp/qa3-${seed}`);
mkdirSync(ausgabe, { recursive: true });
const nurFall = arg('fall')?.trim();

let commit = 'unbekannt';
try { commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(); } catch { /* ohne git */ }
let appBaum = 'unbekannt';
try { appBaum = execFileSync('git', ['rev-parse', 'HEAD:app'], { encoding: 'utf8' }).trim(); } catch { /* ohne git */ }

const faelle: FallDefinition[] = logikFaelle(seed);
if (process.argv.includes('--browser')) {
  if (!existsSync(new URL('./browser.mts', import.meta.url))) {
    console.error('Blockiert: browser.mts fehlt.');
    process.exit(2);
  }
  const { browserFaelle } = await import('./browser.mts');
  faelle.push(...await browserFaelle(seed, ausgabe));
}
const gefiltert = faelle.filter((f) => (gruppe === 'alle' || f.gruppe === gruppe) && (!nurFall || f.id === nurFall));
if (nurFall && !gefiltert.length) {
  console.error('Unbekannte Fall-ID für diese Gruppe: ' + nurFall);
  process.exit(2);
}
if (!gefiltert.length) {
  console.error('Keine Fälle für Gruppe ' + gruppe + ' vorhanden.');
  process.exit(2);
}

const ergebnisse: any[] = [];
const zeichen = (s: string) => s === 'bestanden' ? 'OK      ' : s === 'Fehler' ? 'FEHLER  ' : s === 'fachlich offen' ? 'OFFEN   ' : 'BLOCK   ';
const start = Date.now();
for (const f of gefiltert) {
  const t0 = Date.now();
  let teil: FallTeil;
  try {
    teil = await f.fn();
  } catch (e) {
    teil = {
      soll: 'Fall läuft ohne unerwartete Ausnahme durch',
      ist: 'unerwartete Ausnahme: ' + (e instanceof Error ? `${e.name}: ${e.message}` : String(e)),
      status: 'Fehler',
      auswirkung: 'Test-/Infrastrukturfehler im Fall; nicht als fachliches Ergebnis gewertet.'
    };
  }
  const e = {
    id: f.id, stand: commit, gruppe: f.gruppe, titel: f.titel,
    status: teil.status, soll: teil.soll, ist: teil.ist,
    reproduktion: `TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa3-tests/einstieg.mts --gruppe ${f.gruppe} --seed ${seed} --fall ${f.id} --ausgabe /tmp/qa3-${f.id}${f.gruppe === 'T3' ? ' --browser' : ''}`,
    ...(teil.auswirkung ? { auswirkung: teil.auswirkung } : {}),
    ...(teil.minimal !== undefined ? { minimal: teil.minimal } : {}),
    ...(teil.vorher !== undefined ? { vorher: teil.vorher } : {}),
    ...(teil.nachher !== undefined ? { nachher: teil.nachher } : {}),
    ...(teil.datei ? { datei: teil.datei } : {}),
    ...(teil.abhilfe ? { abhilfe: teil.abhilfe } : {}),
    ...(teil.gegenprobe ? { gegenprobe: teil.gegenprobe } : {}),
    ...(teil.checks ? { checks: teil.checks } : {}),
    dauerMs: Date.now() - t0
  };
  ergebnisse.push(e);
  console.log(`${zeichen(e.status)}[${e.id}] ${e.titel}${e.status === 'bestanden' ? '' : ` | ${String(e.ist).slice(0, 240)}`}`);
}

const zaehle = (g?: string) => {
  const liste = ergebnisse.filter((e) => !g || e.gruppe === g);
  return {
    faelle: liste.length,
    bestanden: liste.filter((e) => e.status === 'bestanden').length,
    fehlgeschlagen: liste.filter((e) => e.status === 'Fehler').length,
    fachlichOffen: liste.filter((e) => e.status === 'fachlich offen').length,
    blockiert: liste.filter((e) => e.status === 'blockiert').length
  };
};
const gruppen = ['T1', 'T2', 'T3', 'T4'].filter((g) => ergebnisse.some((e) => e.gruppe === g));
const zusammenfassung = {
  stand: { commit, appBaum },
  umgebung: { node: process.version, tz: process.env.TZ ?? '', plattform: process.platform, ausgabe },
  seed,
  datenPruefsummen: Object.fromEntries(SEEDS.map((s) => [String(s), pruefsumme(synthese(s as any))])),
  startwerte: {
    seed,
    personen: synthese(seed as any).schueler.length,
    kurse: synthese(seed as any).kurse.length,
    archivierteKurse: synthese(seed as any).kurse.filter((k: any) => k.archiviert).length,
    halbjahresarchive: synthese(seed as any).kurse.flatMap((k: any) => k.halbjahre ?? []).length
  },
  gruppen: Object.fromEntries(gruppen.map((g) => [g, zaehle(g)])),
  gesamt: zaehle(),
  dauerMs: Date.now() - start,
  ergebnisse: ergebnisse.map(({ id, gruppe, titel, status, soll, ist, reproduktion, auswirkung, minimal, vorher, nachher, datei, abhilfe, dauerMs }) => ({
    id, gruppe, titel, status, soll, ist, reproduktion, ...(auswirkung ? { auswirkung } : {}), ...(minimal !== undefined ? { minimal } : {}),
    ...(vorher !== undefined ? { vorher } : {}), ...(nachher !== undefined ? { nachher } : {}), ...(datei ? { datei } : {}), ...(abhilfe ? { abhilfe } : {}), dauerMs
  }))
};
writeFileSync(resolve(ausgabe, 'faelle.jsonl'), ergebnisse.map((e) => JSON.stringify(e)).join('\n') + '\n');
writeFileSync(resolve(ausgabe, 'uebersicht-lauf.json'), JSON.stringify(zusammenfassung, null, 2));
if (process.argv.includes('--json')) console.log(JSON.stringify(zusammenfassung, null, 2));
console.log(`QA3 ${seed}: ${JSON.stringify(zusammenfassung.gesamt)}${gruppen.length > 1 ? ' | ' + gruppen.map((g) => `${g}: ${JSON.stringify(zaehle(g))}`).join(' ') : ''}`);
console.log(`Ausgabe: ${ausgabe}`);
const g = zusammenfassung.gesamt;
if (g.faelle === 0 || g.blockiert > 0) process.exit(1);
if (g.fehlgeschlagen > 0 || g.fachlichOffen > 0) process.exit(1);
process.exit(0);
