// Browserabnahme Info-Gap und Rollenspiel (E281): Editor mit Vorlage, Runde mit drei Handys über den Briefkasten,
// Karten verteilen, Beobachtung, Aufdecken, Rollen tauschen. Läuft in der Ausgabe Leo Live.
// Aufruf: npm run partnerkarten (LEO_BILDER=Ordner für Bilder)
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { readFileSync, existsSync, statSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const hier = path.dirname(fileURLToPath(import.meta.url));
const BUILD = path.join(hier, '..', 'build-live');
const PW = 'rundgang-1234';
const CODE = 'schulcode-fuer-den-browsertest-123456';
const BILDER = process.env.LEO_BILDER;
if (!existsSync(path.join(BUILD, 'index.html'))) { console.error('Erst npm run partnerkarten ausführen (baut Leo Live)'); process.exit(1); }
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
// Erfundene Klassenliste für die Auswahl beim Start (E265)
const KLASSEN = path.join(mkdtempSync(path.join(tmpdir(), 'leo-live-')), 'klassen.json');
writeFileSync(KLASSEN, JSON.stringify({ v: 1, stand: '2026-12-14', klassen: [{ name: '2FOS 1', namen: [['Anna', 'Muster'], ['Ben', 'Beispiel']] }] }));
const dienst = spawn(process.execPath, [path.join(hier, '..', 'abgleich', 'server.mjs')], {
  env: { PATH: process.env.PATH, LEO_NUR_BRIEFKASTEN: '1', LEO_SCHULCODE: CODE, LEO_ERLAUBT: APP, LEO_KLASSEN: KLASSEN, ABGLEICH_PORT: String(bkPort) },
  stdio: ['ignore', 'ignore', 'inherit']
});
for (let i = 0; i < 50; i++) { try { if ((await fetch(BK + '/abgleich/status')).ok) break; } catch { await new Promise((ja) => setTimeout(ja, 100)); } }

const browser = await chromium.launch(process.env.LEO_CHROMIUM ? { executablePath: process.env.LEO_CHROMIUM } : {});
try {
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 }, serviceWorkers: 'block' });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: APP });
  const p = await ctx.newPage();
  await p.clock.install({ time: new Date('2026-12-14T08:05:00') });
  const fehler = [];
  p.on('pageerror', (e) => fehler.push(e.message));
  p.on('console', (m) => { if (/Content Security Policy|CORS/.test(m.text())) fehler.push(m.text()); });
  const bild = async (name, seite = p) => { if (BILDER) await seite.screenshot({ path: path.join(BILDER, name + '.png') }); };
  const geh = (u) => p.evaluate((x) => { const a = document.createElement('a'); a.href = x; document.body.append(a); a.click(); }, u);
  const tafel = p.getByRole('dialog', { name: 'Tafel-Ansicht' });
  const tafelZu = async () => {
    await tafel.getByRole('button', { name: 'Beenden', exact: true }).first().click();
    await p.getByRole('button', { name: /^Zurück/ }).click();
    await tafel.waitFor({ state: 'detached' });
  };

  await p.goto(APP);
  await p.locator('input[type=password]').first().fill(PW);
  await p.locator('input[type=password]').nth(1).fill(PW);
  await p.getByRole('button', { name: 'Festlegen und starten' }).click();
  await p.getByRole('heading', { name: 'Jetzt starten' }).waitFor();
  await geh('/mehr#briefkasten');
  const karte = p.locator('[data-test=briefkasten]');
  await karte.getByLabel('Adresse').fill(BK);
  await karte.getByLabel('Schulcode').fill(CODE);
  await karte.getByRole('button', { name: 'Prüfen und speichern' }).click();
  await karte.getByText('Verbunden. Neue Runden').waitFor();

  // Editor: Vorlage, ausprobieren, speichern
  const anlegen = async (art, vorlage) => {
    await geh('/planung?reiter=interaktiv');
    await p.locator(`button[data-format=${art}]`).click();
    await p.getByRole('button', { name: vorlage, exact: true }).click();
  };
  await anlegen('infogap', 'Terminplan');
  await bild('1-editor-infogap');
  await p.locator('[data-test=folge-probe]').click();
  const probe = p.locator('[data-test=probelauf]');
  const rahmen = probe.frameLocator('iframe');
  await rahmen.getByText('Your diary', { exact: false }).waitFor();
  await probe.getByRole('button', { name: 'Partner B' }).click();
  await p.clock.runFor(5000);
  await rahmen.getByRole('heading', { name: 'Partner B' }).waitFor();
  await bild('2-probelauf-infogap');
  await probe.getByRole('button', { name: 'Schließen', exact: true }).click();
  await p.locator('[data-test=folge-speichern]').click();
  await anlegen('rollen', 'Reklamation');
  await bild('3-editor-rollen');
  await p.locator('[data-test=folge-speichern]').click();

  // Runde: Tafel, drei Handys
  await geh('/schnellstart');
  await p.locator('[data-test=schnell-namen]').fill('Ada Alt\nBen Berg\nCem Can');
  await p.getByRole('button', { name: /A phone call about/ }).click();
  await p.getByRole('button', { name: 'Starten und an die Tafel' }).click();
  await tafel.waitFor();
  await tafelZu();
  await p.getByRole('button', { name: 'Link kopieren' }).click();
  const link = await p.evaluate(() => navigator.clipboard.readText());
  const handys = [];
  for (const name of ['Ada', 'Ben', 'Cem']) {
    const h = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
    h.on('pageerror', (e) => fehler.push('Handy: ' + e.message));
    await h.goto(link);
    await h.getByRole('button', { name: new RegExp(name) }).click();
    await h.getByText('Gleich bekommst du deine Karte', { exact: false }).waitFor();
    handys.push(h);
  }
  await p.clock.runFor(12000);
  await p.getByRole('button', { name: 'An die Tafel', exact: true }).click();
  await p.clock.runFor(12000);
  await bild('4-tafel-warten');
  await tafel.locator('[data-test=karten-verteilen]').click();
  await tafel.getByText('Gruppe 1').waitFor();
  await bild('5-tafel-verteilt');
  let beobachter, kunde;
  for (const h of handys) {
    await h.locator('.partner h2').first().waitFor({ timeout: 15000 });
    const rolle = await h.locator('.partner h2').first().textContent();
    if (rolle === 'Observer') beobachter = h; else if (rolle === 'Customer') kunde = h;
    assert.equal(await h.locator('.partner h2').count(), 1, 'nur die eigene Karte');
    await h.getByText('Vorbereitungszeit', { exact: false }).waitFor();
    assert.ok(!(await h.content()).includes('courier'), 'Wendung noch nicht auf dem Handy');
  }
  assert.ok(beobachter && kunde);
  assert.ok(!(await kunde.content()).includes('without giving more than'), 'fremdes Ziel nicht auf dem Handy');
  await bild('5a-tafel-vorbereitung');
  await bild('5b-handy-vorbereitung', kunde);
  await tafel.locator('[data-test=gespraech-starten]').click();
  await kunde.getByRole('button', { name: 'Gespräch beginnen' }).click();
  await kunde.getByRole('button', { name: 'Auflegen' }).waitFor();
  const manager = handys.find((h) => h !== kunde && h !== beobachter);
  await tafel.locator('[data-test=wendung-senden]').click();
  await manager.getByRole('alert').getByText('courier', { exact: false }).waitFor({ timeout: 15000 });
  assert.ok(!(await kunde.content()).includes('courier'), 'Wendung nur an die eine Rolle');
  await bild('5c-handy-wendung', manager);
  await kunde.getByRole('button', { name: 'Ja', exact: true }).click();
  await kunde.getByText('Angekommen.').waitFor();
  await manager.getByRole('button', { name: 'Teilweise', exact: true }).click();
  await manager.getByText('Angekommen.').waitFor();
  await tafel.locator('[data-test=nachfassen]').click();
  const mail = kunde.locator('.nachfass textarea');
  await mail.fill('Dear team, as agreed: delivery tomorrow with 10 % off.');
  await kunde.getByRole('button', { name: 'Mail senden' }).click();
  await kunde.locator('.nachfass').getByText('Angekommen.').waitFor();
  await bild('5d-handy-mail', kunde);
  await kunde.getByRole('button', { name: 'Geheimes Ziel zeigen' }).click();
  await bild('6-handy-rolle', kunde);
  await beobachter.getByRole('button', { name: /Apologises/ }).click();
  await beobachter.getByRole('button', { name: /concrete solution/ }).click();
  await beobachter.getByPlaceholder('Ein Tipp für die Gruppe', { exact: false }).fill('Say sorry earlier.');
  await bild('7-handy-beobachtung', beobachter);
  await beobachter.getByRole('button', { name: 'Beobachtung senden' }).click();
  await beobachter.getByText('Angekommen.').waitFor();
  await p.clock.runFor(5000);
  await tafel.getByText('1 Beobachtung eingegangen').waitFor({ timeout: 15000 });
  await tafel.locator('[data-test=karten-aufdecken]').click();
  await tafel.getByText('Say sorry earlier.').waitFor();
  await tafel.getByText('1 ja · 1 teilweise · 0 nein', { exact: false }).waitFor();
  await tafel.getByText('delivery tomorrow with 10 % off', { exact: false }).waitFor();
  await bild('8-tafel-aufgedeckt');
  await kunde.getByRole('heading', { name: 'Aufgedeckt' }).waitFor({ timeout: 15000 });
  await bild('9-handy-aufgedeckt', kunde);
  await tafel.locator('[data-test=rollen-tauschen]').click();
  await kunde.waitForFunction(() => document.querySelector('.partner h2')?.textContent !== 'Customer', null, { timeout: 15000 });
  assert.equal(await kunde.locator('.partner h2').count(), 1);
  await tafel.locator('[data-test=karten-aufdecken]').click();
  await tafel.getByRole('heading', { name: 'Customer' }).waitFor();
  await bild('10-tafel-zweite-runde');
  assert.deepEqual(fehler, []);
  console.log('Partnerkarten-Abnahme ok');
} finally { await browser.close(); dienst.kill(); app.close(); }
