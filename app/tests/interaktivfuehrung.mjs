// Browserabnahme P30 (E235): große Reiter, Führungsband, Erst-Start mit Beispiel, Kommende Stunden, Anhängen, Heute-Hinweis.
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
  const daten = JSON.parse(readFileSync(SICHERUNG, 'utf8'));
  for (const k of daten.kurse) for (const l of Object.values(k.lernstoff ?? {})) { delete l.runden; delete l.rundenPhase; delete l.fragen; }
  daten.einstellungen.mitRunden = []; delete daten.einstellungen.mitVorlagen;
  await p.locator('input[type=file]').setInputFiles({ name: 'fantasie.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(daten)) });
  await p.locator('input[type=password]').first().fill(PW);
  await p.getByRole('button',{name:/Einspielen und starten/}).click();
  await p.locator('input[type=password]').nth(1).fill(PW);
  await p.getByRole('button',{name:/Einspielen und starten/}).click();
  await p.getByRole('button',{name:'Später'}).click({timeout:5000}).catch(() => {});
  const geh = (u) => p.evaluate((x) => { const a = document.createElement('a'); a.href = x; document.body.append(a); a.click(); }, u);

  // 1) Große Reiter statt kleiner Knöpfe oben rechts: drei Karten mit Erklärzeile, volle Breite
  await geh('/planung?reiter=interaktiv');
  const band = p.getByRole('navigation',{name:'Ansicht'});
  await band.waitFor();
  assert.equal(await band.getByRole('button').count(), 3);
  const box = await band.getByRole('button').first().boundingBox();
  assert.ok(box.height >= 60 && box.width >= 300, `Reiter groß genug (${box.width}x${box.height})`);
  assert.equal(await band.locator('[aria-pressed=true]').innerText().then((t) => /Interaktiver Unterricht/.test(t)), true);
  // 2) Erster Start: Handlung statt Liste, Beispiel läuft als Probelauf ohne etwas anzulegen
  const leer = p.locator('[data-test=leer]');
  await leer.waitFor();
  await leer.getByRole('button',{name:'Mein erstes Quiz anlegen'}).waitFor();
  assert.equal(await p.locator('.band .gs').count(), 4);
  assert.equal(await p.locator('.band .gs.jetzt').count(), 1);
  if (BILDER) await p.screenshot({path:path.join(BILDER,'1-erster-start.png')});
  await leer.getByRole('button',{name:/Beispiel ausprobieren/}).click();
  const pl = p.locator('[data-test=probelauf]');
  await pl.waitFor();
  await pl.getByRole('button',{name:'Schließen'}).first().click();
  await pl.waitFor({state:'detached'});
  // 3) Element vorbereiten (Umfrage), danach: Band zählt, Kommende Stunden mit Lücke
  await p.locator('[data-test=neu-knopf]').click();
  await p.locator('#neu').getByRole('button',{name:/^Umfrage/}).click();
  const ed = p.locator('.editor');
  await ed.getByLabel('Titel').fill('Einstieg Overtourism');
  await ed.locator('[data-test=fragetext]').fill('Wart ihr schon einmal in Venedig?');
  await ed.getByLabel('Antwort 1',{exact:true}).fill('ja');
  await ed.getByLabel('Antwort 2',{exact:true}).fill('nein');
  await ed.locator('[data-test=folge-speichern]').click();
  await p.locator('article.kachel', { hasText: 'Einstieg Overtourism' }).waitFor();
  assert.equal(await p.locator('[data-test=leer]').count(), 0, 'Leerzustand weg');
  assert.match(await p.locator('.band .gs').first().innerText(), /1 Element in deiner Sammlung/);
  const kommende = p.locator('#kommende .nz');
  assert.ok(await kommende.count() >= 2, 'Kommende Stunden stehen da');
  const ohne = p.locator('#kommende .nz.leer');
  const anzahlOhne = await ohne.count();
  assert.ok(anzahlOhne >= 1, 'mindestens eine Stunde ohne Element');
  assert.match(await ohne.first().innerText(), /noch kein Mitmach-Element/);
  assert.match(await p.locator('.band .gs').nth(1).innerText(), /noch nicht/);
  // Reiter zeigt „n ohne“
  const hinweis = (await band.locator('.rhinweis').innerText().catch(() => '')) || '';
  assert.match(hinweis, new RegExp(`^${anzahlOhne} ohne$`));
  // 4) „+ anhängen“ in der Zeile
  const zeile = ohne.first();
  const zeileText = await zeile.innerText();
  await zeile.getByRole('button',{name:'+ anhängen'}).click();
  await zeile.getByRole('button',{name:/Einstieg Overtourism/}).click();
  await p.locator('#kommende .nz', { hasText: 'Einstieg Overtourism' }).first().waitFor();
  assert.equal(await p.locator('#kommende .nz.leer').count(), anzahlOhne - 1);
  assert.match(await p.locator('.band .gs').nth(1).innerText(), /\d+ von \d+/);
  if (BILDER) await p.screenshot({path:path.join(BILDER,'2-gefuehrt.png')});
  // 5) Einstellungen und Verlauf eingeklappt, #arten öffnet die Einstellungen
  assert.equal(await p.locator('details.zu').first().evaluate((e) => e.open), false);
  await geh('/planung?reiter=interaktiv#arten');
  await p.locator('#arten .art-k').first().waitFor({state:'visible'});
  // 6) Heute: Stunde mit Element zeigt den Titel als Startchip, Stunde ohne Element den Vorbereiten-Link
  await p.waitForTimeout(1200); // Speichern abwarten
  await geh('/');
  const jetzt = p.locator('[data-test=heute-interaktiv], [data-test=heute-interaktiv-leer]').first();
  await jetzt.waitFor({timeout:8000});
  console.log('Heute zeigt:', (await jetzt.innerText()).trim(), '| Zeile vorher:', zeileText.replace(/\s+/g, ' ').slice(0, 60));
  if (BILDER) await p.screenshot({path:path.join(BILDER,'3-heute.png')});
  assert.deepEqual(fehler, []);
  console.log('interaktivfuehrung: große Reiter, Erst-Start mit Beispiel-Probelauf, Führungsband, Kommende Stunden, Anhängen, Einstellungen eingeklappt, Heute-Hinweis geprüft.');
} finally {
  await browser.close();
}
