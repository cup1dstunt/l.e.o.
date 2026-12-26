// Test 01: Wo liegen welche Daten, und was passiert damit beim Sperren, Runde beenden, App schließen,
// Absturz und Lehrerwechsel (Abmelden am fremden Rechner)?
// Läuft gegen den Testhaken-Build (app/build-live-test, LEO_EDITION=live + VITE_LEO_TESTHAKEN=1), damit der
// Klartext-Zustand (window.__leo.app.d) mit dem verschlüsselten Speicher verglichen werden kann. Speicherorte
// und Löschwege sind derselbe Code wie im normalen Live-Build; der Haken wird nur gelesen, nie geschrieben.
// Aufruf: node docs/qa/live-iserv/tests/01-speicher.mjs
import { existsSync, mkdtempSync, statSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium } from './lib.mjs';
import {
  BUILD_TEST, PW_A, SCHULCODE, NAME_A, NAME_B, FRAGE, ANTWORT,
  starteAppServer, starteBriefkasten, starteProfil, klassenDatei, anmelden, briefkastenEintragen,
  klasseWaehlen, tafelZu, starteFreieFrage, handyAntwortet, linkKopieren, anzahlAntworten,
  speicherstand, klartextSuche, teststand, schreibeErgebnis, freierPort, tafelDialog, schlaf
} from './lib.mjs';

if (!existsSync(path.join(BUILD_TEST, 'index.html'))) {
  console.error('Erst Testhaken-Build bauen: cd app && LEO_EDITION=live LEO_AUSGABE=build-live-test VITE_LEO_TESTHAKEN=1 npx vite build');
  process.exit(1);
}

const schritt = (t) => console.log(new Date().toISOString().slice(11, 19), t);
// Nur eindeutige Nadeln: „Anna M.“/„Ben“ stehen auch im Programmtext (Platzhalter, Benutzer, …).
const NADELN = [NAME_A, NAME_B, FRAGE, ANTWORT, SCHULCODE, 'Bienenstock'];
const ergebnis = { test: '01-speicher', build: 'build-live-test (LEO_EDITION=live, VITE_LEO_TESTHAKEN=1)', schritte: {} };
const stand = async (p) => ({ speicher: await speicherstand(p), klartext: await klartextSuche(p, NADELN), hook: await teststand(p) });

