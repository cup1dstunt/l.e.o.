// Erneute Bewertung CL-01/02/03/04/09/12/19 gegen den aktuellen Stand (216ea51). Chromium, Fantasiedaten.
import { chromium, server, neuerKontext, ausDatei, shot, GERAETE, ERG } from './lib.mjs';
import { writeFileSync } from 'node:fs';
const { s, basis } = await server();
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const erg = {};
const u = (p) => p.url().replace(basis, '');
// --- CL-01 + CL-02 + CL-03 (PC) ---
{
  const { p } = await neuerKontext(b, basis, GERAETE.fhd, { uhr: '2026-12-17T10:15:00' });
  await ausDatei(p, basis);
  erg['CL-01'] = { heuteLink: await p.locator('a[href="/woche"]').first().innerText(), titleAttr: await p.locator('a[href="/woche"]').first().getAttribute('title') };
  await p.locator('aside a, nav a').filter({ hasText: 'Stundenplan' }).first().click(); await p.waitForTimeout(600);
  await p.getByRole('link', { name: /Tag/ }).first().click(); await p.waitForTimeout(500);
  const weiter = p.getByRole('button', { name: /Woche danach|nächste/i }).first();
  await weiter.click().catch(() => {}); await p.waitForTimeout(500);
  await p.getByRole('link', { name: /Kalender/ }).first().click(); await p.waitForTimeout(600);
  const kalUrl = u(p);
  await p.getByRole('link', { name: /Woche/ }).first().click(); await p.waitForTimeout(600);
  erg['CL-02'] = { kalenderUrl: kalUrl, nachWoche: u(p), anzeige: (await p.locator('main').innerText()).match(/KW \d+ · [\d.]+ ?(bis|–) ?[\d.]+/)?.[0] };
  // CL-03: Stunde aus Stundenplan
  const stunde = p.locator('main a[href^="/stunde/"]').first();
  await stunde.click(); await p.waitForTimeout(800);
  erg['CL-03'] = { url: u(p), aktivNav: await p.locator('aside a[aria-current], nav a[aria-current]').allInnerTexts(), zurueckLink: await p.getByRole('link', { name: /Zurück|Stundenplan/ }).count() };
  await shot(p, 'cl03-stunde-nav-fhd');
}
// --- CL-04 Dialoge Tastatur (Notenbuch + Leistung) ---
{
  const { p } = await neuerKontext(b, basis, GERAETE.fhd, { uhr: '2026-12-17T10:15:00' });
  await ausDatei(p, basis);
  await p.goto(basis + '/kurs/f-fos11w').catch(() => {});
  await p.locator('a[href="/klassen"]').first().click(); await p.waitForTimeout(400);
  await p.locator('main a[href="/kurs/f-fos11w"]').first().click(); await p.waitForTimeout(700);
  const knopf = p.getByRole('button', { name: '+ Leistung' }).first();
  await knopf.focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
  const imDialog = () => p.evaluate(() => !!document.activeElement?.closest('[role=dialog]'));
  const vorEsc = { dialog: await p.locator('[role=dialog][aria-modal=true]').count(), fokusImDialog: await imDialog() };
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  const nachEsc = { dialogNoch: await p.locator('[role=dialog][aria-modal=true]').count() };
  let tabsRaus = 0; for (let i = 0; i < 10; i++) { await p.keyboard.press('Tab'); if (!(await imDialog())) tabsRaus++; }
  erg['CL-04'] = { ...vorEsc, ...nachEsc, tabAusserhalb_von_10: tabsRaus };
  await shot(p, 'cl04-leistung-nach-escape-fhd');
}
// --- CL-09 Zeitstrahl, CL-19 Stundenkopf, CL-12 Touchziele ---
{
  const { p } = await neuerKontext(b, basis, GERAETE.fhd, { uhr: '2026-12-17T10:15:00' });
  await ausDatei(p, basis);
  await p.locator('aside a, nav a').filter({ hasText: 'Planung' }).first().click(); await p.waitForTimeout(500);
  await p.getByRole('link', { name: /Klassen/ }).first().click().catch(() => {});
  await p.locator('a[href="/klassen"]').first().click(); await p.waitForTimeout(400);
  await p.locator('main a[href="/planung/f-fos11e"]').first().click(); await p.waitForTimeout(900);
  erg['CL-09'] = await p.evaluate(() => { const g = document.querySelector('.gantt'); return g ? { sichtbar: g.clientWidth, inhalt: g.scrollWidth } : 'kein .gantt'; });
  await shot(p, 'cl09-zeitstrahl-fhd');
}
for (const [name, g] of [['tab768', GERAETE.tab768], ['tab1024', GERAETE.tab1024], ['handy', GERAETE.handy]]) {
  const { p } = await neuerKontext(b, basis, g, { uhr: '2026-12-17T10:15:00' });
  await ausDatei(p, basis);
  const mess = async (sel) => p.evaluate((sel) => [...document.querySelectorAll(sel)].filter(e => e.getBoundingClientRect().width > 0).map(e => { const r = e.getBoundingClientRect(); return { t: (e.innerText || e.getAttribute('aria-label') || '').trim().slice(0, 25), w: Math.round(r.width), h: Math.round(r.height) }; }).filter(x => x.h < 44 || x.w < 44), sel);
  const heute = await mess('main a, main button');
  await p.goto(basis + '/').catch(() => {});
  await p.locator('main a[href^="/stunde/"]').first().click().catch(() => {}); await p.waitForTimeout(800);
  const kopf = await p.evaluate(() => { const a = document.querySelector('.aktionen'); return a ? { sichtbar: a.clientWidth, inhalt: a.scrollWidth } : 'kein .aktionen'; });
  erg['CL-12/19 ' + name] = { heuteKleineZiele: heute.length, beispiele: heute.slice(0, 6), stundenAktionen: kopf, url: u(p) };
  await shot(p, `cl19-stunde-${name}`);
}
console.log(JSON.stringify(erg, null, 1));
writeFileSync(ERG + '/cl-recheck.json', JSON.stringify(erg, null, 1));
await b.close(); s.close();
