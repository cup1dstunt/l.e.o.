// QA 2G: Einstieg für die unabhängige Variantenprüfung (G7.2).
// Aufruf: TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2g-tests/einstieg.mts --seed 20261216 --ausgabe /tmp/qa2g-varianten-20261216
// Exit 0: alle Variantenprüfungen bestanden. Exit 1: fachliche Fehler. Exit 2: Aufruffehler.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { laufeVarianten, pruefsummeEingaben, eingabenOhneSeed, variante } from './varianten.mts';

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
  console.log('Aufruf: node --experimental-strip-types docs/qa/qa2g-tests/einstieg.mts --seed <n> [--ausgabe <verzeichnis>] [--fall <ID>]');
  console.log('Prüft unabhängige Seed-Varianten (20261216 und 20261217 erzeugen unterschiedliche Eingaben) sowie G1 bis G6.');
  process.exit(0);
}
const seedText = arg('seed') ?? '20261216';
if (!/^\d+$/.test(seedText)) { console.error('Aufruffehler: --seed muss eine ganze Zahl sein.'); process.exit(2); }
const seed = Number(seedText);
const ausgabe = resolve(arg('ausgabe') ?? `/tmp/qa2g-varianten-${seed}`);
mkdirSync(ausgabe, { recursive: true });
const nurFall = arg('fall')?.trim();
const start = Date.now();
const { ergebnisse, checksummen, beispiele } = laufeVarianten(seed);
const gefiltert = nurFall ? ergebnisse.filter((e) => e.id === nurFall) : ergebnisse;
if (nurFall && !gefiltert.length) { console.error('Unbekannte Fall-ID: ' + nurFall); process.exit(2); }
const zeichen = (s: string) => s === 'bestanden' ? 'OK      ' : 'FEHLER  ';
for (const e of gefiltert) {
  console.log(`${zeichen(e.status)}[${e.id}] ${e.titel}`);
  if (e.status !== 'bestanden') console.log(`        soll=${e.soll}\n        ist=${JSON.stringify(e.ist)}`);
}
const bestanden = gefiltert.filter((e) => e.status === 'bestanden').length;
const fehler = gefiltert.length - bestanden;
const zusammenfassung = {
  seed, ausgabe, pruefsummen: { ...checksummen, '20261216': pruefsummeEingaben(20261216), '20261217': pruefsummeEingaben(20261217) },
  beispiele: {
    '20261216': (() => { const v = variante(20261216); return { ersteDatei: eingabenOhneSeed(20261216).dateien[v.reihenfolge[0]], kursAnzahl: v.kursAnzahl, reihenfolge: v.reihenfolge, fehlendesFeld: v.fehlendesFeld, kennungen: { lusd: v.lusd, untisId: v.untisId } }; })(),
    '20261217': (() => { const v = variante(20261217); return { ersteDatei: eingabenOhneSeed(20261217).dateien[v.reihenfolge[0]], kursAnzahl: v.kursAnzahl, reihenfolge: v.reihenfolge, fehlendesFeld: v.fehlendesFeld, kennungen: { lusd: v.lusd, untisId: v.untisId } }; })()
  },
  gesamt: { faelle: gefiltert.length, bestanden, fehler },
  dauerMs: Date.now() - start,
  ergebnisse: gefiltert
};
writeFileSync(resolve(ausgabe, 'uebersicht-lauf.json'), JSON.stringify(zusammenfassung, null, 2));
writeFileSync(resolve(ausgabe, 'varianten.jsonl'), gefiltert.map((e) => JSON.stringify({ seed, ...e })).join('\n') + '\n');
console.log(`Prüfsumme Eingaben ${seed}: ${pruefsummeEingaben(seed)}`);
console.log(`Varianten ${seed}: bestanden=${bestanden} Fehler=${fehler} (${gefiltert.length} Fälle, ${Date.now() - start} ms)`);
console.log(`Ausgabe: ${ausgabe}`);
if (fehler) process.exit(1);
