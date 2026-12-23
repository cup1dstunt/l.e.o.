// Browserabnahme Methodenkarten (E245): Karten drucken aus der Methodenplanung im Stundenblatt, Vorschau, Auswahl,
// Tastatur, Abbrechen ohne Änderung, Druckansicht (A4-PDF) mit synthetischen Daten. Bilder mit LEO_BILDER=Ordner.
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
  await p.locator('input[type=file]').setInputFiles({
    name: 'fantasie.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(daten))
  });
  await p.locator('input[type=password]').first().fill(PW);
  await p.getByRole('button',{name:/Einspielen und starten/}).click();
  await p.locator('input[type=password]').nth(1).fill(PW);
  await p.getByRole('button',{name:/Einspielen und starten/}).click();
  await p.getByRole('button',{name:'Später'}).click({timeout:5000}).catch(() => {});
  await p.goto(BASIS+'/planung?reiter=woche');
  await p.locator('button.st').first().waitFor();
  await p.locator('button.st').first().click();
  const blatt = p.locator('.blatt');
  await blatt.waitFor();
  const methode = blatt.locator('details.methoden');
  await methode.locator('> summary').click();
  await methode.locator('button.kachel',{hasText:'Stationenlernen'}).click();
  const mplan = methode.locator('details.mplan',{hasText:'Stationenlernen'});
  await mplan.locator('> summary').click();

  // E272 (CL-17): der Knopf ist auch bei zugeklappten Details sichtbar und klappt sie bei leerer Liste auf
  await mplan.locator('> summary').click();
  assert.equal(await mplan.evaluate((e) => e.open), false);
  assert.equal(await mplan.locator('xpath=..').locator('[data-test=karten-oeffnen]').isVisible(), true);
  // Leere Methode: „Karten drucken“ führt zur Bearbeitung, keine Vorschau
  await mplan.locator('xpath=..').locator('[data-test=karten-oeffnen]').click();
  assert.equal(await p.locator('[data-test=karten-dialog]').count(), 0);
  assert.equal(await mplan.locator('textarea').first().evaluate((e) => e === document.activeElement), true);

  // Sieben gemischte Stationen, sehr langes Wort, langer Auftrag
  const lang = 'Donaudampfschifffahrtsgesellschaftskapitänsmütze'.repeat(2);
  const liste = ['Lesen – Text A lesen und markieren · 10 Min.', 'Wörter · 5 Min. *', 'Quiz (Wahl)', 'Hörtext · 8 Min.', 'Schreiben – '+lang+' · 15 Min.', 'Spiel *', 'Abschluss'].join('\n');
  await mplan.locator('textarea').first().fill(liste);
  await mplan.getByLabel('Arbeitsauftrag').fill('Arbeitet leise und '+'sehr ausführlich, '.repeat(40)+'bis zum Schluss.');
  await mplan.getByLabel('Material oder Link').fill('Arbeitsblatt 3 und https://schule.intern/pad?token=geheim');
  await mplan.locator('xpath=..').locator('[data-test=karten-oeffnen]').click();
  const dlg = p.locator('[data-test=karten-dialog]');
  await dlg.waitFor();
  assert.equal(await dlg.locator('.vorschau article').count(), 7);
  assert.match(await dlg.innerText(), /Ein Link im Feld „Material“ wird nicht gedruckt/);
  assert.doesNotMatch(await dlg.innerText(), /schule\.intern|geheim/);
  assert.equal(await dlg.locator('.vorschau article .tag.wahl').count(), 3);
  if (BILDER) await p.screenshot({path:path.join(BILDER,'1-vorschau-pc.png')});

  // Einzelne Karten abwählen (Tastatur: Leertaste), groß umschalten
  await dlg.getByRole('checkbox').nth(1).focus();
  await p.keyboard.press('Space');
  assert.equal(await dlg.locator('.vorschau article').count(), 6);
  await dlg.getByLabel(/Groß \(/).check();
  assert.equal(await dlg.locator('.vorschau.gross').count(), 1);
  await dlg.getByRole('button',{name:'Keine wählen'}).click();
  assert.equal(await dlg.locator('[data-test=karten-drucken]').isDisabled(), true);
  await dlg.getByRole('button',{name:'Alle wählen'}).click();

  // Druckansicht (A4): nur der Kartenbogen, nichts anderes, keine leere Seite
  await p.emulateMedia({media:'print'});
  const sichtbar = await p.evaluate(() => [...document.body.children].filter((e) => getComputedStyle(e).display !== 'none').map((e) => e.className));
  assert.equal(sichtbar.length, 1); assert.match(sichtbar[0], /^kartendruck-wurzel/);
  const ordner = BILDER ?? '/tmp/leo-karten';
  mkdirSync(ordner, { recursive: true });
  await p.pdf({path:path.join(ordner,'karten-sieben-stationen-gross.pdf'),format:'A4',printBackground:false});
  await p.emulateMedia({media:'screen'});
  await dlg.getByLabel(/Kompakt \(/).check();
  await p.emulateMedia({media:'print'});
  await p.pdf({path:path.join(ordner,'karten-sieben-stationen-kompakt.pdf'),format:'A4'});
  await p.emulateMedia({media:'screen'});

  // Escape bricht ab, Planung bleibt gleich, Fokus kehrt zurück
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('[data-test=karten-dialog]').count(), 0);
  assert.equal(await mplan.locator('textarea').first().inputValue(), liste);
  assert.equal(await p.evaluate(() => document.body.classList.contains('kartendruck')), false);
  assert.equal(await p.locator('.kartendruck-wurzel').count(), 0);
  assert.equal(await p.evaluate(() => document.activeElement?.getAttribute('data-test')), 'karten-oeffnen');
  assert.match(await mplan.getByLabel('Material oder Link').inputValue(), /https:\/\/schule\.intern/);
  console.log('Stationen ok');
  // Anonymes Beispiel (kurze, realistische Texte) für den PR: sieben Stationen kompakt
  await mplan.locator('textarea').first().fill(['Vokabeln – Ordne die Begriffe zum Thema Tourismus den Bildern zu · 10 Min.', 'Lesetext – Lies den Text und unterstreiche drei Kernaussagen · 10 Min.', 'Hörverstehen – Höre das Interview und notiere zwei Zahlen · 8 Min.', 'Grammatik – Ergänze die Lücken im Present Perfect · 7 Min.', 'Schreiben – Formuliere drei Sätze zu deiner Meinung · 10 Min. *', 'Quiz am Tablet · 5 Min. *', 'Reflexion – Was fiel dir leicht, was schwer? · 5 Min.'].join('\n'));
  await mplan.getByLabel('Arbeitsauftrag').fill('Arbeite in deinem Tempo. Hake die Station auf dem Laufzettel ab.');
  await mplan.getByLabel('Material oder Link').fill('Ordner „Stationen“ auf dem Lehrertisch');
  await mplan.locator('xpath=..').locator('[data-test=karten-oeffnen]').click();
  await dlg.waitFor();
  if (BILDER) await p.screenshot({path:path.join(BILDER,'1-vorschau-pc.png')});
  await p.emulateMedia({media:'print'});
  await p.pdf({path:path.join(ordner,'beispiel-sieben-stationen-kompakt.pdf'),format:'A4'});
  await p.emulateMedia({media:'screen'});
  await p.keyboard.press('Escape');

  // Gruppenpuzzle ohne Rückkehr, dann mit
  await methode.locator('button.kachel',{hasText:'Gruppenpuzzle'}).click();
  const gp = methode.locator('details.mplan',{hasText:'Gruppenpuzzle'});
  await gp.locator('> summary').click();
  await gp.locator('textarea').first().fill('Tourismus und Jobs – Fasse die Chancen zusammen\nUmweltkosten\nAnwohner');
  await gp.locator('xpath=..').locator('[data-test=karten-oeffnen]').click();
  await dlg.waitFor();
  assert.equal(await dlg.locator('.vorschau article').count(), 3);
  assert.doesNotMatch(await dlg.innerText(), /Zurück in der Stammgruppe/);
  await p.emulateMedia({media:'print'});
  await p.pdf({path:path.join(ordner,'beispiel-gruppenpuzzle-ohne-rueckkehr.pdf'),format:'A4'});
  await p.emulateMedia({media:'screen'});
  await dlg.getByRole('button',{name:'Schließen'}).click();
  await gp.getByLabel(/Rückkehr in die Stammgruppe/).fill('Erklärt euer Thema in drei Sätzen.');
  await gp.locator('xpath=..').locator('[data-test=karten-oeffnen]').click();
  await dlg.waitFor();
  await dlg.locator('.vorschau article .rueck').first().waitFor();
  assert.equal(await dlg.locator('.vorschau article .rueck').count(), 3);
  await dlg.getByRole('button',{name:'Schließen'}).click();

  // Rollen: eigene Rolle, drei Sätze
  await methode.locator('button.kachel',{hasText:'Gruppenarbeit mit Rollen'}).click();
  const ro = methode.locator('details.mplan',{hasText:'Gruppenarbeit mit Rollen'});
  await ro.locator('> summary').click();
  await ro.locator('textarea').first().fill('Moderation – Leitet das Gespräch\nZeitkontrolle\nSprachbeobachtung – Notiert Fachwörter');
  await ro.locator('xpath=..').locator('[data-test=karten-oeffnen]').click();
  await dlg.waitFor();
  await dlg.getByLabel('Sätze drucken').fill('3');
  await dlg.getByLabel('Sätze drucken').blur();
  assert.equal(await dlg.locator('.vorschau article').count(), 9);
  if (BILDER) await p.screenshot({path:path.join(BILDER,'2-rollen-pc.png')});
  await p.emulateMedia({media:'print'});
  await p.pdf({path:path.join(ordner,'beispiel-rollen-3-saetze.pdf'),format:'A4'});
  await p.emulateMedia({media:'screen'});
  await p.setViewportSize({width:820,height:1180});
  if (BILDER) await p.screenshot({path:path.join(BILDER,'3-rollen-ipad.png')});
  await p.keyboard.press('Tab'); await p.keyboard.press('Tab');
  assert.equal(await p.evaluate(() => !!document.activeElement?.closest('dialog')), true); // Tastatur bleibt im Dialog
  await p.setViewportSize({width:1440,height:960});
  await dlg.getByRole('button',{name:'Schließen'}).click();
  // Neu öffnen: Planung steht noch
  await p.reload();
  await p.locator('button.st').first().waitFor();
  console.log('Gruppenpuzzle und Rollen ok');
  assert.deepEqual(fehler, []);
  console.log('methodenkarten: Stationen, Gruppenpuzzle, Rollen, leere Methode, Abbruch, Druckansicht geprüft.');
} finally { await browser.close(); }
