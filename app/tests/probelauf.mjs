// Browserabnahme Probelauf (E230), Teil 1: Fragenfolge im Probelauf mit Tafel und Handy-Rahmen (/m/ im Probe-Modus),
// Klasse füllen, selbst antworten, bis zum Ende; nichts gespeichert. Teil 2 (eigenes Handy): tests/probehandy.mjs.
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
  const vorher = await p.locator('article.kachel').count();
  // Fragenfolge im Editor: Umfrage, Wortwolke, Meinungslinie; Ausprobieren ohne Speichern
  await p.locator('#neu').getByRole('button',{name:/^Umfrage/}).click();
  const ed = p.locator('.editor');
  await ed.getByLabel('Titel').fill('Probe Overtourism');
  await ed.locator('[data-test=fragetext]').fill('Wart ihr schon einmal in Venedig?');
  await ed.getByLabel('Antwort 1',{exact:true}).fill('ja');
  await ed.getByLabel('Antwort 2',{exact:true}).fill('nein');
  if (await ed.locator('[data-test=format-liste]:not([open]) summary').count()) await ed.locator('[data-test=format-liste] summary').click();
  await ed.getByRole('button',{name:'Wortwolke',exact:true}).click();
  await ed.locator('[data-test=fragetext]').fill('Ein Wort zu Overtourism');
  if (await ed.locator('[data-test=format-liste]:not([open]) summary').count()) await ed.locator('[data-test=format-liste] summary').click();
  await ed.getByRole('button',{name:'Meinungslinie',exact:true}).click();
  await ed.locator('[data-test=fragetext]').fill('Tourismus nützt allen.');
  await ed.locator('[data-test=folge-probe]').click();
  const pl = p.locator('[data-test=probelauf]');
  await pl.waitFor();
  const tafel = pl.locator('.tafel');
  const handy = p.frameLocator('iframe[title="Handy im Probelauf"]');
  // 1) Umfrage: Klasse füllen, dann selbst am Handy-Rahmen antippen
  await tafel.getByText('Wart ihr schon einmal in Venedig?').waitFor();
  await pl.locator('[data-test=klasse-fuellen]').click();
  await tafel.getByText(/25 Antworten/).waitFor();
  await handy.getByRole('button',{name:/nein/}).click();
  await handy.getByRole('button',{name:'Abschicken'}).click();
  await handy.getByText('Angekommen').waitFor();
  await tafel.getByText(/26 Antworten/).waitFor();
  if (BILDER) await p.screenshot({path:path.join(BILDER,'1-probelauf-umfrage.png')});
  // 2) Wortwolke: 25 Einsendungen, eigenes Wort erscheint
  await pl.locator('[data-test=probe-weiter]').click();
  await tafel.getByText('Ein Wort zu Overtourism').waitFor();
  await pl.locator('[data-test=klasse-fuellen]').click();
  await tafel.getByText(/25 Antworten/).waitFor();
  await handy.locator('input.feld').first().fill('Massentourismus');
  await handy.getByRole('button',{name:'Abschicken'}).click();
  await tafel.getByText(/Massentourismus/i).first().waitFor({timeout:6000});
  if (BILDER) await p.screenshot({path:path.join(BILDER,'2-probelauf-wortwolke.png')});
  // 3) Meinungslinie bis zum Ende
  await pl.locator('[data-test=probe-weiter]').click();
  await tafel.getByText('Tourismus nützt allen.').waitFor();
  await pl.locator('[data-test=klasse-fuellen]').click();
  await pl.locator('[data-test=zeit-ab]').click();
  await handy.getByText(/geschlossen/).waitFor({timeout:6000});
  await pl.getByRole('button',{name:'Probelauf beenden'}).click();
  await pl.waitFor({state:'detached'});
  // Escape im Probelauf schließt nur ihn, der Editor bleibt
  await ed.locator('[data-test=folge-probe]').click();
  await pl.waitFor();
  await p.keyboard.press('Escape');
  await pl.waitFor({state:'detached'});
  assert.equal(await ed.count(), 1, 'Editor bleibt nach Escape im Probelauf offen');
  await ed.getByRole('button',{name:'Abbrechen',exact:true}).click();
  await p.waitForTimeout(500);
  assert.equal(await p.locator('article.kachel').count(), vorher, 'Probelauf speichert nichts');
  // Quiz: Probespiel im Probelauf (wenn die Fantasie-Daten ein Quiz haben)
  const quizKachel = p.locator('article.kachel', { has: p.locator('.typ:not(.lesen):not(.folge)') }).first();
  let quizGeprueft = false;
  if (await quizKachel.count() && await quizKachel.locator('[data-test=ausprobieren]').count()) {
    await quizKachel.locator('[data-test=ausprobieren]').click();
    await pl.locator('[aria-label=Probespiel]').waitFor();
    await pl.getByRole('button',{name:'Schließen',exact:true}).click();
    await pl.waitFor({state:'detached'});
    quizGeprueft = true;
  }
  assert.deepEqual(fehler, []);
  console.log(`probelauf Teil 1: Fragenfolge (Umfrage, Wortwolke, Meinungslinie) mit Klasse füllen und eigenem Handy-Rahmen, Escape, nichts gespeichert${quizGeprueft ? ', Quiz-Probespiel' : ''}.`);
} finally {
  await browser.close();
}
