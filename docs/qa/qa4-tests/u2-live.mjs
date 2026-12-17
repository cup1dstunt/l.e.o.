// U2: Live-Stunde. Anwesenheit ändern + rückgängig, Sitzplan/A–Z, Material, Tafel-Ansicht und zurück, Stunde beenden.
import { chromium, server, neuerKontext, ausDatei, shot, GERAETE, ERG } from './lib.mjs';
import { writeFileSync } from 'node:fs';
const geraet = process.argv[2] ?? 'fhd';
const { s, basis } = await server();
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const { p } = await neuerKontext(b, basis, GERAETE[geraet], { uhr: '2026-12-17T11:50:00' });
await ausDatei(p, basis);
const log = []; const u = () => p.url().replace(basis, '');
const da = async () => (await p.locator('main').first().innerText()).match(/\d+ von \d+ da/)?.[0];
const note = (k, v) => { log.push({ k, ...v }); console.log(k, JSON.stringify(v)); };
let klicks = 0;
await p.getByRole('link', { name: 'Live-Stunde öffnen' }).click(); klicks++; await p.waitForTimeout(1000);
note('Start', { url: u(), da: await da(), klicksVonHeute: klicks });
// Anwesenheit: Kerem -> fehlt
await p.getByText('Kerem Yıldız').first().click(); await p.waitForTimeout(300);
await p.getByRole('button', { name: 'fehlt', exact: true }).click(); await p.waitForTimeout(300);
await p.getByRole('button', { name: 'Fertig' }).click(); await p.waitForTimeout(400);
note('Kerem fehlt', { da: await da() });
await shot(p, `u2-live-${geraet}-1-nach-fehlt`);
// Rückgängig 1: Strg+Z
await p.keyboard.press('Control+z'); await p.waitForTimeout(500);
note('nach Strg+Z', { da: await da(), toast: await p.locator('[role=status], .hinweis, .toast').allInnerTexts().then(a => a.join('|').slice(0, 100)) });
note('Rückgängig-Knopf sichtbar nach „fehlt“', { n: await p.getByRole('button', { name: /Rückgängig/ }).count() });
await p.getByRole('button', { name: /kommt doch/ }).click(); await p.waitForTimeout(400);
note('„kommt doch“ öffnet', { dialog: (await p.locator('[role=dialog][aria-modal=true]').first().innerText()).replace(/\n+/g,' | ').slice(0,160), da: await da() });
await shot(p, `u2-live-${geraet}-1c-kommt-doch`);
await p.getByRole('button', { name: 'Pünktlich da' }).click(); await p.waitForTimeout(400);
note('„Pünktlich da“ (2 Klicks zurück)', { da: await da(), nichtImRaum: await p.getByText('Nicht im Raum').count() });
// Verspätung zweiter Klick
await p.getByText('Fynn Winter').first().click(); await p.getByRole('button', { name: /verspätet/ }).click(); await p.waitForTimeout(400);
const vers = await p.locator('[role=dialog][aria-label=Verspätung]').innerText().catch(() => 'kein Verspätungsdialog');
note('Verspätung', { text: vers.replace(/\n+/g, ' | ').slice(0, 200) });
await shot(p, `u2-live-${geraet}-2-verspaetung`);
await p.keyboard.press('Escape'); await p.waitForTimeout(300);
note('Escape im Dialog', { dialogs: await p.locator('[role=dialog][aria-modal=true]:visible').count(), da: await da() });
if (await p.locator('[role=dialog][aria-modal=true]:visible').count()) { note('Verspätungsdialog: Buttons', { b: await p.locator('[role=dialog][aria-label=Verspätung] button').allInnerTexts() }); await shot(p, `u2-live-${geraet}-2b-verspaetung-dialog`); await p.mouse.click(30, 600); await p.waitForTimeout(300); note('Klick daneben schließt', { dialogOffen: await p.getByRole('button', { name: 'Pünktlich da' }).isVisible().catch(() => false), da: await da() }); }
note('Karte dahinter noch offen', { fertigSichtbar: await p.getByRole('button', { name: 'Fertig' }).isVisible().catch(() => false) });
await p.getByRole('button', { name: 'Fertig' }).click().catch(() => {}); await p.waitForTimeout(300);
// A–Z
await p.getByRole('button', { name: 'A–Z' }).click(); await p.waitForTimeout(300);
await shot(p, `u2-live-${geraet}-3-az`);
await p.getByRole('button', { name: 'Sitzplan', exact: true }).first().click(); await p.waitForTimeout(300);
// Material
await p.getByRole('button', { name: /^Material/ }).click(); await p.waitForTimeout(500);
await shot(p, `u2-live-${geraet}-4-material`);
note('Material', { text: (await p.locator('.werkfenster').innerText().catch(() => '')).replace(/\n+/g, ' | ').slice(0, 300) });
await p.keyboard.press('Escape'); await p.waitForTimeout(400);
note('Material Escape', { fenster: await p.locator('.werkfenster[aria-hidden=false], .werkfenster:not([aria-hidden=true])').count(), fokus: await p.evaluate(() => (document.activeElement?.innerText || document.activeElement?.tagName).slice(0, 30).replace(/\n/g, ' ')) });
// Tafel-Ansicht und zurück
const vorher = await da();
await p.getByRole('button', { name: 'Tafel-Ansicht' }).click(); await p.waitForTimeout(900);
note('Tafel-Ansicht', { url: u(), text: (await p.locator('body').innerText()).replace(/\n+/g, ' | ').slice(0, 250) });
await shot(p, `u2-live-${geraet}-5-tafel`);
await p.keyboard.press('Escape'); await p.waitForTimeout(500);
note('Tafel Escape', { url: u() });
note('Tafel nach Escape noch offen', { beenden: await p.getByRole('button', { name: 'Beenden', exact: true }).isVisible().catch(() => false) });
if (await p.getByRole('button', { name: 'Beenden', exact: true }).isVisible().catch(() => false)) await p.getByRole('button', { name: 'Beenden', exact: true }).click(); await p.waitForTimeout(700);
note('Tafel beendet', { url: u(), text: (await p.locator('body').innerText()).replace(/\n+/g, ' | ').slice(0, 400) });
await shot(p, `u2-live-${geraet}-6-tafel-ende`);
await p.getByText('Zurück', { exact: false }).first().click(); await p.waitForTimeout(600);
await shot(p, `u2-live-${geraet}-6b-nach-zurueck`);
note('Stand nach Tafel', { da: await da(), vorher });
// Stunde beenden
await p.getByRole('button', { name: 'Stunde beenden' }).click().catch((e) => note('beenden-klick-fehler', { e: e.message.slice(0, 80) })); await p.waitForTimeout(700);
note('Stunde beenden', { url: u(), text: (await p.locator('body').innerText()).replace(/\n+/g, ' | ').slice(0, 400) });
await shot(p, `u2-live-${geraet}-7-beenden`);
writeFileSync(ERG + `/u2-live-${geraet}.json`, JSON.stringify(log, null, 1));
console.log('Konsole', p.konsole);
await b.close(); s.close();
