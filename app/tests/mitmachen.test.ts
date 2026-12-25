import { vorbereiten, abholen } from '../src/lib/kanbanLink.ts';
import type { ProjektGruppe } from '../src/lib/typen.ts';
// Prüft Mitmachen (Interaktiv Stufe 1, E174) ohne Browser: Eingabe, Auswertung, Wortfilter, Namen nach „Beenden“
// und die Wege im Abgleich-Dienst mit echter Verschlüsselung (Schülerseite → Server → Lehrkraft).
// Aufruf: npm test
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { zipSchreiben } from '../src/lib/zip.ts';
import { galerieFormat, frageAus, frageOeffentlich, wertSaeubern, antwortEinsortieren, auswerten, kurzErgebnis, grob, sichtbar, namenEntfernen, vorlageMerken, namensliste, codeZeigen, mitLink, mitAdresse, artenAn, artenAus, artUmschalten, nachherVorlage, AMPEL_TEXT, FRAGEN_TEXT, FEEDBACK_KRITERIEN, MIT_ARTEN, MIT_STANDARD, mischen, fragenListe } from '../src/lib/mitmachen.ts';
import { neueRundenId, neuerToken, linkHash, schluesselpaar, antwortLesen } from '../src/lib/selbst.ts';
import { rufen } from '../src/lib/abgleich.ts';
import { einrichten, nachweis } from '../src/lib/tresor.ts';
import type { MitFrage, MitRaum } from '../src/lib/typen.ts';
// @ts-ignore – Browser-Modul der Schülerseite
import { verschluesseln } from '../static/e/krypto.js';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}
async function status(f: () => Promise<unknown>): Promise<number> { try { await f(); return 200; } catch (e: any) { return e.status ?? -1; } }

// ---------- Eingabe ----------
gleich('Frage fehlt', frageAus('umfrage', '  ', 'a\nb'), 'Bitte eine Frage eingeben.');
gleich('Umfrage braucht zwei Antworten', frageAus('umfrage', 'Wie?', 'nur eine'), 'Bitte mindestens zwei Antworten eingeben, eine je Zeile.');
gleich('Umfrage: doppelte und leere Zeilen raus', frageAus('umfrage', 'Wie war es?', 'gut\n\ngut\nschlecht\n'), { art: 'umfrage', text: 'Wie war es?', optionen: ['gut', 'schlecht'] });
gleich('Quiz ohne richtige Antwort', frageAus('quiz', 'Q', 'a\nb'), 'Bitte die richtige Antwort antippen.');
gleich('Quiz mit richtiger', frageAus('quiz', 'Q', 'a\nb\nc', 2), { art: 'quiz', text: 'Q', optionen: ['a', 'b', 'c'], richtig: 2 });
gleich('Höchstens 6 Antworten', frageAus('umfrage', 'Q', '1\n2\n3\n4\n5\n6\n7'), 'Höchstens 6 Antworten.');
gleich('Wortwolke: max 1–3', frageAus('wortwolke', 'W', '', undefined, 9), { art: 'wortwolke', text: 'W', max: 3 });
gleich('Schätzen mit Ziel', frageAus('schaetzen', 'Wie viele?', '', 42), { art: 'schaetzen', text: 'Wie viele?', richtig: 42 });
const q: MitFrage = { nr: 3, art: 'quiz', text: 'Q', optionen: ['a', 'b'], richtig: 1, start: '', antworten: [] };
gleich('Öffentlich: ohne richtige Antwort', frageOeffentlich(q), { nr: 3, art: 'quiz', text: 'Q', optionen: ['a', 'b'], offen: true });

// ---------- Werte ----------
gleich('Umfrage: Index im Bereich', wertSaeubern(q, 1), 1);
gleich('Umfrage: Index außerhalb', wertSaeubern(q, 2), null);
gleich('Ja/Nein hat drei', wertSaeubern({ art: 'janein' }, 2), 2);
gleich('Skala 0–4', [wertSaeubern({ art: 'skala' }, 4), wertSaeubern({ art: 'skala' }, 5)], [4, null]);
gleich('Schätzen mit Komma', wertSaeubern({ art: 'schaetzen' }, '3,5'), 3.5);
gleich('Wortwolke: gekürzt, doppelt raus, höchstens max', wertSaeubern({ art: 'wortwolke', max: 2 }, [' heat ', 'heat', 'fear', 'x']), ['heat', 'fear']);
gleich('Frei: leer → null', wertSaeubern({ art: 'frei' }, '   '), null);

// ---------- Einsortieren und Auswertung ----------
const raum: MitRaum = { id: 'r', token: 't', code: '123456', basis: 'https://leo.example', anonym: false, namen: [{ sid: 'a', name: 'Aylin D.' }, { sid: 'b', name: 'Ben K.' }, { sid: 'c', name: 'Can Y.' }], erstellt: '', fragen: [] };
const ww: MitFrage = { nr: 1, art: 'wortwolke', text: 'W', max: 3, start: '', antworten: [] };
raum.fragen.push(ww);
gleich('neu einsortiert', antwortEinsortieren(ww, { wer: 1, platz: 0, wert: ['Heat', 'fear'], zeit: '2026-12-01T10:00:00Z' }), true);
antwortEinsortieren(ww, { wer: 2, platz: 1, wert: ['heat', 'Scheiße'], zeit: '2026-12-01T10:00:01Z' });
antwortEinsortieren(ww, { wer: 3, platz: 2, wert: ['heat'], zeit: '2026-12-01T10:00:02Z' });
gleich('gleiche Zeit: nichts geändert', antwortEinsortieren(ww, { wer: 1, platz: 0, wert: ['Heat', 'fear'], zeit: '2026-12-01T10:00:00Z' }), false);
let e: any = auswerten(raum, ww);
gleich('Wortwolke: grobe Wörter verborgen, ganze Antwort fehlt an der Tafel', e.woerter.map((w: any) => [w.wort, w.zahl]), [['Heat', 2], ['fear', 1]]);
gleich('grob erkennt Umschreibungen', [grob('Scheiße'), grob('f*ck'), grob('fUcK'), grob('Klima'), grob('dick')], [true, false, true, false, false]);
ww.antworten[1].ok = true;
e = auswerten(raum, ww);
gleich('freigegeben: zählt mit', e.woerter[0], { wort: 'Heat', zahl: 3, wer: [1, 2, 3], groesse: 5 });
ww.antworten[0].aus = true;
gleich('ausgeblendet zählt an der Tafel nicht', auswerten(raum, ww).anzahl, 3);
gleich('ausgeblendet: nicht sichtbar', sichtbar(raum, ww, ww.antworten[0]), false);
gleich('Karte zählt alles', (auswerten(raum, ww, false) as any).woerter[0].zahl, 3);
antwortEinsortieren(ww, { wer: 1, platz: 0, wert: ['storm'], zeit: '2026-12-01T10:01:00Z' });
gleich('neuere Antwort ersetzt (und Schalter weg)', [ww.antworten[0].wert, ww.antworten[0].aus], [['storm'], undefined]);

