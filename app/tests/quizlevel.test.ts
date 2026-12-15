// Prüft den ausgebauten Quiz-Wettkampf (E219) ohne Browser: Punkte für Reihenfolge, Zuordnen, Schätzen und Freitext,
// Level-Faktoren, Risiko-Frage (Einsatz, nie unter 0), Text-Schreibweise hin und zurück (auch Konstantins Runde
// tests/LEO_Quiz_Overtourism_voll.txt), CSV-Endstand und ein ganzes Spiel dieser Runde mit zwei Handys über den
// Abgleich-Dienst (verschlüsselt, Lösung nie auf dem Handy, Ergebnis je Handy).
// Aufruf: npm test
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  anteilRichtig, antwortPunkte, risikoGewinn, risikoRegel, rangliste, ergebnisFuerHandy, ergebnisCsv, schaetzAnteil, textRichtig, rundeAusText, rundeAlsText,
  stufenAus, zahlLesen, zahlSchreiben, naechsterSchritt, folieFuerSpiel, einsatzFrage, hatLevel, stufeVon, faktorVon, freiListe,
  wettkampfAnteil, rundeKurz, neueRunde, STUFEN_FAKTOR, MAX_FOLIEN, WK_PUNKTE, kiVorlage, KI_BEISPIEL
} from '../src/lib/wettkampf.ts';
import { frageOeffentlich, wertSaeubern, antwortEinsortieren, mischen } from '../src/lib/mitmachen.ts';
import { avatarNr, avatarUrl, avatarSaat, AVATAR_ZAHL } from '../src/lib/avatare.ts';
import { existsSync } from 'node:fs';
import { neueRundenId, neuerToken, linkHash, schluesselpaar, antwortLesen } from '../src/lib/selbst.ts';
import { rufen } from '../src/lib/abgleich.ts';
import { einrichten, nachweis } from '../src/lib/tresor.ts';
import type { MitFrage, MitRaum, MitVorlage, MitWettkampf } from '../src/lib/typen.ts';
// @ts-ignore – Browser-Modul der Schülerseite
import { verschluesseln } from '../static/e/krypto.js';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}
const rund = (x: number) => Math.round(x * 1000) / 1000;
const t0 = '2026-12-10T08:00:00.000Z';

// ---------- Punkte je Art ----------
const folge = { art: 'reihenfolge' as const, optionen: ['a', 'b', 'c', 'd'], misch: [2, 0, 3, 1] }; // Handy zeigt c, a, d, b
gleich('Reihenfolge ganz richtig', anteilRichtig(folge, { wert: [1, 3, 0, 2] }), 1);
gleich('Reihenfolge halb', anteilRichtig(folge, { wert: [1, 3, 2, 0] }), 0.5);
gleich('Reihenfolge falsch', anteilRichtig(folge, { wert: [0, 1, 2, 3] }), 0);
const zu = { art: 'zuordnen' as const, optionen: ['x', 'y', 'z'], kategorien: ['K1', 'K2'], loesung: [0, 1, 1], misch: [2, 0, 1] };
gleich('Zuordnen 2 von 3', rund(anteilRichtig(zu, { wert: [1, 0, 0] })), 0.667);
gleich('Zuordnen ganz', anteilRichtig(zu, { wert: [1, 0, 1] }), 1);
gleich('Schätzen innerhalb 5 %', [schaetzAnteil(200000, 205000), schaetzAnteil(200000, 210000), schaetzAnteil(200000, 190000)], [1, 1, 1]);
gleich('Schätzen linear bis Toleranz (Standard 50 %)', [rund(schaetzAnteil(200000, 155000)), schaetzAnteil(200000, 300000), schaetzAnteil(200000, 400000)], [0.611, 0, 0]);
gleich('Schätzen eigene Toleranz', [schaetzAnteil(200000, 230000, 50000), schaetzAnteil(200000, 250000, 50000)], [0.5, 0]);
gleich('Schätzen Zielwert 0', [schaetzAnteil(0, 0), schaetzAnteil(0, 1)], [1, 0]);
gleich('Schätzen über anteilRichtig', rund(anteilRichtig({ art: 'schaetzen', richtig: 28, toleranz: 10 }, { wert: 33 })), rund((10 - 5) / (10 - 1.4)));
gleich('Freitext Wort', [textRichtig('Highest', ['highest']), textRichtig('the highest', ['highest']), textRichtig('higest', ['highest']), textRichtig('lowest', ['highest'])], [true, true, true, false]);
const mu = ['This shows that too many tourists are in the same place at the same time.', 'This shows that Venice suffers from overtourism.'];
gleich('Freitext Satz mit Tippfehler', textRichtig('this shows that venice suffers from overturism', mu), true);
gleich('Freitext Satz falsch', textRichtig('This shows that the bridge is old.', mu), false);
gleich('Freitext: kurzes Wort muss stimmen', [textRichtig('This is a good example for overtourism.', ['This is a good example of overtourism.']), textRichtig('this is a good example of overtourism', ['This is a good example of overtourism.'])], [false, true]);
gleich('Freitext Urteil schlägt Vorschlag', [anteilRichtig({ art: 'frei', muster: ['highest'] }, { wert: 'highest', bewertet: 0 }), anteilRichtig({ art: 'frei', muster: ['highest'] }, { wert: 'peak', bewertet: 0.5 })], [0, 0.5]);
gleich('Tempo-Bonus gilt für alle Arten', antwortPunkte({ ...folge, richtig: undefined, sek: 20, start: t0, sstart: t0 }, { wert: [1, 3, 0, 2], zeit: new Date(Date.parse(t0) + 11000).toISOString() }, true), 750);

