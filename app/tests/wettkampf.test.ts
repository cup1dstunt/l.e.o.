// Prüft Quiz-Wettkampf und Leserennen (Interaktiv Stufe 2 und 3, E181) ohne Browser: Punkte, Rangliste, Aufsteiger,
// Wortprüfung mit Tippfehlern, Text-Schreibweise, Teams, Stand fürs Handy und die Wege im Abgleich-Dienst
// (Frage mit Startzeit, Leserennen-Text nur einmal) samt Lasttest mit 300 Handys.
// Aufruf: npm test
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { antwortPunkte, rangliste, aufsteiger, irrtum, ergebnisFuerHandy, wettkampfAnteil, wortRichtig, wortNorm, abstand, leseRichtig, leseStand, teamsBilden, fortschrittFuerHandy, leseWertSaeubern, rundeAusText, rundeAlsText, kiVorlage, neueRunde, rundeFehlt, rundeKurz, gelaufenMerken, WK_PUNKTE } from '../src/lib/wettkampf.ts';
import * as LB from '../src/lib/lesebau.ts';
import { frageOeffentlich, wertSaeubern, kurzErgebnis, auswerten } from '../src/lib/mitmachen.ts';
import { neueRundenId, neuerToken, linkHash, schluesselpaar, antwortLesen } from '../src/lib/selbst.ts';
import { rufen } from '../src/lib/abgleich.ts';
import { einrichten, nachweis } from '../src/lib/tresor.ts';
import type { MitFrage, MitRaum, LeseAufgabe } from '../src/lib/typen.ts';
// @ts-ignore – Browser-Modul der Schülerseite
import { verschluesseln } from '../static/e/krypto.js';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}
async function status(f: () => Promise<unknown>): Promise<number> { try { await f(); return 200; } catch (e: any) { return e.status ?? -1; } }

// ---------- Punkte ----------
const t0 = '2026-12-03T08:00:00.000Z';
const nach = (s: number) => new Date(Date.parse(t0) + s * 1000).toISOString();
const q = { art: 'quiz' as const, richtig: 1, sek: 20, sstart: t0, start: t0 };
gleich('richtig ohne Tempo', antwortPunkte(q, { wert: 1, zeit: nach(15) }, false), WK_PUNKTE);
gleich('falsch', antwortPunkte(q, { wert: 0, zeit: nach(1) }, true), 0);
gleich('Tempo sofort', antwortPunkte(q, { wert: 1, zeit: nach(0) }, true), 1000);
gleich('Tempo halbe Zeit nach Schonfrist (11 s von 20)', antwortPunkte(q, { wert: 1, zeit: nach(11) }, true), 750);
gleich('Tempo-Schonfrist 1,5 s = voll', antwortPunkte(q, { wert: 1, zeit: nach(1.5) }, true), 1000);
gleich('Tempo-Schonfrist 2 s = voll', antwortPunkte(q, { wert: 1, zeit: nach(2) }, true), 1000);
gleich('Tempo Ablauf 20 s = 500', antwortPunkte(q, { wert: 1, zeit: nach(20) }, true), 500);
gleich('Tempo Antwort vor Fragebeginn (Uhr) = voll', antwortPunkte(q, { wert: 1, zeit: nach(-1) }, true), 1000);
gleich('Tempo sek 2: keine Schonfrist, Ablauf = 500', antwortPunkte({ ...q, sek: 2 }, { wert: 1, zeit: nach(2) }, true), 500);
gleich('Tempo sek 3: 1 s Rest nach Schonfrist', antwortPunkte({ ...q, sek: 3 }, { wert: 1, zeit: nach(2.5) }, true), 750);
gleich('Tempo sek 0 = ohne Zeit voll', antwortPunkte({ ...q, sek: 0 }, { wert: 1, zeit: nach(40) }, true), 1000);
gleich('Tempo zu spät = 500', antwortPunkte(q, { wert: 1, zeit: nach(40) }, true), 500);
gleich('Tempo ohne Zeitlimit = voll', antwortPunkte({ ...q, sek: undefined }, { wert: 1, zeit: nach(40) }, true), 1000);