const sk: MitFrage = { nr: 2, art: 'skala', text: 'S', start: '', antworten: [{ wer: 1, platz: 0, wert: 4, zeit: '' }, { wer: 2, platz: 1, wert: 1, zeit: '' }] };
gleich('Skala: Durchschnitt 1–5', (auswerten(raum, sk) as any).schnitt, 3.5);
gleich('Kurz: Skala', kurzErgebnis(raum, sk), '2 Antworten · Ø 3,5');
q.antworten = [{ wer: 1, platz: 0, wert: 1, zeit: '' }, { wer: 2, platz: 1, wert: 0, zeit: '' }, { wer: 3, platz: 2, wert: 1, zeit: '' }];
gleich('Kurz: Quiz', kurzErgebnis(raum, q), '3 Antworten · 67 % richtig');
const sch: MitFrage = { nr: 4, art: 'schaetzen', text: 'Z', richtig: 10, start: '', antworten: [{ wer: 1, platz: 0, wert: 8, zeit: '' }, { wer: 2, platz: 1, wert: 15, zeit: '' }, { wer: 3, platz: 2, wert: 11, zeit: '' }] };
const es: any = auswerten(raum, sch);
gleich('Schätzen: Mitte und nächster', [es.min, es.max, es.mitte, es.naechste], [8, 15, 11, 1]);
const fr: MitFrage = { nr: 5, art: 'frei', text: 'F', start: '', antworten: [{ wer: 1, platz: -1, wert: 'Mehr Beispiele', zeit: '' }] };
const anonymRaum = { anonym: true };
gleich('anonym + frei: erst nach Freigabe an der Tafel', auswerten(anonymRaum, fr).anzahl === 1 && (auswerten(anonymRaum, fr) as any).texte.length, 0);
fr.freigegeben = true;
gleich('nach Freigabe sichtbar', (auswerten(anonymRaum, fr) as any).texte.length, 1);

// ---------- Beenden: Namen weg, außer bei Ausgeblendetem ----------
ww.antworten[1].aus = true;
namenEntfernen(raum, (p) => raum.namen[p]?.name);
gleich('Namen entfernt', [raum.namen.length, ww.antworten.every((a) => a.platz === -1)], [0, true]);
gleich('Ausgeblendetes behält den Namen', ww.antworten.filter((a) => a.name).map((a) => a.name), ['Ben K.']);

