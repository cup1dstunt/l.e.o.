// Ablauf 3: jede Format-Kachel in Planung > Interaktiv anklicken und Ziel (Dialogtitel/Überschrift/URL) mit der Beschriftung abgleichen.
import { chromium, server, start } from './lib.mjs';
const { s, basis } = await server(); const b = await chromium.launch();
const { p } = await start(b, basis, { width: 1920, height: 1080 }, { ctx: { locale: 'de-DE', timezoneId: 'Europe/Berlin' } });
await p.goto(basis + '/planung?reiter=interaktiv'); await p.waitForTimeout(1000);
const gruppen = await p.evaluate(() => [...document.querySelectorAll('section,div')].filter((e) => e.querySelector(':scope > h2, :scope > h3') && e.querySelectorAll('button').length >= 3 && e.querySelectorAll('button').length <= 12).map((e) => ({ titel: e.querySelector(':scope > h2, :scope > h3').innerText.trim(), tasten: [...e.querySelectorAll('button')].map((x) => x.innerText.trim().replace(/\n.*/s, '')) })).slice(0, 12));
console.log(JSON.stringify(gruppen));
const namen = [...new Set(gruppen.flatMap((g) => g.tasten))].filter(Boolean);
console.log(namen.length, 'Kachel-Namen');
const ergebnis = [];
for (const [i, n] of namen.entries()) {
  await p.goto(basis + '/planung?reiter=interaktiv'); await p.waitForTimeout(500);
  const kachel = p.locator('main button', { hasText: new RegExp('^\\s*' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*$') }).first();
  if (!(await kachel.count())) { ergebnis.push([n, 'nicht gefunden']); continue; }
  const vor = p.url();
  await kachel.click().catch((e) => ergebnis.push([n, 'Klick-Fehler']));
  await p.waitForTimeout(600);
  const dlg = p.locator('dialog[open], [role=dialog]').first();
  const titel = (await dlg.count()) ? ((await dlg.locator('h1,h2,h3').first().innerText().catch(() => '')) || (await dlg.getAttribute('aria-label')) || 'Dialog ohne Titel') : null;
  const h1 = await p.locator('main h2, main h3').first().innerText().catch(() => '');
  ergebnis.push([n, p.url() !== vor ? 'URL ' + p.url().replace(basis, '') : '', titel ? 'Dialog: ' + titel.replace(/\n/g, ' ') : '', 'Editor-Kopf: ' + h1.replace(/\n/g, ' ').slice(0, 40)]);
  if (i % 9 === 0) await p.screenshot({ path: `/tmp/sw/kachel-${i}.png` });
}
for (const e of ergebnis) console.log(e.filter(Boolean).join(' | '));
console.log(p.konsole);
await b.close(); s.close();
