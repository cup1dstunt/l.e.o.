// U2: Galerie. Lehrkraft startet, zwei Gruppen (getrennte Handyprofile) schicken je einen Text (die Schnellstart-Galerie kennt keine Bilder), Sichtbarkeit, Freigabe, Tafel, Beenden.
import { chromium, serverMitAbgleich, neuerKontext, ausDatei, shot, GERAETE, verbindeLehrer, ERG } from './lib.mjs';
import { writeFileSync } from 'node:fs';
const sv = await serverMitAbgleich(); const basis = sv.basis;
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const log = []; const note = (k, v) => { log.push({ k, ...v }); console.log(k, JSON.stringify(v)); };
const kurz = async (pg, n = 260) => (await pg.locator('body').innerText()).replace(/\n+/g, ' | ').slice(0, n);
const { p } = await neuerKontext(b, basis, GERAETE.fhd, { uhr: '2026-12-17T11:50:00', abgleich: true });
await ausDatei(p, basis); await verbindeLehrer(p, sv.einladung);
await p.locator('aside a, nav a').filter({ hasText: 'Heute' }).first().click(); await p.waitForTimeout(500);
await p.getByRole('link', { name: 'Live-Stunde öffnen' }).click(); await p.waitForTimeout(900);
await p.getByRole('button', { name: /^Mitmachen/ }).click(); await p.waitForTimeout(400);
await p.getByText(/Weitere Arten/).click(); await p.waitForTimeout(300);
await p.locator('.werkfenster').getByRole('button', { name: 'Galerie', exact: true }).click(); await p.waitForTimeout(400);
await p.locator('.werkfenster textarea').first().fill('Zeigt euer wichtigstes Ergebnis als Foto.');
await p.getByRole('button', { name: 'Starten und an die Tafel' }).click(); await p.waitForTimeout(2500);
const code = (await p.locator('.code').first().innerText().catch(() => '')).replace(/\s/g, '');
note('Start', { code, tafel: await kurz(p, 200) });
await shot(p, 'u2-galerie-tafel-start');
const gr = [];
for (const [i, name, datei] of [[0, 'Piotr A.', '/tmp/gruppe-a.png'], [1, 'Esra B.', '/tmp/gruppe-b.png']]) {
  const { p: h } = await neuerKontext(b, basis, GERAETE.handy, { abgleich: true });
  await h.goto(`${basis}/m/#${code}`); await h.waitForTimeout(2500);
  await h.getByText(name).first().click().catch(() => note('Name fehlt', { name }));
  await h.waitForTimeout(1500);
  note('Gruppe ' + (i + 1) + ' Seite', { text: await kurz(h, 380) });
  if (i === 0) await shot(h, 'u2-galerie-handy-1-aufgabe');
  note('Gruppe ' + (i + 1) + ' Dateifeld', { da: await h.locator('input[type=file]').count() });
  await h.locator('textarea').first().fill('Ergebnis Gruppe ' + (i + 1) + ': Venedig liegt in Italien.');
  await h.waitForTimeout(1200);
  const senden = h.getByRole('button', { name: /Abschicken|Senden|Absenden|Schicken/ }).first();
  await senden.click().catch((e) => note('Senden-Knopf', { e: e.message.slice(0, 80) }));
  await h.waitForTimeout(1800);
  note('Gruppe ' + (i + 1) + ' nach Senden', { text: await kurz(h, 300) });
  if (i === 0) await shot(h, 'u2-galerie-handy-2-gesendet');
  gr.push(h);
}
await p.waitForTimeout(6000);
note('Tafel vor Freigabe', { text: await kurz(p, 300), knoepfe: (await p.getByRole('button').allInnerTexts()).map((x) => x.replace(/\n/g, ' ')).filter(Boolean).slice(-14) });
await shot(p, 'u2-galerie-tafel-vor-freigabe');
// Sieht Gruppe 2 vor der Freigabe etwas von Gruppe 1?
note('Gruppe 2 sieht', { text: await kurz(gr[1], 300), bilder: await gr[1].locator('img').count() });
// Freigabe liegt nicht an der Tafel: Tafel verlassen, in der Karte „Mitmachen“ freigeben
await p.locator('button', { hasText: /^Beenden$/ }).first().click(); await p.waitForTimeout(600);
note('Tafel Beenden', { text: await kurz(p, 160) });
await p.getByText('Zurück', { exact: false }).first().click(); await p.waitForTimeout(600);
await p.getByRole('button', { name: /^Mitmachen/ }).click().catch(() => {}); await p.waitForTimeout(500);
await shot(p, 'u2-galerie-karte-vor-zeigen');
const z = p.getByRole('button', { name: 'Galerie an der Tafel zeigen' });
note('Zeigen-Knopf', { da: await z.count(), enabled: await z.isEnabled().catch(() => null) });
await z.click().catch((e) => note('Zeigen-Fehler', { e: e.message.slice(0, 80) })); await p.waitForTimeout(800);
await p.getByRole('button', { name: /Tafel/ }).first().click().catch(() => {}); await p.waitForTimeout(1500);
note('Tafel nach Zeigen', { text: await kurz(p, 400) });
await shot(p, 'u2-galerie-tafel-nach-freigabe');
await gr[1].waitForTimeout(3500);
note('Gruppe 2 nach Freigabe', { text: await kurz(gr[1], 260) });
writeFileSync(ERG + '/u2-galerie.json', JSON.stringify(log, null, 1));
await b.close(); sv.ende();
