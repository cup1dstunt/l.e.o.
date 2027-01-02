// Tafel-Stress für Mitmachen: alle 18 Schnellstart-Formate plus Lückentext, Fragenbox, Galerie, Themen,
// bei 1920×1080, 3840×2160 (100 %) und 2560×1440 CSS bei deviceScaleFactor 1.5 (4K mit 150 % Windows-Skalierung).
// Viele Antworten (32), lange Aufgaben, Umlaute, lange Wörter, 20 Lücken. Prüft Scrollen, Schrift, Tippflächen,
// Seitenblättern bis zur letzten Seite und zurück, abgeschnittene Texte. Test-Build mit __leo; keine Produktänderung.
// Aufruf: LEO_CHROMIUM=... node docs/qa/tafel-080/proben/tafel-voll.mjs [--ausgabe json]
import path from 'node:path';
import { writeFileSync } from 'node:fs';
import {
  browserStarten, kontext, webServer, BILDER, SICHERUNG, ERGEBNISSE, tafelMessen
} from './lib.mjs';

const AUSGABE = process.argv.includes('--ausgabe') ? process.argv[process.argv.indexOf('--ausgabe') + 1] : path.join(ERGEBNISSE, 'tafel-voll.json');
const NUR = process.env.LEO_NUR?.split(',').filter(Boolean);
const GROESSEN = (process.env.LEO_GROESSEN ?? '1920x1080x1,3840x2160x1,2560x1440x1.5').split(',').map((x) => {
  const [b, h, d] = x.split('x').map(Number); return { b, h, d };
});
const PW = 'rundgang-1234';
const FRAGE = 'Welche Folgen hat der Massentourismus für die Menschen vor Ort, und welche Maßnahmen helfen wirklich? Berücksichtigt bitte auch den Donaudampfschifffahrtsgesellschaftskapitän.';
const OPT = [
  'Steigende Mieten und knapper Wohnraum für Einheimische in der Altstadt',
  'Volle Straßen, überfüllte Busse und Lärm bis spät in die Nacht',
  'Müll an Stränden und in den Gassen der historischen Innenstadt',
  'Verdrängung kleiner Läden und Handwerksbetriebe aus dem Zentrum',
  'Saisonale Arbeitsplätze mit geringer Bezahlung und großer Unsicherheit',
  'Verlust von Ruhe und Wohnqualität für Familien mit kleinen Kindern'
];
const LANG = 'Ein langer Satz mit Umlauten (äöüß), Anführungszeichen und dem Wort Donaudampfschifffahrtsgesellschaftskapitän, der zeigt, ob Zeilen sauber umbrechen.';
const NAMEN = Array.from({ length: 32 }, (_, i) => `Kind ${i + 1}`);
const zeit = '2026-12-10T08:00:00.000Z';
const reihe = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const an = (f) => reihe(32, (i) => ({ wer: i + 1, platz: i, wert: f(i), zeit }));

