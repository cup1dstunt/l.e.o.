// Alle vier Leo-Live-Tests nacheinander ausführen und die Ergebnisse sammeln.
// Aufruf: node docs/qa/live-iserv/tests/run-all.mjs
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const hier = path.dirname(fileURLToPath(import.meta.url));
const tests = ['01-speicher.mjs', '02-profil.mjs', '03-offline.mjs', '04-update.mjs'];
const laeufe = [];
for (const t of tests) {
  console.log('\n=== ' + t);
  const r = spawnSync(process.execPath, [path.join(hier, t)], { stdio: 'inherit', cwd: path.resolve(hier, '..', '..', '..', '..') });
  laeufe.push({ test: t, exit: r.status });
}
const ergOrdner = path.join(hier, '..', 'ergebnisse');
const dateien = existsSync(ergOrdner) ? readdirSync(ergOrdner).filter((f) => f.endsWith('.json')).sort() : [];
console.log('\nErgebnisdateien:', dateien.join(', '));
console.log('Läufe:', laeufe.map((l) => `${l.test}=${l.exit}`).join(' '));
process.exit(laeufe.some((l) => l.exit !== 0) ? 1 : 0);
