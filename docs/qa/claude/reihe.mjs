// Ablauf 2 (Teil): Reihe mit Fähigkeit verbinden, Klausurblock öffnen/verschieben, Wirkung auf Zählung.
import { chromium, server, start } from './lib.mjs';
const [w, h, touch, tag] = [+process.argv[2] || 1920, +process.argv[3] || 1080, process.argv[4] === 'touch', process.argv[5] || 'r'];
const { s, basis } = await server(); const b = await chromium.launch();
const { p } = await start(b, basis, { width: w, height: h }, { touch, dsf: touch ? 2 : 1, ctx: { locale: 'de-DE', timezoneId: 'Europe/Berlin' } });
let k = 0; const klick = async (l, m) => { await l.first().click(); k++; await p.waitForTimeout(600); console.log(`[${k}] ${m}`); };
const shot = (n) => p.screenshot({ path: `/tmp/sw/${tag}-${n}.png` });
await p.goto(basis + '/planung/f-fos11e'); await p.waitForTimeout(1000);
await klick(p.getByRole('button', { name: /^\+ Fähigkeit/ }), '+ Fähigkeit ▾ (Unit 1)'); await shot('1-faehigkeit');
const row = p.locator('button', { hasText: /Fähigkeiten? [▴▾]/ }).first();
console.log('Knopfbeschriftung danach:', await row.innerText(), '| aria-expanded:', await row.getAttribute('aria-expanded'));
console.log('Bereich darunter:', (await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /Fähigkeit/.test(x.innerText)); return b?.closest('li,div,section')?.innerText.replace(/\n+/g, ' | ').slice(0, 500); })));
await p.keyboard.press('Escape'); await p.waitForTimeout(300);
console.log('Nach Escape, Knopf:', await p.locator('button', { hasText: /Fähigkeit/ }).first().innerText());
console.log('Block-Knöpfe KA?', await p.locator('button', { hasText: /^KA$/ }).count());
await klick(p.locator('button', { hasText: /^KA$/ }), 'Klausurblock KA'); await shot('2-ka');
console.log('Nach KA-Klick (sichtbare Dialoge/Menüs):', (await p.locator('dialog[open],[role=dialog],[role=menu]').last().innerText().catch(() => 'keiner')).replace(/\n+/g, ' | ').slice(0, 500));
console.log(p.konsole.slice(0,2));
await b.close(); s.close();
