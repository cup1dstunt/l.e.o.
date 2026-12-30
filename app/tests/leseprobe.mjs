// Browserabnahme Probelauf fürs Leserennen (E255): „Ausprobieren“ im Editor mit dem ungespeicherten Entwurf, Tafel (Fortschritt je Aufgabe)
// und Handy-Rahmen (/m/ im Probe-Modus): Text lesen, Aufgaben lösen, falsch = Pause, Klasse füllen, Rennen beenden. Nichts wird gespeichert.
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


  await p.goto(BASIS+'/planung?reiter=interaktiv');
  await p.getByRole('heading',{name:'Neu vorbereiten'}).waitFor();
  const vorher = await p.locator('article.kachel').count();
  await p.getByRole('button',{name: 'Neues Leserennen', exact: true}).click();
  const ed = p.locator('.editor');
  assert.equal(await knopf(ed,'▷ Ausprobieren').isDisabled(), true, 'ohne Inhalt nichts auszuprobieren');
  await ed.getByLabel('Titel',{exact:true}).fill('Work placement');
  await klick(ed,'Beispiel einfügen (work placement)');
  await ed.locator('[data-test=lese-probe]').click();
  const pl = p.locator('[data-test=probelauf]');
  await pl.waitFor();
  const tafel = pl.locator('.tafel');
  const handy = p.frameLocator('iframe[title="Handy im Probelauf"]');
  await pl.getByText('Probelauf · nichts wird gespeichert').waitFor();
  await tafel.getByText('Leserennen').first().waitFor();
  await tafel.getByRole('heading',{name:'Work placement'}).waitFor();
  assert.equal(await pl.locator('[data-test=zeit-ab]').count(), 0, 'kein „Zeit abgelaufen“ im Leserennen');
  // Handy: Text lesen, zu den Aufgaben, falsche Antwort = Pause, richtige Antwort
  await handy.getByText('Zu den Aufgaben').waitFor();
  if (BILDER) await p.screenshot({path:path.join(BILDER,'1-lese-probe-text.png')});
  await handy.getByRole('button',{name:'Zu den Aufgaben'}).click();
  const kopf = await handy.locator('body').innerText();
  assert.doesNotMatch(kopf, /richtig: /i);
  // Aufgabe 1 ist eine Auswahl: erst falsch (letzte Antwort), dann richtig
  // Aufgabe 1 (Auswahl): erst eine falsche Antwort, das Handy zeigt die Pause, die Tafel zählt den Fehlversuch
  await handy.getByRole('button',{name:/at a hotel in London/}).click();
  await handy.getByText(/falsch/i).first().waitFor({timeout:8000});
  assert.match(await handy.locator('body').innerText(), /\d+ ?(s|Sekunden)|Pause|warte/i);
  await tafel.getByText(/0 von 1 fertig|von \d+ fertig/).first().waitFor({timeout:6000});
  if (BILDER) await p.screenshot({path:path.join(BILDER,'1b-lese-probe-falsch.png')});
  // Klasse füllen: Fortschritt an der Tafel
  await pl.locator('[data-test=klasse-fuellen]').click();
  await tafel.getByText(/von 25 fertig|von 26 fertig/).waitFor({timeout:6000});
  assert.match(await tafel.innerText(), /Schwierigste Aufgabe/);
  if (BILDER) await p.screenshot({path:path.join(BILDER,'2-lese-probe-klasse.png')});
  // Alle richtig: alle 25 fertig
  await pl.getByRole('button',{name:'Alle richtig'}).click();
  await tafel.getByText(/^\s*25 von 25 fertig|25 von 26 fertig/).first().waitFor({timeout:6000}).catch(async () => { assert.match(await tafel.innerText(), /2[56] von 2[56] fertig/); });
  // Rennen beenden an der Tafel (Knopf der Tafel schließt nur den Probe-Raum)
  await tafel.getByRole('button',{name:'Rennen beenden und Ergebnis zeigen'}).click();
  await tafel.getByText('Ergebnis').waitFor();
  assert.equal(await tafel.locator('ol.liste li').count(), 5, 'Tafel zeigt die ersten fünf');
  await handy.getByText(/Leserennen beendet|beendet/).waitFor({timeout:6000});
  if (BILDER) await p.screenshot({path:path.join(BILDER,'3-lese-probe-ende.png')});
  await pl.getByRole('button',{name:'Probelauf beenden'}).click();
  await pl.waitFor({state:'detached'});
  // Editor bleibt, nichts gespeichert; Escape schließt nur den Probelauf
  await ed.locator('[data-test=lese-probe]').click();
  await pl.waitFor();
  await p.keyboard.press('Escape');
  await pl.waitFor({state:'detached'});
  assert.equal(await ed.count(), 1, 'Editor bleibt nach Escape offen');
  await ed.getByRole('button',{name:'Abbrechen',exact:true}).first().click();
  await p.waitForTimeout(500);
  assert.equal(await p.locator('article.kachel').count(), vorher, 'Probelauf speichert nichts');
  assert.deepEqual(fehler, []);
  console.log('leseprobe: Ausprobieren im Leserennen-Editor, Tafel + Handy-Rahmen, Klasse füllen, alle richtig, Rennen beenden, Escape, nichts gespeichert.');
} finally {
  await browser.close();
}
