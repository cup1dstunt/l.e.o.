// MS1: Eine Änderung darf nicht verloren gehen, wenn die Seite sofort danach neu geladen wird, also bevor das
// verzögerte Journal und das normale Schreiben gelaufen sind. Erfundene Daten. Aufruf: npm run build && node tests/journal.mjs
import http from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const hier = path.dirname(fileURLToPath(import.meta.url));
const BUILD = path.join(hier, '..', 'build');
const PW = 'journal-1234';
if (!existsSync(path.join(BUILD, 'index.html'))) { console.error('Erst bauen: npm run build'); process.exit(1); }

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
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
await ctx.route(/\/(abgleich|WebUntis)\/|openholidaysapi/, (r) => r.fulfill({ status: 503, body: '{}' }));
const p = await ctx.newPage();
let fehler = 0;
const pruefe = (name, ok) => { console.log(`${ok ? 'ok    ' : 'FEHLER'} ${name}`); if (!ok) fehler++; };
p.on('pageerror', (e) => pruefe(`Programmfehler: ${e.message.split('\n')[0]}`, false));

await p.goto(BASIS + '/');
await p.getByText('Ich habe eine L.E.O.-Datei').click();
await p.locator('input[type=file]').setInputFiles(path.join(hier, '..', '..', 'docs', 'testfaelle', 'fantasie-sicherung.json'));
await p.locator('input[type=password]').first().fill('rundgang-1234');
await p.getByRole('button', { name: /Einspielen und starten/ }).click();
await p.locator('input[type=password]').nth(1).fill('rundgang-1234', { timeout: 15000 });
await p.getByRole('button', { name: /Einspielen und starten/ }).click();
await p.waitForSelector('.schnellknopf', { timeout: 30000 });
await p.getByRole('button', { name: 'Später' }).click({ timeout: 5000 }).catch(() => {});
await p.waitForTimeout(1500);

/** Wie viele Notizen liegen im Eingang? Steht oben im Blatt der Schnellnotiz. */
async function imEingang() {
  await p.locator('.schnellknopf').click();
  const n = Number((await p.locator('.blatt').innerText()).match(/Eingang (\d+)/)?.[1] ?? 0);
  await p.keyboard.press('Escape');
  return n;
}
const vorher = await imEingang();

/** Schnellnotiz in den Eingang legen und im selben Atemzug neu laden. */
async function notizUndSofortNeu(text) {
  await p.locator('.schnellknopf').click();
  await p.locator('.blatt textarea').fill(text);
  const geladen = p.waitForEvent('load');
  await p.evaluate(() => {
    [...document.querySelectorAll('.blatt button')].find((b) => b.textContent.trim().startsWith('Speichern')).click();
    location.reload();
  });
  await geladen;
  await p.waitForSelector('.schnellknopf', { timeout: 30000 });
  await p.waitForTimeout(1500);
}

for (let i = 1; i <= 3; i++) {
  await notizUndSofortNeu(`Sofort neu geladen ${i}`);
  pruefe(`Notiz ${i} ist nach sofortigem Neuladen noch da`, await imEingang() === vorher + i);
}
// Und sie steht wirklich in der Datenbank, nicht nur im Journal dieses Tabs
await p.evaluate(() => sessionStorage.removeItem('leo-ausstehend'));
await p.reload();
await p.waitForSelector('.schnellknopf', { timeout: 30000 });
await p.waitForTimeout(1000);
pruefe('alle drei Notizen sind dauerhaft gespeichert', await imEingang() === vorher + 3);

await browser.close();
server.close();
if (fehler) process.exit(1);
console.log('Journal-Test bestanden.');