function fixturen() {
  const f = {};
  f.umfrage = { art: 'umfrage', text: FRAGE, optionen: OPT, ende: zeit, aufgeloest: true, antworten: an((i) => i % 6) };
  f.janein = { art: 'janein', text: FRAGE, ende: zeit, antworten: an((i) => i % 3) };
  f.skala = { art: 'skala', text: FRAGE, ende: zeit, antworten: an((i) => i % 5) };
  f.quiz = { art: 'quiz', text: FRAGE, optionen: OPT, richtig: 0, ende: zeit, aufgeloest: true, antworten: an((i) => i % 6) };
  f.schaetzen = { art: 'schaetzen', text: FRAGE, richtig: 86400, ende: zeit, aufgeloest: true, antworten: an((i) => 80000 + i * 700) };
  f.reihenfolge = { art: 'reihenfolge', text: FRAGE, optionen: reihe(8, (i) => `${i + 1}. Schritt mit Umlauten: Prüfen, Abwägen, Entscheiden`), misch: [3, 1, 7, 0, 5, 2, 6, 4], ende: zeit, aufgeloest: true, antworten: an(() => [3, 1, 7, 0, 5, 2, 6, 4]) };
  f.zuordnen = { art: 'zuordnen', text: FRAGE, optionen: OPT.slice(0, 6).map((x) => x.slice(0, 40)), kategorien: ['Wirtschaft', 'Gesellschaft', 'Umwelt'], loesung: [0, 1, 2, 0, 1, 2], misch: [2, 0, 1, 5, 3, 4], ende: zeit, aufgeloest: true, antworten: an((i) => [0, 1, 2, 0, 1, 2]) };
  f.graph = { art: 'graph', text: FRAGE, graph: { typ: 'parabel', ziel: [1, 2, -3] }, ende: zeit, aufgeloest: true, antworten: an((i) => [1, 2, -3 + (i % 3)]) };
  f.zufall = { art: 'zufall', text: FRAGE, zufall: { typ: 'wuerfel', wuerfe: 10 }, ende: zeit, antworten: an((i) => [3 + (i % 3), 4, 5, 5, 4, 3 + (i % 2)]) };
  f.daten = { art: 'daten', text: FRAGE, ende: zeit, antworten: an((i) => 10 + i * 3) };
  f.wortwolke = { art: 'wortwolke', text: FRAGE, ende: zeit, antworten: an((i) => [['Übernutzung', 'Wohnraum', 'Donaudampfschifffahrtsgesellschaft', 'Müll', 'Lärm', 'Mieten', 'Verkehr'][i % 7]]) };
  f.frei = { art: 'frei', text: FRAGE, ende: zeit, antworten: an((i) => `${i + 1}. ${LANG}`) };
  f.fragen = (() => {
    const liste = reihe(30, (i) => `${i + 1}. Frage mit Umlauten und langem Wort Donaudampfschifffahrtsgesellschaft: Wird das Thema in der Klausur ausführlich vorkommen?`);
    return { art: 'fragen', text: FRAGE, liste, ende: zeit, antworten: an((i) => ({ f: liste[i % 30], s: [i % 30, (i + 1) % 30] })) };
  })();
  f.galerie = { art: 'galerie', text: FRAGE, freigegeben: true, ende: zeit, antworten: an((i) => ({ g: `Gruppe ${i + 1}`, t: `${LANG} ${LANG}` })) };
  f.ampel = { art: 'ampel', text: FRAGE, antworten: an((i) => i % 3) };
  f.linie = { art: 'linie', text: FRAGE, antworten: an((i) => (i * 37) % 101) };
  f.feedback = { art: 'feedback', text: FRAGE, optionen: ['Verständlich erklärt und überzeugend gegliedert', 'Frei gesprochen und lebendig vorgetragen', 'Material hilfreich und anschaulich aufbereitet', 'Zeit eingehalten und Publikum einbezogen', 'Beispiele mit Umlauten und langen Wörtern'], antworten: an((i) => ({ k: [i % 4, (i + 1) % 4, 3, 2, (i + 2) % 4] })) };
  f.themen = { art: 'themen', text: FRAGE, optionen: reihe(20, (i) => `Thema ${i + 1}: Folgen des Tourismus in Region ${i + 1} mit Umlauten`), plaetze: 2, antworten: an((i) => i % 20) };
  f.luecken = { art: 'luecken', text: reihe(20, (i) => `Satz ${i + 1} mit Umlauten ___ und einem langen Wort.`).join(' '), luecken: reihe(20, (i) => `Wort${i + 1}`), ende: zeit, aufgeloest: true, antworten: an((i) => reihe(20, (j) => ((i + j) % 3 ? `Wort${j + 1}` : 'falsch'))) };
  return f;
}

