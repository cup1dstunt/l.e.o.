// Test 04: Update während einer laufenden Runde (neue Version auf dem Server, 5-Minuten-Prüfung, Neuladen).
// Der Build wird zur Laufzeit gewechselt: v1 = app/build-live, v2 = Kopie mit neuer version.json, neuem
// Service-Worker-Cache und einer Kennung im HTML (meta leo-test-stand). Uhr ist gefälscht (Playwright clock),
// damit die 5-Minuten-Prüfung ohne Warten ausgelöst werden kann; alle Zeitgeber der Seite laufen darüber.
// Aufruf: node docs/qa/live-iserv/tests/04-update.mjs
import { existsSync, cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium } from './lib.mjs';
import {
  BUILD_LIVE, PW_A, NAME_A, NAME_B, FRAGE, ANTWORT,
  starteAppServer, starteBriefkasten, starteProfil, klassenDatei, anmelden, briefkastenEintragen,
  tafelZu, starteFreieFrage, handyAntwortet, linkKopieren, anzahlAntworten, speicherstand, schreibeErgebnis,
  freierPort, tafelDialog, schlaf
} from './lib.mjs';

if (!existsSync(path.join(BUILD_LIVE, 'index.html'))) { console.error('Erst bauen: cd app && LEO_EDITION=live LEO_AUSGABE=build-live npx vite build'); process.exit(1); }
const schritt = (t) => console.log(new Date().toISOString().slice(11, 19), t);
const ergebnis = { test: '04-update', build: 'build-live + Kopie v2', schritte: {} };

// --- v2 bauen (nur eine Kopie in /tmp, der Build im Repo bleibt unberührt) ---
const v1Version = JSON.parse(readFileSync(path.join(BUILD_LIVE, '_app', 'version.json'), 'utf8')).version;
const v2Version = String(Number(v1Version) + 1000);
const v2 = mkdtempSync(path.join(tmpdir(), 'leo-iserv-v2-'));
cpSync(BUILD_LIVE, v2, { recursive: true });
writeFileSync(path.join(v2, '_app', 'version.json'), JSON.stringify({ version: v2Version }));
const swDatei = path.join(v2, 'service-worker.js');
writeFileSync(swDatei, readFileSync(swDatei, 'utf8').split(v1Version).join(v2Version));
const indexDatei = path.join(v2, 'index.html');
writeFileSync(indexDatei, readFileSync(indexDatei, 'utf8').replace('</head>', '<meta name="leo-test-stand" content="2"></head>'));

