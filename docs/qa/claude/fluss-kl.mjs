// Ablauf 5: Klassenleitung gefüllt. Zählt Klicks ab /klassenleitung, protokolliert Fokus nach Dialogende und Escape.
import { chromium, server, startMitDaten, klassenleitungDaten } from './lib.mjs';
const [w, h, touch, tag] = [+process.argv[2] || 1920, +process.argv[3] || 1080, process.argv[4] === 'touch', process.argv[5] || 'x'];
const { s, basis } = await server(); const b = await chromium.launch();
const { p } = await startMitDaten(b, basis, { width: w, height: h }, klassenleitungDaten(28, true), { touch, dsf: touch ? 2 : 1 });
let klicks = 0; const log = (m) => console.log(`[${klicks} Klicks] ${m}`);
const fokus = () => p.evaluate(() => { const e = document.activeElement; return e ? (e.tagName + ' ' + (e.getAttribute('aria-label') || e.innerText || '').trim().slice(0, 40)) : 'none'; });
const klick = async (loc, was) => { await loc.scrollIntoViewIfNeeded(); await loc.click(); klicks++; log('Klick ' + was); await p.waitForTimeout(350); };
const shot = (n) => p.screenshot({ path: `/tmp/sw/${tag}-${n}.png` });
await p.goto(basis + '/klassenleitung'); await p.waitForTimeout(1000); await shot('1-start');
const sicht = await p.evaluate(() => ({ h: innerHeight, textY: Object.fromEntries(['Stundenplan der Klasse','Fehlzeiten der Klasse','Klassenzugehörigkeit','Schüler:innen','Klassensprecherwahl','Nachteilsausgleich'].map(t => { const e=[...document.querySelectorAll('h2,h3,button,summary,.ueber')].find(x=>x.innerText.toLowerCase().includes(t.toLowerCase())); return [t, e? Math.round(e.getBoundingClientRect().top + scrollY):null]; })) }));
log('Y-Positionen (Seite, Viewport ' + sicht.h + '): ' + JSON.stringify(sicht.textY));
// 1 Klassenplan öffnen
await klick(p.getByText('Stundenplan der Klasse').first(), 'Stundenplan der Klasse (Aufklapper)'); await shot('2-klassenplan');
console.log('Text:', (await p.locator('main').innerText()).split('\n').slice(3, 40).join(' | ').slice(0, 900));
// 2 Fehlzeiten der Klasse
await klick(p.getByText('Fehlzeiten der Klasse').first(), 'Fehlzeiten der Klasse (Aufklapper)'); await shot('3-fehlzeiten-klasse');
// 3 Serien
await klick(p.getByText('Fehlzeiten · Serien, Ferien und Prüfungen'), 'Serien, Ferien und Prüfungen'); await shot('4-serien');
console.log('Serien-Text:', (await p.locator('details.termine').first().innerText()).replace(/\n+/g, ' | ').slice(0, 700));
// 4 Schüler öffnen
await klick(p.locator('.zeile-klick').first(), 'erste Schülerzeile'); await shot('5-schueler'); log('Fokus: ' + await fokus());
console.log('Schüler-Text:', (await p.locator('.unter').first().innerText()).replace(/\n+/g, ' | ').slice(0, 900));
// 5 Gesprächsbericht
const bericht = p.getByRole('button', { name: 'Gesprächsbericht', exact: true });
await klick(bericht, 'Gesprächsbericht'); await shot('6-bericht');
const dlg = p.getByRole('dialog', { name: 'Gesprächsbericht' });
console.log('Dialog-Felder:', await dlg.locator('label, button').allInnerTexts());
await p.keyboard.press('Escape'); await p.waitForTimeout(400); log('Escape: Dialog offen=' + await dlg.isVisible() + ', Fokus=' + await fokus());
// 6 Klassenzugehörigkeit
await klick(p.getByRole('button', { name: 'Klassenzugehörigkeit' }), 'Klassenzugehörigkeit'); await shot('7-zugehoerigkeit');
await p.keyboard.press('Escape'); await p.waitForTimeout(400); log('Escape: Fokus=' + await fokus());
console.log('Konsole:', p.konsole);
await b.close(); s.close();
