// Gemeinsame Helfer für die Browserproben unter docs/qa/tafel-080/.
// Nur Testdaten, lokaler Abgleich-Dienst, keine externen Dienste. Keine Produktänderung.
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFileSync, existsSync, statSync, mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

export const HIER = path.dirname(fileURLToPath(import.meta.url));
export const REPO = path.resolve(HIER, '../../../..');
export const APP = path.join(REPO, 'app');
export const DOKU = path.join(REPO, 'docs/qa/tafel-080');
export const BILDER = path.join(DOKU, 'bilder');
export const ERGEBNISSE = path.join(DOKU, 'ergebnisse');
export const SICHERUNG = path.join(REPO, 'docs/testfaelle/fantasie-sicherung.json');
export const PW = 'tafel-qa-1234';
export const EINLADUNG = 'tafel-qa-080-einladung';
export const SCHULCODE = 'tafel-qa-080-schulcode-20270102';
export const { chromium } = createRequire(path.join(APP, 'package.json'))('playwright');
mkdirSync(BILDER, { recursive: true });
mkdirSync(ERGEBNISSE, { recursive: true });

const TYP = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.pdf': 'application/pdf' };

export function freierPort() {
  return new Promise((ja) => {
    const s = net.createServer().listen(0, '127.0.0.1', () => {
      const p = s.address().port;
      s.close(() => ja(p));
    });
  });
}

/** Statischer Server für einen Build. `proxyPort` reicht /abgleich/ an einen lokalen Dienst weiter. */
export async function webServer({ build, proxyPort, blockAbgleich = false, cspExtra = '' }) {
  const BUILD = path.resolve(APP, build);
  let zusatz = cspExtra;
  if (!existsSync(path.join(BUILD, 'index.html'))) throw new Error(`Build fehlt: ${build}`);
  const server = http.createServer((q, r) => {
    if (blockAbgleich && q.url.startsWith('/abgleich/')) { r.writeHead(503); return r.end(); }
    const p = decodeURIComponent((q.url ?? '/').split('?')[0]);
    if (proxyPort && p.startsWith('/abgleich/')) {
      const w = http.request({ host: '127.0.0.1', port: proxyPort, path: q.url, method: q.method, headers: q.headers }, (a) => {
        r.writeHead(a.statusCode ?? 502, a.headers);
        a.pipe(r);
      });
      w.on('error', () => { r.writeHead(502); r.end(); });
      return q.pipe(w);
    }
    let f = path.join(BUILD, p.endsWith('/') ? p + 'index.html' : p);
    if (!f.startsWith(BUILD + path.sep) || !existsSync(f) || statSync(f).isDirectory()) {
      if (p.startsWith('/_app/') || p.includes('.')) { r.writeHead(404); return r.end(); }
      f = path.join(BUILD, 'index.html');
    }
    let inhalt = readFileSync(f);
    if (zusatz && f.endsWith('.html')) inhalt = inhalt.toString().replace('connect-src ', `connect-src ${zusatz} `);
    r.writeHead(200, { 'content-type': TYP[path.extname(f)] ?? 'application/octet-stream' });
    r.end(inhalt);
  });
  await new Promise((ja) => server.listen(0, '127.0.0.1', ja));
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => server.close(), setCsp: (u) => { zusatz = u; } };
}

