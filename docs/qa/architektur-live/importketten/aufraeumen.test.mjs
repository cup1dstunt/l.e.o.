import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, cpSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

for (const vite of [false, true]) {
  test(vite ? 'Fehlbuild entfernt nur den eigenen Ordner' : 'Fehlendes Vite lässt vorhandene Dateien stehen', t => {
    const basis = mkdtempSync(join(tmpdir(), 'leo-diagnose-'));
    t.after(() => rmSync(basis, { recursive: true, force: true }));
    const app = join(basis, 'app');
    const skript = join(basis, 'docs/qa/architektur-live/importketten/messen.mjs');
    cpSync(new URL('./messen.mjs', import.meta.url), skript);
    const dateien = ['.diag-live/test', '.diag-live-fremd/test', '.diag-vite.config.ts', '.diag-module.json'];
    for (const dir of ['.diag-live', '.diag-live-fremd']) mkdirSync(join(app, dir), { recursive: true });
    for (const name of dateien) writeFileSync(join(app, name), 'behalten');
    if (vite) {
      const bin = join(app, 'node_modules/vite/bin');
      mkdirSync(bin, { recursive: true });
      writeFileSync(join(bin, 'vite.js'), "throw new Error('Testabbruch');");
    }
    const vorher = readdirSync(app).sort();
    const r = spawnSync(process.execPath, [skript], { encoding: 'utf8' });
    assert.equal(r.status, vite ? 1 : 2);
    assert.match(r.stderr, vite ? /Testabbruch/ : /npm ci/);
    assert.deepEqual(readdirSync(app).sort(), vorher);
    for (const name of dateien) assert.equal(readFileSync(join(app, name), 'utf8'), 'behalten');
  });
}
