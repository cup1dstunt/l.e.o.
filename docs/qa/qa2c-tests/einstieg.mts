// QA 2C: Einstiegsskript mit Gruppenwahl, Fall-ID, Seed und temporärem Ausgabeverzeichnis.
// Aufruf:
//   TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe alle --seed 20261216 --ausgabe /tmp/qa2c-lauf
//   TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe C02 --fall C02-01 --seed 20261216
// Exit 0: alle Prüfungen bestanden. Exit 1: fachliche Fehler oder fachlich offen.
// Exit 2: Aufruffehler, unvollständiger Lauf oder Infrastrukturfehler.
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { uhrEin, uhrAus, uhr } from './hilfen.mts';
import { FallSammler, type FallErgebnis } from './fall.mts';
import { laufeC01 } from './c01.mts';
import { laufeC02 } from './c02.mts';
import { laufeC03 } from './c03.mts';
import { laufeC04 } from './c04.mts';
import { laufeC05 } from './c05.mts';
import { laufeC06 } from './c06.mts';
import { laufeC07 } from './c07.mts';
import { laufeC08 } from './c08.mts';
import { laufeC09 } from './c09.mts';
import { laufeC10 } from './c10.mts';
import { laufeC11 } from './c11.mts';
import { laufeC12 } from './c12.mts';
import { laufeC13 } from './c13.mts';
import { laufeC14 } from './c14.mts';
import { laufeC15 } from './c15.mts';
import { laufeC16 } from './c16.mts';
import { laufeC17 } from './c17.mts';

const GRUPPEN = ['C01', 'C02', 'C03', 'C04', 'C05', 'C06', 'C07', 'C08', 'C09', 'C10', 'C11', 'C12', 'C13', 'C14', 'C15', 'C16', 'C17'] as const;
type Gruppe = typeof GRUPPEN[number];

function nutzung(fehler?: string): never {
  if (fehler) console.error('Aufruffehler: ' + fehler);
  console.error('Aufruf: node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe <C01..C17|alle> [--fall <ID>] [--seed <n>] [--ausgabe <verzeichnis>]');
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
  console.log('Gruppen: ' + GRUPPEN.join(', ') + ', alle');
  console.log('Beispiel: TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe alle --seed 20261216 --ausgabe /tmp/qa2c-lauf');
  process.exit(0);
}

const seedText = arg('seed') ?? '20261216';
if (!/^\d+$/.test(seedText)) nutzung('--seed muss eine ganze Zahl sein.');
const seed = Number(seedText);

const fallRoh = arg('fall');
const fallId = fallRoh === undefined ? undefined : fallRoh.trim();
if (fallId !== undefined && !fallId) nutzung('--fall darf nicht leer sein.');

const gruppeRoh = arg('gruppe');
let gruppen: Gruppe[];
if (gruppeRoh === undefined) {
  if (fallId) {
    const praefix = fallId.split('-')[0].toUpperCase();
    if (!GRUPPEN.includes(praefix as Gruppe)) nutzung('Unbekannte Fall-ID: ' + fallId);
    gruppen = [praefix as Gruppe];
  } else {
    gruppen = [...GRUPPEN];
  }
} else {
  if (!gruppeRoh.trim()) nutzung('--gruppe darf nicht leer sein.');
  const teile = gruppeRoh.split(',').map((x) => x.trim().toUpperCase()).filter(Boolean);
  if (!teile.length) nutzung('--gruppe darf nicht leer sein.');
  if (teile.includes('ALLE')) gruppen = [...GRUPPEN];
  else {
    for (const g of teile) if (!GRUPPEN.includes(g as Gruppe)) nutzung('Unbekannte Gruppe: ' + g);
    gruppen = [...new Set(teile)] as Gruppe[];
  }
}

if (fallId && gruppen.length === 1 && !fallId.toUpperCase().startsWith(gruppen[0] + '-')) {
  // --fall bestimmt die Gruppe; eine widersprüchliche Gruppe ist ein Aufruffehler.
  const praefix = fallId.split('-')[0].toUpperCase();
  if (praefix !== gruppen[0]) nutzung('--fall ' + fallId + ' passt nicht zu --gruppe ' + gruppen[0]);
}
const ausgabeRoh = arg('ausgabe');
const ausgabe = ausgabeRoh ? resolve(ausgabeRoh) : mkdtempSync(join(tmpdir(), 'qa2c-lauf-'));
mkdirSync(ausgabe, { recursive: true });
process.env.QA2C_AUSGABE = ausgabe;

