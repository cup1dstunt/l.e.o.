// Erzeugt alle Bilder dieses Ordners und zählt die Klickwege im Ist-Stand. Nur erfundene Daten.
// Aufruf: cd app && npm ci && LEO_EDITION=live LEO_AUSGABE=build-live npx vite build && node ../docs/konzept/live-start-b/bilder.mjs
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { existsSync, readFileSync, statSync } from 'node:fs';

const hier = path.dirname(fileURLToPath(import.meta.url));
const wurzel = path.join(hier, '../../..');
const holen = createRequire(path.join(wurzel, 'app/package.json'));
const { chromium } = holen('playwright');
const axe = readFileSync(holen.resolve('axe-core/axe.min.js'), 'utf8');
const TYP = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const GROESSEN = [[1920, 1080], [3840, 2160]];
const PW = 'nur-fuer-den-test-1234', CODE = 'erfundener-schulcode-nur-lokal-123456';

const lauschen = (s) => new Promise((ja) => s.listen(0, '127.0.0.1', () => ja(s.address().port)));
const frei = async () => { const s = http.createServer(); const p = await lauschen(s); await new Promise((ja) => s.close(ja)); return p; };
let BK = '';
const dienen = (basis, spa) => http.createServer((q, r) => {
  const pfad = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  let f = path.join(basis, pfad);
  if (!f.startsWith(basis) || !existsSync(f) || !statSync(f).isFile()) { if (!spa) { r.writeHead(404); return r.end(); } f = path.join(basis, 'index.html'); }
  let inhalt = readFileSync(f);
  if (spa && f.endsWith('.html')) inhalt = inhalt.toString().replace('connect-src ', `connect-src ${BK} `);
  r.writeHead(pfad.startsWith('/abgleich/') ? 503 : 200, { 'content-type': TYP[path.extname(f)] ?? 'application/octet-stream' });
  r.end(inhalt);
});

const bkPort = await frei(); BK = `http://127.0.0.1:${bkPort}`;
const appServer = dienen(path.join(wurzel, 'app/build-live'), true), APP = `http://127.0.0.1:${await lauschen(appServer)}`;
const entwurfServer = dienen(wurzel, false), ENTWURF = `http://127.0.0.1:${await lauschen(entwurfServer)}/docs/konzept/live-start-b/entwurf.html`;
const dienst = spawn(process.execPath, [path.join(wurzel, 'app/abgleich/server.mjs')], { env: { PATH: process.env.PATH, LEO_NUR_BRIEFKASTEN: '1', LEO_SCHULCODE: CODE, LEO_ERLAUBT: APP, ABGLEICH_PORT: String(bkPort) }, stdio: ['ignore', 'ignore', 'inherit'] });
for (let i = 0; i < 50; i++) { try { if ((await fetch(BK + '/abgleich/status')).ok) break; } catch { await new Promise((ja) => setTimeout(ja, 100)); } }

const browser = await chromium.launch();
const seite = async () => {
  const c = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, serviceWorkers: 'block', colorScheme: 'light', locale: 'de-DE', timezoneId: 'Europe/Berlin' });
  const p = await c.newPage();
  await p.clock.install({ time: new Date('2026-12-14T08:05:00+01:00') });
  return p;
};
const fotos = async (p, name) => {
  for (const [width, height] of GROESSEN) {
    await p.setViewportSize({ width, height });
    await p.mouse.move(width - 5, height - 5);
    await p.evaluate(() => document.fonts.ready);
    await p.clock.runFor(1000);
    await p.screenshot({ path: path.join(hier, `${name}-${width}.png`) });
  }
  await p.setViewportSize({ width: 1920, height: 1080 });
};
const frisch = async () => {
  const p = await seite();
  await p.goto(APP);
  await p.locator('input[type=password]').first().fill(PW);
  await p.locator('input[type=password]').nth(1).fill(PW);
  await p.getByRole('button', { name: 'Festlegen und starten' }).click();
  await p.locator('main nav a', { hasText: 'Jetzt starten' }).waitFor();
  return p;
};