// ---------- Kleinkram ----------
// ---------- E177: Arten-Auswahl, Verständnis-Ampel, Meinungslinie ----------
gleich('ohne Einstellung die Standard-Arten', artenAn(undefined).map((a) => a.art).sort(), [...MIT_STANDARD].sort());
gleich('der Rest unter „Weitere“', artenAus(undefined).length, MIT_ARTEN.length - MIT_STANDARD.length);
gleich('nur gewählte Arten, feste Reihenfolge', artenAn(['linie', 'umfrage']).map((a) => a.art), ['umfrage', 'linie']);
gleich('leere Auswahl → Standard (nie ohne Art)', artenAn([]).length, MIT_STANDARD.length);
gleich('ausschalten', artUmschalten(undefined, 'quiz').includes('quiz'), false);
gleich('einschalten in fester Reihenfolge', artUmschalten(['linie'], 'umfrage'), ['umfrage', 'linie']);
gleich('letzte bleibt an', artUmschalten(['ampel'], 'ampel'), ['ampel']);
gleich('Ampel ohne Text: Standardfrage', frageAus('ampel', '  ', ''), { art: 'ampel', text: AMPEL_TEXT });
gleich('Linie braucht eine These', frageAus('linie', '', ''), 'Bitte eine These eingeben.');
gleich('Ampel: drei Stufen', [wertSaeubern({ art: 'ampel' }, 2), wertSaeubern({ art: 'ampel' }, 3)], [2, null]);
gleich('Linie: 0–100, gerundet', [wertSaeubern({ art: 'linie' }, 0), wertSaeubern({ art: 'linie' }, 62.4), wertSaeubern({ art: 'linie' }, 101), wertSaeubern({ art: 'linie' }, '50')], [0, 62, null, null]);
const amp: MitFrage = { nr: 7, art: 'ampel', text: AMPEL_TEXT, start: '', antworten: [] };
antwortEinsortieren(amp, { wer: 1, platz: 0, wert: 0, zeit: '2026-12-02T10:00:00Z' });
antwortEinsortieren(amp, { wer: 2, platz: 1, wert: 2, zeit: '2026-12-02T10:00:01Z' });
antwortEinsortieren(amp, { wer: 2, platz: 1, wert: 1, zeit: '2026-12-02T10:05:00Z' }); // umgestellt
gleich('Ampel: letzte Stellung zählt', (auswerten(raum, amp) as any).balken.map((b: any) => b.zahl), [1, 1, 0]);
gleich('Ampel: kurz', kurzErgebnis(raum, amp), '2 Antworten · 1 alles klar, 1 bin unsicher, 0 ich hänge');
const lv: MitFrage = { nr: 8, art: 'linie', text: 'Homeoffice für alle', start: '', ende: '2026-12-02T10:10:00Z', antworten: [{ wer: 1, platz: 0, wert: 20, zeit: '' }, { wer: 2, platz: 1, wert: 40, zeit: '' }, { wer: 3, platz: 2, wert: 60, zeit: '' }] };
gleich('Nachher-Vorlage', nachherVorlage(lv), { art: 'linie', text: 'Homeoffice für alle', vorher: 8 });
gleich('offene Linie: noch kein Nachher', nachherVorlage({ ...lv, ende: undefined }), null);
const ln: MitFrage = { nr: 9, art: 'linie', text: 'Homeoffice für alle', vorher: 8, start: '', antworten: [{ wer: 1, platz: 0, wert: 50, zeit: '' }, { wer: 2, platz: 1, wert: 45, zeit: '' }, { wer: 3, platz: 2, wert: 85, zeit: '' }] };
gleich('kein Nachher vom Nachher', nachherVorlage({ ...ln, ende: 'x' }), null);
const lraum: MitRaum = { ...raum, fragen: [lv, ln] };
const el: any = auswerten(lraum, ln);
gleich('Linie: Mitte und Verschiebung', [el.mitte, el.vMitte, el.verschiebung], [60, 40, 20]);
gleich('Linie: deutlich umentschieden (≥ 20 Punkte)', el.geaendert, 2);
gleich('Linie: kurz mit vorher', kurzErgebnis(lraum, ln), '3 Antworten · Zustimmung 60 % (vorher 40 %)');
gleich('Linie ohne Raumliste: kein Vergleich', (auswerten({ anonym: false }, ln) as any).vorher, undefined);
// ---------- E178: Fragenbox, Feedback, Reihenfolge, Zuordnen, Themenvergabe, Galerie ----------
gleich('mischen: nie die richtige Reihenfolge', [0, 1, 2, 3, 4].every(() => { const m = mischen(4); return m.some((x, i) => x !== i) && [...m].sort().join() === '0,1,2,3'; }), true);
gleich('mischen: auch bei festem Zufall', mischen(3, () => 0.999).some((x, i) => x !== i), true);
gleich('Fragenbox ohne Text: Standard', (frageAus('fragen', '', '') as any).text, FRAGEN_TEXT);
const rf = frageAus('reihenfolge', 'Ablauf', 'Angebot\nAuftrag\nLieferung\nRechnung') as any;
gleich('Reihenfolge: Schritte und Mischung', [rf.optionen.length, rf.misch.length], [4, 4]);
gleich('Reihenfolge: zu wenig', frageAus('reihenfolge', 'A', 'x\ny'), 'Bitte mindestens drei Schritte eingeben, eine je Zeile, in der richtigen Reihenfolge.');
const zo = frageAus('zuordnen', 'Aktiva oder Passiva?', 'Kasse = Aktiva\nDarlehen = Passiva\nMaschinen → Aktiva\nEigenkapital: Passiva') as any;
gleich('Zuordnen: Kategorien und Lösung', [zo.kategorien, zo.loesung], [['Aktiva', 'Passiva'], [0, 1, 0, 1]]);
gleich('Zuordnen: ohne Kategorie', frageAus('zuordnen', 'Z', 'Kasse\nBank'), 'Bitte je Zeile „Begriff = Kategorie“ eingeben, jeden Begriff nur einmal.');
gleich('Themen: Plätze 1–5', (frageAus('themen', 'Referate', 'A\nB\nC', undefined, 9) as any).plaetze, 5);
gleich('Feedback: Standardkriterien', (frageAus('feedback', 'Gruppe 2', '') as any).optionen, FEEDBACK_KRITERIEN);
gleich('Feedback: höchstens 5 Kriterien', frageAus('feedback', 'G', '1\n2\n3\n4\n5\n6'), 'Höchstens 5 Kriterien.');
gleich('Galerie braucht eine Aufgabe', frageAus('galerie', ' ', ''), 'Bitte eine Aufgabe oder Überschrift eingeben.');
// Werte
gleich('Fragenbox-Wert: höchstens 3 Stimmen, doppelte raus', wertSaeubern({ art: 'fragen' }, { f: ' Wie  lang? ', s: [1, 1, 2, 3, 4] }), { f: 'Wie lang?', s: [1, 2, 3] });
gleich('Fragenbox-Wert: leer → null', wertSaeubern({ art: 'fragen' }, { s: [] }), null);
gleich('Feedback-Wert: alle Kriterien nötig', [wertSaeubern({ art: 'feedback', optionen: ['a', 'b'] }, { k: [3, 0] }), wertSaeubern({ art: 'feedback', optionen: ['a', 'b'] }, { k: [3] })], [{ k: [3, 0] }, null]);
gleich('Reihenfolge-Wert: muss alle genau einmal enthalten', [wertSaeubern({ art: 'reihenfolge', optionen: ['a', 'b', 'c'] }, [2, 0, 1]), wertSaeubern({ art: 'reihenfolge', optionen: ['a', 'b', 'c'] }, [0, 0, 1])], [[2, 0, 1], null]);
gleich('Zuordnen-Wert: nur gültige Kategorien', wertSaeubern({ art: 'zuordnen', optionen: ['a', 'b'], kategorien: ['X', 'Y'] }, [1, 2]), null);
gleich('Themen-Wert: Index', wertSaeubern({ art: 'themen', optionen: ['A', 'B'] }, 1), 1);
gleich('Galerie-Wert', wertSaeubern({ art: 'galerie' }, { g: ' Gruppe 3 ', t: ' Ergebnis ' }), { g: 'Gruppe 3', t: 'Ergebnis' });
// Fragenbox: Liste, Stimmen, Ausblenden, öffentlich ohne Namen
const fb: MitFrage = { nr: 20, art: 'fragen', text: FRAGEN_TEXT, start: '', antworten: [
  { wer: 1, platz: 0, wert: { f: 'Kommt das in der Klausur?', s: [] }, zeit: '1' },
  { wer: 2, platz: 1, wert: { f: 'Was ist ein Gerundium?', s: [0] }, zeit: '2' },
  { wer: 3, platz: 2, wert: { s: [1, 0] }, zeit: '3' }] };
gleich('Fragenbox: Liste neu', fragenListe(fb), true);
gleich('Fragenbox: zweimal nichts Neues', fragenListe(fb), false);
let ef: any = auswerten(raum, fb);
gleich('Fragenbox: meiste Stimmen oben', ef.eintraege.map((x: any) => [x.text, x.stimmen]), [['Kommt das in der Klausur?', 2], ['Was ist ein Gerundium?', 1]]);
const pub: any = frageOeffentlich(fb, raum);
gleich('Fragenbox öffentlich: Texte und Stimmen, keine Namen', [pub.liste, JSON.stringify(pub).includes('Aylin')], [[{ i: 0, t: 'Kommt das in der Klausur?', n: 2 }, { i: 1, t: 'Was ist ein Gerundium?', n: 1 }], false]);
fb.antworten[0].aus = true;
gleich('Fragenbox: ausgeblendet fehlt an der Tafel und am Handy', [(auswerten(raum, fb) as any).eintraege.length, (frageOeffentlich(fb, raum) as any).liste.length], [1, 1]);
// Reihenfolge: richtig zählen über die Mischung
const rh: MitFrage = { nr: 21, art: 'reihenfolge', text: 'R', optionen: ['A', 'B', 'C'], misch: [2, 0, 1], start: '', antworten: [
  { wer: 1, platz: 0, wert: [1, 2, 0], zeit: '' }, // Handy zeigt C, A, B → getippt A, B, C = richtig
  { wer: 2, platz: 1, wert: [2, 1, 0], zeit: '' }] }; // B, A, C → nur C richtig
