// Tafelstandard (Phase 2, P2-6/P2-7): Tafelansichten in Tafelgrößen öffnen und messen.
// Prüft je Ansicht: keine Programmfehler, nichts läuft seitlich oder unten aus dem Bild, Schrift und Tippflächen groß genug.
// Bilder mit LEO_BILDER=ordner. Aufruf: npm run tafelstandard (baut die Test-Version nach build-test/)
import http from 'node:http';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const hier = path.dirname(fileURLToPath(import.meta.url));
const BUILD = path.join(hier, '..', 'build-test');
const SICHERUNG = path.join(hier, '..', '..', 'docs', 'testfaelle', 'fantasie-sicherung.json');
const PW = 'rundgang-1234';
const BILDER = process.env.LEO_BILDER;
const NUR = process.env.LEO_NUR?.split(',');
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

// ---------- Spielstände (frei erfunden) ----------
const NAMEN = Array.from({ length: 28 }, (_, i) => `Kind ${i + 1}`);
const zeit = '2026-12-10T08:00:00.000Z';
const an = (werte) => werte.map((wert, i) => ({ wer: i + 1, platz: i % NAMEN.length, wert, zeit }));
const reihe = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const SATZ = 'Der Tourismus bringt Geld in die Stadt, macht aber Wohnraum für Einheimische teurer.';
const FRAGE = 'Welche Folge des Massentourismus ist für die Menschen vor Ort am schwerwiegendsten?';
const optionen = ['Steigende Mieten', 'Volle Straßen und Busse', 'Müll an Stränden', 'Verlust von Läden für den Alltag', 'Lärm in der Nacht', 'Mehr Arbeitsplätze nur im Sommer'];
const FRAGEN = {
  umfrage: { art: 'umfrage', text: FRAGE, optionen, antworten: an(reihe(27, (i) => i % 6)) },
  umfrageZu: { art: 'umfrage', text: FRAGE, optionen, ende: zeit, aufgeloest: true, antworten: an(reihe(27, (i) => i % 6)) },
  wortwolke: { art: 'wortwolke', text: 'Ein Wort zu eurem letzten Urlaub', antworten: an(reihe(28, (i) => [['Sonne', 'Meer', 'Stau', 'Familie', 'Eis', 'Wandern', 'Museum', 'Schlaf', 'Flughafen', 'Zelt', 'Berge', 'Hitze'][i % 12]])) },
  frei: { art: 'frei', text: 'Schreibt ein Argument für eine Kurtaxe auf.', antworten: an(reihe(28, (i) => `${i + 1}. ${SATZ}`)) },
  galerie: { art: 'galerie', text: 'Stellt euer Gruppenergebnis ein.', freigegeben: true, antworten: an(reihe(18, (i) => ({ g: `Gruppe ${i + 1}`, t: `${SATZ} ${SATZ}` }))) },
  fragenbox: { art: 'fragen', text: 'Was wollt ihr noch wissen?', liste: reihe(14, (i) => `Frage ${i + 1}: Wird das Thema in der nächsten Klausur vorkommen und wie ausführlich?`), antworten: an(reihe(20, (i) => ({ f: i < 14 ? `Frage ${i + 1}: Wird das Thema in der nächsten Klausur vorkommen und wie ausführlich?` : undefined, s: [i % 14] }))) },
  themen: { art: 'themen', text: 'Wählt ein Referatsthema.', optionen: reihe(16, (i) => `Thema ${i + 1}: Folgen des Tourismus in Region ${i + 1}`), plaetze: 2, antworten: an(reihe(28, (i) => i % 16)) },
  ampel: { art: 'ampel', text: 'Habt ihr die Zinsrechnung verstanden?', antworten: an(reihe(27, (i) => i % 3)) },
  linie: { art: 'linie', text: 'Städte sollten die Zahl der Gäste begrenzen.', antworten: an(reihe(27, (i) => (i * 37) % 101)) },
  feedback: { art: 'feedback', text: 'Wie war die Präsentation?', optionen: ['Verständlich erklärt', 'Gut gegliedert', 'Blickkontakt', 'Folien lesbar', 'Zeit eingehalten'], antworten: an(reihe(27, (i) => ({ k: [i % 4, (i + 1) % 4, 3, 2, (i + 2) % 4] }))) },
  reihenfolge: { art: 'reihenfolge', text: 'Bringt die Schritte in die richtige Reihenfolge.', optionen: ['Problem benennen', 'Ursachen sammeln', 'Lösungen vorschlagen', 'Vor- und Nachteile abwägen', 'Entscheidung treffen', 'Ergebnis überprüfen', 'Maßnahmen anpassen', 'Bericht schreiben'], misch: [3, 1, 7, 0, 5, 2, 6, 4], ende: zeit, aufgeloest: true, antworten: an(reihe(20, () => [3, 1, 7, 0, 5, 2, 6, 4])) },
  luecken: { art: 'teilpunkteLuecken', text: reihe(20, (i) => `Satz ${i + 1} ___`).join(', '), luecken: reihe(20, (i) => `Wort${i + 1}`), ende: zeit, aufgeloest: true, antworten: an(reihe(20, (i) => reihe(20, (j) => (i + j) % 3 ? `Wort${j + 1}` : ''))) },
};
FRAGEN.luecken.art = 'luecken';

