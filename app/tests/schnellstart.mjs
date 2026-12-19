// Browserabnahme Schnellstart ohne Klasse (E252): Seite, Namen einfügen, Meldung ohne Namen; ohne Abgleich-Dienst.
// Aufruf: npm run build && node tests/schnellstart.mjs (LEO_BILDER=Ordner für Bilder)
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
  p.on('pageerror', e => fehler.push(e.message));
  const knopf = (el, name) => el.getByRole('button',{name,exact:true});
  const klick = (el, name) => knopf(el,name).click();
  await p.goto(BASIS);
  await p.getByText('Ich habe eine L.E.O.-Datei').click();
  await p.locator('input[type=file]').setInputFiles(SICHERUNG);
  await p.locator('input[type=password]').first().fill(PW);
  await p.getByRole('button',{name:/Einspielen und starten/}).click();
  await p.locator('input[type=password]').nth(1).fill(PW);
  await p.getByRole('button',{name:/Einspielen und starten/}).click();
  await p.getByRole('button',{name:'Später'}).click({timeout:5000}).catch(() => {});


  const geh = (u) => p.evaluate((x) => { const a = document.createElement('a'); a.href = x; document.body.append(a); a.click(); }, u);
  await geh('/planung?reiter=interaktiv');
  await p.getByRole('heading',{name:'Neu vorbereiten'}).waitFor();
  await p.locator('[data-test=jetzt-starten]').click();
  await p.getByRole('heading',{name:'Wer macht mit?'}).waitFor();
  await p.locator('[data-test=schnell-namen]').fill('Anna Muster\nMuster, Ben\nAnna Müller\n');
  await p.getByText('3 Namen erkannt').waitFor();
  assert.equal(await p.locator('[data-test=schnell-titel]').count(), 1);
  if (BILDER) await p.screenshot({path:path.join(BILDER,'schnellstart-pc.png')});
  assert.deepEqual(fehler, []);
  console.log('Schnellstart-Abnahme ok');
} finally { await browser.close(); }
