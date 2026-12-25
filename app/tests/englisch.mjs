// Browserabnahme Entscheidungsgeschichte (E282) und Schreibtrainer (E283) in Leo Live: Vorlage spielen, am Handy abstimmen,
// eigene Geschichte anlegen, Schreibaufgabe mit QR-Code, Schülerseite am Handy. Aufruf: npm run englisch (LEO_BILDER=Ordner)
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { readFileSync, existsSync, statSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const hier = path.dirname(fileURLToPath(import.meta.url));
const BUILD = path.join(hier, '..', 'build-live');
const PW = 'rundgang-1234';
const CODE = 'schulcode-fuer-den-browsertest-123456';
const BILDER = process.env.LEO_BILDER;
if (!existsSync(path.join(BUILD, 'index.html'))) { console.error('Erst npm run englisch ausführen'); process.exit(1); }
if (BILDER) mkdirSync(BILDER, { recursive: true });
const TYP = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.mp3': 'audio/mpeg', '.webmanifest': 'application/manifest+json' };
const frei = () => new Promise((ja) => { const s = http.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ja(port)); }); });

const bkPort = await frei();
const BK = `http://127.0.0.1:${bkPort}`;
// Die CSP der gebauten App erlaubt nur die Adresse der Schule; für den Test kommt die lokale dazu
const app = http.createServer((q, r) => {
  let datei = path.resolve(BUILD, decodeURIComponent(new URL(q.url, 'http://x').pathname).slice(1));
  if (datei.startsWith(BUILD + path.sep) && existsSync(datei) && statSync(datei).isDirectory()) datei = path.join(datei, 'index.html');
  const quelle = datei.startsWith(BUILD + path.sep) && existsSync(datei) && statSync(datei).isFile() ? datei : path.join(BUILD, 'index.html');
  let inhalt = readFileSync(quelle);
  if (quelle.endsWith('.html')) inhalt = inhalt.toString().replace('connect-src ', `connect-src ${BK} `);
  r.writeHead(q.url.startsWith('/abgleich/') ? 503 : 200, { 'content-type': TYP[path.extname(quelle)] ?? 'application/octet-stream' });
  r.end(inhalt);
});
await new Promise((ja) => app.listen(0, '127.0.0.1', ja));
const APP = `http://127.0.0.1:${app.address().port}`;
// Erfundene Klassenliste für die Auswahl beim Start (E265)
const KLASSEN = path.join(mkdtempSync(path.join(tmpdir(), 'leo-englisch-')), 'klassen.json');
writeFileSync(KLASSEN, JSON.stringify({ v: 1, stand: '2026-12-14', klassen: [{ name: '2FOS 1', namen: [['Anna', 'Muster'], ['Ben', 'Beispiel']] }] }));
const dienst = spawn(process.execPath, [path.join(hier, '..', 'abgleich', 'server.mjs')], {
  env: { PATH: process.env.PATH, LEO_NUR_BRIEFKASTEN: '1', LEO_SCHULCODE: CODE, LEO_ERLAUBT: APP, LEO_KLASSEN: KLASSEN, ABGLEICH_PORT: String(bkPort) },
  stdio: ['ignore', 'ignore', 'inherit']
});
for (let i = 0; i < 50; i++) { try { if ((await fetch(BK + '/abgleich/status')).ok) break; } catch { await new Promise((ja) => setTimeout(ja, 100)); } }

// Kurze stille WAV-Datei
function wav(sekunden) {
  const n = 8000 * sekunden, b = Buffer.alloc(44 + n, 128);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40);
  return b;
}

