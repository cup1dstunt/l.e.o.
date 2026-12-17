// Nach npm run build in app/. Nur Fantasiedaten in frischen Browserprofilen.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, server, neuerKontext, ausDatei, GERAETE, SICHERUNG } from '../qa4-tests/lib.mjs';

const b = await chromium.launch({ executablePath: process.env.LEO_CHROMIUM });
const { s, basis } = await server();
const ordner = mkdtempSync(join(tmpdir(), 'leo-qa-'));
const datei = join(ordner, 'probe.json');
const daten = JSON.parse(readFileSync(SICHERUNG, 'utf8'));
daten.einstellungen.sichtschutzMehr = true;
writeFileSync(datei, JSON.stringify(daten));
try {
  const { p } = await neuerKontext(b, basis, GERAETE.fhd, { uhr: '2026-12-17T11:50:00' });
  await ausDatei(p, basis, datei);
  await p.getByRole('link', { name: 'Live-Stunde öffnen' }).click();
  await p.getByRole('button', { name: 'Sitzplan', exact: true }).first().click();
  const anzahl = () => p.locator('main').first().innerText().then(t => t.match(/\d+ von \d+ da/)?.[0]);
  const vorher = await anzahl();
  assert(vorher);
  await p.getByText('Kerem Yıldız').first().click();
  await p.getByRole('button', { name: 'fehlt', exact: true }).click();
  await p.getByRole('button', { name: 'Fertig' }).click();
  const undo = p.locator('button.zurueck');
  assert.match(await undo.innerText(), /Kerem/);
  await p.keyboard.press('Alt+s');
  await p.waitForSelector('html[data-sichtschutz="1"][data-sichtschutz-mehr="1"]');
  assert.doesNotMatch(await undo.innerText(), /Kerem|fehlt/);
  assert.doesNotMatch((await p.locator('.leiste[role=status]').allInnerTexts()).join(' '), /Kerem|fehlt/);
  assert.notEqual(await anzahl(), vorher);
  await undo.click();
  assert.equal(await anzahl(), vorher);
  console.log('Sichtschutz und Rückgängig OK');

  const { p: handy } = await neuerKontext(b, basis, GERAETE.handy, { uhr: '2026-12-17T11:50:00' });
  await ausDatei(handy, basis, datei);
  for (const pause of [0, 1000]) {
    await handy.goto(basis + '/nachschreiben');
    const chips = handy.locator('.chips .chip');
    await chips.nth(0).tap();
    await handy.waitForTimeout(pause);
    await chips.nth(1).tap();
    await handy.waitForTimeout(600);
    const knopf = handy.getByRole('button', { name: /Termin festlegen/ });
    const box = await knopf.boundingBox();
    assert(box && box.y >= 0 && box.y + box.height <= handy.viewportSize().height, JSON.stringify(box));
    assert(await knopf.evaluate(el => {
      const r = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.x + r.width / 2, r.bottom - 2));
    }), "Unterer Rand verdeckt");
    console.log('Termin sichtbar', pause, box);
  }
} finally {
  await b.close();
  s.close();
  unlinkSync(datei);
  rmdirSync(ordner);
}