// ---------- Rangliste ----------
const raum: MitRaum = {
  id: 'a'.repeat(16), token: 't', code: '123456', basis: '', anonym: false, erstellt: t0,
  namen: [{ sid: 's1', name: 'Anna M.' }, { sid: 's2', name: 'Ben K.' }, { sid: 's3', name: 'Cem O.' }, { sid: 's4', name: 'Dana P.' }],
  fragen: [
    { nr: 1, art: 'umfrage', text: 'Blitz vorher', optionen: ['a', 'b'], start: t0, ende: t0, antworten: [{ wer: 1, platz: 0, wert: 0, zeit: t0 }] },
    { nr: 2, wk: 0, art: 'quiz', text: 'Q1', optionen: ['a', 'b', 'c'], richtig: 0, start: t0, sstart: t0, ende: nach(20), aufgeloest: true, antworten: [
      { wer: 1, platz: 0, wert: 0, zeit: nach(2) }, { wer: 2, platz: 1, wert: 0, zeit: nach(3) }, { wer: 3, platz: 2, wert: 1, zeit: nach(4) }, { wer: 4, platz: 3, wert: 1, zeit: nach(4) }] },
    { nr: 3, wk: 1, art: 'quiz', text: 'Q2', optionen: ['a', 'b'], richtig: 1, start: t0, sstart: t0, ende: nach(20), aufgeloest: true, antworten: [
      { wer: 3, platz: 2, wert: 1, zeit: nach(2) }, { wer: 2, platz: 1, wert: 0, zeit: nach(3) }, { wer: 4, platz: 3, wert: 1, zeit: nach(3) }] }
  ],
  wettkampf: { rundeId: 'r1', art: 'quiz', titel: 'Unit 4', folien: [{ art: 'quiz', text: 'Q1' }, { art: 'quiz', text: 'Q2' }, { art: 'quiz', text: 'Q3' }], pos: 1, ab: 2, sek: 20, tempo: false, knapp: true, top: 5, klasse: '11BS2', datum: '2026-12-03' }
};
const rl = rangliste(raum);
gleich('Rangliste: Gleichstand gleicher Platz, Blitzfrage zählt nicht', rl.map((p) => [p.name, p.punkte, p.platz, p.zuletzt]), [['Anna M.', 1000, 1, -1], ['Ben K.', 1000, 1, 0], ['Cem O.', 1000, 1, 1000], ['Dana P.', 1000, 1, 1000]]);
gleich('Rangliste bis Frage 2', rangliste(raum, 2).map((p) => [p.name, p.platz]), [['Anna M.', 1], ['Ben K.', 1], ['Cem O.', 3], ['Dana P.', 3]]);
gleich('Aufsteiger: Cem von 3 auf 1', [aufsteiger(raum)?.name, aufsteiger(raum)?.um], ['Cem O.', 2]);
gleich('Ergebnis fürs Handy', ergebnisFuerHandy(raum, raum.fragen[2]), [[1, -1, 1000, 1, -1], [2, 0, 1000, 1, 0], [3, 1000, 1000, 1, 100], [4, 1000, 1000, 1, 100]]);
gleich('Anteil richtig', wettkampfAnteil(raum), 4 / 7);
gleich('häufigster Irrtum', irrtum(raum.fragen[1]), { i: 1, text: 'b', zahl: 2 });
const oe = frageOeffentlich(raum.fragen[2], raum) as any;
gleich('öffentlich: Folie 2 von 3, knapp, Ergebnis, keine Lösung', [oe.wk, oe.knapp, oe.erg.length, 'richtig' in oe], [[2, 3], true, 4, false]);
// größerer Aufsteiger: fünf Personen, Dana springt von 4 auf 1
const r2: MitRaum = structuredClone(raum);
r2.namen.push({ sid: 's5', name: 'Eva L.' });
r2.fragen[1].antworten = [{ wer: 1, platz: 0, wert: 0, zeit: nach(1) }, { wer: 2, platz: 1, wert: 0, zeit: nach(1) }, { wer: 5, platz: 4, wert: 0, zeit: nach(1) }, { wer: 4, platz: 3, wert: 2, zeit: nach(1) }];
r2.fragen[2].antworten = [{ wer: 4, platz: 3, wert: 0, zeit: nach(1) }, { wer: 1, platz: 0, wert: 0, zeit: nach(1) }];
r2.wettkampf!.tempo = true;
r2.fragen.push({ nr: 4, wk: 2, art: 'quiz', text: 'Q3', optionen: ['a', 'b'], richtig: 0, start: t0, sstart: t0, ende: nach(20), antworten: [{ wer: 4, platz: 3, wert: 0, zeit: nach(0) }, { wer: 2, platz: 1, wert: 1, zeit: nach(0) }] });
const auf = aufsteiger(r2);
gleich('Aufsteiger Dana', [auf?.name, auf?.um, auf?.platz], ['Dana P.', 3, 1]);