const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'], ...(process.env.LEO_CHROMIUM ? { executablePath: process.env.LEO_CHROMIUM } : {}) });
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 960 }, serviceWorkers: 'block' });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write', 'microphone'], { origin: APP });
  const p = await ctx.newPage();
  await p.clock.install({ time: new Date('2026-12-14T08:05:00') });
  const fehler = [];
  p.on('pageerror', (e) => fehler.push(e.message));
  p.on('console', (m) => { if (/Content Security Policy|CORS/.test(m.text())) fehler.push(m.text()); });
  const bild = async (name, seite = p) => { if (BILDER) await seite.screenshot({ path: path.join(BILDER, name + '.png') }); };
  const geh = (u) => p.evaluate((x) => { const a = document.createElement('a'); a.href = x; document.body.append(a); a.click(); }, u);
  const tafel = p.getByRole('dialog', { name: 'Tafel-Ansicht' });
  const tafelZu = async () => {
    await tafel.getByRole('button', { name: 'Beenden', exact: true }).first().click();
    await p.getByRole('button', { name: /^Zurück/ }).click();
    await tafel.waitFor({ state: 'detached' });
  };

  await p.goto(APP);
  await p.getByRole('img', { name: 'OSZ Wirtschaft und L.E.O. Live' }).waitFor();
  await bild('1-anmelden');
  await p.locator('input[type=password]').first().fill(PW);
  await p.locator('input[type=password]').nth(1).fill(PW);
  await p.getByRole('button', { name: 'Festlegen und starten' }).click();
  await p.getByRole('link', { name: /Entscheidungsgeschichte/ }).waitFor();
  await geh('/mehr#briefkasten');
  const karte = p.locator('[data-test=briefkasten]');
  await karte.getByLabel('Adresse').fill(BK);
  await karte.getByLabel('Schulcode').fill(CODE);
  await karte.getByRole('button', { name: 'Prüfen und speichern' }).click();
  await karte.getByText('Verbunden. Neue Runden').waitFor();

  // Geschichte: Vorlage an die Tafel, per Handzeichen, Schritt zurück, dann am Handy abstimmen
  await geh('/geschichte');
  await p.locator('[data-vorlage=vorlage-client]').getByRole('button', { name: 'An die Tafel' }).click();
  const buehne = p.getByRole('dialog', { name: 'The unhappy client' });
  await buehne.locator('[data-wahl="1"]').click();
  await buehne.getByText(/want to speak to your manager/).waitFor();
  await buehne.getByRole('button', { name: 'Einen Schritt zurück' }).click();
  await buehne.getByRole('button', { name: 'Am Handy abstimmen' }).click();
  await buehne.locator('aside .code').waitFor();
  await bild('1-geschichte-tafel');
  await buehne.locator('aside').getByRole('button', { name: 'Handy-Runde beenden' }).waitFor();
  const handy = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  handy.on('pageerror', (e) => fehler.push('Handy: ' + e.message));
  await buehne.getByRole('button', { name: 'Link kopieren' }).click();
  await handy.goto(await p.evaluate(() => navigator.clipboard.readText()));
  await handy.getByRole('button', { name: /really sorry/ }).click();
  await handy.getByRole('button', { name: 'Abschicken' }).click();
  await p.clock.runFor(5000);
  await buehne.locator('[data-wahl="0"] em', { hasText: '1' }).waitFor({ timeout: 15000 });
  await bild('2-geschichte-stimmen');
  await bild('3-handy-abstimmen', handy);
  await buehne.locator('[data-wahl="0"]').click();
  await buehne.locator('[data-wahl="0"]').click();
  await buehne.getByText('Gut gelaufen').waitFor();
  await bild('4-geschichte-ende');
  await buehne.getByRole('button', { name: 'Handy-Runde beenden' }).click();
  await buehne.locator('aside').waitFor({ state: 'detached' });
  await buehne.getByRole('button', { name: 'Schließen' }).click();

  // Eigene Geschichte: zwei Antworten führen zu neuen Enden
  await p.locator('[data-test=neu]').click();
  await p.getByLabel('Titel').fill('Mein Test');
  const s1 = p.locator('[data-station="1"]');
  await s1.getByLabel('Situation').fill('Start');
  await s1.getByLabel('Antwort A').fill('links');
  await s1.getByLabel('Antwort B').fill('rechts');
  await s1.getByLabel('führt zu').nth(0).selectOption('+');
  await s1.getByLabel('führt zu').nth(1).selectOption('+');
  await p.locator('[data-station="2"]').getByLabel('Was passiert am Ende?').fill('Ende links');
  assert.equal(await p.getByRole('button', { name: 'Speichern' }).isDisabled(), true);
  await p.locator('[data-station="3"]').getByLabel('Was passiert am Ende?').fill('Ende rechts');
  await bild('5-editor');
  await p.getByRole('button', { name: 'Speichern' }).click();
  await p.locator('[data-geschichte]').getByText('Mein Test').waitFor();

  // Schreibtrainer: Outline anlegen, QR-Code, Schülerseite
  await geh('/schreibtrainer');
  await p.locator('[data-test=neu-outline]').click();
  await p.getByRole('button', { name: '120 Wörter' }).click();
  await bild('6-schreibtrainer-editor');
  await p.getByRole('button', { name: 'Speichern' }).click();
  await p.locator('[data-test=zeigen]').click();
  await p.getByRole('dialog', { name: 'QR-Code für die Klasse' }).waitFor();
  await p.keyboard.press('Escape');
  const href = await p.locator('[data-aufgabe=outline] a', { hasText: 'Schülerseite' }).getAttribute('href');
  await handy.goto(APP + href);
  await handy.getByRole('heading', { name: 'Outline trainer' }).waitFor();
  await handy.getByLabel('Genre').fill('article');
  await handy.getByLabel('Title').fill('Too many tourists');
  await handy.getByLabel('Author').fill('Jane Doe');
  await handy.getByLabel('Source').fill('The Example Times');
  await handy.getByLabel('The text deals with …').fill('overtourism in European cities');
  await handy.getByLabel('Paragraph: reasons').fill('I think cheap flights are a reason');
  await handy.getByText('An outline has no opinion').waitFor();
  await handy.getByLabel('Paragraph: reasons').fill('According to the author, cheap flights bring more visitors');
  await handy.getByLabel('Paragraph: consequences').fill('Furthermore, rents are rising');
  await handy.getByText('Structure looks complete').waitFor();
  assert.match(await handy.locator('#vorschau').innerText(), /The article “Too many tourists”, written by Jane Doe, published by The Example Times, deals with overtourism/);
  assert.match(await handy.locator('#zahl').innerText(), /of 120 words/);
  assert.ok(await handy.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Schülerseite ohne Querlauf');
  await handy.screenshot({ path: path.join(BILDER ?? tmpdir(), '7-handy-outline.png'), fullPage: true });
  await handy.reload();
  assert.equal(await handy.getByLabel('Genre').inputValue(), 'article', 'Entwurf übersteht Neuladen');

  // Mediation: Vorlage speichern, Handy schreibt, Selbstkontrolle
  await p.locator('[data-test=neu-mediation]').click();
  await p.getByRole('button', { name: 'Speichern' }).click();
  await handy.goto(APP + await p.locator('[data-aufgabe=mediation] a', { hasText: 'Schülerseite' }).getAttribute('href'));
  await handy.getByText('Messestand').waitFor();
  await handy.getByLabel('Your message').fill('Dear Alex, the set-up moves to Tuesday. Kind regards, Kim');
  await handy.getByText('Structure looks complete').waitFor();
  await handy.getByLabel('Parking permits from Ms Demir').check();
  await handy.screenshot({ path: path.join(BILDER ?? tmpdir(), '9-handy-mediation.png'), fullPage: true });
  // Telefonnotiz: Tafel mit Abspielen und Lösung, Handy nur Notizzettel
  await p.locator('[data-test=neu-telefon]').click();
  await p.getByRole('button', { name: 'Speichern' }).click();
  await p.locator('[data-aufgabe=telefon] [data-test=zeigen]').click();
  const qrBild = p.getByRole('dialog', { name: 'QR-Code für die Klasse' });
  // Mitgelieferte Stimme (E288): die Datei spielt, nicht die Computerstimme
  const ton = p.waitForRequest((r) => r.url().endsWith('/stimmen/emma.mp3'));
  await qrBild.locator('[data-test=abspielen]').click();
  await ton;
  await qrBild.getByText('1-mal abgespielt').waitFor();
  await qrBild.getByRole('button', { name: /Text zeigen/ }).click();
  await qrBild.getByText('Priya Shah').waitFor();
  await bild('10-telefon-tafel');
  await p.keyboard.press('Escape');
  await handy.goto(APP + await p.locator('[data-aufgabe=telefon] a', { hasText: 'Schülerseite' }).getAttribute('href'));
  await handy.getByLabel('Caller').fill('Priya Shah');
  await handy.getByText('Phone number is still missing').waitFor();
  assert.equal(await handy.getByText('Greenfield').count(), 0, 'Ansage steht nicht am Handy');
  await handy.screenshot({ path: path.join(BILDER ?? tmpdir(), '11-handy-telefon.png'), fullPage: true });

  // Andere mitgelieferte Stimme wählen
  await p.locator('[data-aufgabe=telefon]').getByRole('button', { name: 'Bearbeiten' }).click();
  await p.getByRole('button', { name: 'Fable (britisch)' }).click();
  assert.match(await p.getByLabel(/Ansage, die vorgelesen wird/).inputValue(), /David Shah/);
  await bild('14-telefon-stimmen');
  await p.getByRole('button', { name: 'Speichern' }).click();
  await p.locator('[data-aufgabe=telefon]').getByText('Stimme Fable').waitFor();

  // Eigene Aufnahme (E287): Datei statt Computerstimme, ohne Lösungstext
  await p.locator('[data-test=neu-telefon]').click();
  await p.getByLabel('Titel').fill('Own recording');
  await p.getByLabel(/Ansage, die vorgelesen wird/).fill('');
  await p.locator('.audio input[type=file]').setInputFiles({ name: 'ansage.wav', mimeType: 'audio/wav', buffer: wav(1) });
  await p.locator('.audio audio').waitFor();
  await bild('13-telefon-editor');
  await p.getByRole('button', { name: 'Speichern' }).click();
  const eigen = p.locator('[data-aufgabe=telefon]', { hasText: 'Own recording' });
  await eigen.getByText('mit Aufnahme').waitFor();
  await eigen.locator('[data-test=zeigen]').click();
  await qrBild.locator('[data-test=abspielen]').click();
  await qrBild.getByText('1-mal abgespielt').waitFor();
  assert.equal(await qrBild.getByRole('button', { name: /Text zeigen/ }).count(), 0);
  await p.keyboard.press('Escape');

  // Einsprechen mit dem (im Test künstlichen) Mikrofon
  await eigen.getByRole('button', { name: 'Bearbeiten' }).click();
  await p.getByRole('button', { name: 'Neu einsprechen' }).click();
  await p.getByText('Aufnahme läuft').waitFor();
  await new Promise((ja) => setTimeout(ja, 800));
  await p.getByRole('button', { name: 'Aufnahme beenden' }).click();
  await p.getByText('Ansage.webm').waitFor();
  await p.getByRole('button', { name: 'Speichern' }).click();
  await eigen.locator('[data-test=zeigen]').click();
  await qrBild.locator('[data-test=abspielen]').click();
  await qrBild.getByText('1-mal abgespielt').waitFor();
  await p.keyboard.press('Escape');

  // Register-Vorlagen in der Sammlung
  await geh('/planung?reiter=interaktiv');
  await p.locator('#register summary').click();
  assert.equal(await p.locator('#register [data-einstieg]').count(), 2);
  await p.locator('[data-einstieg=register-deadline]').getByRole('button', { name: 'Ausprobieren' }).click();
  await p.getByText(/How does this sound/).first().waitFor();
  await bild('12-register-probe');
  await p.keyboard.press('Escape');

  // Warm-up-Filter (E289) und Sprechkarten (E290)
  await geh('/planung?reiter=interaktiv');
  if (!(await p.locator('#warmups').getAttribute('open') !== null)) await p.locator('#warmups summary').click();
  assert.equal(await p.locator('#warmups [data-einstieg]').count(), 15);
  await p.locator('#warmups').getByRole('button', { name: 'IT', exact: true }).click();
  assert.equal(await p.locator('#warmups [data-einstieg]').count(), 2);
  await geh('/sprechkarten');
  await p.locator('[data-sprechart=verboten] [data-test=zeigen]').click();
  const karten = p.getByRole('dialog', { name: 'Say it without' });
  await karten.getByText('1:00').waitFor();
  await karten.locator('[data-test=start]').click();
  await p.clock.runFor(61_000);
  await karten.getByText('Time is up').waitFor();
  await karten.locator('[data-test=ziehen]').click();
  await karten.getByText('1:00').waitFor();
  await bild('15-sprechkarte');
  await p.keyboard.press('Escape');
  await p.locator('[data-sprechart=minute]').getByRole('button', { name: 'Karten bearbeiten' }).click();
  await p.getByLabel(/Topic, eine Zeile/).fill('Own topic');
  await bild('16-sprechkarten-editor');
  await p.getByRole('button', { name: 'Speichern' }).click();
  await p.locator('[data-sprechart=minute] [data-test=zeigen]').click();
  await p.getByRole('dialog', { name: '60-second talk' }).getByText('Own topic').waitFor();
  await p.keyboard.press('Escape');

  // Vier Gruppen, Kettengeschichte (E292), Diktogloss (E293), Vorlage Punktebudget
  await p.locator('[data-sprechart=gruppen] [data-test=zeigen]').click();
  const vier = p.getByRole('dialog', { name: 'Four groups' });
  for (const w of ['booth', 'badge', 'brochure', 'giveaway']) await vier.getByRole('button', { name: w, exact: true }).click();
  await vier.getByRole('button', { name: 'Check' }).click();
  await vier.getByText('Things at a trade fair').waitFor();
  await bild('17-vier-gruppen');
  await vier.getByRole('button', { name: 'Schließen' }).click();
  await p.locator('[data-sprechart=kette] [data-test=zeigen]').click();
  const kette = p.getByRole('dialog', { name: 'Chain story' });
  await kette.getByLabel('Nächster Satz').fill('Then the phone rang.');
  await kette.getByRole('button', { name: 'Weiter', exact: true }).click();
  await kette.getByText('Sentence 2').waitFor();
  await bild('18-kette');
  await kette.getByRole('button', { name: 'Ganze Geschichte zeigen' }).click();
  await kette.getByText(/Then the phone rang/).waitFor();
  await kette.getByRole('button', { name: 'Schließen' }).click();

  // Kettengeschichte an den Handys (E294): zwei Runden mit einem Handy
  await p.locator('[data-sprechart=kette] [data-test=zeigen]').click();
  await kette.getByRole('button', { name: 'Mit Handys' }).click();
  await kette.locator('[data-test=kette-start]').click();
  await kette.getByText(/Round 1/).waitFor();
  await bild('18b-kette-qr');
  await kette.getByRole('button', { name: 'Link kopieren' }).click();
  await handy.goto(await p.evaluate(() => navigator.clipboard.readText()));
  await handy.locator('[data-vorher]').waitFor();
  const anfang = await handy.locator('[data-vorher]').textContent();
  await handy.locator('textarea').fill('The phone started to ring.');
  await handy.getByRole('button', { name: 'Abschicken' }).click();
  await handy.getByText('Angekommen').waitFor();
  await p.clock.runFor(6000);
  await kette.getByText(/Round 1 · 1 sentences/).waitFor();
  await kette.locator('[data-test=kette-weiter]').click();
  await kette.getByText(/Round 2/).waitFor();
  await handy.locator('[data-vorher]', { hasText: 'The phone started to ring.' }).waitFor();
  await handy.screenshot({ path: path.join(BILDER ?? tmpdir(), '18c-kette-handy.png') });
  await handy.locator('textarea').fill('Nobody answered.');
  await handy.getByRole('button', { name: 'Abschicken' }).click();
  await handy.getByText('Angekommen').waitFor();
  await kette.getByRole('button', { name: 'Geschichten zeigen' }).click();
  await kette.getByText(`${anfang} The phone started to ring. Nobody answered.`).waitFor();
  await bild('18d-kette-alle');
  await kette.getByRole('button', { name: 'Schließen' }).click();

  // Who am I? (E312): an der Tafel verdeckt, mit Handy ein Name zum Hinhalten
  await p.locator('[data-sprechart=werbinich] [data-test=zeigen]').click();
  const wer = p.getByRole('dialog', { name: 'Who am I?' });
  await wer.locator('[data-test=aufdecken]').waitFor();
  if (await wer.locator('h1').isVisible()) throw new Error('Name ist vor dem Aufdecken sichtbar');
  await wer.locator('[data-test=aufdecken]').click();
  await wer.locator('h1').waitFor();
  await wer.getByRole('button', { name: 'Mit Handys' }).click();
  await wer.locator('[data-test=wer-start]').click();
  await wer.getByRole('button', { name: 'Link kopieren' }).click();
  await handy.goto(await p.evaluate(() => navigator.clipboard.readText()));
  const hinhalten = handy.getByRole('button', { name: 'Show the name' });
  await hinhalten.waitFor();
  if (await handy.locator('[data-name]').isVisible()) throw new Error('Name ist am Handy sofort sichtbar');
  await hinhalten.click();
  const erster = await handy.locator('[data-name]').textContent();
  await handy.screenshot({ path: path.join(BILDER ?? tmpdir(), '19-werbinich-handy.png') });
  await bild('19b-werbinich-tafel');
  await wer.locator('[data-test=wer-neu]').click();
  await hinhalten.click({ timeout: 15000 });
  if (await handy.locator('[data-name]').textContent() === erster) throw new Error('Neue Runde, aber derselbe Name');
  await wer.getByRole('button', { name: 'Schließen' }).click();

  // Find the Impostor (E313): verteilen und aufdecken mit einem Handy
  await p.locator('[data-sprechart=impostor] [data-test=zeigen]').click();
  const imp = p.getByRole('dialog', { name: 'Find the Impostor' });
  await imp.locator('[data-test=impostor-start]').click();
  await imp.locator('[data-test=impostor-verteilen]').click({ timeout: 15000 });
  await handy.getByText(/Your word:/).first().waitFor({ timeout: 15000 });
  await handy.screenshot({ path: path.join(BILDER ?? tmpdir(), '20-impostor-handy.png') });
  await imp.locator('[data-test=impostor-auf]').click();
  await imp.getByText('aufgedeckt').waitFor();
  await handy.waitForTimeout(3000);
  await handy.screenshot({ path: path.join(BILDER ?? tmpdir(), '21-impostor-aufgedeckt.png') });
  await bild('21b-impostor-tafel');
  await imp.getByRole('button', { name: 'Schließen' }).click();

  // Tabu mit eigenen Karten (E314): Handy schreibt, Tafel spielt, Karten gehen zurück ans Handy
  await p.locator('[data-sprechart=verboten] [data-test=zeigen]').click();
  const tabu = p.getByRole('dialog', { name: 'Say it without' });
  await tabu.getByRole('button', { name: 'Klasse schreibt Karten' }).click();
  await tabu.getByLabel(/Themenbereich/).fill('Travelling');
  await tabu.locator('[data-test=tabu-start]').click();
  await tabu.getByRole('button', { name: 'Link kopieren' }).click();
  await handy.goto(await p.evaluate(() => navigator.clipboard.readText()));
  for (const [feld, wort] of [['Word', 'airport'], ['Forbidden word 1', 'plane'], ['Forbidden word 2', 'fly'], ['Forbidden word 3', 'travel']]) await handy.getByLabel(feld, { exact: true }).fill(wort);
  await handy.screenshot({ path: path.join(BILDER ?? tmpdir(), '22-tabu-schreiben.png') });
  await handy.getByRole('button', { name: 'Abschicken' }).click();
  await handy.getByText('Angekommen').waitFor();
  await p.clock.runFor(6000);
  await tabu.getByText(/1 Karte ·/).waitFor();
  await bild('22b-tabu-tafel');
  await tabu.locator('[data-test=tabu-handys]').click();
  await handy.getByRole('button', { name: 'Show my card' }).click({ timeout: 15000 });
  await handy.getByText('airport', { exact: true }).waitFor();
  await handy.screenshot({ path: path.join(BILDER ?? tmpdir(), '23-tabu-karte.png') });
  await tabu.locator('[data-test=tabu-tafel]').click();
  await tabu.getByRole('heading', { name: 'airport' }).waitFor();
  await tabu.getByRole('button', { name: 'Schließen' }).click();
  await geh('/schreibtrainer');
  await p.locator('[data-test=neu-diktogloss]').click();
  await p.getByRole('button', { name: 'Speichern' }).click();
  const dikt = p.locator('[data-aufgabe=diktogloss]');
  await handy.goto(APP + await dikt.locator('a', { hasText: 'Schülerseite' }).getAttribute('href'));
  await handy.getByLabel('Key words').fill('remote work, save time');
  assert.equal(await handy.getByText('colleagues').count(), 0, 'Text steht nicht am Handy');
  await dikt.locator('[data-test=zeigen]').click();
  await qrBild.getByRole('button', { name: 'Text abspielen' }).waitFor();
  await p.keyboard.press('Escape');
  await geh('/planung?reiter=interaktiv');
  if (await p.locator('#warmups').getAttribute('open') === null) await p.locator('#warmups summary').click();
  await p.locator('[data-einstieg=warmup-sentence-auction]').getByRole('button', { name: 'Ausprobieren' }).click();
  await p.getByText(/Bid only/).first().waitFor();
  await bild('19-auktion');
  await p.keyboard.press('Escape');

  // Handybreite der Lehrerseiten
  await p.setViewportSize({ width: 390, height: 844 });
  for (const u of ['/geschichte', '/schreibtrainer', '/sprechkarten']) {
    await geh(u);
    await p.locator('.seite').first().waitFor();
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), u + ' ohne Querlauf');
    await bild('8-handy' + u.replace('/', '-'));
  }
  assert.deepEqual(fehler, []);
  console.log('Englisch-Abnahme ok');
} finally { await browser.close(); dienst.kill(); app.close(); }
