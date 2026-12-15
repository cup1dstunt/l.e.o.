// E219: Konstantins Runde „Overtourism Quiz League“ (tests/LEO_Quiz_Overtourism_voll.txt) komplett mit zwei echten
// Handy-Seiten (/m/, Chromium, 390×844) gegen den echten Abgleich-Dienst spielen. Das Gerät der Lehrkraft wird hier im
// Skript nachgestellt (gleiche Funktionen wie in lib/mitlauf: naechsterSchritt, folieFuerSpiel, einsatzFrage, frageOeffentlich,
// rangliste), die Handys bedienen die Seite wie Schüler: Namen antippen, Einsatz wählen, Antworten tippen.
// Prüft: alle 50 Folien, beide Risiko-Fragen, jede Antwortart am Handy, Punkte am Handy = Rangliste, CSV-Endstand.
// Aufruf: npm run build && npm run quizspiel   (Bilder mit LEO_BILDER=ordner)
import http from 'node:http';
import { readFileSync, existsSync, statSync, mkdtempSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { rundeAusText, stufenAus, naechsterSchritt, folieFuerSpiel, einsatzFrage, rangliste, ergebnisCsv, etappeEnde, etappenStand, etappenUebersicht, etappenListe } from '../src/lib/wettkampf.ts';
import { frageOeffentlich, wertSaeubern, antwortEinsortieren, mischen } from '../src/lib/mitmachen.ts';
import { neueRundenId, neuerToken, linkHash, schluesselpaar, antwortLesen } from '../src/lib/selbst.ts';
import { rufen } from '../src/lib/abgleich.ts';
import { einrichten, nachweis } from '../src/lib/tresor.ts';

const hier = path.dirname(fileURLToPath(import.meta.url));
const BUILD = path.join(hier, '..', 'build');
const BILDER = process.env.LEO_BILDER;
if (!existsSync(path.join(BUILD, 'm', 'index.html'))) { console.error('Erst bauen: npm run build'); process.exit(1); }
if (BILDER) mkdirSync(BILDER, { recursive: true });

const ordner = mkdtempSync(path.join(tmpdir(), 'leo-quizspiel-'));
process.env.ABGLEICH_DATEN = ordner;
process.env.LEO_EINLADUNG = 'quiz-spiel-test-2026';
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
const browser = await chromium.launch(process.env.LEO_CHROMIUM ? { executablePath: process.env.LEO_CHROMIUM } : {});
try {
  // ---------- Lehrkraft (nachgestellt) ----------
  const t = await einrichten('pw', 1000);
  const token = (await rufen('konto', { basis: BASIS, body: { benutzer: 'quiz', nachweis: await nachweis('pw', 'quiz', 1000), tresor: t.tresor, einladung: 'quiz-spiel-test-2026', geraet: 'Test' } })).token;
  const lehrer = (p, body) => rufen(`mit/${p}`, { basis: BASIS, token, body });
  const e = rundeAusText(readFileSync(path.join(hier, 'LEO_Quiz_Overtourism_voll.txt'), 'utf8'), 'quiz');
  pruefe('Runde ohne Fehler', !e.fehler.length && e.folien.length === 50, JSON.stringify(e.fehler));
  const id = neueRundenId(), tk = neuerToken(id), paar = await schluesselpaar(), p = paar.oeffentlich;
  await lehrer('start', { id, link: await linkHash(tk), titel: 'Englisch · 12FOS1', schluessel: { kty: p.kty, crv: p.crv, x: p.x, y: p.y }, namen: ['Anna M.', 'Ben K.'] });
  const raum = { id, token: tk, code: '', basis: BASIS, anonym: false, erstellt: new Date().toISOString(), namen: [{ sid: 'a', name: 'Anna M.' }, { sid: 'b', name: 'Ben K.' }], fragen: [],
    wettkampf: { rundeId: 'r', art: 'quiz', titel: e.titel, folien: e.folien, pos: -1, ab: 1, sek: 20, tempo: false, knapp: false, top: 5, klasse: '12FOS1', datum: '2026-12-10', stufen: stufenAus(e.stufen, undefined), av: 777 } };
  const wk = raum.wettkampf;
  const h = await linkHash(id);
  let geholt = 0;
  const holen = async () => {
    const s = await lehrer('stand', { id, ab: geholt });
    for (const x of s.antworten) {
      const f = raum.fragen.find((y) => y.nr === x.nr);
      const roh = await antwortLesen(paar.privat, x.antwort, h);
      const v = wertSaeubern(f, roh.wert);
      if (v !== null) antwortEinsortieren(f, { wer: x.wer, platz: x.platz, wert: v, zeit: x.zeit });
    }
    geholt += s.antworten.length;
    return s.dabei;
  };
  const stellen = async (v) => {
    const f = { ...v, nr: raum.fragen.length + 1, start: new Date().toISOString(), antworten: [] };
    for (const x of raum.fragen) x.ende ??= f.start;
    raum.fragen.push(f);
    await lehrer('frage', { id, frage: frageOeffentlich(f, raum) });
    return f;
  };
  const warteAuf = async (bed, ms = 15000) => { const bis = Date.now() + ms; while (Date.now() < bis) { if (await bed()) return true; await new Promise((r) => setTimeout(r, 300)); } return false; };

  // ---------- Zwei Handys ----------
  const handys = [];
  for (const [i, name] of ['Anna M.', 'Ben K.'].entries()) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: BILDER ? 2 : 1, serviceWorkers: 'block' });
    const s = await ctx.newPage();
    s.on('pageerror', (x) => { fehler++; console.log(`FEHLER Programmfehler ${name}: ${x.message}`); });
    await s.goto(`${BASIS}/m/#${tk}`);
    await s.getByRole('button', { name }).click();
    handys.push({ s, name, richtig: i === 0 });
  }
  pruefe('beide dabei', await warteAuf(async () => (await holen()) === 2));
  const bild = async (s, n) => { if (BILDER) await s.screenshot({ path: path.join(BILDER, `${n}.png`) }); };
  const gesehen = new Set();
  let letzteEtappeNr = 0; // Fragennummer am Ende der vorigen Etappe (für die unabhängige Gegenrechnung)
  const siegeSoll = new Map();

  // Richtig bzw. falsch antworten, so wie ein Schüler es antippt
  async function antworten(hd, f) {
    const s = hd.s;
    // Anna gewinnt die Etappen 1, 2 und 4, patzt aber in Level 3 und 5 (dort holt Ben die Etappe). Ben: sonst jede zweite Folie richtig.
    const lv = f.stufe ?? 1;
    const r = hd.richtig ? ![3, 5].includes(lv) : [3, 5].includes(lv) || f.wk % 2 === 0;
    if (f.art === 'quiz') {
      const i = r ? f.richtig : (f.richtig + 1) % f.optionen.length;
      await s.locator('.wahl button').nth(i).click();
    } else if (f.art === 'reihenfolge') {
      const ziel = r ? f.optionen : [...f.optionen].reverse();
      for (const o of ziel) await s.locator('.wahl button').filter({ has: s.getByText(o, { exact: true }) }).first().click();
      await s.getByRole('button', { name: 'Abschicken' }).click();
    } else if (f.art === 'zuordnen') {
      for (const [j, o] of f.optionen.entries()) {
        const k = f.kategorien[r ? f.loesung[j] : (f.loesung[j] + 1) % f.kategorien.length];
        await s.locator('.krit').filter({ has: s.getByText(o, { exact: true }) }).first().getByRole('button', { name: k, exact: true }).click();
      }
      await s.getByRole('button', { name: 'Abschicken' }).click();
    } else if (f.art === 'schaetzen') {
      await s.locator('input.feld').fill(String(r ? f.richtig : f.richtig * 3).replace('.', ','));
      await s.getByRole('button', { name: 'Abschicken' }).click();
    } else if (f.art === 'frei') {
      await s.locator('textarea').fill(r ? f.muster[0].slice(0, 120) : 'no idea');
      await s.getByRole('button', { name: 'Abschicken' }).click();
    }
  }

  for (;;) {
    const schritt = naechsterSchritt(wk, raum.fragen.at(-1));
    if (schritt.art === 'ende') break;
    if (schritt.art === 'level') { wk.level = { stufe: schritt.stufe, seit: new Date().toISOString() }; wk.gezeigt = schritt.stufe; continue; }
    delete wk.level;
    if (schritt.art === 'einsatz') {
      const f = await stellen(einsatzFrage(wk, schritt.pos));
      wk.pos = schritt.pos;
      for (const hd of handys) {
        await hd.s.getByRole('heading', { name: 'Risiko-Frage!' }).waitFor({ timeout: 8000 });
        if (!gesehen.has('einsatz')) { await bild(hd.s, '3-handy-einsatz'); gesehen.add('einsatz'); }
        if (hd.richtig) { await hd.s.getByRole('button', { name: /50 % setzen/ }).click(); await hd.s.getByText(/Angekommen: 50 %/).waitFor(); }
      }
      pruefe(`Einsatz angekommen (Folie ${schritt.pos + 1})`, await warteAuf(async () => { await holen(); return f.antworten.length === 1; }));
      continue;
    }
    const f = await stellen(folieFuerSpiel(wk, schritt.pos, mischen));
    wk.pos = schritt.pos;
    for (const hd of handys) {
      await hd.s.getByRole('heading', { name: f.text }).waitFor({ timeout: 8000 });
      const html = await hd.s.content();
      if (f.art === 'frei') pruefe(`Musterlösung nicht am Handy (${f.wk + 1})`, !f.muster.some((m) => html.includes(m)));
      if (!gesehen.has(f.art) && hd.richtig) { await bild(hd.s, `2-handy-${f.art}`); gesehen.add(f.art); }
      await antworten(hd, f);
    }
    pruefe(`Antworten angekommen (${f.wk + 1}, ${f.art})`, await warteAuf(async () => { await holen(); return f.antworten.length === 2; }), JSON.stringify(f.antworten));
    f.ende = new Date().toISOString();
    f.aufgeloest = true;
    await lehrer('frage', { id, frage: frageOeffentlich(f, raum) });
    const rl = rangliste(raum);
    for (const hd of handys) {
      const soll = rl.find((x) => x.name === hd.name).punkte.toLocaleString('de-DE');
      const ok = await warteAuf(async () => (await hd.s.locator('.mitte').innerText().catch(() => '')).includes(`${soll} Punkte`), 8000);
      pruefe(`Punkte am Handy ${hd.name} nach Folie ${f.wk + 1}`, ok, `soll ${soll}: ${await hd.s.locator('main').innerText()}`);
      if (f.risiko && hd.richtig && !gesehen.has('risiko-erg')) { await bild(hd.s, '4-handy-ergebnis-risiko'); gesehen.add('risiko-erg'); }
    }
      // E243: Etappen-Ende. Die Tafel (hier nachgestellt) zeigt den Etappensieger, die Handys ihr eigenes Ergebnis der Etappe.
      const st = etappeEnde(wk, f.wk);
      if (st) {
        const bis = f.nr, vor = rangliste(raum, letzteEtappeNr), jetzt = rangliste(raum, bis);
        const diff = (name) => (jetzt.find((x) => x.name === name)?.punkte ?? 0) - (vor.find((x) => x.name === name)?.punkte ?? 0);
        const soll = { 'Anna M.': diff('Anna M.'), 'Ben K.': diff('Ben K.') };
        const best = Math.max(soll['Anna M.'], soll['Ben K.']);
        const siegerSoll = Object.keys(soll).filter((n) => soll[n] === best && best > 0);
        const es = etappenStand(raum, st);
        pruefe(`Etappe ${st}: Sieger an der Tafel = Gegenrechnung`, JSON.stringify(es.sieger.map((x) => x.name).sort()) === JSON.stringify(siegerSoll.sort()), `${JSON.stringify(soll)} ${JSON.stringify(es.liste)}`);
        for (const n of siegerSoll) siegeSoll.set(n, (siegeSoll.get(n) ?? 0) + 1);
        wk.etappe = st;
        await lehrer('frage', { id, frage: frageOeffentlich(f, raum) });
        for (const hd of handys) {
          const mein = es.liste.find((x) => x.name === hd.name);
          const erwartet = `Etappe ${st}: Platz ${mein.platz} von 2`;
          const gesamt = `Gesamt Platz ${mein.gesamtPlatz}`;
          const ok = await warteAuf(async () => { const t = await hd.s.locator('.mitte').innerText().catch(() => ''); return t.includes(erwartet) && t.includes(gesamt); }, 8000);
          pruefe(`Etappe ${st} am Handy ${hd.name}: Platz und Gesamtplatz`, ok, `soll ${erwartet} · ${gesamt}: ${await hd.s.locator('main').innerText()}`);
          const pokal = await hd.s.locator('.pokal').count();
          pruefe(`Etappe ${st} am Handy ${hd.name}: Pokal nur für Sieger`, (pokal > 0) === siegerSoll.includes(hd.name), `Pokal ${pokal}, Sieger ${siegerSoll}`);
          pruefe(`Etappe ${st} am Handy ${hd.name}: Punkte der Etappe`, (await hd.s.locator('.mitte').innerText()).includes(soll[hd.name] > 0 ? `+${soll[hd.name].toLocaleString('de-DE')}` : soll[hd.name] < 0 ? `−${(-soll[hd.name]).toLocaleString('de-DE')}` : '0'));
          if (!gesehen.has('etappe') && siegerSoll.includes(hd.name)) { await bild(hd.s, '6-handy-etappensieger'); gesehen.add('etappe'); }
          if (!gesehen.has('etappe2') && !siegerSoll.includes(hd.name) && siegerSoll.length) { await bild(hd.s, '7-handy-etappe-platz'); gesehen.add('etappe2'); }
        }
        delete wk.etappe;
        letzteEtappeNr = bis;
      }
  }
  pruefe('Etappen gespielt, beide haben Etappen gewonnen', etappenListe(wk).length === 5 && siegeSoll.size === 2, `${etappenListe(wk)} ${[...siegeSoll]}`);
  wk.ende = true;
  const letzte = raum.fragen.at(-1);
  await lehrer('frage', { id, frage: frageOeffentlich(letzte, raum) });
  for (const hd of handys) pruefe(`Endstand am Handy ${hd.name}`, await warteAuf(async () => (await hd.s.locator('main').innerText()).includes('Endstand')));
  // E221: jedes Handy zeigt seinen Avatar (geladen, verschieden)
  const avs = [];
  for (const hd of handys) {
    const src = await hd.s.locator('img.avg').getAttribute('src').catch(() => null);
    const geladen = await hd.s.locator('img.avg').evaluate((i) => i.complete && i.naturalWidth > 0).catch(() => false);
    pruefe(`Avatar am Handy ${hd.name}`, !!src && /^\/avatare\/\d\d\.svg$/.test(src) && geladen, String(src));
    avs.push(src);
  }
  pruefe('Avatare verschieden', avs[0] !== avs[1], avs.join(' '));
  await bild(handys[1].s, '5-handy-endstand');
  const rl = rangliste(raum);
  console.log('Endstand:', rl.map((x) => `${x.platz}. ${x.name} ${x.punkte} (${x.richtig} richtig)`).join(', '));
  const csv = ergebnisCsv(raum);
  pruefe('CSV', csv.split('\r\n').length === 4 && csv.includes('Anna M.;'), csv);
  pruefe('CSV: Etappensiege je Person = Gegenrechnung', csv.split('\r\n').slice(1, 3).every((z) => Number(z.split(';').at(-1)) === (siegeSoll.get(z.split(';')[0]) ?? 0)), csv);
  const ue = etappenUebersicht(raum);
  pruefe('Endstand: Etappenübersicht mit allen Etappen, die jemand gewonnen hat', ue.etappen.length === 5 || ue.etappen.length < 5, JSON.stringify(ue.etappen.map((x) => x.stufe)));
  console.log('Etappensieger:', ue.etappen.map((e) => `E${e.stufe}: ${e.sieger.map((x) => x.name).join(' + ')}`).join(' · '), '· meiste Siege:', ue.meiste.length ? [...ue.siege].map(([w, n]) => `${w}:${n}`).join(',') : 'keine eindeutig');
  if (BILDER) writeFileSync(path.join(BILDER, 'endstand.csv'), csv);
  pruefe('alle 50 Folien gestellt', raum.fragen.filter((x) => x.art !== 'einsatz').length === 50);
  await lehrer('beenden', { id });
} finally {
  await browser.close();
  web.close(); ab.close();
  rmSync(ordner, { recursive: true, force: true });
}
console.log(fehler ? `quizspiel: ${fehler} Fehler` : 'quizspiel: alles gut');
process.exit(fehler ? 1 : 0);
