// Ablauf 1: Heute -> Stundenplan (Woche/Tag) -> Kalender -> Stunde finden -> zurück. Protokolliert URL, Überschrift, Zustand.
import { chromium, server, start } from './lib.mjs';
const [w, h, touch, tag] = [+process.argv[2] || 1920, +process.argv[3] || 1080, process.argv[4] === 'touch', process.argv[5] || 'x'];
const { s, basis } = await server(); const b = await chromium.launch();
const { p } = await start(b, basis, { width: w, height: h }, { touch, dsf: touch ? 2 : 1, ctx: { locale: 'de-DE', timezoneId: 'Europe/Berlin' } });
let k = 0; const st = async (m) => console.log(`[${k}] ${m} -> ${p.url().replace(basis, '')} | h1=${(await p.locator('h1').first().innerText().catch(() => '?')).trim()} | Tabs=${await p.locator('[role=tab][aria-selected=true],.aktiv,[aria-pressed=true],[aria-current]').evaluateAll((e) => e.map((x) => x.innerText.trim().replace(/\n/g, ' ')).filter(Boolean).slice(0, 5).join(' / '))}`);
const klick = async (loc, m) => { await loc.first().click(); k++; await p.waitForTimeout(500); await st(m); };
const shot = (n) => p.screenshot({ path: `/tmp/sw/${tag}-${n}.png` });
await p.goto(basis + '/'); await p.waitForTimeout(900); await st('Start Heute'); await shot('h1');
await klick(p.getByRole('link', { name: 'Stundenplan' }), 'Nav Stundenplan'); await shot('h2');
await klick(p.getByRole('button', { name: /^Tag/ }), 'Reiter Tag'); await shot('h2b');
await klick(p.getByRole('button', { name: 'Mo 14.' }), 'Tagesauswahl Mo 14.');
await klick(p.getByRole('button', { name: 'Nächste Woche' }), 'Tag/Woche weiter'); await shot('h3');
await klick(p.getByRole('link', { name: /^Kalender/ }).last(), 'Reiter Kalender'); await shot('h4');
const url1 = p.url();
await shot('h4b'); console.log('Kalender zeigt Tag 21.12.:', (await p.locator('main').innerText()).split('\n').filter((l)=>/21\.12|Weihnachts|Unterricht|Stunde/.test(l)).slice(0,8));
await klick(p.getByRole('link', { name: /^Woche/ }), 'Reiter Woche (von Kalender)'); await st('Woche nach Kalender');
// Stunde finden und wieder zurück
await klick(p.locator('a[href^="/stunde/"]').first(), 'Stunde öffnen'); await shot('h5');
console.log('Stunde-Seite:', (await p.locator('main').innerText()).split('\n').slice(0, 14).join(' | '));
const zurueck = p.getByRole('link', { name: /Zurück|‹/ });
console.log('Zurück-Links auf Stundenseite:', await zurueck.evaluateAll((e) => e.map((x) => x.innerText.trim() + ' -> ' + x.getAttribute('href'))));
await p.goBack(); await p.waitForTimeout(600); await st('Browser zurück aus Stunde');
console.log('Zurück zeigt Woche KW 51?', (await p.locator('h1').first().innerText()), await p.locator('main').innerText().then((t) => t.match(/KW \d+ · [\d.]+ bis [\d.]+/)?.[0]));
console.log(p.konsole);
await b.close(); s.close();
