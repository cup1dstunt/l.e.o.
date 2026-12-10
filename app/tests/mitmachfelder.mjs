// Browserabnahme der beiden Mitmach-Aktivitäten in einer Live-Stunde.
import assert from 'node:assert/strict';

import { readFileSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const hier = path.dirname(fileURLToPath(import.meta.url));
const BUILD = path.join(hier, '..', 'build');
const SICHERUNG = path.join(hier, '..', '..', 'docs', 'testfaelle', 'fantasie-sicherung.json');
const PW = 'rundgang-1234';
if (!existsSync(path.join(BUILD, 'index.html'))) { console.error('Erst npm run build ausführen'); process.exit(1); }
const TYP = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const BASIS = 'https://leo.test';
// Der Browser liest den geprüften Build lokal. Die Probe braucht weder Netz noch Abgleich-Dienst.


const browser = await chromium.launch(process.env.LEO_CHROMIUM ? {executablePath:process.env.LEO_CHROMIUM} : {});
try {
  const p = await browser.newPage({viewport:{width:1440,height:960},serviceWorkers:'block'});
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
  p.setDefaultTimeout(6000);
  await p.goto(BASIS+'/stunde/f-fos11w?datum=2026-12-10&beginn=08:00');
  await p.getByRole('button',{name:/Mitmachen/}).first().click();
  async function art(name) {
    const btn=p.locator('.arten button,.weitere button').filter({hasText:new RegExp('^'+name+'$')});
    if(!await btn.isVisible()) await p.locator('.weitere summary').click();
    await btn.click();
  }
  await art('Zuordnen');
  await p.getByLabel('Frage',{exact:true}).fill('Sortiere die Wörter');
  await p.getByLabel('Kategorie 1',{exact:true}).fill('Rise');
  await p.getByLabel('Kategorie 2',{exact:true}).fill('Fall');
  await p.getByLabel('Begriff 1',{exact:true}).fill('climb');
  await p.getByLabel('Begriff 2',{exact:true}).fill('decline');
  await klick(p,'Für später merken');
  await art('Themenvergabe');
  await p.getByLabel('Frage',{exact:true}).fill('Perspektiven');
  await klick(p,'Liste einfügen');
  await p.getByLabel('Ein Thema pro Zeile').fill('A\nB\nC\nD');
  await klick(p,'Themen übernehmen');
  await klick(p,'3');
  assert.match(await p.locator('.entwurf aside').innerText(),/12 Plätze/);
  await klick(p,'Thema 2 entfernen');
  assert.match(await p.locator('.entwurf aside').innerText(),/9 Plätze/);
  await klick(p,'Rückgängig');
  assert.equal(await p.getByLabel('Thema 2',{exact:true}).inputValue(),'B');
  await klick(p,'Für später merken');
  const g=p.locator('details.gemerkt');await g.locator('summary').click();
  await g.getByRole('button',{name:/Sortiere die Wörter/}).click();
  assert.equal(await p.getByLabel('Kategorie 2',{exact:true}).inputValue(),'Fall');
  assert.equal(await p.getByLabel('Begriff 2',{exact:true}).inputValue(),'decline');
  assert.deepEqual(fehler,[]);
  console.log('Beide Aktivitäten über Live-Stunde geprüft, Vorlagen geladen, Platzsumme 12/9/12.');
} finally { await browser.close(); }
