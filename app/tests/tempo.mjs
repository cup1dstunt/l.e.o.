// EF12: Geschwindigkeit mit Ganzjahresdaten messen (ca. 10× Fantasie), mit gedrosseltem Prozessor wie ein älteres iPad.
// Misst: Neuladen (Entschlüsseln + Heute), Seitenwechsel innerhalb der App. Grenze gilt für jeden Seitenwechsel.
// Aufruf: npm run build && npm run tempo   (LEO_DROSSEL=4 Standard; LEO_GRENZE=ms für den harten Grenzwert je Seitenwechsel)
import http from 'node:http';
import { readFileSync, existsSync, statSync, mkdtempSync, unlinkSync, rmdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const hier = path.dirname(fileURLToPath(import.meta.url));
const BUILD = path.join(hier, '..', 'build');
const PW = 'tempo-1234';
const DROSSEL = Number(process.env.LEO_DROSSEL ?? 4);
const GRENZE = Number(process.env.LEO_GRENZE ?? 1500); // ms je Seitenwechsel (gedrosselt), darüber gilt der Test als nicht bestanden
const SEITEN = ['/', '/klassen', '/stundenplan', '/kalender', '/woche', '/schueler', '/halbjahr', '/halbjahr/konferenz', '/klassenleitung', '/nachschreiben', '/auswertung', '/mehr'];
const JE_KLASSE = ['kurs', 'stunde', 'sitzplan', 'muendlich', 'anwesenheit', 'notenstand', 'planung', 'auswertung', 'halbjahr', 'gespraech'];

if (!existsSync(path.join(BUILD, 'index.html'))) { console.error('Erst bauen: npm run build'); process.exit(1); }
const tmp = mkdtempSync(path.join(os.tmpdir(), 'leo-tempo-'));
const DATEI = path.join(tmp, 'jahr.json');
console.log(execFileSync(process.execPath, ['--experimental-strip-types', path.join(hier, 'jahresdaten.ts'), DATEI], { encoding: 'utf8' }).trim());

const TYP = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.mjs': 'text/javascript' };
const server = http.createServer((q, r) => {
  const p = decodeURIComponent((q.url ?? '/').split('?')[0]);
  let f = path.join(BUILD, p);
  if (!f.startsWith(BUILD) || !existsSync(f) || statSync(f).isDirectory()) {
    if (p.startsWith('/_app/') || p.includes('.')) { r.writeHead(404); return r.end(); }
    f = path.join(BUILD, 'index.html');
  }
  r.writeHead(200, { 'content-type': TYP[path.extname(f)] ?? 'application/octet-stream' });
  r.end(readFileSync(f));
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const BASIS = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch(process.env.LEO_CHROMIUM ? { executablePath: process.env.LEO_CHROMIUM } : {});
const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, serviceWorkers: 'block', hasTouch: true });
await ctx.route(/\/(abgleich|WebUntis)\/|openholidaysapi/, (r) => r.fulfill({ status: 503, body: '{}' }));
const p = await ctx.newPage();
const fehler = [];
p.on('pageerror', (e) => fehler.push(`Programmfehler ${e.message.split('\n')[0]}`));
const cdp = await ctx.newCDPSession(p);

// Lange Aufgaben (>50 ms) zählen: so lange ist die Seite für Tippen gesperrt
await p.addInitScript(() => {
  window.__lang = [];
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lang.push(e.duration); }).observe({ type: 'longtask', buffered: true }); } catch { /* egal */ }
});

/** Wartet, bis die Seite 400 ms lang keine lange Aufgabe mehr hatte, und gibt die Zeit seit t0 zurück. */
async function bisRuhig(t0) {
  return p.evaluate(async (t0) => {
    let n = -1;
    while (n !== window.__lang.length) {
      n = window.__lang.length;
      await new Promise((r) => setTimeout(r, 400));
    }
    // Ende = Zeitpunkt, an dem die letzte lange Aufgabe vorbei war (ohne die 400 ms Warten)
    const ende = performance.getEntriesByType('longtask').reduce((m, e) => Math.max(m, e.startTime + e.duration), 0);
    return Math.max(0, Math.round((ende || performance.now()) - t0));
  }, t0);
}

