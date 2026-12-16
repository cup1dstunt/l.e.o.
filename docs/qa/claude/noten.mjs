// Ablauf 4: Leistung erfassen (+ Leistung), Zelle ändern, Abbruch, Rückmeldung, Orientierung nach Speichern; Nachschreiben-Seite.
import { chromium, server, start } from './lib.mjs';
const [w, h, touch, tag] = [+process.argv[2] || 1920, +process.argv[3] || 1080, process.argv[4] === 'touch', process.argv[5] || 'n'];
const { s, basis } = await server(); const b = await chromium.launch();
const { p } = await start(b, basis, { width: w, height: h }, { touch, dsf: touch ? 2 : 1, ctx: { locale: 'de-DE', timezoneId: 'Europe/Berlin' } });
let k = 0; const klick = async (l, m) => { await l.first().click(); k++; await p.waitForTimeout(500); console.log(`[${k}] ${m}`); };
const fokus = () => p.evaluate(() => { const e = document.activeElement; return e ? e.tagName + ' ' + (e.getAttribute('aria-label') || e.innerText || '').trim().slice(0, 40) : 'none'; });
const shot = (n) => p.screenshot({ path: `/tmp/sw/${tag}-${n}.png` });
await p.goto(basis + '/kurs/f-fos11e'); await p.waitForTimeout(1000); await shot('1-notenbuch');
await klick(p.getByRole('button', { name: '+ Leistung' }), '+ Leistung'); await shot('2-leistung-dialog');
const d = p.locator('dialog[open],[role=dialog]').first();
console.log('Dialog-Titel:', (await d.locator('h1,h2,h3').first().innerText().catch(() => '?')), '| Felder:', await d.locator('label,button,select,input').evaluateAll((e) => e.map((x) => (x.getAttribute('aria-label') || x.innerText || x.placeholder || x.type).trim().slice(0, 22)).slice(0, 25)));
await p.keyboard.press('Escape'); await p.waitForTimeout(400);
console.log('Escape: offen =', await d.isVisible().catch(() => false), '| Fokus:', await fokus());
// Zelle ändern
const zelle = p.locator('table button', { hasText: /^9,00$/ }).first();
await klick(zelle, 'Zelle 9,00 (Piotr, erste Spalte)'); await shot('3-zelle');
console.log('Nach Zellklick sichtbar:', (await p.locator('dialog[open],[role=dialog],.popover,.zelle-editor').first().innerText().catch(() => 'kein Dialog')).replace(/\n+/g, ' | ').slice(0, 400));
await p.keyboard.press('Escape'); await p.waitForTimeout(300); console.log('Escape -> Fokus:', await fokus());
// Mündliche Leistung (Stunde)
await p.goto(basis + '/stunde/f-fos11e?datum=2026-12-16&beginn=08%3A00'); await p.waitForTimeout(900);
await p.locator('main button', { hasText: /Kerem/ }).first().click(); k++; await p.waitForTimeout(600); await shot('4-schuelerkarte');
console.log('Schülerkarte:', (await p.locator('dialog[open],[role=dialog]').first().innerText().catch(() => 'kein Dialog')).replace(/\n+/g, ' | ').slice(0, 700));
await p.keyboard.press('Escape'); await p.waitForTimeout(400); console.log('Escape -> Fokus:', await fokus());
// Nachschreiben
await p.goto(basis + '/nachschreiben'); await p.waitForTimeout(900); await shot('5-nachschreiben');
console.log('Nachschreiben-Text:', (await p.locator('main').innerText()).replace(/\n+/g, ' | ').slice(0, 900));
console.log(p.konsole);
await b.close(); s.close();
