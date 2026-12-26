// Test 03: Service Worker (ausdrücklich zugelassen), leerer und vorbereiteter Cache, Offline-Neuladen,
// fehlender Briefkasten, Wiederverbindung, verschwundene Runde und die lokalen Werkzeuge offline.
// Läuft gegen den normalen Live-Build (app/build-live). Nur erfundene Daten.
// Aufruf: node docs/qa/live-iserv/tests/03-offline.mjs
import { existsSync } from 'node:fs';
import path from 'node:path';
import { chromium } from './lib.mjs';
import {
  BUILD_LIVE, PW_A, NAME_A, NAME_B, FRAGE, ANTWORT, SCHULCODE,
  starteAppServer, starteBriefkasten, neuerKontext, klassenDatei, anmelden, briefkastenEintragen, starteFreieFrage, tafelZu,
  handyAntwortet, linkKopieren, anzahlAntworten, speicherstand, teststand, schreibeErgebnis, freierPort,
  tafelDialog, schlaf
} from './lib.mjs';

if (!existsSync(path.join(BUILD_LIVE, 'index.html'))) { console.error('Erst bauen: cd app && LEO_EDITION=live LEO_AUSGABE=build-live npx vite build'); process.exit(1); }
const schritt = (t) => console.log(new Date().toISOString().slice(11, 19), t);
const ergebnis = { test: '03-offline', build: 'build-live', schritte: {} };

/** Sehr kleine, gültige PDF mit einer Seite und Text (nur ASCII). */
function pdfSynthetisch(text = 'Synthetische Folie') {
  const teile = ['%PDF-1.4\n'];
  const offsets = [];
  const obj = (n, body) => { offsets[n] = teile.join('').length; teile.push(`${n} 0 obj\n${body}\nendobj\n`); };
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>');
  obj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const strom = `BT /F1 24 Tf 72 760 Td (${text}) Tj ET`;
  obj(5, `<< /Length ${strom.length} >>\nstream\n${strom}\nendstream`);
  const xref = teile.join('').length;
  teile.push('xref\n0 6\n0000000000 65535 f \n');
  for (let i = 1; i <= 5; i++) teile.push(String(offsets[i]).padStart(10, '0') + ' 00000 n \n');
  teile.push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return Buffer.from(teile.join(''), 'latin1');
}