const zeilen = [];
const merke = (was, ms, hart = true) => { zeilen.push({ was, ms }); if (hart && ms > GRENZE) fehler.push(`${was}: ${ms} ms (Grenze ${GRENZE} ms)`); };

// 1 Einspielen (ungedrosselt, einmalig wie beim ersten Start)
await p.goto(BASIS + '/');
await p.getByText('Ich habe eine L.E.O.-Datei').click();
await p.locator('input[type=file]').setInputFiles(DATEI);
await p.locator('input[type=password]').first().fill(PW);
await p.getByRole('button', { name: /Einspielen und starten/ }).click();
await p.locator('input[type=password]').nth(1).fill(PW, { timeout: 15000 });
await p.getByRole('button', { name: /Einspielen und starten/ }).click();
await p.waitForSelector('main', { timeout: 60000 });
unlinkSync(DATEI);
rmdirSync(tmp);
await p.getByRole('button', { name: 'Später' }).click({ timeout: 8000 }).catch(() => {});
await p.waitForTimeout(1000);

await cdp.send('Emulation.setCPUThrottlingRate', { rate: DROSSEL });

// Y2: gezielt den verschlüsselten Wiederstart prüfen, unabhängig vom Seitenwechseltest.
// LEO_START=1 LEO_JAHRE=5 npm run tempo. Das längere Zeitlimit gilt nur für diese Diagnose.
if (process.env.LEO_START === '1') {
  try {
    for (let lauf = 1; lauf <= 3; lauf++) {
      const anfang = performance.now();
      await p.reload({ timeout: 180000 });
      await p.locator('.schnellknopf').waitFor({ timeout: 180000 });
      await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
      const sichtbar = Math.round(performance.now() - anfang);
      await bisRuhig(0);
      const ruhig = Math.round(performance.now() - anfang);
      console.log(`Start ${lauf} ×${DROSSEL}: Heute sichtbar ${sichtbar} ms, mit Ruheprüfung ${ruhig} ms`);
    }
    if (fehler.length) throw new Error(fehler.join('\n'));
  } finally {
    await browser.close();
    server.close();
  }
} else await seitenwechsel();

async function seitenwechsel() {
// 2 Neuladen: Schlüssel ist im Tab gemerkt, also entschlüsseln + Heute aufbauen
await p.reload();
await p.waitForSelector('main h1, main h2', { timeout: 60000 });
const nachLaden = await bisRuhig(0);
merke('Neu laden bis Heute ruhig', nachLaden, false);

// 3 Seitenwechsel innerhalb der App (wie beim Antippen in der Navigation)
async function wechsel(ziel) {
  const start = await p.evaluate((ziel) => {
    window.__lang.length = 0;
    const a = document.createElement('a');
    a.href = ziel; a.style.display = 'none'; document.body.append(a);
    const s = performance.now();
    a.click(); a.remove();
    return s;
  }, ziel);
  await p.waitForURL((u) => u.pathname === ziel.split('#')[0], { timeout: 30000 });
  return bisRuhig(start);
}
const klassen = ['f-fos11w', 'f-bka'];
const ziele = [...SEITEN, ...klassen.flatMap((k) => JE_KLASSE.map((x) => `/${x}/${k}`)), '/schueler/f40'];
for (const z of ziele) merke(z, await wechsel(z));

zeilen.sort((a, b) => b.ms - a.ms);
console.log(`\nGedrosselt ×${DROSSEL} (iPad 1024 × 768), langsamste zuerst:`);
for (const z of zeilen) console.log(`${String(z.ms).padStart(6)} ms  ${z.was}`);
await browser.close();
server.close();
if (fehler.length) { console.error('\nNicht bestanden:\n' + fehler.join('\n')); process.exit(1); }
console.log(`\nAlle Seitenwechsel unter ${GRENZE} ms.`);
}
