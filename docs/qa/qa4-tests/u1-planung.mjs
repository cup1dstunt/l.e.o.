// U1: Wochenansicht an anderem Tag als heute -> Planung -> Stunde -> Kurs -> zurück. Erhalt von Woche, Klasse (Filter), Scrollposition.
import { chromium, server, neuerKontext, ausDatei, shot, GERAETE, ERG } from './lib.mjs';
import { writeFileSync } from 'node:fs';
const geraet = process.argv[2] ?? 'fhd';
const { s, basis } = await server();
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const { p } = await neuerKontext(b, basis, GERAETE[geraet], { uhr: '2026-12-17T10:15:00' });
await ausDatei(p, basis);
const u = () => p.url().replace(basis, '');
const woche = async () => (await p.locator('main').innerText()).match(/Woche ab [\d.]+|KW ab [\d.]+/)?.[0];
const log = [];
const merk = async (schritt) => { const r = { schritt, url: u(), woche: await woche(), klassenFilter: await p.locator('[aria-pressed=true]').allInnerTexts().then(a => a.join('/').slice(0, 60)) }; log.push(r); console.log(JSON.stringify(r)); };
await p.locator('aside a, nav a').filter({ hasText: 'Planung' }).first().click(); await p.waitForTimeout(600);
for (let i = 0; i < 3; i++) { await p.getByRole('button', { name: 'Woche danach' }).first().click(); await p.waitForTimeout(300); }
await p.getByRole('button', { name: /2FOS 25-1 · Englisch$/ }).first().click(); await p.waitForTimeout(400);
await merk('Woche 04.01. + Filter 2FOS');
await p.locator('main button').filter({ hasText: 'noch nichts geplant' }).nth(1).click(); await p.waitForTimeout(600);
await merk('Stundenblatt offen (Seitenfenster)');
await shot(p, `u1-planung-${geraet}-stundenblatt`);
// Escape + Fokus
await p.keyboard.press('Escape'); await p.waitForTimeout(400);
const nachEsc = { blattNoch: await p.getByText(/^Stundenblatt ·/).count(), fokus: await p.evaluate(() => document.activeElement?.tagName + ' ' + (document.activeElement?.innerText || '').slice(0, 30).replace(/\n/g, ' ')) };
console.log('Escape:', JSON.stringify(nachEsc)); log.push({ schritt: 'Escape', ...nachEsc });
if (nachEsc.blattNoch) await p.getByRole('button', { name: '×' }).first().click();
await p.locator('main button').filter({ hasText: 'noch nichts geplant' }).nth(1).click(); await p.waitForTimeout(500);
await p.getByRole('link', { name: /Planung von 2FOS 25-1 Englisch/ }).click(); await p.waitForTimeout(900);
await merk('Klassenplanung (Zeitstrahl)');
await shot(p, `u1-planung-${geraet}-klasse`);
await p.goBack(); await p.waitForTimeout(800);
await merk('Browser-Zurück aus Klassenplanung');
await p.goBack(); await p.waitForTimeout(800);
await merk('Browser-Zurück 2');
writeFileSync(ERG + `/u1-planung-${geraet}.json`, JSON.stringify(log, null, 1));
await b.close(); s.close();
