// Galerie mit Dateiabgabe: Sammlung anlegen (Abgabe „Datei erforderlich“), starten, Handy tritt bei,
// lädt Seite neu (Wiedereinstieg), Upload wird einmal unterbrochen und neu versucht, Lehrkraft lädt
// die Datei herunter (Bytevergleich), sieht keinen Originaldateinamen, gibt an der Tafel frei, beendet
// die Runde und prüft, dass die Datei danach nicht mehr abrufbar ist.
// Aufruf: LEO_CHROMIUM=... node docs/qa/tafel-080/proben/vertiefung-galerie.mjs [--ausgabe json]
import path from 'node:path';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import {
  browserStarten, kontext, webServer, dienstProzess, leoEinrichten, geh, NAMEN_TEXT, raumCode,
  tafelMessen, tafelSchliessen, ERGEBNISSE, BILDER, REPO
} from './lib.mjs';

const AUSGABE = process.argv.includes('--ausgabe') ? process.argv[process.argv.indexOf('--ausgabe') + 1] : path.join(ERGEBNISSE, 'vertiefung-galerie.json');
const PDF = path.join(REPO, 'docs/konzept/methodenkarten/beispiel-gruppenpuzzle-ohne-rueckkehr.pdf');
const sha = (b) => createHash('sha256').update(b).digest('hex');