// ---------- Wörter ----------
gleich('Norm', wortNorm('  „Rise!“ '), 'rise');
gleich('Abstand', [abstand('increase', 'incraese'), abstand('rise', 'raise'), abstand('a', 'abcdef', 2)], [2, 1, 3]);
gleich('Wort genau', wortRichtig('Rise', ['rise', 'increase']), true);
gleich('Wort ein Tippfehler ab 4', wortRichtig('rsie', ['rise']), false); // Vertauschung = 2 Schritte bei kurzem Wort
gleich('Wort ein Tippfehler', wortRichtig('rize', ['rise']), true);
gleich('Wort zwei Tippfehler ab 8', wortRichtig('incraese', ['increase']), true);
gleich('kurze Wörter genau', wortRichtig('bat', ['bad']), false);
gleich('falsches Wort', wortRichtig('fall', ['rise']), false);
gleich('leer', wortRichtig('  ', ['rise']), false);
const aufg: LeseAufgabe[] = [
  { art: 'auswahl', text: 'Who?', optionen: ['A', 'B', 'C'], richtig: 2 },
  { art: 'wfn', text: 'The firm is old.', richtig: 2 },
  { art: 'wort', text: 'Word for go up', woerter: ['rise', 'increase'] }
];
gleich('leseRichtig', [leseRichtig(aufg[0], 2), leseRichtig(aufg[0], 1), leseRichtig(aufg[1], 2), leseRichtig(aufg[2], 'Increase'), leseRichtig(aufg[2], null)], [true, false, true, true, null]);

// ---------- Leserennen ----------
const teams = teamsBilden(10, 3, () => 0.42);
gleich('Teams: 4 Teams zu 2–3', [teams.length, Math.max(...teams) + 1, [0, 1, 2, 3].map((t) => teams.filter((x) => x === t).length).sort()], [10, 4, [2, 2, 3, 3]]);
gleich('Teams mit 2 Personen', Math.max(...teamsBilden(5, 1)) + 1, 3);
gleich('Lesewert säubern', leseWertSaeubern(3, { a: [2, null, '  rise  '], v: 4, x: [0, 1] }), { a: [2, null, 'rise'], v: 4, x: [0, 0, 0] });
gleich('Lesewert falsche Länge', leseWertSaeubern(3, { a: [1], v: 1 }), null);
gleich('Lesewert über wertSaeubern', wertSaeubern({ art: 'lesen', aufgaben: aufg }, { a: [9, 1, 'x'], v: 2, x: [1, 2, 3] }), { a: [null, 1, 'x'], v: 2, x: [1, 2, 3] });
const lf: MitFrage = { nr: 1, art: 'lesen', text: 'The Startup', lesetext: 'Once upon a time …', aufgaben: aufg, teams: [0, 1, 0, 1], start: t0, antworten: [
  { wer: 1, platz: 0, wert: { a: [2, 2, 'rise'], v: 3, x: [1, 0, 0] }, zeit: nach(200) },
  { wer: 2, platz: 1, wert: { a: [2, 0, null], v: 2, x: [0, 2, 0] }, zeit: nach(100) },
  { wer: 3, platz: 2, wert: { a: [2, 2, 'raise'], v: 5, x: [0, 0, 1] }, zeit: nach(150) },
  { wer: 4, platz: 3, wert: { a: [null, null, null], v: 0, x: [0, 0, 0] }, zeit: nach(10) }
] };
const ls = leseStand(raum, lf);
gleich('Lesestand Personen', ls.personen.map((p) => [p.name, p.s, p.richtig, p.platz, p.fertig]), [['Cem O.', 'rrr', 3, 1, true], ['Anna M.', 'rrr', 3, 2, true], ['Ben K.', 'rf-', 1, 3, false], ['Dana P.', '---', 0, 4, false]]);
gleich('Lesestand Aufgaben', ls.aufgaben.map((a) => [a.geloest, a.fehl]), [[3, 1], [2, 2], [2, 1]]);
gleich('schwierigste Aufgabe', ls.schwerste, 1);
gleich('Teams', ls.teams.map((t) => [t.name, Math.round(t.anteil * 100), t.fertig]), [['Team 1', 100, 2], ['Team 2', 17, 0]]);
gleich('Fortschritt fürs Handy', fortschrittFuerHandy(raum, lf), [[3, 5, 'rrr', 0, 1], [1, 3, 'rrr', 0, 2], [2, 2, 'rf-', 1, 3], [4, 0, '---', 1, 4]]);
const lo = frageOeffentlich(lf, raum) as any;
gleich('Leserennen öffentlich ohne Lösung', [lo.aufgaben, lo.teamzahl, lo.fort.length, JSON.stringify(lo).includes('increase')], [[{ t: 'Who?', a: 'auswahl', o: ['A', 'B', 'C'] }, { t: 'The firm is old.', a: 'wfn', o: ['wahr', 'falsch', 'nicht im Text'] }, { t: 'Word for go up', a: 'wort' }], 2, 4, false]);
gleich('Kurzergebnis Leserennen', kurzErgebnis(raum, lf), '4 dabei · 2 fertig · 58 % gelöst');
gleich('Auswertung Leserennen', auswerten(raum, lf, false).art, 'lesen');

