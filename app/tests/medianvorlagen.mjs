// Browserabnahme MEDIAN-Vorlagen (Kartenmethoden, Grafiz): Wahl in der Methodenplanung, Karten- und Blattvorschau, Druckansicht (A4-PDF).
// Synthetische Daten. Bilder mit LEO_BILDER=Ordner.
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
  await methode.locator('details', { hasText: 'Weitere Methoden und Arbeitstechniken' }).locator('> summary').click().catch(() => {});
  const ordner = BILDER ?? '/tmp/leo-median';
  mkdirSync(ordner, { recursive: true });
  const dlg = p.locator('[data-test=karten-dialog]');

  const waehlen = async (name) => {
    const pille = methode.getByRole('button', { name, exact: true });
    await pille.scrollIntoViewIfNeeded();
    await pille.click();
    const mp = methode.locator('details.mplan', { hasText: name });
    await mp.locator('> summary').click();
    return mp;
  };
  const druck = async (datei) => {
    await p.emulateMedia({ media: 'print' });
    const sichtbar = await p.evaluate(() => [...document.body.children].filter((e) => getComputedStyle(e).display !== 'none').map((e) => e.className));
    assert.equal(sichtbar.length, 1); assert.match(sichtbar[0], /^kartendruck-wurzel/);
    await p.pdf({ path: path.join(ordner, datei), format: 'A4' });
    await p.emulateMedia({ media: 'screen' });
  };

  // Begriffsmethoden und Partnerinterview
  const faelle = [
    ['Sortieraufgabe', 'Angebot\nNachfrage – Wie viel wird gekauft?\nMarktpreis\nGleichgewicht', 4 + 1],
    ['Dreiergespräch', 'Lieferkette\nLagerbestand\nBestellpunkt', 3 + 1],
    ['Netzwerkspiel', 'Kunde\nAuftrag\nRechnung\nZahlung', 4 + 1],
    ['Strukturlegen', 'Einnahmen\nAusgaben\nGewinn', 3 + 1],
    ['Partnerinterview', 'Was hast du verstanden?\nWas ist noch unklar?', 2 + 1]
  ];
  for (const [name, liste, anzahl] of faelle) {
    const mp = await waehlen(name);
    // ohne Einträge: Hinweis statt Vorschau
    await mp.locator('xpath=..').locator('[data-test=karten-oeffnen]').click();
    assert.equal(await p.locator('[data-test=karten-dialog]').count(), 0, name + ' leer');
    await mp.locator('textarea').first().fill(liste);
    await mp.locator('xpath=..').locator('[data-test=karten-oeffnen]').click();
    await dlg.waitFor();
    assert.equal(await dlg.locator('.vorschau article').count(), anzahl, name + ' Karten');
    assert.equal(await dlg.locator('.vorschau article').first().locator('ol li').count() >= 3, true, name + ' Ablaufkarte');
    if (BILDER && (name === 'Sortieraufgabe' || name === 'Partnerinterview')) await p.screenshot({ path: path.join(BILDER, name.toLowerCase() + '-vorschau-pc.png') });
    await druck(name.toLowerCase() + '.pdf');
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('[data-test=karten-dialog]').count(), 0);
    assert.equal(await mp.locator('textarea').first().inputValue(), liste, name + ' Planung unverändert');
    console.log(name + ' ok');
  }

  // Grafiz: leeres Blatt ohne Eintrag, ein Blatt je Zeile, immer eine Karte pro Seite
  const gz = await waehlen('Grafiz (Lernbild)');
  await gz.locator('xpath=..').locator('[data-test=karten-oeffnen]').click();
  await dlg.waitFor();
  assert.equal(await dlg.locator('.vorschau article.blatt').count(), 1);
  assert.equal(await dlg.getByLabel(/Kompakt \(/).count(), 0, 'keine Kartendarstellung beim Blatt');
  assert.match(await dlg.innerText(), /Leeres Blatt/i);
  assert.match(await dlg.innerText(), /Notizen/i);
  if (BILDER) await p.screenshot({ path: path.join(BILDER, 'grafiz-leer-pc.png') });
  await druck('grafiz-leer.pdf');
  await p.keyboard.press('Escape');
  await gz.locator('textarea').first().fill('Der Kreislauf von Angebot und Nachfrage – Zeichne die Zusammenhänge\nAufbau einer Argumentation');
  await gz.locator('xpath=..').locator('[data-test=karten-oeffnen]').click();
  await dlg.waitFor();
  assert.equal(await dlg.locator('.vorschau article.blatt').count(), 2);
  assert.match(await dlg.innerText(), /Kreislauf von Angebot/);
  await druck('grafiz-zwei-blaetter.pdf');
  await p.keyboard.press('Escape');
  console.log('Grafiz ok');

  // Placemat, Operatoren, Reflexion nach Klausur (E252)
  const pm = await waehlen('Placemat');
  await pm.getByLabel('Gruppengröße').fill('4');
  await pm.getByLabel('Arbeitsauftrag').fill('Sammelt Ideen zum Thema Overtourism.');
  await pm.locator('xpath=..').locator('[data-test=karten-oeffnen]').click();
  await dlg.waitFor();
  assert.equal(await dlg.locator('.vorschau article.blatt').count(), 1);
  assert.equal(await dlg.locator('.vorschau .aussen').count(), 4);
  assert.match(await dlg.innerText(), /Gemeinsames Ergebnis/i);
  assert.equal(await dlg.getByLabel(/Blätter drucken/).count(), 1);
  if (BILDER) await p.screenshot({ path: path.join(BILDER, 'placemat-vorschau-pc.png') });
  await druck('placemat.pdf');
  await p.keyboard.press('Escape');
  await pm.getByLabel('Gruppengröße').fill('3');
  await pm.locator('xpath=..').locator('[data-test=karten-oeffnen]').click();
  await dlg.waitFor();
  assert.equal(await dlg.locator('.vorschau .aussen').count(), 3);
  await p.keyboard.press('Escape');
  console.log('Placemat ok');

  const op = await waehlen('Mit Operatoren arbeiten');
  await op.locator('xpath=..').locator('[data-test=karten-oeffnen]').click(); // ohne Eintrag: Hinweis
  assert.equal(await p.locator('[data-test=karten-dialog]').count(), 0);
  await op.getByRole('button', { name: 'Beispiel einsetzen' }).click();
  await op.locator('xpath=..').locator('[data-test=karten-oeffnen]').click();
  await dlg.waitFor();
  assert.equal(await dlg.locator('.vorschau article.blatt table tbody tr').count(), 10);
  if (BILDER) await p.screenshot({ path: path.join(BILDER, 'operatoren-vorschau-pc.png') });
  await druck('operatoren.pdf');
  await p.keyboard.press('Escape');
  console.log('Operatoren ok');

  const kr = await waehlen('Reflexion nach Klausur oder Test');
  await kr.locator('xpath=..').locator('[data-test=karten-oeffnen]').click();
  await dlg.waitFor();
  assert.equal(await dlg.locator('.vorschau article.blatt table tbody tr').count(), 6);
  assert.match(await dlg.innerText(), /Fehleranalyse/i);
  await p.keyboard.press('Escape');
  await kr.getByRole('button', { name: 'Beispiel einsetzen' }).click();
  await kr.locator('xpath=..').locator('[data-test=karten-oeffnen]').click();
  await dlg.waitFor();
  assert.equal(await dlg.locator('.vorschau article.blatt table tbody tr').count(), 4);
  if (BILDER) await p.screenshot({ path: path.join(BILDER, 'reflexion-vorschau-pc.png') });
  await druck('klausurreflexion.pdf');
  await p.keyboard.press('Escape');
  console.log('Reflexion ok');

  assert.deepEqual(fehler, []);
  console.log('MEDIAN-Vorlagen ok');
} finally { await browser.close(); }
