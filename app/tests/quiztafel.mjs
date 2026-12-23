// E219: Tafel und Karte der Lehrkraft während eines Quiz-Wettkampfs im echten Browser (Test-Build mit Testhaken).
// Spielt keine Runde, sondern setzt nacheinander Spielstände in die Live-Stunde (Level-Bildschirm, Risiko-Ankündigung,
// Reihenfolge-Frage, Freitext prüfen, Auflösung Zuordnen, Endstand) und prüft: kein Programmfehler, erwartete Texte,
// keine Namen an der Tafel beim Freitext, CSV-Knopf lädt eine Datei. Bilder mit LEO_BILDER=ordner.
// Aufruf: npm run quiztafel (baut die Test-Version nach build-test/)
import http from 'node:http';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { rundeAusText, stufenAus, einsatzFrage, folieFuerSpiel, stufeVon } from '../src/lib/wettkampf.ts';

const hier = path.dirname(fileURLToPath(import.meta.url));
const BUILD = path.join(hier, '..', 'build-test');
const SICHERUNG = path.join(hier, '..', '..', 'docs', 'testfaelle', 'fantasie-sicherung.json');
const PW = 'rundgang-1234';
const BILDER = process.env.LEO_BILDER;
if (!existsSync(path.join(BUILD, 'index.html'))) { console.error('Erst bauen (Test-Build nach build-test)'); process.exit(1); }
if (BILDER) mkdirSync(BILDER, { recursive: true });
const TYP = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => {
  const p = decodeURIComponent((q.url ?? '/').split('?')[0]);
  let f = path.join(BUILD, p);
  if (!f.startsWith(BUILD) || !existsSync(f) || statSync(f).isDirectory()) {
    if (p.startsWith('/_app/') || p.includes('.')) { r.writeHead(404); return r.end(); }
    f = path.join(BUILD, 'index.html');
  }
  r.writeHead(200, { 'content-type': TYP[path.extname(f)] ?? 'application/octet-stream' });
  r.end(readFileSync(f));
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const BASIS = `http://127.0.0.1:${server.address().port}`;

// ---------- Spielstände ----------
const e = rundeAusText(readFileSync(path.join(hier, 'LEO_Quiz_Overtourism_voll.txt'), 'utf8'), 'quiz');
const jetzt = () => new Date().toISOString();
const NAMEN = ['Anna M.', 'Ben K.', 'Cem O.', 'Dana P.', 'Eva L.'];
const wkBasis = { rundeId: 'r', art: 'quiz', titel: e.titel, folien: e.folien, ab: 1, sek: 20, tempo: false, knapp: true, top: 5, klasse: 'FOS 11', datum: '2026-12-10', stufen: stufenAus(e.stufen, undefined), av: 31337 };
// Bisherige Folien 0–(bis-1): Anna immer richtig, die anderen abwechselnd
function gespielt(bis) {
  const fragen = [];
  for (let pos = 0; pos < bis; pos++) {
    const f = { ...folieFuerSpiel(wkBasis, pos, (n) => Array.from({ length: n }, (_, i) => (i + 1) % n)), nr: fragen.length + 1, start: jetzt(), ende: jetzt(), aufgeloest: true, antworten: [] };
    if (f.art !== 'quiz') { fragen.push(f); continue; }
    NAMEN.forEach((_, i) => f.antworten.push({ wer: i + 1, platz: i, wert: i === 0 || (pos + i) % 3 ? f.richtig : (f.richtig + 1) % f.optionen.length, zeit: jetzt() }));
    fragen.push(f);
  }
  return fragen;
}
const zustaende = [];
{ // Level-Bildschirm vor Level 3
  const fragen = gespielt(20);
  zustaende.push({ name: 'level', fragen, wk: { ...wkBasis, pos: 19, gezeigt: 3, level: { stufe: 3, seit: '' } }, erwartet: ['Level 3 · Describe or interpret?', 'Punkte ×1,5', 'Zwischenstand'] });
}
{ // Risiko-Ankündigung (Folie 28)
  const fragen = gespielt(27);
  fragen.push({ ...einsatzFrage(wkBasis, 27), nr: fragen.length + 1, start: '', sek: 300, antworten: [{ wer: 1, platz: 0, wert: 2, zeit: jetzt() }, { wer: 2, platz: 1, wert: 0, zeit: jetzt() }] });
  zustaende.push({ name: 'risiko', fragen, wk: { ...wkBasis, pos: 27, gezeigt: 3 }, erwartet: ['Risiko-Frage!', '2 von', '1 setzen etwas'] });
}
{ // Reihenfolge offen (Folie 16)
  const fragen = gespielt(15);
  fragen.push({ ...folieFuerSpiel(wkBasis, 15, (n) => Array.from({ length: n }, (_, i) => n - 1 - i)), nr: fragen.length + 1, start: '', sek: 300, antworten: [] });
  zustaende.push({ name: 'reihenfolge', fragen, wk: { ...wkBasis, pos: 15, gezeigt: 2 }, erwartet: ['Frage 16 von 50 · Level 2', 'Boomers (47 %)', 'Am Handy in die richtige Reihenfolge'] });
}
{ // Freitext prüfen (Folie 30)
  const fragen = gespielt(29);
  const f = { ...folieFuerSpiel(wkBasis, 29, (n) => [n]), nr: fragen.length + 1, start: jetzt(), ende: jetzt(), antworten: [
    { wer: 1, platz: 0, wert: 'This shows that Venice suffers from overtourism.', zeit: jetzt() },
    { wer: 2, platz: 1, wert: 'This shows that there are too many tourists on the bridge.', zeit: jetzt() },
    { wer: 3, platz: 2, wert: 'The bridge is old.', zeit: jetzt() }] };
  fragen.push(f);
  zustaende.push({ name: 'freitext', fragen, wk: { ...wkBasis, pos: 29, gezeigt: 3 }, erwartet: ['Antworten prüfen'], tafelOhne: ['Anna M.', 'The bridge is old'] });
}
{ // Auflösung Zuordnen (Folie 29)
  const fragen = gespielt(28);
  const f = { ...folieFuerSpiel(wkBasis, 28, (n) => Array.from({ length: n }, (_, i) => i)), nr: fragen.length + 1, start: jetzt(), ende: jetzt(), aufgeloest: true, antworten: [] };
  NAMEN.forEach((_, i) => f.antworten.push({ wer: i + 1, platz: i, wert: f.loesung.map((k, j) => (j <= i ? k : 1 - k)), zeit: jetzt() }));
  fragen.push(f);
  zustaende.push({ name: 'zuordnen', fragen, wk: { ...wkBasis, pos: 28, gezeigt: 3 }, erwartet: ['Auflösung', 'Zwischenstand'] });
}
// E243: Etappen. Letzte Folie eines Levels = Etappen-Ende
const letztePos = (st) => e.folien.findLastIndex((x) => stufeVon(x) === st);
{ // Auflösung der letzten Frage von Level 1: Knopf „Etappe 1 auswerten“
  const p1 = letztePos(1);
  zustaende.push({ name: 'etappe-knopf', fragen: gespielt(p1 + 1), wk: { ...wkBasis, pos: p1, gezeigt: 1 }, erwartet: ['Etappe 1 auswerten'] });
  zustaende.push({ name: 'etappe-1', fragen: gespielt(p1 + 1), wk: { ...wkBasis, pos: p1, gezeigt: 1, etappe: 1 }, erwartet: ['Etappe 1 geschafft', 'Etappensieger', 'Gesamtstand'], tafelOhne: ['Nächste Frage'] });
}
{ // letzte Etappe: Knopf „Endstand zeigen“
  zustaende.push({ name: 'etappe-5', fragen: gespielt(50), wk: { ...wkBasis, pos: 49, gezeigt: 5, etappe: 5 }, erwartet: ['Etappe 5 geschafft', 'Endstand zeigen'] });
}
{ // Etappen aus: normale Auflösung
  const p1 = letztePos(1);
  zustaende.push({ name: 'etappe-aus', fragen: gespielt(p1 + 1), wk: { ...wkBasis, pos: p1, gezeigt: 1, etappen: false }, erwartet: ['Nächste Frage'], tafelOhne: ['auswerten'] });
}
{ // Endstand
  const fragen = gespielt(50);
  zustaende.push({ name: 'endstand', fragen, wk: { ...wkBasis, pos: 49, gezeigt: 5, ende: true }, erwartet: ['Endstand', 'Ergebnis herunterladen (CSV)', 'Etappe 1', 'Die meisten Etappensiege'] });
}

let fehler = 0;
const pruefe = (name, ja, info = '') => { if (!ja) { fehler++; console.log(`FEHLER ${name} ${info}`); } };
const browser = await chromium.launch(process.env.LEO_CHROMIUM ? { executablePath: process.env.LEO_CHROMIUM } : {});
try {
  const ctx = await browser.newContext({ viewport: ((x) => ({ width: x[0], height: x[1] }))((process.env.LEO_GROESSE ?? '1440x900').split('x').map(Number)), deviceScaleFactor: BILDER ? 2 : 1, serviceWorkers: 'block', acceptDownloads: true });
  await ctx.route(/\/(abgleich|WebUntis)\/|openholidaysapi/, (r) => r.fulfill({ status: 503, body: '{}' }));
  const p = await ctx.newPage();
  await p.clock.install({ time: new Date('2026-12-15T09:50:00') }); // feste Zeit: Dienstag mit Stunde in der Testklasse, sonst hängt der Test an Ferien und Wochentag
  p.on('pageerror', (x) => { fehler++; console.log(`FEHLER Programmfehler: ${x.message.split('\n')[0]}`); });
  await p.goto(BASIS + '/');
  await p.getByText('Ich habe eine L.E.O.-Datei').click();
  await p.locator('input[type=file]').setInputFiles(SICHERUNG);
  await p.locator('input[type=password]').first().fill(PW);
  await p.getByRole('button', { name: /Einspielen und starten/ }).click();
  await p.locator('input[type=password]').nth(1).fill(PW, { timeout: 5000 });
  await p.getByRole('button', { name: /Einspielen und starten/ }).click();
  await p.waitForTimeout(2500);
  await p.getByRole('button', { name: 'Später' }).click({ timeout: 3000 }).catch(() => {});
  const kursId = await p.evaluate(() => { const d = window.__leo.app.d; return (d.kurse.find((k) => k.id === 'f-fos11w') ?? d.kurse[0]).id; });
  const datum = '2026-12-15';
  await p.goto(`${BASIS}/stunde/${kursId}?datum=${datum}&beginn=09:45`);
  await p.waitForTimeout(1500);
  const setzen = (z) => p.evaluate(({ z, kursId, NAMEN }) => {
    const d = window.__leo.app.d;
    const k = d.kurse.find((x) => x.id === kursId);
    const key = Object.keys(k.lernstoff).sort().at(-1);
    const zeit = new Date().toISOString();
    for (const f of z.fragen) { if (f.start === '') f.start = zeit; }
    if (z.wk.level) z.wk.level.seit = new Date(Date.now() + 3600_000).toISOString(); // nicht von selbst weiter
    k.lernstoff[key].mitmachen = { id: 'c'.repeat(16), token: 't', code: '123456', basis: location.origin, privat: { kty: 'EC' }, anonym: false, erstellt: zeit,
      namen: NAMEN.map((n, i) => ({ sid: `s${i}`, name: n })), fragen: z.fragen, wettkampf: z.wk };
    window.__leo.speichern();
    return key;
  }, { z, kursId, NAMEN });
  // Karte Mitmachen öffnen
  await setzen(zustaende[0]);
  await p.getByRole('button', { name: /Mitmachen/ }).first().click();
  await p.waitForTimeout(800);
  for (const z of zustaende) {
    await setzen(z);
    await p.waitForTimeout(900);
    const karte = await p.locator('main').innerText();
    for (const t of z.erwartet) pruefe(`${z.name} Karte zeigt „${t}“`, karte.toLowerCase().includes(t.toLowerCase()));
    if (BILDER) await p.screenshot({ path: path.join(BILDER, `karte-${z.name}.png`), fullPage: false });
    if (z.name === 'endstand') {
      const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Ergebnis herunterladen (CSV)' }).click()]);
      pruefe('CSV-Name', /\.csv$/.test(dl.suggestedFilename()), dl.suggestedFilename());
    }
  }
  // Tafel-Ansicht: aus der Karte „An die Tafel“, dann die Spielstände nacheinander setzen
  await setzen(zustaende[2]);
  await p.waitForTimeout(600);
  await p.getByRole('button', { name: 'An die Tafel' }).click();
  await p.waitForTimeout(1000);
  for (const z of zustaende) {
    await setzen(z);
    await p.waitForTimeout(900);
    const tafel = await p.locator('body').innerText();
    for (const t of z.erwartet.filter((x) => !x.includes('CSV') && x !== 'Antworten prüfen')) pruefe(`${z.name} Tafel zeigt „${t}“`, tafel.toLowerCase().includes(t.toLowerCase()));
    for (const t of z.tafelOhne ?? []) pruefe(`${z.name} Tafel zeigt NICHT „${t}“`, !tafel.includes(t));
    if (z.name === 'endstand') { // E221: Avatare auf dem Podest geladen
      const n = await p.locator('img.av').evaluateAll((l) => l.filter((i) => i.complete && i.naturalWidth > 0).length);
      pruefe('Tafel zeigt Avatare im Endstand', n >= 3, String(n));
    }
    if (BILDER) await p.screenshot({ path: path.join(BILDER, `tafel-${z.name}.png`) });
  }
} finally {
  await browser.close();
  server.close();
}
console.log(fehler ? `quiztafel: ${fehler} Fehler` : 'quiztafel: alles gut');
process.exit(fehler ? 1 : 0);