const ergebnis = { pruefung: 'Galerie Datei', ausgabe: 'leo', breite: 1920, hoehe: 1080, schritte: [], status: 'Fehler', fehler: [], messung: null };
const browser = await browserStarten();
const dienst = await dienstProzess({});
const web = await webServer({ build: 'build', proxyPort: dienst.port });
const fehler = [];
let ctx, sctx, handy;
try {
  ctx = await kontext(browser, { width: 1920, height: 1080 });
  await ctx.route(/\/(WebUntis|ferien)\/|openholidaysapi/, (r) => r.fulfill({ status: 503, body: '{}' }));
  const p = await ctx.newPage();
  p.setDefaultTimeout(20000);
  p.on('pageerror', (e) => fehler.push(e.message.split('\n')[0]));
  p.on('dialog', (d) => d.accept());
  sctx = await kontext(browser, { width: 390, height: 844 }, { permissions: [] });
  const handyPage = await sctx.newPage();
  handy = handyPage;
  const handy2 = handy;
  handy2.setDefaultTimeout(20000);
  handy2.on('pageerror', (e) => fehler.push('Handy: ' + e.message.split('\n')[0]));
  await leoEinrichten(p, web.url);
  // Sammlung: Galerie mit Datei erforderlich anlegen
  await geh(p, '/planung?reiter=interaktiv');
  await p.locator('#neu button[data-format=galerie]').click();
  const ed = p.locator('.editor');
  await ed.waitFor();
  await ed.getByLabel('Titel', { exact: true }).fill('QA Galerie Datei');
  await ed.locator('[data-test=fragetext]').fill('Stellt euer Gruppenergebnis als PDF oder Bild ein.');
  await ed.getByLabel('Abgabe pro Gruppe').selectOption('datei');
  await ed.getByRole('button', { name: 'Galerie speichern' }).click();
  await ed.waitFor({ state: 'detached', timeout: 10000 });
  await p.getByText('QA Galerie Datei').first().waitFor({ timeout: 10000 });
  await p.getByText('Datei erforderlich').first().waitFor({ timeout: 5000 }).catch(() => {});
  ergebnis.schritte.push('Sammlung angelegt (Abgabe Datei erforderlich)');
  // Start über den Schnellstart
  await geh(p, '/schnellstart');
  await p.locator('.frageneditor').waitFor();
  await p.locator('[data-test=schnell-namen]').fill(NAMEN_TEXT);
  await p.locator('.mit .sammlung .chip.runde').filter({ hasText: 'QA Galerie Datei' }).click();
  await p.getByRole('button', { name: 'Starten und an die Tafel' }).click();
  await p.getByRole('dialog', { name: 'Tafel-Ansicht' }).waitFor();
  const code = await raumCode(p);
  await tafelSchliessen(p);
  await p.getByRole('button', { name: 'Link kopieren' }).click();
  const link = await p.evaluate(() => navigator.clipboard.readText());
  ergebnis.schritte.push(`Runde gestartet (Code ${code})`);
  // Handy: beitreten, neu laden (Wiedereinstieg), Upload erst abbrechen, dann erneut senden
  await handy.goto('about:blank');
  await handy.goto(link);
  await handy.getByText(/Wer bist du/).waitFor({ timeout: 10000 });
  await handy.getByRole('button', { name: 'Anna A.', exact: true }).click();
  await handy.getByLabel(/PDF, PowerPoint/).waitFor({ timeout: 10000 });
  ergebnis.schritte.push('Handy beigetreten');
  await handy.reload();
  await handy.getByLabel('Code von der Tafel').waitFor({ timeout: 10000 });
  await handy.getByLabel('Code von der Tafel').fill(code);
  await handy.getByRole('button', { name: 'Mitmachen', exact: true }).click();
  await handy.getByLabel(/PDF, PowerPoint/).waitFor({ timeout: 10000 });
  ergebnis.schritte.push('Handy neu geladen, mit Code wieder eingestiegen, Frage wieder da');
  await handy.locator('textarea').first().fill('Gruppe 1, bitte prüfen.');
  await handy.getByLabel(/PDF, PowerPoint/).setInputFiles(PDF);
  let abgebrochen = 0;
  await handy.route('**/abgleich/mit/galerie', async (route) => {
    if (!abgebrochen) { abgebrochen++; await route.abort('failed'); } else await route.continue();
  });
  await handy.locator('button.los').click();
  await handy.getByText(/Übertragung unterbrochen/).waitFor({ timeout: 10000 });
  ergebnis.schritte.push('Verbindungsabbruch beim Upload sichtbar („Übertragung unterbrochen“)');
  await handy.getByRole('button', { name: 'Noch einmal versuchen' }).click();
  await handy.getByText('Angekommen').waitFor({ timeout: 15000 });
  ergebnis.schritte.push('Neuversuch erfolgreich, angekommen');
  // Lehrkraft: Antwort sehen, Freigabe, Tafel, Download
  await p.waitForFunction(() => /1 Antwort/.test(document.querySelector('.mit .frage')?.innerText ?? ''), null, { timeout: 15000 });
  const lehrerText = await p.locator('.mit .frage').innerText();
  if (lehrerText.includes('beispiel-gruppenpuzzle')) throw new Error('Originaldateiname in der Lehrkraftansicht sichtbar');
  if (!lehrerText.includes('Gruppe 1, bitte prüfen.')) throw new Error('Kommentar der Abgabe fehlt: ' + lehrerText.slice(0, 160));
  if (!(await p.locator('.mit .frage').getByRole('button', { name: 'PDF herunterladen' }).count())) throw new Error('Download-Knopf fehlt in der Lehrkraftansicht');
  await p.locator('.mit .frage').getByRole('button', { name: 'Galerie an der Tafel zeigen' }).click();
  await p.locator('.mit .frage').getByRole('button', { name: 'An die Tafel', exact: true }).click();
  await p.getByRole('dialog', { name: 'Tafel-Ansicht' }).waitFor();
  await p.waitForTimeout(400);
  const m = await tafelMessen(p);
  ergebnis.messung = m;
  const tafelText = await p.locator('.beamer').innerText();
  if (!/Gruppe 1, bitte prüfen\./.test(tafelText)) throw new Error('Dateiabgabe nicht an der Tafel sichtbar: ' + tafelText.slice(0, 160));
  if (/Anna A\./.test(tafelText)) throw new Error('Name der Teilnehmerin an der Tafel sichtbar');
  if (m.hoeheUeber > 0 || m.breiteUeber > 0) throw new Error(`Tafel scrollt: ${m.hoeheUeber}/${m.breiteUeber}`);
  await tafelSchliessen(p);
  ergebnis.schritte.push('Galerie freigegeben, Tafel ohne Namen und ohne Scrollen');
  // Download abfangen und Bytes vergleichen
  let anfrage = null;
  p.on('request', (r) => { if (r.url().includes('/abgleich/mit/galerie-holen') && r.method() === 'POST') anfrage = { url: r.url(), headers: r.headers(), postData: r.postData() }; });
  const [download] = await Promise.all([
    p.waitForEvent('download', { timeout: 15000 }),
    p.locator('.mit .frage').getByRole('button', { name: 'PDF herunterladen' }).click()
  ]);
  const datei = readFileSync(await download.path());
  if (sha(datei) !== sha(readFileSync(PDF))) throw new Error('Heruntergeladene Datei weicht von der Abgabe ab');
  if (download.suggestedFilename().includes('gruppenpuzzle')) throw new Error('Originaldateiname im Download: ' + download.suggestedFilename());
  ergebnis.download = { name: download.suggestedFilename(), bytes: datei.length, sha256: sha(datei).slice(0, 16), gleich: true };
  ergebnis.schritte.push('Download bytegleich, Dateiname ohne Originalnamen');
  // Beenden: Rückfrage wird bestätigt, Datei danach weg
  await p.locator('.mit .unten').getByRole('button', { name: 'Beenden', exact: true }).click();
  await p.getByRole('button', { name: 'Starten und an die Tafel' }).waitFor({ timeout: 10000 });
  ergebnis.schritte.push('Runde beendet');
  if (await p.getByRole('button', { name: 'PDF herunterladen' }).count()) throw new Error('Download-Knopf nach dem Beenden noch sichtbar');
  ergebnis.schritte.push('Kein Download-Knopf mehr');
  if (!anfrage) throw new Error('Download-Anfrage nicht mitgeschnitten');
  const status = await p.evaluate(async ({ url, headers, postData }) => {
    const h = {};
    for (const [k, v] of Object.entries(headers)) if (!['host', 'content-length', 'connection', 'origin', 'referer'].includes(k)) h[k] = v;
    const r = await fetch(url, { method: 'POST', headers: h, body: postData });
    return r.status;
  }, anfrage);
  ergebnis.nachBeenden = { status };
  if (status !== 404) throw new Error('Datei nach Beenden noch abrufbar, Status ' + status);
  ergebnis.schritte.push('Nach Beenden nicht mehr abrufbar (404)');
  ergebnis.status = 'bestanden';
  } catch (e) {
  ergebnis.fehler.push(e.message.split('\n')[0]);
  try {
    const p = ctx?.pages()[0];
    if (p) { ergebnis.bild = path.join(BILDER, 'vertiefung-galerie-fehler.png'); await p.screenshot({ path: ergebnis.bild }).catch(() => {}); }
    if (handy) {
      ergebnis.handyBild = path.join(BILDER, 'vertiefung-galerie-handy.png');
      await handy.screenshot({ path: ergebnis.handyBild }).catch(() => {});
      ergebnis.handyText = (await handy.locator('body').innerText().catch(() => '')).slice(0, 300);
    }
  } catch { /* best effort */ }
} finally {
  ergebnis.seitenfehler = fehler;
  if (fehler.length) { ergebnis.status = 'Fehler'; ergebnis.fehler.push(...fehler); }
  writeFileSync(AUSGABE, JSON.stringify(ergebnis, null, 2));
  await ctx?.close(); await sctx?.close(); web.close(); dienst.stop(); await browser.close();
}
console.log(JSON.stringify(ergebnis, null, 2));
process.exit(ergebnis.status === 'bestanden' ? 0 : 1);
