// UI-Abnahme E321. Nach dem Build aus dem Repo mit node docs/qa/unterricht/pruefen.mjs starten.
// Frisches, erfundenes Profil je Fenstergröße. Nur die acht Ansichten werden aufgenommen.
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HIER = path.dirname(fileURLToPath(import.meta.url));
const APP = path.resolve(HIER, '../../../app');
const BUILD = path.join(APP, process.env.LEO_AUSGABE || 'build');
const { chromium } = createRequire(path.join(APP, 'package.json'))('playwright');
const PW = 'entwurf-1234';

const DESKTOP = { name: 'desktop', width: 1440, height: 900 };
const TABLET = { name: 'tablet', width: 1024, height: 768 };

/** Fantasie-Sicherung plus erfundener Unterrichtsstand. Vorher und Nachher bekommen genau diese Daten. */
function daten(letzterBlock) {
  const d = JSON.parse(readFileSync(path.resolve(HIER, '../../testfaelle/fantasie-sicherung.json'), 'utf8'));
  if (letzterBlock) d.einstellungen.halbjahrGrenze = '2026-12-01';
  const k = (id) => d.kurse.find((x) => x.id === id);
  Object.assign(k('f-fos11e').lernstoff, {
    '2026-11-27': { text: 'Unit 2 Listening', hausaufgabe: 'Workbook S. 22', stand: 'Listening Teil 1 verglichen, Teil 2 fehlt noch', ablauf: '10 Warm-up\n20 Listening Teil 1\n20 Listening Teil 2\n25 Partnerarbeit\n15 Sicherung', geschafft: 'teil', phasenstand:{ erledigt:['Warm-up','Listening Teil 1'], offen:['Listening Teil 2','Partnerarbeit','Sicherung'], ziel:'2026-11-30' } },
    '2026-11-30': { text: 'Unit 2 Listening, Teil 2', hausaufgabe: 'Workbook S. 24', ablauf: '20 Listening Teil 2\n10 Vergleich\n25 Partnerarbeit\n20 Mediation\n15 Sicherung' }
  });
  k('f-bka').lernstoff['2026-11-30'] = { text: 'Entgeltabrechnung: Lohnsteuerklassen', hausaufgabe: '' };
  return d;
}

async function starten() {
  if (!existsSync(path.join(BUILD, 'index.html'))) throw new Error('Erst bauen: cd app && npm run build');
  const TYP = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' };
  const server = http.createServer((q, r) => {
    const p = decodeURIComponent((q.url ?? '/').split('?')[0]);
    const wurzel = BUILD;
    let f = path.join(wurzel, p);
    if (!f.startsWith(wurzel + path.sep) || !existsSync(f) || statSync(f).isDirectory()) {
      if (p.startsWith('/_app/') || p.includes('.')) { r.writeHead(404); return r.end(); }
      f = path.join(BUILD, 'index.html');
    }
    r.writeHead(200, { 'content-type': TYP[path.extname(f)] ?? 'application/octet-stream' });
    r.end(readFileSync(f));
  }).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const basis = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch(process.env.LEO_CHROMIUM ? {executablePath:process.env.LEO_CHROMIUM} : {});
  mkdirSync(path.join(HIER, 'bilder'), { recursive: true });
  return { browser, basis, ende: async () => { await browser.close(); server.close(); } };
}

