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
  // Testseite (E251)
  await geh('/mehr#module');
  await p.getByRole('button',{name:'Interaktiv und Methoden'}).click();
  assert.ok(await p.getByText(/Interaktiv und Methoden: \d+ Module an/).first().isVisible(), 'Schnellwahl bestätigt');
  await geh('/mehr/test');
  await p.getByRole('heading',{name:'Testseite'}).first().waitFor();
  await p.getByRole('button',{name:'Feedback-Knopf einschalten und öffnen'}).click();
  await p.locator('.fb-wurzel.fb-offen').waitFor({state:'attached',timeout:5000});
  console.log('Feedback-Fenster oder Knopf da');
  await p.keyboard.press('Escape');
  const erster = p.locator('article.punkt').first();
  assert.equal(await p.locator('article.punkt').count(), 4, 'erste Gruppe: Lehr-PC und drei Handy-Punkte');
  await erster.getByRole('button',{name:'Passt'}).click();
  await p.locator('article.punkt').nth(1).getByRole('button',{name:'Fehler'}).click();
  await p.locator('article.punkt').nth(1).locator('input.notiz').fill('kaputt');
  await p.locator('article.punkt').nth(1).locator('input.notiz').blur();
  assert.match(await p.locator('.karte .ftext').innerText(), /2 von \d+ erledigt · 1 passt · 1 Fehler/);
  if (BILDER) await p.screenshot({path:path.join(BILDER,'testseite-pc.png')});
  assert.deepEqual(fehler, [], 'keine Seitenfehler');
  console.log('Testseite ok');
} finally { await browser.close(); }
