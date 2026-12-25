// Browserabnahme E295: Lehrkraft verschickt Links zur Selbst- und Partnereinschätzung, Schüler schätzen ein, das Ergebnis steht bei der Gruppe.
// Aufruf: npm run partnereinschaetzung   (Bilder: LEO_BILDER=/pfad)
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
if (!existsSync(path.join(BUILD, 'index.html'))) { console.error('Erst npm run partnereinschaetzung ausführen (baut mit Testhaken)'); process.exit(1); }
if (BILDER) mkdirSync(BILDER, { recursive: true });
const ordner = mkdtempSync(path.join(tmpdir(), 'leo-peer-'));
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
const [a, b, c, d, e] = kurs.schueler;
const heute = new Date().toISOString().slice(0, 10);
kurs.projekte = [{ id: 'pr-test', titel: 'Podcast Nachhaltigkeit', von: heute, bis: heute, rasterId: 'pv-praesentation', zaehltAls: 'sl', gruppen: [
  { id: 'g1', name: 'G1', thema: 'Fast Fashion', mitglieder: [a, b, c], stufen: { 'p-vortrag': 3, 'p-beteiligung': 3 }, notizen: [] },
  { id: 'g2', name: 'G2', thema: '', mitglieder: [d, e], stufen: {}, notizen: [] }
] }];
daten.einstellungen.module = { ...daten.einstellungen.module, gruppenarbeit: true };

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

  // Links erstellen
  await geh(lk, `/gruppenarbeit/${kurs.id}?p=pr-test`);
  const karte = lk.locator('[data-test=peer]');
  await karte.getByRole('button', { name: /Selbst- und Partnereinschätzung/ }).click();
  await karte.getByRole('button', { name: 'Links für 5 erstellen' }).click();
  await karte.getByRole('button', { name: 'Antworten holen' }).waitFor();
  const links = await lk.evaluate(([id, ids]) => {
    const r = window.__leo.app.d.kurse.find((x) => x.id === id).projekte[0].peer;
    return ids.map((s) => `${r.basis}/e/#${r.links[s].token}~${r.links[s].eigen}`);
  }, [kurs.id, [a, b]]);
  await bild(lk, 'lehrkraft-1-links');

  async function einschaetzen(link, meine, andere, text, name) {
    const s = await seite({ width: 390, height: 844 });
    await s.goto(link);
    await s.getByRole('heading', { name: 'Du selbst' }).waitFor();
    assert.ok(!s.url().includes('~'), 'Schlüssel bleibt nicht in der Adresszeile');
    assert.equal(await s.getByRole('button', { name: 'Abschicken' }).isDisabled(), true);
    const gruppen = s.locator('.wahl');
    assert.equal(await gruppen.count(), 6); // 3 Personen × 2 Kriterien, nur die eigene Gruppe
    if (name) await bild(s, name);
    for (let i = 0; i < 6; i++) await gruppen.nth(i).getByRole('button').nth(4 - (i < 2 ? meine : andere)).click();
    await s.locator('textarea').fill(text);
    await s.getByRole('button', { name: 'Abschicken' }).click();
    await s.getByText('Danke!').waitFor();
    const nochmal = await seite({ width: 390, height: 844 });
    await nochmal.goto(link);
    await nochmal.getByText('Schon abgegeben').waitFor();
  }
  await einschaetzen(links[0], 4, 2, 'Ich habe das Skript geschrieben.', 'schueler-1-bogen');
  await einschaetzen(links[1], 3, 3, '');
  // Link ohne Gruppenschlüssel: keine Namen
  const ohne = await lk.evaluate(([id, sid]) => {
    const r = window.__leo.app.d.kurse.find((x) => x.id === id).projekte[0].peer;
    return `${r.basis}/e/#${r.links[sid].token}`;
  }, [kurs.id, c]);
  const s3 = await seite({ width: 390, height: 844 });
  await s3.goto(ohne);
  await s3.getByText('Link unvollständig').waitFor();

  await karte.getByRole('button', { name: 'Antworten holen' }).click();
  await karte.getByText('2 von 5 zurück').waitFor();
  const stand = lk.locator('[data-test=peerstand]').first();
  await stand.waitFor();
  await stand.locator('summary').click();
  await lk.getByText('Ich habe das Skript geschrieben.').waitFor();
  await stand.scrollIntoViewIfNeeded();
  await bild(lk, 'lehrkraft-2-stand');
  await lk.setViewportSize({ width: 1280, height: 900 });
  await stand.scrollIntoViewIfNeeded();
  await bild(lk, 'lehrkraft-3-pc');
  await karte.getByRole('button', { name: 'Runde beenden …' }).click();
  await karte.getByRole('button', { name: 'Ja, beenden' }).click();
  await karte.getByText('beendet', { exact: false }).first().waitFor();
  assert.deepEqual(fehler, []);
  console.log('partnereinschaetzung (Browser) ok');
} finally {
  await browser.close();
  server.close();
  abgleich.close();
  rmSync(ordner, { recursive: true, force: true });
}
