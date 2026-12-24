// Browserabnahme E278 (Lernlandkarte): Karte aus einer Reihe bauen, Station und „Ich kann“-Punkt, ansehen, Tafel, Sammlung.
// Aufruf: npm run lernkarte   (Bilder: LEO_BILDER=/pfad)
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const hier = path.dirname(fileURLToPath(import.meta.url));
const BUILD = path.join(hier, '..', 'build');
const SICHERUNG = path.join(hier, '..', '..', 'docs', 'testfaelle', 'fantasie-sicherung.json');
const PW = 'rundgang-1234';
const BILDER = process.env.LEO_BILDER;
if (!existsSync(path.join(BUILD, 'index.html'))) { console.error('Erst npm run build ausführen'); process.exit(1); }
if (BILDER) mkdirSync(BILDER, { recursive: true });
const TYP = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const BASIS = 'https://leo.test';
const daten = JSON.parse(readFileSync(SICHERUNG, 'utf8'));
const kurs = daten.kurse.find((k) => k.id === 'f-fos11w') ?? daten.kurse[0];
kurs.reihen = [{ id: 'r-test', titel: 'Job application', bloecke: 6 }];
daten.einstellungen.module = { ...daten.einstellungen.module, planung: true, lernlandkarte: true };

const browser = await chromium.launch(process.env.LEO_CHROMIUM ? { executablePath: process.env.LEO_CHROMIUM } : {});
try {
  for (const g of [{ name: 'handy', width: 390, height: 844 }, { name: 'pc', width: 1440, height: 900 }]) {
    const p = await browser.newPage({ viewport: { width: g.width, height: g.height }, deviceScaleFactor: BILDER ? 2 : 1, serviceWorkers: 'block' });
    await p.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== BASIS || url.pathname.startsWith('/abgleich/')) return route.fulfill({ status: 503, body: '{}' });
      const file = path.resolve(BUILD, decodeURIComponent(url.pathname).slice(1));
      if (!file.startsWith(BUILD + path.sep) && file !== BUILD) return route.abort();
      const quelle = existsSync(file) && statSync(file).isFile() ? file : path.join(BUILD, 'index.html');
      return route.fulfill({ contentType: TYP[path.extname(quelle)] ?? 'application/octet-stream', body: readFileSync(quelle) });
    });
    const fehler = [];
    p.on('pageerror', (e) => fehler.push(e.message));
    const bild = async (n) => {
      await p.waitForTimeout(250);
      const breit = await p.evaluate(() => document.documentElement.scrollWidth);
      assert.ok(breit <= g.width + 2, `${g.name} ${n}: ${breit - g.width} px zu breit`);
      if (BILDER) await p.screenshot({ path: path.join(BILDER, `${g.name}-${n}.png`) });
    };
    const geh = (u) => p.evaluate((x) => { const a = document.createElement('a'); a.href = x; document.body.append(a); a.click(); }, u);
    await p.goto(BASIS);
    await p.getByText('Ich habe eine L.E.O.-Datei').click();
    await p.locator('input[type=file]').setInputFiles({ name: 'fantasie.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(daten)) });
    await p.locator('input[type=password]').first().fill(PW);
    await p.getByRole('button', { name: /Einspielen und starten/ }).click();
    await p.locator('input[type=password]').nth(1).fill(PW);
    await p.getByRole('button', { name: /Einspielen und starten/ }).click();
    await p.getByRole('button', { name: 'Später' }).click({ timeout: 5000 }).catch(() => {});

    await geh(`/planung/${kurs.id}`);
    await p.locator('[data-test=reihe-lernkarte]').first().click();
    await p.locator('[data-test=karte-titel]').waitFor();
    const vorher = await p.locator('[data-test=station]').count();
    for (const [name, punkt] of [['Read a job ad', 'die Anforderungen einer Anzeige finden'], ['Write your CV', 'meinen Lebenslauf gliedern'], ['Cover letter', 'meine Stärken mit Beispielen belegen']]) {
      await p.locator('[data-test=station-neu]').first().click();
      await p.locator('[data-test=station-name]').fill(name);
      await p.locator('[data-test=punkt-neu]').fill(punkt);
      await p.locator('[data-test=punkt-neu]').press('Enter');
      if (name === 'Cover letter') await bild('2-station');
      await p.getByRole('button', { name: 'Fertig' }).click();
    }
    assert.equal(await p.locator('[data-test=station]').count(), vorher + 3);
    await bild('1-editor');
    await p.getByRole('button', { name: 'Ansehen' }).click();
    assert.equal(await p.locator('.nicht-drucken [data-test=strasse-station]').count(), vorher + 3);
    await bild('3-strasse');
    await p.locator('.nicht-drucken [data-test=strasse-station]', { hasText: 'Read a job ad' }).click();
    await p.getByText('Ich kann die Anforderungen einer Anzeige finden').first().waitFor();
    await p.keyboard.press('Escape');
    await p.getByRole('button', { name: 'Tafel', exact: true }).click();
    await bild('4-tafel');
    await p.keyboard.press('Escape');
    if (g.name === 'pc') {
      await p.emulateMedia({ media: 'print' });
      if (BILDER) await p.screenshot({ path: path.join(BILDER, 'druck.png'), fullPage: true });
      await p.emulateMedia({ media: null });
    }
    await geh('/planung?reiter=interaktiv');
    await p.getByRole('link', { name: /Job application/ }).waitFor();
    await p.locator('[data-test=lernkarte-neu]').click();
    await p.locator('[data-test=station-neu]').first().waitFor();
    assert.deepEqual(fehler, []);
    await p.close();
  }
  console.log('lernkarte (Browser) ok');
} finally {
  await browser.close();
}