try {
  // ---- Ist: Klickwege und Bilder ----
  const p = await frisch();
  let klicks = 0;
  const klick = async (l) => { await l.click(); klicks++; };
  const start = () => p.locator('nav[aria-label=Hauptnavigation] a', { hasText: 'Start' }).click();
  const kachel = (t) => p.locator('main nav a', { hasText: t }).first();
  const tafel = p.getByRole('dialog', { name: 'Tafel-Ansicht' });
  const messen = async (name, tun) => { klicks = 0; await tun(); console.log(`Ist · ${name}: ${klicks} Klicks`); };
  const tafelZu = async () => { await tafel.getByRole('button', { name: 'Beenden', exact: true }).first().click(); await p.locator('.endehg').getByRole('button', { name: /^(Zurück|Start)/ }).first().click(); };

  await fotos(p, 'vorher-ohne');
  await messen('Timer 5 Minuten läuft', async () => {
    await klick(kachel('Tafel')); await klick(tafel.getByRole('button', { name: 'Timer', exact: true }));
    await klick(tafel.getByRole('button', { name: '5 min', exact: true }));
    if (!(await tafel.getByRole('button', { name: /Pause|Anhalten/ }).count())) await klick(tafel.getByRole('button', { name: 'Start', exact: true }));
    await tafel.getByRole('button', { name: /Pause|Anhalten/ }).first().waitFor();
  });
  await tafelZu(); await start();
  await messen('Sprechkarte an der Tafel', async () => { await klick(kachel('Sprechkarten')); await klick(p.locator('[data-test=zeigen]').first()); await p.locator('.tafel[role=dialog]').waitFor(); });
  await p.keyboard.press('Escape'); await start();
  await messen('Gruppen an der Tafel (dazu Namen einfügen)', async () => {
    await klick(kachel('Zufall und Gruppen'));
    await p.locator('[data-test=schnell-namen]').fill('Anna Muster\nBen Beispiel\nCem Probe\nDana Test');
    await klick(p.getByRole('button', { name: 'Gruppen an der Tafel' })); await tafel.waitFor();
  });
  await tafelZu();

  // Briefkasten verbinden (lokaler Dienst), den mitgelieferten Beispielablauf in die Sammlung legen
  await p.goto(APP + '/mehr#briefkasten');
  const karte = p.locator('[data-test=briefkasten]');
  await karte.getByLabel('Adresse').fill(BK); await karte.getByLabel('Schulcode').fill(CODE);
  await karte.getByRole('button', { name: 'Prüfen und speichern' }).click();
  await karte.getByText('Verbunden. Neue Runden').waitFor();
  await p.locator('nav[aria-label=Hauptnavigation] a', { hasText: 'Sammlung' }).click();
  await p.locator('button[data-format=ablauf]').click();
  await p.getByRole('button', { name: 'Beispielablauf laden' }).click();
  const titelfeld = p.getByLabel(/^Titel/).first();
  if (!(await titelfeld.inputValue())) await titelfeld.fill('Beispielablauf');
  await p.locator('[data-test=folge-speichern]').click();
  await start();
  await p.getByText('1 vorbereitet').waitFor();
  await p.clock.runFor(8000);
  await fotos(p, 'vorher-bereit');

  // Übrige Live-Seiten in 4K: vorher wie gebaut, nachher dieselbe Seite mit Entwurfsregeln nur im Browser (keine App-Änderung)
  const SEITEN = [['jetzt-starten', '/schnellstart'], ['sammlung', '/planung?reiter=interaktiv'], ['geschichte', '/geschichte'], ['schreibtrainer', '/schreibtrainer'], ['sprechkarten', '/sprechkarten'], ['methoden', '/methoden'], ['gruppen', '/gruppen'], ['mehr', '/mehr']];
  const paar = async (s, name) => {
    await s.setViewportSize({ width: 3840, height: 2160 });
    await s.evaluate(() => { document.adoptedStyleSheets = []; document.querySelectorAll('.entwurfsmarke').forEach((x) => x.remove()); scrollTo(0, 0); return document.fonts.ready; });
    await s.clock.runFor(8000);
    await s.screenshot({ path: path.join(hier, `vorher-4k-${name}.png`) });
    await s.evaluate((css) => {
      const b = new CSSStyleSheet(); b.replaceSync(css); document.adoptedStyleSheets = [b];
      const m = document.createElement('span'); m.className = 'entwurfsmarke'; m.textContent = 'Entwurf · nicht umgesetzt';
      document.body.append(m);
    }, `:root { --z: 2; }
      .rahmen > nav { zoom: var(--z); height: calc(100dvh / var(--z)); }
      main > header, main > .seite, main > .arbeitsplatz { zoom: var(--z); }
      .flaeche { zoom: var(--z); min-height: calc(100dvh / var(--z)) !important; }
      .entwurfsmarke { position: fixed; top: 44px; right: 64px; z-index: 99; border: 2px dashed var(--leo-leise); border-radius: 12px; background: var(--leo-karte); color: var(--leo-leise); font-size: 28px; font-weight: 600; padding: 8px 20px; }`);
    await s.clock.runFor(500);
    assert.equal(await s.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `4K ${name}: seitliches Rollen`);
    await s.screenshot({ path: path.join(hier, `entwurf-4k-${name}.png`) });
  };
  for (const [name, ziel] of SEITEN) {
    await p.evaluate((x) => { const a = document.createElement('a'); a.href = x; document.body.append(a); a.click(); a.remove(); }, ziel);
    await p.clock.runFor(1000); await p.waitForTimeout(400);
    assert.notEqual(await p.locator('main h1').first().innerText(), 'Hier ist etwas schiefgegangen', name);
    await paar(p, name);
  }
  const an = await seite();
  await an.goto(APP); await an.locator('input[type=password]').first().waitFor();
  await paar(an, 'anmelden');
  await p.evaluate(() => { document.adoptedStyleSheets = []; document.querySelectorAll('.entwurfsmarke').forEach((x) => x.remove()); });
  await p.setViewportSize({ width: 1920, height: 1080 });
  await start();

  await messen('Umfrage an der Tafel, anonym (dazu Frage und Antworten eintippen)', async () => {
    await klick(kachel('Jetzt starten'));
    const umfrage = p.getByRole('button', { name: 'Umfrage', exact: true });
    if ((await umfrage.getAttribute('aria-pressed')) !== 'true') await klick(umfrage); // meist schon vorgewählt
    await p.getByLabel('Frage', { exact: true }).fill('Wie war die Stunde?');
    await p.getByLabel('Antworten', { exact: true }).fill('gut\nschwierig');
    await klick(p.getByRole('button', { name: 'anonym', exact: true }));
    await klick(p.getByRole('button', { name: 'Starten und an die Tafel' })); await tafel.waitFor();
  });
  await tafelZu();
  await p.getByRole('button', { name: 'Beenden', exact: true }).click(); await p.clock.runFor(1500);
  await start();
  let titel = '';
  await messen('Vorbereiteter Ablauf an der Tafel, anonym', async () => {
    await klick(kachel('Jetzt starten'));
    const chip = p.locator('.chip.runde').first();
    titel = (await chip.evaluate((e) => [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(''))).trim();
    await klick(chip);
    if (await p.getByRole('button', { name: 'anonym', exact: true }).count()) await klick(p.getByRole('button', { name: 'anonym', exact: true }));
    await klick(p.getByRole('button', { name: 'Starten und an die Tafel' })); await tafel.waitFor();
  });
  console.log('Vorbereitet heißt:', titel);
  await tafelZu(); await start();
  await p.getByText('Zur laufenden Runde').waitFor();
  await p.clock.runFor(8000);
  // Auch der Testcode kommt nicht ins Bild: im Browser durch 000 000 ersetzt
  await kachel('Zur laufenden Runde').locator('span').evaluate((e) => { e.textContent = 'Code 000 000'; });
  await fotos(p, 'vorher-laeuft');

  // Befund: „Methoden“ in einem frischen Profil als erste Seite
  const q = await frisch();
  await q.locator('main nav a', { hasText: 'Methoden' }).click();
  await q.clock.runFor(1000); await q.waitForTimeout(500);
  console.log('Methoden im frischen Profil:', await q.locator('main h1').first().innerText());

  // ---- Entwurf: Bilder und Prüfung ----
  const e = await seite();
  for (const s of ['ohne', 'bereit', 'laeuft', 'ende', 'beendet', 'lang']) {
    await e.goto(`${ENTWURF}?stand=${s}`);
    if (s !== 'lang') await fotos(e, `entwurf-${s}`);
    else { await e.evaluate(() => document.fonts.ready); await e.screenshot({ path: path.join(hier, 'entwurf-lang-1920.png') }); }
    for (const [width, height] of [...GROESSEN, [2560, 1440], [1366, 768], [1280, 800], [1024, 768]]) {
      await e.setViewportSize({ width, height });
      const m = await e.evaluate(() => {
        const z = +getComputedStyle(document.documentElement).getPropertyValue('--z');
        const klein = [...document.querySelectorAll('a, button')].filter((x) => !x.closest('h3')).map((x) => [x.textContent.trim() || x.getAttribute('aria-label'), x.getBoundingClientRect()]).filter(([, r]) => r.height < 44 * z - 0.5 || r.width < 44 * z - 0.5).map(([t]) => t);
        const ueber = [...document.querySelectorAll('main *')].filter((x) => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).display !== 'inline' && x.clientWidth).map((x) => x.className || x.tagName);
        return { quer: document.documentElement.scrollWidth > innerWidth, rollt: Math.max(0, document.documentElement.scrollHeight - innerHeight), klein, ueber };
      });
      assert.equal(m.quer, false, `${s} ${width}: seitliches Rollen`);
      assert.deepEqual([m.klein, m.ueber], [[], []], `${s} ${width}`);
      if (m.rollt) console.log(`Entwurf ${s} ${width}×${height}: rollt senkrecht um ${m.rollt} px`);
    }
    await e.setViewportSize({ width: 1920, height: 1080 });
    await e.evaluate(axe);
    const v = await e.evaluate(async () => (await window.axe.run()).violations.map((x) => `${x.id}: ${x.nodes.map((n) => n.target).join(' ')}`));
    assert.deepEqual(v, [], `axe ${s}`);
  }
  console.log('Bilder und Prüfungen fertig');
} finally { await browser.close(); dienst.kill(); appServer.close(); entwurfServer.close(); }
