// Gemeinsame Umgebung für die Entwurfsbilder: gebaute App (unverändert), erfundene Testdaten, feste Uhrzeit.
import http from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const hier = path.dirname(fileURLToPath(import.meta.url));
export const ORDNER = path.join(hier, '..');
const APP = path.join(hier, '..', '..', '..', '..', 'app');
const { chromium } = createRequire(path.join(APP, 'package.json'))('playwright');
const BUILD = path.join(APP, 'build');
const PW = 'entwurf-1234';
export const LAUFEND = '2026-11-27T10:00:00+01:00'; // Freitag, 2FOS 25-1 läuft seit 09:45
export const FREI = '2026-11-28T10:00:00+01:00'; // Samstag
export const GROESSEN = [
  { name: 'pc', viewport: { width: 1366, height: 768 } },
  { name: 'touch', viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true }
];

/** Testdaten aus docs/testfaelle, ergänzt um Vertretungen, viele Notenspalten und den Fall „0 Punkte neben leer“. */
function daten() {
  const roh = JSON.parse(readFileSync(path.join(hier, '..', '..', '..', 'testfaelle', 'fantasie-sicherung.json'), 'utf8'));
  const d = roh.daten ?? roh;
  const stunde = (datum, beginn, ende, titel, raum) => ({ datum, beginn, ende, titel, raum, vertretung: true });
  d.einstellungen.untis = {
    schule: 'Testschule', benutzer: 'test', kuerzel: 'TST', abgerufen: '2026-11-27T07:30:00.000Z',
    halbjahrVon: '2026-08-24', halbjahrBis: '2027-07-09', ausfaelle: [], tageVon: '2026-11-27', tageBis: '2026-11-30',
    tage: [stunde('2026-11-27', '13:30', '15:00', 'BÜ 25-1 Englisch', '2.07'), stunde('2026-11-30', '13:30', '15:00', 'GEV 26-2 Englisch', '3.11')]
  };
  d.einstellungen.untisAuto = false;
  const k = d.kurse.find((x) => x.id === 'f-fos11e');
  const neu = ['Vokabeltest 2', 'Vokabeltest 3', 'Mediation', 'Listening', 'Reading', 'Writing', 'Portfolio', 'Rollenspiel', 'Hörverstehen 2', 'Grammatiktest', 'Projektmappe'];
  neu.forEach((name, j) => {
    const id = `f-fos11e-x${j}`;
    k.leistungen.push({ id, name, art: 'Test', gruppe: 'sl', gewicht: 1, datum: `2026-11-${String(j + 9).padStart(2, '0')}` });
    k.schueler.forEach((sid, i) => { if (!(j === neu.length - 1 && i % 3)) k.zellen[`${id}:${sid}`] = { wert: (i * 5 + j * 3) % 16 }; });
  });
  // Letzte Spalte: Höchstpunktzahl, daneben 0 erreichte Punkte (eingetragen) und leer (noch nichts)
  const letzte = `f-fos11e-x${neu.length - 1}`;
  k.leistungen.find((l) => l.id === letzte).maxPunkte = 40;
  const sortiert = k.schueler.map((id) => d.schueler.find((s) => s.id === id)).sort((a, b) => a.nachname.localeCompare(b.nachname, 'de'));
  k.zellen[`${letzte}:${sortiert[19].id}`] = { wert: 0, punkte: 0, prozent: 0 };
  delete k.zellen[`${letzte}:${sortiert[20].id}`];
  const ziel = path.join(mkdtempSync(path.join(tmpdir(), 'leo-entwurf-')), 'sicherung.json');
  writeFileSync(ziel, JSON.stringify(roh));
  return ziel;
}

export async function start() {
  if (!existsSync(path.join(BUILD, 'index.html'))) throw new Error('Erst bauen: in app/ „npm ci && npm run build“');
  const TYP = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.mjs': 'text/javascript' };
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
  const basis = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ args: ['--lang=de-DE'], env: { ...process.env, LANGUAGE: 'de' } });
  const datei = daten();

  async function seite(groesse, zeit) {
    const { name, ...opt } = groesse;
    const ctx = await browser.newContext({ ...opt, deviceScaleFactor: 2, serviceWorkers: 'block', locale: 'de-DE', timezoneId: 'Europe/Berlin', reducedMotion: 'reduce' });
    await ctx.route(/\/(abgleich|WebUntis)\/|openholidaysapi/, (r) => r.fulfill({ status: 503, body: '{}' }));
    const p = await ctx.newPage();
    await p.clock.setFixedTime(new Date(zeit));
    const fehler = [];
    p.on('pageerror', (e) => fehler.push(e.message));
    await p.goto(basis + '/');
    await p.getByText('Ich habe eine L.E.O.-Datei').click();
    await p.locator('input[type=file]').setInputFiles(datei);
    await p.locator('input[type=password]').first().fill(PW);
    await p.getByRole('button', { name: /Einspielen und starten/ }).click();
    await p.locator('input[type=password]').nth(1).fill(PW, { timeout: 5000 });
    await p.getByRole('button', { name: /Einspielen und starten/ }).click();
    await p.locator('#hauptinhalt').or(p.getByRole('button', { name: 'Später' })).first().waitFor();
    await p.getByRole('button', { name: 'Später' }).click({ timeout: 3000 }).catch(() => {});
    await p.locator('#hauptinhalt').waitFor();
    p.fehler = fehler;
    p.geh = async (pfad) => { // Seitenwechsel innerhalb der App (ohne Neuladen), wie ein Antippen
      await p.evaluate((z) => { const a = document.createElement('a'); a.href = z; document.body.append(a); a.click(); a.remove(); }, pfad);
      await p.waitForTimeout(700);
    };
    p.basis = basis;
    return p;
  }
  return { seite, ende: async () => { await browser.close(); server.close(); } };
}

/** Bild aufnehmen und Überlauf melden (Seite breiter als der Bildschirm). */
export async function bild(p, datei) {
  await p.waitForTimeout(700);
  const ueber = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (ueber > 1) console.warn(`${datei}: ${ueber} px seitlicher Überlauf`);
  await p.screenshot({ path: path.join(ORDNER, 'bilder', datei + '.png') });
}
