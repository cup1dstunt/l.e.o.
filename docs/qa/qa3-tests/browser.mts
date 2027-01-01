// @ts-nocheck
// QA 3: echte Browserfälle in Chromium (T1 bis T4), ausschließlich synthetische Daten,
// lokale Dienste mit temporärem Datenverzeichnis, getrennte Browserkontexte.
import http from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { synthese, SEEDS } from './daten.mts';
import type { FallDefinition, FallTeil } from './logik.mts';

const hier = path.dirname(fileURLToPath(import.meta.url));
const WURZEL = path.resolve(hier, '../../..');
const require = createRequire(path.resolve(WURZEL, 'app/package.json'));
const PW = 'QA3-Passwort-2026';
const EINLADUNG = 'qa3-einladung-2026';

function buildPfad(name: string) {
  const p = path.resolve(WURZEL, 'app', name);
  if (!existsSync(path.join(p, 'index.html'))) throw new Error(`Build fehlt: ${p}/index.html`);
  return p;
}
const TYP: Record<string, string> = {
  '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.mjs': 'text/javascript'
};

interface Steuerung {
  dienstAus: boolean;
  dropNextPostResponse: boolean;
  delayNextGetMs: number;
  postAenderungen: number;
  getAenderungen: number;
}

async function starteAbgleich(id: string) {
  const ordner = mkdtempSync(path.join(tmpdir(), `leo-qa3-${id}-`));
  process.env.ABGLEICH_DATEN = ordner;
  process.env.LEO_EINLADUNG = EINLADUNG;
  const mod = await import(`../../../app/abgleich/server.mjs?qa3-browser-${id}-${Date.now()}` as string);
  const server = mod.dienst();
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  const port = (server.address() as any).port;
  return {
    port, ordner,
    close: () => { server.close(); rmSync(ordner, { recursive: true, force: true }); }
  };
}

async function starteApp(buildName: string, abgleichPort?: number, steuerung?: Steuerung) {
  const BUILD = buildPfad(buildName);
  const server = http.createServer((req, res) => {
    const url = req.url ?? '/';
    const pfad = decodeURIComponent(url.split('?')[0]);
    if (pfad.startsWith('/abgleich/')) {
      if (!abgleichPort) { res.writeHead(503); return res.end('{}'); }
      if (steuerung?.dienstAus) { res.writeHead(502); return res.end('{}'); }
      if (steuerung) {
        if (req.method === 'GET' && pfad.includes('/aenderungen')) steuerung.getAenderungen++;
        if (req.method === 'POST' && pfad.endsWith('/aenderungen')) steuerung.postAenderungen++;
      }
      const delay = req.method === 'GET' && pfad.includes('/aenderungen') && steuerung && steuerung.delayNextGetMs > 0 ? steuerung.delayNextGetMs : 0;
      if (delay && steuerung) steuerung.delayNextGetMs = 0;
      const weitermachen = () => {
        const up = http.request({ host: '127.0.0.1', port: abgleichPort, path: url, method: req.method, headers: req.headers }, (a) => {
          if (steuerung?.dropNextPostResponse && req.method === 'POST' && pfad.endsWith('/aenderungen')) {
            steuerung.dropNextPostResponse = false;
            a.resume(); // Server hat den Satz bereits verarbeitet; die Antwort geht auf dem Rückweg verloren.
            a.on('end', () => { res.writeHead(502, { 'content-type': 'application/json' }); res.end(JSON.stringify({ fehler: 'Antwort verloren (Test)' })); });
            return;
          }
          res.writeHead(a.statusCode ?? 502, a.headers);
          a.pipe(res);
        });
        up.on('error', () => { if (!res.headersSent) res.writeHead(502); res.end('{}'); });
        req.pipe(up);
      };
      if (delay) setTimeout(weitermachen, delay); else weitermachen();
      return;
    }
    let datei = path.join(BUILD, pfad.slice(1));
    if (!datei.startsWith(BUILD + path.sep) || !existsSync(datei) || statSync(datei).isDirectory()) {
      if (pfad.startsWith('/_app/') || path.extname(pfad)) { res.writeHead(404); return res.end('nicht gefunden'); }
      datei = path.join(BUILD, 'index.html');
    }
    res.writeHead(200, { 'content-type': TYP[path.extname(datei)] ?? 'application/octet-stream', date: new Date().toUTCString(), 'cache-control': 'no-store' });
    res.end(readFileSync(datei));
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  const basis = `http://127.0.0.1:${(server.address() as any).port}`;
  return { basis, close: () => { server.close(); } };
}

async function mitBrowser<T>(fn: (browser: any) => Promise<T>): Promise<T> {
  const { chromium } = require('playwright');
  const browser = await chromium.launch(process.env.LEO_CHROMIUM ? { executablePath: process.env.LEO_CHROMIUM } : {});
  try { return await fn(browser); } finally { await browser.close(); }
}

async function oeffneKontext(browser: any, opt: { viewport?: { width: number; height: number }; downloads?: boolean } = {}) {
  const context = await browser.newContext({
    viewport: opt.viewport ?? { width: 1440, height: 1000 }, serviceWorkers: 'block',
    acceptDownloads: opt.downloads ?? true
  });
  await context.route(/\/WebUntis\/|openholidaysapi|\/ferien\//, (r: any) => r.fulfill({ status: 503, body: '{}' }));
  const page = await context.newPage();
  const seitenfehler: string[] = [];
  page.on('pageerror', (e: any) => seitenfehler.push(String(e?.message ?? e).split('\n')[0]));
  page.on('dialog', (d: any) => d.accept());
  return { context, page, seitenfehler };
}

async function warteApp(page: any, testBuild = true) {
  if (testBuild) {
    await page.waitForFunction(() => (window as any).__leo?.app?.d?.kurse?.length > 0, null, { timeout: 15000 });
  } else {
    await page.waitForFunction(() => !!document.querySelector('nav[aria-label="Hauptnavigation"]'), null, { timeout: 15000 });
    await page.waitForTimeout(250);
  }
  await page.getByRole('button', { name: 'Später' }).click({ timeout: 1200 }).catch(() => {});
}

/** Wartet zuverlässig, bis eine Wiederherstellung vollständig abgeschlossen ist:
 *  neue Seite nach der Navigation, erwartete Kurse aus der Datei vorhanden, gespeichert, kein Fehler, Journal geleert. */
async function warteWiederherstellung(page: any, erwarteteKurse: string[], timeout = 20000) {
  await page.waitForFunction((ids: string[]) => {
    const L = (window as any).__leo;
    return (window as any).__qaVorWiederherstellung === undefined &&
      !!L?.app?.bereit && L.app.gespeichert === true && L.app.fehler === '' &&
      !!L.app.d && ids.every((id) => (L.app.d.kurse ?? []).some((k: any) => k.id === id)) &&
      sessionStorage.getItem('leo-ausstehend') === null;
  }, erwarteteKurse, { timeout });
  await page.waitForLoadState('load').catch(() => {});
}

async function ladeFixture(page: any, basis: string, daten: any, testBuild = true) {
  await page.goto(basis + '/');
  await page.getByText('Ich habe eine L.E.O.-Datei').click();
  await page.locator('input[type=file]').setInputFiles({ name: 'qa3-synthese.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(daten), 'utf8') });
  await page.locator('input[type=password]').first().fill(PW);
  await page.getByRole('button', { name: /Einspielen und starten/ }).click();
  await page.waitForTimeout(250);
  // Unverschlüsselte Datei: Passwort wiederholen, dann startet das Einspielen.
  const zweites = page.locator('input[type=password]').nth(1);
  if (await zweites.count()) {
    await zweites.fill(PW);
    await page.getByRole('button', { name: /Einspielen und starten/ }).click();
  }
  await warteApp(page, testBuild);
}

async function holeDatei(page: any, basis: string, testBuild = true) {
  await page.goto(basis + '/mehr#daten');
  if (testBuild) await waitHook(page); else await page.waitForTimeout(300);
  const dl = page.waitForEvent('download', { timeout: 10000 });
  await page.getByRole('button', { name: 'Sicherung herunterladen' }).click();
  const d = await dl;
  const datei = await d.path();
  return readFileSync(datei, 'utf8');
}
async function waitHook(page: any) {
  await page.waitForFunction(() => (window as any).__leo?.app?.d, null, { timeout: 15000 });
}
async function warteGespeichert(page: any) {
  await page.waitForFunction(() => (window as any).__leo?.app?.gespeichert === true, null, { timeout: 8000 });
  await page.waitForTimeout(80);
}
async function zustand(page: any) {
  return page.evaluate(() => JSON.parse(JSON.stringify((window as any).__leo.app.d)));
}
const kanon = (v: any): any => Array.isArray(v) ? v.map(kanon).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))
  : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, kanon(v[k])])) : v;
async function fingerabdruck(page: any) {
  return page.evaluate(() => {
    const canon = (v: any): any => Array.isArray(v) ? v.map(canon).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))
      : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v;
    return JSON.stringify(canon(JSON.parse(JSON.stringify((window as any).__leo.app.d))));
  });
}
async function bearbeite(page: any, fn: (d: any, arg: any) => void, arg: any = undefined) {
  await page.evaluate(([src, a]) => {
    const L = (window as any).__leo;
    new Function('d', 'a', src)(L.app.d, a);
    L.speichern();
  }, [`(${fn.toString()})(d, a)`, arg]);
  await warteGespeichert(page);
}
async function lies(page: any, fn: (d: any, arg: any) => any, arg: any = undefined) {
  return page.evaluate(([src, a]) => new Function('d', 'a', src)(JSON.parse(JSON.stringify((window as any).__leo.app.d)), a), [`return (${fn.toString()})(d, a)`, arg]);
}
async function neuLaden(page: any, testBuild = true) {
  await page.reload();
  if (testBuild) await waitHook(page); else await page.waitForFunction(() => !!document.querySelector('nav[aria-label="Hauptnavigation"]'), null, { timeout: 15000 });
  await page.waitForTimeout(150);
}
async function sync(page: any) {
  await page.evaluate(async () => {
    const L = (window as any).__leo;
    await L.sofortSichern();
    for (let i = 0; i < 8; i++) {
      await L.abgleichen();
      if (!L.abgleich.warten && !L.abgleich.laeuft) break;
      await new Promise((r) => setTimeout(r, 150));
    }
  });
  return page.evaluate(() => ({ warten: (window as any).__leo.abgleich.warten, fehler: (window as any).__leo.abgleich.fehler }));
}
async function angleichen(a: any, b: any) {
  for (let i = 0; i < 4; i++) {
    await sync(a); await sync(b); await a.waitForTimeout(350);
    await sync(a); await sync(b);
    if (await fingerabdruck(a) === await fingerabdruck(b)) return true;
  }
  return await fingerabdruck(a) === await fingerabdruck(b);
}

