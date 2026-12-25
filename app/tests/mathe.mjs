// Browserabnahme Mathe-Vorlagen (E308): Formeln an Tafel und Handy im Probelauf, Kopie in die Sammlung. Aufruf: npm run mathe
// Bilder: LEO_BILDER=Ordner.
// Aufruf: npm run sammlung (baut zuerst). Bilder: LEO_BILDER=ordner. Nur erfundene Daten.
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


const browser = await chromium.launch(process.env.LEO_CHROMIUM ? { executablePath: process.env.LEO_CHROMIUM } : {});
const fehler = [];
async function profil(name, runden, viewport) {
  const ctx = await browser.newContext({ viewport, serviceWorkers: 'block', acceptDownloads: true, hasTouch: viewport.width < 1200 });
  const p = await ctx.newPage();
  await p.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== BASIS || url.pathname.startsWith('/abgleich/')) return route.fulfill({ status: 503, body: '{}' });
    const file = path.resolve(BUILD, decodeURIComponent(url.pathname).slice(1));
    if (!file.startsWith(BUILD + path.sep) && file !== BUILD) return route.abort();
    const quelle = existsSync(file) && statSync(file).isFile() ? file : path.join(BUILD, 'index.html');
    return route.fulfill({ contentType: TYP[path.extname(quelle)] ?? 'application/octet-stream', body: readFileSync(quelle) });
  });
  p.on('pageerror', e => fehler.push(`${name}: ${e.message}`));
  await p.goto(BASIS);
  await p.getByText('Ich habe eine L.E.O.-Datei').click();
  const daten = JSON.parse(readFileSync(SICHERUNG, 'utf8'));
  daten.einstellungen.mitRunden = structuredClone(runden);
  await p.locator('input[type=file]').setInputFiles({ name: 'fantasie.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(daten)) });
  await p.locator('input[type=password]').first().fill(PW);
  await p.getByRole('button', { name: /Einspielen und starten/ }).click();
  await p.locator('input[type=password]').nth(1).fill(PW);
  await p.getByRole('button', { name: /Einspielen und starten/ }).click();
  await p.getByRole('button', { name: 'Später' }).click({ timeout: 5000 }).catch(() => {});
  await p.goto(BASIS + '/planung?reiter=interaktiv');
  await p.locator('#neu').waitFor();
  return { ctx, p };
}
const bild = async (p, name, el) => { if (BILDER) await (el ?? p).screenshot({ path: path.join(BILDER, name + '.png') }); };
const kachel = (p, titel) => p.locator('article.kachel').filter({ hasText: titel });
const kein = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const probelauf = (p) => p.locator('[data-test=probelauf]');
try {
  for (const [name, vp] of [['pc', { width: 1440, height: 960 }], ['handy', { width: 390, height: 844 }]]) {
    const X = await profil(name, [], vp);
    const p = X.p;
    await p.locator('#mathe summary').click();
    const karten = p.locator('#mathe [data-einstieg]');
    assert.equal(await karten.count(), 11, name + ': elf Mathe-Vorlagen');
    assert.ok(await kein(p), name + ': kein Querlauf');
    await bild(p, name + '-0-vorlagen', p.locator('#mathe'));
    for (const id of ['mathe-fehlerdetektiv', 'mathe-schritte', 'mathe-passt-nicht', 'mathe-immer-manchmal-nie', 'mathe-info-gap', 'mathe-triff-den-graphen', 'mathe-term-graph', 'mathe-beschreiben', 'mathe-wuerfeln', 'mathe-klassendaten', 'mathe-darstellungen']) {
      await p.locator(`[data-einstieg=${id}]`).getByRole('button', { name: 'Ausprobieren' }).click();
      const dlg = probelauf(p);
      await dlg.waitFor();
      const handy = dlg.frameLocator('iframe');
      await handy.locator('h1').first().waitFor();
      await p.waitForTimeout(2500);
      if (id === 'mathe-triff-den-graphen') {
        assert.ok(await handy.locator('svg.graph').count() > 0, `${name} ${id}: Graph am Handy`);
        assert.ok(await handy.locator('input[type=range]').count() === 2, `${name} ${id}: zwei Regler`);
      } else if (id === 'mathe-term-graph') {
        assert.ok(await handy.locator('svg.graph').count() >= 4, `${name} ${id}: vier Graphen am Handy`);
      } else if (id === 'mathe-darstellungen') {
        assert.equal(await handy.locator('svg.graph').count(), 3, `${name} ${id}: drei Graphen am Handy`);
        assert.equal(await handy.locator('svg.wertetabelle').count(), 3, `${name} ${id}: drei Tabellen am Handy`);
        assert.ok(await kein(p), `${name} ${id}: kein Querlauf`);
      } else if (id !== 'mathe-schritte' && id !== 'mathe-immer-manchmal-nie' && id !== 'mathe-beschreiben' && id !== 'mathe-wuerfeln' && id !== 'mathe-klassendaten') {
        assert.ok(await handy.locator('math').count() > 0, `${name} ${id}: Formel am Handy`);
      }
      assert.ok(!(await handy.locator('body').innerText()).includes('$'), `${name} ${id}: kein Dollarzeichen am Handy`);
      await bild(p, `${name}-${id}-1`);
      if (id === 'mathe-klassendaten') {
        assert.equal(await handy.locator('input[inputmode=decimal]').count(), 1, `${name} ${id}: Zahlenfeld am Handy`);
      }
      const voll = dlg.locator('[data-test=klasse-fuellen]');
      if (await voll.isEnabled()) await voll.click();
      await dlg.locator('[data-test=probe-weiter]').click();
      await p.waitForTimeout(800);
      await bild(p, `${name}-${id}-2`);
      if (id === 'mathe-klassendaten') assert.ok(await dlg.locator('section.tafel svg[aria-label*=Boxplot]').count() > 0, `${name} ${id}: Boxplot an der Tafel`);
      if (id === 'mathe-wuerfeln') {
        await handy.locator('[data-test=ziehen]').click();
        assert.ok((await handy.locator('.wuerfe').innerText()).length > 4, `${name} ${id}: Würfe am Handy`);
        await dlg.locator('[data-test=klasse-fuellen]').click();
        await p.waitForTimeout(800);
        assert.ok(await dlg.locator('section.tafel svg[aria-label*=Säulen]').count() > 0, `${name} ${id}: Säulen an der Tafel`);
        await bild(p, `${name}-${id}-3`);
      }
      if (id === 'mathe-beschreiben') assert.ok(await handy.locator('svg.graph').count() + await dlg.locator('section.tafel svg.graph').count() > 0, `${name} ${id}: Graph auf einer Karte`);
      assert.ok(!(await dlg.locator('section.tafel').innerText()).includes('$'), `${name} ${id}: kein Dollarzeichen an der Tafel`);
      await dlg.getByRole('button', { name: 'Schließen', exact: true }).click();
      await dlg.waitFor({ state: 'detached' });
    }
    await p.locator('[data-einstieg=mathe-fehlerdetektiv]').getByRole('button', { name: 'In meine Sammlung' }).click();
    await p.waitForTimeout(800);
    await bild(p, name + '-editor');
    await X.ctx.close();
  }
  console.log('Mathe-Vorlagen: in Ordnung');
} finally { await browser.close(); }
if (fehler.length) { console.error(fehler.join('\n')); process.exit(1); }
