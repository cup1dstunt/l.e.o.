// Browserabnahme Schul-Briefkasten (B1, E259): App und Briefkasten auf getrennten Adressen. Lehrkraft ohne Konto trägt den
// Schulcode ein, startet im Schnellstart eine Umfrage mit Namen, ein Handy antwortet über die Seite des Briefkastens.
// Aufruf: npm run build && node tests/briefkasten-browser.mjs (LEO_BILDER=Ordner für Bilder)
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const hier = path.dirname(fileURLToPath(import.meta.url));
const BUILD = path.join(hier, '..', 'build');
const SICHERUNG = path.join(hier, '..', '..', 'docs', 'testfaelle', 'fantasie-sicherung.json');
const PW = 'rundgang-1234';
const CODE = 'schulcode-fuer-den-browsertest-123456';
const BILDER = process.env.LEO_BILDER;
if (!existsSync(path.join(BUILD, 'index.html'))) { console.error('Erst npm run build ausführen'); process.exit(1); }
if (BILDER) mkdirSync(BILDER, { recursive: true });
const TYP = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const frei = () => new Promise((ja) => { const s = http.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ja(port)); }); });

const bkPort = await frei();
const BK = `http://127.0.0.1:${bkPort}`;
// Die CSP der gebauten App erlaubt nur die Adresse der Schule; für den Test kommt die lokale dazu
const app = http.createServer((q, r) => {
  const datei = path.resolve(BUILD, decodeURIComponent(new URL(q.url, 'http://x').pathname).slice(1));
  const quelle = datei.startsWith(BUILD + path.sep) && existsSync(datei) && statSync(datei).isFile() ? datei : path.join(BUILD, 'index.html');
  let inhalt = readFileSync(quelle);
  if (quelle.endsWith('.html')) inhalt = inhalt.toString().replace('connect-src ', `connect-src ${BK} `);
  r.writeHead(q.url.startsWith('/abgleich/') ? 503 : 200, { 'content-type': TYP[path.extname(quelle)] ?? 'application/octet-stream' });
  r.end(inhalt);
});
await new Promise((ja) => app.listen(0, '127.0.0.1', ja));
const APP = `http://127.0.0.1:${app.address().port}`;
const dienst = spawn(process.execPath, [path.join(hier, '..', 'abgleich', 'server.mjs')], {
  env: { PATH: process.env.PATH, LEO_NUR_BRIEFKASTEN: '1', LEO_SCHULCODE: CODE, LEO_ERLAUBT: APP, ABGLEICH_PORT: String(bkPort) },
  stdio: ['ignore', 'ignore', 'inherit']
});
for (let i = 0; i < 50; i++) { try { if ((await fetch(BK + '/abgleich/status')).ok) break; } catch { await new Promise((ja) => setTimeout(ja, 100)); } }

const browser = await chromium.launch(process.env.LEO_CHROMIUM ? { executablePath: process.env.LEO_CHROMIUM } : {});
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 960 }, serviceWorkers: 'block' });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: APP });
  const p = await ctx.newPage();
  await p.clock.install({ time: new Date('2026-12-14T08:05:00') });
  const fehler = [];
  p.on('pageerror', (e) => fehler.push(e.message));
  p.on('console', (m) => { if (/Content Security Policy|CORS/.test(m.text())) fehler.push(m.text()); });
  await p.goto(APP);
  await p.getByText('Ich habe eine L.E.O.-Datei').click();
  await p.locator('input[type=file]').setInputFiles(SICHERUNG);
  await p.locator('input[type=password]').first().fill(PW);
  await p.getByRole('button', { name: /Einspielen und starten/ }).click();
  await p.locator('input[type=password]').nth(1).fill(PW);
  await p.getByRole('button', { name: /Einspielen und starten/ }).click();
  await p.getByRole('button', { name: 'Später' }).click({ timeout: 5000 }).catch(() => {});
  const geh = (u) => p.evaluate((x) => { const a = document.createElement('a'); a.href = x; document.body.append(a); a.click(); }, u);

  // ---------- Briefkasten eintragen ----------
  await geh('/mehr#briefkasten');
  const karte = p.locator('[data-test=briefkasten]');
  await karte.getByLabel('Adresse').fill(BK);
  await karte.getByLabel('Schulcode').fill('falsch');
  await karte.getByRole('button', { name: 'Prüfen und speichern' }).click();
  await karte.getByRole('alert').getByText('Schulcode stimmt nicht.').waitFor();
  await karte.getByLabel('Schulcode').fill(CODE);
  await karte.getByRole('button', { name: 'Prüfen und speichern' }).click();
  await karte.getByText('Verbunden. Neue Runden').waitFor();
  if (BILDER) await karte.screenshot({ path: path.join(BILDER, 'briefkasten-karte.png') });

  // ---------- Umfrage ohne Konto ----------
  await geh('/schnellstart');
  await p.locator('[data-test=schnell-namen]').fill('Anna Muster\nBen Beispiel\n');
  await p.getByRole('button', { name: 'Umfrage', exact: true }).click();
  await p.getByLabel('Frage', { exact: true }).fill('Wie war die Stunde?');
  await p.getByLabel('Antworten', { exact: true }).fill('gut\nschwierig');
  await p.getByRole('button', { name: 'Starten und an die Tafel' }).click();
  await p.getByRole('dialog', { name: 'Tafel-Ansicht' }).waitFor();
  await p.keyboard.press('Escape');
  await p.getByRole('button', { name: /^Zurück/ }).click();
  await p.getByRole('dialog', { name: 'Tafel-Ansicht' }).waitFor({ state: 'detached' });
  await p.getByRole('button', { name: 'Link kopieren' }).click();
  const link = await p.evaluate(() => navigator.clipboard.readText());
  assert.ok(link.startsWith(BK + '/m/#'), 'Schüler-Link zeigt auf den Briefkasten: ' + link);

  const handy = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  handy.on('pageerror', (e) => fehler.push('Handy: ' + e.message));
  await handy.goto(link);
  await handy.getByRole('button', { name: /Anna/ }).click();
  await handy.getByRole('button', { name: /gut/ }).click();
  await handy.getByRole('button', { name: 'Abschicken' }).click();
  await p.clock.runFor(5000);
  await p.getByText(/1 von 2|1 Antwort/).first().waitFor({ timeout: 15000 });
  if (BILDER) { await p.screenshot({ path: path.join(BILDER, 'briefkasten-lehrkraft.png') }); await handy.screenshot({ path: path.join(BILDER, 'briefkasten-handy.png') }); }
  await p.getByRole('button', { name: 'Beenden', exact: true }).click();
  await handy.getByText(/beendet/i).first().waitFor({ timeout: 20000 });
  assert.deepEqual(fehler, []);
  console.log('Briefkasten-Abnahme ok');
} finally { await browser.close(); dienst.kill(); app.close(); }