let fehler = 0;
const pruefe = (name, ja, info = '') => { if (!ja) { fehler++; console.log(`FEHLER ${name} ${info}`); } };
const browser = await chromium.launch(process.env.LEO_CHROMIUM ? { executablePath: process.env.LEO_CHROMIUM } : {});
const [B, H] = (process.env.LEO_GROESSE ?? '1920x1080').split('x').map(Number);
try {
  const ctx = await browser.newContext({ viewport: { width: B, height: H }, serviceWorkers: 'block' });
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
  const setzen = (f) => p.evaluate(({ f, kursId, NAMEN }) => {
    const d = window.__leo.app.d;
    const k = d.kurse.find((x) => x.id === kursId);
    const key = Object.keys(k.lernstoff).sort().at(-1);
    const zeit = new Date().toISOString();
    k.lernstoff[key].mitmachen = { id: 'c'.repeat(16), token: 't', code: '123456', basis: location.origin, privat: { kty: 'EC' }, anonym: false, erstellt: zeit,
      namen: NAMEN.map((n, i) => ({ sid: `s${i}`, name: n })), fragen: [{ start: zeit, ...f }] };
    window.__leo.speichern();
  }, { f, kursId, NAMEN });
  await setzen({ ...FRAGEN.umfrage, nr: 1 });
  await p.getByRole('button', { name: /Mitmachen/ }).first().click();
  await p.getByRole('button', { name: 'An die Tafel' }).click();
  await p.waitForTimeout(800);
  for (const [nr, [name, f]] of Object.entries(FRAGEN).entries()) {
    if (NUR && !NUR.includes(name)) continue;
    await setzen({ ...f, nr: nr + 2 });
    await p.waitForTimeout(900);
    const m = await p.evaluate(() => {
      const b = document.querySelector('.beamer');
      const sicht = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden'; };
      let klein = 999, kleinText = '';
      for (const el of b.querySelectorAll('*')) {
        if (!sicht(el) || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1)) continue;
        const g = parseFloat(getComputedStyle(el).fontSize);
        if (g < klein) { klein = g; kleinText = el.textContent.trim().slice(0, 40); }
      }
      const tipp = [...b.querySelectorAll('button, a[href], summary')].filter(sicht).map((el) => Math.round(el.getBoundingClientRect().height));
      return { hoeheUeber: b.scrollHeight - b.clientHeight, breiteUeber: b.scrollWidth - b.clientWidth, klein, kleinText, tipp: Math.min(...tipp) };
    });
    console.log(`${name.padEnd(12)} scroll ${m.hoeheUeber}/${m.breiteUeber}  Schrift ab ${m.klein.toFixed(1)} („${m.kleinText}“)  Knöpfe ab ${m.tipp}`);
    pruefe(`${name}: nichts zum Scrollen`, m.hoeheUeber <= 0 && m.breiteUeber <= 0, `${m.hoeheUeber}/${m.breiteUeber}`);
    pruefe(`${name}: Tippflächen mindestens 56 px`, m.tipp >= Math.min(56, H * 0.052), String(m.tipp));
    pruefe(`${name}: Schrift mindestens 1/60 der Höhe`, m.klein >= H / 60 - 0.1, `${m.klein} „${m.kleinText}“`);
    if (BILDER) await p.screenshot({ path: path.join(BILDER, `${B}-${name}.png`) });
    // Blättern: jede Seite erreichbar, zusammen alle Einträge, keine doppelt
    const nav = p.locator('[data-blaettern]');
    if (await nav.count()) {
      const sichtbar = () => p.evaluate(() => [...document.querySelectorAll('.seiten .karten > *, .seiten .fbox > li, .seiten .themen > li')].filter((e) => e.offsetParent).map((e) => e.textContent));
      const gesehen = await sichtbar();
      const n = Number((await nav.innerText()).match(/von (\d+)/)[1]);
      for (let i = 1; i < n; i++) { await p.keyboard.press('PageDown'); gesehen.push(...(await sichtbar())); }
      pruefe(`${name}: letzte Seite erreicht`, (await nav.innerText()).includes(`Seite ${n} von ${n}`));
      const alle = await p.locator('.seiten .karten > *, .seiten .fbox > li, .seiten .themen > li').count();
      pruefe(`${name}: alle Einträge genau einmal`, new Set(gesehen).size === gesehen.length && gesehen.length === alle, `${gesehen.length} von ${alle}, ${n} Seiten`);
      if (BILDER) await p.screenshot({ path: path.join(BILDER, `${B}-${name}-letzte.png`) });
      await nav.locator('button').first().click({ timeout: 3000 });
      pruefe(`${name}: zurückblättern`, (await nav.innerText()).includes(`Seite ${n - 1} von ${n}`));
    }
  }
  // Die übrigen Reiter der Tafel
  for (const reiter of ['Aufgabe', 'Timer', 'Namen ziehen', 'Gruppen', 'Klausur-Uhr', 'Erinnerung']) {
    if (NUR) break;
    await p.locator('.beamer header button').filter({ hasText: new RegExp(`^\\s*${reiter}\\s*$`) }).click();
    await p.waitForTimeout(500);
    const u = await p.evaluate(() => { const b = document.querySelector('.beamer'); return [b.scrollHeight - b.clientHeight, b.scrollWidth - b.clientWidth]; });
    console.log(`${reiter.padEnd(12)} scroll ${u.join('/')}`);
    // Gleiche Größe im Verhältnis zur Tafel, egal ob 1920×1080 oder 3840×2160 (Messung nach zoom)
    const knopf = await p.evaluate(() => Math.min(999, ...[...document.querySelectorAll('.beamer main button')].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect().height)));
    console.log(`${''.padEnd(12)} kleinster Knopf ${Math.round(knopf)} (${(knopf / H * 1080).toFixed(0)} auf 1080 umgerechnet)`);
    if (reiter === 'Timer') pruefe('Timer: Tippflächen mindestens 56 px', knopf >= H * 0.05, String(knopf));
    pruefe(`${reiter}: nichts zum Scrollen`, u[0] <= 0 && u[1] <= 0, u.join('/'));
    if (BILDER) await p.screenshot({ path: path.join(BILDER, `${B}-reiter-${reiter.replace(/ /g, '')}.png`) });
    if (reiter === 'Klausur-Uhr') {
      await p.getByText('90 min').click();
      await p.locator('.weiter').click();
      await p.waitForTimeout(300);
      if (BILDER) await p.screenshot({ path: path.join(BILDER, `${B}-reiter-KlausurVorher.png`) });
      await p.locator('.start').click();
      await p.waitForTimeout(500);
      const l = await p.evaluate(() => { const b = document.querySelector('.beamer'); return [b.scrollHeight - b.clientHeight, b.scrollWidth - b.clientWidth]; });
      pruefe('Klausur läuft: nichts zum Scrollen', l[0] <= 0 && l[1] <= 0, l.join('/'));
      if (BILDER) await p.screenshot({ path: path.join(BILDER, `${B}-reiter-KlausurLaeuft.png`) });
    }
  }
} finally {
  await browser.close();
  server.close();
}
console.log(fehler ? `tafelstandard: ${fehler} Fehler` : 'tafelstandard: alles gut');
process.exit(fehler ? 1 : 0);
