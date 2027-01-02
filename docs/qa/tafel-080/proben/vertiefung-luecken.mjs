// Lückentext mit 20 Lücken: in der Sammlung anlegen, über den Schnellstart starten, am Handy
// 20 Eingaben ausfüllen (Button bleibt bis zur letzten Lücke gesperrt), teilweise richtig abgeben,
// auflösen, Ergebnis an der Tafel (Seitenblättern) prüfen, beenden.
// Aufruf: LEO_CHROMIUM=... node docs/qa/tafel-080/proben/vertiefung-luecken.mjs [--ausgabe json]
import path from 'node:path';
import { writeFileSync } from 'node:fs';
import {
  browserStarten, kontext, webServer, dienstProzess, leoEinrichten, geh, NAMEN_TEXT, raumCode,
  tafelMessen, tafelSchliessen, ERGEBNISSE, BILDER
} from './lib.mjs';

const AUSGABE = process.argv.includes('--ausgabe') ? process.argv[process.argv.indexOf('--ausgabe') + 1] : path.join(ERGEBNISSE, 'vertiefung-luecken.json');
const ergebnis = { pruefung: 'Lückentext 20 Lücken', status: 'Fehler', fehler: [], schritte: [], tafel: null };
const fehler = [];
const browser = await browserStarten();
const dienst = await dienstProzess({});
const web = await webServer({ build: 'build', proxyPort: dienst.port });
let ctx, sctx, handy;
const teiler = ['Ärger', 'Öl', 'Übung', 'Straße', 'ähnlich', 'öffnen', 'überall', 'Boot', 'Café', 'Dorf', 'Eis', 'Fluss', 'Garten', 'Haus', 'Insel', 'Jahr', 'Karte', 'Land', 'Mensch', 'Nacht'];
const lueckenText = teiler.map((t, i) => `${t} ___`).join(' ') + ' Ende.';
const loesungen = Array.from({ length: 20 }, (_, i) => `Wort${i + 1}`);
try {
  ctx = await kontext(browser, { width: 1920, height: 1080 });
  await ctx.route(/\/(WebUntis|ferien)\/|openholidaysapi/, (r) => r.fulfill({ status: 503, body: '{}' }));
  const p = await ctx.newPage();
  p.setDefaultTimeout(20000);
  p.on('pageerror', (e) => fehler.push(e.message.split('\n')[0]));
  sctx = await kontext(browser, { width: 390, height: 844 }, { permissions: [] });
  handy = await sctx.newPage(); handy.setDefaultTimeout(20000);
  handy.on('pageerror', (e) => fehler.push('Handy: ' + e.message.split('\n')[0]));
  await leoEinrichten(p, web.url);
  await geh(p, '/planung?reiter=interaktiv');
  await p.locator('#neu button[data-format=luecken]').click();
  const ed = p.locator('.editor'); await ed.waitFor();
  await ed.getByLabel('Titel', { exact: true }).fill('QA Lückentext 20');
  await ed.locator('[data-test=fragetext]').fill(lueckenText);
  const n = await ed.getByLabel(/^Lösung \d+$/).count();
  if (n !== 20) throw new Error('Editor zeigt ' + n + ' statt 20 Lösungsfelder');
  for (let i = 0; i < 20; i++) await ed.getByLabel(`Lösung ${i + 1}`, { exact: true }).fill(loesungen[i]);
  await ed.getByRole('button', { name: 'Lückentext speichern' }).click();
  await ed.waitFor({ state: 'detached', timeout: 10000 });
  ergebnis.schritte.push('Lückentext mit 20 Lücken in der Sammlung angelegt');
  await geh(p, '/schnellstart');
  await p.locator('.frageneditor').waitFor();
  await p.locator('[data-test=schnell-namen]').fill(NAMEN_TEXT);
  await p.locator('.mit .sammlung .chip.runde').filter({ hasText: 'QA Lückentext 20' }).click();
  await p.getByRole('button', { name: 'Starten und an die Tafel' }).click();
  await p.getByRole('dialog', { name: 'Tafel-Ansicht' }).waitFor();
  const code = await raumCode(p);
  await tafelSchliessen(p);
  await p.getByRole('button', { name: 'Link kopieren' }).click();
  const link = await p.evaluate(() => navigator.clipboard.readText());
  await handy.goto('about:blank'); await handy.goto(link);
  await handy.getByText(/Wer bist du/).waitFor();
  await handy.getByRole('button', { name: 'Anna A.', exact: true }).click();
  await handy.getByLabel('Lücke 1', { exact: true }).waitFor({ timeout: 10000 });
  // 19 Lücken richtig, die letzte absichtlich falsch; Knopf erst nach der letzten Eingabe frei
  for (let i = 0; i < 20; i++) await handy.getByLabel(`Lücke ${i + 1}`, { exact: true }).fill(i === 19 ? 'falsch' : loesungen[i]);
  if (await handy.locator('button.los').isDisabled()) throw new Error('Absenden bleibt nach 20 Eingaben gesperrt');
  await handy.locator('button.los').click();
  await handy.getByText('Angekommen').waitFor({ timeout: 12000 });
  ergebnis.schritte.push('Handy: 20 Lücken ausgefüllt, 19 richtig, 1 falsch, abgeschickt');
  // Neuversuch: Antwort ändern (Formular startet leer), alle 20 richtig stellen, erneut senden
  await handy.getByRole('button', { name: 'Antwort ändern' }).click();
  for (let i = 0; i < 20; i++) await handy.getByLabel(`Lücke ${i + 1}`, { exact: true }).fill(loesungen[i]);
  await handy.locator('button.los').click();
  await handy.getByText('Angekommen').waitFor({ timeout: 12000 });
  ergebnis.schritte.push('Antwort geändert und erneut gesendet (20 von 20)');
  await p.waitForFunction(() => /1 Antwort/.test(document.querySelector('.mit .frage')?.innerText ?? ''), null, { timeout: 12000 });
  await p.waitForTimeout(2400);
  await p.locator('.mit .frage').getByRole('button', { name: 'Auflösen', exact: true }).click();
  await p.locator('.mit .frage').getByText(/aufgelöst/).waitFor({ timeout: 8000 });
  ergebnis.schritte.push('Lehrkraft löst auf');
  await p.locator('.mit .frage').getByRole('button', { name: 'An die Tafel', exact: true }).click();
  await p.getByRole('dialog', { name: 'Tafel-Ansicht' }).waitFor();
  await p.waitForTimeout(500);
  const m = await tafelMessen(p);
  ergebnis.tafel = m;
  const text = await p.locator('.beamer').innerText();
  if (!/Wort1/.test(text) || !/Wort20/.test(text)) throw new Error('Lösungen nicht an der Tafel: ' + text.replace(/\s+/g, ' ').slice(0, 200));
  if (!/Ø 20 von 20/.test(text)) throw new Error('Punktestand 20 von 20 nach Antwortänderung nicht sichtbar: ' + text.replace(/\s+/g, ' ').slice(0, 200));
  if (m.hoeheUeber > 0 || m.breiteUeber > 0) throw new Error(`Tafel scrollt: ${m.hoeheUeber}/${m.breiteUeber}`);
  const nav = p.locator('[data-blaettern]');
  if (await nav.count()) {
    const t = await nav.innerText();
    const seiten = Number(t.match(/von (\d+)/)?.[1] ?? 1);
    ergebnis.seiten = seiten;
    for (let i = 1; i < seiten; i++) await p.keyboard.press('PageDown');
    await p.waitForTimeout(200);
    if (!(await nav.innerText()).includes(`Seite ${seiten} von ${seiten}`)) throw new Error('Letzte Seite nicht erreichbar');
    await nav.locator('button').first().click();
    await p.waitForTimeout(200);
    if (!(await nav.innerText()).includes(`Seite ${seiten - 1} von ${seiten}`)) throw new Error('Zurückblättern fehlgeschlagen');
    ergebnis.schritte.push(`Tafel: ${seiten} Seiten durchgeblättert und zurück`);
  }
  ergebnis.schritte.push('Tafel zeigt Lösung und Punktestand');
  await tafelSchliessen(p);
  await p.locator('.mit .unten').getByRole('button', { name: 'Beenden', exact: true }).click();
  await p.getByRole('button', { name: 'Starten und an die Tafel' }).waitFor({ timeout: 10000 });
  ergebnis.schritte.push('Runde beendet');
  ergebnis.status = 'bestanden';
} catch (e) {
  ergebnis.fehler.push(e.message.split('\n')[0]);
  try {
    const p = ctx?.pages()[0];
    if (p) { ergebnis.bild = path.join(BILDER, 'vertiefung-luecken-fehler.png'); await p.screenshot({ path: ergebnis.bild }).catch(() => {}); }
    if (handy) ergebnis.handyBild = path.join(BILDER, 'vertiefung-luecken-handy.png'), await handy.screenshot({ path: ergebnis.handyBild }).catch(() => {});
  } catch { /* best effort */ }
} finally {
  ergebnis.seitenfehler = fehler;
  if (fehler.length) { ergebnis.status = 'Fehler'; ergebnis.fehler.push(...fehler); }
  writeFileSync(AUSGABE, JSON.stringify(ergebnis, null, 2));
  await ctx?.close(); await sctx?.close(); web.close(); dienst.stop(); await browser.close();
}
console.log(JSON.stringify(ergebnis, null, 2));
process.exit(ergebnis.status === 'bestanden' ? 0 : 1);