// ---------- Text-Schreibweise ----------
const qt = `# Unit 4 Trends
? What does "to decline" mean?
+ to go down
- to go up
- to stay the same

? "Soar" means to rise quickly.
= true

1. **? Which word fits: Sales ___ by 5 %.**
- raised
+ rose`;
const qe = rundeAusText(qt, 'quiz');
gleich('Quiz aus Text', [qe.titel, qe.folien, qe.fehler], ['Unit 4 Trends', [
  { art: 'quiz', text: 'What does "to decline" mean?', optionen: ['to go down', 'to go up', 'to stay the same'], richtig: 0 },
  { art: 'quiz', text: '"Soar" means to rise quickly.', optionen: ['wahr', 'falsch'], richtig: 0 },
  { art: 'quiz', text: 'Which word fits: Sales ___ by 5 %.', optionen: ['raised', 'rose'], richtig: 1 }], []]);
gleich('Quiz Fehler', rundeAusText('? A\n+ x\n+ y\n\n? B\n= rise\n\n? C', 'quiz').fehler, [
  'Frage in Zeile 1: genau eine Antwort mit + markieren (jetzt 2).',
  'Frage in Zeile 5: Wortantworten (= Wort) gibt es nur im Leserennen. Im Quiz Antworten mit + und - angeben.',
  'Frage in Zeile 8: keine Antworten. Darunter „+ richtig“ und „- falsch“ schreiben.']);
