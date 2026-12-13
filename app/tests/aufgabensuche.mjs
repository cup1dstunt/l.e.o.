// Browserabnahme Aufgabensuche (E232): Tätigkeiten in Strg+K mit Maus und Tastatur, Klassen- und Fallwahl,
// Escape zurück, Öffnen schreibt nichts.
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
  const sucheAuf = async (text) => {
    await p.keyboard.press('Control+k');
    const f = p.locator('[aria-label="Suche"] input');
    await f.fill(text);
    await p.locator('[data-test=aufgabe]').first().waitFor();
    return f;
  };
  // Stand vorher: Elemente unter „Interaktiver Unterricht“
  await geh('/planung?reiter=interaktiv');
  await p.getByRole('heading',{name:'Neu vorbereiten'}).waitFor();
  const vorher = await p.locator('article.kachel').count();

  // 1) „quiz erstellen“ mit der Tastatur: Aufgabe steht oben, Enter öffnet den leeren Quizentwurf
  await geh('/');
  await p.waitForTimeout(300);
  await sucheAuf('quiz erstellen');
  assert.equal(await p.locator('[aria-label="Suche"] li.gruppe').first().innerText(), 'Aufgaben');
  if (BILDER) await p.screenshot({path:path.join(BILDER,'1-quiz-erstellen.png')});
  await p.keyboard.press('Enter');
  await p.waitForURL(/reiter=interaktiv&neu=quiz/);
  await p.locator('.editor').first().waitFor();
  // Abbrechen: Seite verlassen, ohne zu tippen -> kein Element mehr als vorher
  await geh('/planung?reiter=interaktiv');
  await p.waitForTimeout(500);
  assert.equal(await p.locator('article.kachel').count(), vorher, 'Öffnen des Quizentwurfs darf nichts speichern');

  // 2) „sitzplan ändern“ ohne offene Klasse mit der Maus: Klassenwahl, Escape zurück, dann wählen
  await geh('/');
  await p.waitForTimeout(300);
  const f = await sucheAuf('sitzplan ändern');
  await p.locator('[data-test=aufgabe]').first().click();
  await p.locator('[data-test=wahl]').first().waitFor();
  const wahl = await p.locator('[data-test=wahl]').allInnerTexts();
  assert.ok(wahl.length >= 2, 'mehrere Klassen zur Wahl');
  if (BILDER) await p.screenshot({path:path.join(BILDER,'2-klassenwahl.png')});
  await p.keyboard.press('Escape');
  await p.locator('[aria-label="Suche"] input:not([readonly]):focus').waitFor();
  assert.equal(await f.inputValue(), 'sitzplan ändern', 'Escape führt zur Eingabe zurück');
  await p.keyboard.press('Enter');
  await p.locator('[data-test=wahl]').first().waitFor();
  await p.locator('[aria-label="Suche"] input[readonly]:focus').waitFor();
  await p.keyboard.press('ArrowDown');
  await p.keyboard.press('Enter');
  await p.waitForURL(/\/sitzplan\/[^/?]+/);
  const kursId = new URL(p.url()).pathname.split('/')[2];

  // 3) in einer geöffneten Klasse: „note eintragen“ übernimmt die Klasse ohne Wahl
  await geh('/kurs/' + kursId);
  await p.waitForTimeout(500);
  await sucheAuf('note eintragen');
  await p.keyboard.press('Enter');
  await p.waitForURL(new RegExp('/kurs/' + kursId + '$'));

  // 4) „nachschreiber eintragen“: offener Fall, Fallwahl oder Übersicht mit Hinweis
  await sucheAuf('nachschreiber eintragen');
  await p.keyboard.press('Enter');
  const wahlDa = await p.locator('[data-test=wahl]').first().waitFor({timeout:1500}).then(() => true, () => false);
  if (wahlDa) {
    if (BILDER) await p.screenshot({path:path.join(BILDER,'3-fallwahl.png')});
    await p.locator('[data-test=wahl]').first().click();
    await p.waitForURL(/\/nachschreiben\?fall=/);
  } else {
    await p.waitForURL(/\/nachschreiben/);
  }
  await p.getByRole('heading',{name:/Nachschreiben/}).first().waitFor();

  // 5) Strg+K öffnen und mit Escape schließen ändert nichts
  await sucheAuf('fehlzeiten ansehen');
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('[aria-label="Suche"]').count(), 0);
  assert.deepEqual(fehler, []);
  console.log(`aufgabensuche: Quiz (Tastatur, nichts gespeichert), Sitzplan mit Klassenwahl (Maus, Escape, Pfeile), Note in offener Klasse, Nachschreiben (${wahlDa ? 'Fallwahl' : 'direkt'}) geprüft.`);
} finally {
  await browser.close();
}
