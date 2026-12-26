// Gemeinsame Hilfen für die Leo-Live-Tests unter docs/qa/live-iserv/tests.
// Nur synthetische Daten, nur lokale Server (statische Auslieferung aus app/build-live, Briefkasten
// aus app/abgleich/server.mjs im Modus LEO_NUR_BRIEFKASTEN=1), keine produktiven Dienste, keine echten Namen.
// Aufruf: aus app/ heraus oder mit vollem Pfad, z. B.
//   node docs/qa/live-iserv/tests/01-speicher.mjs
import http from 'node:http';
import { existsSync, readFileSync, statSync, mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';

const hier = path.dirname(fileURLToPath(import.meta.url));
export const WURZEL = path.resolve(hier, '..', '..', '..', '..');
export const APP = path.join(WURZEL, 'app');
export const BUILD_LIVE = path.join(APP, 'build-live');
export const BUILD_TEST = path.join(APP, 'build-live-test'); // Testhaken-Build (window.__leo), siehe README
export const ERG = path.join(hier, '..', 'ergebnisse');
mkdirSync(ERG, { recursive: true });

const require = createRequire(path.join(APP, 'package.json'));
export const { chromium } = require('playwright');

// Nur erfundene Daten.
export const PW_A = 'test-kennwort-a-1234';
export const PW_B = 'test-kennwort-b-5678';
export const SCHULCODE = 'schulcode-synthetisch-live-iserv-0123456789';
export const KLASSE = '2FOS Test';
export const NAME_A = 'Muster, Anna';
export const NAME_B = 'Beispiel, Ben';
export const FRAGE = 'Synthetische Frage sieben';
export const ANTWORT = 'Bienenstock Antwort sieben';

const TYP = {
  '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png',
  '.webmanifest': 'application/manifest+json', '.pdf': 'application/pdf', '.mp3': 'audio/mpeg'
};

export const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));
export const ergebnisDatei = (name) => path.join(ERG, name);
export function schreibeErgebnis(name, daten) {
  const datei = ergebnisDatei(name);
  writeFileSync(datei, JSON.stringify(daten, null, 1));
  console.log('geschrieben:', path.relative(WURZEL, datei));
}

/** Freier Port auf 127.0.0.1 (kurz belegen und wieder freigeben). */
export function freierPort() {
  return new Promise((ja) => {
    const s = http.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ja(port)); });
  });
}

export async function warteAuf(url, grenze = 15000) {
  const bis = Date.now() + grenze;
  while (Date.now() < bis) {
    try { const r = await fetch(url); if (r.ok) return true; } catch { /* noch nicht da */ }
    await schlaf(100);
  }
  throw new Error('nicht erreichbar: ' + url);
}

/** Klassenliste für den Briefkasten (LEO_KLASSEN), nur erfundene Namen. */
export function klassenDatei() {
  const ordner = mkdtempSync(path.join(tmpdir(), 'leo-iserv-klassen-'));
  const datei = path.join(ordner, 'klassen.json');
  writeFileSync(datei, JSON.stringify({ v: 1, stand: '2026-12-14', klassen: [{ name: KLASSE, namen: [['Anna', 'Muster'], ['Ben', 'Beispiel']] }] }));
  return datei;
}

/**
 * Statischer Auslieferer der gebauten App (wie nginx: SPA-Fallback, /_app/immutable lange Cache-Zeit,
 * alles andere no-cache, /service-worker.js no-cache). Die CSP der App erlaubt nur die Schuladresse;
 * für den Test wird die lokale Briefkasten-Adresse in connect-src eingesetzt (gleiches Verfahren wie tests/leolive.mjs).
 * optional.setzeBuild(dir) wechselt die Quelle zur Laufzeit (Update-Test).
 */