// ---------- Risiko-Regel (E233): Einsatz 50 % von 400 = 200 ----------
gleich('Risiko ganz richtig', risikoGewinn(200, 1), 200);
gleich('Risiko halb richtig = ±0', risikoGewinn(200, 0.5), 0);
gleich('Risiko falsch', risikoGewinn(200, 0), -200);
gleich('Risiko-Regel mit Teilpunkten', risikoRegel(true).includes('halb richtig: ±0'), true);
gleich('Risiko-Regel ohne Teilpunkte', risikoRegel(false).includes('halb'), false);

// ---------- Rangliste mit Faktoren und Risiko ----------
const nach = (s: number) => new Date(Date.parse(t0) + s * 1000).toISOString();
const wk: MitWettkampf = { rundeId: 'r', art: 'quiz', titel: 'Liga', folien: [{ art: 'quiz', text: 'Q0', stufe: 1 }, { art: 'quiz', text: 'Q1', stufe: 3 }, { art: 'quiz', text: 'Q2', stufe: 4, risiko: true }, { art: 'frei', text: 'Q3', stufe: 4, risiko: true }],
  pos: 3, ab: 1, sek: 0, tempo: false, knapp: true, top: 5, klasse: '11BS2', datum: '2026-12-10', stufen: stufenAus(['Warm-up', '', 'Describe; or "interpret"?', ''], undefined) };
