// Planung absichern (Auftrag 03, E231): Ziehen per Finger am iPad (Touch-Emulation über CDP, pointerType touch).
// Ablauf im Stundenblatt umsortieren, Reihe im Zeitstrahl verlängern und umsortieren, jeweils ohne dass die Seite scrollt,
// gespeichert und mit „Rückgängig“ zurückzunehmen. Echtes iPad bleibt ungetestet.
import assert from 'node:assert/strict';

import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, devices } from 'playwright';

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
  const ctx = await browser.newContext({ ...devices['iPad (gen 7) landscape'], serviceWorkers:'block' });
  const p = await ctx.newPage();
  await p.clock.install({ time: new Date('2026-12-14T08:05:00') });
  const cdp = await ctx.newCDPSession(p);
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
  await p.locator('input[type=file]').setInputFiles(SICHERUNG);
  await p.locator('input[type=password]').first().fill(PW);
  await p.getByRole('button',{name:/Einspielen und starten/}).click();
  await p.locator('input[type=password]').nth(1).fill(PW);
  await p.getByRole('button',{name:/Einspielen und starten/}).click();
  await p.getByRole('button',{name:'Später'}).click({timeout:5000}).catch(() => {});
  // Finger ziehen: von (x0,y0) nach (x1,y1) in Schritten
  async function finger(x0, y0, x1, y1, schritte = 8) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
    for (let i = 1; i <= schritte; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / schritte, y: y0 + (y1 - y0) * i / schritte }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  const mitte = async (loc) => { const b = await loc.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const scrolls = () => p.evaluate(() => [scrollY, ...[...document.querySelectorAll('*')].filter((e) => e.scrollTop > 0).map((e) => e.scrollTop)].join(','));
  const innen = (u) => p.evaluate((u) => { const a = document.createElement('a'); a.href = u; document.body.append(a); a.click(); }, u);
  const rueckgaengig = () => p.locator('.hinweis, [role=status]').getByRole('button', { name: 'Rückgängig' }).first().click();

  // ===== 1. Ablauf im Stundenblatt =====
  await innen('/planung');
  await p.locator('button.st', { hasText: '1FOS 26-2 · Englisch' }).first().click();
  const blatt = p.locator('.blatt');
  await blatt.waitFor();
  if (!(await blatt.locator('[data-phase]').count())) await blatt.getByRole('button', { name: 'Einstieg · Erarbeitung · Sicherung' }).click();
  const titel = () => blatt.locator('[data-phase] input:not([type=number])').evaluateAll((l) => l.map((x) => x.value));
  const vorher = await titel();
  assert.ok(vorher.length >= 3, 'mindestens drei Phasen');
  const s0 = await scrolls();
  const [gx, gy] = await mitte(blatt.locator('[data-phase="0"] .griff'));
  const [, zy] = await mitte(blatt.locator('[data-phase="2"]'));
  await finger(gx, gy, gx, zy);
  const nachher = await titel();
  assert.deepEqual(nachher, [vorher[1], vorher[2], vorher[0], ...vorher.slice(3)], 'Phase 1 liegt an Stelle 3');
  assert.equal(await scrolls(), s0, 'Seite scrollt beim Ziehen nicht');
  await rueckgaengig();
  assert.deepEqual(await titel(), vorher, 'Rückgängig stellt den Ablauf wieder her');
  // Tastatur-Ersatz: Pfeilknopf
  await blatt.getByRole('button', { name: 'Phase nach unten' }).first().click();
  assert.deepEqual((await titel()).slice(0, 2), [vorher[1], vorher[0]]);
  await blatt.getByRole('button', { name: 'Phase nach oben' }).nth(1).click();
  assert.deepEqual(await titel(), vorher);
  console.log('Stundenblatt: Ablauf per Finger umsortiert, ohne Scrollen, Rückgängig und Pfeile geprüft');

  // ===== 1b. Leere Stunde mit nur einer Methode vorbereiten, wieder öffnen und ergänzen =====
  await blatt.getByRole('button', { name: 'Stundenblatt schließen' }).click();
  // Nur reguläre Unterrichtsblöcke lassen sich als vorbereitet markieren.
  const unterricht = p.locator('button.st:not(.ka):not(.aus)', { hasText: '1FOS 26-2 · Englisch' }).first();
  await unterricht.click();
  await blatt.waitFor();
  const leeren = blatt.getByRole('button', { name: 'Leeren', exact: true });
  if (await leeren.count()) await leeren.click();
  assert.equal(await blatt.locator('[data-phase]').count(), 0);
  // Nach dem Leeren steht die Seitenleiste noch bei den Aktionen am unteren Ende.
  await blatt.locator('.kopf').first().scrollIntoViewIfNeeded();
  const methoden = blatt.locator('details.methoden');
  await methoden.locator(':scope > summary').click();
  await blatt.locator('details.methoden[open]').waitFor();
  const stationen = methoden.getByRole('button', { name: 'Stationenlernen', exact: true });
  await stationen.click();
  assert.equal(await stationen.getAttribute('aria-pressed'), 'true', 'Stationenlernen ausgewählt');
  assert.equal(await blatt.locator('[data-phase]').count(), 0);
  await blatt.getByRole('button', { name: 'Vorbereitet', exact: true }).click();
  await blatt.locator('.bereit[aria-pressed=true]').waitFor();
  await blatt.getByRole('button', { name: 'Stundenblatt schließen' }).click();
  const vorbereitet = p.locator('button.st.fertig', { hasText: '1FOS 26-2 · Englisch' }).filter({hasText: 'Stationenlernen'}).first();
  await vorbereitet.click();
  await methoden.locator(':scope > summary').click();
  await blatt.locator('details.methoden[open]').waitFor();
  await methoden.locator('.mplan > summary').click();
  await methoden.getByRole('button', { name: 'Beispiel einsetzen' }).click();
  await methoden.getByRole('button', { name: 'Wahlstation Reading' }).click();
  await methoden.getByText('1 Pflicht · 2 Wahl', {exact:false}).waitFor();
  await methoden.getByLabel('Name der Vorlage').fill('Stationen FOS');
  await methoden.getByRole('button', {name:'Als Vorlage sichern'}).click();
  await methoden.getByRole('button', { name: 'Stationenlernen', exact: true }).click();
  await methoden.getByRole('button', {name:'Stationen FOS · Stationenlernen'}).click();
  await methoden.locator('.mplan > summary').click();
  await methoden.getByText('1 Pflicht · 2 Wahl', {exact:false}).waitFor();
  console.log('Methoden: Kurzplanung ohne Phasen, Wochenansicht, Stationen und eigene Vorlage geprüft');

  // ===== 2. Zeitstrahl: Reihe verlängern und umsortieren =====
  await blatt.getByRole('button', { name: 'Stundenblatt schließen' }).click();
  await innen('/planung/f-fos11e?ansicht=halbjahr');
  const balken = p.locator('.balken');
  await balken.first().waitFor();
  // Der Zeitstrahl rollt beim Öffnen auf „heute“ (E270); gezogen wird an der ersten Reihe ganz links.
  await p.locator('.gantt').evaluate((e) => { e.scrollLeft = 0; });
  const namen = () => p.locator('.zeile .name .t').allInnerTexts();
  const zahl = () => p.locator('.zeile .name .zahl').first().innerText();
  const b0 = await zahl();
  const s1 = await scrolls();
  const rand = balken.first().locator('.rand');
  const rb = await rand.boundingBox();
  const spalte = await p.locator('.sp').first().boundingBox();
  await finger(rb.x + rb.width / 2, rb.y + rb.height / 2, rb.x + rb.width / 2 + spalte.width * 2.2, rb.y + rb.height / 2);
  const b1 = await zahl();
  assert.notEqual(b1, b0, 'Blöcke geändert');
  assert.equal(await scrolls(), s1, 'Seite scrollt beim Verlängern nicht');
  await rueckgaengig();
  assert.equal(await zahl(), b0, 'Rückgängig: alte Blockzahl');
  const n0 = await namen();
  const [bx, by] = await mitte(balken.first().locator('.btext'));
  const hoehe = (await p.locator('.zeile').first().boundingBox()).height;
  await finger(bx - 30, by, bx - 30, by + hoehe * 1.1);
  const n1 = await namen();
  assert.deepEqual(n1.slice(0, 2), [n0[1], n0[0]], 'erste Reihe an Stelle 2');
  assert.equal(await scrolls(), s1, 'Seite scrollt beim Umsortieren nicht');
  await rueckgaengig();
  assert.deepEqual(await namen(), n0, 'Rückgängig: alte Reihenfolge');
  console.log(`Zeitstrahl: Reihe per Finger ${b0} → ${b1} Blöcke und umsortiert, ohne Scrollen, Rückgängig geprüft`);
  // Vorschau verändert die vorhandene Planung nicht. Übernahme hängt genau drei Reihen an.
  const reihen = p.locator('ul.reihen > li');
  const vorherAnzahl = await reihen.count();
  await p.getByRole('button', { name: 'Beispiele zeigen', exact: true }).click();
  await p.locator('.beispiele').waitFor();
  assert.equal(await p.locator('.beispiele li').count(), 3);
  assert.equal(await reihen.count(), vorherAnzahl);
  await p.getByRole('button', { name: '3 Beispiele anhängen', exact: true }).click();
  await reihen.nth(vorherAnzahl + 2).waitFor();
  assert.equal(await reihen.count(), vorherAnzahl + 3);
  for (const width of [1024, 1920, 2048, 2560, 3840]) {
    await p.setViewportSize({ width, height: 1100 });
    const spalten = await p.locator('.grobplan').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length);
    assert.equal(spalten, width > 1920 ? 2 : 1, 'Spalten bei ' + width);
    assert.ok(await p.locator('.grobplan').evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'Breite ' + width);
  }
  assert.deepEqual(fehler, []);
  console.log('planungziehen: alles gut');
} finally {
  await browser.close();
}
