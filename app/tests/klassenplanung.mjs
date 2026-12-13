// Browserabnahme E237: Klassenplanung auf einer Seite, Fähigkeiten ziehen und antippen, Hilfe-Seite.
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
// Der Browser liest den geprüften Build lokal. Die Probe braucht weder Netz noch Abgleich-Dienst.


const browser = await chromium.launch(process.env.LEO_CHROMIUM ? {executablePath:process.env.LEO_CHROMIUM} : {});
try {
  const p = await browser.newPage({viewport:{width:1440,height:960},serviceWorkers:'block'});
  await p.clock.install({ time: new Date('2026-12-14T08:05:00') }); // Montag früh: erste Stunden der Woche
  await p.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== BASIS || url.pathname.startsWith('/abgleich/')) return route.fulfill({status:503,body:'{}'});
    const name = decodeURIComponent(url.pathname).slice(1);
    const file = path.resolve(BUILD, name);
    if (!file.startsWith(BUILD+path.sep) && file !== BUILD) return route.abort();
    const quelle = existsSync(file) && statSync(file).isFile() ? file : path.join(BUILD,'index.html');
    return route.fulfill({contentType:TYP[path.extname(quelle)] ?? 'application/octet-stream',body:readFileSync(quelle)});
  });
  const fehler = [];
  p.on('pageerror', e => fehler.push(e.message));
  const knopf = (el, name) => el.getByRole('button',{name,exact:true});
  const klick = (el, name) => knopf(el,name).click();
  await p.goto(BASIS);
  await p.getByText('Ich habe eine L.E.O.-Datei').click();
  const daten = JSON.parse(readFileSync(SICHERUNG, 'utf8'));
  for (const k of daten.kurse) for (const l of Object.values(k.lernstoff ?? {})) { delete l.runden; delete l.rundenPhase; delete l.fragen; }
  daten.einstellungen.formate = [];
  await p.locator('input[type=file]').setInputFiles({ name: 'fantasie.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(daten)) });
  await p.locator('input[type=password]').first().fill(PW);
  await p.getByRole('button',{name:/Einspielen und starten/}).click();
  await p.locator('input[type=password]').nth(1).fill(PW);
  await p.getByRole('button',{name:/Einspielen und starten/}).click();
  await p.getByRole('button',{name:'Später'}).click({timeout:5000}).catch(() => {});
  const geh = (u) => p.evaluate((x) => { const a = document.createElement('a'); a.href = x; document.body.append(a); a.click(); }, u);

  const kurs = daten.kurse.find((k) => /FOS/i.test(k.name) || k.fach) ;
  await geh(`/planung/${kurs.id}`);
  // 1) Zwei große Reiter, kein Reiter „Klausuren“; Halbjahr, Klausuren und kommende Stunden auf einer Seite
  const band = p.getByRole('navigation',{name:'Ansicht',exact:true});
  await band.waitFor();
  assert.equal(await band.getByRole('button').count(), 2);
  const box = await band.getByRole('button').first().boundingBox();
  assert.ok(box.height >= 60 && box.width >= 300, `Reiter groß genug (${box.width}x${box.height})`);
  assert.match(await band.innerText(), /Halbjahr und Stunden/);
  assert.equal(await p.getByRole('heading',{name:'Kommende Stunden'}).count(), 1);
  assert.equal(await p.getByRole('heading',{name:'Unterrichtsreihen'}).count(), 1);
  assert.equal(await p.getByRole('heading',{name:/Material der Klasse/}).count(), 0);
  // Ziele gehören zur Reihe. Eine Zuordnung darf keine Stunden markieren.
  await p.getByRole('button', { name: '+ Reihe', exact: true }).click();
  const zeile = p.locator('ul.reihen > li').last();
  await zeile.getByLabel('Titel der Reihe').fill('Reiseplanung');
  const ziele = zeile.locator('[data-test=reihenziele]');
  await ziele.getByRole('button', {name: /Fähigkeit/}).click();
  await ziele.getByRole('textbox').fill('Outlining');
  await ziele.getByRole('textbox').press('Enter');
  await ziele.getByRole('button', {name:'Fertig'}).click();
  assert.match(await ziele.innerText(), /Outlining/);
  await p.locator('.blockziele summary').click();
  assert.equal(await p.locator('.fkz .fkb').count(), 0);
  // 2) Fähigkeit anlegen (Name + Beschreibung)
  const fk = p.locator('[data-test=faehigkeiten]');
  await fk.locator('[data-test=fk-anlegen]').click();
  await fk.getByLabel('Name der neuen Fähigkeit').fill('Erörtern');
  await fk.getByLabel('Beschreibung der neuen Fähigkeit').fill('Pro und Contra abwägen');
  await fk.locator('[data-test=fk-neu]').click();
  await fk.getByLabel('Name der neuen Fähigkeit').fill('Mediation');
  await fk.locator('[data-test=fk-neu]').click();
  await fk.locator('[data-test=fk-anlegen]').click(); // fertig
  assert.equal(await fk.locator('[data-test=fk-chip]').count(), 3);
  assert.match(await fk.locator('[data-test=fk-chip]').nth(1).innerText(), /Erörtern.*Pro und Contra/s);
  // 3) Ziehen auf einen Block der Fähigkeiten-Spur
  const zellen = p.locator('.fkz');
  await zellen.first().waitFor();
  const ziel = zellen.nth(2);
  await ziel.scrollIntoViewIfNeeded();
  const q = await fk.locator('[data-test=fk-chip]').nth(1).boundingBox();
  const z = await ziel.boundingBox();
  await p.mouse.move(q.x + 20, q.y + q.height / 2);
  await p.mouse.down();
  await p.mouse.move(q.x + 60, q.y + q.height / 2 - 20, { steps: 4 });
  await p.mouse.move(z.x + z.width / 2, z.y + z.height / 2, { steps: 8 });
  await p.mouse.up();
  await ziel.locator('.fkb').first().waitFor();
  assert.equal(await ziel.locator('.fkb').count(), 1);
  const schluessel = await ziel.getAttribute('data-fkblock');
  // 4) Antippen: Fähigkeit wählen, dann Block antippen; Antippen des Streifens entfernt wieder
  await fk.locator('[data-test=fk-chip]').nth(2).click();
  assert.equal(await fk.locator('[data-test=fk-chip]').nth(2).getAttribute('aria-pressed'), 'true');
  await zellen.nth(2).click({ position: { x: 4, y: 3 } });
  assert.equal(await zellen.nth(2).locator('.fkb').count(), 2);
  await zellen.nth(2).locator('.fkb').first().click();
  assert.equal(await zellen.nth(2).locator('.fkb').count(), 1);
  if (BILDER) { await p.locator('[data-test=faehigkeiten]').scrollIntoViewIfNeeded(); await p.evaluate(() => window.scrollTo(0, 0)); await p.screenshot({ path: path.join(BILDER, 'seite.png'), fullPage: true }); }
  // 5) Alte Adressen führen auf dieselbe Seite; Stundenblatt öffnet über ?stunde=
  await geh(`/planung/${kurs.id}?ansicht=klausuren`);
  await p.getByRole('heading',{name:'Kommende Stunden'}).waitFor();
  assert.equal(await p.getByRole('navigation',{name:'Ansicht',exact:true}).locator('[aria-pressed=true]').innerText().then((t) => /Halbjahr und Stunden/.test(t)), true);
  // Methode ohne Phasen planen und beim erneuten Öffnen als erledigt wiederfinden.
  const stunde = p.locator('.demnaechst button.zl.leer').first();
  await stunde.click();
  const blatt = p.locator('.blatt');
  await blatt.locator('.methoden > summary').click();
  await blatt.getByRole('button', { name: 'Stationenlernen', exact: true }).click();
  await blatt.getByRole('button', { name: 'Vorbereitet', exact: true }).click();
  await blatt.getByRole('button', { name: 'Stundenblatt schließen' }).click();
  await p.locator('.demnaechst button.zl.fertig').filter({ hasText: 'Stationenlernen' }).first().click();
  await blatt.locator('.methoden > summary').click();
  await blatt.locator('.mplan > summary').click();
  await blatt.getByRole('button', { name: 'Beispiel einsetzen' }).click();
  await blatt.getByRole('button', { name: 'Wahlstation Reading' }).click();
  await blatt.getByText('1 Pflicht · 2 Wahl', {exact:false}).waitFor();
  await blatt.getByRole('button', { name: 'Stundenblatt schließen' }).click();
  // 6) Woche bleibt ein eigener Reiter
  await p.locator('[data-test=reiter-woche]').click();
  await p.getByRole('heading',{name:/^Woche ab/}).waitFor();
  // 7) Hilfe: Fragezeichen führt zur bebilderten Anleitung
  await p.locator('[data-test=planung-hilfe]').click();
  await p.locator('[data-test=planung-hilfe-seite]').waitFor();
  assert.equal(await p.locator('.schritt').count(), 6);
  await p.getByRole('heading',{name:'Fähigkeiten festlegen'}).waitFor();
  if (BILDER) { await p.screenshot({ path: path.join(BILDER, 'hilfe.png'), fullPage: true }); }
  assert.deepEqual(fehler, [], 'keine Seitenfehler');
  console.log('klassenplanung: Reiter, eine Seite, Fähigkeiten anlegen/ziehen/antippen, Hilfe geprüft.');
} finally { await browser.close(); }