/** Frisches Profil mit den Daten, Uhr fest auf `zeit` (Berliner Zeit). */
async function app(umgebung, groesse, zeit, letzterBlock = false) {
  const ctx = await umgebung.browser.newContext({ viewport: { width: groesse.width, height: groesse.height }, serviceWorkers: 'block', locale: 'de-DE', timezoneId: 'Europe/Berlin', colorScheme: 'light', deviceScaleFactor: 2, hasTouch: groesse === TABLET });
  await ctx.route(/\/(abgleich|WebUntis)\/|openholidaysapi/, (r) => r.fulfill({ status: 503, body: '{}' }));
  const p = await ctx.newPage();
  await p.clock.setFixedTime(new Date(zeit));
  await p.goto(umgebung.basis + '/');
  await p.getByText('Ich habe eine L.E.O.-Datei').click();
  await p.locator('input[type=file]').setInputFiles({ name: 'entwurf.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(daten(letzterBlock))) });
  for (const i of [0, 1]) {
    await p.locator('input[type=password]').nth(i).fill(PW);
    await p.getByRole('button', { name: /Einspielen und starten/ }).click();
  }
  await p.locator('#hauptinhalt').or(p.getByRole('button', { name: 'Später' })).first().waitFor();
  await p.getByRole('button', { name: 'Später' }).click({ timeout: 3000 }).catch(() => {});
  return { p, ctx, gehe: async (ziel) => {
    await p.goto(umgebung.basis + ziel);
    const inhalt = p.locator('#hauptinhalt');
    const login = p.getByRole('button', { name: 'Entsperren', exact:true });
    await inhalt.or(login).first().waitFor();
    if (await login.isVisible()) {
      await p.locator('input[type=password]').first().fill(PW);
      await login.click();
    }
    await inhalt.waitFor();
    await ruhe(p);
  } };
}

const ruhe = async (p) => { await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(700); };
const u = await starten();
const zeit = '2026-11-30T08:35:00+01:00';
const sammlung = '/planung?reiter=interaktiv';
const stunde = '/stunde/f-fos11e';
const fehler = [];
try {
  for (const g of [TABLET, DESKTOP]) {
    const { p, ctx, gehe } = await app(u, g, zeit);
    p.on('pageerror', e => fehler.push(e.message));
    const knopf = name => p.getByRole('button', { name, exact: true });
    const bild = async name => {
      await ruhe(p);
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, name);
      await p.screenshot({path: path.join(HIER, 'bilder', name + '-' + g.name + '.png'), animations:'disabled'});
      console.log(g.name, name);
    };
    await gehe('/');
    await bild('heute-laeuft');
    await p.locator('.einstieg').first().click();
    await p.locator('.stehen').waitFor();
    await bild('fortsetzen');
    await knopf('Stunde beenden').click();
    const mediation = p.locator('.wahl button').nth(3);
    await mediation.click();
    await bild('abschliessen');
    const notiz = await p.locator('.schnellknopf').boundingBox();
    for (const aktion of await p.locator('.abende button').all()) {
      const r = await aktion.boundingBox();
      if (r && notiz) assert.ok(r.y + r.height <= notiz.y || r.x + r.width <= notiz.x, 'Notiz verdeckt ' + await aktion.innerText());
    }
    await p.locator('.abschluss').getByRole('button',{name:'Keine',exact:true}).click();
    await knopf('Stunde beenden').click();
    await knopf('Stunde beenden').click();
    assert.equal(await p.locator('.abschluss .vorschlag button[aria-pressed=true]').first().innerText(),'Workbook S. 24');
    await mediation.click();
    await knopf('Übernehmen und fertig').click();
    await p.getByText('Rückgängig',{exact:false}).last().click();
    await knopf('Stunde beenden').click();
    await mediation.click();
    await knopf('Übernehmen und fertig').click();
    await ruhe(p);
    await p.clock.setFixedTime(new Date('2026-12-02T08:03:00+01:00'));
    await gehe(stunde);
    assert.match(await p.locator('.stehen').innerText(), /Mediation · Sicherung · steht heute vorn/);
    assert.equal(await p.locator('.phasen .phase').filter({hasText:'Mediation'}).count(),1);
    await gehe(sammlung);
    await bild('sammlung');
    await p.getByLabel('Zeit',{exact:true}).first().selectOption({label:'bis 5 Min.'});
    assert.equal(await p.locator('.bereiche .kwrap').count(),14);
    await bild('sammlung-zeit');
    await knopf('Alle zeigen').click();
    await knopf('Kurz und ohne Handys').click();
    await bild('sammlung-ohne-handys');
    await p.locator('.analog article').filter({hasText:'Vier Ecken'}).getByRole('button').click();
    await p.locator('.auftext').filter({hasText:'Wählen ab 16'}).waitFor();
    await gehe(sammlung);
    await knopf('Hilfe zu Galerie').click();
    await bild('sammlung-hilfe');
    await knopf('Probelauf').click();
    await p.locator('[data-test=probelauf]').waitFor({timeout:5000});
    await gehe(sammlung);
    await knopf('Hilfe zu Galerie').click();
    await knopf('Mit diesem Beispiel anlegen').click();
    await p.getByRole('button',{name:'Galerie speichern'}).waitFor();
    await p.clock.setFixedTime(new Date('2026-11-28T10:00:00+01:00'));
    await gehe('/');
    await bild('heute-frei');
    await ctx.close();
  }
  const {p, ctx, gehe} = await app(u, TABLET, zeit, true);
  await gehe(stunde);
  await p.getByRole('button',{name:'Stunde beenden',exact:true}).click();
  await p.locator('.wahl button').nth(3).click();
  await p.getByText('Kein weiterer Unterrichtsblock im Halbjahr.').waitFor({timeout:5000});
  assert.equal(await p.getByRole('button',{name:'Übernehmen und fertig'}).count(),0);
  await p.getByRole('button',{name:'Ohne Übernahme fertig'}).click();
  await ctx.close();
  assert.deepEqual(fehler, []);
  console.log('Unterricht geprüft, einschließlich Halbjahresende.');
} finally {
  await u.ende();
}