gleich('Quiz: nicht im Text', rundeAusText('? A\n= not given', 'quiz').fehler, ['Frage in Zeile 1: „nicht im Text“ gibt es nur im Leserennen.']);
const lt = `GreenBox is a small startup from Leeds.

It sells reusable boxes.

? Where is GreenBox from?
+ Leeds
- London
? GreenBox was founded in 2019.
= not given
? Find a word that means "able to be used again".
= reusable | re-usable`;
const le = rundeAusText(lt, 'lesen');
gleich('Leserennen aus Text', [le.lesetext, le.aufgaben.map((a) => [a.art, a.richtig ?? a.woerter]), le.fehler], ['GreenBox is a small startup from Leeds.\n\nIt sells reusable boxes.', [['auswahl', 0], ['wfn', 2], ['wort', ['reusable', 're-usable']]], []]);
gleich('Leserennen ohne Text', rundeAusText('? A\n= x', 'lesen').fehler, ['Lesetext fehlt: Er steht oben, vor der ersten Frage.']);
gleich('Rundweg Quiz', rundeAusText(rundeAlsText({ art: 'quiz', folien: qe.folien }), 'quiz').folien, qe.folien);
gleich('Rundweg Leserennen', rundeAusText(rundeAlsText({ art: 'lesen', folien: [], lesetext: le.lesetext, aufgaben: le.aufgaben }), 'lesen').aufgaben, le.aufgaben);
// ---------- Leserennen-Baukasten (lesebau.ts) ----------
{
  const auf = LB.BEISPIEL_AUFGABEN.map(LB.entwurfAusAufgabe);
  gleich('Baukasten: Beispiel ist gültig', LB.pruefeEntwurf(LB.BEISPIEL_TEXT, auf).textfaehig, true);
  const hin = LB.entwurfAlsText('T', LB.BEISPIEL_TEXT, auf);
  gleich('Baukasten→Text ohne Fehler', hin.fehler, []);
  const rueck = LB.entwurfAusText(hin.text);
  gleich('Text→Baukasten verlustfrei', [rueck.fehler, rueck.lesetext, rueck.aufgaben.map(LB.aufgabeAusEntwurf)], [[], LB.BEISPIEL_TEXT, LB.BEISPIEL_AUFGABEN]);
  gleich('Absätze nach echten Leerzeilen', LB.absaetze('A\nzweite Zeile\n\n \nB\r\n\r\nC\n\n\n\nD').length, 4);
  // Sonderfälle: Zeilenanfänge ? + - =, Überschrift, Umlaute, Wortvarianten
  const heikel: LeseAufgabe[] = [
    { art: 'auswahl', text: '? Was gilt: + oder -?', optionen: ['+ plus', '- minus', '= gleich', '? offen', 'Größe über Äpfel'], richtig: 3 },
    { art: 'wort', text: 'Üben mit Umlauten: größer', woerter: ['größer', 'groesser', 're-usable', 'A = B', 'x'] },
    { art: 'wfn', text: 'Ein "Satz" mit Zitat; fertig.', richtig: 1 },
  ];
  const lt = '# Überschrift\n\nErster Absatz mit Umlauten: Äpfel, Öl.\n- ein Strich\n+ ein Plus\n= ein Gleich\n\n\n## Zweite Überschrift\nLetzter Satz.';
  const h = LB.entwurfAlsText('Mein Titel', lt, heikel.map(LB.entwurfAusAufgabe));
  gleich('Heikle Zeilenanfänge hin', h.fehler, []);
  const hr = LB.entwurfAusText(h.text);
  gleich('Heikle Zeilenanfänge zurück', [hr.fehler, hr.aufgaben.map(LB.aufgabeAusEntwurf), hr.lesetext.replace(/\n{3,}/g, '\n\n')], [[], heikel, lt.replace(/\n{3,}/g, '\n\n')]);
  gleich('Zweiter Weg ist stabil', LB.entwurfAlsText('Mein Titel', hr.lesetext, hr.aufgaben).text, LB.entwurfAlsText('Mein Titel', lt.replace(/\n{3,}/g, '\n\n'), heikel.map(LB.entwurfAusAufgabe)).text);
  // Nicht darstellbar: Wechsel stoppt mit Fehlerstelle, Entwurf bleibt unverändert
  const vorher = JSON.stringify(auf);
  const q = LB.entwurfAlsText('T', 'Zeile\n?Frage im Text\nnoch eine', auf);
  gleich('? am Zeilenanfang stoppt', [q.text, q.fehler.length, q.fehler[0].includes('Zeile 2')], ['', 1, true]);
  gleich('Backticks stoppen', LB.entwurfAlsText('T', 'a\n```\nb', auf).fehler.length, 1);
  const stern = LB.neueAufgabe('wort'); stern.text = 'Find **it**'; stern.woerter = ['it'];
  gleich('** stoppt', LB.entwurfAlsText('T', 'x', [stern]).fehler.length, 1);
  const wfnWort = LB.neueAufgabe('wort'); wfnWort.text = 'Say it'; wfnWort.woerter = ['true'];
  gleich('Einziges Wort „true“ stoppt', LB.entwurfAlsText('T', 'x', [wfnWort]).fehler.length, 1);
  wfnWort.woerter = ['true', 'yes'];
  gleich('„true“ mit zweiter Variante geht', LB.entwurfAlsText('T', 'x', [wfnWort]).fehler, []);
  const strich = LB.neueAufgabe('wort'); strich.text = 'Pipe'; strich.woerter = ['a|b'];
  gleich('| in Variante stoppt', LB.entwurfAlsText('T', 'x', [strich]).fehler.length, 1);
  const unfertig = LB.neueAufgabe('auswahl');
  gleich('Offener Entwurf bleibt erhalten, kein Wechsel', [LB.entwurfAlsText('T', 'x', [unfertig]).fehler.length > 0, JSON.stringify(auf) === vorher], [true, true]);
  // Grenzen: keine stillen Kürzungen
  const lang = LB.neueAufgabe('auswahl'); lang.text = 'x'.repeat(301); lang.optionen = ['a', 'a', 'b'.repeat(121)]; lang.richtig = 9;
  gleich('Grenzen Auswahl', LB.pruefeAufgabe(lang).fehler, [
    'Aufgabentext ist 301 Zeichen lang, höchstens 300.', 'Antwort B ist gleich wie Antwort A.', 'Antwort C ist 121 Zeichen lang, höchstens 120.', 'Eine richtige Antwort markieren.']);
  const sieben = LB.neueAufgabe('auswahl'); sieben.text = 'Q'; sieben.optionen = ['1', '2', '3', '4', '5', '6', '7']; sieben.richtig = 0;
  gleich('Mehr als 6 Antworten', LB.pruefeAufgabe(sieben).fehler, ['Höchstens 6 Antworten (jetzt 7).']);
  const sechs = LB.neueAufgabe('wort'); sechs.text = 'Q'; sechs.woerter = ['a', 'b', 'c', 'd', 'e', 'f'];
  gleich('Mehr als 5 Varianten', LB.pruefeAufgabe(sechs).fehler, ['Höchstens 5 Lösungsvarianten (jetzt 6).']);
  const gleichW = LB.neueAufgabe('wort'); gleichW.text = 'Q'; gleichW.woerter = ['a', 'b', 'a'];
  gleich('Doppelte Variante', LB.pruefeAufgabe(gleichW).fehler, ['Lösungsvariante 3 ist gleich wie Variante 1.']);
  const viele = Array.from({ length: 31 }, () => { const x = LB.neueAufgabe('wfn'); x.text = 'S'; x.richtig = 0; return x; });
  gleich('31 Aufgaben', LB.pruefeEntwurf('Text', viele).gesamt, ['Höchstens 30 Aufgaben (jetzt 31).']);
  gleich('Lesetext zu lang', LB.pruefeEntwurf('x'.repeat(12001), auf).lesetext.length, 1);
  gleich('Text-Grenzen', LB.textGrenzen(`Text\n\n? ${'x'.repeat(301)}\n+ a\n- b\n\n? Wort\n= a | b | c | d | e | f`).map((x) => x.slice(0, 8)), ['Zeile 3:', 'Zeile 7:']);
  // Duplizieren und Verschieben: Arrays unabhängig, Reihenfolge stimmt
  const dop = LB.doppeln(auf, 0);
  dop[1].optionen[0] = 'geändert'; dop[1].extra = undefined;
  gleich('Duplikat unabhängig', [auf[0].optionen[0], dop.length, dop[1].id !== dop[0].id, dop[1].optionen[0]], ['at a bike shop in Leeds', 4, true, 'geändert']);
  gleich('Verschieben', LB.verschieben([1, 2, 3], 0, 2), [2, 3, 1]);
  // Unberührte Werte einer alten Aufgabe (inklusive unbekannter Felder) bleiben beim Rückweg gleich
  const alt: LeseAufgabe[] = [...LB.BEISPIEL_AUFGABEN, { ...({ zusatz: { n: 1 } } as object), art: 'auswahl', text: 'Alt?', optionen: ['x', 'y'], richtig: 1 }];
  const ent = alt.map(LB.entwurfAusAufgabe);
  ent[0].text = 'Where did Mia work?';
  gleich('Eine Aufgabe ändern, Rest gleich', ent.map(LB.aufgabeAusEntwurf), [{ ...alt[0], text: 'Where did Mia work?' }, alt[1], alt[2], alt[3]]);
  gleich('Altes Leserennen Baukasten-tauglich', [LB.baukastenGeeignet(LB.BEISPIEL_TEXT, alt), LB.baukastenGeeignet('', alt), LB.baukastenGeeignet('x', [{ art: 'auswahl', text: 'q', optionen: ['a'], richtig: 0 }])], [true, false, false]);
}
gleich('KI-Vorlage nennt Schreibweise', [kiVorlage('quiz', 'Trends beschreiben').includes('Risiko-Frage: ?! statt ?') && kiVorlage('quiz', '').includes('## Level 1'), kiVorlage('lesen', '').includes('= not given')], [true, true]);
const nr = neueRunde('quiz', 'x', t0);
gleich('neue Runde', [nr.sek, nr.tempo, nr.knapp, rundeFehlt(nr)], [20, false, true, 'Das Quiz hat noch keine Fragen.']);
nr.folien = qe.folien;
gleich('Kurz', rundeKurz(nr), 'Quiz · 3 Fragen · 20 s');
gelaufenMerken(nr, '2026-12-03', '11BS2', 0.714);
gelaufenMerken(nr, '2026-12-03', '11BS2', 0.8);
gleich('gelaufen ersetzt gleichen Tag', nr.gelaufen, [{ datum: '2026-12-03', klasse: '11BS2', anteil: 0.8 }]);

