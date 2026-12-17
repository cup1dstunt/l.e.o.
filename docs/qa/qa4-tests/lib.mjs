// Gemeinsame Hilfen QA 4 (Claude). Nur erfundene Daten (docs/testfaelle/fantasie-sicherung.json), eigenes Browserprofil je Kontext.
// Voraussetzung: cd app && npm ci && npm run build. Aufruf der Skripte aus diesem Ordner: node <skript>.mjs
import http from 'node:http';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const hier = path.dirname(fileURLToPath(import.meta.url));
export const wurzel = path.join(hier, '..', '..', '..');
const require = createRequire(path.join(wurzel, 'app', 'package.json'));
export const { chromium, firefox, webkit } = require('playwright');
export const BUILD = path.join(wurzel, 'app', 'build');
export const SICHERUNG = path.join(wurzel, 'docs', 'testfaelle', 'fantasie-sicherung.json');
export const BILDER = path.join(hier, 'bilder');
export const ERG = path.join(hier, 'ergebnisse');
mkdirSync(BILDER, { recursive: true }); mkdirSync(ERG, { recursive: true });
export const PW = 'rundgang-1234';
const TYP = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.mjs': 'text/javascript', '.pdf': 'application/pdf' };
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
export const GERAETE = {
  fhd: { viewport: { width: 1920, height: 1080 } },
  lap: { viewport: { width: 1366, height: 768 } },
  tab1024: { viewport: { width: 1024, height: 768 }, touch: true, dsf: 2 },
  tab768: { viewport: { width: 768, height: 1024 }, touch: true, dsf: 2 },
  handy: { viewport: { width: 390, height: 844 }, touch: true, mobil: true, dsf: 2 }
};
/** Neuer Kontext (eigenes Profil), Uhr fest auf Do 17.12.2026 10:15 (läuft, damit die Stundenplan-Daten der Fantasiesicherung passen). */
export async function neuerKontext(browser, basis, g, opt = {}) {
  const ctx = await browser.newContext({ viewport: g.viewport, serviceWorkers: 'block', locale: 'de-DE', timezoneId: 'Europe/Berlin', hasTouch: !!g.touch, isMobile: !!g.mobil, deviceScaleFactor: opt.dsf ?? g.dsf ?? 1, acceptDownloads: true });
  await ctx.route(opt.abgleich ? /WebUntis|openholidaysapi/ : /\/(abgleich|WebUntis)\/|openholidaysapi/, (r) => r.fulfill({ status: 503, body: '{}' })); // opt.abgleich: echter Abgleich-Dienst erreichbar
  const p = await ctx.newPage();
  p.konsole = []; p.setDefaultTimeout(10000);
  p.on('pageerror', (e) => p.konsole.push('PAGEERROR ' + e.message.split('\n')[0]));
  p.on('console', (m) => { if (m.type() === 'error' && !/503|Failed to load resource/.test(m.text())) p.konsole.push('CONSOLE ' + m.text().slice(0, 200)); });
  if (opt.uhr) await p.clock.install({ time: new Date(/[Z+]/.test(opt.uhr.slice(10)) ? opt.uhr : opt.uhr + '+01:00') }); // Winterzeit Berlin: Uhrzeit ohne Zone gilt als Ortszeit
  return { ctx, p };
}
export async function ausDatei(p, basis, datei = SICHERUNG) {
  await p.goto(basis + '/');
  await p.getByText('Ich habe eine L.E.O.-Datei').click();
  await p.locator('input[type=file]').setInputFiles(datei);
  await p.locator('input[type=password]').first().fill(PW);
  await p.getByRole('button', { name: /Einspielen und starten/ }).click();
  await p.locator('input[type=password]').nth(1).fill(PW, { timeout: 5000 }).catch(() => {});
  await p.getByRole('button', { name: /Einspielen und starten/ }).click().catch(() => {});
  await p.waitForTimeout(2500);
  await p.getByRole('button', { name: 'Später' }).click({ timeout: 2000 }).catch(() => {});
}
export const shot = (p, name, opt = {}) => p.screenshot({ path: path.join(BILDER, name + '.png'), ...opt });

/** Web-Server mit echtem Abgleich-Dienst (Briefkasten für /m/-Handyseiten). Temporäres Datenverzeichnis, feste Test-Einladung. */
export async function serverMitAbgleich() {
  const { mkdtempSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const ordner = mkdtempSync(path.join(tmpdir(), 'leo-qa4-'));
  process.env.ABGLEICH_DATEN = ordner;
  process.env.LEO_EINLADUNG = 'qa4-test-einladung-2026';
  const { dienst } = await import(path.join(wurzel, 'app', 'abgleich', 'server.mjs'));
  const ab = dienst().listen(0, '127.0.0.1');
  await new Promise((r) => ab.once('listening', r));
  const web = http.createServer((q, r) => {
    const p = decodeURIComponent((q.url ?? '/').split('?')[0]);
    if (p.startsWith('/abgleich/')) {
      const w = http.request({ host: '127.0.0.1', port: ab.address().port, path: q.url, method: q.method, headers: q.headers }, (a) => { r.writeHead(a.statusCode ?? 502, a.headers); a.pipe(r); });
      return q.pipe(w);
    }
    let f = path.join(BUILD, p.endsWith('/') ? p + 'index.html' : p);
    if (!f.startsWith(BUILD) || !existsSync(f) || statSync(f).isDirectory()) {
      if (p.startsWith('/_app/') || p.includes('.') || p.startsWith('/m')) { r.writeHead(404); return r.end(); }
      f = path.join(BUILD, 'index.html');
    }
    r.writeHead(200, { 'content-type': TYP[path.extname(f)] ?? 'application/octet-stream' });
    r.end(readFileSync(f));
  }).listen(0, '127.0.0.1');
  await new Promise((r) => web.once('listening', r));
  return { basis: `http://127.0.0.1:${web.address().port}`, einladung: 'qa4-test-einladung-2026', ende: () => { ab.close(); web.close(); rmSync(ordner, { recursive: true, force: true }); } };
}

/** Lehrkraft verbindet das Gerät über die Oberfläche (Mehr › Daten und Geräte › Über meinen Server) und legt das Konto mit dem Einladungscode an. */
export async function verbindeLehrer(p, einladung, benutzer = 'qa4-lehrkraft') {
  await p.locator('aside a, nav a').filter({ hasText: 'Mehr' }).first().click(); await p.waitForTimeout(500);
  await p.getByText('Daten und Geräte').first().click(); await p.waitForTimeout(400);
  await p.getByText('Über meinen Server').first().click(); await p.waitForTimeout(400);
  await p.locator('main input:not([type=password]):not([type=file])').first().fill(benutzer);
  await p.locator('main input[type=password]').first().fill(PW);
  await p.getByRole('button', { name: 'Verbinden' }).click(); await p.waitForTimeout(1500);
  const feld = p.locator('main input:not([type=file])').nth(2);
  if (await feld.count()) { await feld.fill(einladung); await p.getByRole('button', { name: /Konto anlegen und verbinden/ }).click(); await p.waitForTimeout(2500); }
  return (await p.locator('main').innerText()).replace(/\n+/g, ' | ');
}
