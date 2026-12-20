// Probelauf mit eigenem Handy (E230, Teil 2): echter Briefkasten, Handy-Seite /m/ tritt per Code bei und antwortet,
// der Probe-Raum (lib/probelauf) zählt die Antwort mit, nach dem Schließen ist der Raum auf dem Server weg.
// Aufruf: npm run build && npm run probehandy
import http from 'node:http';
import { readFileSync, existsSync, statSync, mkdtempSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { probeAnlegen, probeWeiter, probeKlasseFuellen, aktuelleFrage, frageFuerEchteHandys } from '../src/lib/probelauf.ts';
import { frageOeffentlich, wertSaeubern, antwortEinsortieren, auswerten } from '../src/lib/mitmachen.ts';
import { neueRundenId, neuerToken, linkHash, schluesselpaar, antwortLesen } from '../src/lib/selbst.ts';
import { rufen } from '../src/lib/abgleich.ts';
import { einrichten, nachweis } from '../src/lib/tresor.ts';

const hier = path.dirname(fileURLToPath(import.meta.url));
const BUILD = path.join(hier, '..', 'build');
const BILDER = process.env.LEO_BILDER;
if (!existsSync(path.join(BUILD, 'm', 'index.html'))) { console.error('Erst bauen: npm run build'); process.exit(1); }
if (BILDER) mkdirSync(BILDER, { recursive: true });

const ordner = mkdtempSync(path.join(tmpdir(), 'leo-probehandy-'));
process.env.ABGLEICH_DATEN = ordner;
process.env.LEO_EINLADUNG = 'probe-handy-test-2026';
const { dienst } = await import('../abgleich/server.mjs');
const ab = dienst().listen(0, '127.0.0.1');
await new Promise((r) => ab.once('listening', r));
const TYP = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.svg': 'image/svg+xml' };
const web = http.createServer((q, r) => {
  const p = decodeURIComponent((q.url ?? '/').split('?')[0]);
  if (p.startsWith('/abgleich/')) {
    const w = http.request({ host: '127.0.0.1', port: ab.address().port, path: q.url, method: q.method, headers: q.headers }, (a) => { r.writeHead(a.statusCode ?? 502, a.headers); a.pipe(r); });
    return q.pipe(w);
  }
  let f = path.join(BUILD, p.endsWith('/') ? p + 'index.html' : p);
  if (!f.startsWith(BUILD) || !existsSync(f) || statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYP[path.extname(f)] ?? 'application/octet-stream' });
  r.end(readFileSync(f));
}).listen(0, '127.0.0.1');
await new Promise((r) => web.once('listening', r));
const BASIS = `http://127.0.0.1:${web.address().port}`;

