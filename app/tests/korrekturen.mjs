// Browserabnahme der Korrekturen vor der Einführung (E256): Schnellnotiz-Entwurf, Rundgang, Sichtschutz auf Gesprächsblatt und
// Notenstand, Tippflächen am Touchgerät. Aufruf: npm run build && node tests/korrekturen.mjs (LEO_BILDER=Ordner für Bilder)
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const hier = path.dirname(fileURLToPath(import.meta.url));
const BUILD = path.join(hier, '..', 'build');
const SICHERUNG = path.join(hier, '..', '..', 'docs', 'testfaelle', 'fantasie-sicherung.json');
const PW = 'rundgang-1234';
const BILDER = process.env.LEO_BILDER;
if (!existsSync(path.join(BUILD, 'index.html'))) { console.error('Erst npm run build ausführen'); process.exit(1); }
if (BILDER) mkdirSync(BILDER, { recursive: true });
const TYP = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const BASIS = 'https://leo.test';

const browser = await chromium.launch(process.env.LEO_CHROMIUM ? { executablePath: process.env.LEO_CHROMIUM } : {});
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', hasTouch: true, isMobile: true });
  p.setDefaultTimeout(10_000);
  await p.clock.install({ time: new Date('2026-12-14T08:05:00') });
  await p.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== BASIS || url.pathname.startsWith('/abgleich/')) return route.fulfill({ status: 503, body: '{}' });
    const file = path.resolve(BUILD, decodeURIComponent(url.pathname).slice(1));
    if (!file.startsWith(BUILD + path.sep) && file !== BUILD) return route.abort();
    const quelle = existsSync(file) && statSync(file).isFile() ? file : path.join(BUILD, 'index.html');
    return route.fulfill({ contentType: TYP[path.extname(quelle)] ?? 'application/octet-stream', body: readFileSync(quelle) });
  });
  const fehler = [];
  p.on('pageerror', (e) => fehler.push(e.message));
  const geh = (u) => p.evaluate((x) => { const a = document.createElement('a'); a.href = x; document.body.append(a); a.click(); a.remove(); }, u);
  const bild = (n) => (BILDER ? p.screenshot({ path: path.join(BILDER, `${n}.png`) }) : null);

  await p.goto(BASIS);
  await p.getByText('Ich habe eine L.E.O.-Datei').click();
  await p.locator('input[type=file]').setInputFiles(SICHERUNG);
  await p.locator('input[type=password]').first().fill(PW);
  await p.getByRole('button', { name: /Einspielen und starten/ }).click();
  await p.locator('input[type=password]').nth(1).fill(PW);
  await p.getByRole('button', { name: /Einspielen und starten/ }).click();

  // Rundgang: Tipp auf die hervorgehobene Stelle geht weiter, daneben beendet
  const tour = p.locator('.tour');
  if (!(await tour.waitFor({ timeout: 4000 }).then(() => true, () => false))) await geh('/?rundgang=1');
  await tour.waitFor();
  await p.locator('.blase').getByRole('button', { name: 'Weiter' }).click();
  await p.locator('.loch').waitFor();
  await p.waitForTimeout(400);
  const titel = () => p.locator('#tour-titel').innerText();
  const vorher = await titel();
  const loch = await p.locator('.loch').boundingBox();
  await p.touchscreen.tap(loch.x + loch.width / 2, Math.min(loch.y + loch.height / 2, 830));
  await p.waitForFunction((v) => { const t = document.querySelector('#tour-titel')?.textContent; return t && t !== v; }, vorher);
  assert.equal(await tour.count(), 1, 'Rundgang läuft weiter');
  assert.equal(new URL(p.url()).pathname, '/', 'Tipp öffnet nicht die Kachel');
  await p.waitForTimeout(400);
  await bild('rundgang');
  await p.keyboard.press('Escape');
  await tour.waitFor({ state: 'detached' });

  // Hinweisleiste (vom beendeten Rundgang) mit 44 px
  const rueck = await p.locator('.leiste button').boundingBox();
  assert.ok(rueck.height >= 44, `Rückgängig ${rueck.height} px`);

  // Schnellnotiz: Tipp daneben und Esc behalten den Text, Abbrechen verwirft
  const knopf = p.locator('.schnellknopf'), feld = p.locator('.blatt textarea').first();
  await knopf.click();
  await feld.fill('Beamer in R 204 defekt');
  await p.touchscreen.tap(195, 20);
  await feld.waitFor({ state: 'detached' });
  assert.match(await knopf.innerText(), /Entwurf/);
  await bild('entwurf');
  await knopf.click();
  assert.equal(await feld.inputValue(), 'Beamer in R 204 defekt', 'Text nach Tipp daneben');
  await p.keyboard.press('Escape');
  await feld.waitFor({ state: 'detached' });
  await knopf.click();
  assert.equal(await feld.inputValue(), 'Beamer in R 204 defekt', 'Text nach Esc');
  await p.getByRole('button', { name: 'Abbrechen' }).click();
  assert.match(await knopf.innerText(), /Notiz/);
  await knopf.click();
  assert.equal(await feld.inputValue(), '', 'Abbrechen verwirft');
  await p.keyboard.press('Escape');

  // Sichtschutz: alle Notenwerte verdeckt, Druck gesperrt
  const daten = JSON.parse(readFileSync(SICHERUNG, 'utf8'));
  const kurs = daten.kurse.find((k) => !k.archiviert && Object.keys(k.zellen).length);
  const sid = kurs.schueler[0];
  await p.evaluate(() => { window.__druck = 0; window.print = () => { window.__druck++; }; });
  for (const [ziel, werte] of [[`/gespraech/${sid}?kurs=${kurs.id}`, '.kacheln b, .tab td.r'], [`/notenstand/${kurs.id}?s=${sid}`, '.zettel td.w, .zettel .gesamt b, .zettel .einzeln']]) {
    await geh(ziel);
    await p.locator(werte).first().waitFor();
    const offen = () => p.locator(werte).evaluateAll((l) => l.filter((e) => ![e, ...e.querySelectorAll('*')].some((x) => getComputedStyle(x).filter.includes('blur'))).length);
    const n = await p.locator(werte).count();
    assert.equal(await offen(), n, 'ohne Sichtschutz lesbar');
    await p.keyboard.press('Alt+s');
    await p.waitForTimeout(300);
    assert.equal(await offen(), 0, `${ziel}: ${n} Werte verdeckt`);
    await bild(ziel.split('/')[1]);
    await p.getByRole('button', { name: /^Drucken/ }).click();
    await p.waitForTimeout(100);
    assert.equal(await p.evaluate(() => window.__druck), 0, 'kein Druck bei Sichtschutz');
    await p.keyboard.press('Alt+s');
    await p.waitForTimeout(300);
    await p.getByRole('button', { name: /^Drucken/ }).click();
    await p.waitForTimeout(100);
    assert.equal(await p.evaluate(() => { const x = window.__druck; window.__druck = 0; return x; }), 1, 'Druck ohne Sichtschutz');
  }

  // Mitmach-Chips: 44 px am Touchgerät
  await geh('/schnellstart');
  await p.locator('.arten .chip').first().waitFor();
  const klein = await p.locator('.arten .chip, .weitere .chip, .chip.runde').evaluateAll((l) => l.filter((e) => e.offsetParent && e.getBoundingClientRect().height < 44).length);
  assert.equal(klein, 0, 'Chips unter 44 px');

  assert.deepEqual(fehler, []);
  console.log('Korrekturen E256: Rundgang, Schnellnotiz, Sichtschutz, Tippflächen in Ordnung');
} finally { await browser.close(); }