/** Abgleich-Dienst als eigener Prozess. LEO: Konten; Live: Schul-Briefkasten. */
export async function dienstProzess({ live = false, erlaubt = '' } = {}) {
  const port = await freierPort();
  const ordner = mkdtempSync(path.join(tmpdir(), 'leo-qa080-'));
  const klassen = path.join(ordner, 'klassen.json');
  writeFileSync(klassen, JSON.stringify({ v: 1, stand: '2026-12-14', klassen: [{ name: '2FOS 1', namen: [['Anna', 'Muster'], ['Ben', 'Beispiel']] }] }));
  const env = {
    PATH: process.env.PATH,
    ABGLEICH_PORT: String(port),
    ABGLEICH_DATEN: ordner,
    LEO_EINLADUNG: EINLADUNG,
    ...(live ? { LEO_EDITION: 'live', LEO_SCHULCODE: SCHULCODE, LEO_ERLAUBT: erlaubt, LEO_KLASSEN: klassen } : {})
  };
  const kind = spawn(process.execPath, [path.join(APP, 'abgleich', 'server.mjs')], { env, stdio: ['ignore', 'ignore', 'pipe'] });
  let fehler = '';
  kind.stderr.on('data', (x) => { fehler += x; });
  const basis = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 80; i++) {
    try { if ((await fetch(basis + '/abgleich/status')).ok) break; } catch { await new Promise((ja) => setTimeout(ja, 100)); }
  }
  const ok = await fetch(basis + '/abgleich/status').then((x) => x.ok).catch(() => false);
  if (!ok) { kind.kill(); throw new Error(`Abgleich-Dienst nicht erreichbar: ${fehler}`); }
  return { url: basis, port, kind, stop: () => kind.kill(), fehler: () => fehler };
}

export function browserStarten() {
  return chromium.launch(process.env.LEO_CHROMIUM ? { executablePath: process.env.LEO_CHROMIUM } : {});
}

export function kontext(browser, viewport, extra = {}) {
  return browser.newContext({
    viewport, serviceWorkers: 'block', locale: 'de-DE', timezoneId: 'Europe/Berlin', colorScheme: 'light',
    permissions: ['clipboard-read', 'clipboard-write'], ...extra
  });
}

