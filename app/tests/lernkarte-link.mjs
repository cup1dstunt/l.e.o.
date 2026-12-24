// Browserabnahme E279: Lehrkraft verschickt die Lernlandkarte als Link, Schüler hakt ab, ändert, der Klassenstand kommt an.
// Aufruf: npm run lernkarte-link   (Bilder: LEO_BILDER=/pfad)
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFileSync, existsSync, statSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const hier = path.dirname(fileURLToPath(import.meta.url));
const BUILD = path.join(hier, '..', 'build-test');
const SICHERUNG = path.join(hier, '..', '..', 'docs', 'testfaelle', 'fantasie-sicherung.json');
const PW = 'rundgang-1234';
const EINLADUNG = 'einladung-test';
const BILDER = process.env.LEO_BILDER;
if (!existsSync(path.join(BUILD, 'index.html'))) { console.error('Erst npm run lernkarte-link ausführen (baut mit Testhaken)'); process.exit(1); }
if (BILDER) mkdirSync(BILDER, { recursive: true });
const ordner = mkdtempSync(path.join(tmpdir(), 'leo-karte-'));
process.env.ABGLEICH_DATEN = ordner;
process.env.LEO_EINLADUNG = EINLADUNG;
const { dienst } = await import('../abgleich/server.mjs');
const abgleich = dienst().listen(0, '127.0.0.1');
await new Promise((r) => abgleich.once('listening', r));
const TYP = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => {
  const p = decodeURIComponent((q.url ?? '/').split('?')[0]);
  if (p.startsWith('/abgleich/')) {
    const weiter = http.request({ host: '127.0.0.1', port: abgleich.address().port, path: q.url, method: q.method, headers: q.headers }, (a) => { r.writeHead(a.statusCode ?? 502, a.headers); a.pipe(r); });
    weiter.on('error', () => { r.writeHead(502); r.end(); });
    return q.pipe(weiter);
  }
  let f = path.join(BUILD, p);
  if (p === '/e' || p === '/e/') f = path.join(BUILD, 'e', 'index.html');
  if (!f.startsWith(BUILD) || !existsSync(f) || statSync(f).isDirectory()) {
    if (p.startsWith('/_app/') || p.includes('.')) { r.writeHead(404); return r.end(); }
    f = path.join(BUILD, 'index.html');
  }
  r.writeHead(200, { 'content-type': TYP[path.extname(f)] ?? 'application/octet-stream', date: new Date().toUTCString() });
  r.end(readFileSync(f));
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const BASIS = `http://127.0.0.1:${server.address().port}`;

const daten = JSON.parse(readFileSync(SICHERUNG, 'utf8'));
const kurs = daten.kurse.find((k) => k.id === 'f-fos11w') ?? daten.kurse[0];
kurs.reihen = [{ id: 'r-test', titel: 'Job application', bloecke: 6 }];
daten.einstellungen.module = { ...daten.einstellungen.module, planung: true, lernlandkarte: true, kannliste: true };

const browser = await chromium.launch(process.env.LEO_CHROMIUM ? { executablePath: process.env.LEO_CHROMIUM } : {});
const fehler = [];
async function seite(viewport) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: BILDER ? 2 : 1, serviceWorkers: 'block' });
  await ctx.route(/\/WebUntis\/|openholidaysapi|\/ferien\//, (r) => r.fulfill({ status: 503, body: '{}' }));
  const p = await ctx.newPage();
  p.on('pageerror', (e) => fehler.push(e.message));
  return p;
}
const bild = async (p, n) => {
  await p.waitForTimeout(250);
  const [breit, fenster] = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  assert.ok(breit <= fenster + 2, `${n}: ${breit - fenster} px zu breit`);
  if (BILDER) await p.screenshot({ path: path.join(BILDER, `${n}.png`) });
};
const geh = (p, u) => p.evaluate((x) => { const a = document.createElement('a'); a.href = x; document.body.append(a); a.click(); }, u);