export async function starteAppServer({ build = BUILD_LIVE, bk = '' } = {}) {
  let quelle = build;
  const s = http.createServer((q, r) => {
    const p = decodeURIComponent((q.url ?? '/').split('?')[0]);
    if (p.startsWith('/abgleich/')) { r.writeHead(404, { 'content-type': 'application/json' }); return r.end('{"fehler":"im Test nicht vorhanden"}'); }
    let f = path.join(quelle, p);
    const datei = f.startsWith(quelle + path.sep) && existsSync(f) && statSync(f).isFile() ? f : null;
    if (!datei && (p === '/' || !path.extname(p))) f = path.join(quelle, 'index.html');
    else if (datei) f = datei;
    if (!existsSync(f) || !statSync(f).isFile()) { r.writeHead(404); return r.end(''); }
    let inhalt = readFileSync(f);
    const endung = path.extname(f);
    if (endung === '.html' && bk) inhalt = Buffer.from(inhalt.toString('utf8').replace('connect-src ', `connect-src ${bk} `));
    const cache = p.startsWith('/_app/immutable/') ? 'public, max-age=31536000, immutable' : 'no-cache';
    r.writeHead(200, { 'content-type': TYP[endung] ?? 'application/octet-stream', 'cache-control': cache });
    r.end(inhalt);
  });
  await new Promise((ja) => s.listen(0, '127.0.0.1', ja));
  return {
    url: `http://127.0.0.1:${s.address().port}`,
    setzeBuild: (d) => { quelle = d; },
    close: () => new Promise((ja) => s.close(ja))
  };
}

/** Schul-Briefkasten als eigener Prozess (nur Arbeitsspeicher, nichts auf der Platte). */
export async function starteBriefkasten({ appUrl, port, klassen }) {
  const kind = spawn(process.execPath, [path.join(APP, 'abgleich', 'server.mjs')], {
    env: {
      PATH: process.env.PATH, LEO_NUR_BRIEFKASTEN: '1', LEO_SCHULCODE: SCHULCODE,
      LEO_ERLAUBT: appUrl, LEO_KLASSEN: klassen, ABGLEICH_PORT: String(port),
      // gleiche Laufzeit-Bibliotheken wie der Testprozess (in dieser Umgebung nötig, sonst startet node nicht)
      ...(process.env.LD_LIBRARY_PATH ? { LD_LIBRARY_PATH: process.env.LD_LIBRARY_PATH } : {})
    },
    stdio: ['ignore', 'ignore', 'inherit']
  });
  const url = `http://127.0.0.1:${port}`;
  await warteAuf(url + '/abgleich/status');
  return {
    url,
    stop: () => new Promise((ja) => { kind.once('exit', ja); kind.kill(); })
  };
}

/** Dauerhaftes Browserprofil (wie ein Windows-Benutzerprofil mit seinem Edge-Profil). */
export async function starteProfil(ordner, opt = {}) {
  const ctx = await chromium.launchPersistentContext(ordner, {
    viewport: { width: 1440, height: 900 }, locale: 'de-DE', timezoneId: 'Europe/Berlin',
    serviceWorkers: 'allow', acceptDownloads: true, ...opt
  });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  const p = ctx.pages()[0] ?? await ctx.newPage();
  p.setDefaultTimeout(20000);
  return { ctx, p };
}

/** Frisches, getrenntes Profil im selben Browser (wie ein zweiter Windows-Benutzer). */
export async function neuerKontext(browser, opt = {}) {
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 }, locale: 'de-DE', timezoneId: 'Europe/Berlin',
    serviceWorkers: 'allow', acceptDownloads: true, ...opt
  });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  const p = await ctx.newPage();
  p.setDefaultTimeout(20000);
  return { ctx, p };
}

/** Erstes Anmelden (Passwort festlegen) oder Entsperren eines vorhandenen Stands. */
export async function anmelden(p, appUrl, pw = PW_A) {
  await p.goto(appUrl + '/');
  await p.getByRole('img', { name: /OSZ Wirtschaft/ }).waitFor();
  if (await p.getByRole('button', { name: 'Festlegen und starten' }).count()) {
    await p.locator('input[type=password]').first().fill(pw);
    await p.locator('input[type=password]').nth(1).fill(pw);
    await p.getByRole('button', { name: 'Festlegen und starten' }).click();
  } else {
    await p.locator('input[type=password]').first().fill(pw);
    await p.getByRole('button', { name: 'Entsperren' }).click();
  }
  await p.getByRole('navigation', { name: 'Hauptnavigation' }).waitFor();
}

