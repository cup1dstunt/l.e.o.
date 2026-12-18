// Browserabnahme Hilfe-Fragezeichen (Phase 2): Tipp, Tastatur, Escape, Fokusrückgabe in Sammlung und Editor.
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
// Der Browser liest den geprüften Build lokal. Die Probe braucht weder Netz noch Abgleich-Dienst.


const browser = await chromium.launch(process.env.LEO_CHROMIUM ? {executablePath:process.env.LEO_CHROMIUM} : {});
try {
  const p = await browser.newPage({viewport:{width:1440,height:960},serviceWorkers:'block'});
  await p.clock.install({ time: new Date('2026-12-14T08:05:00') }); // Montag früh: erste Stunden der Woche
  await p.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== BASIS || url.pathname.startsWith('/abgleich/')) return route.fulfill({status:503,body:'{}'});
    const name = decodeURIComponent(url.pathname).slice(1);
    const file = path.resolve(BUILD, name);
    if (!file.startsWith(BUILD+path.sep) && file !== BUILD) return route.abort();
    const quelle = existsSync(file) && statSync(file).isFile() ? file : path.join(BUILD,'index.html');
    return route.fulfill({contentType:TYP[path.extname(quelle)] ?? 'application/octet-stream',body:readFileSync(quelle)});
  });

  const fehler = [];
  p.on('pageerror', e => fehler.push(e.message)); p.on('console', m => m.type()==='error' && console.log('console:', m.text()));
  const geh = (u) => p.evaluate((x) => { const a = document.createElement('a'); a.href = x; document.body.append(a); a.click(); }, u);
  const daten = JSON.parse(readFileSync(SICHERUNG, 'utf8'));
  await p.goto(BASIS);
  await p.getByText('Ich habe eine L.E.O.-Datei').click();
  await p.locator('input[type=file]').setInputFiles({ name: 'fantasie.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(daten)) });
  await p.locator('input[type=password]').first().fill(PW);
  await p.getByRole('button',{name:/Einspielen und starten/}).click();
  await p.locator('input[type=password]').nth(1).fill(PW);
  await p.getByRole('button',{name:/Einspielen und starten/}).click();
  await p.getByRole('button',{name:'Später'}).click({timeout:5000}).catch(() => {});
  await geh('/planung?reiter=interaktiv');
  const kacheln = p.locator('.direkt .kwrap');
  await kacheln.first().waitFor();
  const n = await kacheln.count();
  const mitFrage = await p.locator('.direkt .kfrage button').count();
  console.log('Kacheln', n, 'mit Fragezeichen', mitFrage);
  assert.ok(mitFrage >= 25, 'Fragezeichen an den Formatkacheln');
  // Tipp öffnet, Escape schließt, Fokus kehrt zurück
  const q = p.locator('.direkt .kfrage button[aria-label="Hilfe zu Galerie"]');
  const gb = await q.boundingBox();
  assert.ok(gb.width >= 28 && gb.height >= 28, 'Tippfläche');
  await q.click();
  const dlg = p.getByRole('dialog', { name: 'Galerie' });
  await dlg.waitFor();
  assert.ok(await dlg.getByText('Bis zur Freigabe sieht niemand').count() === 1, 'Galerie-Erklärung');
  if (BILDER) await p.screenshot({path:path.join(BILDER,'hilfe-pc.png')});
  await p.keyboard.press('Escape');
  await dlg.waitFor({state:'detached'});
  assert.equal(await p.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'Hilfe zu Galerie', 'Fokus zurück');
  // Tastatur: Enter öffnet, Tab bleibt in der Karte
  await p.keyboard.press('Enter');
  await dlg.waitFor();
  for (let i = 0; i < 4; i++) await p.keyboard.press('Tab');
  assert.equal(await dlg.evaluate((e) => e.contains(document.activeElement)), true, 'Fokus bleibt in der Karte');
  await p.mouse.click(1430, 500);
  await dlg.waitFor({state:'detached'});
  // Handy
  await p.setViewportSize({ width: 390, height: 844 });
  await q.scrollIntoViewIfNeeded();
  await q.click();
  await dlg.waitFor();
  const kb = await p.locator('.hkarte').boundingBox();
  assert.ok(kb.width <= 390 && kb.x >= 0, 'Karte passt auf das Handy');
  if (BILDER) await p.screenshot({path:path.join(BILDER,'hilfe-handy.png')});
  await p.keyboard.press('Escape');
  // Editor: Fragezeichen neben jedem Format
  await p.setViewportSize({ width: 1440, height: 960 });
  await p.locator('#neu').getByRole('button',{name:/^Umfrage/}).click();
  const ed = p.locator('.editor');
  const liste = ed.locator('[data-test=format-liste]');
  await liste.waitFor();
  assert.equal(await liste.evaluate((e) => e.open), false, '„+ Weiteres Format hinzufügen“ ist eingeklappt');
  assert.equal(await ed.locator('.chipmit .hk:visible').count(), 0, 'eingeklappt: keine Formatknöpfe sichtbar');
  await liste.locator('summary').click();
  const offen = await ed.locator('.chipmit .hk:visible').count();
  console.log('Editor-Fragezeichen (aufgeklappt)', offen);
  assert.ok(offen >= 25, 'Fragezeichen im Editor');
  await ed.locator('.chipmit .chip', { hasText: 'Ja / Nein' }).click();
  assert.equal(await liste.evaluate((e) => e.open), false, 'nach der Wahl wieder zu');
  assert.equal(await ed.locator('li[data-frage]').count(), 2, 'zweiter Schritt angelegt');
  assert.equal(fehler.length, 0, fehler.join(' | '));
  console.log('Hilfe-Fragezeichen: ok');
} finally { await browser.close(); }