export function fehlerSammler(p, name, liste) {
  p.on('pageerror', (e) => liste.push(`${name}: ${e.message.split('\n')[0]}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|503|CORS|Content Security Policy/.test(m.text())) liste.push(`${name}: ${m.text().slice(0, 200)}`); });
}

export async function geh(p, u) {
  await p.evaluate((x) => { const a = document.createElement('a'); a.href = x; document.body.append(a); a.click(); a.remove(); }, u);
}

/** L.E.O.: Sicherung einspielen und Rechner mit dem lokalen Abgleich-Dienst verbinden. */
export async function leoEinrichten(p, basis) {
  await p.goto(basis + '/');
  await p.getByText('Ich habe eine L.E.O.-Datei').click();
  await p.locator('input[type=file]').setInputFiles(SICHERUNG);
  await p.locator('input[type=password]').first().fill(PW);
  await p.getByRole('button', { name: /Einspielen und starten/ }).click();
  await p.locator('input[type=password]').nth(1).fill(PW);
  await p.getByRole('button', { name: /Einspielen und starten/ }).click();
  await p.getByRole('button', { name: 'Später' }).click({ timeout: 5000 }).catch(() => {});
  await geh(p, '/mehr#daten');
  const karte = p.locator('#teil-daten');
  await karte.getByRole('radio', { name: /Über meinen Server/ }).click();
  await karte.getByLabel(/Benutzername/).fill('lehrkraft');
  await karte.getByLabel(/L\.E\.O\.-Passwort/).fill(PW);
  await karte.getByRole('button', { name: /^Verbinden$/ }).click();
  await karte.getByLabel(/Einladungscode/).fill(EINLADUNG);
  await karte.getByRole('button', { name: /Konto anlegen und verbinden/ }).click();
  await karte.getByRole('button', { name: /Konto anlegen und verbinden/ }).waitFor({ state: 'detached', timeout: 20000 });
}

/** Leo Live: lokales Profil festlegen und Schulcode im Briefkasten eintragen. */
export async function liveEinrichten(p, basis, bk) {
  await p.goto(basis + '/');
  await p.locator('input[type=password]').first().fill(PW);
  await p.locator('input[type=password]').nth(1).fill(PW);
  await p.getByRole('button', { name: 'Festlegen und starten' }).click();
  await p.locator('.livestart').waitFor({ timeout: 15000 });
  await geh(p, '/mehr#briefkasten');
  const karte = p.locator('[data-test=briefkasten]');
  await karte.getByLabel('Adresse').fill(bk);
  await karte.getByLabel('Schulcode').fill(SCHULCODE);
  await karte.getByRole('button', { name: 'Prüfen und speichern' }).click();
  await karte.getByText('Verbunden. Neue Runden').waitFor({ timeout: 15000 });
}

/** Namen für den Schnellstart (Kurzname Anna A. usw.). */
export const NAMEN_TEXT = 'Anna Alt\nBen Berg\nCem Can';

export async function raumCode(p) {
  const code = (await p.locator('p.code').first().innerText()).replace(/\D/g, '');
  if (code.length !== 6) throw new Error('Kein sechsstelliger Raumcode: ' + code);
  return code;
}

/** Tafel über den Kopf-Knopf beenden und "Zurück" wählen. */
export async function tafelSchliessen(p) {
  await p.locator('.beamer header button', { hasText: 'Beenden' }).first().click();
  await p.getByRole('heading', { name: 'Tafel beendet' }).waitFor({ timeout: 10000 });
  await p.getByRole('button', { name: /^Zurück/ }).first().click();
  await p.getByRole('heading', { name: 'Tafel beendet' }).waitFor({ state: 'detached', timeout: 10000 });
}

/** Tafel öffnen (anTafel), Maße lesen. */
export async function tafelMessen(p) {
  return p.evaluate(() => {
    const b = document.querySelector('.beamer');
    if (!b) return null;
    const sicht = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden'; };
    let klein = 999, kleinText = '';
    for (const el of b.querySelectorAll('*')) {
      if (!sicht(el) || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1)) continue;
      const g = parseFloat(getComputedStyle(el).fontSize);
      if (g < klein) { klein = g; kleinText = el.textContent.trim().slice(0, 40); }
    }
    const tipp = [...b.querySelectorAll('button, a[href], summary, input')].filter(sicht).map((el) => Math.round(el.getBoundingClientRect().height));
    let kleinSvg = '';
    // SVG-Texte werden über die Matrix skaliert; die berechnete Schriftgröße allein täuscht.
    // Für die übrigen Reiter vergrößert die Tafel mit CSS `zoom`; dieser Faktor muss in die Schriftgröße.
    const zoomFaktor = (el) => {
      let z = 1;
      for (let e = el; e && e !== b.parentElement; e = e.parentElement) {
        const v = parseFloat(getComputedStyle(e).zoom);
        if (Number.isFinite(v) && v > 0) z *= v;
      }
      return z;
    };
    const effektiv = (el) => {
      const cs = getComputedStyle(el);
      let g = parseFloat(cs.fontSize);
      if (el instanceof SVGElement) {
        const m = el.getScreenCTM();
        if (m) g = g * Math.sqrt(Math.abs(m.a * m.d - m.b * m.c));
      } else g = g * zoomFaktor(el);
      return g;
    };
    let kleinEff = 999, kleinEffText = '';
    for (const el of b.querySelectorAll('*')) {
      if (!sicht(el) || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1)) continue;
      const g = effektiv(el);
      if (g < kleinEff) { kleinEff = g; kleinEffText = el.textContent.trim().slice(0, 40); }
    }
    return {
      hoeheUeber: b.scrollHeight - b.clientHeight, breiteUeber: b.scrollWidth - b.clientWidth,
      klein: kleinEff, kleinText: kleinEffText, kleinRoh: klein,
      tipp: tipp.length ? Math.min(...tipp) : null,
      cssBreite: innerWidth, cssHoehe: innerHeight, dpr: devicePixelRatio,
      rootSchrift: parseFloat(getComputedStyle(document.documentElement).fontSize),
      tafelSchrift: parseFloat(getComputedStyle(b).getPropertyValue('--tt')) || null,
      seiten: (b.querySelector('[data-blaettern]')?.innerText || '').replace(/\s+/g, ' ').trim()
    };
  });
}
