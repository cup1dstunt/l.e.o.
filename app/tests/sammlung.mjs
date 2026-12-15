// Browserabnahme „Meine Sammlung ordnen“ (E244): Favorit, Schlagwörter (Bearbeiten, Abbrechen, Duplikate), Filterkombinationen, Trefferzahl,
// leeres Ergebnis, Neustart, Kopie, Löschen, Austauschdatei ohne persönliche Felder, Import, Tastatur, lange Titel, leere Sammlung, iPad.
// Aufruf: npm run sammlung (baut zuerst). Bilder: LEO_BILDER=ordner. Nur erfundene Daten.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync, mkdirSync, mkdtempSync } from 'node:fs';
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
const ordner = mkdtempSync(path.join(tmpdir(), 'leo-sammlung-'));
const T = '2026-12-14T08:00:00.000Z';
const PRIVAT = 'PRIVAT-SCHLAGWORT-Zeugnis';
const LANG = 'Wasser im Alltag – langer Titel zu Trinkwasser und Aggregatzuständen Unverzagtunverzagtunverzagtunverzagtunver'; // 110 Zeichen

const lauf = (id, art, titel, extra, min) => ({ id, art, titel, erstellt: T, geaendert: `2026-12-14T08:${min}:00.000Z`, ...extra,
  folien: art === 'lesen' ? [] : art === 'quiz' ? [{ art: 'quiz', text: `Frage zu ${titel}`, optionen: ['a', 'b'], richtig: 0 }] : [{ art: 'umfrage', text: `Frage zu ${titel}`, optionen: ['a', 'b'] }],
  ...(art === 'lesen' ? { lesetext: 'Dear Ms Test, thank you.', aufgaben: [{ art: 'wfn', text: 'Stimmt das?', richtig: 1 }] } : {}) });
const SAMMLUNG = [
  lauf('q1', 'quiz', LANG, { fach: 'Englisch' }, '01'),
  lauf('q2', 'quiz', 'Wirtschaft kompakt', { fach: 'Wirtschaft' }, '02'),
  lauf('l1', 'lesen', 'Business Letter', { fach: 'Englisch' }, '03'),
  lauf('f1', 'folge', 'Stimmungsbild', { fach: 'Politik' }, '04'),
  lauf('f2', 'folge', 'Ohne Angaben', {}, '05')
];