let stand = 'unbekannt';
try { stand = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: resolve(import.meta.dirname, '../../..'), encoding: 'utf8' }).trim(); } catch { /* ohne git */ }

const module: Record<Gruppe, (s: FallSammler) => Promise<void>> = {
  C01: laufeC01, C02: laufeC02, C03: laufeC03, C04: laufeC04, C05: laufeC05, C06: laufeC06,
  C07: laufeC07, C08: laufeC08, C09: laufeC09, C10: laufeC10, C11: laufeC11, C12: laufeC12, C13: laufeC13,
  C14: laufeC14, C15: laufeC15, C16: laufeC16, C17: laufeC17
};

const alle: FallErgebnis[] = [];
const gruppenErgebnis: Record<string, any> = {};
const gruppenFehler: Record<string, string> = {};
const t0 = performance.now();
uhrEin();
uhr('2026-11-13T13:00:00+01:00');
try {
  for (const g of gruppen) {
    const jsonPfad = join(ausgabe, `faelle-${g}.jsonl`);
    const sammler = new FallSammler(g, stand, seed, { nurFall: fallId, jsonPfad });
    const tg0 = performance.now();
    try {
      await module[g](sammler);
    } catch (e) {
      // Gruppenfehler sind Infrastruktur-/Testfehler; weitere Gruppen laufen weiter.
      gruppenFehler[g] = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
      console.error(`Gruppenfehler ${g}: ${gruppenFehler[g]}`);
    }
    if (fallId && sammler.gesehen.size === 0) {
      console.error('Aufruffehler: Fall-ID nicht gefunden oder keine Ausführung: ' + fallId + ' in ' + g);
      process.exitCode = 2;
    }
    alle.push(...sammler.ergebnisse);
    const z = sammler.zusammenfassung();
    const dauer = Math.round(performance.now() - tg0);
    gruppenErgebnis[g] = { counts: z, dauerMs: dauer, faelle: sammler.ergebnisse.length };
    console.log(`\n${g}: bestanden=${z.bestanden} Fehler=${z.Fehler} fachlich offen=${z['fachlich offen']} blockiert=${z.blockiert} (${dauer} ms)`);
  }
} finally {
  uhrAus();
}

const z = { bestanden: 0, Fehler: 0, 'fachlich offen': 0, blockiert: 0 } as Record<string, number>;
for (const e of alle) z[e.status]++;
const dauerMs = Math.round(performance.now() - t0);
const unvollstaendig = Object.keys(gruppenFehler).length > 0 || z.blockiert > 0;
const exit = unvollstaendig ? 2 : (z.Fehler || z['fachlich offen']) ? 1 : 0;
console.log(`\nGESAMT [${stand}] Node ${process.version} TZ=${process.env.TZ ?? ''} seed=${seed}: bestanden=${z.bestanden} Fehler=${z.Fehler} fachlich offen=${z['fachlich offen']} blockiert=${z.blockiert} (${dauerMs} ms)`);
console.log('Ausgabe: ' + ausgabe);

const summaryPfad = join(ausgabe, 'uebersicht-lauf.json');
writeFileSync(summaryPfad, JSON.stringify({
  stand, node: process.version, tz: process.env.TZ ?? '', seed, ausgabe, gruppen,
  dauerMs, counts: z, gruppenErgebnis, gruppenFehler, status: exit,
  faelle: alle
}, null, 2) + '\n');
// Kompakte Fälle ohne große Rohdaten für den lokalen Überblick
writeFileSync(join(ausgabe, 'faelle-kompakt.json'), JSON.stringify({
  stand, seed, counts: z, gruppen: gruppenErgebnis,
  nichtBestanden: alle.filter((e) => e.status !== 'bestanden').map((e) => ({ id: e.id, status: e.status, titel: e.titel, soll: e.soll, ist: e.ist, auswirkung: e.auswirkung, minimal: e.minimal, reproduktion: e.reproduktion }))
}, null, 2) + '\n');
if (unvollstaendig && !process.exitCode) process.exitCode = 2;
else if (!process.exitCode) process.exitCode = exit;