export const hauptNavigation = (p) => p.getByRole('navigation', { name: 'Hauptnavigation' });

/** Briefkasten in Mehr eintragen (Adresse + Schulcode) und prüfen. */
export async function briefkastenEintragen(p, appUrl, bkUrl, code = SCHULCODE) {
  await p.goto(appUrl + '/mehr#briefkasten');
  const karte = p.locator('[data-test=briefkasten]');
  await karte.waitFor();
  await karte.getByLabel('Adresse').fill(bkUrl);
  await karte.getByLabel('Schulcode').fill(code);
  await karte.getByRole('button', { name: 'Prüfen und speichern' }).click();
  await karte.getByText('Verbunden. Neue Runden').waitFor();
}

/** Namen aus der Klassenliste des Briefkastens holen (nur im Arbeitsspeicher der App). */
export async function klasseWaehlen(p, appUrl, klasse = KLASSE) {
  await p.goto(appUrl + '/schnellstart');
  await p.locator('[data-test=klassenwahl]').selectOption(klasse);
  await p.waitForFunction(([a, b]) => document.querySelector('[data-test=schnell-namen]')?.value.includes(a) && document.querySelector('[data-test=schnell-namen]')?.value.includes(b), [NAME_A, NAME_B]);
}

export const tafelDialog = (p) => p.getByRole('dialog', { name: 'Tafel-Ansicht' });

/** Tafel schließen (Dialog „Beenden“, dann „Zurück …“). */
export async function tafelZu(p) {
  const t = tafelDialog(p);
  await t.getByRole('button', { name: 'Beenden', exact: true }).first().click();
  await p.getByRole('button', { name: /^Zurück/ }).click();
  await t.waitFor({ state: 'detached' });
}

/** Runde starten: Namen sind im Feld, Art „Freie Antwort“, Frage, „Starten und an die Tafel“. */
export async function starteFreieFrage(p, { frage = FRAGE } = {}) {
  await p.getByRole('button', { name: 'Freie Antwort', exact: true }).click();
  await p.getByLabel('Frage', { exact: true }).fill(frage);
  await p.getByRole('button', { name: 'Starten und an die Tafel' }).click();
  await tafelDialog(p).waitFor();
}

/** Handy der Testperson: Link öffnen, Namen wählen, freie Antwort schicken. */
export async function handyAntwortet(browser, link, name = 'Anna', antwort = ANTWORT) {
  const { ctx, p } = await neuerKontext(browser, { viewport: { width: 390, height: 844 } });
  await p.goto(link);
  await p.getByRole('heading', { name: 'Leo Live: Wer bist du?' }).waitFor();
  await p.getByRole('button', { name: new RegExp(name) }).first().click();
  await p.getByRole('textbox').first().fill(antwort);
  await p.getByRole('button', { name: 'Abschicken' }).click();
  return { ctx, p };
}

export const linkKopieren = async (p) => {
  await p.getByRole('button', { name: 'Link kopieren' }).click();
  return p.evaluate(() => navigator.clipboard.readText());
};

export const anzahlAntworten = (p, n) => p.waitForFunction((x) => new RegExp(`\\b${x} Antwort`).test(document.body.innerText), n, { timeout: 20000 });

/**
 * Speicherstand des Browsers: IndexedDB-Datenbanken mit Speichern und Anzahlen, localStorage- und
 * sessionStorage-Schlüssel, Cache-Storage, Service-Worker-Registrierungen und Controller.
 */