try {
  const lk = await seite({ width: 390, height: 844 });
  await lk.goto(BASIS + '/');
  await lk.getByText('Ich habe eine L.E.O.-Datei').click();
  await lk.locator('input[type=file]').setInputFiles({ name: 'fantasie.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(daten)) });
  await lk.locator('input[type=password]').first().fill(PW);
  await lk.getByRole('button', { name: /Einspielen und starten/ }).click();
  await lk.locator('input[type=password]').nth(1).fill(PW);
  await lk.getByRole('button', { name: /Einspielen und starten/ }).click();
  await lk.getByRole('button', { name: 'Später' }).click({ timeout: 5000 }).catch(() => {});

  // Mit dem eigenen Server verbinden
  await geh(lk, '/mehr#daten');
  const teil = lk.locator('#teil-daten');
  await teil.getByRole('radio', { name: /Über meinen Server/ }).click();
  await teil.getByLabel(/Benutzername/).fill('lehrkraft');
  await teil.getByLabel(/L\.E\.O\.-Passwort/).fill(PW);
  await teil.getByRole('button', { name: /^Verbinden$/ }).click();
  await teil.getByLabel(/Einladungscode/).fill(EINLADUNG);
  await teil.getByRole('button', { name: /Konto anlegen und verbinden/ }).click();
  await lk.waitForFunction(() => window.__leo.abgleich.verbunden && !window.__leo.abgleich.laeuft && window.__leo.abgleich.zuletzt, null, { timeout: 30000 });

  // Karte mit einer Station und einem Punkt
  await geh(lk, `/planung/${kurs.id}`);
  await lk.locator('[data-test=reihe-lernkarte]').first().click();
  await lk.locator('[data-test=karte-titel]').waitFor();
  await lk.locator('[data-test=station-neu]').first().click();
  await lk.locator('[data-test=station-name]').fill('Read a job ad');
  await lk.locator('[data-test=punkt-neu]').fill('die Anforderungen einer Anzeige finden');
  await lk.locator('[data-test=punkt-neu]').press('Enter');
  await lk.getByRole('button', { name: 'Fertig' }).click();
  const kartenPfad = await lk.evaluate(() => location.pathname + location.search);

  // Links erstellen
  await lk.locator('[data-test=karte-link]').click();
  await lk.getByRole('button', { name: 'Links erstellen' }).click();
  await lk.getByRole('button', { name: 'Antworten holen' }).waitFor();
  const link = await lk.evaluate((id) => {
    const k = window.__leo.app.d.kurse.find((x) => x.id === id);
    const r = k.kannListen.find((x) => x.runde?.karte).runde;
    const l = Object.values(r.links)[0];
    return `${r.basis}/e/#${l.token}~${l.eigen}`;
  }, kurs.id);
  await bild(lk, 'lehrkraft-1-links');

  // Schüler hakt auf dem Handy ab
  const s = await seite({ width: 390, height: 844 });
  await s.goto(link);
  await s.getByRole('button', { name: 'Read a job ad' }).first().click();
  await s.getByRole('button', { name: 'teilweise' }).click();
  await s.getByRole('button', { name: 'Fertig' }).click();
  await s.getByText(/Gespeichert/).waitFor();
  assert.ok(!(await s.url()).includes('~'), 'Schlüssel bleibt nicht in der Adresszeile');
  await bild(s, 'schueler-1-strasse');
  // … und ändert es später auf einem anderen Gerät: die Kreuze sind wieder da
  const s2 = await seite({ width: 390, height: 844 });
  await s2.goto(link);
  await s2.getByRole('button', { name: 'Read a job ad' }).first().click();
  assert.equal(await s2.getByRole('button', { name: 'teilweise' }).getAttribute('aria-pressed'), 'true');
  await s2.getByRole('button', { name: 'sicher' }).click();
  await bild(s2, 'schueler-2-station');
  await s2.getByRole('button', { name: 'Fertig' }).click();
  await s2.getByText(/Gespeichert/).waitFor();
  // Link ohne Schlüssel: nichts überschreiben
  const s3 = await seite({ width: 390, height: 844 });
  await s3.goto(link.split('~')[0]);
  await s3.getByText('Link unvollständig').waitFor();

  await lk.getByRole('button', { name: 'Antworten holen' }).click();
  await lk.getByText('✓ abgehakt').waitFor();
  await geh(lk, kartenPfad);
  await lk.getByText(/Klasse 100 % sicher/).first().waitFor();
  await bild(lk, 'lehrkraft-2-stand');
  assert.deepEqual(fehler, []);
  console.log('lernkarte-link (Browser) ok');
} finally {
  await browser.close();
  server.close();
  abgleich.close();
  rmSync(ordner, { recursive: true, force: true });
}
