// Browserabnahme „Aktivitäten als Datei teilen“ (E242): zwei getrennte Browserprofile (je eigener Speicher), Download in Profil A,
// Öffnen in Profil B, Vorschau, Abbrechen, Fehlerfälle, Konflikt, Mehrfachauswahl, Tastatur, lange Titel, leere Sammlung.
// Aufruf: npm run teilen  (baut zuerst). Bilder: LEO_BILDER=ordner. Nur erfundene Daten.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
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
const ordner = mkdtempSync(path.join(tmpdir(), 'leo-teilen-'));
const T = '2026-12-14T08:00:00.000Z';
const LANG = 'Wasser im Alltag – langer Titel zu Trinkwasser und Aggregatzuständen Unverzagtunverzagtunverzagtunverzagtunver'; // 110 Zeichen, ohne Leerzeichen am Ende

const quiz = { id: 'q1', art: 'quiz', titel: LANG, fach: 'Englisch', sek: 20, tempo: true, knapp: true, erstellt: T, geaendert: T,
  stufen: [{ name: 'Start', faktor: 1 }, { name: 'Profi', faktor: 2 }],
  gelaufen: [{ datum: '2026-12-01', klasse: 'FANTASIE-9a', anteil: 0.7 }],
  folien: [
    { art: 'quiz', text: 'Wie viel Prozent der Erde sind Wasser?', optionen: ['70 %', '30 %'], richtig: 0, stufe: 1 },
    { art: 'schaetzen', text: 'Liter pro Tag?', richtig: 125, toleranz: 60, stufe: 2 },
    { art: 'frei', text: 'Nenne ein Beispiel', muster: ['Regen'], stufe: 2 }] };
const lesen = { id: 'l1', art: 'lesen', titel: 'Business Letter', folien: [], lesetext: 'Dear Ms Test,\n\nthank you for your offer.', lesezeit: 2, team: 3, erstellt: T, geaendert: T,
  aufgaben: [{ art: 'auswahl', text: 'Who writes?', optionen: ['A', 'B'], richtig: 1 }, { art: 'wfn', text: 'The offer is rejected.', richtig: 1 }] };
const folge = { id: 'f1', art: 'folge', titel: 'Stimmung und Wiederholung', erstellt: T, geaendert: T, folien: [
  { art: 'ampel', text: 'Wie geht es?' }, { art: 'umfrage', text: 'Welche?', optionen: ['a', 'b'] },
  { art: 'luecken', text: 'Ich ___ gern.', luecken: ['singe'] }] };
const einzel = { id: 'e1', art: 'folge', titel: 'Eine Umfrage', erstellt: T, geaendert: T, folien: [{ art: 'umfrage', text: 'Q?', optionen: ['ja', 'nein'] }] };