const bkPort = await freierPort();
const app = await starteAppServer({ build: BUILD_TEST, bk: `http://127.0.0.1:${bkPort}` });
const klassen = klassenDatei();
const bk = await starteBriefkasten({ appUrl: app.url, port: bkPort, klassen });
const profilOrdner = mkdtempSync(path.join(tmpdir(), 'leo-iserv-profil-'));
const handyBrowser = await chromium.launch();
let ctx;
try {
  let s = await starteProfil(profilOrdner);
  ctx = s.ctx;
  let p = s.p;

  schritt('anmelden');
  await anmelden(p, app.url, PW_A);
  schritt('briefkasten');
  await briefkastenEintragen(p, app.url, bk.url);
  ergebnis.schritte['1_eingerichtet'] = { hook: await teststand(p) };

  // Klassenliste: Namen landen nur im Feld (Arbeitsspeicher), nicht im Speicher
  schritt('klassenwahl');
  await klasseWaehlen(p, app.url);
  ergebnis.schritte['2_klassenliste'] = {
    namensfeld: await p.locator('[data-test=schnell-namen]').inputValue(),
    klartext: await klartextSuche(p, NADELN),
    hook: await teststand(p)
  };
  await p.reload();
  await p.getByRole('navigation', { name: 'Hauptnavigation' }).waitFor();
  ergebnis.schritte['2b_nach_neuladen'] = {
    namensfeld: await p.locator('[data-test=schnell-namen]').inputValue(),
    bleibt_entsperrt: (await p.getByRole('heading', { name: 'Anmelden' }).count()) === 0
  };

  // Runde mit Namen und freier Antwort, ein Handy antwortet
  schritt('namen fuellen');
  await p.locator('[data-test=schnell-namen]').fill(`${NAME_A}\n${NAME_B}`);
  schritt('frage starten');
  await starteFreieFrage(p);
  schritt('tafel zu');
  await tafelZu(p);
  schritt('link');
  const link = await linkKopieren(p);
  schritt('handy ' + link);
  const handy = await handyAntwortet(handyBrowser, link, 'Anna');
  schritt('warte antwort');
  await anzahlAntworten(p, 1);
  schritt('antwort da');
  ergebnis.schritte['3_runde_laeuft'] = await stand(p);

  // Antwort ausblenden (Lehrkraft tippt „Ausblenden“)
  schritt('ausblenden');
  await p.getByRole('button', { name: 'Ausblenden' }).first().click();
  schritt('beenden');
  ergebnis.schritte['4_ausgeblendet'] = { hook: await teststand(p) };

  // Runde beenden
  await p.getByRole('button', { name: 'Beenden', exact: true }).last().click();
  await p.getByRole('heading', { name: 'Ergebnisse' }).waitFor();
  ergebnis.schritte['5_runde_beendet'] = await stand(p);
  ergebnis.schritte['5_runde_beendet'].hinweis_text = await p.getByText(/Runde beendet/).first().innerText().catch(() => null);

  // Sperren über die Leiste
  schritt('sperren');
  await p.getByRole('button', { name: 'Sperren', exact: true }).click();
  await p.getByRole('heading', { name: 'Anmelden' }).waitFor();
  ergebnis.schritte['6_gesperrt'] = await stand(p);
  ergebnis.schritte['6_gesperrt'].anmeldung_sichtbar = true;

  // Entsperren: Stand ist noch da
  await anmelden(p, app.url, PW_A);
  ergebnis.schritte['7_wieder_entsperrt'] = { hook: await teststand(p), ueberschrift: await p.locator('main').innerText().then((t) => t.slice(0, 200)) };

  // App schließen (Browser zu, gleiches Profil wieder auf): Sitzung weg, Daten verschlüsselt da
  schritt('profil schliessen');
  await ctx.close();
  s = await starteProfil(profilOrdner);
  schritt('profil wieder offen');
  ctx = s.ctx; p = s.p;
  await p.goto(app.url + '/');
  await p.getByRole('heading', { name: 'Anmelden' }).waitFor();
  const vorEntsperren = await speicherstand(p);
  await anmelden(p, app.url, PW_A);
  ergebnis.schritte['8_app_geschlossen'] = {
    beim_oeffnen_gesperrt: true,
    sessionStorage_vorher: vorEntsperren.sessionStorage,
    danach: { hook: await teststand(p), klartext: await klartextSuche(p, NADELN), speicher: vorEntsperren }
  };

  // Neuer Lauf für den Absturz: frische Runde, Antwort, dann Seitenprozess abstürzen lassen (CDP Page.crash)
  await p.goto(app.url + '/schnellstart');
  await p.locator('[data-test=schnell-namen]').fill(`${NAME_A}\n${NAME_B}`);
  await starteFreieFrage(p, { frage: 'Synthetische Frage acht' });
  await tafelZu(p);
  const link2 = await linkKopieren(p);
  const handy2 = await handyAntwortet(handyBrowser, link2, 'Ben', 'Absturzantwort acht');
  await anzahlAntworten(p, 1);
  const vorAbsturz = { hook: await teststand(p) };
  schritt('absturz');
  const cdp = await ctx.newCDPSession(p);
  // Page.crash beantwortet den Aufruf nicht mehr, sobald der Seitenprozess weg ist: nicht darauf warten.
  await Promise.race([cdp.send('Page.crash').catch(() => {}), schlaf(2000)]);
  await schlaf(800);
  const p2 = await ctx.newPage();
  p2.setDefaultTimeout(20000);
  await p2.goto(app.url + '/');
  await p2.getByRole('heading', { name: 'Anmelden' }).waitFor();
  const nachAbsturzGesperrt = await speicherstand(p2);
  await anmelden(p2, app.url, PW_A);
  const sofortNachAbsturz = await teststand(p2);
  // Die Runde wird nur auf /schnellstart (Mitmachen-Karte) abgefragt; erst dort kommen die Antworten zurück.
  await p2.goto(app.url + '/schnellstart');
  await anzahlAntworten(p2, 1).catch(() => {});
  ergebnis.schritte['9_absturz'] = {
    vorher: vorAbsturz,
    beim_oeffnen_gesperrt: true,
    sessionStorage: nachAbsturzGesperrt.sessionStorage,
    sofort_nach_dem_entsperren: sofortNachAbsturz,
    danach: { hook: await teststand(p2), klartext: await klartextSuche(p2, NADELN) }
  };
  p = p2;

  // Sicherung herunterladen und Datei auf der Platte behalten
  await p.goto(app.url + '/mehr#daten');
  schritt('sicherung');
  const [download] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Sicherung herunterladen' }).click()]);
  const downloadPfad = path.join(mkdtempSync(path.join(tmpdir(), 'leo-iserv-downloads-')), download.suggestedFilename());
  await download.saveAs(downloadPfad);
  const roh = readFileSync(downloadPfad);
  ergebnis.schritte['10_sicherung'] = {
    datei: download.suggestedFilename(), groesse: statSync(downloadPfad).size,
    anfang: roh.subarray(0, 24).toString('utf8'),
    klartext_in_datei: NADELN.filter((n) => roh.includes(Buffer.from(n))).length > 0
  };

  // Lehrerwechsel: „Fremder Rechner“ einschalten, dann abmelden (löscht alles)
  schritt('abmelden');
  await p.goto(app.url + '/mehr#erweitert');
  await p.getByLabel('Beim Abmelden alles von diesem Gerät löschen').check();
  await p.getByRole('button', { name: /Abmelden|Sperren/ }).first().waitFor();
  await p.getByRole('button', { name: /^Abmelden/ }).first().click();
  await p.getByRole('button', { name: 'Festlegen und starten' }).waitFor();
  await p.getByText(/Abgemeldet/).first().waitFor();
  ergebnis.schritte['11_abgemeldet'] = {
    ...(await stand(p)),
    sicherung_noch_da: existsSync(downloadPfad),
    anmeldung: await p.locator('main, body').first().innerText().then((t) => t.slice(0, 160))
  };

  // Was liegt im Profilordner noch an Browserdaten? (nur Namen der Unterordner/Dateien, keine Inhalte)
  const eintraege = readdirSync(profilOrdner).sort();
  ergebnis.schritte['11_abgemeldet'].profilordner = eintraege;

  await handy.ctx.close(); await handy2.ctx.close();
} catch (e) {
  ergebnis.fehler = String(e?.stack ?? e);
} finally {
  if (ctx) await ctx.close().catch(() => {});
  await handyBrowser.close().catch(() => {});
  await bk.stop();
  await app.close();
}
schreibeErgebnis('01-speicher.json', ergebnis);
console.log(ergebnis.fehler ? 'FEHLER: ' + ergebnis.fehler.split('\n')[0] : '01-speicher ok');
process.exit(ergebnis.fehler ? 1 : 0);
