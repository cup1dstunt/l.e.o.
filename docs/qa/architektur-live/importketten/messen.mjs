#!/usr/bin/env node
// Lokale Messung der drei Importketten in einem separaten Leo-Live-Diagnose-Build.
// Baut mit Sourcemaps in einem eigenen temporären Verzeichnis, misst Chunks roh und gzip und räumt alles wieder ab.
// Keine Sourcemaps, Builds oder Profile werden eingecheckt.
//
//   cd app && npm ci
//   node ../docs/qa/architektur-live/importketten/messen.mjs
//
// Optional: --json <datei> schreibt die Rohwerte zusätzlich als JSON.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HIER = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HIER, '../../../..');
const APP = path.join(REPO, 'app');
const args = process.argv.slice(2);
const jsonZiel = args.includes('--json') ? args[args.indexOf('--json') + 1] : null;

if (!fs.existsSync(path.join(APP, 'node_modules', 'vite'))) {
  console.error('Bitte zuerst in app/ `npm ci` ausführen.');
  process.exit(2);
}

// Niemals feste Pfade löschen, auch nicht bei fehlenden Abhängigkeiten oder Abbruch.
const tmp = fs.mkdtempSync(path.join(APP, '.diag-live-'));
process.once('exit', () => fs.rmSync(tmp, { recursive: true, force: true }));
const BUILD = path.join(tmp, 'build');
const CONFIG = path.join(tmp, 'vite.config.ts');
const MODULJSON = path.join(tmp, 'module.json');

// Rollup meldet je Chunk die tatsächlich gerenderten Modulbytes. Die Konfiguration wird nur für
// diesen Lauf als temporäre Datei im eigenen Verzeichnis angelegt und danach gelöscht.
fs.writeFileSync(CONFIG, `import base from '../vite.config.ts';
import { writeFileSync } from 'node:fs';
const out = process.env.LEO_DIAG_OUT;
const modulPlugin = {
  name: 'leo-diag-module',
  generateBundle(_opts, bundle) {
    const daten = [];
    for (const [fileName, chunk] of Object.entries(bundle)) {
      if (chunk.type !== 'chunk') continue;
      for (const [id, m] of Object.entries(chunk.modules)) {
        daten.push({ chunk: fileName, id, renderedLength: m.renderedLength ?? 0, originalLength: m.originalLength ?? 0 });
      }
    }
    writeFileSync(out, JSON.stringify(daten));
  }
};
export default { ...base, plugins: [...(base.plugins ?? []), modulPlugin] };
`);
execFileSync(process.execPath, [path.join(APP, 'node_modules/vite/bin/vite.js'), 'build', '--config', CONFIG, '--sourcemap'], {
  cwd: APP,
  stdio: ['ignore', 'ignore', 'inherit'],
  env: { ...process.env, LEO_EDITION: 'live', LEO_AUSGABE: path.relative(APP, BUILD), LEO_DIAG_OUT: MODULJSON }
});