const browser = await chromium.launch(process.env.LEO_CHROMIUM ? { executablePath: process.env.LEO_CHROMIUM } : {});
const fehler = [];
async function profil(name, runden, viewport = { width: 1440, height: 960 }) {
  // Eigener Kontext = eigenes Browserprofil (Speicher, IndexedDB, Cookies sind getrennt)
  const ctx = await browser.newContext({ viewport, serviceWorkers: 'block', acceptDownloads: true, hasTouch: viewport.width < 1200 });
  const p = await ctx.newPage();
  await p.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== BASIS || url.pathname.startsWith('/abgleich/')) return route.fulfill({ status: 503, body: '{}' });
    const file = path.resolve(BUILD, decodeURIComponent(url.pathname).slice(1));
    if (!file.startsWith(BUILD + path.sep) && file !== BUILD) return route.abort();
    const quelle = existsSync(file) && statSync(file).isFile() ? file : path.join(BUILD, 'index.html');
    return route.fulfill({ contentType: TYP[path.extname(quelle)] ?? 'application/octet-stream', body: readFileSync(quelle) });
  });
  p.on('pageerror', e => fehler.push(`${name}: ${e.message}`));
  await p.goto(BASIS);
  await p.getByText('Ich habe eine L.E.O.-Datei').click();
  const daten = JSON.parse(readFileSync(SICHERUNG, 'utf8'));
  if (runden.length) daten.einstellungen.mitRunden = structuredClone(runden);
  await p.locator('input[type=file]').setInputFiles({ name: 'fantasie.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(daten)) });
  await p.locator('input[type=password]').first().fill(PW);
  await p.getByRole('button', { name: /Einspielen und starten/ }).click();
  await p.locator('input[type=password]').nth(1).fill(PW);
  await p.getByRole('button', { name: /Einspielen und starten/ }).click();
  await p.getByRole('button', { name: 'Später' }).click({ timeout: 5000 }).catch(() => {});
  await p.goto(BASIS + '/planung?reiter=interaktiv');
  await p.locator('#neu').waitFor();
  return { ctx, p };
}
const bild = async (p, name, el) => { if (BILDER) await (el ?? p).screenshot({ path: path.join(BILDER, name + '.png') }); };
const kachel = (p, titel) => p.locator('article.kachel').filter({ hasText: titel });
async function herunterladen(p, dlg, name) {
  const [dl] = await Promise.all([p.waitForEvent('download'), dlg.getByRole('button', { name: 'Datei herunterladen' }).click()]);
  const ziel = path.join(ordner, name);
  await dl.saveAs(ziel);
  return { ziel, vorgeschlagen: dl.suggestedFilename() };
}

try {
  // ───── Profil A: teilen ─────
  const A = await profil('A', [quiz, lesen, folge, einzel]);
  const a = A.p;
  const dlgA = a.locator('dialog[data-modus=export]');
  const knopfQ = kachel(a, 'Unverzagt').getByRole('button', { name: 'Als Datei teilen' });
  await knopfQ.focus();
  await a.keyboard.press('Enter');
  await dlgA.waitFor();
  assert.match(await dlgA.innerText(), /Umfang/);
  assert.match(await dlgA.innerText(), /3 Fragen und Aufgaben/);
  assert.match(await dlgA.innerText(), /richtigen Antworten und Musterlösungen/);
  assert.match(await dlgA.innerText(), /Rundencodes/);
  assert.match(await dlgA.locator('[data-test=rechte-hinweis]').innerText(), /Namen.*Nutzungsrechte/s);
  await dlgA.getByText(/In deiner Auswahl weggelassen/).click();
  assert.match(await dlgA.innerText(), /Einsatzverlauf/, 'Ausgelassenes wird gemeldet');
  // Tastatur: am Dialogende springt der Fokus zur Browserleiste, nie auf die Seite dahinter
  for (let i = 0; i < 12; i++) { await a.keyboard.press('Tab'); assert.ok(await a.evaluate(() => !!document.activeElement?.closest('dialog') || document.activeElement === document.body), 'Fokus nie hinter dem Dialog (Tab ' + i + ')'); }
  assert.equal(await dlgA.evaluate(d => d.scrollWidth <= d.clientWidth + 1), true, 'kein Seitwärtsscrollen im Dialog');
  await bild(a, 'a1-teilen-pc', dlgA);
  await bild(a, 'a1-teilen-pc-seite');
  // Escape bricht ab, Fokus kehrt zurück, nichts passiert
  await a.keyboard.press('Escape');
  await dlgA.waitFor({ state: 'detached' });
  await a.waitForFunction(() => document.activeElement?.textContent === 'Als Datei teilen', null, { timeout: 3000 }); // Fokus zurück beim Auslöser
  // Einzeln herunterladen
  await knopfQ.click();
  await dlgA.waitFor();
  const einzelDatei = await herunterladen(a, dlgA, 'einzeln.json');
  assert.match(einzelDatei.vorgeschlagen, /^leo-aktivitaet-wasser-im-alltag.*\.json$/);
  await dlgA.getByText(/Heruntergeladen als/).waitFor();
  await bild(a, 'a2-heruntergeladen-pc', dlgA);
  await dlgA.getByRole('button', { name: 'Fertig' }).click();
  const jsonA = JSON.parse(readFileSync(einzelDatei.ziel, 'utf8'));
  assert.equal(jsonA.format, 'leo-aktivitaeten');
  assert.equal(jsonA.aktivitaeten.length, 1);
  assert.ok(!/FANTASIE|gelaufen|erstellt|geaendert/.test(readFileSync(einzelDatei.ziel, 'utf8')), 'keine Nutzungsdaten in der Datei');
  // Mehrfachauswahl nach dem Einzelablauf: Leserennen + Folge dazu
  await kachel(a, 'Business Letter').getByRole('button', { name: 'Als Datei teilen' }).click();
  await dlgA.waitFor();
  await dlgA.getByRole('button', { name: /Weitere Aktivitäten/ }).click();
  await dlgA.getByLabel(/Stimmung und Wiederholung/).check();
  await dlgA.getByLabel(/Eine Umfrage/).check();
  assert.match(await dlgA.innerText(), /3 Aktivitäten/);
  const mehrDatei = await herunterladen(a, dlgA, 'mehrere.json');
  assert.equal(mehrDatei.vorgeschlagen, 'leo-aktivitaeten-3.json');
  await dlgA.getByRole('button', { name: 'Fertig' }).click();
  // Einzelne Auswahl lässt sich nicht auf null bringen
  await kachel(a, 'Eine Umfrage').getByRole('button', { name: 'Als Datei teilen' }).click();
  assert.equal(await dlgA.locator('input[type=checkbox]').first().isDisabled(), true);
  await a.keyboard.press('Escape');
  // Sammlung von A ist unverändert
  assert.equal(await a.locator('article.kachel').count(), 4);

  // ───── Profil B: leere Sammlung, öffnen ─────
  const B = await profil('B', [], { width: 1024, height: 1366 }); // iPad hochkant
  const b = B.p;
  assert.equal(await b.locator('article.kachel').count(), 0, 'leere Sammlung');
  const dlgB = b.locator('dialog[data-modus=import]');
  const importKnopf = b.getByRole('button', { name: 'Aus Datei importieren' });
  await importKnopf.waitFor();
  await importKnopf.tap();
  await dlgB.waitFor();
  const eingabe = dlgB.locator('input[type=file]');
  // Fehlerfälle: nichts verändert
  const faelle = [
    ['kaputt.json', '{nicht json', /keine gültige/],
    ['fremd.json', '{"a":1}', /Format nicht erkannt/],
    ['neu.json', JSON.stringify({ ...jsonA, version: 7 }), /Version 7/],
    ['leer.json', '', /leer/],
    ['falsch.json', JSON.stringify({ ...jsonA, aktivitaeten: [{ ...jsonA.aktivitaeten[0], folien: [{ art: 'quiz', text: 'x', optionen: ['a'], richtig: 4 }] }] }), /Antwort/]
  ];
  for (const [name, inhalt, muster] of faelle) {
    await eingabe.setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(inhalt) });
    await dlgB.locator('.fehler').waitFor();
    assert.match(await dlgB.locator('.fehler').innerText(), muster, name);
    assert.match(await dlgB.locator('.fehler').innerText(), /Es wurde nichts geändert/);
    assert.equal(await dlgB.getByRole('button', { name: /übernehmen/ }).count(), 0);
  }
  await bild(b, 'b1-fehler-ipad', dlgB);
  // Vorschau, Abbrechen verändert nichts
  await eingabe.setInputFiles(einzelDatei.ziel);
  await dlgB.locator('[data-test=teilen-uebernehmen]').waitFor();
  assert.match(await dlgB.innerText(), /Quiz · 3 Fragen/);
  assert.match(await dlgB.innerText(), /Unverzagt/);
  assert.match(await dlgB.innerText(), /mit Lösungen/);
  assert.equal(await dlgB.evaluate(d => d.scrollWidth <= d.clientWidth + 1), true, 'lange Titel brechen um');
  await bild(b, 'b2-vorschau-ipad', dlgB);
  await bild(b, 'b2-vorschau-ipad-seite');
  await dlgB.getByRole('button', { name: 'Abbrechen' }).click();
  await dlgB.waitFor({ state: 'detached' });
  assert.equal(await b.locator('article.kachel').count(), 0, 'Abbrechen ändert nichts');
  // Übernehmen: Kopie wird direkt bearbeitbar
  await importKnopf.click();
  await eingabe.setInputFiles(einzelDatei.ziel);
  await dlgB.locator('[data-test=teilen-uebernehmen]').click();
  const editor = b.locator('.editor');
  await editor.waitFor();
  assert.match(await editor.getByLabel('Titel', { exact: true }).inputValue(), /^Wasser im Alltag/);
  await editor.getByRole('button', { name: 'Abbrechen' }).first().click();
  assert.equal(await b.locator('article.kachel').count(), 1, 'Kopie liegt in der Sammlung');
  // Dieselbe Datei nochmals: Konflikt gemeldet, zweite Kopie mit Nummer
  await importKnopf.click();
  await eingabe.setInputFiles(einzelDatei.ziel);
  await dlgB.locator('[data-test=teilen-uebernehmen]').waitFor();
  assert.match(await dlgB.innerText(), /schon in deiner Sammlung/);
  await dlgB.locator('[data-test=teilen-uebernehmen]').click();
  await editor.waitFor();
  assert.match(await editor.getByLabel('Titel', { exact: true }).inputValue(), /\(2\)$/);
  await editor.getByRole('button', { name: 'Abbrechen' }).first().click();
  assert.equal(await b.locator('article.kachel').count(), 2);
  // Mehrere aus einer Datei, eine abgewählt
  await importKnopf.click();
  await eingabe.setInputFiles(mehrDatei.ziel);
  await dlgB.locator('[data-test=teilen-uebernehmen]').waitFor();
  assert.equal(await dlgB.locator('ul[aria-label=Vorschau] li').count(), 3);
  await dlgB.locator('ul[aria-label=Vorschau] li').nth(2).locator('input').uncheck();
  await bild(b, 'b3-mehrere-ipad', dlgB);
  await dlgB.locator('[data-test=teilen-uebernehmen]').click();
  await b.getByText('2 Aktivitäten in deine Sammlung übernommen').waitFor();
  assert.equal(await b.locator('article.kachel').count(), 4);
  await bild(b, 'b4-sammlung-ipad');

  // Export–Import–Export über zwei Profile: B teilt das Leserennen zurück, gleicher Inhalt wie in A
  await kachel(b, 'Business Letter').getByRole('button', { name: 'Als Datei teilen' }).click();
  const zurueck = await herunterladen(b, b.locator('dialog[data-modus=export]'), 'zurueck.json');
  await b.keyboard.press('Escape');
  const x = JSON.parse(readFileSync(zurueck.ziel, 'utf8')).aktivitaeten[0];
  const y = JSON.parse(readFileSync(mehrDatei.ziel, 'utf8')).aktivitaeten.find(t => t.titel === 'Business Letter');
  assert.deepEqual({ ...x, id: 0 }, { ...y, id: 0 });

  // Desktop-Bild der Importvorschau mit Konflikt
  const C = await profil('C', [einzel]);
  await C.p.getByRole('button', { name: 'Aus Datei importieren' }).click();
  await C.p.locator('dialog input[type=file]').setInputFiles(mehrDatei.ziel);
  await C.p.locator('[data-test=teilen-uebernehmen]').waitFor();
  await bild(C.p, 'c1-vorschau-pc', C.p.locator('dialog'));
  assert.deepEqual(fehler, [], 'keine Skriptfehler');
  console.log('Teilen: zwei Profile, Download, Vorschau, Abbrechen, 5 Fehlerfälle, Konflikt, Mehrfachauswahl, Tastatur, lange Titel, leere Sammlung geprüft.');
} finally { await browser.close(); }
