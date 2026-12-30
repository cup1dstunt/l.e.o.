// Ersatz für die gestrichenen Handy-Punkte der Testseite (E262): die echte App als Lehrkraft (Schnellstart, mit dem
// echten Abgleich-Dienst verbunden) und mehrere echte Handy-Seiten /m/. Prüft: „mit Namen“ vorgewählt und Hinweis bei
// „anonym“, Themenvergabe (wer zuerst kommt), Leserennen (jedes Handy findet seine eigene Zeile), Tafel beenden
// (Auswahl, Runde bleibt erreichbar) und Runde beenden (alle Handys zeigen „Runde beendet“).
// Den Quiz-Wettkampf prüft tests/quizspiel.mjs. Aufruf: npm run build && node tests/handyrunden.mjs (LEO_BILDER=Ordner)
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFileSync, existsSync, statSync, mkdtempSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const hier = path.dirname(fileURLToPath(import.meta.url));
const BUILD = path.join(hier, '..', 'build');
const SICHERUNG = path.join(hier, '..', '..', 'docs', 'testfaelle', 'fantasie-sicherung.json');
const PW = 'rundgang-1234';
const EINLADUNG = 'handy-runden-test-2026';
const BILDER = process.env.LEO_BILDER;
if (!existsSync(path.join(BUILD, 'm', 'index.html'))) { console.error('Erst bauen: npm run build'); process.exit(1); }
if (BILDER) mkdirSync(BILDER, { recursive: true });

const ordner = mkdtempSync(path.join(tmpdir(), 'leo-handyrunden-'));
process.env.ABGLEICH_DATEN = ordner;
process.env.LEO_EINLADUNG = EINLADUNG;
const { dienst } = await import('../abgleich/server.mjs');
const ab = dienst().listen(0, '127.0.0.1');
await new Promise((r) => ab.once('listening', r));
const TYP = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const web = http.createServer((q, r) => {
  const p = decodeURIComponent((q.url ?? '/').split('?')[0]);
  if (p.startsWith('/abgleich/')) {
    const w = http.request({ host: '127.0.0.1', port: ab.address().port, path: q.url, method: q.method, headers: q.headers }, (a) => { r.writeHead(a.statusCode ?? 502, a.headers); a.pipe(r); });
    w.on('error', () => { r.writeHead(502); r.end(); });
    return q.pipe(w);
  }
  let f = path.join(BUILD, p.endsWith('/') ? p + 'index.html' : p);
  if (!f.startsWith(BUILD) || !existsSync(f) || statSync(f).isDirectory()) {
    if (p.startsWith('/_app/') || p.includes('.')) { r.writeHead(404); return r.end(); }
    f = path.join(BUILD, 'index.html');
  }
  r.writeHead(200, { 'content-type': TYP[path.extname(f)] ?? 'application/octet-stream', date: new Date().toUTCString() });
  r.end(readFileSync(f));
}).listen(0, '127.0.0.1');
await new Promise((r) => web.once('listening', r));
const BASIS = `http://127.0.0.1:${web.address().port}`;