// ---------- Server: Frage mit Startzeit, Leserennen, 300 Handys ----------
const ordner = mkdtempSync(path.join(tmpdir(), 'leo-wk-'));
process.env.ABGLEICH_DATEN = ordner;
process.env.LEO_EINLADUNG = 'einladung-test';
const { dienst } = await import('../abgleich/server.mjs');
const srv = dienst();
await new Promise<void>((r) => srv.listen(0, '127.0.0.1', () => r()));
const b = `http://127.0.0.1:${(srv.address() as any).port}`;
let kontoNr = 0;
const kontoMitRaeumen = async () => {
  const benutzer = `lehrer${++kontoNr}`;
  const t = await einrichten('pw-' + benutzer, 1000);
  return (await rufen<any>('konto', { basis: b, body: { benutzer, nachweis: await nachweis('pw-' + benutzer, benutzer, 1000), tresor: t.tresor, einladung: 'einladung-test', geraet: 'Test' } })).token as string;
};
const handy = (pfad: string, body: unknown) => rufen<any>(`mit/${pfad}`, { basis: b, body });
try {
  const token = await kontoMitRaeumen();
  const lehrer = (pfad: string, body: unknown) => rufen<any>(`mit/${pfad}`, { basis: b, token, body });
  const id = neueRundenId();
  const tk = neuerToken(id);
  const paar = await schluesselpaar();
  const p = paar.oeffentlich;
  await lehrer('start', { id, link: await linkHash(tk), titel: 'Englisch · 11BS2', schluessel: { kty: p.kty, crv: p.crv, x: p.x, y: p.y }, namen: ['Anna M.', 'Ben K.'] });
  const f1 = { nr: 1, art: 'quiz', text: 'Q1', optionen: ['a', 'b'], offen: true, wk: [1, 3], sek: 20, knapp: true };
  const s1 = await lehrer('frage', { id, frage: f1 });
  gleich('Startzeit vom Server', typeof s1.start === 'string' && Math.abs(Date.parse(s1.start) - Date.now()) < 5000, true);
  const s1b = await lehrer('frage', { id, frage: { ...f1, offen: false, erg: [[1, 1000, 1000, 1, 100]] } });
  gleich('gleiche Frage behält Startzeit', s1b.start, s1.start);
  gleich('Ergebnis mit falscher Form abgelehnt', await status(() => lehrer('frage', { id, frage: { ...f1, erg: [[1, 2]] } })), 400);
  gleich('Lösung im Leserennen abgelehnt', await status(() => lehrer('frage', { id, frage: { nr: 2, art: 'lesen', text: 'L', offen: true, lesetext: 'x', aufgaben: [{ t: 'Q', a: 'wort', w: ['rise'] }], fort: [], loesung: 1 } })), 200); // unbekannte Felder fallen weg
  const lf2 = { nr: 3, art: 'lesen', text: 'The Startup', offen: true, lesetext: 'Text '.repeat(500), aufgaben: [{ t: 'Q', a: 'auswahl', o: ['A', 'B'] }, { t: 'W', a: 'wort' }], fort: [], lesezeit: 2 };
  await lehrer('frage', { id, frage: lf2 });
  const o = await handy('oeffnen', { t: tk });
  const pl = await handy('platz', { r: o.r, platz: 0 });
  const l1 = await handy('lage', { r: o.r, sitz: pl.sitz });
  gleich('Handy bekommt Text und Aufgaben, aber keine Lösung', [l1.frage.lesetext.length, l1.frage.aufgaben.length, 'loesung' in l1.frage, l1.frage.lesezeit], [2500, 2, false, 2]);
  const l2 = await handy('lage', { r: o.r, sitz: pl.sitz, hat: 3 });
  gleich('zweites Mal ohne Text', ['lesetext' in l2.frage, 'aufgaben' in l2.frage, Array.isArray(l2.frage.fort)], [false, false, true]);
  const h = await linkHash(o.r);
  const antwort = await verschluesseln(o.schluessel, h, { nr: 3, wert: { a: [1, 'rise'], v: 1, x: [0, 0] } });
  await handy('antwort', { r: o.r, sitz: pl.sitz, nr: 3, antwort });
  const st = await lehrer('stand', { id, ab: 0 });
  const roh = await antwortLesen(paar.privat, st.antworten[0].antwort, h) as any;
  gleich('Lehrkraft liest Leserennen-Antwort', wertSaeubern({ art: 'lesen', aufgaben: [aufg[0], aufg[2]] }, roh.wert), { a: [1, 'rise'], v: 1, x: [0, 0] });
  gleich('Stand mit falscher Form abgelehnt', await status(() => lehrer('frage', { id, frage: { ...lf2, fort: [[1, 1, 'rx', 0, 1]] } })), 400);
  await lehrer('beenden', { id });

  // Lasttest: 10 Klassen gleichzeitig mit je 30 Handys, jede Person antwortet auf eine Quizfrage und fragt 3-mal nach
  const t = Date.now();
  const raeume = await Promise.all(Array.from({ length: 10 }, async (_, k) => {
    const tok = k < 5 ? token : await kontoMitRaeumen(); // höchstens 5 Räume je Konto
    const rid = neueRundenId();
    const rt = neuerToken(rid);
    const pp = (await schluesselpaar()).oeffentlich;
    await rufen('mit/start', { basis: b, token: tok, body: { id: rid, link: await linkHash(rt), titel: `Klasse ${k}`, schluessel: { kty: pp.kty, crv: pp.crv, x: pp.x, y: pp.y }, namen: null } });
    await rufen('mit/frage', { basis: b, token: tok, body: { id: rid, frage: { nr: 1, art: 'quiz', text: 'Q', optionen: ['a', 'b', 'c', 'd'], offen: true, wk: [1, 10], sek: 20 } } });
    return { rid, rt, tok };
  }));
  let antworten = 0;
  await Promise.all(raeume.flatMap(({ rt }) => Array.from({ length: 30 }, async (_, i) => {
    const oo = await handy('oeffnen', { t: rt });
    const pp = await handy('platz', { r: oo.r, platz: null });
    const hh = await linkHash(oo.r);
    for (let n = 0; n < 3; n++) await handy('lage', { r: oo.r, sitz: pp.sitz });
    await handy('antwort', { r: oo.r, sitz: pp.sitz, nr: 1, antwort: await verschluesseln(oo.schluessel, hh, { nr: 1, wert: i % 4 }) });
    antworten++;
  })));
  const ms = Date.now() - t;
  const st2 = await Promise.all(raeume.map(({ rid, tok }) => rufen<any>('mit/stand', { basis: b, token: tok, body: { id: rid, ab: 0 } })));
  gleich('Lasttest: 300 Antworten angekommen', [antworten, st2.reduce((s, x) => s + x.gesamt, 0)], [300, 300]);
  console.log(`Lasttest: 300 Handys, 1500 Anfragen in ${ms} ms`);
  gleich('Lasttest unter 20 Sekunden', ms < 20000, true);
} finally {
  srv.close();
  rmSync(ordner, { recursive: true, force: true });
}

console.log(`wettkampf: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