const gzip = (p) => zlib.gzipSync(fs.readFileSync(p), { level: 9 }).length;
const roh = (p) => fs.statSync(p).size;
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
const short = (id) => {
  const s = id.replace(/\\/g, '/');
  return s.includes('/src/') ? s.slice(s.indexOf('/src/') + 5) : s.replace(/^.*\/node_modules\//, '');
};

// ---------- Routentabelle, Start und Seitenabhängigkeiten ----------
const entryDir = path.join(BUILD, '_app/immutable/entry');
const entryDatei = fs.readdirSync(entryDir).find((f) => f.startsWith('app.'));
const entryText = fs.readFileSync(path.join(entryDir, entryDatei), 'utf8');
const entryStatically = [entryDatei, ...[...entryText.matchAll(/from"([^"]+)"/g)].map((m) => m[1].replace('../', ''))];
const dictVar = entryText.match(/([A-Za-z_$][\w$]*) as dictionary/)[1];
const dictStart = entryText.indexOf(`,${dictVar}=`);
let pos = entryText.indexOf('{', dictStart);
let tiefe = 0;
for (; pos < entryText.length; pos++) {
  if (entryText[pos] === '{') tiefe++;
  else if (entryText[pos] === '}' && --tiefe === 0) break;
}
const routen = JSON.parse(entryText.slice(entryText.indexOf('{', dictStart), pos + 1));
const nodesVar = entryText.match(/([A-Za-z_$][\w$]*) as nodes/)[1];
const nodesAb = entryText.indexOf(`${nodesVar}=[`);
const mfAb = entryText.indexOf('m.f||(m.f=[');
const mf = JSON.parse(entryText.slice(mfAb + 'm.f||(m.f='.length, entryText.indexOf(']', mfAb) + 1));
const knoten = [...entryText.slice(nodesAb).matchAll(/import\("\.\.\/nodes\/(\d+)\.[^"]+"\),__vite__mapDeps\(\[([0-9,]*)\]/g)]
  .map((m, i) => ({ i, datei: m[1], deps: m[2].split(',').filter(Boolean).map((n) => mf[Number(n)]?.replace('../', '')).filter(Boolean) }));

const jsDateien = (liste) => liste.filter((f) => f.endsWith('.js'));
const startDateien = new Set([
  ...entryStatically.map((f) => (f.startsWith('_app/') ? f : `_app/immutable/${f}`)),
  ...jsDateien(knoten[0]?.deps ?? []).map((f) => `_app/immutable/${f}`),
  ...jsDateien(knoten[routen['/'][routen['/'].length - 1]]?.deps ?? []).map((f) => `_app/immutable/${f}`)
]);

const swText = fs.readFileSync(path.join(BUILD, 'service-worker.js'), 'utf8');
const swSet = new Set([...swText.matchAll(/"([^"]*\/_app\/immutable\/[^"]+)"/g)]
  .map((m) => `_app/immutable/${m[1].split('/_app/immutable/')[1]}`));

const routeFuerChunk = new Map();
for (const [route, ids] of Object.entries(routen)) {
  const k = knoten[ids[ids.length - 1]];
  for (const dep of jsDateien(k?.deps ?? [])) {
    const datei = `_app/immutable/${dep}`;
    if (!routeFuerChunk.has(datei)) routeFuerChunk.set(datei, []);
    routeFuerChunk.get(datei).push(route);
  }
}

// ---------- Module und Chunks ----------
const module = JSON.parse(fs.readFileSync(MODULJSON, 'utf8'))
  .map((m) => ({ ...m, kurz: short(m.id), chunk: `_app/immutable/${m.chunk.replace(/^_app\/immutable\//, '')}` }));
const ketten = [
  { id: 'webuntis', name: 'WebUntis', passt: (s) => /^lib\/(untis|untisauto)(\.svelte)?\.ts$/.test(s) || /^lib\/untisimport(\.ts|\/.*\.ts)$/.test(s) || s === 'lib/klassenleitung.ts' },
  { id: 'beispiel', name: 'Beispieldaten', passt: (s) => s === 'lib/beispiel.ts' },
  { id: 'journal', name: 'Journal', passt: (s) => s === 'lib/journal.ts' || s === 'lib/sicherheit.ts' }
];

const ergebnis = { build: 'Leo Live', node: process.version, routen: Object.keys(routen).length, ketten: {} };
const chunkKetten = new Map();
for (const k of ketten) {
  const moduleDerKette = module.filter((m) => k.passt(m.kurz)).sort((a, b) => b.renderedLength - a.renderedLength);
  const chunks = [...new Set(moduleDerKette.map((m) => m.chunk))].sort();
  const dateien = chunks.map((c) => {
    const p = path.join(BUILD, c);
    const eintrag = {
      datei: c,
      roh: roh(p),
      gzip: gzip(p),
      start: startDateien.has(c),
      routen: routeFuerChunk.get(c) ?? [],
      offline: swSet.has(c)
    };
    if (!chunkKetten.has(c)) chunkKetten.set(c, []);
    chunkKetten.get(c).push(k.name);
    return eintrag;
  });
  ergebnis.ketten[k.id] = {
    name: k.name,
    module: moduleDerKette.map((m) => ({ modul: m.kurz, chunk: m.chunk, bytes: m.renderedLength })),
    dateien,
    moduleBytes: moduleDerKette.reduce((a, m) => a + m.renderedLength, 0)
  };
}
const gemeinsam = [...chunkKetten.entries()].map(([datei, namen]) => ({ datei, namen }));

console.log(`Node ${process.version} · Leo Live · ${ergebnis.routen} Routen`);
console.log('\n## Kette WebUntis');
for (const m of ergebnis.ketten.webuntis.module) console.log(`- Modul ${m.modul}: ${m.bytes} B in ${m.chunk}`);
for (const d of ergebnis.ketten.webuntis.dateien) console.log(`- Datei ${d.datei}: ${d.roh} B roh, ${d.gzip} B gzip · Startseite ${d.start ? 'ja' : 'nein'} · später ${d.routen.join(' ') || '-'} · Offline ${d.offline ? 'ja' : 'nein'}`);
console.log('\n## Kette Beispieldaten');
for (const m of ergebnis.ketten.beispiel.module) console.log(`- Modul ${m.modul}: ${m.bytes} B in ${m.chunk}`);
for (const d of ergebnis.ketten.beispiel.dateien) console.log(`- Datei ${d.datei}: ${d.roh} B roh, ${d.gzip} B gzip · Startseite ${d.start ? 'ja' : 'nein'} · später ${d.routen.join(' ') || '-'} · Offline ${d.offline ? 'ja' : 'nein'}`);
console.log('\n## Kette Journal');
for (const m of ergebnis.ketten.journal.module) console.log(`- Modul ${m.modul}: ${m.bytes} B in ${m.chunk}`);
for (const d of ergebnis.ketten.journal.dateien) console.log(`- Datei ${d.datei}: ${d.roh} B roh, ${d.gzip} B gzip · Startseite ${d.start ? 'ja' : 'nein'} · später ${d.routen.join(' ') || '-'} · Offline ${d.offline ? 'ja' : 'nein'}`);

console.log('\n## Gemeinsame Chunks nur einmal');
const einmal = [...new Set(gemeinsam.map((g) => g.datei))];
let sumRoh = 0, sumGzip = 0;
for (const datei of einmal) {
  const p = path.join(BUILD, datei);
  const r = roh(p), g = gzip(p);
  sumRoh += r; sumGzip += g;
  console.log(`- ${datei}: ${r} B roh, ${g} B gzip (${gemeinsam.find((x) => x.datei === datei).namen.join(', ')})`);
}
console.log(`Summe eindeutig: ${sumRoh} B roh, ${sumGzip} B gzip (${kb(sumRoh)} / ${kb(sumGzip)})`);
console.log('\nHinweis: Die Summe der Chunks ist eine Obergrenze. Die Einsparung eines späteren Schnitts ist erst im Vergleichsbuild messbar; Modulbytes sind Rollup-renderedLength und keine Zusage an die Chunkgröße.');
console.log('gzip: Node zlib.gzipSync(level 9); andere gzip-Implementierungen können wenige Byte abweichen.');
if (jsonZiel) fs.writeFileSync(jsonZiel, JSON.stringify(ergebnis, null, 1));