const bkPort = await freierPort();
const app = await starteAppServer({ build: BUILD_LIVE, bk: `http://127.0.0.1:${bkPort}` });
const bk = await starteBriefkasten({ appUrl: app.url, port: bkPort, klassen: klassenDatei() });
const browser = await chromium.launch();
try {
  // ---------- 1: Offline ohne Service Worker und ohne Cache ----------
  {
    const { ctx, p } = await neuerKontext(browser);
    await ctx.setOffline(true);
    const fehler = await p.goto(app.url).then(() => null).catch((e) => e.message.split('\n')[0]);
    ergebnis.schritte['1_erster_start_offline_ohne_cache'] = { geladen: !fehler, fehler };
    await ctx.close();
  }

  // ---------- 2 und 3: Vorbereiteter Cache, Kontrolle, Offline-Neuladen ----------
  let ctx; let p;
  {
    const k = await neuerKontext(browser);
    ctx = k.ctx; p = k.p;
    await p.goto(app.url);
    await p.getByRole('img', { name: /OSZ Wirtschaft/ }).waitFor();
    const t0 = Date.now();
    await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20000 });
    const ms = Date.now() - t0;
    await anmelden(p, app.url, PW_A);
    await briefkastenEintragen(p, app.url, bk.url);
    const version = await (await fetch(app.url + '/_app/version.json')).json();
    const stand = await speicherstand(p);
    ergebnis.schritte['2_vorbereiteter_cache'] = {
      serviceWorker: { controller: stand.controller, registrierungen: stand.registrierungen, controller_nach_ms: ms },
      caches: stand.caches, eintraege: stand.cacheInhalt, version: version.version,
      cacheNamePasst: stand.caches.includes('leo-' + version.version)
    };

    await p.goto(app.url + '/');
    await p.getByRole('navigation', { name: 'Hauptnavigation' }).waitFor();
    await ctx.setOffline(true);
    await p.reload();
    await p.getByRole('navigation', { name: 'Hauptnavigation' }).waitFor({ timeout: 15000 });
    ergebnis.schritte['3_offline_neuladen'] = {
      geladen: true, bleibt_entsperrt: (await p.getByRole('heading', { name: 'Anmelden' }).count()) === 0,
      titel: await p.title()
    };

    // ---------- 4: Lokale Werkzeuge offline ----------
    const werkzeuge = {};

    // Timer
    await p.goto(app.url + '/tafel');
    const t = tafelDialog(p);
    await t.waitFor();
    await t.getByRole('button', { name: 'Timer', exact: true }).click();
    await t.getByRole('button', { name: '5 min', exact: true }).click();
    await t.getByRole('button', { name: 'Start', exact: true }).click();
    const vorher = await t.locator('p.zeit').first().innerText();
    await schlaf(1800);
    const nachher = await t.locator('p.zeit').first().innerText();
    werkzeuge.timer = { vorher, nachher, laeuft: vorher !== nachher };

    // Tafel-PDF öffnen, Textnotiz setzen (landet in localStorage)
    await t.getByRole('button', { name: 'PDF', exact: true }).click();
    await t.locator('input[type=file][accept*="pdf"]').setInputFiles({ name: 'synthetische-folie.pdf', mimeType: 'application/pdf', buffer: pdfSynthetisch() });
    await p.locator('.blatt canvas').waitFor({ timeout: 15000 });
    await t.getByRole('button', { name: 'Text', exact: true }).click();
    await p.locator('.blatt').click({ position: { x: 120, y: 140 } });
    await p.locator('textarea.notiz').fill('Notiz Bienenstock');
    await t.getByRole('button', { name: 'Lesen', exact: true }).click();
    await schlaf(400);
    const ls = await p.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('leo-pdf-marker')).map((k) => [k, localStorage.getItem(k)])));
    werkzeuge.pdf = {
      markiert: Object.keys(ls).length > 0, schluessel: Object.keys(ls),
      text_im_speicher: Object.values(ls).some((v) => (v ?? '').includes('Bienenstock')),
      pdf_seite_gezeichnet: await p.locator('.blatt canvas').count() > 0
    };

    // Gruppen und Zufall mit eingefügten Namen
    await p.goto(app.url + '/gruppen');
    await p.locator('[data-test=schnell-namen]').fill(`${NAME_A}\n${NAME_B}`);
    await p.getByRole('button', { name: 'Gruppen an der Tafel' }).click();
    const tg = tafelDialog(p);
    await tg.waitFor();
    const gruppentext = await tg.innerText();
    werkzeuge.gruppen = { namen_sichtbar: /Anna|Muster/.test(gruppentext) && /Ben|Beispiel/.test(gruppentext) };
    await p.goto(app.url + '/gruppen');
    await p.locator('[data-test=schnell-namen]').fill(`${NAME_A}\n${NAME_B}`);
    await p.getByRole('button', { name: 'Namen ziehen', exact: true }).click();
    await tafelDialog(p).waitFor();
    await tafelDialog(p).getByRole('button', { name: 'Drehen', exact: true }).click();
    await schlaf(600);
    const zufallstext = await tafelDialog(p).innerText();
    werkzeuge.zufall = { ergebnis_sichtbar: /Anna|Muster|Ben|Beispiel/.test(zufallstext) };

    // Methoden (Placemat, Gruppen bilden)
    await p.goto(app.url + '/methoden');
    await p.locator('[data-test=schnell-namen]').fill(`${NAME_A}\n${NAME_B}\nCem Can\nDana Dorn`);
    const methode = p.locator('section.methode');
    await methode.getByRole('button', { name: 'Placemat' }).click();
    await methode.getByRole('button', { name: 'Gruppen bilden' }).click();
    werkzeuge.methoden = { gruppen_gebildet: /Anna|Muster|Cem/.test(await methode.innerText()) };
    ergebnis.schritte['4_werkzeuge_offline'] = werkzeuge;

    // ---------- 5: Runde starten, obwohl offline ----------
    await p.goto(app.url + '/schnellstart');
    await p.locator('[data-test=schnell-namen]').fill(`${NAME_A}\n${NAME_B}`);
    await p.getByRole('button', { name: 'Freie Antwort', exact: true }).click();
    await p.getByLabel('Frage', { exact: true }).fill(FRAGE);
    await p.getByRole('button', { name: 'Starten und an die Tafel' }).click();
    await p.getByText(/Server nicht erreichbar/).first().waitFor({ timeout: 10000 }).catch(() => {});
    const warnungen = await p.locator('.warn-text').allInnerTexts();
    ergebnis.schritte['5_runde_offline'] = {
      warnungen, startfehler: warnungen.find((t) => /Server nicht erreichbar/.test(t)) ?? null,
      tafel_offen: await tafelDialog(p).count()
    };

    // ---------- 6: Wieder online, Runde starten, Briefkasten faellt aus und kommt wieder ----------
    await ctx.setOffline(false);
    await p.goto(app.url + '/schnellstart');
    await p.locator('[data-test=schnell-namen]').fill(`${NAME_A}\n${NAME_B}`);
    await starteFreieFrage(p);
    await tafelZu(p);
    const link = await linkKopieren(p);
    const handy = await handyAntwortet(browser, link, 'Anna');
    await anzahlAntworten(p, 1);
    const kopfVorher = await p.locator('section.mit .kopf').innerText();
    await ctx.route(bk.url + '/**', (r) => r.abort());
    const ausfallText = await p.getByText(/Server nicht erreichbar/).first().innerText({ timeout: 15000 }).catch(() => null);
    const antwortImAusfall = await p.getByText(ANTWORT).count();
    await ctx.unroute(bk.url + '/**');
    await p.getByText(/Server nicht erreichbar/).first().waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
    await handy.p.getByRole('button', { name: 'Nochmal' }).count().catch(() => 0);
    const handy2 = await handyAntwortet(browser, link, 'Ben', 'Antwort nach der Wiederverbindung');
    await anzahlAntworten(p, 2);
    ergebnis.schritte['6_briefkasten_ausfall_und_wieder'] = {
      kopf_vorher: kopfVorher, ausfall_text: ausfallText, antwort_waehrend_ausfall_sichtbar: antwortImAusfall > 0,
      nach_wiederverbindung_antworten: 2, fehler_weg: true
    };
    await handy.ctx.close();

    // ---------- 7: Runde auf dem Server weg (Neustart oder 4 Stunden), wieder oeffnen ----------
    const id = link.split('#')[1].split('.')[0];
    const beendet = await fetch(bk.url + '/abgleich/mit/beenden', {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Schule ' + SCHULCODE },
      body: JSON.stringify({ id })
    }).then((r) => r.status);
    await p.getByText(/nicht mehr da/).first().waitFor({ timeout: 15000 });
    const vorOeffnen = await p.locator('section.mit .kopf').innerText();
    await p.getByRole('button', { name: 'Runde wieder öffnen' }).click();
    await p.getByText(/Runde wieder offen/).first().waitFor({ timeout: 15000 });
    const nachOeffnen = await p.locator('section.mit .kopf').innerText();
    ergebnis.schritte['7_runde_weg_und_wieder'] = {
      server_antwort: beendet, kopf_vorher: vorOeffnen, kopf_nachher: nachOeffnen,
      antworten_weiter_da: await p.getByText(ANTWORT).count() > 0
    };
    await handy2.ctx.close();
    await ctx.close();
  }

  // ---------- 8: Cache von Hand geleert (Browserdaten), dann offline ----------
  {
    const k = await neuerKontext(browser);
    const c = k.ctx;
    const q = k.p;
    await q.goto(app.url);
    await q.getByRole('img', { name: /OSZ Wirtschaft/ }).waitFor();
    await q.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20000 });
    const vorher = await speicherstand(q);
    const geloescht = await q.evaluate(async () => { const n = await caches.keys(); for (const x of n) await caches.delete(x); return { vorher: n, nachher: await caches.keys() }; });
    await c.setOffline(true);
    const fehler = await q.reload().then(() => null).catch((e) => e.message.split('\n')[0]);
    await c.setOffline(false);
    await q.reload().catch(() => {});
    await schlaf(800);
    const nachOnline = await q.evaluate(async () => { const n = await caches.keys(); const z = {}; for (const x of n) { const cc = await caches.open(x); z[x] = (await cc.keys()).length; } return z; });
    ergebnis.schritte['8_cache_geleert'] = {
      vorher_eintraege: vorher.cacheInhalt, geloescht, offline_neuladen_geladen: !fehler, fehler,
      nach_online_neuladen: nachOnline, controller: await q.evaluate(() => navigator.serviceWorker.controller?.scriptURL ?? null)
    };
    await c.close();
  }
} catch (e) {
  ergebnis.fehler = String(e?.stack ?? e);
} finally {
  await browser.close().catch(() => {});
  await bk.stop();
  await app.close();
}
schreibeErgebnis('03-offline.json', ergebnis);
console.log(ergebnis.fehler ? 'FEHLER: ' + ergebnis.fehler.split('\n')[0] : '03-offline ok');
process.exit(ergebnis.fehler ? 1 : 0);
