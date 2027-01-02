// Quiz-Wettkampf: in der Sammlung über den Textmodus anlegen, im Schnellstart starten, zwei Fragen
// am Handy beantworten, an der Tafel auflösen, Endstand mit CSV-Download prüfen, beenden und über
// denselben Eintrag neu starten (Neuversuch ohne alte Fragen).
// Aufruf: LEO_CHROMIUM=... node docs/qa/tafel-080/proben/vertiefung-quiz.mjs [--ausgabe json]
import path from 'node:path';
import { writeFileSync, readFileSync } from 'node:fs';
import {
  browserStarten, kontext, webServer, dienstProzess, leoEinrichten, geh, NAMEN_TEXT, raumCode,
  tafelMessen, tafelSchliessen, ERGEBNISSE, BILDER
} from './lib.mjs';

const AUSGABE = process.argv.includes('--ausgabe') ? process.argv[process.argv.indexOf('--ausgabe') + 1] : path.join(ERGEBNISSE, 'vertiefung-quiz.json');
const B = Number(process.env.LEO_B ?? 1920), H = Number(process.env.LEO_H ?? 1080), D = Number(process.env.LEO_D ?? 1);
const ergebnis = { pruefung: 'Quiz-Wettkampf', breite: B, hoehe: H, dpr: D, status: 'Fehler', fehler: [], schritte: [], tafel: null, hinweise: [] };
const fehler = [];
const browser = await browserStarten();
const dienst = await dienstProzess({});
const web = await webServer({ build: 'build', proxyPort: dienst.port });
let ctx, sctx, handy;
const QUIZ = `? Welche Folge des Massentourismus trifft Einheimische am stärksten?\n+ Steigende Mieten und knapper Wohnraum\n- Volle Straßen und Busse\n- Müll an den Stränden\n\n? Venedig liegt in Italien.\n= wahr`;
try {
  ctx = await kontext(browser, { width: B, height: H }, { deviceScaleFactor: D });
  await ctx.route(/\/(WebUntis|ferien)\/|openholidaysapi/, (r) => r.fulfill({ status: 503, body: '{}' }));
  const p = await ctx.newPage(); p.setDefaultTimeout(20000);
  p.on('pageerror', (e) => fehler.push(e.message.split('\n')[0]));
  sctx = await kontext(browser, { width: 390, height: 844 }, { permissions: [] });
  handy = await sctx.newPage(); handy.setDefaultTimeout(20000);
  handy.on('pageerror', (e) => fehler.push('Handy: ' + e.message.split('\n')[0]));
  await leoEinrichten(p, web.url);
  await geh(p, '/planung?reiter=interaktiv');
  await p.locator('#neu button[data-format=wettkampf]').click();
  const ed = p.locator('.editor'); await ed.waitFor();
  await ed.getByLabel('Titel', { exact: true }).fill('QA Quiz Wettkampf');
  await ed.getByRole('button', { name: 'Text', exact: true }).click();
  await ed.locator('textarea[aria-label=Fragen]').fill(QUIZ);
  await ed.getByRole('button', { name: 'Speichern', exact: true }).first().click();
  await ed.waitFor({ state: 'detached', timeout: 10000 });
  await p.getByText('QA Quiz Wettkampf').first().waitFor({ timeout: 10000 });
  ergebnis.schritte.push('Quiz mit zwei Fragen in der Sammlung angelegt');
  await geh(p, '/schnellstart');
  await p.locator('.frageneditor').waitFor();
  await p.locator('[data-test=schnell-namen]').fill(NAMEN_TEXT);
  await p.locator('.mit .sammlung .chip.runde').filter({ hasText: 'QA Quiz Wettkampf' }).click();
  await p.getByRole('button', { name: 'Starten und an die Tafel' }).click();
  await p.getByRole('dialog', { name: 'Tafel-Ansicht' }).waitFor();
  const code = await raumCode(p);
  await tafelSchliessen(p);
  await p.getByRole('button', { name: 'Link kopieren' }).click();
  const link = await p.evaluate(() => navigator.clipboard.readText());
  await handy.goto('about:blank'); await handy.goto(link);
  await handy.getByText(/Wer bist du/).waitFor();
  await handy.getByRole('button', { name: 'Anna A.', exact: true }).click();
  await handy.getByText(/Schau zur Tafel/).waitFor({ timeout: 10000 });
  await p.locator('.mit .frage').getByRole('button', { name: 'An die Tafel', exact: true }).click();
  await p.getByRole('dialog', { name: 'Tafel-Ansicht' }).waitFor();
  await p.locator('.beamer').getByRole('button', { name: "Los geht's: erste Frage" }).click();
  await p.waitForTimeout(600);
  // Frage 1: am Handy A (richtig)
  await handy.locator('.tasten button, .wahl button').first().click();
  await handy.getByText(/angekommen/i).waitFor({ timeout: 10000 });
  await p.waitForTimeout(800);
  await p.locator('.beamer').getByRole('button', { name: 'Jetzt auflösen' }).click();
  await p.locator('.beamer').getByRole('button', { name: 'Nächste Frage' }).click();
  await p.waitForTimeout(600);
  // Frage 2: wahr/falsch
  await handy.locator('.tasten button, .wahl button').first().click();
  await handy.getByText(/angekommen/i).waitFor({ timeout: 10000 });
  await p.waitForTimeout(800);
  await p.locator('.beamer').getByRole('button', { name: 'Jetzt auflösen' }).click();
  await p.locator('.beamer').getByRole('button', { name: 'Endstand zeigen' }).click();
  await p.getByText(/Endstand/i).first().waitFor({ timeout: 8000 });
  const m = await tafelMessen(p);
  ergebnis.tafel = m;
  await p.screenshot({ path: path.join(BILDER, 'F-080-03-quiz-endstand-1080.png') }).catch(() => {});
  if (m.hoeheUeber > 0 || m.breiteUeber > 0) throw new Error(`Endstand scrollt: ${m.hoeheUeber}/${m.breiteUeber}`);
  if (m.klein < H / 60 - 0.2) ergebnis.hinweise.push(`Endstand: kleinste Schrift ${m.klein.toFixed(1)} px („${m.kleinText}“), Grenze ${(H/60).toFixed(1)} px`);
  if (m.tipp !== null && m.tipp < Math.min(56, H * 0.052) - 1) ergebnis.hinweise.push(`Endstand: kleinste Tippfläche ${m.tipp} px, Grenze ${Math.round(Math.min(56, H*0.052))} px`);
  const [dl] = await Promise.all([
    p.waitForEvent('download', { timeout: 10000 }),
    p.locator('.beamer').getByRole('button', { name: /Ergebnis herunterladen \(CSV\)/ }).click()
  ]);
  const csv = readFileSync(await dl.path(), 'utf8');
  if (!/Anna A\./.test(csv)) throw new Error('CSV enthält Anna A. nicht: ' + csv.slice(0, 120));
  ergebnis.csv = { name: dl.suggestedFilename(), bytes: csv.length, zeilen: csv.trim().split('\n').length };
  ergebnis.schritte.push('Zwei Fragen beantwortet, aufgelöst, Endstand und CSV geprüft');
  await tafelSchliessen(p);
  await p.locator('.mit .unten').getByRole('button', { name: 'Beenden', exact: true }).click();
  await p.getByRole('button', { name: 'Starten und an die Tafel' }).waitFor({ timeout: 10000 });
  ergebnis.schritte.push('Runde beendet');
  // Neuversuch: denselben Eintrag noch einmal starten
  await p.locator('.mit .sammlung .chip.runde').filter({ hasText: 'QA Quiz Wettkampf' }).click();
  await p.getByRole('button', { name: 'Starten und an die Tafel' }).click();
  await p.getByRole('dialog', { name: 'Tafel-Ansicht' }).waitFor();
  await p.locator('.beamer').getByRole('button', { name: "Los geht's: erste Frage" }).waitFor({ timeout: 8000 });
  if (/ENDSTAND/i.test(await p.locator('.beamer').innerText())) throw new Error('Alter Endstand erscheint beim Neuversuch');
  ergebnis.schritte.push('Neuversuch: Startseite mit „Los geht\'s“, kein alter Endstand');
  await tafelSchliessen(p);
  await p.locator('.mit .unten').getByRole('button', { name: 'Beenden', exact: true }).click();
  await p.getByRole('button', { name: 'Starten und an die Tafel' }).waitFor({ timeout: 10000 });
  ergebnis.status = 'bestanden';
} catch (e) {
  ergebnis.fehler.push(e.message.split('\n')[0]);
  try {
    const p = ctx?.pages()[0];
    if (p) { ergebnis.bild = path.join(BILDER, 'vertiefung-quiz-fehler.png'); await p.screenshot({ path: ergebnis.bild }).catch(() => {}); }
    if (handy) { ergebnis.handyText = (await handy.locator('body').innerText().catch(() => '')).slice(0, 300); }
  } catch { /* best effort */ }
} finally {
  ergebnis.seitenfehler = fehler;
  if (fehler.length) { ergebnis.status = 'Fehler'; ergebnis.fehler.push(...fehler); }
  writeFileSync(AUSGABE, JSON.stringify(ergebnis, null, 2));
  await ctx?.close(); await sctx?.close(); web.close(); dienst.stop(); await browser.close();
}
console.log(JSON.stringify(ergebnis, null, 2));
const streng = process.env.LEO_STRENG === '1';
process.exit(ergebnis.status === 'bestanden' && (!streng || !ergebnis.hinweise.length) ? 0 : 1);