const a = (wer: number, wert: any, extra = {}) => ({ wer, platz: wer - 1, wert, zeit: nach(wer), ...extra });
const q = (nr: number, pos: number, extra: Partial<MitFrage>, antworten: any[]): MitFrage => ({ nr, wk: pos, art: 'quiz', text: `Q${pos}`, optionen: ['a', 'b'], richtig: 0, start: t0, ende: nach(30), aufgeloest: true, antworten, ...extra });
const raum: MitRaum = {
  id: 'b'.repeat(16), token: 't', code: '123456', basis: '', anonym: false, erstellt: t0,
  namen: [{ sid: 's1', name: 'Anna M.' }, { sid: 's2', name: 'Ben K.' }, { sid: 's3', name: 'Cem O.' }, { sid: 's4', name: 'Dana P.' }],
  fragen: [
    q(1, 0, { stufe: 1 }, [a(1, 0), a(2, 0), a(3, 1)]),
    q(2, 1, { stufe: 3 }, [a(1, 0), a(2, 1), a(3, 0), a(4, 1)]),
    { nr: 3, wk: 2, art: 'einsatz', text: 'Risiko', start: t0, ende: nach(15), antworten: [a(1, 2), a(2, 1), a(3, 2), a(4, 2)] },
    q(4, 2, { stufe: 4, risiko: true }, [a(1, 0), a(2, 1), a(4, 1)]),
    { nr: 5, wk: 3, art: 'einsatz', text: 'Risiko', start: t0, ende: nach(15), antworten: [a(1, 1), a(2, 9)] },
    { nr: 6, wk: 3, art: 'frei', text: 'Q3', stufe: 4, risiko: true, muster: ['highest'], start: t0, ende: nach(30), aufgeloest: true, antworten: [a(1, 'highest', { bewertet: 0.5 }), a(2, 'highest')] }
  ],
  wettkampf: wk
};
// Anna: 1000; ×1,5 → 2500; Einsatz 50 % = 1250, richtig ×2: +2000 +1250 = 5750; Einsatz 25 % = 1438, halb richtig: +1000 ±0 = 6750
// Ben: 1000; falsch 1000; Einsatz 25 % = 250, falsch: 750; ungültiger Einsatz = 0, Freitext richtig ×2: +2000 = 2750
// Cem: 0; 1500; Einsatz 50 % = 750, keine Antwort: 750. Dana: 0; 0; Einsatz 50 % von 0: bleibt 0 (nie unter 0)
const rl = rangliste(raum);
gleich('Rangliste mit Faktoren und Risiko', rl.map((p) => [p.name, p.punkte, p.platz, p.richtig]), [['Anna M.', 6750, 1, 3], ['Ben K.', 2750, 2, 2], ['Cem O.', 750, 3, 1], ['Dana P.', 0, 4, 0]]);
gleich('Punkte je Level', rl.map((p) => p.stufen), [[1000, 0, 1500, 4250, 0], [1000, 0, 0, 1750, 0], [0, 0, 1500, -750, 0], [0, 0, 0, 0, 0]]);
gleich('Rangliste bis zur Risiko-Frage', rangliste(raum, 4).map((p) => [p.name, p.punkte, p.zuletzt, p.anteil]), [['Anna M.', 5750, 3250, 1], ['Ben K.', 750, -250, 0], ['Cem O.', 750, -750, -1], ['Dana P.', 0, 0, 0]]);
gleich('Handy: Minus bei Risiko ohne Antwort', ergebnisFuerHandy(raum, raum.fragen[3]).find((x) => x[0] === 3), [3, -750, 750, 2, -1]);
gleich('Einsatz-Phasen zählen nicht als Antwort', rund(wettkampfAnteil(raum)!), rund(6.5 / 12));
gleich('Faktoren', [faktorVon(wk.stufen, 3), faktorVon(undefined, 5), faktorVon([{ name: '', faktor: 3 }], 1), STUFEN_FAKTOR], [1.5, 2.5, 3, [1, 1, 1.5, 2, 2.5]]);
const csv = ergebnisCsv(raum);
gleich('CSV', csv.split('\r\n'), ['\ufeffName;Level 1 (Warm-up);"Level 3 (Describe; or ""interpret""?)";Level 4;Gesamt;Anzahl richtig;Platz;Etappensiege', 'Anna M.;1000;1500;4250;6750;3;1;3', 'Ben K.;1000;0;1750;2750;2;2;1', 'Cem O.;0;1500;-750;750;1;3;1', 'Dana P.;0;0;0;0;0;4;0', '']);
const r2 = structuredClone(raum);
r2.wettkampf!.stufen = stufenAus(['Describe; or "interpret"?'], undefined);
r2.namen[0].name = '=Formel';
gleich('CSV maskiert Semikolon, Anführungszeichen und Formeln', ergebnisCsv(r2).split('\r\n').slice(0, 2), ['\ufeffName;"Level 1 (Describe; or ""interpret""?)";Level 3;Level 4;Gesamt;Anzahl richtig;Platz;Etappensiege', '"=Formel";1000;1500;4250;6750;3;1;3']);
gleich('Freitext-Liste für die Lehrkraft', freiListe(raum, raum.fragen[5]).map((x) => [x.name, x.vorschlag, x.wert]), [['Anna M.', 1, 0.5], ['Ben K.', 1, 1]]);

// ---------- Öffentlich: keine Lösung, Ergebnis erst nach der Auflösung ----------
const of = frageOeffentlich({ ...raum.fragen[5], aufgeloest: false }, raum) as any;
gleich('Freitext öffentlich ohne Musterlösung, ohne Ergebnis vor der Prüfung', ['muster' in of, 'erg' in of, of.stufe, of.risiko, of.wk], [false, false, 4, true, [4, 4]]);
gleich('Freitext nach der Prüfung mit Ergebnis für alle', (frageOeffentlich(raum.fragen[5], raum) as any).erg.length, 4);
const oe = frageOeffentlich({ ...raum.fragen[4], ende: undefined }, raum) as any;
gleich('Einsatz-Phase: eigene Punkte, kein Ergebnis', [oe.art, oe.stand, 'erg' in oe, oe.risiko], ['einsatz', [[1, 5750], [2, 750], [3, 750], [4, 0]], false, true]);
const os = frageOeffentlich({ nr: 9, wk: 1, art: 'schaetzen', text: 'S', richtig: 200000, toleranz: 1000, start: t0, antworten: [] }, raum) as any;
gleich('Schätzen öffentlich ohne Ziel und Toleranz', ['richtig' in os, 'toleranz' in os, JSON.stringify(os).includes('200000')], [false, false, false]);
gleich('Einsatz säubern', [wertSaeubern({ art: 'einsatz' }, 2), wertSaeubern({ art: 'einsatz' }, 3), wertSaeubern({ art: 'einsatz' }, '1')], [2, null, null]);
gleich('Freitext im Wettkampf höchstens 120 Zeichen', [(wertSaeubern({ art: 'frei', wk: 1 }, 'x'.repeat(300)) as string).length, (wertSaeubern({ art: 'frei' }, 'x'.repeat(300)) as string).length], [120, 280]);