let fehlerAnzahl = 0;
const ergebnisse = [];
const browser = await browserStarten();
const web = await webServer({ build: 'build-test' });
const fehler = [];
try {
  for (const { b: B, h: H, d: D } of GROESSEN) {
    const ctx = await kontext(browser, { width: B, height: H }, { deviceScaleFactor: D });
    await ctx.route(/\/(WebUntis|ferien)\/|openholidaysapi/, (r) => r.fulfill({ status: 503, body: '{}' }));
    const p = await ctx.newPage();
    p.setDefaultTimeout(20000);
    p.on('pageerror', (x) => fehler.push(`${B}x${H}@${D}: ${x.message.split('\n')[0]}`));
    await p.goto(web.url + '/');
    await p.getByText('Ich habe eine L.E.O.-Datei').click();
    await p.locator('input[type=file]').setInputFiles(SICHERUNG);
    await p.locator('input[type=password]').first().fill(PW);
    await p.getByRole('button', { name: /Einspielen und starten/ }).click();
    await p.locator('input[type=password]').nth(1).fill(PW);
    await p.getByRole('button', { name: /Einspielen und starten/ }).click();
    await p.getByRole('button', { name: 'Später' }).click({ timeout: 5000 }).catch(() => {});
    const kursId = await p.evaluate(() => { const d = window.__leo.app.d; return (d.kurse.find((k) => k.id === 'f-fos11w') ?? d.kurse[0]).id; });
    await p.goto(`${web.url}/stunde/${kursId}?datum=2026-12-15&beginn=09:45`);
    await p.waitForTimeout(1200);
    const setzen = (f) => p.evaluate(({ f, kursId, NAMEN }) => {
      const d = window.__leo.app.d;
      const k = d.kurse.find((x) => x.id === kursId);
      const key = Object.keys(k.lernstoff).sort().at(-1);
      const jetzt = new Date().toISOString();
      k.lernstoff[key].mitmachen = { id: 'c'.repeat(16), token: 't', code: '123456', basis: location.origin, privat: { kty: 'EC' }, anonym: false, erstellt: jetzt,
        namen: NAMEN.map((n, i) => ({ sid: `s${i}`, name: n })), fragen: [{ start: jetzt, ...f }] };
      window.__leo.speichern();
    }, { f, kursId, NAMEN });
    const fx = fixturen();
    const namen = Object.keys(fx).filter((n) => !NUR || NUR.includes(n));
    await setzen({ ...fx[namen[0]], nr: 1 });
    await p.getByRole('button', { name: /Mitmachen/ }).first().click();
    await p.getByRole('button', { name: 'An die Tafel' }).click();
    await p.locator('.beamer').waitFor();
    for (const [i, name] of namen.entries()) {
      if (i > 0) { await setzen({ ...fx[name], nr: i + 1 }); await p.waitForTimeout(450); }
      const m = await tafelMessen(p);
      const r = { breite: B, hoehe: H, dpr: D, art: name, css: `${m.cssBreite}×${m.cssHoehe}`, tafelSchrift: m.tafelSchrift, messung: m, status: 'bestanden', fehler: [] };
      const pruefe = (text, ja, info = '') => { if (!ja) { r.status = 'Fehler'; r.fehler.push(`${text}${info ? ': ' + info : ''}`); fehlerAnzahl++; } };
      pruefe('nichts zum Scrollen', m.hoeheUeber <= 0 && m.breiteUeber <= 0, `${m.hoeheUeber}/${m.breiteUeber}`);
      pruefe('Schrift mindestens 1/60 der Höhe', m.klein >= H / 60 - 0.2, `${m.klein.toFixed(1)} („${m.kleinText}“)`);
      pruefe('Tippflächen mindestens 56 px (bzw. 5,2 % der Höhe)', m.tipp === null || m.tipp >= Math.min(56, H * 0.052) - 1, String(m.tipp));
      const nav = p.locator('[data-blaettern]');
      if (await nav.count()) {
        const txt = await nav.innerText();
        const n = Number(txt.match(/von (\d+)/)?.[1] ?? 1);
        r.seiten = n;
        const sichtbar = () => p.evaluate(() => [...document.querySelectorAll('.seiten .karten > *, .seiten .fbox > li, .seiten .themen > li')].filter((e) => e.offsetParent).map((e) => e.textContent));
        let gesehen = await sichtbar();
        for (let s = 1; s < n; s++) { await p.keyboard.press('PageDown'); await p.waitForTimeout(120); gesehen = gesehen.concat(await sichtbar()); }
        pruefe('letzte Seite erreichbar', (await nav.innerText()).includes(`Seite ${n} von ${n}`), await nav.innerText());
        const gesamt = await p.locator('.seiten .karten > *, .seiten .fbox > li, .seiten .themen > li').count();
        if (gesamt) pruefe('alle Einträge genau einmal', new Set(gesehen).size === gesehen.length && gesehen.length === gesamt, `${gesehen.length} von ${gesamt}`);
        if (n > 1) {
          await nav.locator('button').first().click();
          await p.waitForTimeout(150);
          pruefe('zurückblättern', (await nav.innerText()).includes(`Seite ${n - 1} von ${n}`), await nav.innerText());
        }
        r.seitenText = (await nav.innerText()).replace(/\s+/g, ' ');
      }
      // abgeschnittene Texte (overflow hidden/clip mit echtem Überlauf)
      r.abgeschnitten = await p.evaluate(() => {
        const b = document.querySelector('.beamer');
        const sicht = (el) => { const q = el.getBoundingClientRect(); return q.width > 0 && q.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
        return [...b.querySelectorAll('*')].filter((el) => {
          if (!sicht(el) || el.children.length) return false;
          const cs = getComputedStyle(el);
          if (!/hidden|clip/.test(cs.overflowX) && cs.textOverflow !== 'ellipsis') return false;
          return el.scrollWidth > el.clientWidth + 1;
        }).slice(0, 5).map((el) => (el.textContent || '').trim().slice(0, 60));
      });
      if (r.abgeschnitten.length) r.status = r.status === 'bestanden' ? 'Hinweis' : r.status;
      if (r.status === 'Fehler') {
        r.bild = path.join(BILDER, `tafel-voll-${B}x${H}-${D}-${name}.png`);
        await p.screenshot({ path: r.bild });
      }
      ergebnisse.push(r);
      console.log(`${r.status === 'Fehler' ? 'FEHL' : r.status === 'Hinweis' ? 'HINW' : 'OK  '} ${B}×${H}@${D} ${name.padEnd(12)} scroll ${m.hoeheUeber}/${m.breiteUeber} Schrift ${m.klein.toFixed(1)} Tipp ${m.tipp} Seiten ${r.seiten ?? '-'}${r.fehler.length ? ' · ' + r.fehler.join('; ') : ''}${r.abgeschnitten.length ? ' · abgeschnitten: ' + r.abgeschnitten.join(' | ') : ''}`);
      writeFileSync(AUSGABE, JSON.stringify({ ergebnisse, seitenfehler: fehler }, null, 2));
    }
    await ctx.close();
  }
} finally { await browser.close(); web.close(); }
if (fehler.length) { console.log('Seitenfehler:', fehler); fehlerAnzahl += fehler.length; }
console.log(fehlerAnzahl ? `tafel-voll: ${fehlerAnzahl} Fehler` : 'tafel-voll: alles gut');
process.exit(fehlerAnzahl ? 1 : 0);
