// Nach npm run build in app/. Zwei Kurse haben am gleichen Tag dieselbe Leistungs-ID.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, server, neuerKontext, ausDatei, GERAETE, SICHERUNG } from './qa4-tests/lib.mjs';

const dir = mkdtempSync(join(tmpdir(), 'leo-plan-'));
const datei = join(dir, 'probe.json');
const d = JSON.parse(readFileSync(SICHERUNG, 'utf8'));
for (const [i, kurs] of d.kurse.slice(0, 2).entries()) {
  kurs.leistungen.push({ id: 'probe-k1', name: 'Parallelprobe ' + i, datum: '2026-12-17', art: 'Klausur', gruppe: 'klausuren', gewicht: 1 });
}
writeFileSync(datei, JSON.stringify(d));
const b = await chromium.launch({ executablePath: process.env.LEO_CHROMIUM });
const { s, basis } = await server();
try {
  const { p } = await neuerKontext(b, basis, GERAETE.fhd, { uhr: '2026-12-17T07:00:00' });
  await ausDatei(p, basis, datei);
  await p.locator('nav a[href="/stundenplan"]').first().click();
  const termine = p.locator('main a.termin').filter({ hasText: 'Parallelprobe' });
  for (const ansicht of ['Woche', 'Tag']) {
    await p.locator('nav[aria-label="Stundenplanansicht"]').getByText(ansicht, { exact: true }).click();
    await termine.nth(1).waitFor();
    assert.deepEqual((await termine.evaluateAll(links => links.map(a => a.pathname))).sort(),
      d.kurse.slice(0, 2).map(k => '/kurs/' + k.id).sort());
    console.log(ansicht, 'beide Kurslinks OK');
  }
  await p.goto(basis + '/mehr#daten');
  await p.getByText('Fehlerprotokoll unter Hilfe öffnen').click();
  await p.getByText(/Fehlerprotokoll: Auf diesem Gerät/).waitFor();
  await p.evaluate(() => localStorage.setItem('leo-fehler', JSON.stringify([{ zeit: new Date().toISOString(), pfad: '/stundenplan', meldung: 'Probe', version: 'Test' }])));
  await p.reload();
  await p.getByText(/Fehlerprotokoll: 1 Programmfehler/).waitFor();
  assert.deepEqual(p.konsole.filter(x => x.startsWith('PAGEERROR')), []);
  console.log('Hilfe mit und ohne Eintrag OK');
} finally {
  await b.close();
  s.close();
  unlinkSync(datei);
  rmdirSync(dir);
}