// ---------- Ablauf: Level-Bildschirm, Einsatz, Folie ----------
const ab = { folien: wk.folien, pos: -1, stufen: wk.stufen } as Pick<MitWettkampf, 'folien' | 'pos' | 'stufen' | 'level' | 'gezeigt'>;
gleich('erst Level 1', naechsterSchritt(ab), { art: 'level', stufe: 1 });
gleich('dann Folie 1', naechsterSchritt({ ...ab, gezeigt: 1, level: { stufe: 1, seit: t0 } }), { art: 'folie', pos: 0 });
gleich('neues Level 3', naechsterSchritt({ ...ab, pos: 0, gezeigt: 1 }), { art: 'level', stufe: 3 });
gleich('Risiko: erst Einsatz', naechsterSchritt({ ...ab, pos: 1, gezeigt: 4 }), { art: 'einsatz', pos: 2 });
gleich('nach dem Einsatz die Frage', naechsterSchritt({ ...ab, pos: 2, gezeigt: 4 }, { art: 'einsatz', wk: 2 }), { art: 'folie', pos: 2 });
gleich('Ende', naechsterSchritt({ ...ab, pos: 3, gezeigt: 4 }, { art: 'frei', wk: 3 }), { art: 'ende' });
gleich('ohne Level kein Level-Bildschirm', naechsterSchritt({ folien: [{ art: 'quiz', text: 'a' }], pos: -1 }), { art: 'folie', pos: 0 });
gleich('Zeit je Folie, sonst Runde, 0 = ohne', [folieFuerSpiel({ folien: [{ art: 'quiz', text: 'a', sek: 45 }], sek: 20 }, 0, mischen).sek, folieFuerSpiel({ folien: [{ art: 'quiz', text: 'a' }], sek: 20 }, 0, mischen).sek, 'sek' in folieFuerSpiel({ folien: [{ art: 'quiz', text: 'a', sek: 0 }], sek: 20 }, 0, mischen)], [45, 20, false]);
{ // E220: Quiz-Antworten bei jedem Start gemischt, Lösung wandert mit
  const wkq = { folien: [{ art: 'quiz' as const, text: 'q', optionen: ['A', 'B', 'C', 'D'], richtig: 0 }], sek: 20 };
  const stellen = new Set<number>(); let treu = true;
  for (let i = 0; i < 200; i++) { const f = folieFuerSpiel(wkq, 0, mischen); stellen.add(f.richtig!); if (f.optionen![f.richtig!] !== 'A' || [...f.optionen!].sort().join() !== 'A,B,C,D') treu = false; }
  gleich('Quiz gemischt: Lösung zeigt immer auf die richtige Antwort', treu, true);
  gleich('Quiz gemischt: Lösung landet auf allen vier Plätzen', stellen.size, 4);
  gleich('Gespeicherte Runde bleibt unverändert', [wkq.folien[0].optionen.join(), wkq.folien[0].richtig], ['A,B,C,D', 0]);
  const wf = folieFuerSpiel({ folien: [{ art: 'quiz', text: 'q', optionen: ['Wahr', 'Falsch'], richtig: 1 }], sek: 0 }, 0, mischen, () => 0);
  gleich('Wahr/Falsch bleibt stehen', [wf.optionen, wf.richtig], [['Wahr', 'Falsch'], 1]);
  const zwei = folieFuerSpiel({ folien: [{ art: 'quiz', text: 'q', optionen: ['Rom', 'Paris'], richtig: 0 }], sek: 0 }, 0, mischen, () => 0);
  gleich('Zwei andere Optionen werden gemischt', [zwei.optionen, zwei.richtig], [['Paris', 'Rom'], 1]);
}
{ // E221: Avatare
  const saat = avatarSaat(() => 0.123);
  const nrn = Array.from({ length: 50 }, (_, i) => avatarNr(saat, i + 1));
  gleich('Avatare: die ersten 50 Teilnehmer bekommen 50 verschiedene', new Set(nrn).size, 50);
  gleich('Avatare: Nummern 1 bis 50', nrn.every((n) => n >= 1 && n <= AVATAR_ZAHL), true);
  gleich('Avatare: gleiche Saat, gleiches Bild; ab 51 geht es von vorn los', [avatarNr(saat, 7) === nrn[6], avatarNr(saat, 51) === nrn[0]], [true, true]);
  gleich('Avatare: andere Saat, andere Verteilung', avatarNr(saat, 1) !== avatarNr(saat + 1, 1) || avatarNr(saat, 2) !== avatarNr(saat + 1, 2), true);
  gleich('Avatare: alle 50 Bilder liegen bei', Array.from({ length: 50 }, (_, i) => existsSync(new URL(`../static/avatare/${String(i + 1).padStart(2, '0')}.svg`, import.meta.url))).every(Boolean), true);
  gleich('Avatare: Adresse', /^\/avatare\/\d\d\.svg$/.test(avatarUrl(saat, 3)), true);
  // Das Handy rechnet mit derselben Formel (static/m/index.html)
  const html = readFileSync(new URL('../static/m/index.html', import.meta.url), 'utf8');
  const quelle = html.match(/function avatarNr\(saat, wer\) \{[\s\S]*?\n  \}/)![0];
  const handyNr = new Function(`${quelle}; return avatarNr;`)() as (s: number, w: number) => number;
  gleich('Avatare: Handy und Lehrkraft rechnen gleich', [1, 2, 17, 50, 51, 99].every((w) => [saat, 1, 2147483647].every((sa) => handyNr(sa, w) === avatarNr(sa, w))), true);
}
{ // E222: KI-Bitte
  const b = rundeAusText(KI_BEISPIEL, 'quiz');
  gleich('KI-Beispiel wird fehlerfrei eingelesen', b.fehler, []);
  gleich('KI-Beispiel zeigt alle Fragearten, Level, Risiko und Sekunden', [new Set(b.folien.map((f) => f.art)).size, b.stufen?.length, b.folien.some((f) => f.risiko), b.folien.some((f) => f.sek === 40), b.folien.some((f) => f.art === 'quiz' && f.optionen?.length === 2)], [5, 2, true, true, true]);
  const k = kiVorlage('quiz', 'Trends', { level: 3, jeLevel: 30, sprache: 'Englisch' });
  gleich('KI-Bitte enthält Thema, Sprache, Beispiel und begrenzt auf 60 Fragen', [k.includes('THEMA: Trends'), k.includes('Englisch'), k.includes(KI_BEISPIEL), k.includes('je 20 Fragen (zusammen 60)')], [true, true, true, true]);
  gleich('KI-Bitte ohne Hinweise in Klammern im Format', /^\(/m.test(k), false);
  const zaun = rundeAusText('```text\n# T\n\n## Level 1: A\n\n1. ? Frage **fett**\n+ ja\n- nein\n```', 'quiz');
  gleich('Antwort einer KI im Codeblock mit Nummern und Fettdruck', [zaun.fehler, zaun.folien[0].text], [[], 'Frage fett']);
  const l = kiVorlage('lesen', 'x');
  const le = rundeAusText(l.slice(l.indexOf('Tom runs'), l.indexOf('OUTPUT')), 'lesen');
  gleich('Leserennen-Beispiel der KI-Bitte wird fehlerfrei eingelesen', [le.fehler, le.aufgaben.map((a) => a.art)], [[], ['auswahl', 'wfn', 'wort']]);
  const doku = readFileSync(new URL('../../docs/QUIZ_MIT_KI.md', import.meta.url), 'utf8');
  gleich('Anleitung QUIZ_MIT_KI.md enthält genau die Bitte aus der App', doku.includes(kiVorlage('quiz', '')), true);
}
gleich('Reihenfolge wird je Spiel gemischt', folieFuerSpiel({ folien: [{ art: 'reihenfolge', text: 'a', optionen: ['1', '2', '3'] }], sek: 0 }, 0, () => [2, 0, 1]).misch, [2, 0, 1]);
gleich('Einsatz-Frage', einsatzFrage(wk, 2), { art: 'einsatz', text: 'Risiko-Frage: Wie viel setzt du?', wk: 2, sek: 15, stufe: 4 });

// ---------- Text-Schreibweise ----------
const voll = readFileSync(new URL('./LEO_Quiz_Overtourism_voll.txt', import.meta.url), 'utf8');
const ev = rundeAusText(voll, 'quiz');
const zaehle = (p: (f: MitVorlage) => boolean) => ev.folien.filter(p).length;
gleich('Overtourism: ohne Fehler eingelesen', [ev.fehler, ev.titel, ev.folien.length], [[], 'Overtourism Quiz League', 50]);
gleich('Overtourism: Arten', ['quiz', 'schaetzen', 'reihenfolge', 'zuordnen', 'frei'].map((x) => zaehle((f) => f.art === x)), [36, 4, 3, 3, 4]);
gleich('Overtourism: Level', [ev.stufen?.length, [1, 2, 3, 4, 5].map((s) => zaehle((f) => f.stufe === s)), ev.stufen?.[2]], [5, [10, 10, 10, 10, 10], 'Describe or interpret? – the Venice photo']);
gleich('Overtourism: Risiko und Zeiten', [zaehle((f) => !!f.risiko), ev.folien.filter((f) => f.sek !== undefined).map((f) => f.sek)], [2, [30, 60, 60, 45, 30]]);
gleich('Overtourism: Schätzen', ev.folien.filter((f) => f.art === 'schaetzen').map((f) => [f.richtig, f.toleranz]), [[32500, 15000], [28, 10], [200000, 100000], [1.8, 0.8]]);
gleich('Overtourism: Zuordnen mit Punkt im Begriff', ev.folien.find((f) => f.art === 'zuordnen' && f.optionen?.[0].startsWith('Many'))?.kategorien, ['description', 'interpretation']);
const st = stufenAus(ev.stufen, [1, 1, 1.5, 2, 3]);
const zurueck = rundeAusText(rundeAlsText({ art: 'quiz', folien: ev.folien, stufen: st }), 'quiz');
gleich('Overtourism: hin und zurück verlustfrei', [zurueck.fehler, JSON.stringify(zurueck.folien) === JSON.stringify(ev.folien), zurueck.stufen], [[], true, ev.stufen]);
gleich('Kurz mit Level und Risiko', rundeKurz({ ...neueRunde('quiz', 'x', t0), folien: ev.folien, stufen: st }), 'Quiz · 50 Fragen · 5 Level · 2 Risiko · 20 s');
const neu = `# Test
? Ohne Level
+ a
- b`;
gleich('ohne ## keine Stufe', [rundeAusText(neu, 'quiz').folien[0].stufe, rundeAusText(neu, 'quiz').stufen, hatLevel({ folien: rundeAusText(neu, 'quiz').folien })], [undefined, undefined, false]);
gleich('## ohne Nummer zählt hoch', rundeAusText('## Start\n? A\n= wahr\n## Weiter\n? B\n= falsch', 'quiz').folien.map((f) => f.stufe), [1, 2]);
gleich('bestehende Schreibweise bleibt', rundeAusText('1. **? Which word fits?**\n- raised\n+ rose\n– risen', 'quiz').folien, [{ art: 'quiz', text: 'Which word fits?', optionen: ['raised', 'rose', 'risen'], richtig: 1 }]);
gleich('Fettdruck vor * Musterlösung', rundeAusText('**? Bold question**\n* answer one\n* answer two\n@ 20', 'quiz').folien, [{ art: 'frei', text: 'Bold question', muster: ['answer one', 'answer two'], sek: 20 }]);
gleich('Risiko mit jeder Art', rundeAusText('?! Reihe\n> a\n> b\n> c\n\n?! Zahl\n= 5', 'quiz').folien.map((f) => [f.art, f.risiko]), [['reihenfolge', true], ['schaetzen', true]]);
gleich('Fehler mit Zeilennummer', rundeAusText('? A\n> x\n> y\n\n? B\n~ a = K\n\n? C\n+ x\n> y\n\n? D\n= wahr\n@ zehn\n\n## Level 7\n? E\n= 5 ± x\n\n? F\n~ ohne Gleich\n~ b = L', 'quiz').fehler, [
  'Zeile 14: „@ Sekunden“ mit einer Zahl von 0 bis 300 (z. B. @ 30).',
  'Zeile 16: Level 1 bis 5.',
  'Zeile 21: Zuordnen als „~ Begriff = Kategorie“ schreiben.',
  'Frage in Zeile 1: Reihenfolge mit 3 bis 8 Schritten (Zeilen mit >).',
  'Frage in Zeile 5: Zuordnen mit 2 bis 10 Begriffen (Zeilen mit ~).',
  'Frage in Zeile 8: nur eine Antwortart je Frage (jetzt +/- und >).',
  'Frage in Zeile 17: Toleranz nach ± als Zahl über 0 schreiben (z. B. = 200000 ± 50000).',
  'Frage in Zeile 20: Zuordnen mit 2 bis 10 Begriffen (Zeilen mit ~).']);
gleich('Wort im Quiz bleibt ein Fehler', rundeAusText('? A\n= rise', 'quiz').fehler, ['Frage in Zeile 1: Wortantworten (= Wort) gibt es nur im Leserennen. Im Quiz Antworten mit + und - angeben.']);
gleich('Zuordnen braucht 2 Kategorien', rundeAusText('? Z\n~ a = K\n~ b = K', 'quiz').fehler, ['Frage in Zeile 1: Zuordnen mit 2 bis 5 verschiedenen Kategorien (jetzt 1).']);
gleich('Leserennen kennt keine Risiko-Frage', rundeAusText('Text.\n\n?! A\n= rise', 'lesen').fehler, ['Frage in Zeile 3: Risiko-Fragen (?!) gibt es nur im Quiz.']);
gleich('Zahlen lesen', [zahlLesen('200000'), zahlLesen('200.000'), zahlLesen('200 000'), zahlLesen('1,8'), zahlLesen('1.8'), zahlLesen('-3'), zahlLesen('1,500'), zahlLesen('0.500'), zahlLesen('abc'), zahlLesen('5 Mio')], [200000, 200000, 200000, 1.8, 1.8, -3, 1500, 0.5, undefined, undefined]);
gleich('Zahl schreiben eindeutig', [zahlSchreiben(1.234), zahlLesen(zahlSchreiben(1.234)), zahlSchreiben(200000), zahlSchreiben(-1.5)], ['1.2340', 1.234, '200000', '-1.5']);
const viele = Array.from({ length: 61 }, (_, i) => `? F${i}\n= wahr`).join('\n\n');
gleich('höchstens 60 Folien', [MAX_FOLIEN, rundeAusText(viele, 'quiz').fehler, rundeAusText(viele, 'quiz').folien.length], [60, ['Höchstens 60 Fragen.'], 60]);
gleich('60 Folien gehen', rundeAusText(Array.from({ length: 60 }, (_, i) => `? F${i}\n= wahr`).join('\n\n'), 'quiz').fehler, []);

// ---------- Ganzes Spiel: Overtourism mit zwei Handys über den Abgleich-Dienst ----------
const ordner = mkdtempSync(path.join(tmpdir(), 'leo-quiz-'));
process.env.ABGLEICH_DATEN = ordner;
process.env.LEO_EINLADUNG = 'einladung-test';
const { dienst } = await import('../abgleich/server.mjs');
const srv = dienst();
await new Promise<void>((r) => srv.listen(0, '127.0.0.1', () => r()));
const b = `http://127.0.0.1:${(srv.address() as any).port}`;
try {
  const t = await einrichten('pw-quiz', 1000);
  const token = (await rufen<any>('konto', { basis: b, body: { benutzer: 'quiz', nachweis: await nachweis('pw-quiz', 'quiz', 1000), tresor: t.tresor, einladung: 'einladung-test', geraet: 'Test' } })).token as string;
  const lehrer = (p: string, body: unknown) => rufen<any>(`mit/${p}`, { basis: b, token, body });
  const handy = (p: string, body: unknown) => rufen<any>(`mit/${p}`, { basis: b, body });
  const id = neueRundenId();
  const tk = neuerToken(id);
  const paar = await schluesselpaar();
  const p = paar.oeffentlich;
  await lehrer('start', { id, link: await linkHash(tk), titel: 'Englisch · 12FOS1', schluessel: { kty: p.kty, crv: p.crv, x: p.x, y: p.y }, namen: ['Anna M.', 'Ben K.'] });
  const spiel: MitRaum = { id, token: tk, code: '', basis: b, anonym: false, erstellt: t0, namen: [{ sid: 's1', name: 'Anna M.' }, { sid: 's2', name: 'Ben K.' }], fragen: [],
    wettkampf: { rundeId: 'r', art: 'quiz', titel: ev.titel!, folien: ev.folien, pos: -1, ab: 1, sek: 20, tempo: false, knapp: true, top: 5, klasse: '12FOS1', datum: '2026-12-10', stufen: st, av: 424242 } };
  const w = spiel.wettkampf!;
  const o = await handy('oeffnen', { t: tk });
  const h = await linkHash(o.r);
  const anna = (await handy('platz', { r: o.r, platz: 0 })).sitz;
  const ben = (await handy('platz', { r: o.r, platz: 1 })).sitz;
  let geholt = 0;
  const holen = async () => {
    const s = await lehrer('stand', { id, ab: geholt });
    for (const x of s.antworten) {
      const f = spiel.fragen.find((y) => y.nr === x.nr)!;
      const roh = await antwortLesen(paar.privat, x.antwort, h) as any;
      const v = wertSaeubern(f, roh.wert);
      if (v !== null) antwortEinsortieren(f, { wer: x.wer, platz: x.platz, wert: v, zeit: x.zeit });
    }
    geholt += s.antworten.length;
  };
  const stellen = async (v: MitVorlage) => {
    const f: MitFrage = { ...v, nr: spiel.fragen.length + 1, start: new Date().toISOString(), antworten: [] };
    for (const x of spiel.fragen) x.ende ??= f.start;
    spiel.fragen.push(f);
    await lehrer('frage', { id, frage: frageOeffentlich(f, spiel) });
    return f;
  };
  const antworten = async (sitz: string, f: any, wert: unknown) => handy('antwort', { r: o.r, sitz, nr: f.nr, antwort: await verschluesseln(o.schluessel, h, { nr: f.nr, wert }) });
  // Richtige Antwort so, wie das Handy sie schickt (aus der gemischten Reihenfolge), und eine falsche
  const richtigAm = (f: MitFrage) => {
    const m = f.misch ?? [];
    if (f.art === 'quiz') return f.richtig;
    if (f.art === 'reihenfolge') return m.map((_, pos) => m.indexOf(pos));
    if (f.art === 'zuordnen') return m.map((i) => f.loesung![i]);
    if (f.art === 'schaetzen') return f.richtig;
    return f.muster![0];
  };
  const falschAm = (f: MitFrage) => (f.art === 'quiz' ? ((f.richtig ?? 0) + 1) % f.optionen!.length : f.art === 'schaetzen' ? (f.richtig ?? 0) * 3 + 100 : f.art === 'frei' ? 'no idea' : (richtigAm(f) as number[]).map((x, i, all) => all[(i + 1) % all.length]));
  let levelBilder = 0, einsaetze = 0, sollAnna = 0, sollBen = 0, handyOk = 0, oeffentlichOhneLoesung = true;
  for (;;) {
    const schritt = naechsterSchritt(w, spiel.fragen.at(-1));
    if (schritt.art === 'ende') break;
    if (schritt.art === 'level') { levelBilder++; w.level = { stufe: schritt.stufe, seit: t0 }; w.gezeigt = schritt.stufe; continue; }
    delete w.level;
    if (schritt.art === 'einsatz') {
      const e = await stellen(einsatzFrage(w, schritt.pos));
      w.pos = schritt.pos;
      const lage = await handy('lage', { r: o.r, sitz: anna });
      gleich(`Avatar-Saat kommt beim Handy an (${schritt.pos})`, lage.frage.av, 424242);
      gleich(`Einsatz-Phase zeigt Annas Punkte (${schritt.pos})`, lage.frage.stand.find((x: number[]) => x[0] === lage.wer)[1], sollAnna);
      await antworten(anna, e, 2); // Anna setzt 50 %, Ben wählt nichts
      einsaetze++;
      await holen();
      continue;
    }
    const f = await stellen(folieFuerSpiel(w, schritt.pos, mischen));
    w.pos = schritt.pos;
    const lage = await handy('lage', { r: o.r, sitz: ben });
    const text = JSON.stringify(lage.frage);
    if (f.art === 'frei' && f.muster!.some((m) => text.includes(m))) oeffentlichOhneLoesung = false;
    if ((f.art === 'schaetzen' && 'richtig' in lage.frage) || 'loesung' in lage.frage || 'muster' in lage.frage) oeffentlichOhneLoesung = false;
    const fk = faktorVon(st, stufeVon(f));
    const benRichtig = schritt.pos % 2 === 0;
    await antworten(anna, lage.frage, richtigAm(f));
    await antworten(ben, lage.frage, benRichtig ? richtigAm(f) : falschAm(f));
    const einsatzAnna = f.risiko ? Math.round(sollAnna * 0.5) : 0;
    sollAnna += Math.round(WK_PUNKTE * fk) + einsatzAnna;
    if (benRichtig) sollBen += Math.round(WK_PUNKTE * fk);
    await holen();
    f.ende = new Date().toISOString();
    f.aufgeloest = true;
    await lehrer('frage', { id, frage: frageOeffentlich(f, spiel) }); // Server prüft das Ergebnis je Handy
    const nachher = await handy('lage', { r: o.r, sitz: anna });
    const mein = nachher.frage.erg.find((x: number[]) => x[0] === nachher.wer);
    if (mein[2] === sollAnna && mein[4] === 100) handyOk++;
  }
  w.ende = true;
  const ende = rangliste(spiel);
  gleich('Spiel: alle 50 Folien, 5 Level-Bildschirme, 2 Einsätze', [spiel.fragen.filter((f) => f.art !== 'einsatz').length, levelBilder, einsaetze], [50, 5, 2]);
  gleich('Spiel: Handy sah nie eine Lösung', oeffentlichOhneLoesung, true);
  gleich('Spiel: Annas Handy bekam nach jeder Folie den richtigen Stand', handyOk, 50);
  gleich('Spiel: Endstand mit Faktoren und Risiko', ende.map((x) => [x.name, x.punkte, x.richtig, x.platz]), [['Anna M.', sollAnna, 50, 1], ['Ben K.', sollBen, 25, 2]]);
  const zeilen = ergebnisCsv(spiel).split('\r\n');
  gleich('Spiel: CSV mit 5 Leveln', [zeilen[0].split(';').length, zeilen[1].split(';')[0], zeilen[1].split(';')[6], zeilen[2].split(';')[8]], [10, 'Anna M.', String(sollAnna), '2']);
  console.log(`Overtourism gespielt: Anna ${sollAnna}, Ben ${sollBen} Punkte`);
  await lehrer('beenden', { id });
} finally {
  srv.close();
  rmSync(ordner, { recursive: true, force: true });
}

console.log(`quizlevel: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