const browser = await chromium.launch(process.env.LEO_CHROMIUM ? { executablePath: process.env.LEO_CHROMIUM } : {});
const fehler = [];
async function profil(name, runden, viewport) {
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
  daten.einstellungen.mitRunden = structuredClone(runden);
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
const zahl = (p) => p.locator('article.kachel').count();
const treffer = (p) => p.locator('[data-test=trefferzahl]').innerText();
const titelListe = async (p) => (await p.locator('article.kachel .kt').allInnerTexts()).map((t) => t.slice(0, 12));
const kein = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
async function neustart(p) {
  await p.waitForTimeout(1500); // die App speichert nach 300 ms und beim Verlassen; ein sofortiges Neuladen des Testbrowsers ist kein Alltag
  await p.reload();
  await p.locator('#neu').waitFor({ timeout: 15000 });
}
async function wortSpeichern(p, titel, text) {
  const k = kachel(p, titel);
  await k.getByRole('button', { name: 'Schlagwörter' }).click();
  const ed = k.locator('[data-test=schlagwort-editor]');
  await ed.waitFor();
  for (const w of text) { await ed.getByLabel('Neues Schlagwort').fill(w); await p.keyboard.press('Enter'); }
  await ed.getByRole('button', { name: 'Speichern' }).click();
  await ed.waitFor({ state: 'detached' });
}

try {
  // ───── Leere Sammlung ─────
  const E = await profil('leer', [], { width: 1440, height: 960 });
  assert.equal(await E.p.locator('#sammlung').count(), 0, 'ohne Aktivitäten kein Sammlungsteil');
  assert.equal(await E.p.locator('[data-test=leer]').count(), 1);
  assert.equal(await E.p.locator('[data-test=nur-favoriten]').count(), 0, 'keine Filter ohne Inhalt');
  await E.ctx.close();

  // ───── Desktop ─────
  const A = await profil('PC', SAMMLUNG, { width: 1440, height: 960 });
  const a = A.p;
  assert.equal(await zahl(a), 5);
  assert.equal(await treffer(a), '5 Aktivitäten');
  assert.equal(await a.locator('[data-test=filter-zuruecksetzen]').count(), 0, 'ohne Filter kein Zurücksetzen');
  assert.equal(await a.getByRole('group', { name: 'Schlagwörter', exact: true }).count(), 0, 'Schlagwörter nur auf Wunsch: ohne vergebene Wörter keine Leiste');
  assert.equal(await a.locator('.wortchip').count(), 0);
  assert.equal(await kein(a), true, 'langer Titel: kein Seitwärtsscrollen');
  await bild(a, 'pc-1-ausgangslage');

  // Favorit
  const stern = (t) => kachel(a, t).locator('[data-test=favorit]');
  assert.equal(await stern('Wirtschaft').getAttribute('aria-pressed'), 'false');
  assert.match(await stern('Wirtschaft').getAttribute('aria-label'), /^Favorit: Wirtschaft kompakt/);
  assert.equal(await stern('Wirtschaft').evaluate(e => !e.textContent.trim() && !!e.querySelector('svg')), true, 'schlichtes SVG, kein Emoji');
  await stern('Wirtschaft').focus();
  await a.keyboard.press('Space'); // Tastatur
  assert.equal(await stern('Wirtschaft').getAttribute('aria-pressed'), 'true');
  await stern('Business').click();
  assert.equal(await zahl(a), 5, 'keine doppelten Karten');
  assert.deepEqual(await titelListe(a), ['Ohne Angaben', 'Stimmungsbil', 'Business Let', 'Wirtschaft k', 'Wasser im Al'], 'Reihenfolge springt nicht');
  const favFilter = a.locator('[data-test=nur-favoriten]');
  await favFilter.click();
  assert.equal(await favFilter.getAttribute('aria-pressed'), 'true');
  assert.deepEqual(await titelListe(a), ['Business Let', 'Wirtschaft k']);
  assert.equal(await treffer(a), '2 von 5 Aktivitäten');
  await a.locator('[data-test=filter-zuruecksetzen]').click();
  assert.equal(await zahl(a), 5);
  assert.equal(await a.locator('[data-test=filter-zuruecksetzen]').count(), 0);
  await stern('Business').click(); // wieder aus
  assert.equal(await stern('Business').getAttribute('aria-pressed'), 'false');

  // Schlagwörter: Escape speichert nichts, Fokus kehrt zurück
  const wk = (t) => kachel(a, t).getByRole('button', { name: 'Schlagwörter' });
  await wk('Business').focus();
  await a.keyboard.press('Enter');
  const ed = kachel(a, 'Business').locator('[data-test=schlagwort-editor]');
  await ed.waitFor();
  assert.equal(await ed.getByLabel('Neues Schlagwort').evaluate(e => document.activeElement === e), true, 'Eingabe hat den Fokus');
  await a.keyboard.type('  B1 ');
  await a.keyboard.press('Enter');
  await a.keyboard.type('Outlining');
  await a.keyboard.press('Escape');
  await ed.waitFor({ state: 'detached' });
  assert.equal(await a.evaluate(() => document.activeElement?.textContent), 'Schlagwörter', 'Fokus zurück beim Auslöser');
  assert.equal(await a.locator('.wortchip').count(), 0, 'Escape: nichts gespeichert');
  assert.equal(await a.getByRole('group', { name: 'Schlagwörter', exact: true }).count(), 0);
  // Abbrechen speichert nichts
  await wk('Business').click();
  await ed.getByLabel('Neues Schlagwort').fill('B1, Outlining');
  await ed.getByRole('button', { name: 'Abbrechen' }).click();
  await ed.waitFor({ state: 'detached' });
  assert.equal(await a.locator('.wortchip').count(), 0, 'Abbrechen: nichts gespeichert');
  await neustart(a);
  assert.equal(await a.locator('.wortchip').count(), 0, 'nach Neustart weiterhin nichts');
  // Speichern: Leerraum bereinigen, Duplikate (Groß/klein) ignorieren
  await wk('Business').click();
  const eing = ed.getByLabel('Neues Schlagwort');
  await eing.fill('  B1  ,  Outlining ');
  await a.keyboard.press('Enter');
  await eing.fill('b1');
  await a.keyboard.press('Enter');
  assert.match(await ed.locator('.meldung').innerText(), /„b1“ ist schon dabei/);
  assert.equal(await ed.locator('.wort').count(), 2, 'Duplikat nicht doppelt');
  await eing.fill('Marketing');
  await bild(a, 'pc-2-schlagwort-editor', kachel(a, 'Business')); // Eingabe noch nicht bestätigt
  await ed.getByRole('button', { name: 'Speichern' }).click(); // das getippte Wort geht nicht verloren
  await ed.waitFor({ state: 'detached' });
  assert.deepEqual(await kachel(a, 'Business').locator('.wortchip').allInnerTexts(), ['B1', 'Outlining', 'Marketing']);
  // Vorschläge: vorhandene Begriffe werden angeboten
  await wk('Stimmungsbild').click();
  const ed2 = kachel(a, 'Stimmungsbild').locator('[data-test=schlagwort-editor]');
  assert.deepEqual((await ed2.locator('.vorschlaege .chip').allInnerTexts()).sort(), ['B1', 'Marketing', 'Outlining']);
  await ed2.getByLabel('Neues Schlagwort').fill('mark');
  assert.deepEqual(await ed2.locator('.vorschlaege .chip').allInnerTexts(), ['Marketing'], 'Vorschläge folgen der Eingabe');
  await ed2.locator('.vorschlaege .chip', { hasText: 'Marketing' }).click();
  await ed2.getByLabel('Neues Schlagwort').fill('marketing'); // andere Schreibweise = Duplikat
  await a.keyboard.press('Enter');
  assert.equal(await ed2.locator('.wort').count(), 1);
  await ed2.getByRole('button', { name: 'Marketing entfernen' }).click(); // Wort im Entwurf entfernen, dann Abbrechen: unverändert
  assert.equal(await ed2.locator('.wort').count(), 0);
  await ed2.getByRole('button', { name: 'Abbrechen' }).click();
  assert.equal(await kachel(a, 'Stimmungsbild').locator('.wortchip').count(), 0);
  await wortSpeichern(a, 'Stimmungsbild', ['marketing', 'B1']);
  await wortSpeichern(a, 'Wirtschaft', ['b1']);
  await wortSpeichern(a, 'Ohne Angaben', ['Outlining']);
  assert.equal(await kachel(a, 'Stimmungsbild').locator('.wortchip').first().innerText(), 'marketing', 'jede Karte behält ihre Schreibweise');
  // Filterleiste mit Schlagwörtern
  const leiste = a.getByRole('group', { name: 'Schlagwörter', exact: true }).first();
  await leiste.waitFor();
  assert.deepEqual((await a.locator('[data-test=filter-wort]').allTextContents()).map((t) => t.replace(/\s+/g, ' ').trim()), ['B1 3', 'Marketing 2', 'Outlining 2']);
  await bild(a, 'pc-3-mit-schlagwoertern');

  // Filterkombinationen
  const wort = (w) => a.locator('[data-test=filter-wort]', { hasText: new RegExp('^' + w) });
  await wort('B1').click();
  assert.deepEqual((await titelListe(a)).sort(), ['Business Let', 'Stimmungsbil', 'Wirtschaft k']);
  assert.equal(await treffer(a), '3 von 5 Aktivitäten');
  await wort('Marketing').click();
  assert.deepEqual((await titelListe(a)).sort(), ['Business Let', 'Stimmungsbil'], 'alle gewählten Wörter müssen zutreffen');
  assert.match(await a.locator('.woerter').first().innerText(), /alle gewählten/);
  await wort('Outlining').click();
  assert.deepEqual(await titelListe(a), ['Business Let'], 'drei Wörter');
  await wort('Marketing').click(); // B1 + Outlining
  await a.locator('[data-test=nur-favoriten]').click(); // Favorit ist nur „Wirtschaft kompakt“ (B1, ohne Outlining) → leer
  assert.equal(await zahl(a), 0);
  assert.equal(await treffer(a), 'Keine Treffer in 5 Aktivitäten');
  assert.match(await a.locator('[data-test=leer-treffer]').innerText(), /Nichts passt/);
  assert.equal(await a.locator('[data-test=nur-favoriten]').isVisible(), true, 'Filter bleiben bei leerem Ergebnis erreichbar');
  assert.equal(await a.locator('[data-test=filter-zuruecksetzen]').isVisible(), true);
  assert.equal(await a.getByLabel('Elemente suchen').isVisible(), true);
  await bild(a, 'pc-4-leeres-ergebnis');
  await wort('Outlining').click(); // nur noch B1 + Favoriten
  assert.deepEqual(await titelListe(a), ['Wirtschaft k'], 'B1 + Favoriten');
  // Fach, Format, Suche, noch nicht geplant zusätzlich
  await a.locator('select[aria-label=Fach]').selectOption('Wirtschaft');
  assert.equal(await zahl(a), 1);
  await a.locator('select[aria-label=Fach]').selectOption('Englisch');
  assert.equal(await zahl(a), 0, 'Fach Englisch + B1 + Favorit = nichts');
  await a.locator('[data-test=filter-zuruecksetzen]').click();
  assert.equal(await zahl(a), 5);
  assert.equal(await a.locator('select[aria-label=Fach]').inputValue(), '', 'Zurücksetzen löscht auch das Fach');
  await a.getByLabel('Elemente suchen').fill('OUTLIN');
  assert.deepEqual((await titelListe(a)).sort(), ['Business Let', 'Ohne Angaben'], 'Suche findet Schlagwörter, Groß/klein egal');
  await a.getByRole('group', { name: 'Art' }).getByRole('button', { name: 'Lesen' }).click();
  assert.deepEqual(await titelListe(a), ['Business Let']);
  await a.getByRole('button', { name: 'noch nicht geplant' }).click();
  assert.equal(await zahl(a), 1);
  assert.equal(await treffer(a), '1 von 5 Aktivitäten');
  await a.locator('[data-test=filter-zuruecksetzen]').click();
  // Karte: Schlagwort-Chip filtert
  await kachel(a, 'Business').locator('.wortchip', { hasText: 'Outlining' }).click();
  assert.equal(await zahl(a), 2);
  assert.equal(await wort('Outlining').getAttribute('aria-pressed'), 'true');
  await a.locator('[data-test=filter-zuruecksetzen]').click();

  // Neustart: Favorit und Schlagwörter bleiben
  await neustart(a);
  assert.equal(await stern('Wirtschaft').getAttribute('aria-pressed'), 'true');
  assert.deepEqual(await kachel(a, 'Business').locator('.wortchip').allInnerTexts(), ['B1', 'Outlining', 'Marketing']);

  // Kopie: Schlagwörter ja, Favorit nein
  await stern('Wirtschaft').click(); await stern('Wirtschaft').click();
  await kachel(a, 'Wirtschaft').getByRole('button', { name: 'Kopie' }).click();
  await a.locator('.arbeitsplatz').waitFor();
  await a.getByRole('button', { name: 'Abbrechen' }).first().click();
  await a.locator('#sammlung').waitFor();
  assert.equal(await zahl(a), 6);
  const kopie = kachel(a, 'Wirtschaft kompakt (Kopie)');
  assert.deepEqual(await kopie.locator('.wortchip').allInnerTexts(), ['b1']);
  assert.equal(await kopie.locator('[data-test=favorit]').getAttribute('aria-pressed'), 'false', 'Kopie ohne Favoritenstatus');
  assert.equal(await a.locator('[data-element=q2] [data-test=favorit]').getAttribute('aria-pressed'), 'true', 'Original behält den Favoriten');

  // Löschen: kein verwaister Begriff
  await wortSpeichern(a, 'Ohne Angaben', ['Outlining', 'Einmalig']);
  await wort('Einmalig').click();
  assert.deepEqual(await titelListe(a), ['Ohne Angaben']);
  await kachel(a, 'Ohne Angaben').getByRole('button', { name: 'Löschen' }).click();
  assert.equal(await a.locator('[data-test=filter-wort]', { hasText: 'Einmalig' }).count(), 0, 'Begriff verschwindet mit dem letzten Eintrag');
  assert.equal(await zahl(a), 5, 'gewähltes, nicht mehr vorhandenes Schlagwort fällt aus dem Filter');
  assert.equal(await a.locator('[data-test=filter-zuruecksetzen]').count(), 0);
  await a.getByRole('button', { name: 'Rückgängig' }).click(); // Rückgängig bringt Eintrag samt Schlagwörtern zurück
  assert.deepEqual(await kachel(a, 'Ohne Angaben').locator('.wortchip').allInnerTexts(), ['Outlining', 'Einmalig']);
  assert.equal(await zahl(a), 6);
  await kachel(a, 'Ohne Angaben').getByRole('button', { name: 'Löschen' }).click();
  await a.getByText(/entfernt/).first().waitFor();
  assert.equal(await zahl(a), 5);

  // Austauschdatei: privater Begriff, Einzel- und Mehrfachauswahl
  await wortSpeichern(a, 'Business', [PRIVAT]);
  await stern('Business').click();
  const dlg = a.locator('dialog[data-modus=export]');
  const laden = async (name) => {
    const [dl] = await Promise.all([a.waitForEvent('download'), dlg.getByRole('button', { name: 'Datei herunterladen' }).click()]);
    const ziel = path.join(ordner, name); await dl.saveAs(ziel); return readFileSync(ziel, 'utf8');
  };
  await kachel(a, 'Business').getByRole('button', { name: 'Als Datei teilen' }).click();
  await dlg.waitFor();
  assert.ok(!(await dlg.innerText()).includes(PRIVAT), 'der Dialog nennt keine Begriffe');
  const einzeln = await laden('einzeln.json');
  assert.ok(!einzeln.includes(PRIVAT) && !/favorit|schlagwoerter|Outlining/.test(einzeln), 'Einzelexport ohne persönliche Felder');
  await dlg.getByRole('button', { name: 'Fertig' }).click();
  await kachel(a, 'Business').getByRole('button', { name: 'Als Datei teilen' }).click();
  await dlg.getByRole('button', { name: /Weitere Aktivitäten/ }).click();
  for (const t of ['Stimmungsbild', 'Wirtschaft kompakt']) await dlg.getByLabel(new RegExp(t)).first().check();
  const mehr = await laden('mehrere.json');
  assert.ok(!mehr.includes(PRIVAT) && !/favorit|schlagwoerter|Outlining|Marketing/.test(mehr), 'Mehrfachexport ohne persönliche Felder');
  assert.ok(JSON.parse(mehr).aktivitaeten.length >= 3);
  await dlg.getByRole('button', { name: 'Fertig' }).click();
  assert.equal(await zahl(a), 5, 'Export ändert nichts an der Sammlung');
  await a.locator('[data-element=l1] [data-test=favorit]').getAttribute('aria-pressed').then(v => assert.equal(v, 'true'));

  // Import: Datei mit persönlichen Feldern setzt sie nicht
  const quelle = JSON.parse(einzeln);
  quelle.aktivitaeten[0].favorit = true;
  quelle.aktivitaeten[0].schlagwoerter = [PRIVAT, 'Fremd'];
  quelle.aktivitaeten[0].titel = 'Fremde Aktivität';
  await a.getByRole('button', { name: 'Aus Datei importieren' }).click();
  const dlgI = a.locator('dialog[data-modus=import]');
  await dlgI.locator('input[type=file]').setInputFiles({ name: 'fremd.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(quelle)) });
  await dlgI.locator('[data-test=teilen-uebernehmen]').click();
  await a.locator('.arbeitsplatz').waitFor();
  await a.getByRole('button', { name: 'Abbrechen' }).first().click();
  await a.locator('#sammlung').waitFor();
  const fremd = kachel(a, 'Fremde Aktivität');
  assert.equal(await fremd.count(), 1);
  assert.equal(await fremd.locator('.wortchip').count(), 0, 'Import setzt keine Schlagwörter');
  assert.equal(await fremd.locator('[data-test=favorit]').getAttribute('aria-pressed'), 'false', 'Import setzt keinen Favoriten');
  assert.equal(await a.locator('[data-test=filter-wort]', { hasText: 'Fremd' }).count(), 0);

  // Tastatur: Tab erreicht Stern und Schlagwörter in sinnvoller Reihenfolge
  await kachel(a, 'Stimmungsbild').locator('[data-test=favorit]').focus();
  const namen = [];
  for (let i = 0; i < 7; i++) { await a.keyboard.press('Tab'); namen.push(await a.evaluate(() => document.activeElement?.textContent?.trim())); }
  assert.ok(namen.includes('Schlagwörter'), 'Schlagwörter per Tab erreichbar: ' + namen.join(' | '));
  await bild(a, 'pc-5-sammlung');
  await a.screenshot({ path: BILDER ? path.join(BILDER, 'pc-6-vollbild.png') : undefined, fullPage: false }).catch(() => {});
  await A.ctx.close();

  // ───── iPad (hochkant und quer, Touch) ─────
  for (const [name, vp] of [['ipad-hoch', { width: 820, height: 1180 }], ['ipad-quer', { width: 1180, height: 820 }]]) {
    const B = await profil(name, SAMMLUNG.map((r, i) => i === 2 ? { ...r, favorit: true, schlagwoerter: ['B1', 'Outlining'] } : i === 3 ? { ...r, schlagwoerter: ['Marketing', 'B1', 'Ein sehr langes Schlagwort zum Umbrechen'] } : r), vp);
    const b = B.p;
    assert.equal(await kein(b), true, name + ': kein Seitwärtsscrollen');
    // Tippziele mindestens 44 px
    const kleinste = await b.locator('article.kachel [data-test=favorit]').first().boundingBox();
    assert.ok(kleinste.width >= 44 && kleinste.height >= 44, 'Stern als Tippfläche ≥ 44 px');
    await b.locator('[data-test=filter-wort]', { hasText: /^B1/ }).tap();
    assert.equal(await zahl(b), 2);
    await b.locator('[data-test=nur-favoriten]').tap();
    assert.equal(await zahl(b), 1);
    await bild(b, name + '-1-gefiltert');
    await b.locator('[data-test=filter-zuruecksetzen]').tap();
    await kachel(b, 'Stimmungsbild').getByRole('button', { name: 'Schlagwörter' }).tap();
    await kachel(b, 'Stimmungsbild').locator('[data-test=schlagwort-editor]').waitFor();
    assert.equal(await kein(b), true, name + ': Editor sprengt die Breite nicht');
    await bild(b, name + '-2-editor');
    await bild(b, name + '-3-seite');
    await B.ctx.close();
  }
} catch (e) {
  fehler.push('Abbruch: ' + (e?.stack ?? e));
  console.log(e);
} finally {
  await browser.close();
}
if (fehler.length) { console.log('FEHLER:\n  ' + fehler.join('\n  ')); process.exit(1); }
console.log('Meine Sammlung ordnen: alle Browserprüfungen bestanden');
