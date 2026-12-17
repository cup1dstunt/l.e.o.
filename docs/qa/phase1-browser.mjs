// Nach npm run build in app/. Nur Fantasiedaten.
import assert from 'node:assert/strict';
import { chromium, server, neuerKontext, ausDatei, GERAETE } from './qa4-tests/lib.mjs';

const { s, basis } = await server();
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.LEO_CHROMIUM });
  const { p } = await neuerKontext(browser, basis, GERAETE.fhd);
  p.setDefaultTimeout(30000);
  await ausDatei(p, basis).catch(async e => { console.error(p.konsole, (await p.locator("body").innerText()).slice(0,250)); throw e; });
  await p.locator('.sprung').focus();
  await p.keyboard.press('Enter');
  await p.waitForSelector('main:focus');
  await p.locator('a[href="/klassen"]').first().click();
  await p.locator('main a[href="/kurs/f-fos11w"]').first().click();
  const neu = p.getByRole('button', { name: '+ Leistung' }).first();
  await neu.focus();
  await p.keyboard.press('Enter');
  await p.waitForSelector('[role=dialog] :focus');
  for (const taste of ['Shift+Tab', ...Array(19).fill('Tab')]) {
    await p.keyboard.press(taste);
    assert(await p.evaluate(() => !!document.activeElement?.closest('[role=dialog]')), taste);
  }
  await p.keyboard.press('Escape');
  await p.locator('[role=dialog]').waitFor({ state: 'hidden' });
  assert(await neu.evaluate(el => el === document.activeElement));
  assert(await p.locator('th.name a').first().evaluate(el => el.getBoundingClientRect().height >= 32));
  await p.locator('.gesb').first().click();
  await p.waitForSelector('[role=dialog] h2');
  await p.keyboard.press('Alt+s');
  await p.getByText('Sichtschutz aktiv. Leistungsdaten sind verdeckt.').waitFor();
  assert.equal(await p.locator('[role=dialog] h2').count(), 0);
  await p.keyboard.press('Alt+s');
  await p.waitForSelector('[role=dialog] h2');
  assert.deepEqual(p.konsole.filter(x => x.startsWith('PAGEERROR')), []);
  console.log('Q4-06/11/13 und offener Notendialog bestanden');
} finally {
  await browser?.close();
  s.close();
}
