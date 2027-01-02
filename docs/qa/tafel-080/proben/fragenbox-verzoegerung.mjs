// Fragenbox: erste eingegangene Frage erscheint in der Lehrkraft-Karte/der Tafel erst beim nächsten
// Abruftakt (~2 s). Reproduziert: nach „1 Antwort“ sofort geöffnete Tafel zeigt „Noch keine Fragen“;
// nach kurzer Wartezeit steht die Frage da. Schreibt Texte, Screenshot und Zeiten.
// Aufruf: LEO_CHROMIUM=... node docs/qa/tafel-080/proben/fragenbox-verzoegerung.mjs [--ausgabe json]
import path from 'node:path';
import { writeFileSync } from 'node:fs';
import {
  browserStarten, kontext, webServer, dienstProzess, leoEinrichten, geh, NAMEN_TEXT, raumCode,
  tafelMessen, tafelSchliessen, ERGEBNISSE, BILDER
} from './lib.mjs';

const AUSGABE = process.argv.includes('--ausgabe') ? process.argv[process.argv.indexOf('--ausgabe') + 1] : path.join(ERGEBNISSE, 'fragenbox-verzoegerung.json');
const r = { pruefung: 'Fragenbox Verzögerung', status: 'Fehler', schritte: [], fehler: [] };
const browser = await browserStarten();
const dienst = await dienstProzess({});
const web = await webServer({ build: 'build', proxyPort: dienst.port });
let ctx, sctx;
try {
  ctx = await kontext(browser, { width: 1920, height: 1080 });
  await ctx.route(/\/(WebUntis|ferien)\/|openholidaysapi/, (x) => x.fulfill({ status: 503, body: '{}' }));
  const p = await ctx.newPage(); p.setDefaultTimeout(20000);
  p.on('pageerror', (e) => r.fehler.push(e.message.split('\n')[0]));
  sctx = await kontext(browser, { width: 390, height: 844 }, { permissions: [] });
  const handy = await sctx.newPage(); handy.setDefaultTimeout(15000);
  await leoEinrichten(p, web.url);
  await geh(p, '/schnellstart');
  await p.locator('[data-test=schnell-namen]').fill(NAMEN_TEXT);
  await p.locator('details.weitere summary').click();
  await p.locator('.frageneditor').getByRole('button', { name: 'Fragenbox', exact: true }).click();
  await p.getByLabel('Frage', { exact: true }).fill('Was wollt ihr zur nächsten Klausur noch wissen?');
  await p.getByRole('button', { name: 'Starten und an die Tafel' }).click();
  await p.getByRole('dialog', { name: 'Tafel-Ansicht' }).waitFor();
  await raumCode(p);
  await tafelSchliessen(p);
  await p.getByRole('button', { name: 'Link kopieren' }).click();
  const link = await p.evaluate(() => navigator.clipboard.readText());
  await handy.goto('about:blank'); await handy.goto(link);
  await handy.getByText(/Wer bist du/).waitFor();
  await handy.getByRole('button', { name: 'Anna A.', exact: true }).click();
  await handy.locator('textarea').first().fill('Wird das Thema in der Klausur ausführlich vorkommen?');
  await handy.getByRole('button', { name: 'Frage abschicken' }).click();
  await handy.getByText('Angekommen').waitFor({ timeout: 8000 });
  await p.waitForFunction(() => /1 Antwort/.test(document.querySelector('.mit .frage')?.innerText ?? ''), null, { timeout: 15000 });
  const t0 = Date.now();
  r.sofort = (await p.locator('.mit .frage').innerText()).replace(/\s+/g, ' ').slice(0, 240);
  await p.locator('.mit .frage').getByRole('button', { name: 'An die Tafel', exact: true }).click();
  await p.getByRole('dialog', { name: 'Tafel-Ansicht' }).waitFor();
  await p.waitForTimeout(100);
  r.tafelSofort = (await p.locator('.beamer').innerText()).replace(/\s+/g, ' ').slice(0, 240);
  r.bild = path.join(BILDER, 'fragenbox-sofort-tafel.png');
  await p.screenshot({ path: r.bild });
  r.messung = await tafelMessen(p);
  await tafelSchliessen(p);
  await p.waitForTimeout(2600 - (Date.now() - t0) > 0 ? 2600 - (Date.now() - t0) : 0);
  r.nachWartezeit = (await p.locator('.mit .frage').innerText()).replace(/\s+/g, ' ').slice(0, 300);
  r.millisekunden = Date.now() - t0;
  if (!/Noch keine Fragen/.test(r.sofort)) r.hinweis = 'Beim ersten Lauf erschien die Frage sofort; Verzögerung nicht reproduziert';
  if (/Wird das Thema in der Klausur/.test(r.nachWartezeit)) r.status = /Noch keine Fragen/.test(r.sofort) ? 'bestanden' : 'nicht reproduziert';
  else r.fehler.push('Frage auch nach Wartezeit nicht sichtbar');
} catch (e) {
  r.fehler.push(e.message.split('\n')[0]);
  try { const p = ctx?.pages()[0]; if (p) { r.bild = path.join(BILDER, 'fragenbox-fehler.png'); await p.screenshot({ path: r.bild }).catch(() => {}); } } catch { /* best effort */ }
} finally {
  writeFileSync(AUSGABE, JSON.stringify(r, null, 2));
  await ctx?.close(); await sctx?.close(); web.close(); dienst.stop(); await browser.close();
}
console.log(JSON.stringify(r, null, 2));
process.exit(r.status === 'bestanden' ? 0 : 1);
