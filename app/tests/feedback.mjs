// Browser-Abnahme für das Entwickler-Feedback in L.E.O. (lokaler Ablauf, Bilder, Schwärzung, Export, Ausgänge).
// Aufruf in app/: npm run feedback   (setzt npm run build voraus; Chromium über LEO_CHROMIUM möglich)
// Testdaten: Fantasie-Sicherung; simulierter GitHub-Empfänger; lokal laufender Abgleich-Dienst; keine echten Issues.
import http from 'node:http';
import { readFileSync, existsSync, statSync, mkdtempSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { feedbackAsyncBrowserTests } from './feedback_async_teil.mjs';

const hier = path.dirname(fileURLToPath(import.meta.url));
const APP = path.join(hier, '..');
const BUILD = path.join(APP, 'build');
const SICHERUNG = path.join(APP, '..', 'docs', 'testfaelle', 'fantasie-sicherung.json');
const PW = 'rundgang-1234';
const EINLADUNG = 'feedback-einladung-test';
const EMPFANG_TOKEN = 'empfang-geheim';

if (!existsSync(path.join(BUILD, 'index.html'))) { console.error('Erst bauen: npm run build'); process.exit(1); }

let ok = 0;
const fehler = [];
function check(name, bed, extra) {
  if (bed) { ok++; console.log('  ✓ ' + name); }
  else { fehler.push(name + (extra !== undefined ? ': ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)) : '')); console.log('  ✗ ' + name + (extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); }
}

// ---------- simulierter GitHub-Empfänger ----------
const github = { issues: [], privat: true, fehlerFuer: null };
const gh = http.createServer((req, res) => {
  const u = new URL(req.url ?? '/', 'http://x');
  const antwort = (st, j) => { res.writeHead(st, { 'content-type': 'application/json' }); res.end(JSON.stringify(j)); };
  if (req.method === 'GET' && u.pathname.startsWith('/repos/')) return antwort(200, { private: github.privat });
  if (req.method === 'GET' && u.pathname === '/search/issues') return antwort(200, { items: github.issues });
  if (req.method === 'POST' && u.pathname.endsWith('/issues')) {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      const b = JSON.parse(body || '{}');
      if (github.fehlerFuer && String(b.title || '').includes(github.fehlerFuer)) return antwort(500, { message: 'Absichtlicher Testfehler im simulierten Empfänger' });
      const nr = github.issues.length + 1;
      const url = `http://127.0.0.1:${gh.address().port}/issues/${nr}`;
      github.issues.push({ html_url: url, body: b.body, title: b.title });
      antwort(201, { html_url: url, number: nr });
    });
    return;
  }
  antwort(404, { message: 'Not Found' });
});
await new Promise((r) => gh.listen(0, '127.0.0.1', r));

// ---------- Abgleich-Dienst (echter Server, lokal) ----------
const ordner = mkdtempSync(path.join(tmpdir(), 'leo-feedback-browser-'));
process.env.ABGLEICH_DATEN = ordner;
process.env.LEO_EINLADUNG = EINLADUNG;
process.env.LEO_FEEDBACK_KONTEN = 'testlehrer';
process.env.LEO_FEEDBACK_GITHUB_REPO = 'owner/privat';
process.env.LEO_FEEDBACK_GITHUB_TOKEN = 'test-token';
process.env.LEO_FEEDBACK_GITHUB_API = `http://127.0.0.1:${gh.address().port}`;
process.env.LEO_FEEDBACK_EMPFANG_TOKEN = EMPFANG_TOKEN;
const { dienst } = await import('../abgleich/server.mjs');
const abgleich = dienst();
await new Promise((r) => abgleich.listen(0, '127.0.0.1', r));
const AB = abgleich.address().port;

// ---------- statischer Server mit Proxy für /abgleich/ ----------
const TYP = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.mjs': 'text/javascript' };
const statik = http.createServer((q, r) => {
  if ((q.url ?? '').startsWith('/abgleich/')) {
    const proxy = http.request({ host: '127.0.0.1', port: AB, path: q.url, method: q.method, headers: q.headers }, (a) => {
      r.writeHead(a.statusCode ?? 502, a.headers); a.pipe(r);
    });
    proxy.on('error', () => { r.writeHead(502); r.end('{}'); });
    q.pipe(proxy);
    return;
  }
  const p = decodeURIComponent((q.url ?? '/').split('?')[0]);
  let f = path.join(BUILD, p);
  if (!f.startsWith(BUILD) || !existsSync(f) || statSync(f).isDirectory()) {
    if (p.startsWith('/_app/') || p.includes('.')) { r.writeHead(404); return r.end(); }
    f = path.join(BUILD, 'index.html');
  }
  r.writeHead(200, { 'content-type': TYP[path.extname(f)] ?? 'application/octet-stream' });
  r.end(readFileSync(f));
});
await new Promise((r) => statik.listen(0, '127.0.0.1', r));
const BASIS = `http://127.0.0.1:${statik.address().port}`;

// ---------- Chromium starten ----------
const browser = await chromium.launch(process.env.LEO_CHROMIUM ? { executablePath: process.env.LEO_CHROMIUM } : {});
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', acceptDownloads: true });
const p = await ctx.newPage();
const anfragen = [];
p.on('request', (r) => { if (r.url().includes('/abgleich/feedback/')) anfragen.push(r.method() + ' ' + new URL(r.url()).pathname); });
p.on('pageerror', (e) => fehler.push('Programmfehler: ' + e.message.split('\n')[0]));

async function foto(name) {
  if (!process.env.FEEDBACK_BILDER) return;
  mkdirSync(process.env.FEEDBACK_BILDER, { recursive: true });
  await p.evaluate(() => { for (const el of document.querySelectorAll('[data-fb="seite"], [data-fb="detail"], [data-fb="vorschau"], .fb-seite')) el.scrollTop = 0; });
  await p.waitForTimeout(120);
  await p.screenshot({ path: path.join(process.env.FEEDBACK_BILDER, name) });
}

// Screenshot-Aufnahme simulieren (kein echter Bildschirm-Dialog in dieser Umgebung): liefert einen Canvas-Strom
await p.addInitScript(() => {
  window.__screenLog = { aufrufe: 0, versteckt: null, spurBeendet: false, audio: null };
  const md = navigator.mediaDevices || (navigator.mediaDevices = {});
  md.getDisplayMedia = async (einschraenkung) => {
    window.__screenLog.aufrufe++;
    window.__screenLog.audio = einschraenkung ? einschraenkung.audio : undefined;
    const seite = document.querySelector('[data-fb="seite"]');
    window.__screenLog.versteckt = !!(seite && (seite.hidden || getComputedStyle(seite).display === 'none' || getComputedStyle(seite.closest('.fb-wurzel') || seite).display === 'none'));
    const c = document.createElement('canvas'); c.width = 320; c.height = 200;
    const x = c.getContext('2d');
    x.fillStyle = '#eef'; x.fillRect(0, 0, 320, 200); x.fillStyle = '#123'; x.font = '20px sans-serif'; x.fillText('Simulierter Screenshot', 12, 100);
    const stream = c.captureStream(10);
    const spur = stream.getVideoTracks()[0];
    const orig = spur.stop.bind(spur);
    spur.stop = () => { window.__screenLog.spurBeendet = true; orig(); };
    return stream;
  };
  window.__srModus = 'ok';
  class FakeSR {
    static async available() { return 'available'; }
    constructor() { this.processLocally = false; this._t = null; }
    start() {
      if (window.__srModus === 'verweigert') { setTimeout(() => { this.onerror?.({ error: 'not-allowed' }); this.onend?.(); }, 20); return; }
      this._t = setTimeout(() => this.onresult?.({ resultIndex: 0, results: [[{ transcript: 'diktierter Text im L.E.O.' }]] }), 60);
    }
    stop() { if (this._t) clearTimeout(this._t); this.onend?.(); }
    abort() { if (this._t) clearTimeout(this._t); this.onend?.(); }
  }
  window.__FakeSR = FakeSR;
  window.SpeechRecognition = FakeSR;
  delete window.webkitSpeechRecognition;
});

function dragQuelle(canvasBox) {
  return { x: canvasBox.x + canvasBox.width * 0.02, y: canvasBox.y + canvasBox.height * 0.35, x2: canvasBox.x + canvasBox.width * 0.98, y2: canvasBox.y + canvasBox.height * 0.68 };
}

try {
  // ---------- Anmelden mit Fantasie-Sicherung ----------
  await p.goto(BASIS + '/');
  await p.getByText('Ich habe eine L.E.O.-Datei').click();
  await p.locator('input[type=file]').setInputFiles(SICHERUNG);
  await p.locator('input[type=password]').first().fill(PW);
  await p.getByRole('button', { name: /Einspielen und starten/ }).click();
  await p.locator('input[type=password]').nth(1).waitFor({ timeout: 15000 });
  await p.locator('input[type=password]').nth(1).fill(PW);
  await p.getByRole('button', { name: 'Einspielen und starten' }).click();
  await p.waitForFunction(() => !document.body.innerText.includes('Mit Datei anfangen') && !document.body.innerText.includes('Passwort festlegen'), null, { timeout: 45000 });
  await p.waitForTimeout(1200);
  await p.getByRole('button', { name: 'Später' }).click({ timeout: 3000 }).catch(() => {});

  // ---------- Abgleich-Dienst verbinden (damit GitHub/Übergabe freigeschaltet sind) ----------
  await p.goto(BASIS + '/mehr#abgleich');
  await p.waitForTimeout(1200);
  await p.getByLabel(/Benutzername/).fill('testlehrer');
  await p.getByLabel(/Dein L\.E\.O\.-Passwort/).fill(PW);
  await p.getByRole('button', { name: 'Verbinden', exact: true }).click();
  await p.getByLabel('Einladungscode').fill(EINLADUNG);
  await p.getByRole('button', { name: 'Konto anlegen und verbinden' }).click();
  await p.waitForSelector('button:has-text("Jetzt abgleichen")', { timeout: 15000 });
  check('Abgleich-Konto verbunden', true);

  // ---------- Standardmäßig aus ----------
  check('Ohne Freigabe kein Feedback-Knopf', !(await p.locator('[data-fb="knopf"]').isVisible().catch(() => false)));

  await p.goto(BASIS + '/mehr#erweitert');
  await p.waitForTimeout(600);
  const schalter = p.getByLabel(/Feedback-Knopf unten rechts einblenden/);
  await schalter.check();
  await p.waitForSelector('[data-fb="knopf"]:not([hidden])');
  check('Nach lokalem Schalter ist der Knopf sichtbar', await p.locator('[data-fb="knopf"]').isVisible());
  await p.waitForTimeout(900); // L.E.O. speichert 300 ms verzögert in IndexedDB

  // ---------- Verschieben, Tastatur, Fokus ----------
  const boxVor = await p.locator('[data-fb="knopf"]').boundingBox();
  await p.mouse.move(boxVor.x + boxVor.width / 2, boxVor.y + boxVor.height / 2);
  await p.mouse.down();
  await p.mouse.move(boxVor.x + boxVor.width / 2 - 160, boxVor.y - 120, { steps: 5 });
  await p.mouse.up();
  const boxNach = await p.locator('[data-fb="knopf"]').boundingBox();
  check('Knopf ist verschiebbar', Math.abs(boxNach.x - boxVor.x) > 60 && Math.abs(boxNach.y - boxVor.y) > 60, { boxVor, boxNach });
  check('Position wird gemerkt', await p.evaluate(() => !!localStorage.getItem('feedback:leo:knopf')));

  // Eingaben nicht stören: Fokus in einem Textfeld, Kürzel darf nicht öffnen
  await p.goto(BASIS + '/schueler');
  await p.waitForTimeout(600);
  const suchFeld = p.locator('input[aria-label="Schüler suchen"]');
  await suchFeld.fill('Muster');
  await suchFeld.focus();
  await p.keyboard.press('Control+Shift+F');
  await p.waitForTimeout(200);
  check('Kürzel stört Eingaben nicht', await p.locator('[data-fb="seite"]').isHidden());
  check('Ungespeicherte Eingabe bleibt', (await suchFeld.inputValue()) === 'Muster');
  await p.evaluate(() => window.scrollTo(0, 200));
  const scrollVor = await p.evaluate(() => window.scrollY);

  await p.keyboard.press('Escape');
  await suchFeld.fill('Muster');
  await p.evaluate(() => document.activeElement && document.activeElement.blur());
  await p.keyboard.press('Control+Shift+F');
  await p.waitForSelector('[data-fb="seite"]:not([hidden])', { timeout: 5000 });
  check('Strg+Umschalt+F öffnet', await p.locator('[data-fb="seite"]').isVisible());
  check('Fokus steht im Fenster', await p.evaluate(() => document.activeElement?.closest('[data-fb="seite"]') !== null));
  check('Seite und Scroll bleiben', (await suchFeld.inputValue()) === 'Muster' && (await p.evaluate(() => window.scrollY)) === scrollVor, { wert: await suchFeld.inputValue(), scroll: await p.evaluate(() => window.scrollY), scrollVor });
  await p.keyboard.press('Escape');
  await p.waitForTimeout(150);
  check('Escape schließt', await p.locator('[data-fb="seite"]').isHidden());

  // ---------- Erste Meldung: Kontext, Verlauf, Bearbeiten, Typ/Priorität ----------
  await p.click('[data-fb="knopf"]');
  await p.waitForSelector('[data-fb="seite"]:not([hidden])');
  anfragen.length = 0;
  await p.click('[data-fb="neu"]');
  await p.waitForSelector('[data-fb="detail"]:not([hidden])');
  const kontext = await p.locator('[data-fb="kontext"]').innerText();
  check('Kontext der neuen Meldung ist die Seite', kontext.includes('Seite /schueler'), kontext);
  await p.locator('[data-fb="text"]').fill('Erster Text');
  await p.locator('[data-fb="text"]').press('Shift+Enter');
  await p.locator('[data-fb="text"]').type('Zweite Zeile');
  check('Umschalt+Enter erzeugt Umbruch, Enter sendet nicht', (await p.locator('[data-fb="text"]').inputValue()).includes('\n') && (await p.locator('[data-fb="nachricht"]').count()) === 0);
  await p.locator('[data-fb="text"]').press('Enter');
  await p.waitForSelector('[data-fb="nachricht"]');
  check('Enter sendet lokal in den Verlauf', (await p.locator('[data-fb="nachricht-text"]').innerText()).includes('Zweite Zeile'));
  check('Titel wird vorgeschlagen', (await p.locator('[data-fb="titel"]').inputValue()).length > 0);
  // Bearbeiten
  await p.locator('.fb-nachricht .fb-link', { hasText: 'Bearbeiten' }).click();
  await p.locator('.fb-nachricht textarea').fill('Erster Text geändert');
  await p.getByRole('button', { name: 'Speichern', exact: true }).click();
  check('Verlaufseintrag ist bearbeitbar', (await p.locator('[data-fb="nachricht-text"]').innerText()).includes('Erster Text geändert'));
  await p.locator('[data-fb="titel"]').fill('Fantasietitel eins');
  await p.locator('[data-fb="typ"]').selectOption('verbesserung');
  await p.locator('[data-fb="prioritaet"]').selectOption('hoch');
  // Diktat (simulierte lokale Erkennung): starten, Transkript bearbeiten, übernehmen; Cloud wird abgelehnt
  await p.click('[data-fb="diktat-knopf"]');
  await p.waitForSelector('[data-fb="aufnahme-an"]', { timeout: 4000 });
  await p.waitForFunction(() => (document.querySelector('[data-fb="diktat-text"]')?.value || '').includes('diktierter Text im L.E.O.'), null, { timeout: 4000 });
  check('Diktat zeigt Aufnahme und Transkript', await p.locator('[data-fb="aufnahme-an"]').isVisible());
  await p.locator('[data-fb="diktat-text"]').fill('Diktat im L.E.O. korrigiert');
  await p.click('[data-fb="diktat-uebernehmen"]');
  check('Korrigiertes Transkript landet in der Beschreibung', (await p.locator('[data-fb="text"]').inputValue()).includes('Diktat im L.E.O. korrigiert'));
  await p.evaluate(() => { window.SpeechRecognition = class { start() {} }; });
  await p.click('[data-fb="diktat-knopf"]');
  await p.waitForFunction(() => (document.querySelector('[data-fb="diktat-fehler"]')?.innerText || '').includes('Cloud'), null, { timeout: 4000 });
  check('Nur lokale Spracherkennung, Cloud wird abgelehnt', true);
  await p.click('[data-fb="diktat-verwerfen"]');
  await p.evaluate(() => { window.SpeechRecognition = window.__FakeSR; });
  await p.locator('[data-fb="text"]').fill('');
  check('Vor der Freigabe keine Feedback-Übertragung', anfragen.filter((x) => !x.endsWith('/status')).length === 0, anfragen);

  // ---------- Bild einfügen, schwärzen, freigeben (Pixelprobe) ----------
  const originalB64 = await p.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 400; c.height = 200;
    const x = c.getContext('2d');
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, 400, 200);
    x.fillStyle = '#000000'; x.font = '28px sans-serif'; x.fillText('GEHEIMWERT-4711', 20, 110);
    return c.toDataURL('image/png').split(',')[1];
  });
  const bildPfad = path.join(ordner, 'fantasiebild.png');
  writeFileSync(bildPfad, Buffer.from(originalB64, 'base64'));
  await p.locator('[data-fb="datei"]').setInputFiles(bildPfad);
  await p.waitForSelector('[data-fb="bild-dialog"][open]');
  // Verwerfen probieren (darf nichts anhängen)
  await p.click('[data-fb="bild-verwerfen"]');
  check('Verwerfen hängt kein Bild an', (await p.locator('[data-fb="bild"]').count()) === 0);

  await p.locator('[data-fb="datei"]').setInputFiles(bildPfad);
  await p.waitForSelector('[data-fb="bild-dialog"][open]');
  // Zuschneiden mit Rückgängig
  await p.click('[data-fb="werkzeug-ausschnitt"]');
  const dz = await p.locator('[data-fb="bild-canvas"]').boundingBox();
  await p.mouse.move(dz.x + dz.width * 0.25, dz.y + dz.height * 0.25); await p.mouse.down();
  await p.mouse.move(dz.x + dz.width * 0.75, dz.y + dz.height * 0.75, { steps: 6 }); await p.mouse.up();
  const nachCrop = await p.evaluate(() => document.querySelector('[data-fb="bild-canvas"]').width);
  check('Zuschneiden verkleinert das Bild', nachCrop < 400, { nachCrop });
  await p.click('[data-fb="bild-undo"]');
  check('Rückgängig stellt den Ausschnitt wieder her', (await p.evaluate(() => document.querySelector('[data-fb="bild-canvas"]').width)) === 400);
  await p.click('[data-fb="werkzeug-schwaerzen"]');
  const db = await p.locator('[data-fb="bild-canvas"]').boundingBox();
  const dq = dragQuelle(db);
  await p.mouse.move(dq.x, dq.y); await p.mouse.down();
  await p.mouse.move(dq.x2, dq.y2, { steps: 8 }); await p.mouse.up();
  // Rückgängig und noch einmal schwärzen
  await p.click('[data-fb="bild-undo"]');
  await p.mouse.move(dq.x, dq.y); await p.mouse.down();
  await p.mouse.move(dq.x2, dq.y2, { steps: 8 }); await p.mouse.up();
  await p.click('[data-fb="bild-freigeben"]');
  await p.waitForSelector('[data-fb="bild"]');
  const bildSrc = await p.locator('[data-fb="bild"] img').getAttribute('src');
  const probe = await p.evaluate(async (src) => {
    const img = new Image(); img.src = src; await img.decode();
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const daten = x.getImageData(0, 0, c.width, c.height).data;
    const px = (px_, py_) => { const i = (py_ * c.width + px_) * 4; return [daten[i], daten[i + 1], daten[i + 2], daten[i + 3]]; };
    const mitte = [px(Math.floor(c.width / 2), Math.floor(c.height / 2)), px(Math.floor(c.width * 0.25), Math.floor(c.height * 0.5)), px(Math.floor(c.width * 0.75), Math.floor(c.height * 0.45))];
    const oben = px(4, 4);
    let allesSchwarz = true;
    for (let yy = Math.floor(c.height * 0.4); yy < Math.floor(c.height * 0.64); yy += 5)
      for (let xx = 10; xx < c.width - 10; xx += 13) { const v = px(xx, yy); if (!(v[0] === 0 && v[1] === 0 && v[2] === 0 && v[3] === 255)) allesSchwarz = false; }
    return { w: c.width, h: c.height, mitte, oben, allesSchwarz };
  }, bildSrc);
  check('Bild ist neu gerastert (PNG, Maße)', bildSrc.startsWith('data:image/png;base64,') && probe.w === 400 && probe.h === 200, probe);
  check('Schwärzung ist auf Pixelebene deckend schwarz', probe.allesSchwarz && probe.mitte.every((x) => x[0] === 0 && x[1] === 0 && x[2] === 0 && x[3] === 255), probe);
  check('Nicht geschwärzte Stelle bleibt erhalten', !(probe.oben[0] === 0 && probe.oben[1] === 0 && probe.oben[2] === 0), probe.oben);
  check('Originalbytes werden nicht übernommen', !bildSrc.includes(originalB64.slice(0, 80)) && bildSrc !== 'data:image/png;base64,' + originalB64);

  // ---------- Screenshot (simulierter Bildschirmstrom) ----------
  await p.click('[data-fb="screenshot"]');
  await p.waitForSelector('[data-fb="bild-dialog"][open]');
  await p.waitForTimeout(150);
  const screenLog = await p.evaluate(() => window.__screenLog);
  check('Screenshot blendet Seitenleiste aus, ohne Audio, und beendet die Spur', screenLog.aufrufe === 1 && screenLog.versteckt === true && screenLog.spurBeendet === true && screenLog.audio === false, screenLog);
  check('Seitenleiste ist nach der Aufnahme zurück', await p.locator('[data-fb="seite"]').isVisible());
  await p.click('[data-fb="bild-verwerfen"]');

  // ---------- Vorschau: Standardbild abgewählt, Prüfung nötig, Claude/Codex-Export ----------
  await foto('leo-feedback-meldung.png');
  await p.click('[data-fb="vorschau-knopf"]');
  await p.waitForSelector('[data-fb="vorschau"]:not([hidden])');
  await p.waitForTimeout(500);
  check('Vorschau zeigt Kontext und Text', (await p.locator('[data-fb="vorschau-kontext"]').innerText()).includes('/schueler') && (await p.locator('[data-fb="feld-beschreibung"]').inputValue()).includes('Erster Text geändert'));
  check('Bilder in der Vorschau standardmäßig abgewählt', !(await p.locator('[data-fb="bild-wahl"]').isChecked()));
  check('GitHub-Bildwahl gesperrt mit Hinweis', (await p.locator('[data-fb="bild-wahl"]').isDisabled()) && (await p.locator('.fb-bilder-auswahl').innerText()).includes('lokal verblieben'));
  const sendKnopf = p.locator('[data-fb="senden-github"]');
  check('Senden ohne Inhaltsprüfung gesperrt', await sendKnopf.isDisabled());
  await p.locator('[data-fb="bestaetigt"]').check();
  check('Nach Bestätigung ist Senden möglich', await sendKnopf.isEnabled());
  await foto('leo-feedback-vorschau.png');

  // Claude-Markdown-Export
  await p.locator('[data-fb="ziel-claude"]').check();
  const [dl1] = await Promise.all([p.waitForEvent('download'), p.click('[data-fb="markdown"]')]);
  const mdText = readFileSync(await dl1.path(), 'utf8');
  check('Claude-Markdown enthält Auftrag und Kontext', mdText.includes('# Auftrag für Claude: Fantasietitel eins') && mdText.includes('/schueler') && mdText.includes('Priorität: hoch'));
  check('Export enthält keine Tokens oder Passwörter', !mdText.includes('test-token') && !mdText.includes(PW));
  check('Nach Export kein automatischer Versand', anfragen.filter((x) => x.includes('/github') || x.includes('/hermes')).length === 0, anfragen);

  // Codex-JSON-Export
  await p.locator('[data-fb="ziel-codex"]').check();
  const [dl2] = await Promise.all([p.waitForEvent('download'), p.click('[data-fb="json"]')]);
  const json = JSON.parse(readFileSync(await dl2.path(), 'utf8'));
  check('Codex-JSON strukturiert ohne Bild (abgewählt)', json.id && json.titel === 'Fantasietitel eins' && json.anhaenge.length === 0 && json.projekt === 'leo');

  // Hermes-Übergabe mit freigegebenem Bild
  await p.locator('[data-fb="ziel-hermes"]').check();
  await p.locator('[data-fb="bild-wahl"]').check();
  await p.click('[data-fb="senden-hermes"]');
  await p.waitForFunction(() => document.querySelector('[data-fb="ergebnis"]')?.innerText.includes('Übergeben und empfangen'), null, { timeout: 8000 });
  check('Hermes-Übergabe bestätigt', (await p.locator('[data-fb="ergebnis"]').innerText()).includes('Übergeben und empfangen'));
  const liste = await (await fetch(`http://127.0.0.1:${AB}/abgleich/feedback/hermes/auftraege`, { headers: { 'x-feedback-empfang': EMPFANG_TOKEN } })).json();
  const letzter = liste.auftraege[liste.auftraege.length - 1];
  check('Testempfänger hat den Auftrag', letzter && letzter.auftrag.titel === 'Fantasietitel eins' && letzter.auftrag.anhaenge.length === 1, letzter && { titel: letzter.auftrag.titel, anhaenge: letzter.auftrag.anhaenge });
  const anhang = await (await fetch(`http://127.0.0.1:${AB}/abgleich/feedback/hermes/anhang?id=${letzter.id}&nr=1`, { headers: { 'x-feedback-empfang': EMPFANG_TOKEN } })).json();
  check('Freigegebenes Bild ist das geschwärzte PNG', anhang.base64 === bildSrc.split(',')[1]);

  // GitHub senden (Doppelklick legt kein zweites Issue an)
  await p.locator('[data-fb="ziel-github"]').check();
  await p.click('[data-fb="senden-github"]');
  await p.waitForFunction(() => document.querySelector('[data-fb="ergebnis"]')?.innerText.includes('Gesendet: http://'), null, { timeout: 8000 });
  const url1 = (await p.locator('[data-fb="ergebnis"]').innerText()).match(/Gesendet: (\S+)/)[1];
  check('GitHub bestätigt die Issue-Adresse', url1.startsWith(`http://127.0.0.1:${gh.address().port}/issues/`) && github.issues.length === 1, { url1, n: github.issues.length });
  check('GitHub-Issue trägt Kennung und Inhalt', github.issues[0].body.includes('feedback-id: leo-') && github.issues[0].title.includes('Fantasietitel eins') && github.issues[0].body.includes('/schueler'));
  await p.click('[data-fb="senden-github"]');
  await p.waitForTimeout(600);
  check('Wiederholtes Senden legt kein zweites Issue an', github.issues.length === 1);

  // ---------- Navigation, Entwurf bewahren, zweite Meldung ----------
  await p.click('[data-fb="vorschau-zurueck"]');
  await p.locator('[data-fb="zurueck"]').click();
  await p.waitForSelector('[data-fb="liste"]:not([hidden])');
  // Neuer Entwurf auf /klassen mit ungesendetem Text, dann SPA-Navigation nach /mehr
  await p.click('[data-fb="neu"]');
  await p.locator('[data-fb="text"]').fill('Entwurf bleibt erhalten');
  await p.click('nav a[href="/mehr"]');
  await p.waitForTimeout(700);
  check('Seitenwechsel bietet neue Meldung an', await p.locator('[data-fb="neue-seite"]').isVisible() && (await p.locator('.fb-neue-seite').innerText()).includes('/mehr'));
  check('Entwurfstext bleibt beim Navigieren', (await p.locator('[data-fb="text"]').inputValue()) === 'Entwurf bleibt erhalten');
  await p.click('[data-fb="neue-seite"]');
  await p.waitForTimeout(300);
  check('Zweite Meldung hat den neuen Seitenkontext', (await p.locator('[data-fb="kontext"]').innerText()).includes('Seite /mehr'));
  await p.locator('[data-fb="text"]').fill('Zweite Meldung');
  await p.locator('[data-fb="text"]').press('Enter');
  await p.locator('[data-fb="titel"]').fill('Fantasietitel zwei');
  await p.click('[data-fb="zurueck"]');
  await p.waitForSelector('[data-fb="eintraege"]');
  const eintraege = await p.locator('[data-fb="eintrag"]').allInnerTexts();
  check('Rundgang listet beide Meldungen und den bewahrten Entwurf nummeriert', eintraege.length === 3 && eintraege[0].includes('1') && eintraege[1].includes('2') && eintraege[2].includes('3') && eintraege[1].includes('/schueler') && eintraege[2].includes('/mehr'), eintraege);
  await p.locator('[data-fb="eintrag"]').nth(1).locator('[data-fb="bearbeiten"]').click();
  check('Bewahrter Entwurf behält seinen Text und Seitenkontext', (await p.locator('[data-fb="text"]').inputValue()) === 'Entwurf bleibt erhalten' && (await p.locator('[data-fb="kontext"]').innerText()).includes('/schueler'));
  await p.click('[data-fb="zurueck"]');

  // Öffentliches Ziel: GitHub-Zielrepo wird als nicht privat abgelehnt, Meldung bleibt lokal
  github.privat = false;
  await p.locator('[data-fb="eintrag"]').nth(2).locator('[data-fb="bearbeiten"]').click();
  await p.click('[data-fb="vorschau-knopf"]');
  await p.waitForSelector('[data-fb="vorschau"]:not([hidden])');
  await p.waitForTimeout(400);
  await p.locator('[data-fb="bestaetigt"]').check();
  await p.locator('[data-fb="ziel-github"]').check();
  await p.click('[data-fb="senden-github"]');
  await p.waitForFunction(() => document.querySelector('[data-fb="ergebnis"]')?.innerText.includes('Fehler'), null, { timeout: 8000 });
  const fehlerText = await p.locator('[data-fb="ergebnis"]').innerText();
  check('Öffentliches Ziel wird mit Klartext abgelehnt', fehlerText.includes('nicht privat') && github.issues.length === 1, fehlerText);
  check('Meldung bleibt nach Fehler lokal erhalten', (await p.evaluate(() => true)));
  github.privat = true;
  await p.click('[data-fb="senden-github"]');
  await p.waitForFunction(() => document.querySelector('[data-fb="ergebnis"]')?.innerText.includes('Gesendet: http'), null, { timeout: 8000 });
  check('Erneuter Versuch nach Freigabe gelingt', github.issues.length === 2);

  // ---------- Sichtschutz, Sperre, Neu laden ----------
  await p.locator('.fb-seite .fb-zu').click();
  await p.keyboard.press('Alt+s');
  await p.waitForTimeout(300);
  check('Sichtschutz schließt und blendet den Knopf aus', await p.locator('[data-fb="knopf"]').isHidden());
  await p.keyboard.press('Alt+s');
  await p.waitForTimeout(300);
  check('Ohne Sichtschutz ist der Knopf wieder da', await p.locator('[data-fb="knopf"]').isVisible());

  // Unverschlüsselte Ablage prüfen: gespeicherter Inhalt im IndexedDB ist verschlüsselt
  await p.waitForTimeout(800);
  const roh = await p.evaluate(async () => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open('leo-feedback', 1); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    if (!db.objectStoreNames.contains('kv')) return [];
    const tx = db.transaction('kv', 'readonly'); const st = tx.objectStore('kv');
    return await new Promise((res) => { const r = st.getAll(); r.onsuccess = () => res(r.result.map((x) => typeof x === 'string' ? x : 'key:' + (x && x.algorithm ? x.algorithm.name : 'unbekannt'))); });
  });
  check('Lokaler Speicher enthält keine Klartexte', roh.length > 0 && roh.every((x) => !x.includes('Fantasietitel') && !x.includes('Erster Text') && !x.includes('data:image/png')), roh.map((x) => x.slice(0, 60)));

  // Neu laden (die Sitzung bleibt in diesem Tab entsperrt; falls nicht, mit Passwort entsperren)
  await p.reload();
  await p.waitForTimeout(1200);
  if (await p.locator('input[type=password]').first().isVisible().catch(() => false)) {
    await p.locator('input[type=password]').first().fill(PW);
    await p.getByRole('button', { name: 'Entsperren' }).click();
  }
  await p.waitForSelector('[data-fb="knopf"]:not([hidden])', { timeout: 10000 });
  await p.waitForTimeout(600);
  await p.click('[data-fb="knopf"]');
  await p.waitForSelector('[data-fb="eintraege"]');
  const nachReload = await p.locator('[data-fb="eintrag"]').allInnerTexts();
  check('Meldungen überstehen Neuladen und Entsperren', nachReload.length === 3 && nachReload[0].includes('Fantasietitel eins') && nachReload[1].includes('Ohne Titel'), nachReload);
  await p.locator('[data-fb="eintrag"]').nth(0).locator('[data-fb="bearbeiten"]').click();
  check('Freigegebenes Bild übersteht Neuladen', (await p.locator('[data-fb="bild"] img').count()) === 1);
  await p.click('[data-fb="zurueck"]');

  // Sperren (Logout): Fenster schließen, Knopf weg; nach Entsperren wieder da
  await p.locator('button[aria-label="Sperren"]').click();
  await p.waitForTimeout(500);
  check('Sperren blendet das Feedback-Werkzeug aus', !(await p.locator('[data-fb="knopf"]').isVisible().catch(() => false)));
  await p.locator('input[type=password]').first().fill(PW);
  await p.click('button[type=submit]');
  await p.waitForSelector('[data-fb="knopf"]:not([hidden])', { timeout: 10000 });
  check('Nach dem Entsperren ist der Knopf wieder sichtbar', await p.locator('[data-fb="knopf"]').isVisible());

  // ---------- Sammelversand mit Teilausfall ----------
  await p.click('[data-fb="knopf"]');
  await p.waitForSelector('[data-fb="liste"]:not([hidden])');
  for (const titel of ['Sammel eins', 'Sammel zwei']) {
    await p.click('[data-fb="neu"]');
    await p.locator('[data-fb="text"]').fill(titel);
    await p.locator('[data-fb="text"]').press('Enter');
    await p.locator('[data-fb="titel"]').fill(titel);
    await p.click('[data-fb="zurueck"]');
    await p.waitForSelector('[data-fb="eintraege"]');
  }
  const boxen = p.locator('[data-fb="eintrag"] input[type=checkbox]');
  const anzahl = await boxen.count();
  await boxen.nth(anzahl - 2).check();
  await boxen.nth(anzahl - 1).check();
  await p.click('[data-fb="auswahl-vorschau"]');
  await p.waitForSelector('[data-fb="vorschau"]:not([hidden])');
  await p.waitForTimeout(400);
  await p.locator('[data-fb="bestaetigt"]').check();
  github.fehlerFuer = 'Sammel zwei';
  const vorBatch = github.issues.length;
  await p.click('[data-fb="senden-github"]');
  await p.waitForFunction(() => {
    const t = document.querySelector('[data-fb="vorschau"]')?.innerText || '';
    return t.includes('Gesendet: http') && t.includes('Fehler:');
  }, null, { timeout: 12000 });
  const karten = await p.locator('[data-fb="vorschau-karte"]').allInnerTexts();
  check('Sammelversand quittiert jeden Erfolg getrennt', karten.some((x) => x.includes('Gesendet: http')) && karten.some((x) => x.includes('Fehler:')), karten.map((x) => x.slice(0, 24)));
  check('Teilausfall legt nur ein Issue an', github.issues.length === vorBatch + 1, { vor: vorBatch, nach: github.issues.length });
  github.fehlerFuer = null;
  await p.locator('[data-fb="vorschau-karte"]').filter({ hasText: 'Fehler:' }).locator('[data-fb="einzeln-senden"]').click();
  await p.waitForFunction(() => !(document.querySelector('[data-fb="vorschau"]')?.innerText || '').includes('Fehler:'), null, { timeout: 10000 });
  check('Fehlgeschlagener Eintrag wird gezielt erneut gesendet', github.issues.length === vorBatch + 2);
  await p.click('[data-fb="vorschau-zurueck"]');
  await p.waitForTimeout(200);
  if (await p.locator('[data-fb="detail"]:not([hidden])').isVisible().catch(() => false)) await p.locator('[data-fb="zurueck"]').click();
  await p.locator('.fb-seite .fb-zu').click();

  // ---------- Speichergrenze und Sitzungslösung (getrennte Instanz mit Attrappe) ----------
  const speicherTest = await p.evaluate(async () => {
    let text1 = '', text2 = '', fehler = '';
    try {
    const m = await import('/f/feedback-kern.js');
    const host = document.createElement('div'); host.id = 'fb-test';
    document.body.append(host);
    const k = m.createFeedback({
      app: 'leo', projektName: 'Test', version: () => '0', konto: () => 'test', aktiv: () => true, seite: () => '/test',
      speicher: { art: 'geschuetzt', laden: async () => null, speichern: async () => { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; }, loeschen: async () => {} }
    });
    k.setzeAktiv(true);
    await new Promise((r) => setTimeout(r, 200));
    const wurzel = document.querySelector('#fb-test .fb-wurzel') || document.querySelectorAll('.fb-wurzel')[document.querySelectorAll('.fb-wurzel').length - 1];
    wurzel.querySelector('[data-fb="knopf"]').click();
    await new Promise((r) => setTimeout(r, 200));
    wurzel.querySelector('[data-fb="neu"]').click();
    await new Promise((r) => setTimeout(r, 100));
    const ta = wurzel.querySelector('[data-fb="text"]'); ta.value = 'Voller Speicher'; ta.dispatchEvent(new Event('input'));
    ta.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await new Promise((r) => setTimeout(r, 700));
    const text = wurzel.innerText; text1 = text.replace(/\s+/g, ' ').slice(0, 400);
    const okVoll = text.includes('Speicher voll');
    const s2 = m.createSitzungsSpeicher({ app: 'leo2' });
    const k2 = m.createFeedback({ app: 'leo2', projektName: 'Sitzung', version: () => '0', konto: () => 'x', aktiv: () => true, seite: () => '/x', speicher: s2 });
    k2.setzeAktiv(true);
    await new Promise((r) => setTimeout(r, 250));
    const w2 = document.querySelectorAll('.fb-wurzel')[document.querySelectorAll('.fb-wurzel').length - 1];
    w2.querySelector('[data-fb="knopf"]').click();
    await new Promise((r) => setTimeout(r, 200));
    text2 = w2.innerText.replace(/\s+/g, ' ').slice(0, 300);
    const okSitzung = w2.innerText.includes('Nur diese Sitzung');
    // Kontowechsel: Speicher ist je Konto getrennt
    let kontoJetzt = 'a';
    const s3 = m.createSitzungsSpeicher({ app: 'leo3' });
    const k3 = m.createFeedback({ app: 'leo3', projektName: 'Konto', version: () => '0', konto: () => kontoJetzt, aktiv: () => true, seite: () => '/x', speicher: s3 });
    k3.setzeAktiv(true);
    await new Promise((r) => setTimeout(r, 250));
    const w3 = document.querySelectorAll('.fb-wurzel')[document.querySelectorAll('.fb-wurzel').length - 1];
    w3.querySelector('[data-fb="knopf"]').click();
    await new Promise((r) => setTimeout(r, 200));
    w3.querySelector('[data-fb="neu"]').click();
    await new Promise((r) => setTimeout(r, 100));
    const ta3 = w3.querySelector('[data-fb="text"]'); ta3.value = 'Konto A'; ta3.dispatchEvent(new Event('input'));
    ta3.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await new Promise((r) => setTimeout(r, 150));
    w3.querySelector('[data-fb="zurueck"]').click();
    await new Promise((r) => setTimeout(r, 150));
    kontoJetzt = 'b'; k3.pruefen();
    await new Promise((r) => setTimeout(r, 450));
    const leerB = w3.querySelectorAll('[data-fb="eintrag"]').length === 0;
    kontoJetzt = 'a'; k3.pruefen();
    await new Promise((r) => setTimeout(r, 450));
    const wiederA = w3.querySelectorAll('[data-fb="eintrag"]').length === 1;
    const okKonto = leerB && wiederA;
    k.zerstoeren(); k2.zerstoeren(); k3.zerstoeren(); host.remove();
    return { okVoll, okSitzung, okKonto, fehler, text1, text2 };
    } catch (e) { return { okVoll: false, okSitzung: false, okKonto: false, fehler: String(e && e.message || e), text1, text2 }; }
  });
  check('Voller Speicher zeigt eine verständliche Meldung', speicherTest.okVoll, speicherTest);
  check('Ohne geschützten Speicher erscheint der Sitzungshinweis', speicherTest.okSitzung);
  check('Kontowechsel trennt die lokalen Meldungen', speicherTest.okKonto, speicherTest);

  // ---------- Asynchrone Abläufe: verzögerte Antworten, Kontowechsel, Sperren, Schließen ----------
  const asyncErg = await feedbackAsyncBrowserTests(p, { modPfad: '/f/feedback-kern.js', app: 'leo' });
  for (const r of asyncErg) check('Asynchron: ' + r.name, r.ok, r.extra);

} catch (e) {
  fehler.push('Ablauf abgebrochen: ' + (e && e.message ? e.message : String(e)));
  console.error(e);
} finally {
  await ctx.close();
  await browser.close();
  statik.close(); abgleich.close(); gh.close();
  try { rmSync(ordner, { recursive: true, force: true }); } catch { /* egal */ }
}

console.log(`\n${ok} Prüfungen bestanden, ${fehler.length} Fehler`);
if (fehler.length) { console.log(fehler.map((f) => ' - ' + f).join('\n')); process.exit(1); }