export function speicherstand(p) {
  return p.evaluate(async () => {
    const dbs = [];
    for (const { name, version } of await indexedDB.databases()) {
      const db = await new Promise((ja, nein) => { const r = indexedDB.open(name); r.onsuccess = () => ja(r.result); r.onerror = () => nein(r.error); });
      const stores = [...db.objectStoreNames];
      const counts = {};
      for (const s of stores) counts[s] = await new Promise((ja) => { const q = db.transaction(s).objectStore(s).count(); q.onsuccess = () => ja(q.result); q.onerror = () => ja(-1); });
      db.close();
      dbs.push({ name, version, stores, counts });
    }
    const cachesNamens = await caches.keys();
    const cacheInhalt = {};
    for (const n of cachesNamens) { const c = await caches.open(n); cacheInhalt[n] = (await c.keys()).length; }
    const regs = (await navigator.serviceWorker.getRegistrations()).map((r) => ({
      scope: r.scope, aktiv: r.active?.scriptURL ?? null, waiting: r.waiting?.state ?? null, installing: r.installing?.state ?? null
    }));
    return {
      idb: dbs.sort((a, b) => a.name.localeCompare(b.name)),
      localStorage: Object.keys(localStorage).sort(),
      sessionStorage: Object.keys(sessionStorage).sort(),
      caches: cachesNamens.sort(), cacheInhalt,
      controller: navigator.serviceWorker.controller?.scriptURL ?? null,
      registrierungen: regs
    };
  });
}

/**
 * Klartextsuche in allem, was der Browser an dieser Herkunft hält: localStorage, sessionStorage,
 * alle IndexedDB-Sätze (JSON), alle Textantworten im Cache Storage. Gibt die Treffer zurück.
 */
export function klartextSuche(p, nadeln) {
  return p.evaluate(async (liste) => {
    const treffer = [];
    const pruefe = (quelle, text) => { for (const n of liste) if (text.includes(n)) treffer.push(`${quelle}: ${n}`); };
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); pruefe('localStorage/' + k, k + '=' + localStorage.getItem(k)); }
    for (let i = 0; i < sessionStorage.length; i++) { const k = sessionStorage.key(i); pruefe('sessionStorage/' + k, k + '=' + sessionStorage.getItem(k)); }
    for (const { name } of await indexedDB.databases()) {
      const db = await new Promise((ja, nein) => { const r = indexedDB.open(name); r.onsuccess = () => ja(r.result); r.onerror = () => nein(r.error); });
      for (const s of db.objectStoreNames) {
        const alle = await new Promise((ja) => { const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => ja(q.result); q.onerror = () => ja([]); });
        pruefe(`idb/${name}/${s}`, JSON.stringify(alle));
      }
      db.close();
    }
    for (const cn of await caches.keys()) {
      const c = await caches.open(cn);
      for (const req of await c.keys()) {
        const pfad = new URL(req.url).pathname;
        if (!(/\/(index\.html)?$/.test(pfad) || /\.(html|json|js|css)$/.test(pfad))) continue;
        const r = await c.match(req);
        if (r) pruefe(`cache/${cn}${pfad}`, await r.text());
      }
    }
    return treffer;
  }, nadeln);
}

/**
 * Zustand aus dem Testhaken-Build (window.__leo.app.d): nur was für die Speicherfrage nötig ist.
 * Auf dem normalen Build immer null.
 */
export function teststand(p) {
  return p.evaluate(() => {
    const L = window.__leo;
    if (!L?.app?.d) return { hook: false, entsperrt: !!L?.app?.d };
    const d = L.app.d;
    const s = d.einstellungen?.schnellstart;
    const r = s?.lernstoff?.mitmachen;
    return {
      hook: true, verschluesselt: !!L.app.verschluesselt,
      briefkasten: d.einstellungen?.briefkasten ?? null,
      sicherungsdatei: d.einstellungen?.sicherungsdatei ?? null,
      titel: s?.titel ?? null,
      vorbereiteteRunden: (d.einstellungen?.mitRunden ?? []).length,
      raum: r ? {
        id: r.id, code: r.code, basis: r.basis, bk: !!r.bk, anonym: r.anonym, beendet: r.beendet ?? null,
        hatPrivatschluessel: !!r.privat, namen: (r.namen ?? []).map((n) => n.name), fragen: r.fragen.length,
        antworten: r.fragen.flatMap((f) => f.antworten.map((a) => ({ platz: a.platz, name: a.name ?? null, aus: !!a.aus, wert: typeof a.wert === 'string' ? a.wert : Object.keys(a.wert ?? {}) })))
      } : null
    };
  });
}