const bkPort = await freierPort();
const app = await starteAppServer({ build: BUILD_LIVE, bk: `http://127.0.0.1:${bkPort}` });
const bk = await starteBriefkasten({ appUrl: app.url, port: bkPort, klassen: klassenDatei() });
const handyBrowser = await chromium.launch();
let ctx;
try {
  const s = await starteProfil(mkdtempSync(path.join(tmpdir(), 'leo-iserv-update-')));
  ctx = s.ctx;
  const p = s.p;
  // Uhr vor dem Laden installieren: die 5-Minuten-Prüfung von SvelteKit wird beim Start geplant.
  await p.clock.install({ time: new Date('2026-12-14T08:05:00+01:00') });
  await p.goto(app.url);
  await p.getByRole('img', { name: /OSZ Wirtschaft/ }).waitFor();
  await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20000 });
  schritt('Uhr gestellt, App geladen');
  await anmelden(p, app.url, PW_A);
  await p.clock.runFor(500);
  await briefkastenEintragen(p, app.url, bk.url);
  await p.clock.runFor(500);

  // Runde starten, Handy antwortet, Frage schließen
  await p.goto(app.url + '/schnellstart');
  await p.locator('[data-test=schnell-namen]').fill(`${NAME_A}\n${NAME_B}`);
  await starteFreieFrage(p);
  await tafelZu(p);
  const link = await linkKopieren(p);
  const handy = await handyAntwortet(handyBrowser, link, 'Anna');
  await p.clock.runFor(4000);
  await anzahlAntworten(p, 1);
  await p.getByRole('button', { name: 'Schließen', exact: true }).click();
  await p.clock.runFor(1000);
  const codeVorher = (await p.locator('section.mit .kopf').innerText()).match(/Code\s+(\d{3}\s?\d{3})/)?.[1] ?? null;
  ergebnis.schritte['1_runde_laeuft'] = {
    code: codeVorher, version_im_html: await p.evaluate(() => fetch('/_app/version.json').then((r) => r.json()).then((j) => j.version)),
    meta: await p.locator('meta[name=leo-test-stand]').getAttribute('content').catch(() => null),
    speicher: await speicherstand(p)
  };

  // Timer an der Tafel läuft (wird beim Neuladen zurückgesetzt)
  await p.goto(app.url + '/tafel');
  const t = tafelDialog(p);
  await t.waitFor();
  await t.getByRole('button', { name: 'Timer', exact: true }).click();
  await t.getByRole('button', { name: '5 min', exact: true }).click();
  await t.getByRole('button', { name: 'Start', exact: true }).click();
  await p.clock.runFor(2100);
  const timerVorher = await t.locator('p.zeit').first().innerText();
  await t.getByRole('button', { name: 'Beenden', exact: true }).click();
  await p.getByRole('heading', { name: 'Tafel beendet' }).waitFor();
  await p.getByRole('button', { name: /^Start/ }).first().click();
  await p.waitForFunction(() => location.pathname === '/');
  ergebnis.schritte['2_timer_vorher'] = { timer: timerVorher };

  // --- Update: neuer Build auf dem Server, 5-Minuten-Prüfung auslösen ---
  schritt('build wechseln');
  app.setzeBuild(v2);
  const [antwort] = await Promise.all([
    p.waitForResponse((r) => r.url().includes('/_app/version.json'), { timeout: 15000 }).catch(() => null),
    p.clock.runFor(300_500)
  ]);
  ergebnis.schritte['3_update_bemerkt'] = { version_json: antwort ? await antwort.json().catch(() => null) : null };
  await p.clock.runFor(200);

  // Nächster Seitenwechsel löst das Neuladen aus (beforeNavigate in +layout.svelte).
  // Bewusst auf die Startseite „Start“ (“/“): sie liegt im Zwischenspeicher des alten Workers.
  schritt('navigieren');
  await p.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('link', { name: 'Start', exact: true }).click();
  await p.waitForFunction(() => location.pathname === '/', null, { timeout: 15000 }).catch(() => {});
  await p.getByRole('navigation', { name: 'Hauptnavigation' }).waitFor({ timeout: 15000 });
  const nachErstemLaden = {
    pfad: new URL(p.url()).pathname,
    meta: await p.locator('meta[name=leo-test-stand]').getAttribute('content').catch(() => null),
    caches: await p.evaluate(() => caches.keys()),
    controller: await p.evaluate(() => navigator.serviceWorker.controller?.scriptURL ?? null),
    bleibt_entsperrt: (await p.getByRole('heading', { name: 'Anmelden' }).count()) === 0
  };
  // Falls noch die alte Hülle aus dem alten Cache kam: warten, bis der neue Worker übernommen hat, und neu laden
  let nachZweitemLaden = null;
  if (nachErstemLaden.meta !== '2') {
    await p.waitForFunction(async (neu) => (await caches.keys()).includes('leo-' + neu), v2Version, { timeout: 20000 }).catch(() => {});
    await p.reload();
    await p.getByRole('navigation', { name: 'Hauptnavigation' }).waitFor();
    nachZweitemLaden = {
      pfad: new URL(p.url()).pathname,
      meta: await p.locator('meta[name=leo-test-stand]').getAttribute('content').catch(() => null),
      caches: await p.evaluate(() => caches.keys())
    };
  }
  ergebnis.schritte['4_nach_dem_update'] = { nach_erlauf: nachErstemLaden, nach_zweitem_laden: nachZweitemLaden };

  // Runde weiter? Antworten kommen im nächsten Takt zurück.
  await p.goto(app.url + '/schnellstart');
  await p.clock.runFor(3000);
  const kopfNachher = await p.locator('section.mit .kopf').innerText().catch(() => null);
  await p.getByText(ANTWORT).first().waitFor({ timeout: 15000 }).catch(() => {});
  ergebnis.schritte['5_runde_nach_update'] = {
    kopf: kopfNachher, antwort_sichtbar: await p.getByText(ANTWORT).count() > 0,
    code_gleich: (kopfNachher ?? '').includes(codeVorher ?? '--')
  };

  // Timer nach dem Update
  await p.goto(app.url + '/tafel');
  const t2 = tafelDialog(p);
  await t2.waitFor();
  await t2.getByRole('button', { name: 'Timer', exact: true }).click();
  ergebnis.schritte['6_timer_nachher'] = { timer: await t2.locator('p.zeit').first().innerText(), vorher: timerVorher };
  await handy.ctx.close();
} catch (e) {
  ergebnis.fehler = String(e?.stack ?? e);
} finally {
  if (ctx) await ctx.close().catch(() => {});
  await handyBrowser.close().catch(() => {});
  await bk.stop();
  await app.close();
  rmSync(v2, { recursive: true, force: true });
}
schreibeErgebnis('04-update.json', ergebnis);
console.log(ergebnis.fehler ? 'FEHLER: ' + ergebnis.fehler.split('\n')[0] : '04-update ok');
process.exit(ergebnis.fehler ? 1 : 0);
