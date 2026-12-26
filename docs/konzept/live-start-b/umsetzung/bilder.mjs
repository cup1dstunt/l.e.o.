// Bilder der umgesetzten Startvariante B aus dem gebauten Leo Live (E318), zum Vergleich mit dem freigegebenen Entwurf. Nur erfundene Daten.
// Aufruf: cd app && LEO_EDITION=live LEO_AUSGABE=build-live npx vite build && node ../docs/konzept/live-start-b/umsetzung/bilder.mjs [Ordner für Zusatzbilder]
import http from 'node:http';
import path from 'node:path';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';

const hier = path.dirname(fileURLToPath(import.meta.url)), wurzel = path.join(hier, '../../../..'), extra = process.argv[2];
if (extra) mkdirSync(extra, { recursive: true });
const holen = createRequire(path.join(wurzel, 'app/package.json'));
const { chromium } = holen('playwright');
const axe = readFileSync(holen.resolve('axe-core/axe.min.js'), 'utf8');
const TYP = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const PW = 'nur-fuer-den-test-1234', CODE = 'erfundener-schulcode-nur-lokal-123456';
const lauschen = (s) => new Promise((ja) => s.listen(0, '127.0.0.1', () => ja(s.address().port)));
const t = http.createServer(); const bkPort = await lauschen(t); await new Promise((ja) => t.close(ja));
const BK = `http://127.0.0.1:${bkPort}`, B = path.join(wurzel, 'app/build-live');
const server = http.createServer((q, r) => {
  const pfad = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  let f = path.join(B, pfad);
  if (f.startsWith(B) && existsSync(f) && statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!f.startsWith(B) || !existsSync(f) || !statSync(f).isFile()) f = path.join(B, 'index.html');
  let inhalt = readFileSync(f);
  if (f.endsWith('.html')) inhalt = inhalt.toString().replace('connect-src ', `connect-src ${BK} `);
  r.writeHead(pfad.startsWith('/abgleich/') ? 503 : 200, { 'content-type': TYP[path.extname(f)] ?? 'application/octet-stream' });
  r.end(inhalt);
});
const APP = `http://127.0.0.1:${await lauschen(server)}`;
const dienst = spawn(process.execPath, [path.join(wurzel, 'app/abgleich/server.mjs')], { env: { PATH: process.env.PATH, LEO_NUR_BRIEFKASTEN: '1', LEO_SCHULCODE: CODE, LEO_ERLAUBT: APP, ABGLEICH_PORT: String(bkPort) }, stdio: ['ignore', 'ignore', 'inherit'] });
for (let i = 0; i < 50; i++) { try { if ((await fetch(BK + '/abgleich/status')).ok) break; } catch { await new Promise((ja) => setTimeout(ja, 100)); } }
const browser = await chromium.launch();
try {
  const c = await browser.newContext({ viewport: { width: 1920, height: 1080 }, serviceWorkers: 'block', colorScheme: 'light', locale: 'de-DE', timezoneId: 'Europe/Berlin', permissions: ['clipboard-read', 'clipboard-write'] });
  const p = await c.newPage();
  await p.clock.install({ time: new Date('2026-12-14T08:05:00+01:00') });
  const geh = async (u) => { await p.evaluate((x) => { const a = document.createElement('a'); a.href = x; document.body.append(a); a.click(); a.remove(); }, u); await p.waitForFunction((x) => location.pathname + location.search === x, u); await p.waitForTimeout(400); };
  const foto = async (name, ordner = hier) => { await p.evaluate(() => { document.activeElement?.blur(); return document.fonts.ready; }); await p.mouse.move(p.viewportSize().width - 3, p.viewportSize().height - 3); await p.waitForTimeout(150); await p.screenshot({ path: path.join(ordner, name + '.png') }); };
  const maske = () => p.evaluate(() => { const e = document.querySelector('.livestart .code'); if (e) e.textContent = '000 000'; });
  const beide = async (name) => {
    for (const [width, height] of [[1920, 1080], [3840, 2160]]) { await p.setViewportSize({ width, height }); await maske(); await foto(`${name}-${width}`); }
    for (const [width, height] of [[1366, 768], [1024, 768], [390, 844], [1920, 1080]]) {
      await p.setViewportSize({ width, height }); await p.waitForTimeout(100);
      const m = await p.evaluate(() => ({ quer: document.documentElement.scrollWidth > innerWidth, klein: [...document.querySelectorAll('.livestart a, .livestart button')].filter((x) => !x.closest('h3') && x.getBoundingClientRect().height < 43.5).map((x) => x.textContent) }));
      assert.equal(m.quer, false, `${name} ${width}: seitliches Rollen`); assert.deepEqual(m.klein, [], `${name} ${width}`);
      if (extra && width === 390) { await maske(); await p.screenshot({ path: path.join(extra, `${name}-390.png`), fullPage: true }); }
    }
    await p.evaluate(axe);
    assert.deepEqual(await p.evaluate(async () => (await window.axe.run('.livestart')).violations.map((x) => `${x.id}: ${x.nodes.map((n) => n.target).join(' ')}`)), [], `axe ${name}`);
  };
  await p.goto(APP);
  await p.locator('input[type=password]').first().waitFor();
  await p.setViewportSize({ width: 3840, height: 2160 }); await foto('4k-anmelden'); await p.setViewportSize({ width: 1920, height: 1080 });
  await p.locator('input[type=password]').first().fill(PW); await p.locator('input[type=password]').nth(1).fill(PW);
  await p.getByRole('button', { name: 'Festlegen und starten' }).click();
  await p.locator('.livestart').waitFor(); await p.clock.runFor(8000);
  await beide('ohne');

  await geh('/mehr#briefkasten'.replace('#briefkasten', '')); await p.goto(APP + '/mehr#briefkasten');
  const karte = p.locator('[data-test=briefkasten]');
  await karte.getByLabel('Adresse').fill(BK); await karte.getByLabel('Schulcode').fill(CODE);
  await karte.getByRole('button', { name: 'Prüfen und speichern' }).click(); await karte.getByText('Verbunden. Neue Runden').waitFor();
  await geh('/planung?reiter=interaktiv');
  await p.locator('button[data-format=ablauf]').click(); await p.getByRole('button', { name: 'Beispielablauf laden' }).click();
  if (extra) { await p.setViewportSize({ width: 3840, height: 2160 }); await foto('4k-editor', extra); await p.locator('[data-test=folge-probe]').click(); await p.waitForTimeout(800); await foto('4k-probelauf', extra); await p.keyboard.press('Escape'); await p.setViewportSize({ width: 1920, height: 1080 }); }
  await p.locator('[data-test=folge-speichern]').click();
  await geh('/'); await p.clock.runFor(8000);
  await beide('bereit');

  await p.setViewportSize({ width: 3840, height: 2160 });
  for (const [n, u] of [['jetzt-starten', '/schnellstart'], ['sammlung', '/planung?reiter=interaktiv'], ['geschichte', '/geschichte'], ['schreibtrainer', '/schreibtrainer'], ['sprechkarten', '/sprechkarten'], ['methoden', '/methoden'], ['gruppen', '/gruppen'], ['mehr', '/mehr']]) { await geh(u); await foto('4k-' + n); }
  if (extra) {
    await geh('/schnellstart'); await p.locator('.hk').first().click(); await p.waitForTimeout(300); await foto('4k-hilfe', extra); await p.keyboard.press('Escape');
    await geh('/planung?reiter=interaktiv'); await p.locator('[data-test=import-datei]').click(); await p.waitForTimeout(300); await foto('4k-teilen', extra); await p.keyboard.press('Escape');
    await geh('/tafel?werkzeug=timer'); await foto('4k-tafel', extra);
    await geh('/sprechkarten'); await p.locator('[data-test=zeigen]').first().click(); await p.waitForTimeout(300); await foto('4k-sprechkarte', extra); await p.keyboard.press('Escape');
  }
  await p.setViewportSize({ width: 1920, height: 1080 });

  const id = await (async () => { await geh('/'); return p.getByRole('link', { name: 'The Missing Shipment öffnen' }).getAttribute('href'); })();
  await geh(id); await p.getByRole('button', { name: 'anonym', exact: true }).click(); await p.getByRole('button', { name: 'Starten und an die Tafel' }).click();
  const tafel = p.getByRole('dialog', { name: 'Tafel-Ansicht' }); await tafel.waitFor();
  await tafel.getByRole('button', { name: 'Beenden', exact: true }).first().click(); await p.locator('.endehg').getByRole('button', { name: /^Zurück/ }).click();
  await p.getByRole('button', { name: 'Link kopieren' }).click();
  const h = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await h.goto(await p.evaluate(() => navigator.clipboard.readText())); await h.waitForTimeout(1500);
  await geh('/'); await p.clock.runFor(8000);
  await beide('laeuft');
  if (extra) { await h.screenshot({ path: path.join(extra, 'handy.png') }); }
  // Eine Antwort abgeben, damit es Ergebnisse gibt
  await h.locator('button').filter({ hasNotText: /Abschicken|ändern/ }).first().click().catch(() => {});
  if (await h.getByRole('button', { name: 'Abschicken' }).count()) await h.getByRole('button', { name: 'Abschicken' }).click().catch(() => {});
  await h.waitForTimeout(800);
  await p.getByRole('button', { name: 'Unterricht beenden' }).click(); await p.clock.runFor(3000); await p.waitForTimeout(600);
  console.log('PDF-Knopf da:', await p.getByRole('button', { name: 'Ergebnisse als PDF' }).count());
  await beide('ende');
  await p.getByRole('button', { name: 'Jetzt beenden' }).click(); await p.locator('[data-test=beendet]').waitFor();
  await beide('beendet');
  if (extra) { await p.emulateMedia({ colorScheme: 'dark' }); await foto('dunkel', extra); await p.evaluate(axe); console.log('axe dunkel', await p.evaluate(async () => (await window.axe.run('.livestart')).violations.map((x) => x.id + ' ' + x.nodes.map((n) => n.target + ' ' + (n.any[0]?.data?.contrastRatio ?? ''))))); }
  console.log('fertig');
} finally { await browser.close(); dienst.kill(); server.close(); }
