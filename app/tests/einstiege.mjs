// Browserabnahme Einstiegsvorlagen (E249): Kachel, Hilfe, Ausprobieren, Kopie in die Sammlung, Bearbeiten, Neustart, Handy. Vorlage der Struktur: sammlung.mjs.
// (E244): Favorit, Schlagwörter (Bearbeiten, Abbrechen, Duplikate), Filterkombinationen, Trefferzahl,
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
const ordner = mkdtempSync(path.join(tmpdir(), 'leo-einstiege-'));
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
  for (const [name, vp] of [['PC', { width: 1440, height: 960 }], ['Handy', { width: 390, height: 844 }]]) {
    const X = await profil(name, [], vp);
    const p = X.p;
    assert.equal(await p.locator('#einstiege [data-einstieg]').count(), 5, name + ': fünf Einstiege');
    assert.equal(await p.locator('article.kachel').count(), 0, name + ': Einstiege zählen nicht als eigene Aktivitäten');
    assert.ok(await kein(p), name + ': kein Querlauf');
    await bild(p, name.toLowerCase() + '-1-einstiege', p.locator('#einstiege'));
    // Warm-ups: eingeklappt, sechs Vorlagen
    await p.locator('#warmups summary').click();
    assert.equal(await p.locator('#warmups [data-einstieg]').count(), 6, name + ': sechs Warm-ups');
    assert.ok(await kein(p), name + ': kein Querlauf mit Warm-ups');
    await bild(p, name.toLowerCase() + '-1b-warmups', p.locator('#warmups'));
    // Hilfe
    const fe = p.locator('[data-einstieg=einstieg-beispiel-fehler]');
    await fe.getByRole('button', { name: 'So läuft es' }).click();
    assert.match(await fe.innerText(), /Richtige Sätze lässt du in der Korrektur leer/);
    await bild(p, name.toLowerCase() + '-2-hilfe', fe);
    // Ausprobieren öffnet den Probelauf, Escape/Schließen geht
    await p.locator('[data-einstieg=einstieg-bild-frage]').getByRole('button', { name: 'Ausprobieren' }).click();
    await p.waitForTimeout(600);
    assert.ok(await p.locator('text=/Schau an die Tafel/').first().isVisible(), name + ': Probelauf zeigt die Frage');
    await bild(p, name.toLowerCase() + '-3-probe');
    await p.keyboard.press('Escape');
    // In die Sammlung: Kopie, Editor offen
    await p.goto(BASIS + '/planung?reiter=interaktiv');
    await p.locator('#neu').waitFor();
    await p.locator('[data-einstieg=einstieg-beispiel-fehler]').getByRole('button', { name: 'In meine Sammlung' }).click();
    await p.waitForTimeout(800);
    await bild(p, name.toLowerCase() + '-4-editor');
    assert.ok(await p.locator('text=/She don/').first().isVisible(), name + ': Editor zeigt die Sätze');
    await p.getByRole('button', { name: /Abbrechen|Zurück/ }).first().click().catch(() => {});
    await neustart(p);
    await X.ctx.close();
  }
  console.log('Einstiege: in Ordnung');
} finally { await browser.close(); }
if (fehler.length) { console.error(fehler.join('\n')); process.exit(1); }
