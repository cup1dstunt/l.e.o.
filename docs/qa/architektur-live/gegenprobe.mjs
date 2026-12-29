// E320: Der Prüfer muss fehlende UND zusätzliche Seiten im erzeugten Build erkennen.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [leo, live] = process.argv.slice(2);
const pruefer = fileURLToPath(new URL('./pruefen.mjs', import.meta.url));
function erwarteFehler(build, meldung) {
  const lauf = spawnSync(process.execPath, [pruefer, '--leo', leo, '--live', build, '--streng'], { encoding: 'utf8' });
  assert.ifError(lauf.error);
  assert.equal(lauf.status, 1, lauf.stdout + lauf.stderr);
  assert.match(lauf.stderr, meldung);
}

// Vollversion als Live übergeben, dann in einer Kopie die Tafelroute entfernen.
erwarteFehler(leo, /Zusätzliche Live-Routen: .*\/klausur\//);
const kopie = mkdtempSync(join(tmpdir(), 'leo-routen-'));
try {
  cpSync(live, kopie, { recursive: true });
  const dir = join(kopie, '_app/immutable/entry');
  const datei = join(dir, readdirSync(dir).find(f => f.startsWith('app.')));
  const code = readFileSync(datei, 'utf8');
  const ohneTafel = code.replace(/,"\/tafel":\[\d+\]/, '');
  assert.notEqual(ohneTafel, code, 'Tafelroute zum Entfernen nicht gefunden');
  writeFileSync(datei, ohneTafel);
  erwarteFehler(kopie, /Fehlende Live-Routen: \/tafel/);
  console.log('Zusätzliche und fehlende Routen erkannt.');
} finally {
  rmSync(kopie, { recursive: true, force: true });
}