const browser = await chromium.launch(process.env.LEO_CHROMIUM ? { executablePath: process.env.LEO_CHROMIUM } : {});
const fehler = [];
async function seite(name, viewport) {
  const ctx = await browser.newContext({ viewport, serviceWorkers: 'block' });
  await ctx.route(/\/WebUntis\/|openholidaysapi|\/ferien\//, (r) => r.fulfill({ status: 503, body: '{}' }));
  const p = await ctx.newPage();
  p.on('pageerror', (e) => fehler.push(`${name}: ${e.message.split('\n')[0]}`));
  p.setDefaultTimeout(20000);
  return p;
}
const bild = async (p, n) => { if (BILDER) await p.screenshot({ path: path.join(BILDER, `${n}.png`) }); };
/** Handy öffnet die Runde mit dem Code von der Tafel und tippt seinen Namen an. */
async function handy(code, name) {
  const p = await seite(name ?? 'anonym', { width: 390, height: 844 });
  await p.goto(`${BASIS}/m/#${code}`);
  if (name) {
    await p.getByRole('button', { name, exact: true }).click();
    await p.getByText(`Du bist ${name}`).waitFor();
  }
  return p;
}

try {
  // ---------- Lehrkraft: Sicherung einspielen, mit dem Server verbinden ----------
  const l = await seite('Lehrkraft', { width: 1440, height: 960 });
  await l.goto(BASIS + '/');
  await l.getByText('Ich habe eine L.E.O.-Datei').click();
  await l.locator('input[type=file]').setInputFiles(SICHERUNG);
  await l.locator('input[type=password]').first().fill(PW);
  await l.getByRole('button', { name: /Einspielen und starten/ }).click();
  await l.locator('input[type=password]').nth(1).fill(PW);
  await l.getByRole('button', { name: /Einspielen und starten/ }).click();
  await l.getByRole('button', { name: 'Später' }).click({ timeout: 5000 }).catch(() => {});
  // ohne Neuladen weiter (sonst wäre wieder das Passwort fällig)
  const geh = (u) => l.evaluate((x) => { const a = document.createElement('a'); a.href = x; document.body.append(a); a.click(); a.remove(); }, u);
  await geh('/mehr#daten');
  const karte = l.locator('#teil-daten');
  await karte.getByRole('radio', { name: /Über meinen Server/ }).click();
  await karte.getByLabel(/Benutzername/).fill('lehrkraft');
  await karte.getByLabel(/L\.E\.O\.-Passwort/).fill(PW);
  await karte.getByRole('button', { name: /^Verbinden$/ }).click();
  await karte.getByLabel(/Einladungscode/).fill(EINLADUNG);
  await karte.getByRole('button', { name: /Konto anlegen und verbinden/ }).click();
  await karte.getByRole('button', { name: /Konto anlegen und verbinden/ }).waitFor({ state: 'detached' });

  const NAMEN = ['Anna A.', 'Ben B.', 'Cem C.', 'Dana D.', 'Emil E.', 'Fatma F.'];
  const EINGABE = 'Anna Alt\nBen Berg\nCem Can\nDana Dorn\nEmil Ems\nFatma Fil';
  const mit = l.locator('section', { has: l.getByRole('button', { name: /Starten und an die Tafel|Frage stellen|Neue Frage/ }) }).last();
  const tafelCode = async () => (await l.locator('p.code').first().innerText()).replace(/\D/g, '');
  const tafelZu = async () => {
    await l.getByRole('button', { name: 'Beenden', exact: true }).last().click();
    await l.getByRole('heading', { name: 'Tafel beendet' }).waitFor();
  };

  // ---------- 1. Anonym-Hinweis ----------
  await geh('/schnellstart');
  await l.locator('[data-test=schnell-namen]').fill(EINGABE);
  await l.getByText('6 Namen erkannt').waitFor();
  const mitNamen = l.getByRole('button', { name: 'mit Namen', exact: true }), anonym = l.getByRole('button', { name: 'anonym', exact: true });
  assert.equal(await mitNamen.getAttribute('aria-pressed'), 'true', '„mit Namen“ ist vorgewählt');
  assert.equal(await l.getByText(/Du kannst Unfug niemandem zuordnen/).count(), 0, 'ohne „anonym“ kein Hinweis');
  await anonym.click();
  const hinweis = l.getByText(/Du kannst Unfug niemandem zuordnen/);
  await hinweis.waitFor();
  assert.match(await hinweis.getAttribute('class'), /warn-text/, 'Hinweis in Warnfarbe');
  await bild(l, '1-anonym-hinweis');
  await mitNamen.click();
  console.log('ok Anonym-Hinweis');

  // ---------- 2. Themenvergabe ----------
  await l.locator('details.weitere summary').click().catch(() => {});
  await l.getByRole('button', { name: 'Themenvergabe', exact: true }).click();
  await l.getByRole('textbox', { name: 'Frage', exact: true }).fill('Referatsthemen');
  await l.getByRole('textbox', { name: 'Thema 1', exact: true }).fill('Venedig');
  await l.getByRole('textbox', { name: 'Thema 2', exact: true }).fill('Barcelona');
  await l.getByRole('button', { name: '+ Thema' }).click();
  await l.getByRole('textbox', { name: 'Thema 3', exact: true }).fill('Mallorca');
  await l.getByRole('button', { name: 'Starten und an die Tafel' }).click();
  let code = await tafelCode();
  assert.equal(code.length, 6, 'Code an der Tafel');
  const a = await handy(code, 'Anna A.'), b = await handy(code, 'Ben B.'), c = await handy(code, 'Cem C.');
  // vergebener Name ist am nächsten Handy gesperrt
  const d = await seite('viertes', { width: 390, height: 844 });
  await d.goto(`${BASIS}/m/#${code}`);
  assert.equal(await d.getByRole('button', { name: 'Anna A.', exact: true }).isDisabled(), true, 'vergebener Name grau');
  const thema = (p, t) => p.locator('.wahl button').filter({ hasText: t });
  for (const p of [a, b]) await thema(p, 'Venedig').waitFor();
  await thema(a, 'Venedig').click();
  await a.getByText('Du hast: „Venedig“').waitFor();
  // Platz ist weg: bei allen anderen gesperrt
  await b.locator('.wahl button[disabled]').filter({ hasText: 'Venedig' }).waitFor();
  // zwei greifen fast gleichzeitig nach demselben Thema: genau einer bekommt es, der andere erfährt es
  await Promise.all([thema(b, 'Barcelona').click(), thema(c, 'Barcelona').click()]);
  const lage = async (p) => (await p.locator('main').innerText().catch(() => ''));
  const bis = Date.now() + 20000;
  let tb = '', tc = '';
  while (Date.now() < bis) {
    [tb, tc] = [await lage(b), await lage(c)];
    if ([tb, tc].filter((t) => t.includes('Du hast: „Barcelona“')).length === 1 && [tb, tc].filter((t) => t.includes('schon vergeben')).length === 1) break;
    await l.waitForTimeout(300);
  }
  assert.equal([tb, tc].filter((t) => t.includes('Du hast: „Barcelona“')).length, 1, `genau einer hat Barcelona:\n${tb}\n---\n${tc}`);
  assert.equal([tb, tc].filter((t) => t.includes('schon vergeben')).length, 1, `der andere erfährt es:\n${tb}\n---\n${tc}`);
  const verlierer = tb.includes('schon vergeben') ? b : c;
  await thema(verlierer, 'Mallorca').click();
  await verlierer.getByText('Du hast: „Mallorca“').waitFor();
  await a.getByText('Du hast: „Venedig“').waitFor();
  await bild(a, '2-themen-handy');
  console.log('ok Themenvergabe');

  // ---------- 3. Tafel beenden: Auswahl, Runde bleibt ----------
  await tafelZu();
  await bild(l, '3-tafel-beendet');
  assert.ok(await l.locator('.ende .kachel').count() >= 2, 'Auswahl mit Kacheln');
  await l.locator('.ende .kachel.haupt').click();
  await l.getByRole('button', { name: 'Neue Frage' }).waitFor();
  await a.getByText('Du hast: „Venedig“').waitFor();
  console.log('ok Tafel beenden');

  // ---------- 4. Runde beenden: alle Handys erfahren es ----------
  await l.getByRole('button', { name: 'Beenden', exact: true }).click();
  await l.getByRole('button', { name: /^(Ja, beenden|Runde beenden)$/ }).click({ timeout: 2000 }).catch(() => {});
  for (const p of [a, b, c]) await p.getByRole('heading', { name: 'Runde beendet' }).waitFor();
  console.log('ok Runde beenden');
  for (const p of [a, b, c, d]) await p.context().close();

  // ---------- 5. Leserennen: jedes Handy findet seine eigene Zeile ----------
  await geh('/planung?reiter=interaktiv');
  await l.getByRole('button', { name: 'Neues Leserennen', exact: true }).click();
  const ed = l.locator('.editor');
  await ed.getByLabel('Titel', { exact: true }).fill('Work placement');
  await ed.getByRole('button', { name: 'Beispiel einfügen (work placement)', exact: true }).click();
  await ed.getByRole('button', { name: 'Speichern', exact: true }).last().click();
  await geh('/schnellstart');
  await l.getByRole('button', { name: /Ergebnisse entfernen/ }).click({ timeout: 3000 }).catch(() => {});
  await l.locator('[data-test=schnell-namen]').fill(EINGABE);
  await l.locator('button.chip.runde', { hasText: 'Work placement' }).click();
  await l.getByRole('button', { name: 'Starten und an die Tafel' }).click();
  code = await tafelCode();
  const handys = [];
  for (const n of NAMEN.slice(0, 4)) handys.push(await handy(code, n));
  for (const p of handys) await p.getByRole('button', { name: 'Zu den Aufgaben' }).click();
  // Aufgabe 1 ist eine Auswahl. Anna und Cem antworten richtig, Ben falsch, Dana gar nicht.
  const [anna, ben, cem, dana] = handys;
  const richtig = 'at a bike shop in Leeds', falsch = 'at a hotel in London'; // lib/lesebau, BEISPIEL_AUFGABEN
  const waehlen = (p, t) => p.locator('.wahl button').filter({ hasText: t }).click();
  await waehlen(anna, richtig);
  await waehlen(ben, falsch);
  await anna.getByText(/^Richtig/).waitFor();
  await ben.getByText('Leider falsch.').waitFor();
  await waehlen(cem, richtig);
  await cem.getByText(/^Richtig/).waitFor();
  const stand = (p) => p.locator('.oben .uhr').innerText();
  await l.waitForTimeout(3000); // noch ein Abfragetakt: fremde Stände dürfen nichts verschieben
  const n = (await stand(anna)).split('/')[1];
  assert.deepEqual([await stand(anna), await stand(ben), await stand(cem), await stand(dana)], [`1/${n}`, `0/${n}`, `1/${n}`, `0/${n}`], 'jedes Handy zeigt seinen eigenen Stand');
  assert.equal(await dana.getByText('Leider falsch.').count() + await anna.getByText('Leider falsch.').count(), 0, 'Pause nur beim falschen Handy');
  await bild(anna, '4-lesen-handy-anna');
  await bild(l, '4-lesen-tafel');
  await l.getByRole('dialog', { name: 'Tafel-Ansicht' }).getByRole('button', { name: 'Rennen beenden und Ergebnis zeigen' }).click();
  for (const [p, soll] of [[anna, 1], [ben, 0], [cem, 1], [dana, 0]]) {
    await p.getByRole('heading', { name: 'Leserennen beendet' }).waitFor();
    assert.match(await p.locator('.mitte').innerText(), new RegExp(`${soll} von ${n}`), 'Endstand je Handy eigen');
  }
  // Platz: mehr richtig vorn, bei Gleichstand wer zuerst war. Wer nie geantwortet hat (Dana), bekommt keinen Platz.
  assert.doesNotMatch(await dana.locator('.mitte').innerText(), /Platz/);
  assert.match(await anna.locator('.mitte').innerText(), /Platz 1 von 3/);
  assert.match(await cem.locator('.mitte').innerText(), /Platz 2 von 3/);
  console.log('ok Leserennen');

  assert.deepEqual(fehler, [], 'keine Programmfehler');
  console.log('handyrunden: alles gut');
} finally {
  await browser.close();
  web.close(); ab.close();
  rmSync(ordner, { recursive: true, force: true });
}
