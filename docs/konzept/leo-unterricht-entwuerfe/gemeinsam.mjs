// Gemeinsame Hilfen für die Entwürfe: feste erfundene Daten, fester Zeitpunkt, echte App als Vorher,
// statische Nachher-Seite aus derselben Hülle (Navigation, Kopf, Schrift, Farben) mit neuem Inhalt.
// Aufruf aus dem Repo-Wurzelverzeichnis: (cd app && npm ci && npm run build) && node docs/konzept/leo-unterricht-entwuerfe/bauen.mjs
import http from 'node:http';
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const HIER = path.dirname(fileURLToPath(import.meta.url));
const APP = path.join(HIER, '../../../app');
const BUILD = path.join(APP, 'build');
const { chromium } = createRequire(path.join(APP, 'package.json'))('playwright');
const PW = 'entwurf-1234';

export const DESKTOP = { name: 'desktop', width: 1440, height: 900 };
export const TABLET = { name: 'tablet', width: 1024, height: 768 };

/** Fantasie-Sicherung plus erfundener Unterrichtsstand. Vorher und Nachher bekommen genau diese Daten. */
export function daten() {
  const d = JSON.parse(readFileSync(path.join(HIER, '../../testfaelle/fantasie-sicherung.json'), 'utf8'));
  const k = (id) => d.kurse.find((x) => x.id === id);
  Object.assign(k('f-fos11e').lernstoff, {
    '2026-11-27': { text: 'Unit 2 Listening', hausaufgabe: 'Workbook S. 22', stand: 'Listening Teil 1 verglichen, Teil 2 fehlt noch', ablauf: '10 Warm-up\n20 Listening Teil 1\n20 Listening Teil 2\n25 Partnerarbeit\n15 Sicherung', geschafft: 'teil' },
    '2026-11-30': { text: 'Unit 2 Listening, Teil 2', hausaufgabe: 'Workbook S. 24', ablauf: '20 Listening Teil 2\n10 Vergleich\n25 Partnerarbeit\n20 Mediation\n15 Sicherung' }
  });
  k('f-bka').lernstoff['2026-11-30'] = { text: 'Entgeltabrechnung: Lohnsteuerklassen', hausaufgabe: '' };
  return d;
}

export async function starten() {
  if (!existsSync(path.join(BUILD, 'index.html'))) throw new Error('Erst bauen: cd app && npm run build');
  const TYP = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' };
  const server = http.createServer((q, r) => {
    const p = decodeURIComponent((q.url ?? '/').split('?')[0]);
    const wurzel = p.startsWith('/entwurf/') ? HIER : BUILD;
    let f = path.join(wurzel, p.replace(/^\/entwurf/, ''));
    if (!f.startsWith(wurzel) || !existsSync(f) || statSync(f).isDirectory()) {
      if (p.startsWith('/_app/') || p.includes('.')) { r.writeHead(404); return r.end(); }
      f = path.join(BUILD, 'index.html');
    }
    r.writeHead(200, { 'content-type': TYP[path.extname(f)] ?? 'application/octet-stream' });
    r.end(readFileSync(f));
  }).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const basis = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  mkdirSync(path.join(HIER, 'bilder'), { recursive: true });
  return { browser, basis, ende: async () => { await browser.close(); server.close(); } };
}

