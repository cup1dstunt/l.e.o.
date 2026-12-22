// Browserabnahme Galerie-Bilder: vollständiger Weg in der gebauten App (build/) mit echtem Abgleich-Dienst.
// Lehrerin richtet ein, verbindet, bereitet eine Galerie mit Datei-Abgabe vor, hängt sie an eine Stunde und startet sie.
// Zwei Schülergeräte (390×844) wählen je einen Namen, laden ein wirklich lesbares JPEG bzw. PNG hoch, die Lehrkraft
// lädt beide Dateien herunter und vergleicht die Bytes. Außerdem: abgelehnte Datei täuscht keine Abgabe vor, zweite
// Gruppe kommt nicht an die erste Datei, nach Raumende ist kein Abruf möglich.
// Aufruf: npm run galeriebilder (baut vorher) oder node tests/galeriebilder.mjs nach npm run build.
import http from 'node:http';
import { readFileSync, existsSync, statSync, mkdtempSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const hier = path.dirname(fileURLToPath(import.meta.url));
const BUILD = path.join(hier, '..', 'build');
const SICHERUNG = path.join(hier, '..', '..', 'docs', 'testfaelle', 'fantasie-sicherung.json');
const JPG = new Uint8Array(readFileSync(path.join(hier, 'testbilder', 'klein.jpg')));
const PNG = new Uint8Array(readFileSync(path.join(hier, 'testbilder', 'klein.png')));
const BILDER = process.env.LEO_BILDER;
const PW = 'rundgang-1234';
const EINLADUNG = 'galerie-bilder-test-2026';
if (!existsSync(path.join(BUILD, 'index.html'))) { console.error('Erst npm run build ausführen'); process.exit(1); }
if (BILDER) mkdirSync(BILDER, { recursive: true });

// ---------- Abgleich-Dienst und gebaute App ausliefern ----------
const ordner = mkdtempSync(path.join(tmpdir(), 'leo-galerie-'));
process.env.ABGLEICH_DATEN = ordner;
process.env.LEO_EINLADUNG = EINLADUNG;
const { dienst } = await import('../abgleich/server.mjs');
const ab = dienst().listen(0, '127.0.0.1');
await new Promise((r) => ab.once('listening', r));
const TYP = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const web = http.createServer((q, r) => {
  const p = decodeURIComponent((q.url ?? '/').split('?')[0]);
  if (p.startsWith('/abgleich/')) {
    const w = http.request({ host: '127.0.0.1', port: ab.address().port, path: q.url, method: q.method, headers: q.headers }, (a) => { r.writeHead(a.statusCode ?? 502, a.headers); a.pipe(r); });
    w.on('error', () => { r.writeHead(502); r.end(); });
    return q.pipe(w);
  }
  let f = path.join(BUILD, p);
  if (p.endsWith('/')) f = path.join(f, 'index.html');
  if (!f.startsWith(BUILD + path.sep) || !existsSync(f) || statSync(f).isDirectory()) {
    if (p.startsWith('/_app/') || (p.includes('.') && !p.startsWith('/m/'))) { r.writeHead(404); return r.end(); }
    f = path.join(BUILD, 'index.html');
  }
  r.writeHead(200, { 'content-type': TYP[path.extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
  r.end(readFileSync(f));
}).listen(0, '127.0.0.1');
await new Promise((r) => web.once('listening', r));
const BASIS = `http://127.0.0.1:${web.address().port}`;

let fehler = 0;
const pruefe = (name, ja, info = '') => { if (!ja) { fehler++; console.log(`FEHLER ${name} ${info}`); } };
const warteAuf = async (bed, ms = 20000) => { const bis = Date.now() + ms; while (Date.now() < bis) { if (await bed()) return true; await new Promise((r) => setTimeout(r, 250)); } return false; };
const browser = await chromium.launch(process.env.LEO_CHROMIUM ? { executablePath: process.env.LEO_CHROMIUM } : {});
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 960 }, serviceWorkers: 'block' });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASIS });
  await ctx.route(/\/WebUntis\/|openholidaysapi|\/ferien\//, (r) => r.fulfill({ status: 503, body: '{}' }));
  const p = await ctx.newPage();
  await p.clock.install({ time: new Date('2026-12-14T08:05:00') }); // Montag früh: feste Zeit, sonst hängt der Test an Ferien und Wochenenden (an der Stunde hängen braucht kommende Stunden)
  const seitenfehler = [];
  p.on('pageerror', (e) => seitenfehler.push('Lehrer: ' + e.message.split('\n')[0]));
  let token = '';
  ctx.on('request', (req) => {
    const h = req.headers();
    if (req.url().startsWith(BASIS + '/abgleich/') && h.authorization?.startsWith('Bearer ')) token = h.authorization.slice(7);
  });
  const bild = async (n) => { if (BILDER) await p.screenshot({ path: path.join(BILDER, n), fullPage: true }); };

  // ---------- 1. Lehrerin: Sicherung einspielen und verbinden ----------
  await p.goto(BASIS + '/');
  await p.getByText('Ich habe eine L.E.O.-Datei').click();
  await p.locator('input[type=file]').setInputFiles(SICHERUNG);
  await p.locator('input[type=password]').first().fill(PW);
  await p.getByRole('button', { name: /Einspielen und starten/ }).click();
  await p.locator('input[type=password]').nth(1).fill(PW, { timeout: 5000 });
  await p.getByRole('button', { name: /Einspielen und starten/ }).click();
  await p.getByRole('button', { name: 'Später' }).click({ timeout: 4000 }).catch(() => {});
  await p.goto(BASIS + '/mehr#daten');
  const karte = p.locator('#teil-daten');
  await karte.getByRole('radio', { name: /Über meinen Server/ }).click();
  await karte.getByLabel(/Benutzername/).fill('lehrkraft');
  await karte.getByLabel(/L\.E\.O\.-Passwort/).fill(PW);
  await karte.getByRole('button', { name: /^Verbinden$/ }).click();
  await karte.getByLabel(/Einladungscode/).waitFor({ timeout: 15000 });
  await karte.getByLabel(/Einladungscode/).fill(EINLADUNG);
  await karte.getByRole('button', { name: /Konto anlegen und verbinden/ }).click();
  await p.getByText(/Verbunden als/).waitFor({ timeout: 30000 });
  await p.waitForTimeout(1000);
  pruefe('Konto verbunden', !!token);

  // ---------- 2. Galerie mit Datei-Abgabe vorbereiten und an eine Stunde hängen ----------
  await p.goto(BASIS + '/planung?reiter=interaktiv');
  const direkt = p.locator('#neu .direkt');
  await direkt.waitFor({ timeout: 15000 });
  await direkt.getByRole('button', { name: /^Galerie/ }).click();
  await p.getByRole('heading', { name: 'Galerie erstellen' }).waitFor();
  const editor = p.locator('.editor');
  const auftrag = 'Plakat oder Screenshot abgeben';
  await editor.getByLabel('Arbeitsauftrag für die Gruppen').fill(auftrag);
  await editor.getByLabel('Abgabe pro Gruppe').selectOption('datei');
  const edText = await editor.innerText();
  pruefe('Hinweis nennt ODP, DOCX, JPG und PNG', /PDF, PowerPoint \(\.pptx\), ODP, Word \(\.docx\), JPG oder PNG/.test(edText));
  pruefe('Hinweis nennt Metadaten', /Dateien werden unverändert gesendet, Metadaten können enthalten sein/.test(edText));
  await editor.getByRole('button', { name: 'Galerie speichern' }).click();
  const kachel = p.locator('article.kachel', { hasText: auftrag });
  await kachel.waitFor();
  await bild('1-galerie-vorbereitet.png');
  await kachel.getByRole('button', { name: 'An Stunde hängen' }).click();
  const stundeKnopf = kachel.locator('.stunden .pille').first();
  await stundeKnopf.waitFor();
  const stundeText = (await stundeKnopf.innerText()).trim();
  await stundeKnopf.click();
  await kachel.getByText(/geplant /).waitFor();
  // Auf den abgeschlossenen Speichervorgang warten: Der Test löste das harte Neuladen im Nachmessen
  // 162 ms nach dem Klick aus, also vor dem 300-ms-Speichertakt. Der unawaited pagehide-Speichervorgang
  // konnte beim Neuladen abbrechen; der Test prüfte bisher nur den sofortigen UI-Text „geplant“.
  await p.locator('.stand[aria-label*="Die letzte Eingabe"]').waitFor({ timeout: 1500 }).catch(() => {});
  await p.locator('.stand[aria-label^="Alles ist auf diesem Gerät gespeichert"]').waitFor({ timeout: 15000 });
  await p.getByRole('navigation', { name: 'Ansicht' }).getByRole('button', { name: /^Vorbereitung/ }).click();
  const raster = p.locator('.raster');
  await raster.waitFor();
  const angehaengt = raster.locator('button.st', { hasText: '▶ 1' }).first();
  await angehaengt.waitFor({ timeout: 10000 });
  await angehaengt.click();
  const ganz = p.locator('a.ganz');
  await ganz.waitFor();
  const planUrl = new URL(await ganz.getAttribute('href'), BASIS);
  const kursId = planUrl.pathname.split('/').pop();
  const schluessel = planUrl.searchParams.get('stunde') ?? '';
  const datum = schluessel.slice(0, 10);
  const beginn = /(\d{2}:\d{2})/.exec(stundeText)?.[1] ?? '08:00';
  pruefe('Stunde gefunden', /^\d{4}-\d{2}-\d{2}$/.test(datum), `${stundeText} / ${planUrl.pathname}${planUrl.search}`);

  // ---------- 3. Live-Stunde: vorbereitete Galerie starten ----------
  await p.goto(`${BASIS}/stunde/${kursId}?datum=${datum}&beginn=${encodeURIComponent(beginn)}`);
  const startKnopf = p.locator('[data-test=vorbereitet-start]').first();
  await startKnopf.waitFor({ timeout: 15000 });
  await startKnopf.click();
  const tafel = p.locator('.beamer[aria-label="Tafel-Ansicht"]');
  await tafel.waitFor({ timeout: 15000 });
  await tafel.locator('header button', { hasText: 'Beenden' }).click();
  const ende = p.locator('.ende');
  await ende.waitFor();
  await ende.locator('button', { hasText: 'Zurück' }).click();
  await tafel.waitFor({ state: 'detached' });
  // Mitmachen-Karte öffnen (das Werkzeug ist nach dem Beenden zugeklappt)
  await p.locator('button.wk', { hasText: 'Mitmachen' }).first().click();
  const mit = p.locator('section.mit');
  await mit.waitFor();
  await p.getByRole('button', { name: 'Link kopieren' }).click();
  const link = (await p.evaluate(() => navigator.clipboard.readText())).trim();
  pruefe('Mitmach-Link kopiert', /\/m\/#[0-9a-f]{16}\.[A-Za-z0-9_-]+$/.test(link), link);
  const raumId = link.split('#')[1].split('.')[0];
  await bild('2-live-mitmachen.png');

  // ---------- 4. Zwei Schülergeräte ----------
  async function schueler(name, platz) {
    const sc = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const s = await sc.newPage();
    s.on('pageerror', (e) => seitenfehler.push(name + ': ' + e.message.split('\n')[0]));
    await s.goto(link);
    const namen = s.locator('.namen button');
    await namen.first().waitFor({ timeout: 15000 });
    const gewaehlt = (await namen.nth(platz).innerText()).trim();
    await namen.nth(platz).click();
    await s.getByRole('button', { name: 'Abschicken' }).waitFor({ timeout: 15000 });
    return { s, sc, gewaehlt };
  }
  const g1 = await schueler('Gruppe 1', 0);
  const g2 = await schueler('Gruppe 2', 1);

  // Die Testdateien sind wirklich lesbare Bilder (2×2 Pixel), nicht nur gültige Kopfbytes.
  const lesbar = await g1.s.evaluate(async ({ jpg, png }) => {
    const mach = async (b64, typ) => {
      const bin = atob(b64); const b = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
      const bild = await createImageBitmap(new Blob([b], { type: typ }));
      const r = { breite: bild.width, hoehe: bild.height }; bild.close(); return r;
    };
    return { jpg: await mach(jpg, 'image/jpeg'), png: await mach(png, 'image/png') };
  }, { jpg: Buffer.from(JPG).toString('base64'), png: Buffer.from(PNG).toString('base64') });
  pruefe('Testbilder im Browser lesbar', lesbar.jpg.breite === 2 && lesbar.jpg.hoehe === 2 && lesbar.png.breite === 2 && lesbar.png.hoehe === 2, JSON.stringify(lesbar));

  // Hinweis und Dateifilter auf der Schülerseite
  const hinweis = await g1.s.locator('main').innerText();
  pruefe('Schülerhinweis Formate', /PDF, PPTX, ODP, DOCX, JPG oder PNG bis 10 MB/.test(hinweis));
  pruefe('Schülerhinweis Metadaten', /Dateien werden unverändert gesendet, Metadaten können enthalten sein/.test(hinweis));
  pruefe('Dateifilter', (await g1.s.locator('input[type=file]').getAttribute('accept')) === '.pdf,.pptx,.odp,.docx,.jpg,.jpeg,.png');
  pruefe('Barrierefreie Beschriftung', (await g1.s.locator('input[type=file]').getAttribute('aria-label')) === 'PDF, PowerPoint, ODP, Word, JPG oder PNG auswählen');

  // Abgelehnte Datei: HTML als .jpg täuscht keine erfolgreiche Abgabe vor
  await g1.s.locator('input[type=file]').setInputFiles({ name: 'falsch.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('<!doctype html><p>kein Bild</p>') });
  await g1.s.locator('button.los').click();
  await g1.s.locator('section.fehler').waitFor({ timeout: 5000 });
  pruefe('Abgelehnte Datei: Fehlermeldung', /Bitte eine PDF-, PowerPoint- \(\.pptx\), ODP-, Word- \(\.docx\), JPG- oder PNG-Datei wählen/.test(await g1.s.locator('section.fehler').innerText()));
  pruefe('Abgelehnte Datei: kein Angekommen', !(await g1.s.getByText('Angekommen', { exact: true }).count()));
  await p.waitForTimeout(2200);
  pruefe('Abgelehnte Datei: keine Abgabe bei Lehrkraft', !(await mit.getByRole('button', { name: 'JPG herunterladen' }).count()));

  // Gültiges JPEG als .JPEG ohne MIME-Angabe (File.type bleibt leer, wie bei manchen Dateiauswahlen)
  await g1.s.locator('input[type=file]').evaluate((input, { name, data }) => {
    const bin = atob(data);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const dt = new DataTransfer();
    dt.items.add(new File([bytes], name, { type: '' }));
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, { name: 'Plakat.JPEG', data: Buffer.from(JPG).toString('base64') });
  const mime1 = await g1.s.locator('input[type=file]').evaluate((el) => el.files?.[0]?.type ?? null);
  pruefe('MIME fehlt wirklich', mime1 === '', String(mime1));
  await g1.s.locator('button.los').click();
  await g1.s.getByRole('heading', { name: 'Angekommen' }).waitFor({ timeout: 20000 });
  await bild('3-jpeg-angekommen.png');

  // Lehrkraft lädt JPEG herunter und vergleicht Bytes
  const jpgBtn = mit.getByRole('button', { name: 'JPG herunterladen' });
  await jpgBtn.waitFor({ timeout: 20000 });
  const [dl1] = await Promise.all([p.waitForEvent('download'), jpgBtn.click()]);
  const datei1 = readFileSync(await dl1.path());
  pruefe('JPEG Downloadname neutral', /^Galerie-\d+-Gruppe-\d+\.jpg$/.test(dl1.suggestedFilename()), dl1.suggestedFilename());
  pruefe('JPEG Bytes gleich', Buffer.compare(datei1, Buffer.from(JPG)) === 0);

  // Zweite Gruppe: gültiges PNG als .PNG
  await g2.s.locator('input[type=file]').setInputFiles({ name: 'Screenshot.PNG', mimeType: 'image/png', buffer: Buffer.from(PNG) });
  await g2.s.getByRole('button', { name: 'Abschicken' }).click();
  await g2.s.getByRole('heading', { name: 'Angekommen' }).waitFor({ timeout: 20000 });
  const pngBtn = mit.getByRole('button', { name: 'PNG herunterladen' });
  await pngBtn.waitFor({ timeout: 20000 });
  const [dl2] = await Promise.all([p.waitForEvent('download'), pngBtn.click()]);
  const datei2 = readFileSync(await dl2.path());
  pruefe('PNG Downloadname neutral', /^Galerie-\d+-Gruppe-\d+\.png$/.test(dl2.suggestedFilename()), dl2.suggestedFilename());
  pruefe('PNG Bytes gleich', Buffer.compare(datei2, Buffer.from(PNG)) === 0);
  await bild('4-lehrerin-downloads.png');

  // Zweite Gruppe darf erste Abgabe nicht abrufen (kein Lehrkraft-Konto)
  const holStatus = await g2.s.evaluate(async (id) => (await fetch('/abgleich/mit/galerie-holen', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, nr: 1, wer: 1 })
  })).status, raumId);
  pruefe('Zweite Gruppe kein Abruf', holStatus === 401, String(holStatus));

  // ---------- 5. Raum beenden: kein Download mehr ----------
  p.once('dialog', (d) => d.accept());
  await p.getByRole('button', { name: 'Beenden', exact: true }).click();
  await p.getByRole('button', { name: 'Ergebnisse entfernen' }).waitFor({ timeout: 15000 });
  pruefe('Nach Raumende: kein Download-Knopf', !(await mit.getByRole('button', { name: /herunterladen/ }).count()));
  const holNach = await fetch(BASIS + '/abgleich/mit/galerie-holen', { method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token },
    body: JSON.stringify({ id: raumId, nr: 1, wer: 1 }) });
  pruefe('Nach Raumende: Abruf 404', holNach.status === 404, String(holNach.status));
  const lageNach = await g1.s.evaluate(async (id) => (await fetch('/abgleich/mit/galerie-holen', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, nr: 1, wer: 1 })
  })).status, raumId);
  pruefe('Nach Raumende: Schülerabruf weiter gesperrt', lageNach === 401, String(lageNach));

  pruefe('Keine Programmfehler', seitenfehler.length === 0, seitenfehler.join(' | '));
  await g1.sc.close(); await g2.sc.close(); await ctx.close();
} finally {
  await browser.close();
  web.close(); ab.close();
  rmSync(ordner, { recursive: true, force: true });
}
if (fehler) { console.log(`galeriebilder: ${fehler} Fehler`); process.exit(1); }
console.log('galeriebilder: alle Prüfungen ok');
