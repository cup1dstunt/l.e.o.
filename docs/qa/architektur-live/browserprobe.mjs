#!/usr/bin/env node
// Browserprobe zur Architekturprüfung: welche Programme lädt die Oberfläche wirklich?
// Braucht die Abhängigkeiten aus app/ (npm ci), insbesondere playwright, und einen Chromium.
//
//   cd app && node ../docs/qa/architektur-live/browserprobe.mjs build-live
//   cd app && LEO_CHROMIUM=/pfad/zu/chrome node ../docs/qa/architektur-live/browserprobe.mjs build-live
//
// Ablauf: frisches Profil, lokales Passwort setzen (es gibt keine echten Daten), Start messen,
// dann gesperrte Adressen und zwei Live-Seiten öffnen und je Schritt die Anfragen zählen.
// Ausgabe: eine Zeile je Schritt, dazu JSON mit allen Dateien des Startschritts.

import http from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HIER = path.dirname(fileURLToPath(import.meta.url));
const APP = path.resolve(HIER, '../../../app');
const require = createRequire(path.join(APP, 'package.json'));
const { chromium } = require('playwright');

const BUILD = path.resolve(process.argv[2] ?? 'build-live');
const TYP = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

const app = http.createServer((q, r) => {
  const datei = path.resolve(BUILD, decodeURIComponent(new URL(q.url, 'http://x').pathname).slice(1));
  const quelle = datei.startsWith(BUILD + path.sep) && existsSync(datei) && statSync(datei).isFile() ? datei : path.join(BUILD, 'index.html');
  r.writeHead(q.url.startsWith('/abgleich/') ? 503 : 200, { 'content-type': TYP[path.extname(quelle)] ?? 'application/octet-stream' });
  r.end(readFileSync(quelle));
});
await new Promise((ja) => app.listen(0, '127.0.0.1', ja));
const ADRESSE = `http://127.0.0.1:${app.address().port}`;

const browser = await chromium.launch(process.env.LEO_CHROMIUM ? { executablePath: process.env.LEO_CHROMIUM } : {});
const ctx = await browser.newContext({ viewport: { width: 1440, height: 960 }, serviceWorkers: 'block' });
const p = await ctx.newPage();
const anfragen = [];
p.on('response', async (r) => {
  const u = new URL(r.url());
  if (!u.pathname.startsWith('/_app/')) return;
  let bytes = 0;
  try { bytes = (await r.body()).length; } catch { /* abgebrochen */ }
  anfragen.push({ pfad: u.pathname, bytes });
});

const schritte = [];
const schritt = async (name, fn, warte = 900) => {
  const vorher = anfragen.length;
  await fn();
  await p.waitForTimeout(warte);
  const neu = anfragen.slice(vorher);
  let text = '';
  try { text = (await p.locator('main').first().innerText()).slice(0, 70).replace(/\n/g, ' | '); } catch { /* keine main */ }
  const eintrag = {
    schritt: name,
    adresse: p.url().replace(ADRESSE, ''),
    anfragen: neu.length,
    bytes: neu.reduce((a, x) => a + x.bytes, 0),
    jsBytes: neu.filter((x) => x.pfad.endsWith('.js')).reduce((a, x) => a + x.bytes, 0),
    knoten: neu.filter((x) => x.pfad.includes('/nodes/')).map((x) => x.pfad.split('/').pop()),
    sichtbar: text
  };
  schritte.push(eintrag);
  console.log(`${name}: ${eintrag.anfragen} Anfragen, ${(eintrag.bytes / 1024).toFixed(0)} KB, Knoten ${eintrag.knoten.join(',') || '-'} | ${text}`);
};

const geh = async (u) => { await p.evaluate((x) => { const a = document.createElement('a'); a.href = x; document.body.append(a); a.click(); a.remove(); }, u); };

try {
  await p.goto(ADRESSE);
  await p.getByRole('img', { name: /OSZ Wirtschaft/ }).waitFor({ timeout: 20000 });
  await p.locator('input[type=password]').first().fill('probe-1234');
  await p.locator('input[type=password]').nth(1).fill('probe-1234');
  await p.getByRole('button', { name: 'Festlegen und starten' }).click();
  await p.waitForTimeout(1500);
  const start = anfragen.slice();
  schritte.push({ schritt: 'start', adresse: '/', anfragen: start.length, bytes: start.reduce((a, x) => a + x.bytes, 0), jsBytes: start.filter((x) => x.pfad.endsWith('.js')).reduce((a, x) => a + x.bytes, 0), knoten: start.filter((x) => x.pfad.includes('/nodes/')).map((x) => x.pfad.split('/').pop()) });
  console.log(`start: ${start.length} Anfragen, ${(start.reduce((a, x) => a + x.bytes, 0) / 1024).toFixed(0)} KB, Knoten ${schritte.at(-1).knoten.join(',')}`);
  anfragen.length = 0;

  await schritt('/', () => geh('/'));
  await schritt('/klausur/1', () => geh('/klausur/1'));
  await schritt('/kurs/1', () => geh('/kurs/1'));
  await schritt('/schueler', () => geh('/schueler'));
  await schritt('/auswertung', () => geh('/auswertung'));
  await schritt('/tafel', () => geh('/tafel'));
  await schritt('/gruppen', () => geh('/gruppen'));
} catch (e) {
  process.exitCode = 1;
  console.log(`FEHLER: ${String(e.message).slice(0, 200)}`);
  schritte.push({ schritt: 'fehler', fehler: String(e.message).slice(0, 200) });
}
console.log('\n' + JSON.stringify({ build: BUILD, schritte }, null, 1));
await browser.close();
app.close();