// Sichtschutz-Hilfen für die Produktionsoberfläche
async function sichtschutzAn(page: any) {
  const knopf = page.getByRole('button', { name: /Sichtschutz einschalten/ });
  if (await knopf.count()) await knopf.first().click();
  else await page.keyboard.press('Alt+s');
  await page.waitForFunction(() => document.documentElement.dataset.sichtschutz === '1', null, { timeout: 4000 });
  await page.waitForTimeout(260);
}
async function sichtschutzAus(page: any) {
  const knopf = page.getByRole('button', { name: /Sichtschutz ausschalten/ });
  if (await knopf.count()) await knopf.first().click();
  else await page.keyboard.press('Alt+s');
  await page.waitForFunction(() => !document.documentElement.dataset.sichtschutz, null, { timeout: 4000 });
  await page.waitForTimeout(260);
}
/** Effektiver Schutz eines Elements: eigener oder geerbter Filter/visibility/display. */
async function schutzInfo(page: any, suchtext: string) {
  return page.evaluate((text: string) => {
    const treffer: any[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n: Node;
    while ((n = walker.nextNode())) {
      if (!n.textContent?.includes(text)) continue;
      let el = n.parentElement;
      const pfad: string[] = [];
      let filter = 'none', visibility = 'visible', display = 'block', opacity = '1';
      let knoten = el;
      while (knoten && knoten !== document.documentElement) {
        const cs = getComputedStyle(knoten);
        if (filter === 'none' && cs.filter !== 'none') filter = cs.filter;
        if (visibility === 'visible' && cs.visibility !== 'visible') visibility = cs.visibility;
        if (display === 'block' && cs.display === 'none') display = cs.display;
        if (opacity === '1' && cs.opacity !== '1') opacity = cs.opacity;
        pfad.push(knoten.tagName.toLowerCase() + (knoten.className && typeof knoten.className === 'string' ? '.' + knoten.className.split(/\s+/).slice(0, 3).join('.') : ''));
        knoten = knoten.parentElement;
      }
      treffer.push({ text: text.slice(0, 80), tag: el?.tagName, cls: el?.className, filter, visibility, display, opacity, pfad: pfad.slice(0, 5), title: el?.getAttribute?.('title') ?? null });
    }
    return treffer;
  }, suchtext);
}


async function oeffneDatenKarte(page: any) {
  if (!(await page.locator('#teil-daten').count())) {
    await page.getByRole('button', { name: /Daten und Geräte/ }).click();
  }
  await page.locator('#teil-daten').waitFor({ timeout: 6000 });
}
async function verbindeGerät(page: any, basis: string, opt: { benutzer: string; pw?: string; neu: boolean; einladung?: string }) {
  await page.goto(basis + '/mehr#daten');
  await waitHook(page);
  await page.waitForTimeout(300);
  await oeffneDatenKarte(page);
  const detail = page.locator('#teil-daten');
  await detail.getByRole('radio', { name: /Über meinen Server/ }).click();
  await page.getByRole('heading', { name: 'Abgleich zwischen Geräten' }).waitFor({ timeout: 6000 });
  await detail.getByLabel(/Benutzername/).fill(opt.benutzer);
  await detail.getByLabel(/Dein L\.E\.O\.-Passwort/).fill(opt.pw ?? PW);
  await detail.getByRole('button', { name: 'Verbinden', exact: true }).click();
  await page.waitForTimeout(500);
  if (opt.neu) {
    await detail.getByLabel(/Einladungscode/).waitFor({ timeout: 5000 });
    await detail.getByLabel(/Einladungscode/).fill(opt.einladung ?? EINLADUNG);
    await detail.getByRole('button', { name: /Konto anlegen und verbinden/ }).click();
  } else {
    // Bestehendes Konto: Stand vom Server ersetzt lokalen Stand und die App navigiert neu.
    await page.waitForFunction(() => !!document.querySelector('nav[aria-label="Hauptnavigation"]') && (window as any).__leo?.app?.d, null, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(800);
  }
  await page.waitForFunction(() => {
    const L = (window as any).__leo;
    return L?.abgleich?.verbunden && !L.abgleich.laeuft && L.abgleich.zuletzt;
  }, null, { timeout: 20000 });
  await page.waitForTimeout(300);
}
async function starteZweiGeraete(browser: any, basis: string, seed: number, id: string) {
  const A = await oeffneKontext(browser);
  const B = await oeffneKontext(browser);
  await ladeFixture(A.page, basis, synthese(seed as any), true);
  await ladeFixture(B.page, basis, synthese(seed as any), true);
  const benutzer = `qa3-${id}-${seed}`;
  await verbindeGerät(A.page, basis, { benutzer, neu: true });
  await verbindeGerät(B.page, basis, { benutzer, neu: false });
  const ok = await angleichen(A.page, B.page);
  return { A, B, benutzer, ok };
}
async function serverDateien(ordner: string): Promise<{ datei: string; inhalt: string }[]> {
  const pfad = path.join(ordner, 'konten');
  const { readdirSync } = await import('node:fs');
  if (!existsSync(pfad)) return [];
  return readdirSync(pfad).map((f) => ({ datei: f, inhalt: readFileSync(path.join(pfad, f), 'utf8') }));
}

export async function browserFaelle(seed: number, ausgabe: string): Promise<FallDefinition[]> {
  const faelle: FallDefinition[] = [];
  const S = String(seed);
  const daten = synthese(seed as any);

  // ============================ T1 Browser ============================
  faelle.push({
    id: 'T1-B01', gruppe: 'T1', titel: 'Oberfläche: Sicherung herunterladen, in frischem Profil einspielen, erneut sichern',
    fn: async () => {
      const build = 'build';
      const app = await starteApp(build);
      try {
        return await mitBrowser(async (browser) => {
          const a = await oeffneKontext(browser);
          await ladeFixture(a.page, app.basis, daten, false);
          const dateiText = await holeDatei(a.page, app.basis, false);
          const klartextLeck = ['Zelda', 'Qwertz', 'GEHEIMNOTIZ', 'NTA-A', 'qa-a.example', 'GESPRAECH', 'qa-archiv'].filter((m) => dateiText.includes(m));
          const datei = JSON.parse(dateiText);
          const verschluesselt = datei.format === 'leo-sicherung' && datei.v === 2 && typeof datei.geheim === 'string';
          await a.context.close();

          const b = await oeffneKontext(browser);
          await b.page.goto(app.basis + '/');
          await b.page.getByText('Ich habe eine L.E.O.-Datei').click();
          await b.page.locator('input[type=file]').setInputFiles({ name: 'qa3-sicherung.json', mimeType: 'application/json', buffer: Buffer.from(dateiText, 'utf8') });
          await b.page.locator('input[type=password]').first().fill(PW);
          await b.page.getByRole('button', { name: /Einspielen und starten/ }).click();
          await warteApp(b.page, false);
          await b.page.waitForTimeout(400);
          const textB = await b.page.locator('body').innerText();
          const sichtbar = ['QA-A 26-1', 'QA-B 26-1'].filter((m) => textB.includes(m));
          await b.page.goto(app.basis + '/kurs/qa-fos-a');
          await b.page.waitForTimeout(500);
          const kursText = await b.page.locator('body').innerText();
          const namenSichtbar = ['Zelda', 'Qwertz', 'Berta', 'Beispiel'].every((m) => kursText.includes(m));
          await b.page.goto(app.basis + '/halbjahr/archiv');
          await b.page.waitForTimeout(400);
          const archivText = await b.page.locator('body').innerText();
          const archivSichtbar = archivText.includes('QA-Archiv 25-1');
          await b.page.reload();
          await warteApp(b.page, false);
          const archivNachReload = await b.page.locator('body').innerText();
          await b.page.goto(app.basis + '/');
          await b.page.waitForTimeout(400);
          const nachReload = await b.page.locator('body').innerText();
          const reloadSichtbar = archivNachReload.includes('QA-Archiv 25-1') && ['QA-A 26-1', 'QA-B 26-1'].every((m) => nachReload.includes(m));
          const zweiteDatei = await holeDatei(b.page, app.basis, false);
          const zweiteLeck = ['Zelda', 'GEHEIMNOTIZ', 'NTA-A'].filter((m) => zweiteDatei.includes(m));
          const fehler: string[] = [];
          if (!verschluesselt) fehler.push('heruntergeladene Datei ist nicht verschlüsselt');
          if (klartextLeck.length) fehler.push('Klartext in Sicherung: ' + klartextLeck.join(', '));
          if (sichtbar.length < 2) fehler.push('nach Wiederherstellung fehlen sichtbare Kurse: ' + sichtbar.join(', '));
          if (!namenSichtbar) fehler.push('Schülernamen nach Wiederherstellung nicht sichtbar');
          if (!archivSichtbar) fehler.push('archivierter Kurs fehlt nach Wiederherstellung');
          if (!reloadSichtbar) fehler.push('Daten fehlen nach Neuladen');
          if (zweiteDatei === dateiText || zweiteLeck.length || !/"format":"leo-sicherung"/.test(zweiteDatei)) fehler.push('erneute Sicherung nicht verschlüsselt/verschieden');
          if (b.seitenfehler.length) fehler.push('Seitenfehler: ' + b.seitenfehler.join('; '));
          await b.context.close();
          return {
            soll: 'Sicherung herunterladen, in frischem Profil einspielen, Daten und Archiv nach Neuladen erhalten, erneut sicherbar',
            ist: JSON.stringify({ verschluesselt, klartextLeck, sichtbar, namenSichtbar, archivSichtbar, reloadSichtbar, zweiteSicherungLaenge: zweiteDatei.length, seitenfehler: b.seitenfehler }),
            status: fehler.length ? 'Fehler' : 'bestanden', ...(fehler.length ? { auswirkung: fehler.join('; '), datei: 'app/src/lib/speicher.svelte.ts:einspielen' } : {})
          };
        });
      } finally { app.close(); }
    }
  });

  faelle.push({
    id: 'T1-B02', gruppe: 'T1', titel: 'Oberfläche: tiefer Bestandsvergleich nach Sicherung/Wiederherstellung und zweitem Umlauf',
    fn: async () => {
      const app = await starteApp('build-test');
      try {
        return await mitBrowser(async (browser) => {
          const a = await oeffneKontext(browser);
          await ladeFixture(a.page, app.basis, daten, true);
          const vor = await zustand(a.page);
          const dateiText = await holeDatei(a.page, app.basis, true);
          await a.context.close();
          const b = await oeffneKontext(browser);
          await b.page.goto(app.basis + '/');
          await b.page.getByText('Ich habe eine L.E.O.-Datei').click();
          await b.page.locator('input[type=file]').setInputFiles({ name: 'qa3-sicherung.json', mimeType: 'application/json', buffer: Buffer.from(dateiText, 'utf8') });
          await b.page.locator('input[type=password]').first().fill(PW);
          await b.page.evaluate(() => { (window as any).__qaVorWiederherstellung = true; });
          await b.page.getByRole('button', { name: /Einspielen und starten/ }).click();
          await warteWiederherstellung(b.page, ['qa-fos-a', 'qa-osz-b', 'qa-archiv']);
          const nach = await zustand(b.page);
          const core = (d: any) => ({
            schueler: d.schueler, kurse: d.kurse, notizen: d.notizen, fehlzeiten: d.fehlzeiten,
            verspaetungen: d.verspaetungen, mitarbeit: d.mitarbeit, material: d.material, termine: d.termine,
            stundenplan: d.stundenplan, zugaenge: d.zugaenge ?? [],
            leitung: d.einstellungen.leitung, leitungGespraeche: d.einstellungen.leitungGespraeche,
            leitungZeiten: d.einstellungen.leitungZeiten, leitungNta: d.einstellungen.leitungNta
          });
          const fehler: string[] = [];
          if (JSON.stringify(core(nach)) !== JSON.stringify(core(vor))) {
            const keys = Object.keys(core(vor)).filter((k) => JSON.stringify(core(vor)[k]) !== JSON.stringify(core(nach)[k]));
            fehler.push('Bestandsunterschied nach Restore: ' + keys.join(', '));
          }
          // zweiter Umlauf: erneut sichern und in frischem Profil wiederherstellen
          const datei2 = await holeDatei(b.page, app.basis, true);
          await b.context.close();
          const c = await oeffneKontext(browser);
          await c.page.goto(app.basis + '/');
          await c.page.getByText('Ich habe eine L.E.O.-Datei').click();
          await c.page.locator('input[type=file]').setInputFiles({ name: 'qa3-zweite.json', mimeType: 'application/json', buffer: Buffer.from(datei2, 'utf8') });
          await c.page.locator('input[type=password]').first().fill(PW);
          await c.page.evaluate(() => { (window as any).__qaVorWiederherstellung = true; });
          await c.page.getByRole('button', { name: /Einspielen und starten/ }).click();
          await warteWiederherstellung(c.page, ['qa-fos-a', 'qa-osz-b', 'qa-archiv']);
          const nach2 = await zustand(c.page);
          if (JSON.stringify(core(nach2)) !== JSON.stringify(core(vor))) fehler.push('zweiter Restore-Umlauf weicht ab');
          const personen = nach2.schueler.filter((s: any) => s.vorname === 'Zelda').map((s: any) => [s.id, s.ld ?? s.mailDienst]);
          if (personen.length !== 2) fehler.push('gleichnamige Personen nicht eindeutig erhalten: ' + JSON.stringify(personen));
          await c.context.close();
          return {
            soll: 'Vollständiger Bestand (Beziehungen, Einstellungen, Archiv, Zugangsdaten-Metadaten) bleibt über zwei Sicherungsrunden gleich',
            ist: JSON.stringify({ fehler, zeldaPersonen: personen, archiv: nach2.kurse.find((k: any) => k.id === 'qa-archiv')?.archiviert }),
            status: fehler.length ? 'Fehler' : 'bestanden', ...(fehler.length ? { auswirkung: fehler.join('; '), datei: 'app/src/lib/speicher.svelte.ts:einspielen' } : {})
          };
        });
      } finally { app.close(); }
    }
  });

  faelle.push({
    id: 'T1-B03', gruppe: 'T1', titel: 'Neuladen unmittelbar nach Eingabe vor Ablauf der 300-ms-Speicherung',
    fn: async () => {
      const app = await starteApp('build-test');
      try {
        return await mitBrowser(async (browser) => {
          const s = await oeffneKontext(browser);
          await ladeFixture(s.page, app.basis, daten, true);
          await s.page.evaluate(() => { (window as any).__leo.app.d.einstellungen.sicherungsdatei = 'start'; (window as any).__leo.speichern(); });
          await warteGespeichert(s.page);
          const probe: any[] = [];
          for (let i = 0; i < 3; i++) {
            const marker = `SOFORT-${seed}-${i}`;
            const journal = await s.page.evaluate((m: string) => {
              const L = (window as any).__leo;
              L.app.d.notizen.find((n: any) => n.id === 'qa-n-a1').text = m;
              L.speichern();
              dispatchEvent(new Event('beforeunload')); // MS1: das Journal entsteht erst nach dem Zeichnen oder beim Verlassen
              const roh = sessionStorage.getItem('leo-ausstehend');
              return { vorhanden: roh !== null, klartext: roh?.includes(m) ?? false };
            }, marker);
            // absichtlich nicht auf gespeichert warten: sofort neu laden
            await s.page.reload();
            await waitHook(s.page);
            await s.page.waitForTimeout(120);
            const istDa = await s.page.evaluate((m: string) => (window as any).__leo.app.d.notizen.find((n: any) => n.id === 'qa-n-a1').text === m, marker);
            const gespeichert = await s.page.evaluate(() => (window as any).__leo.app.gespeichert);
            probe.push({ marker, istDa, gespeichert, journal });
            // für den nächsten Durchlauf wieder einen ruhigen Stand herstellen
            if (!istDa) await s.page.evaluate(() => { (window as any).__leo.app.d.notizen.find((n: any) => n.id === 'qa-n-a1').text = 'BASIS'; (window as any).__leo.speichern(); });
            await warteGespeichert(s.page);
          }
          await s.context.close();
          const verloren = probe.filter((x) => !x.istDa);
          const journalLeck = probe.filter((x) => !x.journal?.vorhanden || x.journal?.klartext);
          return {
            soll: 'Eine unmittelbar vor dem Neuladen getippte Änderung bleibt erhalten; das Journal in sessionStorage ist verschlüsselt und enthält keinen Klartext',
            ist: JSON.stringify(probe), status: verloren.length || journalLeck.length ? 'Fehler' : 'bestanden',
            ...(verloren.length || journalLeck.length ? {
              auswirkung: verloren.length
                ? 'Die Änderung ist nach sofortigem Neuladen weg; die App hatte vorher weder „Gespeichert“ angezeigt noch die 300-ms-Wartezeit abgewartet. Der Nutzer verliert eine gerade getippte Eingabe.'
                : 'Das ausstehende Journal liegt im Klartext in sessionStorage; Notiztexte sind dort lesbar.',
              minimal: { aenderung: 'Notiztext', unmittelbar: 'reload ohne Warten', verloren: verloren.length, journalLeck: journalLeck.length },
              datei: 'app/src/routes/+layout.svelte:pagehide / app/src/lib/speicher.svelte.ts:journalSetzen'
            } : {})
          };
        });
      } finally { app.close(); }
    }
  });

  faelle.push({
    id: 'T1-B04', gruppe: 'T1', titel: 'Schnelle Folgeänderungen und bestätigte Speicherung',
    fn: async () => {
      const app = await starteApp('build-test');
      try {
        return await mitBrowser(async (browser) => {
          const s = await oeffneKontext(browser);
          await ladeFixture(s.page, app.basis, daten, true);
          await s.page.evaluate(() => {
            const L = (window as any).__leo;
            for (let i = 0; i < 80; i++) {
              L.app.d.notizen.find((n: any) => n.id === 'qa-n-a1').text = `FOLGE-${i}`;
              L.app.d.kurse.find((k: any) => k.id === 'qa-fos-a').zellen['qa-fos-a-k1:qa-a-2'].wert = i % 16;
              L.speichern();
            }
          });
          await warteGespeichert(s.page);
          await neuLaden(s.page, true);
          const r = await lies(s.page, (d) => ({
            notiz: d.notizen.find((n: any) => n.id === 'qa-n-a1').text,
            note: d.kurse.find((k: any) => k.id === 'qa-fos-a').zellen['qa-fos-a-k1:qa-a-2'].wert
          }));
          const fehler: string[] = [];
          if (r.notiz !== 'FOLGE-79') fehler.push('letzter Notizstand fehlt');
          if (r.note !== 79 % 16) fehler.push('letzte Note fehlt');
          await s.context.close();
          return {
            soll: '80 schnelle Änderungen enden nach bestätigter Speicherung im letzten Stand',
            ist: JSON.stringify(r), status: fehler.length ? 'Fehler' : 'bestanden', ...(fehler.length ? { auswirkung: fehler.join('; ') } : {})
          };
        });
      } finally { app.close(); }
    }
  });

  faelle.push({
    id: 'T1-B05', gruppe: 'T1', titel: 'Offline bearbeiten und lokal speichern',
    fn: async () => {
      const app = await starteApp('build-test');
      try {
        return await mitBrowser(async (browser) => {
          const s = await oeffneKontext(browser);
          await ladeFixture(s.page, app.basis, daten, true);
          await s.context.setOffline(true);
          await bearbeite(s.page, (d) => { d.notizen.find((n: any) => n.id === 'qa-n-a1').text = 'OFFLINE-NEU'; });
          const vorReload = await lies(s.page, (d) => ({ text: d.notizen.find((n: any) => n.id === 'qa-n-a1').text, gespeichert: (window as any).__leo.app.gespeichert }));
          await s.context.setOffline(false);
          await neuLaden(s.page, true);
          const nach = await lies(s.page, (d) => d.notizen.find((n: any) => n.id === 'qa-n-a1').text);
          await s.context.close();
          const ok = vorReload.text === 'OFFLINE-NEU' && nach === 'OFFLINE-NEU';
          return { soll: 'Offline-Änderung bleibt lokal gespeichert und nach Neuladen erhalten', ist: JSON.stringify({ vorReload, nach }), status: ok ? 'bestanden' : 'Fehler' };
        });
      } finally { app.close(); }
    }
  });

  faelle.push({
    id: 'T1-B06', gruppe: 'T1', titel: 'Sperren: nichts mehr sichtbar, falsches Passwort, Entsperren mit Bestand',
    fn: async () => {
      const app = await starteApp('build');
      try {
        return await mitBrowser(async (browser) => {
          const s = await oeffneKontext(browser);
          await ladeFixture(s.page, app.basis, daten, false);
          await s.page.goto(app.basis + '/mehr#schutz');
          await s.page.waitForTimeout(300);
          await s.page.getByRole('button', { name: 'Jetzt sperren' }).click();
          await s.page.getByRole('heading', { name: 'Anmelden' }).waitFor({ timeout: 5000 });
          const nachSperre = await s.page.locator('body').innerText();
          const leck = ['Zelda', 'Qwertz', 'GEHEIMNOTIZ', 'STERN-', 'NTA-A'].filter((m) => nachSperre.includes(m));
          await s.page.locator('input[type=password]').fill('falsches-passwort');
          await s.page.getByRole('button', { name: 'Entsperren' }).click();
          await s.page.getByText('Passwort stimmt nicht.').waitFor({ timeout: 4000 });
          const nachFalsch = await s.page.locator('body').innerText();
          const leckFalsch = ['Zelda', 'Qwertz', 'GEHEIMNOTIZ'].filter((m) => nachFalsch.includes(m));
          await s.page.locator('input[type=password]').fill(PW);
          await s.page.getByRole('button', { name: 'Entsperren' }).click();
          await warteApp(s.page, false);
          await s.page.goto(app.basis + '/schueler/qa-a-1?kurs=qa-fos-a');
          await s.page.waitForTimeout(400);
          const text = await s.page.locator('body').innerText();
          const wiederDa = text.includes(`GEHEIMNOTIZ-A-${S}`);
          await s.context.close();
          const fehler = [...leck, ...leckFalsch];
          if (!wiederDa) fehler.push('Bestand nach Entsperren fehlt');
          return {
            soll: 'Sperren zeigt keine personenbezogenen Daten; falsches Passwort öffnet nichts; richtiges Passwort stellt den Bestand her',
            ist: JSON.stringify({ leck, leckFalsch, wiederDa }), status: fehler.length ? 'Fehler' : 'bestanden', ...(fehler.length ? { auswirkung: fehler.join('; ') } : {})
          };
        });
      } finally { app.close(); }
    }
  });

  faelle.push({
    id: 'T1-B07', gruppe: 'T1', titel: 'Speicherfehler beim lokalen Bearbeiten zeigt keinen falschen Erfolg',
    fn: async () => {
      const app = await starteApp('build-test');
      try {
        return await mitBrowser(async (browser) => {
          const s = await oeffneKontext(browser);
          await ladeFixture(s.page, app.basis, daten, true);
          await s.page.evaluate(() => {
            const proto = IDBObjectStore.prototype as any;
            const orig = proto.put;
            (window as any).__origPut = orig;
            proto.put = function (...args: any[]) {
              if (this.name !== 'staende' && this.name !== 'tresor') throw new DOMException('QuotaExceededError', 'QuotaExceededError');
              return orig.apply(this, args);
            };
          });
          await s.page.evaluate(() => {
            const L = (window as any).__leo;
            L.app.d.notizen.find((n: any) => n.id === 'qa-n-a1').text = 'FEHLER-NEU';
            L.speichern();
          });
          await s.page.waitForTimeout(900);
          const zustandNachFehler = await s.page.evaluate(() => ({ gespeichert: (window as any).__leo.app.gespeichert, fehler: (window as any).__leo.app.fehler, standText: document.querySelector('.stand')?.getAttribute('aria-label') ?? document.querySelector('.stand')?.textContent ?? '' }));
          await s.page.evaluate(() => { (IDBObjectStore.prototype as any).put = (window as any).__origPut; });
          await neuLaden(s.page, true);
          const textNachReload = await lies(s.page, (d) => d.notizen.find((n: any) => n.id === 'qa-n-a1').text);
          await s.context.close();
          const fehler: string[] = [];
          if (zustandNachFehler.gespeichert !== false) fehler.push('Erfolgszustand trotz Fehler');
          if (!/Speichern fehlgeschlagen/.test(zustandNachFehler.fehler)) fehler.push('Fehlermeldung fehlt');
          if (/Alles ist auf diesem Gerät gespeichert/.test(zustandNachFehler.standText)) fehler.push('Speicherstand behauptet Erfolg');
          if (textNachReload !== `GEHEIMNOTIZ-A-${S}` && textNachReload === 'FEHLER-NEU') fehler.push('fehlgeschlagene Änderung wurde doch gespeichert');
          return {
            soll: 'Bei Schreibfehler bleibt gespeichert=false, sichtbarer Fehler, alter Bestand nach Neuladen',
            ist: JSON.stringify({ zustandNachFehler, textNachReload }), status: fehler.length ? 'Fehler' : 'bestanden',
            ...(fehler.length ? { auswirkung: fehler.join('; '), datei: 'app/src/lib/speicher.svelte.ts:jetztSpeichern' } : {})
          };
        });
      } finally { app.close(); }
    }
  });

  faelle.push({
    id: 'T1-B08', gruppe: 'T1', titel: 'Einspielen meldet Erfolg trotz Schreibfehler (Quota)',
    fn: async () => {
      const app = await starteApp('build-test');
      try {
        return await mitBrowser(async (browser) => {
          const s = await oeffneKontext(browser);
          await ladeFixture(s.page, app.basis, daten, true);
          const neu = JSON.parse(JSON.stringify(daten));
          neu.notizen.find((n: any) => n.id === 'qa-n-a1').text = `RESTORE-NEU-${S}`;
          const temp = path.join(tmpdir(), `qa3-restore-${Date.now()}.json`);
          writeFileSync(temp, JSON.stringify(neu));
          await s.page.goto(app.basis + '/mehr#daten');
          await s.page.waitForTimeout(300);
          // Datei im Sicherungskarte-Feld wählen (nicht das versteckte Datei-Modus-Feld)
          const karte = s.page.locator('section.karte', { hasText: 'Sicherung' }).first();
          await karte.locator('input[type=file]').setInputFiles(temp);
          await s.page.locator('.vorschau', { hasText: 'Diesen Stand einspielen' }).waitFor({ timeout: 6000 });
          await s.page.evaluate(() => {
            sessionStorage.removeItem('qa3-toast');
            new MutationObserver(() => {
              const t = document.querySelector('.leiste')?.textContent ?? '';
              if (/Stand eingespielt/.test(t)) sessionStorage.setItem('qa3-toast', t);
            }).observe(document.body, { subtree: true, childList: true, characterData: true });
            const proto = IDBObjectStore.prototype as any;
            const orig = proto.put;
            (window as any).__origPut2 = orig;
            proto.put = function (...args: any[]) {
              if (this.name !== 'staende' && this.name !== 'tresor') throw new DOMException('QuotaExceededError', 'QuotaExceededError');
              return orig.apply(this, args);
            };
          });
          await s.page.getByRole('button', { name: 'Diesen Stand einspielen' }).click();
          await s.page.waitForTimeout(1200);
          const toast = await s.page.evaluate(() => sessionStorage.getItem('qa3-toast'));
          await waitHook(s.page).catch(() => {});
          await s.page.waitForTimeout(200);
          const text = await lies(s.page, (d) => d.notizen.find((n: any) => n.id === 'qa-n-a1').text).catch(() => 'unbekannt');
          const ort = s.page.url();
          await s.context.close();
          try { rmSync(temp, { force: true }); } catch {}
          const ok = toast === null && text !== `RESTORE-NEU-${S}`;
          return {
            soll: 'Bei Schreibfehler während des Einspielens keine Erfolgsmeldung und kein neuer Stand; alter Bestand bleibt',
            ist: JSON.stringify({ toast, text, url: ort }), status: ok ? 'bestanden' : 'Fehler',
            ...(ok ? {} : {
              auswirkung: 'Einspielen zeigt „Stand eingespielt“ und navigiert auf den neuen Stand, obwohl der Schreibvorgang in IndexedDB scheitert. Nach dem Neuladen steht der alte Bestand da; der Nutzer glaubt an einen erfolgreichen Restore.',
              minimal: { speicherfehler: 'QuotaExceededError beim Schreiben der Daten', gemeldet: toast, danach: text },
              datei: 'app/src/lib/speicher.svelte.ts:einspielen / app/src/lib/ui/SicherungKarte.svelte:wiederherstellen',
              abhilfe: 'jetztSpeichern-Fehler an einspielen zurückgeben und dort werfen; Erfolgsmeldung nur nach bestätigtem Schreibvorgang.'
            })
          };
        });
      } finally { app.close(); }
    }
  });

  faelle.push({
    id: 'T1-B09', gruppe: 'T1', titel: 'Unvollständige, gültig aussehende Sicherung wird in der Oberfläche verarbeitet',
    fn: async () => {
      const app = await starteApp('build');
      try {
        return await mitBrowser(async (browser) => {
          const s = await oeffneKontext(browser);
          await ladeFixture(s.page, app.basis, daten, false);
          await s.page.goto(app.basis + '/mehr#daten');
          await s.page.waitForTimeout(300);
          const karte = s.page.locator('section.karte', { hasText: 'Sicherung' }).first();
          await karte.locator('input[type=file]').setInputFiles({ name: 'kaputt.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ version: 1, kurse: [] })) });
          await s.page.waitForTimeout(700);
          const toast = await s.page.locator('.leiste').innerText().catch(() => '');
          const neueFehler = s.seitenfehler.slice();
          await s.page.goto(app.basis + '/schueler/qa-a-1?kurs=qa-fos-a');
          await s.page.waitForTimeout(400);
          const markerDa = (await s.page.locator('body').innerText()).includes(`GEHEIMNOTIZ-A-${S}`);
          await s.context.close();
          const ok = neueFehler.length === 0 && /keine L\.E\.O\.-Sicherung|Sicherung/.test(toast) && markerDa;
          return {
            soll: 'Gültiges JSON ohne Pflichtfelder wird mit verständlicher Fehlermeldung abgelehnt, Bestand bleibt, keine Ausnahme',
            ist: JSON.stringify({ neueFehler, toast, markerDa }), status: ok ? 'bestanden' : 'Fehler',
            ...(ok ? {} : {
              auswirkung: 'Eine unvollständige Datei mit version:1 und kurse:[] löst beim Einlesen eine uncaught TypeError aus (sich.ueberblick greift auf fehlende Listen zu); es erscheint keine verständliche Meldung. Der Bestand bleibt zwar unverändert, die Datei-Prüfung bricht aber ungefangen ab.',
              minimal: { datei: { version: 1, kurse: [] } },
              datei: 'app/src/lib/speicher.svelte.ts:dateiLesen / app/src/lib/sicherung.ts:ueberblick',
              abhilfe: 'Pflichtfelder vor ueberblick prüfen (schueler, kurse, mitarbeit, fehlzeiten, notizen als Arrays) und Fehler als {fehler} zurückgeben.'
            })
          };
        });
      } finally { app.close(); }
    }
  });

  faelle.push({
    id: 'T1-B10', gruppe: 'T1', titel: 'Abbruch, abgeschnittene Datei und falsches Passwort in der Oberfläche',
    fn: async () => {
      const app = await starteApp('build');
      try {
        return await mitBrowser(async (browser) => {
          const a = await oeffneKontext(browser);
          await ladeFixture(a.page, app.basis, daten, false);
          const originalText = await holeDatei(a.page, app.basis, false);
          // Abbruch: zweite Datei wählen, Vorschau öffnen, Abbrechen
          const anders = JSON.parse(JSON.stringify(daten));
          anders.notizen.find((n: any) => n.id === 'qa-n-a1').text = 'CANCEL-MARKER';
          const temp = path.join(tmpdir(), `qa3-cancel-${Date.now()}.json`);
          writeFileSync(temp, JSON.stringify(anders));
          await a.page.goto(app.basis + '/mehr#daten'); await a.page.waitForTimeout(300);
          const karte = a.page.locator('section.karte', { hasText: 'Sicherung' }).first();
          await karte.locator('input[type=file]').setInputFiles(temp);
          await a.page.locator('.vorschau', { hasText: 'Diesen Stand einspielen' }).waitFor({ timeout: 6000 });
          await a.page.getByRole('button', { name: 'Abbrechen', exact: true }).click();
          await a.page.waitForTimeout(200);
          const nachAbbruch = await a.page.locator('body').innerText();
          const cancelWeg = !nachAbbruch.includes('CANCEL-MARKER');
          // abgeschnittene Datei
          await karte.locator('input[type=file]').setInputFiles({ name: 'abgeschnitten.json', mimeType: 'application/json', buffer: Buffer.from(originalText.slice(0, 80)) });
          await a.page.waitForTimeout(500);
          const toastAbgeschnitten = await a.page.locator('.leiste').innerText().catch(() => '');
          await a.page.goto(app.basis + '/schueler/qa-a-1?kurs=qa-fos-a');
          await a.page.waitForTimeout(400);
          const bestandNach = await a.page.locator('body').innerText();
          const bestandErhalten = bestandNach.includes(`GEHEIMNOTIZ-A-${S}`);
          await a.context.close();
          // falsches Passwort an verschlüsselter Datei in frischem Profil
          const b = await oeffneKontext(browser);
          await b.page.goto(app.basis + '/');
          await b.page.getByText('Ich habe eine L.E.O.-Datei').click();
          await b.page.locator('input[type=file]').setInputFiles({ name: 'sicherung.json', mimeType: 'application/json', buffer: Buffer.from(originalText, 'utf8') });
          await b.page.locator('input[type=password]').first().fill('falsch-1234');
          await b.page.getByRole('button', { name: /Einspielen und starten/ }).click();
          await b.page.waitForTimeout(900);
          const falschText = await b.page.locator('body').innerText();
          const falschFehler = /Passwort passt nicht|Passwort stimmt nicht/.test(falschText);
          const keinBestand = !falschText.includes('Zelda') && !falschText.includes('GEHEIMNOTIZ');
          await b.context.close();
          try { rmSync(temp, { force: true }); } catch {}
          const fehler: string[] = [];
          if (!cancelWeg) fehler.push('Abbruch übernimmt Änderung');
          if (!/keine L\.E\.O\.-Sicherung|Sicherung/.test(toastAbgeschnitten)) fehler.push('abgeschnittene Datei ohne Meldung');
          if (!bestandErhalten) fehler.push('Bestand nach abgeschnittener Datei verändert');
          if (!falschFehler) fehler.push('falsches Passwort ohne Meldung');
          if (!keinBestand) fehler.push('falsches Passwort zeigt Daten');
          return { soll: 'Abbruch, abgeschnittene Datei und falsches Passwort ändern nichts und melden verständlich', ist: JSON.stringify({ cancelWeg, toastAbgeschnitten, bestandErhalten, falschFehler, keinBestand }), status: fehler.length ? 'Fehler' : 'bestanden', ...(fehler.length ? { auswirkung: fehler.join('; ') } : {}) };
        });
      } finally { app.close(); }
    }
  });


  // ============================ T2 Browser ============================
  faelle.push({
    id: 'T2-B01', gruppe: 'T2', titel: 'Zwei Geräte: verschiedene Personen, verschiedene Felder derselben Person, gleiches Feld',
    fn: async () => {
      let dienst: any;
      const steuerung: Steuerung = { dienstAus: false, dropNextPostResponse: false, delayNextGetMs: 0, postAenderungen: 0, getAenderungen: 0 };
      try {
        dienst = await starteAbgleich(`b01-${seed}`);
        const app = await starteApp('build-test', dienst.port, steuerung);
        try {
          return await mitBrowser(async (browser) => {
            const { A, B, ok } = await starteZweiGeraete(browser, app.basis, seed, 'b01');
            const vor = await fingerabdruck(A.page);
            // 1) verschiedene Personen: A ändert Notiz A und Note Person 2, B ändert Notiz B und Note Person 3.
            await bearbeite(A.page, (d) => { d.notizen.find((n: any) => n.id === 'qa-n-a1').text = 'A-NOTIZ-NEU'; });
            await bearbeite(A.page, (d) => { d.kurse.find((k: any) => k.id === 'qa-fos-a').zellen['qa-fos-a-t1:qa-a-2'].wert = 13; });
            await bearbeite(B.page, (d) => { d.notizen.find((n: any) => n.id === 'qa-n-b1').text = 'B-NOTIZ-NEU'; });
            await bearbeite(B.page, (d) => { d.kurse.find((k: any) => k.id === 'qa-fos-a').zellen['qa-fos-a-t1:qa-a-3'].wert = 14; });
            await angleichen(A.page, B.page);
            const r1 = await lies(A.page, (d) => ({
              notizA: d.notizen.find((n: any) => n.id === 'qa-n-a1')?.text,
              notizB: d.notizen.find((n: any) => n.id === 'qa-n-b1')?.text,
              note2: d.kurse.find((k: any) => k.id === 'qa-fos-a').zellen['qa-fos-a-t1:qa-a-2']?.wert,
              note3: d.kurse.find((k: any) => k.id === 'qa-fos-a').zellen['qa-fos-a-t1:qa-a-3']?.wert
            }));
            // 2) verschiedene Felder derselben Person: A ändert Mail, B ändert NTA.
            await bearbeite(A.page, (d) => { d.schueler.find((s: any) => s.id === 'qa-a-1').mailDienst = 'neu-mail@qa.example'; });
            await bearbeite(B.page, (d, a) => { d.schueler.find((s: any) => s.id === 'qa-a-1').nta = a; }, `NTA-NEU-${seed}`);
            await angleichen(A.page, B.page);
            const r2 = await lies(A.page, (d) => {
              const p = d.schueler.find((s: any) => s.id === 'qa-a-1');
              return { mail: p.mailDienst, nta: p.nta };
            });
            const r2b = await lies(B.page, (d) => {
              const p = d.schueler.find((s: any) => s.id === 'qa-a-1');
              return { mail: p.mailDienst, nta: p.nta };
            });
            // 3) gleiches Feld: A und B ändern denselben Vornamen, B mit späterem Zeitstempel.
            steuerung.dienstAus = true;
            await bearbeite(A.page, (d) => { d.schueler.find((s: any) => s.id === 'qa-a-2').vorname = 'A-WERT'; });
            await A.page.waitForTimeout(40);
            await bearbeite(B.page, (d) => { d.schueler.find((s: any) => s.id === 'qa-a-2').vorname = 'B-WERT'; });
            steuerung.dienstAus = false;
            await angleichen(A.page, B.page);
            const r3 = await lies(A.page, (d) => d.schueler.find((s: any) => s.id === 'qa-a-2').vorname);
            const r3b = await lies(B.page, (d) => d.schueler.find((s: any) => s.id === 'qa-a-2').vorname);
            const gleich = await fingerabdruck(A.page) === await fingerabdruck(B.page);
            const dateien = await serverDateien(dienst.ordner);
            const klartext = dateien.some((x) => /A-NOTIZ|B-NOTIZ|NTA-NEU|Zelda|Qwertz/.test(x.inhalt));
            const fehler: string[] = [];
            if (!ok) fehler.push('Ausgangsstände nicht angeglichen');
            if (r1.notizA !== 'A-NOTIZ-NEU' || r1.notizB !== 'B-NOTIZ-NEU' || r1.note2 !== 13 || r1.note3 !== 14) fehler.push('unabhängige Änderungen verschiedener Personen fehlen: ' + JSON.stringify(r1));
            if (r2.mail !== 'neu-mail@qa.example' || r2.nta !== `NTA-NEU-${seed}`) fehler.push('unabhängige Felder derselben Person nicht beide erhalten: ' + JSON.stringify({ A: r2, B: r2b }));
            if (r2.mail !== r2b.mail || r2.nta !== r2b.nta) fehler.push('Geräte A/B unterschiedlich bei Person');
            if (r3 !== 'B-WERT' || r3b !== 'B-WERT') fehler.push('gleiches Feld: neuerer Zeitstempel nicht auf beiden Geräten: ' + JSON.stringify([r3, r3b]));
            if (!gleich) fehler.push('Geräte nach Abschluss nicht identisch');
            if (klartext) fehler.push('Klartextmarke auf dem Server');
            // Neustart beider Seiten und zwei weitere Synchronisationsrunden
            await neuLaden(A.page, true); await neuLaden(B.page, true);
            await sync(A.page); await sync(B.page);
            await angleichen(A.page, B.page);
            await sync(A.page); await sync(B.page);
            const nachNeustartGleich = await fingerabdruck(A.page) === await fingerabdruck(B.page);
            const nachNeustart = await lies(A.page, (d) => ({ notizA: d.notizen.find((n: any) => n.id === 'qa-n-a1')?.text, notizB: d.notizen.find((n: any) => n.id === 'qa-n-b1')?.text, vorname: d.schueler.find((s: any) => s.id === 'qa-a-2')?.vorname }));
            if (!nachNeustartGleich) fehler.push('Geräte nach Neustart nicht identisch');
            if (nachNeustart.notizA !== 'A-NOTIZ-NEU' || nachNeustart.notizB !== 'B-NOTIZ-NEU' || nachNeustart.vorname !== 'B-WERT') fehler.push('Werte nach Neustart nicht erhalten: ' + JSON.stringify(nachNeustart));
            const konflikteA = await lies(A.page, (d) => d.konflikte ?? []);
            const konflikteB = await lies(B.page, (d) => d.konflikte ?? []);
            const konfliktPerson = konflikteA.find((k: any) => k.art === 'schueler' && k.datensatzId === 'qa-a-2' && k.feld === 'vorname');
            if (konflikteA.length !== 1 || JSON.stringify(konflikteA) !== JSON.stringify(konflikteB)) fehler.push('Konflikte nach Neustart nicht identisch oder unerwartet: ' + JSON.stringify({ A: konflikteA.length, B: konflikteB.length }));
            if (!konfliktPerson || konfliktPerson.verworfen !== 'A-WERT' || konfliktPerson.behalten !== 'B-WERT') fehler.push('Verworfene Fassung beim Personenfeld nicht nachvollziehbar aufbewahrt: ' + JSON.stringify(konfliktPerson));
            await A.context.close(); await B.context.close();
            return {
              soll: 'Unabhängige Personen und Felder bleiben erhalten, gleiches Feld nimmt deterministisch den neueren Wert, die verworfene Fassung bleibt als Konflikt sichtbar, Geräte konvergieren, Server nur Geheimtext, auch nach Neustart und zwei Runden',
              ist: JSON.stringify({ r1, r2, r2b, r3, r3b, gleich, nachNeustartGleich, nachNeustart, klartext, postAenderungen: steuerung.postAenderungen, konfliktPerson, konflikteA: konflikteA.length, konflikteB: konflikteB.length }),
              status: fehler.length ? 'Fehler' : 'bestanden',
              ...(fehler.length ? {
                auswirkung: 'Bei zwei Geräten gewinnt pro Person der zuletzt gespeicherte Datensatz als Ganzes: Ändert A die Schulmail und B den Nachteilsausgleich derselben Person, ist eine der beiden Änderungen nach dem Abgleich still verloren.',
                minimal: { schritt1: r1, schritt2: { A: r2, B: r2b }, schritt3: [r3, r3b] },
                datei: 'app/src/lib/abgleich.ts:entscheiden (schueler)', abhilfe: 'Personenfelder dreiseitig mischen oder Konflikt sichtbar anzeigen.'
              } : {})
            };
          });
        } finally { app.close(); }
      } finally { dienst?.close(); }
    }
  });

  faelle.push({
    id: 'T2-B02', gruppe: 'T2', titel: 'Zwei Geräte: Löschen gegen Bearbeiten, stilles Wiederauftauchen',
    fn: async () => {
      let dienst: any;
      const steuerung: Steuerung = { dienstAus: false, dropNextPostResponse: false, delayNextGetMs: 0, postAenderungen: 0, getAenderungen: 0 };
      try {
        dienst = await starteAbgleich(`b02-${seed}`);
        const app = await starteApp('build-test', dienst.port, steuerung);
        try {
          return await mitBrowser(async (browser) => {
            const { A, B } = await starteZweiGeraete(browser, app.basis, seed, 'b02');
            steuerung.dienstAus = true;
            await bearbeite(A.page, (d) => { d.notizen = d.notizen.filter((n: any) => n.id !== 'qa-n-a1'); });
            await A.page.waitForTimeout(60);
            await bearbeite(B.page, (d) => { d.notizen.find((n: any) => n.id === 'qa-n-a1').text = 'B-BEARBEITET'; });
            steuerung.dienstAus = false;
            await angleichen(A.page, B.page);
            const rA = await lies(A.page, (d) => d.notizen.find((n: any) => n.id === 'qa-n-a1')?.text ?? null);
            const rB = await lies(B.page, (d) => d.notizen.find((n: any) => n.id === 'qa-n-a1')?.text ?? null);
            // umgekehrte Reihenfolge: erst B bearbeitet, dann A löscht später -> Löschen muss gewinnen
            await angleichen(A.page, B.page);
            // Ausgang herstellen: Notiz wieder anlegen (ältere Basis) über direkten Zustand ist für den zweiten Test nicht nötig;
            // stattdessen Kurszelle A löschen und B eine andere Zelle ändern.
            steuerung.dienstAus = true;
            await bearbeite(A.page, (d) => { delete d.kurse.find((k: any) => k.id === 'qa-fos-a').zellen['qa-fos-a-t1:qa-a-4']; });
            await A.page.waitForTimeout(60);
            await bearbeite(B.page, (d) => { d.kurse.find((k: any) => k.id === 'qa-fos-a').zellen['qa-fos-a-t1:qa-a-3'].wert = 15; });
            steuerung.dienstAus = false;
            await angleichen(A.page, B.page);
            const zA = await lies(A.page, (d) => {
              const z = d.kurse.find((k: any) => k.id === 'qa-fos-a').zellen;
              return { geloescht: z['qa-fos-a-t1:qa-a-4'] ?? null, andere: z['qa-fos-a-t1:qa-a-3']?.wert };
            });
            await A.context.close(); await B.context.close();
            const wieder = rA !== null || rB !== null;
            const fehler: string[] = [];
            if (wieder) fehler.push('gelöschte Notiz taucht nach Bearbeitung wieder auf: ' + JSON.stringify({ rA, rB }));
            if (zA.andere !== 15) fehler.push('unabhängige Zelländerung verloren: ' + JSON.stringify(zA));
            if (zA.geloescht !== null) fehler.push('gelöschte Zelle taucht nach Bearbeitung wieder auf: ' + JSON.stringify(zA));
            return {
              soll: 'Gelöschtes bleibt gelöscht (kein stilles Wiederauftauchen), unabhängige Änderung in anderer Zelle bleibt erhalten',
              ist: JSON.stringify({ notizA: rA, notizB: rB, zellen: zA }),
              status: fehler.length ? 'Fehler' : 'bestanden',
              ...(fehler.length ? {
                auswirkung: 'A löscht eine Notiz, B bearbeitet sie kurz später: Die Notiz erscheint mit B-Text auf beiden Geräten wieder (Löschung still verloren). Gegenprobe Zellen: Löschen einer Zelle und Ändern einer anderen Zelle bleiben erhalten.',
                minimal: { notiz: 'qa-n-a1', A: 'löschen', B: 'Text ändern', danach: [rA, rB], zellen: zA },
                datei: 'app/src/lib/abgleich.ts:entscheiden / kursMischen', abhilfe: 'Löschungen mit Zeitstempel/Tombstone führen oder Konflikt sichtbar machen; Zellen feldweise mischen.'
              } : {})
            };
          });
        } finally { app.close(); }
      } finally { dienst?.close(); }
    }
  });

  faelle.push({
    id: 'T2-B03', gruppe: 'T2', titel: 'Zwei Geräte: verzögerte Antworten und beide Sendereihenfolgen',
    fn: async () => {
      let dienst: any;
      const steuerung: Steuerung = { dienstAus: false, dropNextPostResponse: false, delayNextGetMs: 0, postAenderungen: 0, getAenderungen: 0 };
      try {
        dienst = await starteAbgleich(`b03-${seed}`);
        const app = await starteApp('build-test', dienst.port, steuerung);
        try {
          return await mitBrowser(async (browser) => {
            const { A, B } = await starteZweiGeraete(browser, app.basis, seed, 'b03');
            // A ändert Person 2, B ändert Person 3; Antwort auf A's GET wird verzögert, B sendet zwischenzeitlich.
            await bearbeite(A.page, (d) => { d.schueler.find((s: any) => s.id === 'qa-a-2').vorname = 'A-P2'; });
            await bearbeite(B.page, (d) => { d.schueler.find((s: any) => s.id === 'qa-a-3').vorname = 'B-P3'; });
            steuerung.delayNextGetMs = 1200;
            await A.page.evaluate(() => { (window as any).__qaSyncA = (window as any).__leo.abgleichen(); });
            await sync(B.page);
            await A.page.waitForTimeout(1500);
            await A.page.evaluate(async () => { try { await (window as any).__qaSyncA; } catch {} });
            await angleichen(A.page, B.page);
            const a = await lies(A.page, (d) => [d.schueler.find((s: any) => s.id === 'qa-a-2').vorname, d.schueler.find((s: any) => s.id === 'qa-a-3').vorname]);
            const b = await lies(B.page, (d) => [d.schueler.find((s: any) => s.id === 'qa-a-2').vorname, d.schueler.find((s: any) => s.id === 'qa-a-3').vorname]);
            const gleich = await fingerabdruck(A.page) === await fingerabdruck(B.page);
            // umgekehrte Reihenfolge: B zuerst, dann A (neue Personen)
            await bearbeite(B.page, (d) => { d.notizen.find((n: any) => n.id === 'qa-n-b1').text = 'B-ZUERST'; });
            await sync(B.page);
            await bearbeite(A.page, (d) => { d.notizen.find((n: any) => n.id === 'qa-n-a1').text = 'A-DANACH'; });
            await angleichen(A.page, B.page);
            const notizen = await lies(A.page, (d) => [d.notizen.find((n: any) => n.id === 'qa-n-a1')?.text, d.notizen.find((n: any) => n.id === 'qa-n-b1')?.text]);
            const fehler: string[] = [];
            if (a[0] !== 'A-P2' || a[1] !== 'B-P3') fehler.push('verzögerte Antwort hat Änderung überschrieben: ' + JSON.stringify(a));
            if (JSON.stringify(a) !== JSON.stringify(b) || !gleich) fehler.push('Geräte nicht konvergiert: ' + JSON.stringify({ a, b }));
            if (notizen[0] !== 'A-DANACH' || notizen[1] !== 'B-ZUERST') fehler.push('umgekehrte Reihenfolge verlor Änderung: ' + JSON.stringify(notizen));
            await A.context.close(); await B.context.close();
            return { soll: 'Verzögerte Antworten und beide Sendereihenfolgen enden in identischem Stand ohne Verlust', ist: JSON.stringify({ a, b, gleich, notizen }), status: fehler.length ? 'Fehler' : 'bestanden' };
          });
        } finally { app.close(); }
      } finally { dienst?.close(); }
    }
  });

  faelle.push({
    id: 'T2-B04', gruppe: 'T2', titel: 'Verbindungsabbruch nach Empfang: Wiederholung idempotent, keine Dublette',
    fn: async () => {
      let dienst: any;
      const steuerung: Steuerung = { dienstAus: false, dropNextPostResponse: false, delayNextGetMs: 0, postAenderungen: 0, getAenderungen: 0 };
      try {
        dienst = await starteAbgleich(`b04-${seed}`);
        const app = await starteApp('build-test', dienst.port, steuerung);
        try {
          return await mitBrowser(async (browser) => {
            const { A, B } = await starteZweiGeraete(browser, app.basis, seed, 'b04');
            await bearbeite(A.page, (d) => { d.notizen.find((n: any) => n.id === 'qa-n-a1').text = 'ABBRUCH-MARKE'; });
            await A.page.waitForTimeout(1500);
            await A.page.waitForFunction(() => !(window as any).__leo.abgleich.laeuft, null, { timeout: 5000 }).catch(() => {});
            steuerung.dropNextPostResponse = true;
            const vorPost = steuerung.postAenderungen;
            await A.page.evaluate(() => { (window as any).__leo.abgleichen(); });
            await A.page.waitForTimeout(1200);
            const nachAbbruch = await A.page.evaluate(() => ({ warten: (window as any).__leo.abgleich.warten, fehler: (window as any).__leo.abgleich.fehler, laeuft: (window as any).__leo.abgleich.laeuft }));
            const postNach = steuerung.postAenderungen - vorPost;
            // Server hat den Satz bekommen (trotz abgeschnittener Antwort); A wiederholt.
            await sync(A.page);
            await angleichen(A.page, B.page);
            const b = await lies(B.page, (d) => d.notizen.find((n: any) => n.id === 'qa-n-a1')?.text);
            const a = await lies(A.page, (d) => d.notizen.find((n: any) => n.id === 'qa-n-a1')?.text);
            const endstand = await A.page.evaluate(() => ({ warten: (window as any).__leo.abgleich.warten, fehler: (window as any).__leo.abgleich.fehler }));
            const serv = await serverDateien(dienst.ordner);
            const doppelt = serv.some((x) => (x.inhalt.match(/qa-n-a1/g) ?? []).length > 3); // grobe Dublettenprobe, Details über Client bestätigt
            await A.context.close(); await B.context.close();
            const fehler: string[] = [];
            if (postNach < 1) fehler.push('kein POST beim Abbruchversuch');
            if (nachAbbruch.warten === 0) fehler.push('ausstehende Änderung nach Abbruch schon 0 (fälschlich als gesendet markiert)');
            if (a !== 'ABBRUCH-MARKE' || b !== 'ABBRUCH-MARKE') fehler.push('Wiederholung ging verloren: ' + JSON.stringify({ a, b }));
            if (endstand.warten !== 0) fehler.push('ausstehende Änderung nach Wiederholung nicht abgebaut');
            if (doppelt) fehler.push('verdächtige Dublette auf dem Server');
            return {
              soll: 'Nach verloren gegangener Antwort bleibt die Änderung ausstehend, Wiederholung ist idempotent, beide Geräte haben genau den neuen Wert',
              ist: JSON.stringify({ nachAbbruch, postNach, a, b, endstand, seitenfehler: A.seitenfehler }), status: fehler.length ? 'Fehler' : 'bestanden',
              ...(fehler.length ? { auswirkung: fehler.join('; '), datei: 'app/src/lib/abgleich.ts:ausgangSenden' } : {})
            };
          });
        } finally { app.close(); }
      } finally { dienst?.close(); }
    }
  });

  faelle.push({
    id: 'T2-B05', gruppe: 'T2', titel: 'Kontowechsel mit ausstehender Änderung und verzögerter Antwort',
    fn: async () => {
      let dienstA: any, dienstB: any;
      const steuerung: Steuerung = { dienstAus: false, dropNextPostResponse: false, delayNextGetMs: 0, postAenderungen: 0, getAenderungen: 0 };
      try {
        dienstA = await starteAbgleich(`b05a-${seed}`);
        const app = await starteApp('build-test', dienstA.port, steuerung);
        try {
          return await mitBrowser(async (browser) => {
            const { A, B, benutzer } = await starteZweiGeraete(browser, app.basis, seed, 'b05');
            const benutzerB = `qa3-b05b-${seed}`;
            const C = await oeffneKontext(browser);
            await ladeFixture(C.page, app.basis, synthese(seed as any), true);
            await verbindeGerät(C.page, app.basis, { benutzer: benutzerB, neu: true });
            // A hat eine noch nicht gesendete Änderung
            steuerung.dienstAus = true;
            await bearbeite(A.page, (d) => { d.notizen.find((n: any) => n.id === 'qa-n-a1').text = 'A-AUSSTEHEND'; });
            const wartenA = await A.page.evaluate(() => (window as any).__leo.abgleich.warten);
            // A trennt und verbindet sich mit Konto B (während B noch auf demselben Server ist; B-Konto liegt auf demselben Konto-Server)
            steuerung.dienstAus = false;
            steuerung.delayNextGetMs = 900;
            await A.page.evaluate(() => { (window as any).__qaAltAntwort = (window as any).__leo.abgleichen(); });
            await A.page.waitForTimeout(120);
            const liefBeimTrennen = await A.page.evaluate(() => (window as any).__leo.abgleich.laeuft);
            await A.page.goto(app.basis + '/mehr#daten'); await A.page.waitForTimeout(300);
            await oeffneDatenKarte(A.page);
            await A.page.locator('#teil-daten').getByRole('button', { name: 'Trennen …' }).click();
            await A.page.locator('#teil-daten').getByRole('button', { name: 'Ja, trennen' }).click();
            await A.page.waitForTimeout(300);
            await A.page.locator('#teil-daten').getByRole('radio', { name: /Über meinen Server/ }).click();
            await A.page.getByRole('heading', { name: 'Abgleich zwischen Geräten' }).waitFor({ timeout: 6000 });
            await A.page.locator('#teil-daten').getByLabel(/Benutzername/).fill(benutzerB);
            await A.page.locator('#teil-daten').getByLabel(/Dein L\.E\.O\.-Passwort/).fill(PW);
            await A.page.locator('#teil-daten').getByRole('button', { name: 'Verbinden', exact: true }).click();
            await A.page.waitForTimeout(1800);
            await waitHook(A.page).catch(() => {});
            const alteAntwortFertig = await A.page.evaluate(async () => { try { await (window as any).__qaAltAntwort; return true; } catch { return false; } });
            const connected = await A.page.evaluate(() => ({ benutzer: (window as any).__leo?.abgleich?.benutzer, verbunden: (window as any).__leo?.abgleich?.verbunden, daten: (window as any).__leo?.app?.d ? { notizen: (window as any).__leo.app.d.notizen.map((n: any) => n.text), kurse: (window as any).__leo.app.d.kurse.length } : null }));
            const aHatPending = connected.daten?.notizen?.some((t: string) => t.includes('A-AUSSTEHEND'));
            const bStand = await lies(B.page, (d) => d.notizen.map((n: any) => n.text));
            await sync(B.page);
            const bNach = await lies(B.page, (d) => d.notizen.map((n: any) => n.text));
            const fehler: string[] = [];
            if (wartenA === 0) fehler.push('A hatte trotz Serverausfall keine ausstehende Änderung');
            if (!connected.verbunden || connected.benutzer !== benutzerB) fehler.push('Wechsel zu Konto B nicht abgeschlossen: ' + JSON.stringify(connected));
            if (aHatPending) fehler.push('alte Änderung A im Konto B sichtbar');
            if (bStand.some((t: string) => t.includes('A-AUSSTEHEND')) || bNach.some((t: string) => t.includes('A-AUSSTEHEND'))) fehler.push('ausstehende Änderung von A ist in Konto B gelangt');
            await A.context.close(); await B.context.close(); await C.context.close();
            return {
              soll: 'Kontowechsel mit ausstehender Änderung und verzögerter Antwort: keine Daten des alten Kontos im neuen Konto, alte Antwort wird ignoriert, keine hängende Antwort',
              ist: JSON.stringify({ wartenA, liefBeimTrennen, alteAntwortFertig, connected, aHatPending, bStand, bNach }),
              status: fehler.length ? 'Fehler' : 'bestanden',
              ...(fehler.length ? { auswirkung: fehler.join('; '), datei: 'app/src/lib/abgleich.ts:verbinden/trennen' } : {})
            };
          });
        } finally { app.close(); }
      } finally { dienstA?.close(); dienstB?.close(); }
    }
  });


  // ============================ T3 Browser (Produktionsbuild, keine Testhaken) ============================
  faelle.push({
    id: 'T3-B01', gruppe: 'T3', titel: 'Sichtschutz in Klassenleitung: Tabelle, Details, Geburtstag, NTA-Tooltip, Grund/Text',
    fn: async () => {
      const app = await starteApp('build');
      try {
        return await mitBrowser(async (browser) => {
          const s = await oeffneKontext(browser);
          await ladeFixture(s.page, app.basis, daten, false);
          await s.page.goto(app.basis + '/klassenleitung');
          await s.page.waitForSelector('tr.zeile-klick', { timeout: 8000 });
          await s.page.locator('button.nm', { hasText: 'Zelda' }).first().click();
          await s.page.waitForSelector('tr.unter', { timeout: 5000 });
          const vorText = await s.page.locator('tr.unter').innerText();
          const vorGeburt = vorText.includes('Geboren 04.03.2008');
          await sichtschutzAn(s.page);
          const datenAttr = await s.page.evaluate(() => ({ href: document.documentElement.dataset.sichtschutz, mehr: document.documentElement.dataset.sichtschutzMehr }));
          const an = await schutzInfo(s.page, 'Qwertz, Zelda');
          const grund = await schutzInfo(s.page, `GRUND-${S}`);
          const text = await schutzInfo(s.page, `TEXT-${S}`);
          const geburt = await schutzInfo(s.page, 'Geboren 04.03.2008');
          const extra = await s.page.evaluate(() => {
            const chain = (el: Element | null) => {
              if (!el) return null;
              let filter = 'none', visibility = 'visible', display = 'block', opacity = '1';
              let k: Element | null = el;
              while (k && k !== document.documentElement) {
                const cs = getComputedStyle(k);
                if (filter === 'none' && cs.filter !== 'none') filter = cs.filter;
                if (visibility === 'visible' && cs.visibility !== 'visible') visibility = cs.visibility;
                if (display === 'block' && cs.display === 'none') display = cs.display;
                if (opacity === '1' && cs.opacity !== '1') opacity = cs.opacity;
                k = k.parentElement;
              }
              return { text: (el.textContent ?? '').slice(0, 100), filter, visibility, display, opacity, cls: (el as HTMLElement).className ?? '' };
            };
            const row = [...document.querySelectorAll('tr.zeile-klick')].find((r) => r.textContent?.includes('Zelda'));
            const quote = row?.querySelector('td.quote');
            const nta = row?.querySelector('.nta');
            const unter = document.querySelector('tr.unter');
            const unterBox = unter ? chain(unter) : null;
            const quoteBox = chain(quote ?? null);
            const ntaTitel = nta?.getAttribute('title') ?? null;
            const ntaBox = chain(nta ?? null);
            const gebText = unter ? (unter.textContent ?? '').match(/Geboren\s+\d{2}\.\d{2}\.\d{4}/)?.[0] ?? null : null;
            const gebSpan = unter ? [...unter.querySelectorAll('span')].find((x) => /Geboren/.test(x.textContent ?? '')) ?? null : null;
            const gebBox = chain(gebSpan);
            return { quoteBox, ntaTitel, ntaBox, gebText, gebBox, unterBox, quoteText: quote?.textContent ?? null };
          });
          await s.page.screenshot({ path: path.join(ausgabe, 'T3-B01-sichtschutz-an.png') });
          await sichtschutzAus(s.page);
          const aus = await schutzInfo(s.page, `GRUND-${S}`);
          const ausQuote = await s.page.evaluate(() => {
            const row = [...document.querySelectorAll('tr.zeile-klick')].find((r) => r.textContent?.includes('Zelda'));
            return row?.querySelector('td.quote')?.textContent ?? null;
          });
          await s.page.screenshot({ path: path.join(ausgabe, 'T3-B01-ohne-sichtschutz.png') });
          const ungeschuetzt = (arr: any[], name: string) => arr.filter((x) => x.filter === 'none' && x.visibility === 'visible' && x.display !== 'none' && x.opacity === '1');
          const lecks: string[] = [];
          if (ungeschuetzt(an, 'Name').length) lecks.push('Name in Tabelle');
          if (extra.quoteBox && extra.quoteBox.filter === 'none' && extra.quoteBox.visibility === 'visible') lecks.push('Fehlzeitenquote in Tabellenzeile (' + extra.quoteText + ')');
          if (ungeschuetzt(grund, 'Grund').length) lecks.push('Fehlgrund im Detail');
          if (ungeschuetzt(text, 'Text').length) lecks.push('Klassenbucheintrag im Detail');
          if (extra.gebText && extra.gebBox && extra.gebBox.filter === 'none' && extra.gebBox.visibility === 'visible') lecks.push('Geburtsdatum (' + extra.gebText + ')');
          if (extra.ntaTitel && /NTA-EXTRA/.test(extra.ntaTitel)) lecks.push('NTA im title-Tooltip (' + extra.ntaTitel + ')');
          const titelLeck = /NTA-EXTRA/.test(extra.ntaTitel ?? '');
          await s.context.close();
          const fehler: string[] = [];
          if (!vorGeburt) fehler.push('Detail vor Sichtschutz nicht sichtbar (Selektor/Testdaten prüfen)');
          if (datenAttr.href !== '1' || datenAttr.mehr !== '1') fehler.push('Sichtschutz/Erweitert-Attribut nicht gesetzt: ' + JSON.stringify(datenAttr));
          fehler.push(...lecks);
          return {
            soll: 'Mit erweitertem Sichtschutz sind Name, Quote, Fehlgrund, Klassenbuchtext, Geburtsdatum und NTA-Tooltip bildlich verdeckt',
            ist: JSON.stringify({ datenAttr, lecks, ntaTitel: extra.ntaTitel, quote: extra.quoteText, geburt: extra.gebText, an, ausFilter: aus[0]?.filter, gegenprobeQuote: ausQuote }),
            status: fehler.length ? 'Fehler' : 'bestanden',
            gegenprobe: `Ohne Sichtschutz: Grund-Filter ${aus[0]?.filter ?? 'nicht gefunden'}, Quote ${ausQuote ?? 'nicht gefunden'}; An/Aus-Bilder T3-B01-*.png`,
            ...(fehler.length ? {
              auswirkung: 'Die Klassenleitung ist der vertraulichste Bildschirm der App: Mit eingeschaltetem Sichtschutz bleiben Name, Fehlzeitenquote, Fehlgrund, Klassenbuchtext, Geburtsdatum und der Nachteilsausgleich im Tooltip ungefiltert lesbar; zusätzlich sind sie im DOM und für Screenreader unverändert zugänglich.',
              minimal: { ansicht: '/klassenleitung, Zeile Zelda Qwertz aufgeklappt', sichtLeck: lecks, tooltip: extra.ntaTitel, screenshot: path.join(ausgabe, 'T3-B01-sichtschutz-an.png') },
              datei: 'app/src/routes/klassenleitung/+page.svelte:419-476', abhilfe: 'Names-/Quotenzellen und Detailbereiche mit sensibel-mehr auszeichnen; title außerhalb der Schutzklasse entfernen oder Sichtschutz-Check.'
            } : { checks: { datenAttr, lecks, ntaTitel: extra.ntaTitel } })
          };
        });
      } finally { app.close(); }
    }
  });

  faelle.push({
    id: 'T3-B02', gruppe: 'T3', titel: 'Sichtschutz in der Suche: Namens- und Notiztreffer samt Nebentext',
    fn: async () => {
      const app = await starteApp('build');
      try {
        return await mitBrowser(async (browser) => {
          const s = await oeffneKontext(browser);
          await ladeFixture(s.page, app.basis, daten, false);
          await s.page.goto(app.basis + '/klassen');
          await s.page.waitForTimeout(400);
          await sichtschutzAn(s.page);
          await s.page.keyboard.press('Control+k');
          const dlg = s.page.getByRole('dialog', { name: 'Suche' });
          await dlg.waitFor({ timeout: 4000 });
          const input = dlg.locator('input.eingabe').first();
          await input.fill('Zelda');
          await s.page.waitForTimeout(300);
          const trefferName = await dlg.locator('li button').allTextContents();
          const nameInfo = await s.page.evaluate(() => {
            const dl = document.querySelector('[role="dialog"]');
            const btn = dl ? [...dl.querySelectorAll('li button')].find((b) => /Zelda/.test(b.textContent ?? '')) : null;
            if (!btn) return null;
            const b = btn.querySelector('b'); const neben = btn.querySelector('span');
            const chain = (el: Element | null) => {
              if (!el) return null;
              let filter = 'none', visibility = 'visible';
              let k: Element | null = el;
              while (k && k !== document.documentElement) { const cs = getComputedStyle(k); if (filter === 'none' && cs.filter !== 'none') filter = cs.filter; if (visibility === 'visible' && cs.visibility !== 'visible') visibility = cs.visibility; k = k.parentElement; }
              return { text: (el.textContent ?? '').slice(0, 120), filter, visibility, cls: (el as HTMLElement).className ?? '', title: el.getAttribute('title') };
            };
            return { b: chain(b), neben: chain(neben), gesamt: chain(btn), html: btn.outerHTML.slice(0, 500) };
          });
          await input.fill(`GEHEIMNOTIZ-A-${S}`);
          await s.page.waitForTimeout(300);
          const trefferNotiz = await dlg.locator('li button').allTextContents();
          const notizInfo = await s.page.evaluate((marker: string) => {
            const dl = document.querySelector('[role="dialog"]');
            const btn = dl ? [...dl.querySelectorAll('li button')].find((b) => (b.textContent ?? '').includes(marker)) : null;
            if (!btn) return null;
            const b = btn.querySelector('b'); const neben = btn.querySelector('span');
            const chain = (el: Element | null) => {
              if (!el) return null;
              let filter = 'none', visibility = 'visible';
              let k: Element | null = el;
              while (k && k !== document.documentElement) { const cs = getComputedStyle(k); if (filter === 'none' && cs.filter !== 'none') filter = cs.filter; if (visibility === 'visible' && cs.visibility !== 'visible') visibility = cs.visibility; k = k.parentElement; }
              return { text: (el.textContent ?? '').slice(0, 160), filter, visibility, cls: (el as HTMLElement).className ?? '', title: el.getAttribute('title') };
            };
            return { b: chain(b), neben: chain(neben), gesamt: chain(btn) };
          }, `GEHEIMNOTIZ-A-${S}`);
          await s.page.screenshot({ path: path.join(ausgabe, 'T3-B02-suche-sichtschutz-an.png') });
          await s.page.keyboard.press('Escape');
          await sichtschutzAus(s.page);
          await s.page.keyboard.press('Control+k');
          await dlg.waitFor({ timeout: 4000 });
          await dlg.locator('input.eingabe').first().fill('Zelda');
          await s.page.waitForTimeout(300);
          const ausInfo = await s.page.evaluate(() => {
            const dl = document.querySelector('[role="dialog"]');
            const btn = dl ? [...dl.querySelectorAll('li button')].find((b) => /Zelda/.test(b.textContent ?? '')) : null;
            const b = btn?.querySelector('b');
            return b ? { filter: getComputedStyle(b).filter, cls: (b as HTMLElement).className } : null;
          });
          await s.page.screenshot({ path: path.join(ausgabe, 'T3-B02-suche-ohne-sichtschutz.png') });
          await s.page.keyboard.press('Escape');
          await s.context.close();
          const fehler: string[] = [];
          const isProtected = (x: any) => !!x && (x.filter !== 'none' || x.visibility !== 'visible');
          if (!nameInfo?.b) fehler.push('Namenssuche liefert keinen Treffer (Testdaten/Selektor)');
          if (nameInfo?.b && !isProtected(nameInfo.b)) fehler.push('Name im Suchtreffer ungefiltert');
          if (nameInfo?.neben && !isProtected(nameInfo.neben) && /QA-A 26-1|geb\./.test(nameInfo.neben.text)) fehler.push('Nebentext mit Klasse/Geburtsjahr sichtbar');
          if (nameInfo?.gesamt && !isProtected(nameInfo.gesamt)) fehler.push('gesamter Namensbutton ungefiltert');
          if (!notizInfo?.b) fehler.push('Notizsuche liefert keinen Treffer');
          if (notizInfo?.b && !isProtected(notizInfo.b)) fehler.push('Notiztext im Suchtreffer ungefiltert');
          if (notizInfo?.neben && !isProtected(notizInfo.neben) && /Zelda|Qwertz/.test(notizInfo.neben.text)) fehler.push('Name im Nebentext der Notizsuche sichtbar');
          return {
            soll: 'Im erweiterten Sichtschutz sind Namens- und Notiztreffer samt Nebentext bildlich verdeckt',
            ist: JSON.stringify({ trefferName, nameInfo, trefferNotiz, notizInfo, gegenprobe: ausInfo }),
            status: fehler.length ? 'Fehler' : 'bestanden',
            gegenprobe: `Ohne Sichtschutz: Namensfilter ${ausInfo?.filter ?? 'nicht gefunden'}, Klasse ${ausInfo?.cls ?? ''}`,
            ...(fehler.length ? {
              auswirkung: 'Die Suche zeigt Namen, Klasse/Geburtsjahr und bei Notiztreffern den Namen der Person ungeblurrt im Nebentext, während nur der Haupttext (b) geblurrt ist. Mit Sichtschutz bleibt die Person also sichtbar.',
              minimal: { suchbegriff: 'Zelda / GEHEIMNOTIZ', nameInfo, notizInfo },
              datei: 'app/src/lib/ui/Suche.svelte:111', abhilfe: 'Auch den Nebentext (span.leise) bei sensibel/sensibelMehr verbergen oder die ganze Trefferzeile mit sensibel-mehr versehen.'
            } : { checks: { nameInfo, notizInfo, ausInfo } })
          };
        });
      } finally { app.close(); }
    }
  });

  faelle.push({
    id: 'T3-B03', gruppe: 'T3', titel: 'Sichtschutz auf Kursseite: title-Tooltips, zugängliche Beschriftung, offener Dialog',
    fn: async () => {
      const app = await starteApp('build');
      try {
        return await mitBrowser(async (browser) => {
          const s = await oeffneKontext(browser);
          await ladeFixture(s.page, app.basis, daten, false);
          await s.page.goto(app.basis + '/kurs/qa-fos-a');
          await s.page.waitForSelector('button.gesb', { timeout: 8000 });
          await sichtschutzAn(s.page);
          const meta = await s.page.evaluate(() => {
            const chain = (el: Element | null) => {
              if (!el) return null;
              let filter = 'none', visibility = 'visible';
              let k: Element | null = el;
              while (k && k !== document.documentElement) { const cs = getComputedStyle(k); if (filter === 'none' && cs.filter !== 'none') filter = cs.filter; if (visibility === 'visible' && cs.visibility !== 'visible') visibility = cs.visibility; k = k.parentElement; }
              return { filter, visibility, cls: (el as HTMLElement).className ?? '', text: (el.textContent ?? '').slice(0, 80) };
            };
            const stern = document.querySelector('.stern');
            const sammel = [...document.querySelectorAll('.sammelz')].find((b) => b.getAttribute('title')?.includes('Einzelleistungen'));
            const input = document.querySelector('input.sensibel');
            return {
              sternTitel: stern?.getAttribute('title') ?? null,
              sternBox: chain(stern),
              sammelTitel: sammel?.getAttribute('title') ?? null,
              sammelBox: chain(sammel),
              inputAria: input?.getAttribute('aria-label') ?? null,
              inputBox: chain(input),
              gesbText: document.querySelector('button.gesb')?.textContent?.trim() ?? null
            };
          });
          await s.page.locator('button.gesb').first().click();
          const dialog = s.page.locator('[role="dialog"]').first();
          await dialog.waitFor({ timeout: 4000 });
          const dialogInfo = await s.page.evaluate(() => {
            const d = document.querySelector('[role="dialog"]');
            if (!d) return null;
            let filter = 'none', visibility = 'visible';
            let k: Element | null = d;
            while (k && k !== document.documentElement) { const cs = getComputedStyle(k); if (filter === 'none' && cs.filter !== 'none') filter = cs.filter; if (visibility === 'visible' && cs.visibility !== 'visible') visibility = cs.visibility; k = k.parentElement; }
            return { text: (d.textContent ?? '').slice(0, 600), filter, visibility, hasName: /Zelda|Qwertz/.test(d.textContent ?? ''), hasNote: /STERN-|NTA-/.test(d.textContent ?? '') };
          });
          await s.page.screenshot({ path: path.join(ausgabe, 'T3-B03-kurs-dialog-sichtschutz-an.png') });
          await s.page.keyboard.press('Escape');
          await s.page.waitForTimeout(250);
          await s.page.keyboard.press('Alt+s');
          await s.page.waitForFunction(() => !document.documentElement.dataset.sichtschutz, null, { timeout: 4000 });
          await s.page.waitForTimeout(260);
          if (!(await s.page.locator('[role="dialog"]').first().isVisible().catch(() => false))) {
            await s.page.locator('button.gesb').first().click();
            await s.page.locator('[role="dialog"]').first().waitFor({ timeout: 4000 });
          }
          await s.page.screenshot({ path: path.join(ausgabe, 'T3-B03-kurs-dialog-ohne-sichtschutz.png') });
          await s.page.keyboard.press('Escape');
          await s.context.close();
          const lecks: string[] = [];
          if (meta.sternTitel && /STERN-/.test(meta.sternTitel)) lecks.push('Stern-Vorbehalt im title-Tooltip: ' + meta.sternTitel);
          if (meta.sammelTitel && /Einzelleistungen/.test(meta.sammelTitel) && /STERN-|NTA-|Test|Klausur/.test(meta.sammelTitel)) lecks.push('Einzelleistungen im title-Tooltip');
          if (meta.inputAria && /Zelda|Qwertz/.test(meta.inputAria)) lecks.push('Schülername in aria-label: ' + meta.inputAria);
          if (dialogInfo && dialogInfo.visibility === 'visible' && dialogInfo.filter === 'none' && dialogInfo.hasName) lecks.push('offener Schülerdialog ohne Schutz (Name sichtbar)');
          return {
            soll: 'Bei aktivem Sichtschutz sind auch title-Tooltips, aria-label und ein aus dem Sichtschutz heraus geöffneter Dialog verdeckt',
            ist: JSON.stringify({ meta, dialogInfo, lecks }), status: lecks.length ? 'Fehler' : 'bestanden',
            gegenprobe: 'Ohne Sichtschutz sind dieselben Elemente ungefiltert sichtbar (Standardansicht der Kursseite).',
            ...(lecks.length ? {
              auswirkung: 'Ein Klick auf eine verdeckte Gesamtnote öffnet einen ungeschützten Dialog mit Name und Noten; zusätzlich nennen title-Tooltips den Vorbehalt und die Einzelleistungen, aria-label den Schülernamen. Der Sichtschutz schützt nur die Tabellenzellen, nicht Tooltip/Dialog/Barrierefreiheit.',
              minimal: { sternTitel: meta.sternTitel, sammelTitel: meta.sammelTitel, inputAria: meta.inputAria, dialog: dialogInfo },
              datei: 'app/src/routes/kurs/[id]/+page.svelte:521-538, 728-770', abhilfe: 'Dialoge und Tooltip-Inhalte bei Sichtschutz sperren oder sensibel auszeichnen; aria-label personenunabhängig formulieren.'
            } : { checks: { meta, dialogInfo } })
          };
        });
      } finally { app.close(); }
    }
  });

  faelle.push({
    id: 'T3-B04', gruppe: 'T3', titel: 'Sichtschutz und Gesprächsbericht: Öffnen gesperrt, offener Dialog verdeckt, Gegenprobe',
    fn: async () => {
      const app = await starteApp('build');
      try {
        return await mitBrowser(async (browser) => {
          const s = await oeffneKontext(browser);
          await ladeFixture(s.page, app.basis, daten, false);
          await s.page.goto(app.basis + '/klassenleitung');
          await s.page.waitForSelector('tr.zeile-klick');
          await s.page.locator('button.nm', { hasText: 'Zelda' }).first().click();
          await s.page.waitForSelector('tr.unter');
          await sichtschutzAn(s.page);
          const berichtKnopf = s.page.getByRole('button', { name: 'Gesprächsbericht' }).first();
          await berichtKnopf.click();
          await s.page.waitForTimeout(150);
          const geschuetzt = await s.page.locator('tr.unter').innerText();
          const dialogOffenBeiAn = await s.page.locator('dialog[open]').count();
          await sichtschutzAus(s.page);
          await berichtKnopf.click();
          await s.page.locator('dialog[open]').waitFor({ timeout: 4000 });
          const offenText = await s.page.locator('dialog[open] textarea').first().inputValue().catch(() => '');
          await s.page.keyboard.press('Alt+s');
          await s.page.waitForTimeout(200);
          const verdeckt = await s.page.evaluate(() => {
            const d = document.querySelector('dialog[open]'); const inhalt = d?.querySelector('.inhalt');
            if (!inhalt) return null;
            const cs = getComputedStyle(inhalt);
            return { attr: document.documentElement.dataset.sichtschutz, visibility: cs.visibility, filter: cs.filter, inhaltText: (inhalt.textContent ?? '').slice(0, 120) };
          });
          await s.page.keyboard.press('Alt+s');
          await s.page.waitForTimeout(200);
          const wieder = await s.page.evaluate(() => { const d = document.querySelector('dialog[open]'); const i = d?.querySelector('.inhalt'); return i ? { attr: document.documentElement.dataset.sichtschutz, visibility: getComputedStyle(i).visibility } : null; });
          await s.page.screenshot({ path: path.join(ausgabe, 'T3-B04-gespraechsbericht.png') });
          await s.page.getByRole('button', { name: 'Schließen' }).click().catch(() => {});
          await s.context.close();
          const fehler: string[] = [];
          if (!/Bitte zuerst den Sichtschutz ausschalten/.test(geschuetzt)) fehler.push('Hinweis beim gesperrten Öffnen fehlt: ' + geschuetzt.slice(-160));
          if (dialogOffenBeiAn !== 0) fehler.push('Gesprächsbericht öffnet trotz Sichtschutz');
          if (!offenText.includes(`GESPRAECH-${S}`)) fehler.push('Gesprächsnotiz wurde im offenen Bericht nicht geladen: ' + offenText);
          if (!verdeckt || verdeckt.attr !== '1' || verdeckt.visibility !== 'hidden') fehler.push('offener Bericht wird bei Sichtschutz nicht verdeckt: ' + JSON.stringify(verdeckt));
          if (!wieder || wieder.visibility !== 'visible') fehler.push('Bericht bleibt nach Ausschalten verdeckt: ' + JSON.stringify(wieder));
          return { soll: 'Gesprächsbericht öffnet nicht bei Sichtschutz, bleibt aber offen verdeckt und wird nach Ausschalten wieder sichtbar', ist: JSON.stringify({ geschuetzt: geschuetzt.match(/Bitte zuerst[^\n]*/)?.[0] ?? geschuetzt.slice(-80), dialogOffenBeiAn, offenText: offenText.slice(0, 80), verdeckt, wieder }), status: fehler.length ? 'Fehler' : 'bestanden' };
        });
      } finally { app.close(); }
    }
  });

  faelle.push({
    id: 'T3-B05', gruppe: 'T3', titel: 'Sichtschutz in Hinweisleiste (Toast) bei ausgeblendeter Person',
    fn: async () => {
      const app = await starteApp('build');
      try {
        return await mitBrowser(async (browser) => {
          const s = await oeffneKontext(browser);
          await ladeFixture(s.page, app.basis, daten, false);
          await s.page.goto(app.basis + '/klassenleitung');
          await s.page.waitForSelector('tr.zeile-klick');
          await s.page.locator('button.nm', { hasText: 'Zelda' }).first().click();
          await s.page.waitForSelector('tr.unter');
          await sichtschutzAn(s.page);
          await s.page.getByRole('button', { name: /Gehört nicht zu QA-A 26-1/ }).click();
          await s.page.waitForTimeout(200);
          const info = await s.page.evaluate(() => {
            const l = document.querySelector('.leiste');
            if (!l) return null;
            let filter = 'none', visibility = 'visible';
            let k: Element | null = l;
            while (k && k !== document.documentElement) { const cs = getComputedStyle(k); if (filter === 'none' && cs.filter !== 'none') filter = cs.filter; if (visibility === 'visible' && cs.visibility !== 'visible') visibility = cs.visibility; k = k.parentElement; }
            return { text: l.textContent, filter, visibility, cls: (l as HTMLElement).className, html: l.outerHTML.slice(0, 300) };
          });
          await s.page.screenshot({ path: path.join(ausgabe, 'T3-B05-toast-sichtschutz-an.png') });
          await s.page.reload();
          await warteApp(s.page, false);
          await s.page.goto(app.basis + '/klassenleitung');
          await s.page.waitForSelector('tr.zeile-klick');
          await s.page.locator('button.nm', { hasText: 'Berta' }).first().click();
          await s.page.waitForSelector('tr.unter');
          await s.page.getByRole('button', { name: /Gehört nicht zu QA-A 26-1/ }).click();
          await s.page.waitForTimeout(200);
          await s.page.screenshot({ path: path.join(ausgabe, 'T3-B05-toast-ohne-sichtschutz.png') });
          await s.context.close();
          const leck = !!info && /Zelda|Qwertz/.test(info.text ?? '') && info.filter === 'none' && info.visibility === 'visible';
          return {
            soll: 'Eine Hinweismeldung auf dem Bildschirm nennt bei aktivem Sichtschutz keinen Personennamen unverdeckt',
            ist: JSON.stringify(info), status: leck ? 'Fehler' : 'bestanden',
            gegenprobe: 'Ohne Sichtschutz erscheint derselbe Hinweis „Berta Beispiel ausgeblendet“ unverdeckt (Bild T3-B05-toast-ohne-sichtschutz.png).',
            ...(leck ? {
              auswirkung: 'Der Toast „Zelda Qwertz ausgeblendet“ erscheint bei eingeschaltetem Sichtschutz ungefiltert unten mittig und bleibt einige Sekunden stehen; der Personenname ist lesbar.',
              minimal: { ansicht: '/klassenleitung, Zeile Zelda Qwertz, Aktion „Gehört nicht zu QA-A 26-1“', toast: info.text },
              datei: 'app/src/lib/ui/Hinweisleiste.svelte:1-20, klassenleitung/+page.svelte:54-59', abhilfe: 'Hinweisleiste bei Sichtschutz mit sensibel-mehr auszeichnen oder personenbezogene Toasts unterdrücken/neutral formulieren.'
            } : {})
          };
        });
      } finally { app.close(); }
    }
  });

  faelle.push({
    id: 'T3-B06', gruppe: 'T3', titel: 'Sichtschutz bleibt bei Navigation innerhalb der App aktiv',
    fn: async () => {
      const app = await starteApp('build');
      try {
        return await mitBrowser(async (browser) => {
          const s = await oeffneKontext(browser);
          await ladeFixture(s.page, app.basis, daten, false);
          await sichtschutzAn(s.page);
          await s.page.getByRole('link', { name: 'Klassen', exact: true }).first().click();
          await s.page.waitForTimeout(400);
          const kursLink = s.page.locator('a[href^="/kurs/"]').first();
          if (await kursLink.count()) { await kursLink.click(); await s.page.waitForTimeout(500); }
          else { await s.page.locator('a[href="/klassenleitung"]').first().click(); await s.page.waitForTimeout(500); }
          const zustand = await s.page.evaluate(() => {
            const attr = document.documentElement.dataset.sichtschutz;
            const inp = document.querySelector('input.sensibel, .unter h3.sensibel');
            let filter = 'none'; let k: Element | null = inp;
            while (k && k !== document.documentElement) { const c = getComputedStyle(k); if (filter === 'none' && c.filter !== 'none') filter = c.filter; k = k.parentElement; }
            return { attr, filter, url: location.pathname };
          });
          if (await s.page.locator('tr.zeile-klick').count()) {
            await s.page.locator('button.nm', { hasText: 'Zelda' }).first().click().catch(() => {});
            await s.page.waitForTimeout(250);
          }
          const nachDetail = await s.page.evaluate(() => { const h = document.querySelector('.unter h3.sensibel'); let filter='none'; let k:Element|null=h; while (k && k!==document.documentElement){const c=getComputedStyle(k); if(filter==='none'&&c.filter!=='none')filter=c.filter; k=k.parentElement;} return { filter, text:(h?.textContent??'').slice(0,60) }; });
          zustand.filter = zustand.filter !== 'none' ? zustand.filter : nachDetail.filter;
          await s.context.close();
          const ok = zustand.attr === '1' && zustand.filter !== 'none';
          return { soll: 'Sichtschutz bleibt bei Navigation (Klassen → Kurs) aktiv', ist: JSON.stringify(zustand), status: ok ? 'bestanden' : 'Fehler', ...(ok ? {} : { auswirkung: 'Nach dem Wechsel auf die Kursseite ist der Sichtschutz nicht mehr aktiv.', datei: 'app/src/routes/+layout.svelte' }) };
        });
      } finally { app.close(); }
    }
  });

  faelle.push({
    id: 'T3-B07', gruppe: 'T3', titel: 'Sichtschutz nach Neuladen der Seite',
    fn: async () => {
      const app = await starteApp('build');
      try {
        return await mitBrowser(async (browser) => {
          const s = await oeffneKontext(browser);
          await ladeFixture(s.page, app.basis, daten, false);
          await s.page.goto(app.basis + '/kurs/qa-fos-a');
          await s.page.waitForSelector('input.sensibel', { timeout: 8000 });
          await sichtschutzAn(s.page);
          const vorher = await s.page.evaluate(() => ({ attr: document.documentElement.dataset.sichtschutz }));
          await s.page.reload();
          await warteApp(s.page, false);
          await s.page.waitForTimeout(400);
          const nachher = await s.page.evaluate(() => {
            const attr = document.documentElement.dataset.sichtschutz;
            const inp = document.querySelector('input.sensibel');
            let filter = 'none'; let k: Element | null = inp;
            while (k && k !== document.documentElement) { const c = getComputedStyle(k); if (filter === 'none' && c.filter !== 'none') filter = c.filter; k = k.parentElement; }
            return { attr: attr ?? null, filter, anmeldung: /Anmelden/.test(document.body.innerText), url: location.pathname, inputValue: (document.querySelector('input.sensibel') as HTMLInputElement | null)?.value ?? null };
          });
          await s.page.screenshot({ path: path.join(ausgabe, 'T3-B07-nach-reload.png') });
          await s.context.close();
          const schutzWeg = nachher.attr !== '1' && nachher.filter === 'none' && !nachher.anmeldung;
          return {
            soll: 'Nach Neuladen ist der Sichtschutz weiter aktiv oder die App wieder gesperrt; keine stille Rückkehr zu sichtbaren Daten',
            ist: JSON.stringify({ vorher, nachher }), status: schutzWeg ? 'Fehler' : 'bestanden',
            ...(schutzWeg ? {
              auswirkung: 'Nach F5/Neuladen ist der Sichtschutz aus und die App zeigt die Kursseite mit Noten und Schülernamen ungefiltert; der Sichtschutz-Zustand wird nicht gemerkt und die App wird nicht gesperrt.',
              minimal: { vorher: 'sichtschutz aktiv', aktion: 'reload', nachher }, datei: 'app/src/lib/sichtschutz.svelte.ts / +layout.svelte',
              abhilfe: 'Sichtschutz-Zustand in sessionStorage merken oder beim Neuladen standardmäßig sperren/verdeckt starten.'
            } : {})
          };
        });
      } finally { app.close(); }
    }
  });

  faelle.push({
    id: 'T3-B08', gruppe: 'T3', titel: 'Sichtschutz und Sperre: Sperrbild ohne Daten, Schutz nach Entsperren',
    fn: async () => {
      const app = await starteApp('build');
      try {
        return await mitBrowser(async (browser) => {
          const s = await oeffneKontext(browser);
          await ladeFixture(s.page, app.basis, daten, false);
          await s.page.goto(app.basis + '/mehr#schutz'); await s.page.waitForTimeout(300);
          await sichtschutzAn(s.page);
          await s.page.getByRole('button', { name: 'Jetzt sperren' }).click();
          await s.page.getByRole('heading', { name: 'Anmelden' }).waitFor({ timeout: 5000 });
          const gesperrt = await s.page.locator('body').innerText();
          const leck = ['Zelda', 'Qwertz', `GEHEIMNOTIZ-A-${S}`, 'NTA-A', '04.03.2008'].filter((m) => gesperrt.includes(m));
          await s.page.locator('input[type=password]').fill(PW);
          await s.page.getByRole('button', { name: 'Entsperren' }).click();
          await warteApp(s.page, false);
          await s.page.waitForTimeout(500);
          const nach = await s.page.evaluate(() => ({ attr: document.documentElement.dataset.sichtschutz ?? null, anmeldung: /Anmelden/.test(document.body.innerText) }));
          await s.context.close();
          const fehler: string[] = [];
          if (leck.length) fehler.push('Sperrbild zeigt Daten: ' + leck.join(', '));
          if (nach.attr !== '1') fehler.push('Sichtschutz nach Entsperren aus');
          if (nach.anmeldung) fehler.push('nach Entsperren noch Anmeldung');
          return { soll: 'Sperre zeigt nichts; nach Entsperren bleibt Sichtschutz aktiv', ist: JSON.stringify({ leck, nach }), status: fehler.length ? 'Fehler' : 'bestanden', ...(fehler.length ? { auswirkung: fehler.join('; ') } : {}) };
        });
      } finally { app.close(); }
    }
  });

  faelle.push({
    id: 'T3-B09', gruppe: 'T3', titel: 'Sichtschutz auf der Tafel: keine Noten, Notizen oder Fehlzeiten',
    fn: async () => {
      const app = await starteApp('build');
      try {
        return await mitBrowser(async (browser) => {
          const s = await oeffneKontext(browser);
          await ladeFixture(s.page, app.basis, daten, false);
          await sichtschutzAn(s.page);
          await s.page.locator('a[href="/tafel"]').first().click();
          await s.page.waitForTimeout(600);
          const text = await s.page.locator('body').innerText();
          const attr = await s.page.evaluate(() => document.documentElement.dataset.sichtschutz ?? null);
          const leck = ['Zelda', 'Qwertz', `GEHEIMNOTIZ-A-${S}`, `GRUND-${S}`, '20 %', '04.03.2008'].filter((m) => text.includes(m));
          await s.page.screenshot({ path: path.join(ausgabe, 'T3-B09-tafel.png') });
          await s.context.close();
          const fehler = leck.length ? ['Tafel zeigt sensible Daten: ' + leck.join(', ')] : [];
          return { soll: 'Tafel zeigt bei Sichtschutz keine Noten/Notizen/Fehlzeiten und behält den Schutzstatus', ist: JSON.stringify({ attr, leck }), status: fehler.length ? 'Fehler' : 'bestanden', ...(fehler.length ? { auswirkung: fehler.join('; ') } : {}) };
        });
      } finally { app.close(); }
    }
  });

  faelle.push({
    id: 'T3-B10', gruppe: 'T3', titel: 'Sichtschutz-Einstellung „Nur Noten“ gegen „Auch Fehlzeiten und Notizen“ (Gegenprobe)',
    fn: async () => {
      const app = await starteApp('build');
      try {
        return await mitBrowser(async (browser) => {
          const ohneMehr = JSON.parse(JSON.stringify(daten));
          ohneMehr.einstellungen.sichtschutzMehr = false;
          const s = await oeffneKontext(browser);
          await ladeFixture(s.page, app.basis, ohneMehr, false);
          await s.page.goto(app.basis + '/kurs/qa-fos-a');
          await s.page.waitForSelector('input.sensibel');
          await sichtschutzAn(s.page);
          const noten = await s.page.evaluate(() => { const i = document.querySelector('input.sensibel'); let filter = 'none'; let k: Element | null = i; while (k && k !== document.documentElement) { const c = getComputedStyle(k); if (filter === 'none' && c.filter !== 'none') filter = c.filter; k = k.parentElement; } return { filter, mehr: document.documentElement.dataset.sichtschutzMehr ?? null }; });
          await s.page.goto(app.basis + '/klassenleitung'); await s.page.waitForSelector('tr.zeile-klick');
          const quote = await s.page.evaluate(() => { const row = [...document.querySelectorAll('tr.zeile-klick')].find((r) => r.textContent?.includes('Zelda')); const el = row?.querySelector('td.quote'); let filter = 'none'; let k: Element | null = el; while (k && k !== document.documentElement) { const c = getComputedStyle(k); if (filter === 'none' && c.filter !== 'none') filter = c.filter; k = k.parentElement; } return { text: el?.textContent ?? null, filter }; });
          await s.context.close();
          const ok = noten.filter !== 'none' && noten.mehr === null && quote.filter === 'none';
          return { soll: 'Bei „Nur Noten“ (Standard) sind Noten verdeckt, Fehlzeiten/Quote aber wie dokumentiert sichtbar', ist: JSON.stringify({ noten, quote }), status: ok ? 'bestanden' : 'Fehler', ...(ok ? {} : { auswirkung: 'Standardmodus „Nur Noten“ weicht von der dokumentierten Einstellung ab.', datei: 'app/src/lib/sichtschutz.svelte.ts' }) };
        });
      } finally { app.close(); }
    }
  });

  // ============================ T4 Browser ============================
  faelle.push({
    id: 'T4-B01', gruppe: 'T4', titel: 'Klassenleitung in Chromium: Tabellenzeile, Detailprofil und Gesprächsbericht stimmen überein',
    fn: async () => {
      const app = await starteApp('build');
      try {
        return await mitBrowser(async (browser) => {
          const s = await oeffneKontext(browser);
          await ladeFixture(s.page, app.basis, daten, false);
          await s.page.goto(app.basis + '/klassenleitung');
          await s.page.waitForSelector('tr.zeile-klick', { timeout: 8000 });
          const row = await s.page.locator('tr.zeile-klick', { hasText: 'Zelda' }).innerText();
          await s.page.locator('button.nm', { hasText: 'Zelda' }).first().click();
          await s.page.waitForSelector('tr.unter');
          const detail = await s.page.locator('tr.unter').innerText();
          const fehler: string[] = [];
          if (!/20\s*%/.test(row)) fehler.push('Tabellenquote für Zelda nicht 20 %: ' + row.slice(0, 160));
          if (!/20\s*%/.test(detail)) fehler.push('Detailprofil ohne 20 %-Quote');
          if (s.seitenfehler.length) fehler.push('Seitenfehler: ' + s.seitenfehler.join('; '));
          await s.context.close();
          return { soll: 'Klassenleitung zeigt für 2 von 10 Fehlstunden in Tabelle und Detailprofil 20 % ohne Seitenfehler', ist: JSON.stringify({ row: row.slice(0, 180), detail: detail.slice(0, 220), seitenfehler: s.seitenfehler }), status: fehler.length ? 'Fehler' : 'bestanden', ...(fehler.length ? { auswirkung: fehler.join('; ') } : {}) };
        });
      } finally { app.close(); }
    }
  });

  faelle.push({
    id: 'T4-B02', gruppe: 'T4', titel: 'Zeugnisliste/Export zeigt bei fehlendem Nenner 0 % statt unbekannt',
    fn: async () => {
      const app = await starteApp('build');
      try {
        return await mitBrowser(async (browser) => {
          const ohneBasis = JSON.parse(JSON.stringify(daten));
          for (const k of ohneBasis.kurse) if (k.id === 'qa-fos-a' || k.id === 'qa-osz-b') k.stundenGehalten = 0;
          const s = await oeffneKontext(browser);
          await ladeFixture(s.page, app.basis, ohneBasis, false);
          await s.page.goto(app.basis + '/halbjahr/qa-fos-a?ansicht=liste');
          await s.page.waitForTimeout(600);
          const text = await s.page.locator('body').innerText();
          const zeile = text.split('\n').filter((l) => /Zelda|Qwertz|0\s*%/.test(l)).slice(0, 12);
          const tabelle = s.page.locator('table');
          const tabText = await tabelle.first().innerText().catch(() => '');
          const nullProzent = /0\s*%/.test(tabText);
          await s.page.screenshot({ path: path.join(ausgabe, 'T4-B02-zeugnis-0-prozent.png') });
          await s.context.close();
          return {
            soll: 'Ohne gehaltene Stunden (Nenner 0) zeigt die Zeugnisliste/Export eine leere oder unbekannte Quote, nicht 0 %',
            ist: JSON.stringify({ nullProzent, tabText: tabText.slice(0, 400), auszug: zeile }),
            status: nullProzent ? 'Fehler' : 'bestanden',
            ...(nullProzent ? {
              auswirkung: 'Die Zeugnisliste druckt für Personen ohne erfasste Unterrichtsstunden „0 %“ Fehlzeiten, obwohl die Quote unbekannt ist. Das liest sich als bestätigte Nullquote.',
              minimal: { kurs: 'qa-fos-a', stundenGehalten: 0, ansicht: '/halbjahr/qa-fos-a?ansicht=liste' },
              datei: 'app/src/lib/hilfen.ts:251, app/src/lib/ui/ZeugnisListe.svelte:211,230', abhilfe: 'quote null/undefined lassen und in der Anzeige „–“ drucken.'
            } : {})
          };
        });
      } finally { app.close(); }
    }
  });


  faelle.push({
    id: 'T2-B06', gruppe: 'T2', titel: 'Offline-Änderung einer älteren Fassung gegen inzwischen neueren Stand',
    fn: async () => {
      let dienst: any;
      const steuerung: Steuerung = { dienstAus: false, dropNextPostResponse: false, delayNextGetMs: 0, postAenderungen: 0, getAenderungen: 0 };
      try {
        dienst = await starteAbgleich(`b06-${seed}`);
        const app = await starteApp('build-test', dienst.port, steuerung);
        try {
          return await mitBrowser(async (browser) => {
            const { A, B } = await starteZweiGeraete(browser, app.basis, seed, 'b06');
            await A.context.setOffline(true);
            await bearbeite(A.page, (d) => { d.notizen.find((n: any) => n.id === 'qa-n-a1').text = 'A-OFFLINE-ALT'; });
            await A.page.waitForTimeout(150);
            await bearbeite(B.page, (d) => { d.notizen.find((n: any) => n.id === 'qa-n-a1').text = 'B-ONLINE-NEU'; });
            const bSync = await sync(B.page);
            await A.context.setOffline(false);
            await sync(A.page);
            await angleichen(A.page, B.page);
            const a = await lies(A.page, (d) => d.notizen.find((n: any) => n.id === 'qa-n-a1')?.text);
            const b = await lies(B.page, (d) => d.notizen.find((n: any) => n.id === 'qa-n-a1')?.text);
            const gleich = await fingerabdruck(A.page) === await fingerabdruck(B.page);
            const aFehler = await A.page.evaluate(() => (window as any).__leo.abgleich.fehler);
            const konflikteA = await lies(A.page, (d) => d.konflikte ?? []);
            const konflikteB = await lies(B.page, (d) => d.konflikte ?? []);
            await A.context.close(); await B.context.close();
            const fehler: string[] = [];
            if (!bSync || bSync.warten !== 0) fehler.push('B hat nicht gesendet');
            if (a !== 'B-ONLINE-NEU' || b !== 'B-ONLINE-NEU') fehler.push('ältere Offline-Fassung hat neueren Stand überschrieben oder nicht konvergiert: ' + JSON.stringify({ a, b, aFehler }));
            if (!gleich) fehler.push('Geräte nicht konvergiert');
            const konflikt = konflikteA.find((k: any) => k.art === 'notizen' && k.datensatzId === 'qa-n-a1');
            const verlustSichtbar = !!konflikt && (konflikt.verworfen as any)?.text === 'A-OFFLINE-ALT' && (konflikt.behalten as any)?.text === 'B-ONLINE-NEU' && JSON.stringify(konflikteA) === JSON.stringify(konflikteB);
            if (!verlustSichtbar) fehler.push('verworfene Offline-Fassung nicht als sichtbarer Konflikt aufbewahrt: ' + JSON.stringify({ A: konflikteA, B: konflikteB }));
            return {
              soll: 'Eine ältere Offline-Änderung überschreibt den inzwischen neueren Stand nicht; Geräte konvergieren; die verworfene Fassung bleibt als sichtbarer Konflikt wiederherstellbar',
              ist: JSON.stringify({ a, b, gleich, aFehler, verlustSichtbar, konflikt }),
              status: fehler.length ? 'Fehler' : 'bestanden',
              ...(fehler.length ? { auswirkung: fehler.join('; '), datei: 'app/src/lib/abgleich.ts:entscheiden' } : { checks: { verlustSichtbar, aFehler } })
            };
          });
        } finally { app.close(); }
      } finally { dienst?.close(); }
    }
  });

  return faelle;
}
