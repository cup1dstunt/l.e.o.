// Test 02: Zwei Lehrkräfte, ein Windows-Benutzerprofil (gemeinsames Browserprofil) gegenüber einem frischen Profil.
// Geprüft wird der Lehrerwechsel am Klassenraum-PC: Was sieht Lehrkraft B, wenn A nur gesperrt bzw. das Fenster
// geschlossen hat, und was bleibt nach „Abmelden“ (Fremder Rechner) liegen. Nur erfundene Daten.
// Aufruf: node docs/qa/live-iserv/tests/02-profil.mjs
import { existsSync, mkdtempSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium } from './lib.mjs';
import {
  BUILD_LIVE, PW_A, PW_B, NAME_A, NAME_B, FRAGE, ANTWORT, SCHULCODE,
  starteAppServer, starteBriefkasten, starteProfil, klassenDatei, anmelden, briefkastenEintragen,
  tafelZu, starteFreieFrage, handyAntwortet, linkKopieren, anzahlAntworten,
  speicherstand, klartextSuche, teststand, schreibeErgebnis, freierPort, schlaf
} from './lib.mjs';

if (!existsSync(path.join(BUILD_LIVE, 'index.html'))) { console.error('Erst npm run leolive bauen (LEO_EDITION=live)'); process.exit(1); }
const NADELN = [NAME_A, NAME_B, FRAGE, ANTWORT, SCHULCODE, 'Bienenstock'];
const ergebnis = { test: '02-profil', build: 'build-live', schritte: {} };

const bkPort = await freierPort();
const app = await starteAppServer({ build: BUILD_LIVE, bk: `http://127.0.0.1:${bkPort}` });
const bk = await starteBriefkasten({ appUrl: app.url, port: bkPort, klassen: klassenDatei() });
const handyBrowser = await chromium.launch();
const gemeinsam = mkdtempSync(path.join(tmpdir(), 'leo-iserv-gemeinsam-'));
const frisch = mkdtempSync(path.join(tmpdir(), 'leo-iserv-frisch-'));
try {
  // --- A am gemeinsamen Profil: einrichten, Runde starten, Antwort holen, Fenster schließen (nicht abmelden) ---
  let a = await starteProfil(gemeinsam);
  await anmelden(a.p, app.url, PW_A);
  await briefkastenEintragen(a.p, app.url, bk.url);
  await a.p.goto(app.url + '/schnellstart');
  await a.p.locator('[data-test=schnell-namen]').fill(`${NAME_A}\n${NAME_B}`);
  await starteFreieFrage(a.p);
  await tafelZu(a.p);
  const link = await linkKopieren(a.p);
  const handy = await handyAntwortet(handyBrowser, link, 'Anna');
  await anzahlAntworten(a.p, 1);
  // Sicherung herunterladen, damit eine Datei außerhalb des Browsers liegt
  await a.p.goto(app.url + '/mehr#daten');
  const [dl] = await Promise.all([a.p.waitForEvent('download'), a.p.getByRole('button', { name: 'Sicherung herunterladen' }).click()]);
  const dlPfad = path.join(mkdtempSync(path.join(tmpdir(), 'leo-iserv-download-')), dl.suggestedFilename());
  await dl.saveAs(dlPfad);
  ergebnis.schritte['1_A_gemeinsames_profil'] = { speicher: await speicherstand(a.p), hook: await teststand(a.p) };
  await a.ctx.close();

  // --- B öffnet dasselbe Profil ---
  let b = await starteProfil(gemeinsam);
  await b.p.goto(app.url + '/');
  await b.p.getByRole('heading', { name: 'Anmelden' }).waitFor();
  const anmeldeText = await b.p.locator('body').innerText();
  const knoepfe = await b.p.getByRole('button').allInnerTexts();
  await b.p.locator('input[type=password]').first().fill('falsches-kennwort-9999');
  await b.p.getByRole('button', { name: 'Entsperren' }).click();
  const fehlerText = await b.p.getByText(/Passwort stimmt nicht/).first().innerText().catch(() => null);
  ergebnis.schritte['2_B_auf_gemeinsamem_profil'] = {
    ueberschrift: await b.p.getByRole('heading').first().innerText(),
    anmeldetext: anmeldeText.replace(/\s+/g, ' ').slice(0, 400),
    knoepfe: knoepfe.filter((t) => t.trim()),
    hinweis_passwort_vergessen: /Passwort vergessen\?/.test(anmeldeText),
    hinweis_browserdaten: /Browserdaten dieser Seite löschen/.test(anmeldeText),
    falsches_passwort: fehlerText,
    neu_anfangen_moeglich: knoepfe.some((t) => /Festlegen und starten|Neu anfangen/iu.test(t)),
    speicher_unveraendert: await speicherstand(b.p),
    klartext: await klartextSuche(b.p, NADELN)
  };
  await b.ctx.close();

  // --- B in einem frischen Profil ---
  b = await starteProfil(frisch);
  await anmelden(b.p, app.url, PW_B);
  ergebnis.schritte['3_B_frisches_profil'] = {
    start: await b.p.locator('main').innerText().then((t) => t.slice(0, 160)),
    hook: await teststand(b.p),
    speicher: await speicherstand(b.p),
    klartext: await klartextSuche(b.p, NADELN)
  };
  await b.ctx.close();

  // --- A meldet sich am gemeinsamen Profil ab (Fremder Rechner), dann B noch einmal ---
  a = await starteProfil(gemeinsam);
  await anmelden(a.p, app.url, PW_A);
  await a.p.goto(app.url + '/mehr#erweitert');
  await a.p.getByLabel('Beim Abmelden alles von diesem Gerät löschen').check();
  await a.p.getByRole('button', { name: /^Abmelden/ }).first().click();
  await a.p.getByRole('button', { name: 'Festlegen und starten' }).waitFor();
  const nachAbmelden = { speicher: await speicherstand(a.p), klartext: await klartextSuche(a.p, NADELN) };
  await a.ctx.close();

  b = await starteProfil(gemeinsam);
  await b.p.goto(app.url + '/');
  await b.p.getByRole('heading', { name: 'Passwort festlegen' }).waitFor();
  const bText = await b.p.locator('body').innerText();
  ergebnis.schritte['4_B_nach_abmelden'] = {
    ueberschrift: await b.p.getByRole('heading').first().innerText(),
    abgemeldet_hinweis: /Abgemeldet/.test(bText),
    neu_moeglich: await b.p.getByRole('button', { name: 'Festlegen und starten' }).count(),
    stand_nach_A: nachAbmelden,
    datei_ausserhalb_noch_da: existsSync(dlPfad),
    dateigroesse: statSync(dlPfad).size
  };
  // B richtet sich neu ein
  await b.p.locator('input[type=password]').first().fill(PW_B);
  await b.p.locator('input[type=password]').nth(1).fill(PW_B);
  await b.p.getByRole('button', { name: 'Festlegen und starten' }).click();
  await b.p.getByRole('navigation', { name: 'Hauptnavigation' }).waitFor();
  ergebnis.schritte['4_B_nach_abmelden'].B_eingerichtet = await teststand(b.p);
  await b.ctx.close();

  await handy.ctx.close();
} catch (e) {
  ergebnis.fehler = String(e?.stack ?? e);
} finally {
  await handyBrowser.close().catch(() => {});
  await bk.stop();
  await app.close();
}
schreibeErgebnis('02-profil.json', ergebnis);
console.log(ergebnis.fehler ? 'FEHLER: ' + ergebnis.fehler.split('\n')[0] : '02-profil ok');
process.exit(ergebnis.fehler ? 1 : 0);
