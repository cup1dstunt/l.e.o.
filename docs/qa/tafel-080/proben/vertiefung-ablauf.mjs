// Mehrteilige Umfrage (Ablauf mit drei Umfragefragen): in der Sammlung anlegen, über den Schnellstart
// starten, drei Fragen nacheinander am Handy beantworten, dazwischen Handy neu laden und mit Code
// wieder einsteigen, letzte Frage an der Tafel prüfen, Runde beenden. Danach Abbruch mitten in einer
// Frage: Lehrkraft beendet, Handy sieht „Runde beendet“.
// Aufruf: LEO_CHROMIUM=... node docs/qa/tafel-080/proben/vertiefung-ablauf.mjs [--ausgabe json]
import path from 'node:path';
import { writeFileSync } from 'node:fs';
import {
  browserStarten, kontext, webServer, dienstProzess, leoEinrichten, geh, NAMEN_TEXT, raumCode,
  tafelMessen, tafelSchliessen, ERGEBNISSE, BILDER
} from './lib.mjs';
import { schuelerAntwort } from './formate.mjs';

const AUSGABE = process.argv.includes('--ausgabe') ? process.argv[process.argv.indexOf('--ausgabe') + 1] : path.join(ERGEBNISSE, 'vertiefung-ablauf.json');
const B = Number(process.env.LEO_B ?? 1920), H = Number(process.env.LEO_H ?? 1080), D = Number(process.env.LEO_D ?? 1);
const ergebnis = { pruefung: 'Mehrteilige Umfrage (Ablauf)', breite: B, hoehe: H, dpr: D, status: 'Fehler', fehler: [], schritte: [], tafel: null };
const fehler = [];
const browser = await browserStarten();
const dienst = await dienstProzess({});
const web = await webServer({ build: 'build', proxyPort: dienst.port });
let ctx, sctx, handy;
try {
  ctx = await kontext(browser, { width: B, height: H }, { deviceScaleFactor: D });
  await ctx.route(/\/(WebUntis|ferien)\/|openholidaysapi/, (r) => r.fulfill({ status: 503, body: '{}' }));
  const p = await ctx.newPage();
  p.setDefaultTimeout(20000);
  p.on('pageerror', (e) => fehler.push(e.message.split('\n')[0]));
  sctx = await kontext(browser, { width: 390, height: 844 }, { permissions: [] });
  handy = await sctx.newPage(); handy.setDefaultTimeout(20000);
  handy.on('pageerror', (e) => fehler.push('Handy: ' + e.message.split('\n')[0]));
  await leoEinrichten(p, web.url);
  await geh(p, '/planung?reiter=interaktiv');
  await p.locator('#neu button[data-format=umfrage]').click();
  const ed = p.locator('.editor');
  await ed.waitFor();
  await ed.getByLabel('Titel', { exact: true }).fill('QA Mehrteilige Umfrage');
  const setzeFrage = async (text, a, b) => {
    await ed.locator('[data-test=fragetext]').fill(text);
    await ed.getByLabel('Antwort 1', { exact: true }).fill(a);
    await ed.getByLabel('Antwort 2', { exact: true }).fill(b);
  };
  await setzeFrage('Frage 1: Wart ihr schon einmal in Venedig?', 'Ja', 'Nein');
  await ed.locator('[data-test=weitere-frage]').click();
  await setzeFrage('Frage 2: Welche Folge des Massentourismus ist am stärksten?', 'Mieten', 'Straßen');
  await ed.locator('[data-test=format-liste] summary').click();
  await ed.locator('[data-test=format-liste]').getByRole('button', { name: 'Umfrage', exact: true }).click();
  await setzeFrage('Frage 3: Sollten Städte die Zahl der Gäste begrenzen?', 'Ja, deutlich', 'Nein, frei lassen');
  await ed.getByRole('button', { name: 'Ablauf speichern' }).click();
  await ed.waitFor({ state: 'detached', timeout: 10000 });
  ergebnis.schritte.push('Ablauf mit 3 Umfragefragen angelegt');
  await geh(p, '/schnellstart');
  await p.locator('.frageneditor').waitFor();
  await p.locator('[data-test=schnell-namen]').fill(NAMEN_TEXT);
  await p.locator('.mit .sammlung .chip.runde').filter({ hasText: 'QA Mehrteilige Umfrage' }).click();
  await p.getByRole('button', { name: 'Starten und an die Tafel' }).click();
  await p.getByRole('dialog', { name: 'Tafel-Ansicht' }).waitFor();
  const code = await raumCode(p);
  await tafelSchliessen(p);
  await p.getByRole('button', { name: 'Link kopieren' }).click();
  const link = await p.evaluate(() => navigator.clipboard.readText());
  await handy.goto('about:blank'); await handy.goto(link);
  await handy.getByText(/Wer bist du/).waitFor();
  await handy.getByRole('button', { name: 'Anna A.', exact: true }).click();
  ergebnis.schritte.push('Runde gestartet, Handy beigetreten');
  const warteFrage = async (text) => {
    await p.waitForFunction((t) => document.querySelector('.mit .frage .ftext')?.textContent.includes(t), text, { timeout: 12000 });
  };
  for (let nr = 1; nr <= 3; nr++) {
    const token = `Frage ${nr}:`;
    await warteFrage(token);
    await handy.getByText(token, { exact: false }).first().waitFor({ timeout: 12000 });
    if (nr === 2) {
      // Wiedereinstieg: Seite neu laden, Code eingeben, Sitz ist bekannt
      await handy.reload();
      await handy.getByLabel('Code von der Tafel').waitFor({ timeout: 10000 });
      await handy.getByLabel('Code von der Tafel').fill(code);
      await handy.getByRole('button', { name: 'Mitmachen', exact: true }).click();
      await handy.getByText(token, { exact: false }).first().waitFor({ timeout: 12000 });
      ergebnis.schritte.push('Handy mitten im Ablauf neu geladen und mit Code wieder eingestiegen');
    }
    await schuelerAntwort(handy, 'umfrage');
    await p.waitForFunction(() => /1 Antwort/.test(document.querySelector('.mit .frage')?.innerText ?? ''), null, { timeout: 12000 });
    ergebnis.schritte.push(`Frage ${nr} beantwortet`);
    if (nr === 3) {
      if (!/Letzte Frage der Folge/.test(await p.locator('.mit .frage').innerText())) throw new Error('Hinweis „Letzte Frage der Folge“ fehlt');
      if (await p.locator('[data-test=folge-weiter]').count()) throw new Error('„Als Nächstes“ erscheint bei der letzten Frage');
      await p.locator('.mit .frage').getByRole('button', { name: 'An die Tafel', exact: true }).click();
      await p.getByRole('dialog', { name: 'Tafel-Ansicht' }).waitFor();
      await p.waitForTimeout(400);
      const m = await tafelMessen(p);
      ergebnis.tafel = m;
      await p.screenshot({ path: path.join(BILDER, 'F-080-06-folgeleiste-1080.png') }).catch(() => {});
      const text = await p.locator('.beamer').innerText();
      if (!/Frage 3 von 3/.test(text)) throw new Error('Folgeleiste zeigt nicht „Frage 3 von 3“: ' + text.slice(0, 140));
      if (m.hoeheUeber > 0 || m.breiteUeber > 0) throw new Error(`Tafel scrollt: ${m.hoeheUeber}/${m.breiteUeber}`);
      if (m.klein < H / 60 - 0.2) ergebnis.hinweisSchrift = `kleinste Schrift ${m.klein.toFixed(1)} px („${m.kleinText}“), unter 1/60 der Höhe (${(H / 60).toFixed(1)} px)`;
      await tafelSchliessen(p);
      ergebnis.schritte.push('Letzte Frage an der Tafel geprüft');
    } else {
      await p.locator('[data-test=folge-weiter]').click();
      await p.getByRole('dialog', { name: 'Tafel-Ansicht' }).waitFor();
      await tafelSchliessen(p);
    }
  }
  await p.locator('.mit .unten').getByRole('button', { name: 'Beenden', exact: true }).click();
  await p.getByRole('button', { name: 'Starten und an die Tafel' }).waitFor({ timeout: 10000 });
  ergebnis.schritte.push('Ablauf beendet');
  // Abbruch mitten in einer neuen Frage
  await p.locator('.frageneditor').waitFor();
  await p.locator('[data-test=schnell-namen]').fill(NAMEN_TEXT);
  await p.getByRole('button', { name: 'Umfrage', exact: true }).click();
  await p.getByLabel('Frage', { exact: true }).fill('Abbruchprobe: Welche Antwort passt?');
  await p.getByLabel('Antworten', { exact: true }).fill('A\nB');
  await p.getByRole('button', { name: 'Starten und an die Tafel' }).click();
  await p.getByRole('dialog', { name: 'Tafel-Ansicht' }).waitFor();
  const code2 = await raumCode(p);
  await tafelSchliessen(p);
  await p.getByRole('button', { name: 'Link kopieren' }).click();
  const link2 = await p.evaluate(() => navigator.clipboard.readText());
  await handy.goto('about:blank'); await handy.goto(link2);
  await handy.getByText(/Wer bist du/).waitFor();
  await handy.getByRole('button', { name: 'Anna A.', exact: true }).click();
  await handy.getByText('Abbruchprobe', { exact: false }).first().waitFor();
  await p.locator('.mit .unten').getByRole('button', { name: 'Beenden', exact: true }).click();
  await p.getByRole('button', { name: 'Starten und an die Tafel' }).waitFor({ timeout: 10000 });
  await handy.getByText('Runde beendet').waitFor({ timeout: 10000 });
  ergebnis.schritte.push('Abbruch mitten in der Frage: Handy zeigt „Runde beendet“');
  ergebnis.status = 'bestanden';
} catch (e) {
  ergebnis.fehler.push(e.message.split('\n')[0]);
  try {
    const p = ctx?.pages()[0];
    if (p) { ergebnis.bild = path.join(BILDER, 'vertiefung-ablauf-fehler.png'); await p.screenshot({ path: ergebnis.bild }).catch(() => {}); }
    if (handy) ergebnis.handyText = (await handy.locator('body').innerText().catch(() => '')).slice(0, 300);
  } catch { /* best effort */ }
} finally {
  ergebnis.seitenfehler = fehler;
  if (fehler.length) { ergebnis.status = 'Fehler'; ergebnis.fehler.push(...fehler); }
  writeFileSync(AUSGABE, JSON.stringify(ergebnis, null, 2));
  await ctx?.close(); await sctx?.close(); web.close(); dienst.stop(); await browser.close();
}
console.log(JSON.stringify(ergebnis, null, 2));
const streng = process.env.LEO_STRENG === '1';
process.exit(ergebnis.status === 'bestanden' && (!streng || !ergebnis.hinweisSchrift) ? 0 : 1);
