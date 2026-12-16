// Gemeinsame Hilfen für die QA-1-Läufe (Claude). Nur erfundene Daten (docs/testfaelle/fantasie-sicherung.json), temporäres Browserprofil.
import http from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const hier = path.dirname(fileURLToPath(import.meta.url));
const wurzel = path.join(hier, '..', '..', '..');
const require = createRequire(path.join(wurzel, 'app', 'package.json'));
export const { chromium } = require('playwright');
export const BUILD = path.join(wurzel, 'app', 'build');
export const SICHERUNG = path.join(wurzel, 'docs', 'testfaelle', 'fantasie-sicherung.json');
export const BILDER = path.join(hier, '..', 'bilder-claude');
export const PW = 'rundgang-1234';
const TYP = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.mjs': 'text/javascript' };
export async function server() {
  const s = http.createServer((q, r) => {
    const p = decodeURIComponent((q.url ?? '/').split('?')[0]);
    let f = path.join(BUILD, p);
    if (!f.startsWith(BUILD) || !existsSync(f) || statSync(f).isDirectory()) {
      if (p.startsWith('/_app/') || p.includes('.')) { r.writeHead(404); return r.end(); }
      f = path.join(BUILD, 'index.html');
    }
    r.writeHead(200, { 'content-type': TYP[path.extname(f)] ?? 'application/octet-stream' });
    r.end(readFileSync(f));
  }).listen(0, '127.0.0.1');
  await new Promise((r) => s.once('listening', r));
  return { s, basis: `http://127.0.0.1:${s.address().port}` };
}
export async function start(browser, basis, vp, opt = {}) {
  const ctx = await browser.newContext({ viewport: vp, serviceWorkers: 'block', locale: 'de-DE', timezoneId: 'Europe/Berlin', hasTouch: !!opt.touch, isMobile: !!opt.mobil, deviceScaleFactor: opt.dsf ?? 1, ...(opt.ctx ?? {}) });
  await ctx.route(/\/(abgleich|WebUntis)\/|openholidaysapi/, (r) => r.fulfill({ status: 503, body: '{}' }));
  const p = await ctx.newPage();
  const konsole = [];
  p.on('pageerror', (e) => konsole.push('PAGEERROR ' + e.message.split('\n')[0]));
  p.on('console', (m) => { if (m.type() === 'error') konsole.push('CONSOLE ' + m.text().slice(0, 200)); });
  p.konsole = konsole;
  await p.goto(basis + '/');
  await p.getByText('Ich habe eine L.E.O.-Datei').click();
  await p.locator('input[type=file]').setInputFiles(SICHERUNG);
  await p.locator('input[type=password]').first().fill(PW);
  await p.getByRole('button', { name: /Einspielen und starten/ }).click();
  await p.locator('input[type=password]').nth(1).fill(PW, { timeout: 5000 }).catch(() => {});
  await p.getByRole('button', { name: /Einspielen und starten/ }).click().catch(() => {});
  await p.waitForTimeout(2500);
  await p.getByRole('button', { name: 'Später' }).click({ timeout: 2000 }).catch(() => {});
  return { ctx, p };
}

// Klassenleitungsfall (erfunden): große Klasse, lange Namen, steigende Quote, Fehlzeitenserie. Angelehnt an tests/rundgang.mjs.
export function klassenleitungDaten(n = 5, lang = false, modus = '') {
  const basis = Array.from({ length: 56 }, (_, i) => new Date(Date.UTC(2026, 8, 7 + i))).filter((d) => d.getUTCDay() % 6 !== 0)
    .flatMap((d) => ['08:00', '09:00', '10:00'].map((beginn, i) => ({ datum: d.toISOString().slice(0, 10), beginn, ende: beginn.slice(0, 2) + ':45', fach: i === 1 ? 'Mathematik' : 'Englisch', stunden: 1 })));
  const namen = lang ? ['Müller-Lüdenscheidt-Wiesenhofer', 'Bartholomäus-Alexandropoulos', 'Schmidt'] : ['Test'];
  const schueler = Array.from({ length: n }, (_, i) => ({ untisId: 98001 + i, nachname: namen[i % namen.length] + (i + 1), vorname: lang && i % 3 === 0 ? 'Maria-Magdalena-Sophie' : 'Ada' }));
  // Muster wie in tests/rundgang.mjs für die ersten vier; weitere Personen bekommen verschobene Muster
  const fehl = [];
  if (modus === 'gleich') schueler.forEach((s2, i) => basis.filter((b, k) => k % (7 + (i % 9)) === 1).forEach((b) => fehl.push({ ...b, untisId: s2.untisId, status: 'E' })));
  else schueler.forEach((s, i) => {
    if (i === 0) basis.filter((b, k) => k % 15 === 1 || k % 30 === 12).forEach((b) => fehl.push({ ...b, untisId: s.untisId, status: 'E' }));
    else if (i === 2) fehl.push({ ...basis[92], untisId: s.untisId, status: 'UE' });
    else if (i === 3) basis.slice(0, 6).forEach((b) => fehl.push({ ...b, untisId: s.untisId, status: 'E' }));
    else if (i >= 4) basis.filter((b, k) => k % (11 + (i % 7)) === i % 11 && k > 20).forEach((b) => fehl.push({ ...b, untisId: s.untisId, status: i % 4 === 1 ? 'UE' : 'E' }));
  });
  if (modus === 'doppelt') fehl.push({ ...fehl[0] }); // genau ein Fehlzeiteintrag doppelt (gleiche Person, gleiche Stunde)
  const klasse = { klasseId: 988, name: 'Test FOS', quelle: 'untis', liste: 'export', gehalten: basis.length, geplant: basis.length, von: '2026-09-01', bis: '2027-01-31', basis, versp: [], schueler, fehl };
  const daten = JSON.parse(readFileSync(SICHERUNG, 'utf8'));
  daten.einstellungen.leitung = { abgerufen: '2026-11-02T09:00:00Z', klassen: [klasse] };
  daten.einstellungen.module = { ...daten.einstellungen.module, klassenleitung: true };
  return daten;
}
export async function startMitDaten(browser, basis, vp, daten, opt = {}) {
  const ctx = await browser.newContext({ viewport: vp, serviceWorkers: 'block', locale: opt.locale ?? 'de-DE', timezoneId: opt.tz ?? 'Europe/Berlin', hasTouch: !!opt.touch, deviceScaleFactor: opt.dsf ?? 1 });
  await ctx.route(/\/(abgleich|WebUntis)\/|openholidaysapi/, (r) => r.fulfill({ status: 503, body: '' }));
  const p = await ctx.newPage(); p.setDefaultTimeout(10000);
  p.konsole = []; p.on('pageerror', (e) => p.konsole.push('PAGEERROR ' + e.message.split('\n')[0]));
  await p.goto(basis + '/');
  await p.getByText('Ich habe eine L.E.O.-Datei').click();
  await p.locator('input[type=file]').setInputFiles({ name: 'muster.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(daten)) });
  for (const i of [0, 1]) { await p.locator('input[type=password]').nth(i).fill(PW); await p.getByRole('button', { name: /Einspielen und starten/ }).click(); }
  await p.getByRole('button', { name: 'Später' }).click({ timeout: 5000 }).catch(() => {});
  return { ctx, p };
}
