// Aufruf nach dem Bau beider Ausgaben aus app/ mit node ../docs/qa/architektur-live/sitzungen.mjs.
// Lokale Wegwerfprofile und eigener Testdienst. Nur Anzahlen und Wahrheitswerte ausgeben.
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { mkdtempSync, readFileSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { once } from 'node:events';

const app = path.resolve(import.meta.dirname, '../../../app');
const { chromium } = createRequire(path.join(app, 'package.json'))('playwright');
const pw = 'nur-Test-4321';
const tmp = mkdtempSync(path.join(tmpdir(), 'leo-sitzungen-'));
process.env.ABGLEICH_DATEN = path.join(tmp, 'dienst');
process.env.LEO_EINLADUNG = 'nur-synthetische-tests-321';
const { dienst } = await import('../../../app/abgleich/server.mjs');
const server = [];
async function starten(s) {
  server.push(s);
  s.listen(0, '127.0.0.1');
  await once(s, 'listening');
  return 'http://127.0.0.1:' + s.address().port;
}
const backend = await starten(dienst());
const typen = {'.html':'text/html', '.css':'text/css', '.js':'text/javascript', '.woff2':'font/woff2', '.svg':'image/svg+xml', '.png':'image/png', '.json':'application/json'};
function web(ordner) {
  const basis = path.resolve(app, ordner);
  return starten(http.createServer((q, r) => {
    const pfad = new URL(q.url, 'http://localhost').pathname;
    if (pfad.startsWith('/abgleich/')) {
      const anfrage = http.request(backend + q.url, { method:q.method, headers:q.headers }, a => {
        r.writeHead(a.statusCode, a.headers);
        a.pipe(r);
      });
      anfrage.on('error', () => { r.writeHead(502); r.end(); });
      return q.pipe(anfrage);
    }
    let f = path.join(basis, pfad);
    if (!f.startsWith(basis + path.sep) || !statSync(f, {throwIfNoEntry:false})?.isFile()) f = path.join(basis, 'index.html');
    r.writeHead(200, {'content-type':typen[path.extname(f)] || 'application/octet-stream'});
    r.end(readFileSync(f));
  }));
}
const leo = await web('build'), live = await web('build-live');
async function oeffnen() {
  const ctx = await chromium.launchPersistentContext(path.join(tmp,'profil'), {
    executablePath:process.env.LEO_CHROMIUM || undefined, serviceWorkers:'block'
  });
  await ctx.route('**/*', r => [leo,live].includes(new URL(r.request().url()).origin) ? r.continue() : r.abort());
  return ctx;
}
let ctx;
const knopf = (p, name) => p.getByRole('button',{name,exact:true});
const start = p => p.getByRole('heading', { name:'Jetzt starten' }).waitFor();
const neu = p => knopf(p,'Festlegen und starten');
const feld = p => p.locator('[data-test=schnell-namen]');
const testname = 'Probe Vorname';
const sichtbar = p => feld(p).evaluateAll((felder, name) => felder.some(f => f.value.includes(name) && f.getClientRects().length > 0), testname);
const anzahl = (p, dbName = 'leo') => p.evaluate(async name => {
  const db = await new Promise((ok, nein) => {
    const r = indexedDB.open(name);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => nein(r.error);
  });
  try {
    const n = {};
    for (const art of ['kurse','schueler','fehlzeiten','mitarbeit']) {
      const r = db.transaction(art).objectStore(art).count();
      n[art] = await new Promise((ok, nein) => { r.onsuccess = () => ok(r.result); r.onerror = () => nein(r.error); });
    }
    return n;
  } finally { db.close(); }
}, dbName);
try {
  ctx = await oeffnen();
  let privat = await ctx.newPage();
  await privat.goto(leo);
  await privat.getByText('Ich habe eine L.E.O.-Datei').click();
  await privat.locator('input[type=file]').setInputFiles(path.join(app,'../docs/testfaelle/fantasie-sicherung.json'));
  for (const i of [0,1]) {
    await privat.locator('input[type=password]').nth(i).fill(pw);
    await privat.getByRole('button',{name:/Einspielen und starten/}).click();
  }
  await privat.locator('#hauptinhalt').waitFor();
  await privat.getByRole('button',{name:'Später'}).click({timeout:3000}).catch(()=>{});
  const vorher = await anzahl(privat);
  assert.ok(vorher.schueler > 0 && vorher.kurse > 0);
  console.log('Privates Testprofil', vorher);

  const a = await ctx.newPage();
  await a.goto(live);
  await neu(a).waitFor();
  await a.evaluate(() => localStorage.setItem('live:leo-fremd','1'));
  await a.reload();
  for (const i of [0,1]) await a.locator('input[type=password]').nth(i).fill(pw);
  await neu(a).click();
  await start(a);
  const lokal = await anzahl(a,'leo-live');
  console.log('Live vor dem Abgleich', lokal);
  assert.ok(Object.values(lokal).every(n => n === 0));
  // Ein echter Eintrag im Verlauf, damit Zurück auf eine Live-Seite führt.
  await a.goto(live+'/methoden');
  await feld(a).waitFor();
  await a.goto(live);
  await start(a);
  const b = await ctx.newPage();
  await b.goto(live + '/methoden');
  await b.locator('input[type=password]').first().fill(pw);
  await knopf(b,'Entsperren').click();
  await feld(b).fill(testname);
  assert.equal(await sichtbar(b), true);
  await knopf(a,'Unterricht beenden').click();
  await knopf(a,'Jetzt beenden').click();
  await a.waitForURL(/abgemeldet=1/);
  await Promise.all([neu(a).waitFor(), neu(b).waitFor()]);
  const nameNachEnde = await sichtbar(b);
  const schluessel = await b.evaluate(() => !!sessionStorage.getItem('live:leo-schluessel'));
  console.log('Nach Abmeldung', { nameNachEnde, schluessel, aBereit:await neu(a).isVisible() });
  await b.reload({waitUntil:'domcontentloaded'});
  await neu(a).waitFor({timeout:15000});
  await neu(b).or(feld(b)).or(knopf(b,'Entsperren')).first().waitFor();
  const nachLaden = await b.evaluate(() => ({
    name: !!document.querySelector('[data-test=schnell-namen]')?.value,
    offen: !!document.querySelector('[data-test=schnell-namen]'),
    schluessel: !!sessionStorage.getItem('live:leo-schluessel'),
    entsperrt: sessionStorage.getItem('live:leo-entsperrt') === '1'
  }));
  console.log('B nach Neuladen', nachLaden);
  await a.goBack();
  await neu(a).or(feld(a)).or(knopf(a,'Entsperren')).first().waitFor();
  const zurueck = await feld(a).isVisible();
  console.log('Zurück in A', { methodenOffen:zurueck, einrichtung:await neu(a).isVisible() });
  await a.close(); await b.close();
  await ctx.close();
  ctx = await oeffnen();
  privat = await ctx.newPage();
  await privat.goto(leo);
  await privat.locator('input[type=password]').first().fill(pw);
  await knopf(privat, 'Entsperren').click();
  await privat.locator('#hauptinhalt').waitFor();
  const c = await ctx.newPage();
  await c.goto(live);
  await neu(c).waitFor({timeout:15000});
  assert.deepEqual(await anzahl(privat),vorher);
  console.log('Browserneustart mit demselben Profil, Live zeigt Neueinrichtung, persönliche Zählwerte unverändert');

  // Absichtlich dasselbe Backend für beide Herkünfte. Live darf es nicht persönlich nutzen.
  await privat.goto(leo+'/mehr#daten');
  const karte = privat.locator('#teil-daten');
  await karte.getByRole('radio',{name:/Über meinen Server/}).click();
  await karte.getByLabel(/Benutzername/).fill('lehrkraft');
  await karte.getByLabel(/L\.E\.O\.-Passwort/).fill(pw);
  await knopf(karte,'Verbinden').click();
  await karte.getByLabel(/Einladungscode/).fill(process.env.LEO_EINLADUNG);
  const hoch = privat.waitForResponse(r => r.url().endsWith('/abgleich/aenderungen') && r.request().method()==='POST');
  await karte.getByRole('button',{name:/Konto anlegen und verbinden/}).click();
  assert.ok((await hoch).ok());
  const kontozugriffe = [];
  c.on('request', r => {
    const pfad = new URL(r.url()).pathname;
    if (pfad.startsWith('/abgleich/') && !pfad.startsWith('/abgleich/mit/')) kontozugriffe.push(pfad);
  });
  await c.reload();
  await neu(c).waitFor();
  assert.equal(await c.getByText(/Server-Abgleich|USB-Stick/).count(), 0);
  for (const i of [0,1]) await c.locator('input[type=password]').nth(i).fill(pw);
  await neu(c).click();
  await start(c);
  await c.goto(live+'/mehr#daten');
  await c.locator('[data-test=briefkasten]').waitFor();
  assert.equal(await c.locator('#teil-daten [role=radio]').count(), 0);
  assert.deepEqual(kontozugriffe, []);
  const nachher = await anzahl(c,'leo-live');
  console.log('Live bei bestehendem Privatkonto', nachher);
  const vollabgleich = Object.keys(vorher).some(art => nachher[art] > lokal[art]);
  if (process.argv.includes('--streng')) {
    assert.equal(zurueck,false);
    assert.ok(!Object.values(nachLaden).some(Boolean));
  }
  if (process.argv.includes('--streng')) assert.deepEqual({nameNachEnde,schluessel,vollabgleich},{nameNachEnde:false,schluessel:false,vollabgleich:false});
} finally {
  await ctx?.close();
  for (const s of server) { s.close(); s.closeAllConnections(); }
  rmSync(tmp,{recursive:true,force:true});
}
