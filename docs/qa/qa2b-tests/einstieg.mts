// QA 2B: Einstiegsskript mit Gruppenwahl, Seed und einzeln wiederholbarer Fall-ID.
// Aufruf:
//   TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2b-tests/einstieg.mts --gruppe alle
//   TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2b-tests/einstieg.mts --gruppe B1 --fall B1-01
// Optional: --seed <n>, --json <pfad.jsonl> (bei alle je Gruppe eine Datei), --summary <pfad.json>
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { uhrEin, uhrAus } from './welt.mts';
import { FallSammler, type FallErgebnis } from './fall.mts';
import { laufeB1 } from './b1.mts';
import { laufeB2 } from './b2.mts';
import { laufeB3 } from './b3.mts';
import { laufeB4 } from './b4.mts';
import { laufeB5 } from './b5.mts';
import { laufeB6 } from './b6.mts';
import { laufeB7 } from './b7.mts';
import { laufeB8 } from './b8.mts';

function arg(name: string): string | undefined {
  const i = process.argv.indexOf('--' + name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

const root = resolve(import.meta.dirname, '../../..');
let stand = 'unbekannt';
try { stand = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(); } catch { /* ohne git */ }
const seed = Number(arg('seed') ?? 20261216);
const nurFall = arg('fall');
let gruppen = (arg('gruppe') ?? (nurFall ? nurFall.split('-')[0] : 'alle')).split(',').map((x) => x.trim().toUpperCase());
if (gruppen.includes('ALLE')) gruppen = ['B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8'];
const jsonBasis = arg('json');
const summaryPfad = arg('summary');

const module: Record<string, (s: FallSammler) => Promise<void>> = {
  B1: laufeB1, B2: laufeB2, B3: laufeB3, B4: laufeB4, B5: laufeB5, B6: laufeB6, B7: laufeB7, B8: laufeB8
};

const alle: FallErgebnis[] = [];
const t0 = performance.now();
uhrEin();
try {
  for (const g of gruppen) {
    const fn = module[g];
    if (!fn) { console.error('Unbekannte Gruppe: ' + g); process.exitCode = 2; continue; }
    let jsonPfad = jsonBasis;
    if (jsonBasis && gruppen.length > 1) jsonPfad = jsonBasis.replace(/\.jsonl$/i, '') + '-' + g + '.jsonl';
    const s = new FallSammler(g, stand, seed, { nurFall, jsonPfad });
    await fn(s);
    alle.push(...s.ergebnisse);
    const z = s.zusammenfassung();
    console.log(`\n${g}: bestanden=${z.bestanden} Fehler=${z.Fehler} fachlich offen=${z['fachlich offen']} blockiert=${z.blockiert}`);
  }
} finally {
  uhrAus();
}
const z = { bestanden: 0, Fehler: 0, 'fachlich offen': 0, blockiert: 0 } as Record<string, number>;
for (const e of alle) z[e.status]++;
console.log(`\nGESAMT [${stand}] Node ${process.version} TZ=${process.env.TZ ?? ''} seed=${seed}: bestanden=${z.bestanden} Fehler=${z.Fehler} fachlich offen=${z['fachlich offen']} blockiert=${z.blockiert} (${Math.round(performance.now() - t0)} ms)`);
if (summaryPfad) {
  mkdirSync(dirname(summaryPfad), { recursive: true });
  writeFileSync(summaryPfad, JSON.stringify({
    stand, node: process.version, tz: process.env.TZ ?? '', seed, gruppen, dauerMs: Math.round(performance.now() - t0),
    counts: z, faelle: alle
  }, null, 2) + '\n');
}
process.exitCode = z.Fehler || z['fachlich offen'] || z.blockiert ? 1 : (process.exitCode ?? 0);