let fehler = 0;
const pruefe = (name, ja, info = '') => { if (!ja) { fehler++; console.log(`FEHLER ${name} ${info}`); } };
const warteAuf = async (bed, ms = 15000) => { const bis = Date.now() + ms; while (Date.now() < bis) { if (await bed()) return true; await new Promise((r) => setTimeout(r, 300)); } return false; };
const browser = await chromium.launch(process.env.LEO_CHROMIUM ? { executablePath: process.env.LEO_CHROMIUM } : {});
try {
  // Lehrkraft nachgestellt: Probe-Raum aus lib/probelauf, Raum im Briefkasten wie lib/probehandy (start, frage, stand, beenden)
  const t = await einrichten('pw', 1000);
  const token = (await rufen('konto', { basis: BASIS, body: { benutzer: 'probe', nachweis: await nachweis('pw', 'probe', 1000), tresor: t.tresor, einladung: 'probe-handy-test-2026', geraet: 'Test' } })).token;
  const lehrer = (p, body) => rufen(`mit/${p}`, { basis: BASIS, token, body });
  const probe = probeAnlegen({ titel: 'Probe Overtourism', folien: [{ art: 'umfrage', text: 'Wart ihr schon in Venedig?', optionen: ['ja', 'nein'] }, { art: 'wortwolke', text: 'Ein Wort zu Overtourism', max: 3 }] }, 7);
  probeWeiter(probe);
  probeKlasseFuellen(probe);
  const id = neueRundenId(), tk = neuerToken(id), paar = await schluesselpaar(), k = paar.oeffentlich;
  const { code } = await lehrer('start', { id, link: await linkHash(tk), titel: 'Probelauf · Probe Overtourism', schluessel: { kty: k.kty, crv: k.crv, x: k.x, y: k.y }, namen: null });
  Object.assign(probe.raum, { id, token: tk, code, basis: BASIS, privat: paar.privat });
  const frage = () => lehrer('frage', { id, frage: frageOeffentlich(aktuelleFrage(probe), probe.raum) });
  await frage();
  const h = await linkHash(id);
  let geholt = 0;
  const holen = async () => {
    const s = await lehrer('stand', { id, ab: geholt });
    for (const x of s.antworten) {
      const f = probe.raum.fragen.find((y) => y.nr === x.nr);
      const roh = await antwortLesen(paar.privat, x.antwort, h);
      const v = wertSaeubern(f, roh.wert);
      if (v !== null) antwortEinsortieren(f, { wer: 2000 + x.wer, platz: -1, wert: v, zeit: x.zeit });
    }
    geholt += s.antworten.length;
    return s.dabei;
  };

  // Eigenes Handy tritt per Code bei (wie nach dem QR-Code) und antwortet
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const s = await ctx.newPage();
  s.on('pageerror', (x) => { fehler++; console.log(`FEHLER Programmfehler Handy: ${x.message}`); });
  await s.goto(`${BASIS}/m/#${code}`);
  await s.getByText('Wart ihr schon in Venedig?').waitFor();
  pruefe('Handy dabei', await warteAuf(async () => (await holen()) === 1));
  await s.getByRole('button', { name: /nein/ }).click();
  await s.getByRole('button', { name: 'Abschicken' }).click();
  await s.getByText('Angekommen').waitFor();
  await warteAuf(async () => { await holen(); return aktuelleFrage(probe).antworten.length === 26; });
  const e = auswerten(probe.raum, aktuelleFrage(probe));
  pruefe('Tafel zählt 25 eingespielte + 1 Handy', e.balken.reduce((a, b) => a + b.zahl, 0) === 26, JSON.stringify(e.balken));
  // Nächste Frage: Wortwolke vom Handy
  probeWeiter(probe);
  await frage();
  await s.getByText('Ein Wort zu Overtourism').waitFor({ timeout: 8000 });
  await s.locator('input.feld').first().fill('Massentourismus');
  await s.getByRole('button', { name: 'Abschicken' }).click();
  pruefe('Wort vom Handy angekommen', await warteAuf(async () => { await holen(); return aktuelleFrage(probe).antworten.some((a) => JSON.stringify(a.wert).includes('Massentourismus')); }));
  // Schließen: Raum auf dem Server löschen
  await lehrer('beenden', { id });
  let weg = false;
  try { await lehrer('stand', { id, ab: 0 }); } catch (x) { weg = x.status === 404; }
  pruefe('Raum nach dem Schließen weg', weg);
  await s.getByText('Runde beendet').waitFor({ timeout: 8000 });
  await ctx.close();

  // Leserennen (E255): eigener Probe-Raum, das Handy liest, antwortet, und bekommt nach dem Nachreichen des Stands das Urteil
  const lese = probeAnlegen({ titel: 'Probe Lesen', folien: [], art: 'lesen', lesetext: 'Mia worked at a school in Leeds.\n\nShe liked it.', aufgaben: [{ art: 'auswahl', text: 'Where did Mia work?', optionen: ['at a bank', 'at a school'], richtig: 1 }, { art: 'wort', text: 'Find the city.', woerter: ['Leeds'] }] });
  probeWeiter(lese);
  probeKlasseFuellen(lese);
  const lid = neueRundenId(), ltk = neuerToken(lid), lpaar = await schluesselpaar(), lk = lpaar.oeffentlich;
  const { code: lcode } = await lehrer('start', { id: lid, link: await linkHash(ltk), titel: 'Probelauf · Probe Lesen', schluessel: { kty: lk.kty, crv: lk.crv, x: lk.x, y: lk.y }, namen: null });
  Object.assign(lese.raum, { id: lid, token: ltk, code: lcode, basis: BASIS, privat: lpaar.privat });
  const lfrage = () => lehrer('frage', { id: lid, frage: frageFuerEchteHandys(frageOeffentlich(aktuelleFrage(lese), lese.raum)) });
  await lfrage();
  const lh = await linkHash(lid);
  let lgeholt = 0;
  const lholen = async () => {
    const st = await lehrer('stand', { id: lid, ab: lgeholt });
    for (const x of st.antworten) {
      const f = lese.raum.fragen.find((y) => y.nr === x.nr);
      const roh = await antwortLesen(lpaar.privat, x.antwort, lh);
      const v = wertSaeubern(f, roh.wert);
      if (v !== null) antwortEinsortieren(f, { wer: 2000 + x.wer, platz: -1, wert: v, zeit: x.zeit });
    }
    lgeholt += st.antworten.length;
    return st.antworten.length;
  };
  const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const lhandy = await ctx2.newPage();
  lhandy.on('pageerror', (x) => { fehler++; console.log(`FEHLER Programmfehler Handy (Lesen): ${x.message}`); });
  await lhandy.goto(`${BASIS}/m/#${lcode}`);
  await lhandy.getByText('Mia worked at a school in Leeds.').waitFor({ timeout: 8000 });
  await lhandy.getByRole('button', { name: 'Zu den Aufgaben' }).click();
  await lhandy.getByRole('button', { name: /at a school/ }).click();
  pruefe('Leserennen: Antwort vom Handy angekommen', await warteAuf(async () => { await lholen(); return aktuelleFrage(lese).antworten.some((a) => a.wer >= 2000); }));
  await lfrage(); // wie im Probelauf: nach neuen Antworten den Stand neu rechnen und nachreichen
  await lhandy.getByText(/Richtig/i).first().waitFor({ timeout: 8000 });
  const mein = aktuelleFrage(lese).antworten.find((a) => a.wer >= 2000);
  pruefe('Leserennen: Stand des echten Handys gerechnet', JSON.stringify(mein?.wert?.a) === JSON.stringify([1, null]), JSON.stringify(mein?.wert));
  await lehrer('beenden', { id: lid });
  await ctx2.close();
} finally {
  await browser.close();
  ab.close(); web.close();
  rmSync(ordner, { recursive: true, force: true });
}
console.log(`probehandy: ${fehler ? fehler + ' Fehler' : 'eigenes Handy tritt bei, antwortet (Umfrage, Wortwolke, Leserennen mit Urteil), Raum nach dem Schließen weg'}`);
if (fehler) process.exit(1);
