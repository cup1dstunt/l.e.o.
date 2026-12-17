// U5: nur Tastatur auf Heute, vergrößerte Schrift (200 %) auf dem Handy, langer Name.
import { server, chromium, GERAETE, neuerKontext, ausDatei, shot } from './lib.mjs';
import { writeFileSync } from 'node:fs';
const erg = []; const log = (k, v) => { erg.push({ k, v }); console.log(k, '|', typeof v === 'string' ? v : JSON.stringify(v)); };
const { s, basis } = await server();
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const { p } = await neuerKontext(b, basis, GERAETE.fhd, { uhr: '2026-12-17T10:15:00' });
await ausDatei(p, basis);
await p.goto(basis + '/'); await p.waitForTimeout(700);
const folge = [];
for (let i = 0; i < 14; i++) {
  await p.keyboard.press('Tab');
  folge.push(await p.evaluate(() => { const e = document.activeElement; const cs = getComputedStyle(e); const r = e.getBoundingClientRect(); return { el: (e.innerText || e.getAttribute('aria-label') || e.tagName).replace(/\s+/g, ' ').slice(0, 28), ring: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 || cs.boxShadow !== 'none', imBild: r.bottom > 0 && r.top < innerHeight }; }));
}
log('tab-folge', folge);
await shot(p, 'u5-tastatur-fokus-heute');
// Strg+K
await p.keyboard.press('Control+k'); await p.waitForTimeout(300);
log('strgk-fokus', await p.evaluate(() => document.activeElement?.tagName + ':' + (document.activeElement?.placeholder || '')));
await p.keyboard.type('Wirtsch'); await p.waitForTimeout(400);
log('strgk-treffer', (await p.locator('[role=dialog], .suche').first().innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 200));
await p.keyboard.press('Enter'); await p.waitForTimeout(500);
log('strgk-ziel', p.url().replace(basis, ''));
await p.goBack(); await p.waitForTimeout(300);
log('zurueck', p.url().replace(basis, ''));
await p.context().close();
// 200 % Schrift auf dem Handy
const h = await neuerKontext(b, basis, GERAETE.handy, { uhr: '2026-12-17T10:15:00' });
await ausDatei(h.p, basis);
await h.p.addStyleTag({ content: 'html{font-size:200% !important}' });
for (const r of ['/', '/stunde/f-fos12', '/kurs/f-fos12']) {
  await h.p.goto(basis + r); await h.p.addStyleTag({ content: 'html{font-size:200% !important}' }); await h.p.waitForTimeout(600);
  log('schrift200' + r, await h.p.evaluate(() => ({ scrollW: document.documentElement.scrollWidth, innerW: innerWidth, hauptknopfSichtbar: !!document.querySelector('button.haupt, .knopf.haupt') })));
  await shot(h.p, 'u5-handy-schrift200-' + r.replace(/[^a-z0-9]+/gi, '-'));
}
await b.close(); s.close();
writeFileSync('ergebnisse/u5-tastatur.json', JSON.stringify(erg, null, 1));
