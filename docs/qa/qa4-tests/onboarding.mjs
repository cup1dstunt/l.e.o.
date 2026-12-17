// U1: Onboarding je Ausgangslage (Papier, iDoceo, UPZ, Excel, nichts): Modulvorschlag, Import an/aus, Leerzustand Klassen, Weg zur ersten Klasse.
import { chromium, server, neuerKontext, shot, GERAETE, PW, ERG } from './lib.mjs';
import { writeFileSync } from 'node:fs';
const { s, basis } = await server();
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const erg = [];
for (const wahl of ['Papier und Stift', 'iDoceo', 'UPZ (Excel der Schule)', 'Eigene Excel-Tabelle', 'Noch nichts Festes']) {
  const { p, ctx } = await neuerKontext(b, basis, GERAETE.fhd, { uhr: '2026-12-17T10:15:00' });
  await p.goto(basis + '/'); await p.waitForTimeout(600);
  const pw = p.locator('input[type=password]');
  for (let i = 0; i < await pw.count(); i++) await pw.nth(i).fill(PW);
  await p.getByRole('button', { name: /Festlegen und starten/ }).click(); await p.waitForTimeout(1000);
  await p.getByRole('button', { name: wahl }).click(); await p.waitForTimeout(400);
  const schritt2 = (await p.locator('body').innerText()).replace(/\n+/g, ' | ');
  await p.getByRole('button', { name: 'Weiter' }).click(); await p.waitForTimeout(300);
  await p.getByRole('button', { name: /Leer anfangen/ }).click();
  await p.getByRole('button', { name: 'Weiter' }).click(); await p.waitForTimeout(300);
  await p.getByRole('button', { name: /Los geht/ }).click(); await p.waitForTimeout(800);
  await p.getByRole('button', { name: /Schließen|Tour|×/ }).first().click({ timeout: 1500 }).catch(() => {});
  await p.keyboard.press('Escape');
  await p.locator('.tour').count().then(async (n) => { if (n) await p.locator('.tour button').last().click().catch(() => {}); });
  await p.waitForTimeout(400);
  await p.locator('a[href="/mehr"]').first().click({ timeout: 4000 }).catch(() => {});
  await p.waitForTimeout(500);
  const modul = (await p.locator('main').innerText()).match(/Module\s*\n?\s*(\d+ von \d+ an)/)?.[1];
  await p.locator('a[href="/klassen"]').first().click({ timeout: 4000 }).catch(() => {});
  await p.waitForTimeout(500);
  const klassen = (await p.locator('main').innerText()).replace(/\n+/g, ' | ');
  const links = await p.$$eval('main a', a => a.map(x => x.getAttribute('href')));
  erg.push({ wahl, modulAn: modul, klassenLeer: klassen.slice(0, 220), linksKlassen: links });
  console.log(JSON.stringify(erg.at(-1)));
  await ctx.close();
}
writeFileSync(ERG + '/u1-onboarding.json', JSON.stringify(erg, null, 1));
await b.close(); s.close();