/** Frisches Profil mit den Daten, Uhr fest auf `zeit` (Berliner Zeit). */
export async function app(umgebung, groesse, zeit) {
  const ctx = await umgebung.browser.newContext({ viewport: { width: groesse.width, height: groesse.height }, serviceWorkers: 'block', locale: 'de-DE', timezoneId: 'Europe/Berlin', colorScheme: 'light', deviceScaleFactor: 2, hasTouch: groesse === TABLET });
  await ctx.route(/\/(abgleich|WebUntis)\/|openholidaysapi/, (r) => r.fulfill({ status: 503, body: '{}' }));
  const p = await ctx.newPage();
  await p.clock.setFixedTime(new Date(zeit));
  await p.goto(umgebung.basis + '/');
  await p.getByText('Ich habe eine L.E.O.-Datei').click();
  await p.locator('input[type=file]').setInputFiles({ name: 'entwurf.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(daten())) });
  for (const i of [0, 1]) {
    await p.locator('input[type=password]').nth(i).fill(PW);
    await p.getByRole('button', { name: /Einspielen und starten/ }).click();
  }
  await p.locator('#hauptinhalt').or(p.getByRole('button', { name: 'Später' })).first().waitFor();
  await p.getByRole('button', { name: 'Später' }).click({ timeout: 3000 }).catch(() => {});
  return { p, ctx, gehe: async (ziel) => { await p.goto(umgebung.basis + ziel); await p.locator('#hauptinhalt').waitFor({ state: 'attached' }); await p.waitForLoadState('networkidle').catch(() => {}); await ruhe(p); } };
}

export const ruhe = async (p) => { await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(700); };
export const bild = (p, name) => p.screenshot({ path: path.join(HIER, 'bilder', name + '.png'), animations: 'disabled' });

/** Alle Stilregeln der geladenen App, Schrift als eigene Datei daneben. */
const stile = new Set();
async function stileSammeln(p) {
  const regeln = await p.evaluate(() => [...document.styleSheets].flatMap((s) => [...s.cssRules].map((r) => r.cssText)));
  for (let r of regeln) stile.add(r);
}
export async function stileSchreiben(basis) {
  let css = [...stile].join('\n');
  const schriften = new Set([...css.matchAll(/url\("?([^")]*inter-latin-wght-normal[^")]*\.woff2)"?\)/g)].map((m) => m[1]));
  for (const u of schriften) {
    const daten = await (await fetch(new URL(u, basis + '/_app/immutable/assets/x.css'))).arrayBuffer();
    writeFileSync(path.join(HIER, 'inter.woff2'), Buffer.from(daten));
    css = css.split(u).join('inter.woff2');
  }
  // Andere Zeichensätze braucht der deutsche Entwurf nicht.
  css = css.replace(/@font-face \{[^}]*url\("?(?!inter\.woff2)[^}]*\}\n?/g, '');
  writeFileSync(path.join(HIER, 'app-stile.css'), css);
}

/**
 * Nachher: die gerade angezeigte App-Seite ohne Skripte speichern, `inhalt` (HTML) ersetzt den Bereich `ersetzen`,
 * `vor` wird davor eingesetzt. So sind Hülle, Maße und Daten mit dem Vorher identisch.
 */
export async function entwurf(umgebung, p, name, { ersetzen, vor, inhalt, stil = '', nachher }) {
  await stileSammeln(p);
  const html = await p.evaluate(({ ersetzen, vor, inhalt }) => {
    const kopie = document.documentElement.cloneNode(true);
    kopie.querySelectorAll('script, style, link, noscript, meta[http-equiv]').forEach((x) => x.remove());
    const ziel = kopie.querySelector(ersetzen ?? vor);
    if (!ziel) throw new Error('Bereich nicht gefunden: ' + (ersetzen ?? vor));
    const t = document.createElement('template');
    t.innerHTML = inhalt;
    if (ersetzen) ziel.replaceWith(t.content); else ziel.before(t.content);
    return kopie.outerHTML;
  }, { ersetzen, vor, inhalt });
  const kopf = `<link rel="stylesheet" href="app-stile.css"><link rel="stylesheet" href="entwurf.css">${stil ? `<style>${stil}</style>` : ''}`;
  const seite = '<!doctype html>\n' + html.replace('</head>', kopf + '</head>')
    .replace('<body', '<body data-entwurf="1"')
    .replace('</body>', '<div class="entwurf-marke" aria-hidden="true">NACHHER · Entwurf, noch nicht gebaut</div></body>') + '\n';
  writeFileSync(path.join(HIER, name + '.html'), seite);
  return async (groesse, datei) => {
    const ctx = await umgebung.browser.newContext({ viewport: { width: groesse.width, height: groesse.height }, deviceScaleFactor: 2 });
    const s = await ctx.newPage();
    await s.goto(`${umgebung.basis}/entwurf/${name}.html`);
    await ruhe(s);
    if (nachher) await nachher(s);
    const befund = await s.evaluate(() => ({ breit: document.documentElement.scrollWidth - innerWidth, klein: [...document.querySelectorAll('.neu a, .neu button, .neu summary')].filter((e) => e.getBoundingClientRect().height && e.getBoundingClientRect().height < 44).map((e) => e.textContent.trim().slice(0, 30)) }));
    if (befund.breit > 0 || befund.klein.length) console.log('Prüfen', datei, befund);
    await bild(s, datei);
    await ctx.close();
  };
}