const er: any = auswerten(raum, rh);
gleich('Reihenfolge: Handy-Reihenfolge gemischt', er.handy, ['C', 'A', 'B']);
gleich('Reihenfolge: öffentlich gemischt', (frageOeffentlich(rh) as any).optionen, ['C', 'A', 'B']);
gleich('Reihenfolge: ganz richtig und je Position', [er.ganzRichtig, er.posten.map((p: any) => p.anteil), er.punkte.get(2)], [0.5, [0.5, 0.5, 1], 1]);
const zu: MitFrage = { nr: 22, art: 'zuordnen', text: 'Z', optionen: ['Kasse', 'Darlehen'], kategorien: ['Aktiva', 'Passiva'], loesung: [0, 1], misch: [1, 0], start: '', antworten: [
  { wer: 1, platz: 0, wert: [1, 0], zeit: '' }, { wer: 2, platz: 1, wert: [0, 0], zeit: '' }] };
const ez: any = auswerten(raum, zu);
gleich('Zuordnen: Auswertung', [ez.ganzRichtig, ez.posten.map((p: any) => [p.kategorie, p.anteil])], [0.5, [['Aktiva', 1], ['Passiva', 0.5]]]);
gleich('Zuordnen öffentlich: keine Lösung', 'loesung' in (frageOeffentlich(zu) as any), false);
// Themen: wer zuerst kommt
const th: MitFrage = { nr: 23, art: 'themen', text: 'Referate', optionen: ['A', 'B'], plaetze: 1, start: '', antworten: [
  { wer: 2, platz: 1, wert: 0, zeit: '2026-12-02T10:00:02Z' }, { wer: 1, platz: 0, wert: 0, zeit: '2026-12-02T10:00:01Z' }, { wer: 3, platz: 2, wert: 1, zeit: '2026-12-02T10:00:03Z' }] };
const et: any = auswerten(raum, th);
gleich('Themen: Erster bekommt den Platz, Zweiter wartet', et.themen.map((t: any) => [t.wer, t.warte]), [[[1], [2]], [[3], []]]);
gleich('Themen öffentlich: belegt mit Nummern', (frageOeffentlich(th) as any).belegt, [[1], [3]]);
gleich('Themen: kurz', kurzErgebnis(raum, th), '3 Antworten · 2 von 2 Themen vergeben');
// Feedback und Galerie
const fe: MitFrage = { nr: 24, art: 'feedback', text: 'Gruppe 2', optionen: ['Inhalt', 'Zeit'], start: '', antworten: [
  { wer: 1, platz: 0, wert: { k: [3, 1] }, zeit: '' }, { wer: 2, platz: 1, wert: { k: [2, 1], t: 'Scheiße langweilig' }, zeit: '' }] };
const ee: any = auswerten(raum, fe);
gleich('Feedback: Schnitt 1–4', ee.kriterien.map((k: any) => k.schnitt), [3.5, 2]);
gleich('Feedback: grober Kommentar nicht in der Liste', ee.texte.length, 0);
const ga: MitFrage = { nr: 25, art: 'galerie', text: 'Ergebnisse', start: '', antworten: [{ wer: 1, platz: 0, wert: { g: 'Gruppe 1', t: 'Drei Punkte' }, zeit: '' }] };
gleich('Galerie: erst nach Freigabe an der Tafel', (auswerten(raum, ga) as any).karten.length, 0);
ga.freigegeben = true;
gleich('Galerie: nach Freigabe', (auswerten(raum, ga) as any).karten[0].g, 'Gruppe 1');
gleich('Vorlage merken: neueste vorn, ohne doppelte', vorlageMerken([{ art: 'frei', text: 'A' }, { art: 'frei', text: 'B' }], { art: 'frei', text: 'B' }).map((v) => v.text), ['B', 'A']);
gleich('Namensliste alphabetisch', namensliste([{ sid: '1', name: 'Zoe' }, { sid: '2', name: 'Ali' }]).map((n) => n.name), ['Ali', 'Zoe']);
gleich('Code mit Lücke', codeZeigen('482913'), '482 913');
gleich('Link mit Token hinter #', mitLink('https://leo.example/', 'abc'), 'https://leo.example/m/#abc');
gleich('Adresse für die Tafel', mitAdresse('https://leo.kolacloud.de'), 'leo.kolacloud.de/m');

// ---------- Dienst ----------
const grafisch = frageAus('zuordnen','Ordne zu','',undefined,undefined,{begriffe:['x = y','a: b'],kategorien:['A','B'],loesung:[1,0]});
gleich('Grafische Zuordnung bewahrt Satzzeichen', typeof grafisch === 'string' ? grafisch : grafisch.optionen, ['x = y','a: b']);
gleich('Nicht verwendete Kategorie wird gemeldet', typeof frageAus('zuordnen','F','',undefined,undefined,{begriffe:['a','b'],kategorien:['A','B'],loesung:[0,0]}), 'string');

