// EF6 Teil 2: Abgleich mit zwei Geräten im echten Browser (PC und iPad) gegen den echten Abgleich-Dienst.
// Prüft, dass beim gleichzeitigen und abwechselnden Arbeiten nichts verloren geht und nichts doppelt erscheint:
// Noten, Anwesenheit, Verspätungen, mündliche Leistungen, Monatsnoten, Schnellnotizen, offline/online, Neuladen,
// Planung (Stundenblatt-Felder, Nachrücken, Meine Reihen, E231), Meine Sammlung (Favorit, Schlagwörter, E244).
// Aufruf: npm run zweigeraete (baut eine Test-Version mit Testhaken nach build-test/ und startet dann dieses Skript)
// Browser: LEO_CHROMIUM=/pfad/zu/chromium, sonst der von Playwright. Ausführlich: LEO_LAUT=1
import http from 'node:http';
import { readFileSync, readdirSync, existsSync, statSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const hier = path.dirname(fileURLToPath(import.meta.url));
const BUILD = path.join(hier, '..', 'build-test');
const SICHERUNG = path.join(hier, '..', '..', 'docs', 'testfaelle', 'fantasie-sicherung.json');
const PW = 'rundgang-1234';
const EINLADUNG = 'zwei-geraete-test-2026';
const LAUT = !!process.env.LEO_LAUT;

if (!existsSync(path.join(BUILD, 'index.html'))) { console.error('Erst bauen: npm run zweigeraete'); process.exit(1); }

// ---------- Abgleich-Dienst in einem Temp-Ordner ----------
const ordner = mkdtempSync(path.join(tmpdir(), 'leo-zwei-'));
process.env.ABGLEICH_DATEN = ordner;
process.env.LEO_EINLADUNG = EINLADUNG;
const { dienst } = await import('../abgleich/server.mjs');
const abgleichServer = dienst().listen(0, '127.0.0.1');
await new Promise((r) => abgleichServer.once('listening', r));
const abgleichPort = abgleichServer.address().port;

// ---------- App ausliefern, /abgleich/ wie im nginx an den Dienst ----------
const TYP = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.mjs': 'text/javascript' };
let dienstAus = false; // „Server nicht erreichbar“ für beide Geräte
const server = http.createServer((q, r) => {
  const p = decodeURIComponent((q.url ?? '/').split('?')[0]);
  if (p.startsWith('/abgleich/')) {
    if (dienstAus) { r.writeHead(502); return r.end(); }
    const weiter = http.request({ host: '127.0.0.1', port: abgleichPort, path: q.url, method: q.method, headers: q.headers }, (a) => { r.writeHead(a.statusCode ?? 502, a.headers); a.pipe(r); });
    weiter.on('error', () => { r.writeHead(502); r.end(); });
    return q.pipe(weiter);
  }
  let f = path.join(BUILD, p);
  if (!f.startsWith(BUILD) || !existsSync(f) || statSync(f).isDirectory()) {
    if (p.startsWith('/_app/') || p.includes('.')) { r.writeHead(404); return r.end(); }
    f = path.join(BUILD, 'index.html');
  }
  r.writeHead(200, { 'content-type': TYP[path.extname(f)] ?? 'application/octet-stream', date: new Date().toUTCString() });
  r.end(readFileSync(f));
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const BASIS = `http://127.0.0.1:${server.address().port}`;

// ---------- Prüfen ----------
let ok = 0;
const fehler = [];
function gleich(name, ist, soll) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) { ok++; if (LAUT) console.log('ok  ', name); }
  else { fehler.push(`${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); console.log('FEHLER', name, 'ist', JSON.stringify(ist), 'soll', JSON.stringify(soll)); }
}
const warte = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- Geräte ----------
const browser = await chromium.launch(process.env.LEO_CHROMIUM ? { executablePath: process.env.LEO_CHROMIUM } : {});
async function geraet(name, viewport) {
  const ctx = await browser.newContext({ viewport, serviceWorkers: 'block' });
  await ctx.route(/\/WebUntis\/|openholidaysapi|\/ferien\//, (r) => r.fulfill({ status: 503, body: '{}' }));
  const p = await ctx.newPage();
  p.on('pageerror', (e) => fehler.push(`${name}: Programmfehler ${e.message.split('\n')[0]}`));
  p.on('console', (m) => { if (LAUT && m.type() !== 'debug') console.log(`  [${name}] ${m.text().slice(0, 200)}`); });
  // Fantasie-Sicherung einspielen (wie tests/rundgang.mjs): das Gerät ist dann verschlüsselt und eingerichtet
  await p.goto(BASIS + '/');
  await p.getByText('Ich habe eine L.E.O.-Datei').click();
  await p.locator('input[type=file]').setInputFiles(SICHERUNG);
  await p.locator('input[type=password]').first().fill(PW);
  await p.getByRole('button', { name: /Einspielen und starten/ }).click();
  await p.locator('input[type=password]').nth(1).fill(PW, { timeout: 5000 });
  await p.getByRole('button', { name: /Einspielen und starten/ }).click();
  // Schon vor Abschluss des Imports enthält app.d Beispielkurse. Wie im
  // Rundgang erst weiterblättern, wenn die neue Seite wirklich bereit ist.
  await p.locator('#hauptinhalt').or(p.getByRole('button', { name: 'Später' })).first().waitFor();
  await p.waitForFunction(() => window.__leo?.app?.d?.kurse?.length > 0, null, { timeout: 15000 });
  await p.getByRole('button', { name: 'Später' }).click({ timeout: 3000 }).catch(() => {});
  return { name, ctx, p };
}
/** Über Mehr › Daten und Geräte › „Über meinen Server“ verbinden, wie eine Lehrkraft es tut (E209). */
async function verbinden(g, neu) {
  await g.p.goto(BASIS + '/mehr#daten');
  await g.p.waitForFunction(() => window.__leo?.app?.d, null, { timeout: 15000 });
  const karte = g.p.locator('#teil-daten');
  await karte.getByRole('radio', { name: /Über meinen Server/ }).click();
  await karte.getByLabel(/Benutzername/).fill('lehrkraft');
  await karte.getByLabel(/L\.E\.O\.-Passwort/).fill(PW);
  await karte.getByRole('button', { name: /^Verbinden$/ }).click();
  if (neu) {
    await karte.getByLabel(/Einladungscode/).fill(EINLADUNG);
    await karte.getByRole('button', { name: /Konto anlegen und verbinden/ }).click();
    await g.p.waitForFunction(() => window.__leo.abgleich.verbunden && !window.__leo.abgleich.laeuft && window.__leo.abgleich.zuletzt, null, { timeout: 30000 });
  } else {
    await g.p.waitForURL(BASIS + '/', { timeout: 30000 }); // Stand vom Server übernommen, Seite lädt neu
    await g.p.waitForFunction(() => window.__leo?.app?.d?.kurse?.length > 0 && window.__leo.abgleich.verbunden, null, { timeout: 15000 });
  }
}
/** Abgleich anstoßen und warten, bis nichts mehr aussteht. */
async function abgleichen(g) {
  await g.p.evaluate(async () => {
    const L = window.__leo;
    await L.sofortSichern();
    for (let i = 0; i < 5 && (L.abgleich.warten || L.abgleich.laeuft); i++) { await new Promise((r) => setTimeout(r, 300)); await L.abgleichen(); }
  });
  const z = await g.p.evaluate(() => ({ warten: window.__leo.abgleich.warten, fehler: window.__leo.abgleich.fehler }));
  if (z.fehler && !dienstAus && !g.offline) fehler.push(`${g.name}: Abgleich-Fehler ${z.fehler}`);
  return z;
}
/** Beide Geräte hin und her abgleichen, bis beide denselben Stand haben (höchstens 4 Runden). */
async function angleichen(a, b) {
  for (let i = 0; i < 4; i++) {
    await abgleichen(a); await abgleichen(b); await warte(1100); // wieder = true plant einen Nachlauf nach 1 s
    await abgleichen(a); await abgleichen(b);
    if (JSON.stringify(await fingerabdruck(a)) === JSON.stringify(await fingerabdruck(b))) return;
  }
}
/** Was beim Vergleich zählt: alle Objektarten, Klassen mit Noten. Reihenfolge egal. */
const fingerabdruck = (g) => g.p.evaluate(() => {
  const d = JSON.parse(JSON.stringify(window.__leo.app.d));
  const sortiert = (l) => [...(l ?? [])].map((x) => JSON.stringify(x)).sort();
  return {
    kurse: Object.fromEntries(d.kurse.map((k) => [k.id, JSON.stringify({ ...k, leistungen: [...k.leistungen].sort((x, y) => x.id.localeCompare(y.id)) })])),
    mitarbeit: sortiert(d.mitarbeit), fehlzeiten: sortiert(d.fehlzeiten), verspaetungen: sortiert(d.verspaetungen),
    notizen: sortiert(d.notizen), schueler: sortiert(d.schueler), eingang: sortiert(d.eingang), klassenbuch: sortiert(d.klassenbuch),
    konflikte: sortiert(d.konflikte)
  };
});
/** Seite neu laden (Schlüssel bleibt im Tab) und warten, bis die Daten wieder da sind. */
async function neuLaden(g) {
  await g.p.reload();
  await g.p.waitForFunction(() => window.__leo?.app?.d?.kurse?.length > 0, null, { timeout: 15000 });
}
/** Im Gerät etwas ändern, wie es die Seiten tun: app.d ändern, dann speichern(). */
const tun = (g, f, arg) => g.p.evaluate(([src, a]) => { const L = window.__leo; const fn = new Function('d', 'a', src); const r = fn(L.app.d, a); L.speichern(); return r; }, [`return (${f.toString()})(d, a)`, arg]);
const lies = (g, f, arg) => g.p.evaluate(([src, a]) => new Function('d', 'a', src)(JSON.parse(JSON.stringify(window.__leo.app.d)), a), [`return (${f.toString()})(d, a)`, arg]);

try {
  // ===== Einrichten: PC legt das Konto an, iPad verbindet sich und übernimmt den Stand =====
  const pc = await geraet('PC', { width: 1440, height: 900 });
  await verbinden(pc, true);
  const ipad = await geraet('iPad', { width: 1024, height: 768 });
  await verbinden(ipad, false);
  await angleichen(pc, ipad);
  gleich('Start: beide Geräte haben denselben Stand', await fingerabdruck(ipad), await fingerabdruck(pc));

  // Testklasse: erste Klasse mit mindestens 6 Schülern und 2 Leistungen
  const K = await lies(pc, (d) => { const k = d.kurse.find((k) => !k.test && !k.archiviert && k.schueler.length >= 6 && k.leistungen.length >= 2); return { id: k.id, s: k.schueler.slice(0, 6), l: k.leistungen.slice(0, 2).map((x) => x.id) }; });
  const HEUTE = await lies(pc, () => { const t = new Date(); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; });
  const zelle = (g, l, s) => lies(g, (d, a) => d.kurse.find((k) => k.id === a.k).zellen[`${a.l}:${a.s}`]?.wert ?? null, { k: K.id, l, s });
  const setzeNote = (g, l, s, wert) => tun(g, (d, a) => { d.kurse.find((k) => k.id === a.k).zellen[`${a.l}:${a.s}`] = { wert: a.wert }; }, { k: K.id, l, s, wert });
  const konflikte = (g) => lies(g, (d) => (d.konflikte ?? []).map((k) => ({ feld: k.feld, schluessel: k.schluessel, verworfen: k.verworfen, behalten: k.behalten })));

  // ===== 1. Noten: gleichzeitig verschiedene Zellen derselben Klasse =====
  await setzeNote(pc, K.l[0], K.s[0], 2);
  await setzeNote(ipad, K.l[0], K.s[1], 3);
  await setzeNote(ipad, K.l[1], K.s[0], 4);
  await angleichen(pc, ipad);
  for (const g of [pc, ipad]) gleich(`1 Noten ${g.name}: alle drei Zellen da`, [await zelle(g, K.l[0], K.s[0]), await zelle(g, K.l[0], K.s[1]), await zelle(g, K.l[1], K.s[0])], [2, 3, 4]);

  // ===== 2. Noten: dieselbe Zelle auf beiden Geräten, die spätere Eingabe gilt =====
  await setzeNote(pc, K.l[0], K.s[2], 5);
  await warte(50);
  await setzeNote(ipad, K.l[0], K.s[2], 1);
  await angleichen(pc, ipad);
  for (const g of [pc, ipad]) gleich(`2 dieselbe Zelle ${g.name}: spätere Eingabe (iPad) gilt`, await zelle(g, K.l[0], K.s[2]), 1);
  for (const g of [pc, ipad]) gleich(`2 dieselbe Zelle ${g.name}: verworfene 5 bleibt als Konflikt erhalten`, await konflikte(g),
    [{ feld: 'zellen', schluessel: `${K.l[0]}:${K.s[2]}`, verworfen: { wert: 5 }, behalten: { wert: 1 } }]);
  await tun(pc, (d) => { d.konflikte = []; });
  await tun(ipad, (d) => { d.konflikte = []; });
  await angleichen(pc, ipad);

  // ===== 3. Noten löschen auf einem Gerät, anderes ändert eine andere Zelle =====
  await tun(pc, (d, a) => { delete d.kurse.find((k) => k.id === a.k).zellen[`${a.l}:${a.s}`]; }, { k: K.id, l: K.l[0], s: K.s[0] });
  await setzeNote(ipad, K.l[1], K.s[1], 2);
  await angleichen(pc, ipad);
  for (const g of [pc, ipad]) gleich(`3 Löschen + Ändern ${g.name}`, [await zelle(g, K.l[0], K.s[0]), await zelle(g, K.l[1], K.s[1])], [null, 2]);

  // ===== 3a. Konflikt Notenzelle Richtung 1: PC löscht, iPad ändert auf 9; Löschung gilt, 9 bleibt wiederherstellbar =====
  const konfliktKarte = async (g) => {
    await g.p.goto(BASIS + '/mehr#daten');
    await g.p.waitForSelector('#teil-daten', { timeout: 15000 });
    const karte = g.p.locator('#teil-daten .konflikte');
    return { sichtbar: await karte.isVisible().catch(() => false), text: await karte.innerText().catch(() => '') };
  };
  await setzeNote(pc, K.l[0], K.s[3], 7);
  await angleichen(pc, ipad);
  await tun(pc, (d, a) => { delete d.kurse.find((k) => k.id === a.k).zellen[`${a.l}:${a.s}`]; }, { k: K.id, l: K.l[0], s: K.s[3] });
  await setzeNote(ipad, K.l[0], K.s[3], 9);
  await abgleichen(pc); // Löschung zuerst auf den Server
  await abgleichen(ipad); // iPad holt die Löschung, seine 9 wird verworfen und als Konflikt gemeldet
  await angleichen(pc, ipad);
  for (const g of [pc, ipad]) {
    gleich(`3a Konflikt Notenzelle Richtung 1 ${g.name}: Zelle bleibt gelöscht`, await zelle(g, K.l[0], K.s[3]), null);
    gleich(`3a Konflikt Notenzelle Richtung 1 ${g.name}: verworfene 9 ist gespeichert`, await konflikte(g), [{ feld: 'zellen', schluessel: `${K.l[0]}:${K.s[3]}`, verworfen: { wert: 9 } }]);
  }
  await neuLaden(ipad);
  const karte1 = await konfliktKarte(ipad);
  const karte = ipad.p.locator('#teil-daten .konflikte');
  await ipad.p.keyboard.press('Alt+s');
  await karte.getByText(/Sichtschutz aktiv/).waitFor();
  gleich('3a Sichtschutz entfernt Details und Aktionen', await karte.locator('li,button').count(), 0);
  await ipad.p.keyboard.press('Alt+s');
  await setzeNote(pc, K.l[0], K.s[3], 12);
  await angleichen(pc, ipad);
  await karte.getByText(/Inzwischen geändert/).waitFor();
  gleich('3a Aktuelle 12 sichtbar, alte 9 gesperrt', [(await karte.innerText()).includes('Gilt: 12'), await karte.getByRole('button', { name: /Verworfene Fassung/ }).isDisabled()], [true,true]);
  await tun(pc, (d, a) => { delete d.kurse.find(k => k.id === a.k).zellen[a.key]; }, { k: K.id, key: `${K.l[0]}:${K.s[3]}` });
  await angleichen(pc, ipad);
  gleich('3a Konflikt Notenzelle: sichtbare Konfliktkarte mit Titel, 9 und Wiederherstellen', [karte1.sichtbar, karte1.text.includes('Konflikte beim Abgleich'), karte1.text.includes('Notenzelle'), karte1.text.includes('9'), karte1.text.includes('wiederherstellen')],
    [true, true, true, true, true]);
  await ipad.p.locator('#teil-daten .konflikte').getByRole('button', { name: /Verworfene Fassung wiederherstellen/ }).first().click();
  await ipad.p.waitForFunction(() => (window.__leo.app.d.konflikte ?? []).length === 0, null, { timeout: 15000 });
  await angleichen(pc, ipad);
  for (const g of [pc, ipad]) {
    gleich(`3a Konflikt Notenzelle Richtung 1 ${g.name}: 9 wiederhergestellt`, await zelle(g, K.l[0], K.s[3]), 9);
    gleich(`3a Konflikt Notenzelle Richtung 1 ${g.name}: Konfliktliste leer`, (await konflikte(g)).length, 0);
  }

  // ===== 3b. Konflikt Notenzelle Richtung 2: iPad ändert zuerst auf 8, PC löscht; 8 bleibt wiederherstellbar =====
  await setzeNote(pc, K.l[0], K.s[4], 6);
  await angleichen(pc, ipad);
  await setzeNote(ipad, K.l[0], K.s[4], 8);
  await abgleichen(ipad); // Änderung liegt auf dem Server
  await tun(pc, (d, a) => { delete d.kurse.find((k) => k.id === a.k).zellen[`${a.l}:${a.s}`]; }, { k: K.id, l: K.l[0], s: K.s[4] });
  await abgleichen(pc); // PC holt 8 und verwirft es zugunsten der eigenen Löschung
  await angleichen(pc, ipad);
  for (const g of [pc, ipad]) {
    gleich(`3b Konflikt Notenzelle Richtung 2 ${g.name}: Zelle bleibt gelöscht`, await zelle(g, K.l[0], K.s[4]), null);
    gleich(`3b Konflikt Notenzelle Richtung 2 ${g.name}: verworfene 8 ist gespeichert`, await konflikte(g), [{ feld: 'zellen', schluessel: `${K.l[0]}:${K.s[4]}`, verworfen: { wert: 8 } }]);
  }
  const karte2 = await konfliktKarte(pc);
  gleich('3b Konflikt Notenzelle: sichtbare Konfliktkarte auf dem löschenden Gerät', [karte2.sichtbar, karte2.text.includes('Notenzelle'), karte2.text.includes('8')], [true, true, true]);
  await pc.p.locator('#teil-daten .konflikte').getByRole('button', { name: /Verworfene Fassung wiederherstellen/ }).first().click();
  await pc.p.waitForFunction(() => (window.__leo.app.d.konflikte ?? []).length === 0, null, { timeout: 15000 });
  await angleichen(pc, ipad);
  for (const g of [pc, ipad]) {
    gleich(`3b Konflikt Notenzelle Richtung 2 ${g.name}: 8 wiederhergestellt`, await zelle(g, K.l[0], K.s[4]), 8);
    gleich(`3b Konflikt Notenzelle Richtung 2 ${g.name}: Konfliktliste leer`, (await konflikte(g)).length, 0);
  }

  // ===== 3c. Konflikt Notiz Richtung 1: PC löscht, iPad bearbeitet; Text bleibt wiederherstellbar =====
  const notizId1 = 'qa-konflikt-notiz-1';
  await tun(pc, (d, a) => { d.notizen.push({ id: a.id, schuelerId: a.s, datum: a.h, text: 'QA-NOTIZ-ALT' }); }, { id: notizId1, s: K.s[0], h: HEUTE });
  await angleichen(pc, ipad);
  await tun(pc, (d, a) => { d.notizen = d.notizen.filter((n) => n.id !== a.id); }, { id: notizId1 });
  await tun(ipad, (d, a) => { d.notizen.find((n) => n.id === a.id).text = 'QA-NOTIZ-NEU-9'; }, { id: notizId1 });
  await abgleichen(pc);
  await abgleichen(ipad);
  await angleichen(pc, ipad);
  const notizDa = (g, id) => lies(g, (d, a) => d.notizen.find((n) => n.id === a.id || n.id.startsWith(a.id + '~w'))?.text ?? null, { id });
  const notizKonflikte = (g) => lies(g, (d) => (d.konflikte ?? []).map((k) => ({ art: k.art, feld: k.feld, verworfen: k.verworfen, behalten: k.behalten })));
  for (const g of [pc, ipad]) {
    gleich(`3c Konflikt Notiz Richtung 1 ${g.name}: Notiz bleibt gelöscht`, await notizDa(g, notizId1), null);
    gleich(`3c Konflikt Notiz Richtung 1 ${g.name}: bearbeiteter Text bleibt gespeichert`, await notizKonflikte(g), [{ art: 'notizen', feld: 'datensatz', verworfen: { id: notizId1, schuelerId: K.s[0], datum: HEUTE, text: 'QA-NOTIZ-NEU-9' } }]);
  }
  const karte3 = await konfliktKarte(ipad);
  gleich('3c Konflikt Notiz: sichtbare Konfliktkarte mit Notiztext', [karte3.sichtbar, karte3.text.includes('Notiz'), karte3.text.includes('QA-NOTIZ-NEU-9')], [true, true, true]);
  await ipad.p.locator('#teil-daten .konflikte').getByRole('button', { name: /Verworfene Fassung wiederherstellen/ }).first().click();
  await ipad.p.waitForFunction(() => (window.__leo.app.d.konflikte ?? []).length === 0, null, { timeout: 15000 });
  await angleichen(pc, ipad);
  for (const g of [pc, ipad]) gleich(`3c Konflikt Notiz Richtung 1 ${g.name}: Text wiederhergestellt`, await notizDa(g, notizId1), 'QA-NOTIZ-NEU-9');

  // ===== 3d. Konflikt Notiz Richtung 2: iPad bearbeitet zuerst, PC löscht; fremder Text bleibt wiederherstellbar =====
  const notizId2 = 'qa-konflikt-notiz-2';
  await tun(pc, (d, a) => { d.notizen.push({ id: a.id, schuelerId: a.s, datum: a.h, text: 'QA-NOTIZ-ZWEI-ALT' }); }, { id: notizId2, s: K.s[1], h: HEUTE });
  await angleichen(pc, ipad);
  await tun(ipad, (d, a) => { d.notizen.find((n) => n.id === a.id).text = 'QA-NOTIZ-FREMD-8'; }, { id: notizId2 });
  await abgleichen(ipad);
  await tun(pc, (d, a) => { d.notizen = d.notizen.filter((n) => n.id !== a.id); }, { id: notizId2 });
  await abgleichen(pc);
  await angleichen(pc, ipad);
  for (const g of [pc, ipad]) {
    gleich(`3d Konflikt Notiz Richtung 2 ${g.name}: Notiz bleibt gelöscht`, await notizDa(g, notizId2), null);
    gleich(`3d Konflikt Notiz Richtung 2 ${g.name}: fremder Text bleibt gespeichert`, await notizKonflikte(g), [{ art: 'notizen', feld: 'datensatz', verworfen: { id: notizId2, schuelerId: K.s[1], datum: HEUTE, text: 'QA-NOTIZ-FREMD-8' } }]);
  }
  await pc.p.goto(BASIS + '/mehr#daten');
  await pc.p.waitForSelector('#teil-daten', { timeout: 15000 });
  await pc.p.locator('#teil-daten .konflikte').getByRole('button', { name: /Verworfene Fassung wiederherstellen/ }).first().click();
  await pc.p.waitForFunction(() => (window.__leo.app.d.konflikte ?? []).length === 0, null, { timeout: 15000 });
  await angleichen(pc, ipad);
  for (const g of [pc, ipad]) gleich(`3d Konflikt Notiz Richtung 2 ${g.name}: fremder Text wiederhergestellt`, await notizDa(g, notizId2), 'QA-NOTIZ-FREMD-8');

  // ===== 4. Anwesenheit: beide Geräte tragen dieselbe Schülerin als fehlend ein (Live-Stunde auf iPad und PC) =====
  // Über die Funktion der Live-Stunde (lib/erfassen.ts), damit der Test denselben Weg nimmt wie die Seite
  const fehltWieApp = (g, s) => g.p.evaluate(([k, s, h]) => { const L = window.__leo; L.fehltSetzen(L.app.d, k, s, h, 2); L.speichern(); }, [K.id, s, HEUTE]);
  await fehltWieApp(pc, K.s[3]);
  await fehltWieApp(ipad, K.s[3]);
  await fehltWieApp(ipad, K.s[4]);
  await angleichen(pc, ipad);
  const fehlzeitenHeute = (g) => lies(g, (d, a) => d.fehlzeiten.filter((f) => f.kursId === a.k && f.datum === a.h).map((f) => f.schuelerId).sort(), { k: K.id, h: HEUTE });
  for (const g of [pc, ipad]) gleich(`4 Anwesenheit ${g.name}: jede fehlende Person genau einmal`, await fehlzeitenHeute(g), [K.s[3], K.s[4]].sort());

  // ===== 5. Anwesenheit zurücknehmen auf dem iPad, PC trägt eine Verspätung für jemand anderen ein =====
  await tun(ipad, (d, a) => { d.fehlzeiten = d.fehlzeiten.filter((f) => !(f.kursId === a.k && f.schuelerId === a.s && f.datum === a.h)); }, { k: K.id, s: K.s[4], h: HEUTE });
  await pc.p.evaluate(([k, s, h]) => { const L = window.__leo; L.verspaetungSetzen(L.app.d, k, s, h, '08:10', 10); L.speichern(); }, [K.id, K.s[5], HEUTE]);
  await ipad.p.evaluate(([k, s, h]) => { const L = window.__leo; L.verspaetungSetzen(L.app.d, k, s, h, '08:15', 15); L.speichern(); }, [K.id, K.s[5], HEUTE]);
  await angleichen(pc, ipad);
  const verspaetet = (g) => lies(g, (d, a) => d.verspaetungen.filter((v) => v.kursId === a.k && v.datum === a.h).map((v) => `${v.schuelerId}@${v.ankunft}`), { k: K.id, h: HEUTE });
  for (const g of [pc, ipad]) {
    gleich(`5 Anwesenheit ${g.name}: zurückgenommene Fehlzeit bleibt weg`, await fehlzeitenHeute(g), [K.s[3]]);
    gleich(`5 Verspätung ${g.name}: genau eine, die spätere Eingabe gilt`, await verspaetet(g), [`${K.s[5]}@08:15`]);
  }

  // ===== 6. Mündliche Leistungen: beide Geräte bewerten in derselben Stunde =====
  const bewerten = (g, s, stufe) => g.p.evaluate(([k, s, h, st]) => { const L = window.__leo; L.bewerten(L.app.d, k, s, h, h + 'T09:00:00.000Z', st); L.speichern(); }, [K.id, s, HEUTE, stufe]);
  await bewerten(pc, K.s[0], 4);
  await bewerten(ipad, K.s[1], 2);
  await bewerten(ipad, K.s[0], 3); // dieselbe Person auf dem iPad, ohne den PC-Eintrag schon zu kennen
  await angleichen(pc, ipad);
  const muendlich = (g) => lies(g, (d, a) => d.mitarbeit.filter((m) => m.kursId === a.k && m.zeit.slice(0, 10) === a.h).map((m) => `${m.schuelerId}:${m.stufe}`).sort(), { k: K.id, h: HEUTE });
  for (const g of [pc, ipad]) gleich(`6 Mündlich ${g.name}: je Person und Stunde ein Eintrag, spätere Bewertung gilt`, await muendlich(g), [`${K.s[0]}:3`, `${K.s[1]}:2`].sort());

  // ===== 7. Monatsnote: beide Geräte legen die Spalte für denselben Monat an =====
  const monat = HEUTE.slice(0, 7);
  const monatsnote = (g, s, wert) => g.p.evaluate(([k, m, s, w]) => { const L = window.__leo; const kurs = L.app.d.kurse.find((x) => x.id === k); const l = L.monatsSpalte(kurs, m); kurs.zellen[`${l.id}:${s}`] = { wert: w }; L.speichern(); }, [K.id, monat, s, wert]);
  await tun(pc, (d, a) => { const k = d.kurse.find((k) => k.id === a.k); k.leistungen = k.leistungen.filter((l) => l.monat !== a.m); }, { k: K.id, m: monat });
  await angleichen(pc, ipad);
  await monatsnote(pc, K.s[0], 2);
  await monatsnote(ipad, K.s[1], 3);
  await angleichen(pc, ipad);
  const monatsSpalten = (g) => lies(g, (d, a) => { const k = d.kurse.find((k) => k.id === a.k); return k.leistungen.filter((l) => l.monat === a.m).map((l) => [a.s.map((s) => k.zellen[`${l.id}:${s}`]?.wert ?? null)]); }, { k: K.id, m: monat, s: [K.s[0], K.s[1]] });
  for (const g of [pc, ipad]) gleich(`7 Monatsnote ${g.name}: eine Spalte mit beiden Noten`, await monatsSpalten(g), [[[2, 3]]]);

  // ===== 8. Offline: iPad ohne Netz arbeitet weiter, PC auch, danach kommt alles zusammen =====
  await ipad.ctx.setOffline(true);
  ipad.offline = true;
  await setzeNote(ipad, K.l[1], K.s[2], 6);
  await fehltWieApp(ipad, K.s[2]);
  await bewerten(ipad, K.s[2], 5);
  const z = await abgleichen(ipad);
  gleich('8 offline: Änderungen warten im Gerät', z.warten > 0, true);
  await setzeNote(pc, K.l[1], K.s[3], 1);
  await abgleichen(pc);
  // iPad wird ohne Server neu geöffnet (App geschlossen und wieder geöffnet): wartende Änderungen dürfen nicht verloren gehen
  await ipad.p.evaluate(() => window.__leo.sofortSichern());
  dienstAus = true; // Seite lädt, der Abgleich-Dienst bleibt weg
  await ipad.ctx.setOffline(false);
  ipad.offline = false;
  await neuLaden(ipad);
  await warte(1500); // Abgleichversuch nach dem Entsperren abwarten
  gleich('8 nach Neuladen ohne Server: Änderungen warten weiter', await ipad.p.evaluate(() => window.__leo.abgleich.warten > 0), true);
  gleich('8 nach Neuladen ohne Server: Note noch im Gerät', await zelle(ipad, K.l[1], K.s[2]), 6);
  dienstAus = false;
  await angleichen(pc, ipad);
  for (const g of [pc, ipad]) {
    gleich(`8 nach offline ${g.name}: Noten von beiden`, [await zelle(g, K.l[1], K.s[2]), await zelle(g, K.l[1], K.s[3])], [6, 1]);
    gleich(`8 nach offline ${g.name}: Fehlzeit da`, (await fehlzeitenHeute(g)).includes(K.s[2]), true);
    gleich(`8 nach offline ${g.name}: Bewertung da`, (await muendlich(g)).includes(`${K.s[2]}:5`), true);
  }

  // ===== 9. Server nicht erreichbar (Unraid aus), beide arbeiten, Server kommt wieder =====
  dienstAus = true;
  await setzeNote(pc, K.l[0], K.s[4], 2);
  await setzeNote(ipad, K.l[0], K.s[5], 3);
  await abgleichen(pc); await abgleichen(ipad);
  dienstAus = false;
  await angleichen(pc, ipad);
  for (const g of [pc, ipad]) gleich(`9 Server zurück ${g.name}: beide Noten da`, [await zelle(g, K.l[0], K.s[4]), await zelle(g, K.l[0], K.s[5])], [2, 3]);

  // ===== 10. Tippen während der Abgleich läuft (R8): die Eingabe darf nicht überschrieben werden =====
  await setzeNote(pc, K.l[1], K.s[4], 4);
  await abgleichen(pc);
  await ipad.p.evaluate(([k, l, s]) => {
    const L = window.__leo;
    const p = L.abgleichen();
    L.app.d.kurse.find((x) => x.id === k).zellen[`${l}:${s}`] = { wert: 5 };
    L.speichern();
    return p;
  }, [K.id, K.l[1], K.s[5]]);
  await angleichen(pc, ipad);
  for (const g of [pc, ipad]) gleich(`10 Tippen beim Abgleich ${g.name}`, [await zelle(g, K.l[1], K.s[4]), await zelle(g, K.l[1], K.s[5])], [4, 5]);

  // ===== 11. Schnellnotiz-Eingang und Klassenbuch-Haken: bleiben nach Neuladen und kommen aufs andere Gerät =====
  await tun(pc, (d) => { d.eingang = [...(d.eingang ?? []), { id: 'zwei-notiz', datum: '2026-12-08', text: 'Kopien für Freitag' }]; d.klassenbuch = [...(d.klassenbuch ?? []), '2026-12-08|' + 'x']; });
  await abgleichen(pc);
  await neuLaden(pc);
  gleich('11 Eingang nach Neuladen (PC)', await lies(pc, (d) => (d.eingang ?? []).map((e) => e.text)), ['Kopien für Freitag']);
  gleich('11 Klassenbuch-Haken nach Neuladen (PC)', await lies(pc, (d) => d.klassenbuch ?? []), ['2026-12-08|x']);
  await angleichen(pc, ipad);
  gleich('11 Eingang auf dem iPad', await lies(ipad, (d) => (d.eingang ?? []).map((e) => e.text)), ['Kopien für Freitag']);

  // ===== 12. Neue Klasse auf dem iPad, Schülerin auf dem PC: beides kommt an, nichts doppelt =====
  await tun(ipad, (d) => { const k = JSON.parse(JSON.stringify(d.kurse[0])); k.id = 'zwei-neu'; k.name = 'Neu vom iPad'; k.zellen = {}; d.kurse.push(k); });
  await tun(pc, (d) => { d.schueler.push({ ...JSON.parse(JSON.stringify(d.schueler[0])), id: 'zwei-s', vorname: 'Zora', nachname: 'Zwei' }); });
  await angleichen(pc, ipad);
  for (const g of [pc, ipad]) gleich(`12 neue Datensätze ${g.name}`, await lies(g, (d) => [d.kurse.filter((k) => k.id === 'zwei-neu').length, d.schueler.filter((s) => s.id === 'zwei-s').length]), [1, 1]);

  // ===== 13. Zugangsdaten gehören zum Konto (E214): einmal eintragen, auf jedem Gerät da, Server sieht nur Verschlüsseltes =====
  const geheim = (g, name) => g.p.evaluate((n) => window.__leo.geheimHolen(n), name);
  await pc.p.evaluate(async () => {
    const L = window.__leo;
    await L.geheimSetzen('untis', 'GEHEIMSCHLUESSEL4711');
    L.untisZugangMerken({ schule: 'osz-lus', benutzer: 'Zweitest', art: 'schluessel' });
  });
  await angleichen(pc, ipad);
  gleich('13 iPad hat den WebUntis-Schlüssel vom PC', await geheim(ipad, 'untis'), 'GEHEIMSCHLUESSEL4711');
  gleich('13 iPad kennt Schule und Benutzer', await ipad.p.evaluate(() => { const z = window.__leo.untisZugangLesen(); return [z.schule, z.benutzer]; }), ['osz-lus', 'Zweitest']);
  await ipad.p.evaluate(() => window.__leo.geheimSetzen('iserv-passwort', 'IServPasswort0815'));
  await angleichen(pc, ipad);
  gleich('13 PC hat das IServ-Passwort vom iPad', await geheim(pc, 'iserv-passwort'), 'IServPasswort0815');
  const imServer = () => { const dir = path.join(ordner, 'konten'); return readdirSync(dir).some((f) => { const t = readFileSync(path.join(dir, f), 'utf8'); return t.includes('GEHEIMSCHLUESSEL4711') || t.includes('IServPasswort0815') || t.includes('Zweitest'); }); };
  gleich('13 Server sieht keine Zugangsdaten im Klartext', imServer(), false);
  // Älteres Gerät: Link lag unverschlüsselt im Browser (bis 0.5), wird beim nächsten Start ins Konto übernommen
  await pc.p.evaluate(() => localStorage.setItem('leo-iserv-geheim', 'https://iserv.example/kalender.ics'));
  await neuLaden(pc);
  await pc.p.waitForFunction(() => !localStorage.getItem('leo-iserv-geheim'), null, { timeout: 10000 }).catch(() => {});
  await angleichen(pc, ipad);
  gleich('13 alter Link übernommen und auf dem iPad', await geheim(ipad, 'iserv'), 'https://iserv.example/kalender.ics');
  gleich('13 alter Link nicht mehr unverschlüsselt im Browser', await pc.p.evaluate(() => localStorage.getItem('leo-iserv-geheim')), null);
  await pc.p.evaluate(() => window.__leo.geheimSetzen('untis', null));
  await angleichen(pc, ipad);
  gleich('13 Schlüssel auf dem PC entfernt: auch auf dem iPad weg', await geheim(ipad, 'untis'), '');
  gleich('13 Neuladen: IServ-Passwort bleibt', (await neuLaden(ipad), await geheim(ipad, 'iserv-passwort')), 'IServPasswort0815');

  // ===== 14. Planung (P28/E225, Auftrag 03 E231): Stundenblatt-Felder, Nachrücken, Meine Reihen, gleichzeitig verschiedene Stunden =====
  const T1 = '2027-01-11', T2 = '2027-01-12', T3 = '2027-01-13', T4 = '2027-01-14';
  await tun(pc, (d, a) => {
    const k = d.kurse.find((x) => x.id === a.k);
    k.lernstoff[a.t1] = { text: 'Overtourism', hausaufgabe: 'WB S. 3', ziel: 'Ursachen nennen', ablauf: '10 Einstieg\n50 Erarbeitung\n30 Sicherung', geschafft: 'teil', taetigkeiten: ['analysieren'] };
    k.lernstoff[a.t2] = { text: 'Folgen', hausaufgabe: '', ziel: 'Folgen bewerten' };
    d.einstellungen.meineReihen = [...(d.einstellungen.meineReihen ?? []), { id: 'zwei-reihe', titel: 'Tourismus', fach: k.fach, bloecke: 2, stunden: [], herkunft: k.klasse, gespeichert: new Date().toISOString() }];
  }, { k: K.id, t1: T1, t2: T2 });
  await angleichen(pc, ipad);
  gleich('14 iPad sieht Stundenblatt-Felder', await lies(ipad, (d, a) => { const l = d.kurse.find((x) => x.id === a.k).lernstoff[a.t1]; return [l.ziel, l.ablauf.split('\n').length, l.geschafft, l.taetigkeiten]; }, { k: K.id, t1: T1 }), ['Ursachen nennen', 3, 'teil', ['analysieren']]);
  gleich('14 iPad sieht Meine Reihen', await lies(ipad, (d) => (d.einstellungen.meineReihen ?? []).filter((r) => r.id === 'zwei-reihe').length), 1);
  // Ablauf per Umsortieren auf dem iPad, Nachrücken (Stunde fällt aus: T2 → T3) auf dem PC
  await tun(ipad, (d, a) => { const l = d.kurse.find((x) => x.id === a.k).lernstoff[a.t1]; l.ablauf = '50 Erarbeitung\n10 Einstieg\n30 Sicherung'; }, { k: K.id, t1: T1 });
  await tun(pc, (d, a) => { const k = d.kurse.find((x) => x.id === a.k); k.lernstoff[a.t3] = k.lernstoff[a.t2]; delete k.lernstoff[a.t2]; }, { k: K.id, t2: T2, t3: T3 });
  await angleichen(pc, ipad);
  for (const g of [pc, ipad]) gleich(`14 Umsortieren + Nachrücken ${g.name}`, await lies(g, (d, a) => { const k = d.kurse.find((x) => x.id === a.k); return [k.lernstoff[a.t1].ablauf.split('\n')[0], k.lernstoff[a.t2]?.text ?? null, k.lernstoff[a.t3]?.ziel ?? null]; }, { k: K.id, t1: T1, t2: T2, t3: T3 }), ['50 Erarbeitung', null, 'Folgen bewerten']);
  // gleichzeitig verschiedene Stunden derselben Klasse
  await tun(pc, (d, a) => { d.kurse.find((x) => x.id === a.k).lernstoff[a.t4] = { text: 'Vom PC', hausaufgabe: '' }; }, { k: K.id, t4: T4 });
  await tun(ipad, (d, a) => { d.kurse.find((x) => x.id === a.k).lernstoff[a.t1].hausaufgabe = 'Vom iPad'; }, { k: K.id, t1: T1 });
  await angleichen(pc, ipad);
  for (const g of [pc, ipad]) gleich(`14 verschiedene Stunden gleichzeitig ${g.name}`, await lies(g, (d, a) => { const k = d.kurse.find((x) => x.id === a.k); return [k.lernstoff[a.t4]?.text, k.lernstoff[a.t1].hausaufgabe]; }, { k: K.id, t1: T1, t4: T4 }), ['Vom PC', 'Vom iPad']);
  // dieselbe Stunde auf beiden Geräten: die spätere Änderung gilt, beide Geräte gleich, kein Absturz
  await tun(pc, (d, a) => { d.kurse.find((x) => x.id === a.k).lernstoff[a.t1].ziel = 'Ziel vom PC'; }, { k: K.id, t1: T1 });
  await warte(50);
  await tun(ipad, (d, a) => { d.kurse.find((x) => x.id === a.k).lernstoff[a.t1].ziel = 'Ziel vom iPad'; }, { k: K.id, t1: T1 });
  await angleichen(pc, ipad);
  const zielPc = await lies(pc, (d, a) => d.kurse.find((x) => x.id === a.k).lernstoff[a.t1].ziel, { k: K.id, t1: T1 });
  gleich('14 dieselbe Stunde: beide Geräte gleich', await lies(ipad, (d, a) => d.kurse.find((x) => x.id === a.k).lernstoff[a.t1].ziel, { k: K.id, t1: T1 }), zielPc);
  console.log(`14 dieselbe Stunde auf beiden Geräten: es gilt „${zielPc}“`);

  // ===== 15. Meine Sammlung (E244): Favorit und Schlagwörter werden zwischen den Geräten abgeglichen, Löschen hinterlässt nichts =====
  const run = (id, titel) => ({ id, art: 'folge', titel, folien: [{ art: 'umfrage', text: 'Frage?', optionen: ['a', 'b'] }], erstellt: '2026-12-14T08:00:00.000Z', geaendert: '2026-12-14T08:00:00.000Z' });
  await tun(pc, (d, a) => { d.einstellungen.mitRunden = [...(d.einstellungen.mitRunden ?? []), a.r1, a.r2, a.r3]; }, { r1: run('samm-1', 'Sammlung eins'), r2: run('samm-2', 'Sammlung zwei'), r3: run('samm-3', 'Sammlung drei') });
  await angleichen(pc, ipad);
  const markiert = (g) => lies(g, (d) => (d.einstellungen.mitRunden ?? []).filter((r) => r.id.startsWith('samm-')).map((r) => [r.id, r.favorit ?? null, r.schlagwoerter ?? null]));
  await tun(ipad, (d) => { const l = d.einstellungen.mitRunden; l.find((r) => r.id === 'samm-1').favorit = true; l.find((r) => r.id === 'samm-1').schlagwoerter = ['B1', 'Outlining']; l.find((r) => r.id === 'samm-2').schlagwoerter = ['Marketing']; });
  await angleichen(pc, ipad);
  for (const g of [pc, ipad]) gleich(`15 Favorit und Schlagwörter ${g.name}`, await markiert(g), [['samm-1', true, ['B1', 'Outlining']], ['samm-2', null, ['Marketing']], ['samm-3', null, null]]);
  // Kopie auf dem PC (Schlagwörter ja, Favorit nein), danach Löschen auf dem iPad. Nacheinander, denn die Einstellungen (mit der Sammlung)
  // gleicht der Dienst als Ganzes ab: ändern zwei Geräte gleichzeitig, gilt das spätere (Grenze, siehe docs/SAMMLUNG.md).
  await tun(pc, (d) => { const l = d.einstellungen.mitRunden; const q = l.find((r) => r.id === 'samm-1'); const k = { ...JSON.parse(JSON.stringify(q)), id: 'samm-4', titel: 'Sammlung eins (Kopie)' }; delete k.favorit; l.push(k); });
  await angleichen(pc, ipad);
  await tun(ipad, (d) => { d.einstellungen.mitRunden = d.einstellungen.mitRunden.filter((r) => r.id !== 'samm-2'); });
  await angleichen(pc, ipad);
  for (const g of [pc, ipad]) gleich(`15 Kopie und Löschen ${g.name}`, await markiert(g), [['samm-1', true, ['B1', 'Outlining']], ['samm-3', null, null], ['samm-4', null, ['B1', 'Outlining']]]);
  await neuLaden(pc); await neuLaden(ipad);
  for (const g of [pc, ipad]) gleich(`15 nach Neuladen ${g.name}`, await markiert(g), [['samm-1', true, ['B1', 'Outlining']], ['samm-3', null, null], ['samm-4', null, ['B1', 'Outlining']]]);

  // ===== 16. Endlosschleife: Satz, den der Server als gelöscht kennt, wird auf dem Gerät neu angelegt (z. B. WebUntis-Abgleich auf einem anderen Rechner) =====
  const wiedaId = 'wieda-notiz-16';
  await tun(pc, (d, a) => { d.notizen.push({ id: a.id, schuelerId: a.s, datum: a.h, text: 'wird gelöscht' }); }, { id: wiedaId, s: K.s[0], h: HEUTE });
  await angleichen(pc, ipad);
  await tun(pc, (d, a) => { d.notizen = d.notizen.filter((n) => n.id !== a.id); }, { id: wiedaId });
  await angleichen(pc, ipad);
  await tun(ipad, (d, a) => { d.notizen.push({ id: a.id, schuelerId: a.s, datum: a.h, text: 'neu angelegt' }); }, { id: wiedaId, s: K.s[0], h: HEUTE });
  await angleichen(pc, ipad);
  const planungen = await ipad.p.evaluate(() => { window.__leo.abgleich.fehler = ''; return window.__leo.abgleich.warten; });
  await warte(4500); // früher: Abgleich im Sekundentakt, 1 Änderung wartet ständig
  const zaehler = await ipad.p.evaluate(async () => { const L = window.__leo; await L.abgleichen(); return L.abgleich.warten; });
  gleich('16 nichts bleibt im Ausgang hängen', [planungen, zaehler], [0, 0]);
  gleich('16 beide Geräte gleich nach Wiederanlegen', await fingerabdruck(ipad), await fingerabdruck(pc));

  // ===== Zum Schluss: beide Geräte gleich, auch nach Neuladen, und keine doppelten Kennungen =====
  await neuLaden(pc); await neuLaden(ipad);
  await angleichen(pc, ipad);
  gleich('Ende: beide Geräte haben denselben Stand', await fingerabdruck(ipad), await fingerabdruck(pc));
  for (const g of [pc, ipad]) gleich(`Ende ${g.name}: keine doppelten Kennungen`, await lies(g, (d) => ['kurse', 'mitarbeit', 'fehlzeiten', 'verspaetungen', 'schueler'].filter((a) => new Set(d[a].map((x) => x.id)).size !== d[a].length)), []);
} catch (e) {
  fehler.push('Abbruch: ' + (e?.stack ?? e));
  console.log(e);
} finally {
  await browser.close();
  server.close();
  abgleichServer.close();
  rmSync(ordner, { recursive: true, force: true });
}

if (fehler.length) console.log('FEHLER:\n  ' + fehler.join('\n  '));
console.log(`Zwei-Geräte-Abgleich: ${ok} Prüfungen bestanden, ${fehler.length} Fehler`);
process.exit(fehler.length ? 1 : 0);