const ordner = mkdtempSync(path.join(tmpdir(), 'leo-mit-'));
process.env.ABGLEICH_DATEN = ordner;
process.env.LEO_EINLADUNG = 'einladung-test';
const { dienst, mitAufraeumen } = await import('../abgleich/server.mjs');
const server = dienst();
await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
const b = `http://127.0.0.1:${(server.address() as any).port}`;
const R = 1000;
try {
  const konto = async (benutzer: string) => {
    const t = await einrichten('pw-' + benutzer, R);
    return (await rufen<any>('konto', { basis: b, body: { benutzer, nachweis: await nachweis('pw-' + benutzer, benutzer, R), tresor: t.tresor, einladung: 'einladung-test', geraet: 'Test' } })).token as string;
  };
  const lk = await konto('lehrer');
  const andere = await konto('andere');
  {
    const gruppe:ProjektGruppe = { id:'g',name:'G1',thema:'Podcast',mitglieder:['abc'],stufen:{},notizen:[],karten:
      ['Intro','Outro'].map(id=>({id,titel:id,version:'v',status:'Offen',termin:'',material:'',person:'abc'})) };
    const {body,link} = await vorbereiten('Englisch',gruppe,()=> 'Anna');
    const startBoard = (token?:string)=>rufen('mit/board-start',{basis:b,token,body});
    gleich('Board nur angemeldet', await status(()=>startBoard()),401);
    await startBoard(lk);
    const zugang = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(link.geheim))),x=>x.toString(16).padStart(2,'0')).join('');
    const lesen = (body:object)=>rufen<any>('mit/board',{basis:b,body:{zugang,...body}});
    const ende = (token:string)=>rufen<any>('mit/board-verwaltung',{basis:b,token,body:{id:link.id,ende:true}});
    gleich('Fremdes Konto',await status(()=>ende(andere)),403);
    gleich('Falscher Zugang',await status(()=>lesen({zugang:'0'.repeat(64)})),410);
    const a=await lesen({start:true}), z=await lesen({});
    gleich('Paket beim Einstieg',[a.paket===body.paket,z.paket],[true,undefined]);
    gleich('Keine fremde Karte',await status(()=>lesen({karte:2,status:1,version:0})),400);
    gleich('Unbekannter Status',await status(()=>lesen({karte:0,status:3,version:0})),400);
    await lesen({karte:0,status:1,version:a.version[0]});
    gleich('Gleiche Karte veraltet',await status(()=>lesen({karte:0,status:2,version:z.version[0]})),409);
    await lesen({karte:1,status:2,version:z.version[1]});
    const letzter = await ende(lk);
    gleich('Beide Geräte',letzter.status,[1,2]);
    gruppe.gruppenlink=link;
    gruppe.karten![1].version='andere';
    gleich('Lokale Änderung geschützt',abholen(gruppe,letzter.status,()=> 'neu'),{geaendert:true,konflikte:1});
    gleich('Nur unveränderte Karte übernommen',gruppe.karten!.map(k=>k.status),['In Arbeit','Offen']);
    gleich('Link widerrufen',await status(()=>lesen({})),410);
  }
  const id = neueRundenId();
  const token = neuerToken(id);
  const paar = await schluesselpaar();
  const pub = { kty: 'EC', crv: 'P-256', x: paar.oeffentlich.x, y: paar.oeffentlich.y };
  const start = { id, link: await linkHash(token), titel: 'Englisch · 2FOS', schluessel: pub, namen: ['Aylin D.', 'Ben K.', 'Can Y.'] };
  gleich('Start ohne Anmeldung abgelehnt', await status(() => rufen('mit/start', { basis: b, body: start })), 401);
  gleich('privater Schlüssel abgelehnt', await status(() => rufen('mit/start', { basis: b, token: lk, body: { ...start, schluessel: paar.privat } })), 400);
  const { code } = await rufen<any>('mit/start', { basis: b, token: lk, body: start });
  gleich('sechsstelliger Code', /^\d{6}$/.test(code), true);
  gleich('fremdes Konto darf nicht', await status(() => rufen('mit/stand', { basis: b, token: andere, body: { id } })), 403);

  const o1 = await rufen<any>('mit/oeffnen', { basis: b, body: { t: token } });
  gleich('per Link: Namen, alle frei', o1.namen, [{ n: 'Aylin D.', frei: true }, { n: 'Ben K.', frei: true }, { n: 'Can Y.', frei: true }]);
  gleich('per Code', (await rufen<any>('mit/oeffnen', { basis: b, body: { c: code.slice(0, 3) + ' ' + code.slice(3) } })).r, id);
  gleich('falscher Link: 404', await status(() => rufen('mit/oeffnen', { basis: b, body: { t: id + '.' + 'x'.repeat(22) } })), 404);

  const p1 = await rufen<any>('mit/platz', { basis: b, body: { r: id, platz: 1 } });
  gleich('Platz genommen', p1.name, 'Ben K.');
  gleich('derselbe Name noch einmal: 409', await status(() => rufen('mit/platz', { basis: b, body: { r: id, platz: 1 } })), 409);
  const p2 = await rufen<any>('mit/platz', { basis: b, body: { r: id, platz: 2 } });
  gleich('Name jetzt grau', (await rufen<any>('mit/oeffnen', { basis: b, body: { t: token } })).namen[1].frei, false);
  gleich('Wechsel mit eigener Kennung geht', (await rufen<any>('mit/platz', { basis: b, body: { r: id, platz: 1, sitz: p1.sitz } })).name, 'Ben K.');

  gleich('ohne Frage: keine', (await rufen<any>('mit/lage', { basis: b, body: { r: id, sitz: p1.sitz } })).frage, null);
  const f = { nr: 1, art: 'wortwolke', text: 'Climate change?', max: 3, offen: true };
  // Kettengeschichte (E294): jedes Handy bekommt nur seinen Satz
  await rufen('mit/frage', { basis: b, token: lk, body: { id, frage: { nr: 90, art: 'frei', text: 'Go on.', kette: ['one', 'two'], offen: true } } });
  const k1 = await rufen<any>('mit/lage', { basis: b, body: { r: id, sitz: p1.sitz } });
  const k2 = await rufen<any>('mit/lage', { basis: b, body: { r: id, sitz: p2.sitz } });
  gleich('je Handy ein Satz, nie die Liste', [k1.frage.vorher, k2.frage.vorher, k1.frage.kette], ['one', 'two', undefined]);
  await rufen('mit/frage', { basis: b, token: lk, body: { id, frage: { nr: 91, art: 'frei', text: 'Who am I?', kette: ['one', 'two'], stirn: true, offen: true } } });
  const w = await rufen<any>('mit/lage', { basis: b, body: { r: id, sitz: p2.sitz } });
  gleich('Who am I: nur der eigene Name', [w.frage.stirn, w.frage.vorher, w.frage.kette], [true, 'two', undefined]);
  await rufen('mit/frage', { basis: b, token: lk, body: { id, frage: { nr: 92, art: 'frei', text: 'Make a card.', tabu: 3, regel: 'Only nouns', offen: true } } });
  const tb = await rufen<any>('mit/lage', { basis: b, body: { r: id, sitz: p1.sitz } });
  gleich('Tabu-Karten: Anzahl und Regel kommen an', [tb.frage.tabu, tb.frage.regel], [3, 'Only nouns']);
  await rufen('mit/frage', { basis: b, token: lk, body: { id, frage: { nr: 93, art: 'frei', text: 'Explain.', kette: ['a: b, c'], nurIch: true, offen: true } } });
  const ni = await rufen<any>('mit/lage', { basis: b, body: { r: id, sitz: p1.sitz } });
  gleich('Tabu: eigene Karte', [ni.frage.nurIch, ni.frage.vorher], [true, 'a: b, c']);
  gleich('Kette nur bei freier Antwort', await status(() => rufen('mit/frage', { basis: b, token: lk, body: { id, frage: { ...f, kette: ['x'] } } })), 400);
  await rufen('mit/frage', { basis: b, token: lk, body: { id, frage: null } });
  gleich('Frage mit falscher Art abgelehnt', await status(() => rufen('mit/frage', { basis: b, token: lk, body: { id, frage: { ...f, art: 'quatsch' } } })), 400);
  await rufen('mit/frage', { basis: b, token: lk, body: { id, frage: f } });
  const lage = await rufen<any>('mit/lage', { basis: b, body: { r: id, sitz: p1.sitz } });
  gleich('Handy sieht die Frage', [lage.frage.text, lage.beantwortet, lage.name], ['Climate change?', false, 'Ben K.']);

  const h = await linkHash(id);
  const a1 = await verschluesseln(o1.schluessel, h, { nr: 1, wert: ['heat', 'fear'] });
  gleich('Antwort ohne Namen abgelehnt', await status(() => rufen('mit/antwort', { basis: b, body: { r: id, sitz: 'gibtsnicht', nr: 1, antwort: a1 } })), 409);
  gleich('unverschlüsselt abgelehnt', await status(() => rufen('mit/antwort', { basis: b, body: { r: id, sitz: p1.sitz, nr: 1, antwort: { wert: 'x' } } })), 400);
  await rufen('mit/antwort', { basis: b, body: { r: id, sitz: p1.sitz, nr: 1, antwort: a1 } });
  await rufen('mit/antwort', { basis: b, body: { r: id, sitz: p2.sitz, nr: 1, antwort: await verschluesseln(o1.schluessel, h, { nr: 1, wert: ['heat'] }) } });
  await rufen('mit/antwort', { basis: b, body: { r: id, sitz: p1.sitz, nr: 1, antwort: await verschluesseln(o1.schluessel, h, { nr: 1, wert: ['storm'] }) } });
  gleich('Handy: beantwortet', (await rufen<any>('mit/lage', { basis: b, body: { r: id, sitz: p1.sitz } })).beantwortet, true);
  gleich('falsche Frage-Nummer: 410', await status(() => rufen('mit/antwort', { basis: b, body: { r: id, sitz: p1.sitz, nr: 2, antwort: a1 } })), 410);

  const st = await rufen<any>('mit/stand', { basis: b, token: lk, body: { id, ab: 0 } });
  gleich('Lehrkraft: 3 Einträge, belegt 1 und 2, keine Kennungen', [st.antworten.length, st.belegt.sort(), st.dabei, st.antworten.some((a: any) => 'sitz' in a)], [3, [1, 2], 2, false]);
  const frage: MitFrage = { nr: 1, art: 'wortwolke', text: 'Climate change?', max: 3, start: '', antworten: [] };
  for (const a of st.antworten) {
    const roh: any = await antwortLesen(paar.privat, a.antwort, h);
    antwortEinsortieren(frage, { wer: a.wer, platz: a.platz, wert: wertSaeubern(frage, roh.wert)!, zeit: a.zeit });
  }
  gleich('entschlüsselt: letzte Antwort je Person', frage.antworten.map((a) => [a.platz, a.wert]).sort(), [[1, ['storm']], [2, ['heat']]]);
  gleich('ab-Zähler: nur Neues', (await rufen<any>('mit/stand', { basis: b, token: lk, body: { id, ab: 3 } })).antworten.length, 0);

  await rufen('mit/frage', { basis: b, token: lk, body: { id, frage: { ...f, offen: false } } });
  gleich('geschlossen: 410', await status(() => rufen('mit/antwort', { basis: b, body: { r: id, sitz: p2.sitz, nr: 1, antwort: a1 } })), 410);

  // Ampel (E177): darf öfter umgestellt werden als andere Fragen; Wortwolke höchstens 6-mal
  await rufen('mit/frage', { basis: b, token: lk, body: { id, frage: { nr: 2, art: 'ampel', text: 'Wie gut kommst du mit?', offen: true } } });
  let amp = 200;
  for (let i = 0; i < 12 && amp === 200; i++) amp = await status(async () => rufen('mit/antwort', { basis: b, body: { r: id, sitz: p1.sitz, nr: 2, antwort: await verschluesseln(o1.schluessel, h, { nr: 2, wert: i % 3 }) } }));
  gleich('Ampel: 12-mal umstellen geht', amp, 200);
  await rufen('mit/frage', { basis: b, token: lk, body: { id, frage: { nr: 3, art: 'linie', text: 'These', offen: true } } });
  let lin = 200;
  for (let i = 0; i < 7; i++) lin = await status(async () => rufen('mit/antwort', { basis: b, body: { r: id, sitz: p1.sitz, nr: 3, antwort: await verschluesseln(o1.schluessel, h, { nr: 3, wert: 50 }) } }));
  gleich('Linie: siebte Änderung abgelehnt', lin, 429);
  // E178: Fragenbox-Liste und Themen-Belegung kommen vom Gerät der Lehrkraft, das Handy sieht sie und seine Nummer
  await rufen('mit/frage', { basis: b, token: lk, body: { id, frage: { nr: 4, art: 'fragen', text: 'Fragen?', offen: true, liste: [{ i: 0, t: 'Klausur?', n: 2 }] } } });
  const l4 = await rufen<any>('mit/lage', { basis: b, body: { r: id, sitz: p1.sitz } });
  gleich('Handy sieht Liste und eigene Nummer', [l4.frage.liste[0].t, typeof l4.wer], ['Klausur?', 'number']);
  gleich('Liste mit Unsinn abgelehnt', await status(() => rufen('mit/frage', { basis: b, token: lk, body: { id, frage: { nr: 4, art: 'fragen', text: 'F', offen: true, liste: [{ i: -1, t: 'x', n: 0 }] } } })), 400);
  gleich('Themen mit 20 Einträgen und Plätzen', (await rufen<any>('mit/frage', { basis: b, token: lk, body: { id, frage: { nr: 5, art: 'themen', text: 'T', optionen: Array.from({ length: 20 }, (_, i) => 'T' + i), plaetze: 2, belegt: [[1]], offen: true } } })).ok, true);
  gleich('Umfrage mit 7 Antworten abgelehnt', await status(() => rufen('mit/frage', { basis: b, token: lk, body: { id, frage: { nr: 6, art: 'umfrage', text: 'U', optionen: ['1', '2', '3', '4', '5', '6', '7'], offen: true } } })), 400);

  await rufen('mit/freigeben', { basis: b, token: lk, body: { id, platz: 2 } });
  gleich('freigegeben: Handy muss neu wählen', (await rufen<any>('mit/lage', { basis: b, body: { r: id, sitz: p2.sitz } })).neu, true);

  const an = neueRundenId();
  await rufen('mit/start', { basis: b, token: lk, body: { ...start, id: an, link: await linkHash(neuerToken(an)), namen: null } });
  const pa = await rufen<any>('mit/platz', { basis: b, body: { r: an } });
  gleich('anonym: Kennung ohne Namen', [typeof pa.sitz, pa.name], ['string', null]);

  // Galerie: Nur verschlüsselte Bytes im Raum. Der Schlüssel steckt in der verschlüsselten Antwort.
  const pdf = new TextEncoder().encode('%PDF-1.6\nTest\n%%EOF');
  const ppt = zipSchreiben(['[Content_Types].xml', 'ppt/presentation.xml', 'ppt/slides/slide1.xml'].map(name => [name, pdf]));
  gleich('Dateikennung', [galerieFormat(pdf, 'pdf'), galerieFormat(ppt, 'pptx'), galerieFormat(pdf, 'pptx'), galerieFormat(ppt.slice(0, -1), 'pptx')], [true, true, false, false]);
  const makro = zipSchreiben(['[Content_Types].xml', 'ppt/presentation.xml', 'ppt/slides/slide1.xml', 'ppt/vbaProject.bin'].map(name => [name, pdf]));
  gleich('PPTX mit Makro', galerieFormat(makro, 'pptx'), false);
  gleich('Übergröße', galerieFormat(new Uint8Array(10 * 1024 * 1024 + 1), 'pdf'), false);
  const key = crypto.getRandomValues(new Uint8Array(32)), iv = crypto.getRandomValues(new Uint8Array(12));
  const aes = await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt', 'decrypt']);
  const datei = { typ: 'pdf', key: Buffer.from(key).toString('base64'), iv: Buffer.from(iv).toString('base64') };
  const bild = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aes, pdf);
  const gal = { ...ga, nr: 7, abgabe: 'datei' as const };
  const auftrag = frageOeffentlich(gal);
  gleich('Datei nötig', wertSaeubern(gal, { t: 'nur Text' }), null);
  gleich('Reine Textgalerie', wertSaeubern(ga, { datei }), null);
  gleich('Datei ohne Kommentar', wertSaeubern(gal, { datei }), { t: 'PDF abgegeben', datei });
  await rufen('mit/frage', { basis: b, token: lk, body: { id, frage: auftrag } });
  gleich('Modus am Gerät', (await rufen<any>('mit/lage', { basis: b, body: { r: id, sitz: p1.sitz } })).frage.abgabe, 'datei');
  const umschlag = await verschluesseln(o1.schluessel, h, { nr: 7, wert: { datei } });
  const senden = async (sitz: string) => (await fetch(b + '/abgleich/mit/galerie', { method: 'POST',
    headers: { 'x-leo-raum': id, 'x-leo-sitz': sitz, 'x-leo-nr': '7' },
    body: new Blob([JSON.stringify(umschlag) + '\n', bild]) })).status;
  const holen = (token: string) => rufen<{bytes: string}>('mit/galerie-holen', { basis: b, token, body: { id, nr: 7, wer: l4.wer } });
  gleich('Keine Textabgabe im Dateimodus', await status(() => rufen('mit/antwort', { basis: b, body: { r: id, sitz: p1.sitz, nr: 7, antwort: umschlag } })), 400);
  gleich('Fremder Sitz', await senden('falsch'), 409);
  const zweite = await rufen<any>('mit/platz', { basis: b, body: { r: id, platz: 0 } });
  gleich('Zwei gleichzeitige Gruppen', await Promise.all([senden(p1.sitz), senden(zweite.sitz)]), [200, 200]);
  gleich('Sitz eines anderen Raums', await senden(pa.sitz), 409);
  gleich('Kein fremdes Konto', await status(() => holen(andere)), 403);
  gleich('Kein Download per Sitz', await status(() => holen(p1.sitz)), 401);
  const zurueck = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, aes, Buffer.from((await holen(lk)).bytes, 'base64'));
  gleich('Datei entschlüsselbar', [...new Uint8Array(zurueck)], [...pdf]);
  await rufen('mit/frage', { basis: b, token: lk, body: { id, frage: { ...auftrag, abgabe: 'beides' } } });
  await rufen('mit/antwort', { basis: b, body: { r: id, sitz: p1.sitz, nr: 7, antwort: a1 } });
  gleich('Text ersetzt Datei', await status(() => holen(lk)), 404);
  gleich('Erneute Datei', await senden(p1.sitz), 200);
  await rufen('mit/frage', { basis: b, token: lk, body: { id, frage: { ...auftrag, offen: false } } });
  gleich('Frage zu', await senden(p1.sitz), 410);
  gleich('Datei weiter abrufbar', await status(() => holen(lk)), 200);

  // Galerie-Bilder: JPG und PNG laufen durch denselben verschlüsselten Weg, nur verschlüsselte Bytes im Raum.
  const jpgBild = new Uint8Array(readFileSync(new URL('./testbilder/klein.jpg', import.meta.url)));
  const pngBild = new Uint8Array(readFileSync(new URL('./testbilder/klein.png', import.meta.url)));
  await rufen('mit/frage', { basis: b, token: lk, body: { id, frage: { nr: 19, art: 'galerie', text: 'Plakate', abgabe: 'datei', offen: true } } });
  for (const [typ, bild, sitz] of [['jpg', jpgBild, p1.sitz], ['png', pngBild, zweite.sitz]] as const) {
    const k2 = crypto.getRandomValues(new Uint8Array(32)), i2 = crypto.getRandomValues(new Uint8Array(12));
    const aes2 = await crypto.subtle.importKey('raw', k2, 'AES-GCM', false, ['encrypt', 'decrypt']);
    const enc2 = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: i2 }, aes2, bild);
    const datei2 = { typ, key: Buffer.from(k2).toString('base64'), iv: Buffer.from(i2).toString('base64') };
    const umschlag2 = await verschluesseln(o1.schluessel, h, { nr: 19, wert: { datei: datei2 } });
    const send2 = await fetch(b + '/abgleich/mit/galerie', { method: 'POST',
      headers: { 'x-leo-raum': id, 'x-leo-sitz': sitz, 'x-leo-nr': '19' },
      body: new Blob([JSON.stringify(umschlag2) + '\n', enc2]) });
    gleich('Bildabgabe ' + typ, send2.status, 200);
    const wer = (await rufen<any>('mit/lage', { basis: b, body: { r: id, sitz } })).wer;
    const zurueck2 = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: i2 }, aes2, Buffer.from((await rufen<{ bytes: string }>('mit/galerie-holen', { basis: b, token: lk, body: { id, nr: 19, wer } })).bytes, 'base64'));
    gleich('Bild entschlüsselbar ' + typ, [...new Uint8Array(zurueck2)], [...bild]);
    const sauber = wertSaeubern({ art: 'galerie', abgabe: 'datei' }, { datei: datei2 });
    gleich('Bildbeschriftung ' + typ, sauber && typeof sauber === 'object' && 't' in sauber ? sauber.t : null, 'Bild abgegeben');
  }

  for (const frage of [
    { nr: 8, art: 'mehrfach', text: 'Auswahl', optionen: ['A','B','C'], offen: true },
    { nr: 9, art: 'budget', text: 'Verteilen', optionen: ['A','B'], budget: 5, offen: true },
    { nr: 10, art: 'luecken', text: 'She ___ here.', offen: true },
    { nr: 11, art: 'belege', text: 'Belege', optionen:['A','B'], offen:true },
    { nr: 12, art: 'fehler', text: 'Fehler', optionen:['A','B'], offen:true },
    { nr: 13, art: 'argumente', text: 'These', offen:true },
    { nr: 14, art: 'karten', text: 'Karten', optionen:['A','B'], kategorien:['Jetzt','Später'], offen:true },
    { nr:15, art:'tps', text:'Think', optionen:['A','B','C'], offen:true },
    { nr:16, art:'interview', text:'Interview', optionen:['A'], offen:true },
    { nr:17, art:'peer', text:'Feedback', optionen:['A','B'], offen:true },
    { nr:18, art:'mindmap', text:'Map', optionen:['A','B'], offen:true },
    { nr:19, art:'bildpunkt', text:'Wo?', bild:'data:image/jpeg;base64,/9j/2Q==', offen:true },
    { nr:20, art:'escape', text:'Mission', optionen:['A','B'], tipps:['Tipp',''], checks:[['a'.repeat(64)],['b'.repeat(64)]], offen:true },
    { nr:21, art:'duell', text:'Wort', optionen:['A','B'], checks:[['a'.repeat(64)],['b'.repeat(64)]], offen:true }
  ]) {
    await rufen('mit/frage', { basis: b, token: lk, body: { id, frage } });
    for (const sitz of [p1.sitz, zweite.sitz]) {
      const l = await rufen<any>('mit/lage', { basis: b, body: { r: id, sitz } });
      if (frage.nr>=18) {
        gleich('Zusatzfelder '+frage.art,[l.frage.bild,l.frage.tipps,l.frage.checks],[frage.bild,frage.tipps,frage.checks]);
        if (frage.nr===19) gleich('Bild nur einmal',(await rufen<any>('mit/lage',{basis:b,body:{r:id,sitz,hat:19}})).frage.bild,undefined);
      }
      gleich('Gerät sieht ' + frage.art, [l.frage.art, l.frage.budget], [frage.art, frage.budget]);
      const wert = [[0,1],[3,2],['works'],[1],['A1',''],['Contra','Argument','Beleg'],[1,0],'Team',['A','B'],['Gut','Tipp'],['Mind',''],[250,500],['red','blue'],['a','b','a','c']][frage.nr-8];
      const antwort = await verschluesseln(o1.schluessel, h, { nr: frage.nr, wert });
      await rufen('mit/antwort', { basis: b, body: { r: id, sitz, nr: frage.nr, antwort } });
    }
  }

  const schreiben = {nr:18,art:'werkstatt',text:'Write',optionen:['A','B'],offen:true};
  gleich('Keine Werkstatt mit Namen',await status(()=>rufen('mit/frage',{basis:b,token:lk,body:{id,frage:schreiben}})),409);
  await rufen('mit/frage',{basis:b,token:lk,body:{id:an,frage:schreiben}});
  const pb = await rufen<any>('mit/platz',{basis:b,body:{r:an}});
  for (const sitz of [pa.sitz,pa.sitz,pb.sitz]) {
    const antwort = await verschluesseln(o1.schluessel,await linkHash(an),{nr:18,wert:'Text'});
    await rufen('mit/antwort',{basis:b,body:{r:an,sitz,nr:18,antwort}});
  }
  const texte = (await rufen<any>('mit/stand',{basis:b,token:lk,body:{id:an,ab:0}})).antworten;
  gleich('Ohne Platz oder Sitz',texte.every((a:any)=>a.platz===-1 && !('sitz' in a)),true);
  gleich('Änderung bleibt zugeordnet',texte[0].wer===texte[1].wer,true);
  gleich('Anderes Gerät',texte[0].wer!==texte[2].wer,true);

  // Code raten: nach 30 Fehlversuchen gesperrt
  let gesperrt = 0;
  for (let i = 0; i < 32; i++) gesperrt = await status(() => rufen('mit/oeffnen', { basis: b, body: { c: '000000' } }));
  gleich('Code raten gesperrt', gesperrt, 429);

  await rufen('mit/beenden', { basis: b, token: lk, body: { id } });
  gleich('Datei nach Raumende entfernt', await status(() => holen(lk)), 404);
  gleich('nach Beenden: 404', await status(() => rufen('mit/oeffnen', { basis: b, body: { t: token } })), 404);
  gleich('Aufräumen nach 4 Stunden', mitAufraeumen(Date.now() + 5 * 3600_000), 1);
} finally {
  server.close();
  rmSync(ordner, { recursive: true, force: true });
}

console.log(`mitmachen: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
