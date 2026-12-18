// Mitmach-Elemente vorbereiten, anhängen, starten (P29, E229): Umzug gemerkter Fragen, alte Kopien, Anhängen mit Phase, Filter
// Aufruf: npm test
import { frageGueltig, vorlagenUmziehen, frageMerken, altFragenAlsFolge, angehaengt, anhaengen, abhaengen, phaseSetzen, phasenNamen, geplant, elementeFiltern, vorschlagen, folgePruefen, elementArt, neueFolge, inhaltsId, anzahlAngehaengt } from '../src/lib/mitvorbereiten.ts';
import { rundeKurz, rundeFehlt } from '../src/lib/wettkampf.ts';
import type { Einstellungen, Kurs, Lernstoff, MitRunde, MitVorlage } from '../src/lib/typen.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}
const jetzt = '2026-12-11T10:00:00.000Z';
const umfrage: MitVorlage = { art: 'umfrage', text: 'Wie war der Text?', optionen: ['leicht', 'schwer'] };
const wolke: MitVorlage = { art: 'wortwolke', text: 'Ein Wort zu Overtourism', max: 3 };
const zu: MitVorlage = { art: 'zuordnen', text: 'Rise oder Fall?', optionen: ['to increase', 'to decline'], kategorien: ['Rise', 'Fall'], loesung: [0, 1], misch: [1, 0] };

// ---------- Umzug gemerkter Fragen ----------
const e1 = { mitVorlagen: [umfrage, wolke, zu], mitRunden: [] as MitRunde[] } as Pick<Einstellungen, 'mitVorlagen' | 'mitRunden'>;
gleich('Umzug: drei neue Elemente', vorlagenUmziehen(e1, jetzt), 3);
gleich('Umzug: mitVorlagen leer', e1.mitVorlagen, undefined);
gleich('Umzug: alles Fragenfolgen mit einer Frage', e1.mitRunden!.map((r) => [r.art, r.folien.length]), [['folge', 1], ['folge', 1], ['folge', 1]]);
gleich('Umzug: Titel = Fragetext', e1.mitRunden![0].titel, 'Wie war der Text?');
gleich('Umzug: misch fällt weg (wird beim Stellen neu gemischt)', e1.mitRunden![2].folien[0].misch, undefined);
gleich('Umzug zweimal ändert nichts', vorlagenUmziehen(e1, jetzt), 0);
// zweites Gerät hat dieselben Vorlagen und schon die umgezogenen Elemente aus dem Abgleich
const e2 = { mitVorlagen: [umfrage, wolke], mitRunden: structuredClone(e1.mitRunden) } as Pick<Einstellungen, 'mitVorlagen' | 'mitRunden'>;
gleich('Zwei Geräte: keine Doppelten', [vorlagenUmziehen(e2, jetzt), e2.mitRunden!.length], [0, 3]);
gleich('Feste Id aus dem Inhalt', inhaltsId(umfrage), inhaltsId(structuredClone(umfrage)));
const e3 = {} as Pick<Einstellungen, 'mitVorlagen' | 'mitRunden'>;
gleich('Umzug ohne Vorlagen', [vorlagenUmziehen(e3, jetzt), e3.mitRunden], [0, undefined]);
const e4 = { mitVorlagen: [umfrage, umfrage] } as Pick<Einstellungen, 'mitVorlagen' | 'mitRunden'>;
gleich('Gleiche Frage zweimal = ein Element', vorlagenUmziehen(e4, jetzt), 1);
gleich('Merken legt Folge an, nicht doppelt', [frageMerken(e4, umfrage, jetzt).id, e4.mitRunden!.length, frageMerken(e4, wolke, jetzt).art, e4.mitRunden!.length], [inhaltsId(umfrage), 1, 'folge', 2]);

// ---------- Art, Kurzinfo, spielbar ----------
gleich('Art: eine Frage heißt wie ihre Frage', elementArt(e1.mitRunden![0]), 'Umfrage');
gleich('Art: mehrere Fragen = Fragenfolge', elementArt({ art: 'folge', folien: [umfrage, wolke] }), 'Fragenfolge');
gleich('Kurzinfo Folge', rundeKurz({ ...e1.mitRunden![0], folien: [umfrage, wolke] }), 'Fragenfolge · 2 Fragen, ohne Punkte');
gleich('Leere Folge nicht spielbar', rundeFehlt(neueFolge('umfrage', 'x', jetzt) && { ...neueFolge('umfrage', 'x', jetzt), folien: [] }), 'Die Fragenfolge hat noch keine Fragen.');

// ---------- Prüfung je Frage (gleiche Prüfung wie in der Live-Stunde) ----------
const leer = neueFolge('umfrage', 'n1', jetzt);
gleich('Leere Umfrage: Fehler an Frage 0', Object.keys(folgePruefen(leer).fehler), ['0']);
const gut = { ...leer, folien: [umfrage, wolke, zu, { art: 'linie' as const, text: 'Tourismus nützt allen.' }] };
const p = folgePruefen(gut);
gleich('Gute Folge ohne Fehler', [Object.keys(p.fehler).length, p.fragen.length], [0, 4]);
gleich('Zuordnen bleibt gleich', [p.fragen[2].optionen, p.fragen[2].kategorien, p.fragen[2].loesung], [['to increase', 'to decline'], ['Rise', 'Fall'], [0, 1]]);
gleich('Quiz ohne richtige Antwort ist Fehler', typeof folgePruefen({ folien: [{ art: 'quiz', text: 'A?', optionen: ['a', 'b'] }] }).fehler[0], 'string');

// ---------- Anhängen, Phase, alte Kopien ----------
const l: Lernstoff = { text: 'Overtourism', hausaufgabe: '', ablauf: '10 Einstieg\n50 Erarbeitung\n10 Einstieg\n20 Sicherung', fragen: [wolke] };
gleich('Phasen aus dem Ablauf, doppelte einmal', phasenNamen(l), ['Einstieg', 'Erarbeitung', 'Sicherung']);
const id0 = e1.mitRunden![0].id;
anhaengen(l, id0, 'Einstieg');
anhaengen(l, id0, 'Einstieg');
gleich('Anhängen einmal', [l.runden, l.rundenPhase], [[id0], { [id0]: 'Einstieg' }]);
const liste = angehaengt(e1, l, '2026-12-17');
gleich('Angehängt: Element + alte Kopie als Folge', liste.map((x) => [x.r.art, x.phase ?? '', !!x.alt]), [['folge', 'Einstieg', false], ['folge', '', true]]);
gleich('Alte Kopie bleibt erhalten', [altFragenAlsFolge(l, 'x')!.folien[0].text, l.fragen!.length], ['Ein Wort zu Overtourism', 1]);
gleich('Anzahl angehängt', anzahlAngehaengt(l), 2);
phaseSetzen(l, id0, 'Sicherung');
gleich('Phase ändern', l.rundenPhase, { [id0]: 'Sicherung' });
phaseSetzen(l, id0, '');
gleich('Phase leeren', l.rundenPhase, undefined);
anhaengen(l, id0, 'Einstieg');
abhaengen(l, id0);
gleich('Abhängen räumt auf', [l.runden, l.rundenPhase], [undefined, undefined]);
gleich('Unbekannte Id wird übersprungen', angehaengt(e1, { runden: ['weg'] }).length, 0);

// ---------- Geplant, Filter, Vorschlag ----------
const k = { id: 'k1', name: '2FOS 25-1 Englisch', klasse: '2FOS 25-1', fach: 'Englisch', schueler: [], lernstoff: {
  '2026-12-10': { text: '', hausaufgabe: '', runden: [e1.mitRunden![1].id] },
  '2026-12-17#2': { text: '', hausaufgabe: '', runden: [id0], rundenPhase: { [id0]: 'Einstieg' } } } } as unknown as Kurs;
const d = { kurse: [k] };
gleich('Geplant ab heute', geplant(d, id0, '2026-12-11').map((x) => [x.datum, x.schluessel, x.phase]), [['2026-12-17', '2026-12-17#2', 'Einstieg']]);
gleich('Vergangenes zählt nicht als geplant', geplant(d, e1.mitRunden![1].id, '2026-12-11').length, 0);
const runden = e1.mitRunden!.map((r, i) => ({ ...r, geaendert: `2026-12-0${i + 1}`, ...(i === 2 ? { fach: 'Englisch' } : {}) }));
gleich('Filter noch nicht geplant', elementeFiltern(d, runden, { ungeplant: true }, '2026-12-11').map((r) => r.titel), ['Rise oder Fall?', 'Ein Wort zu Overtourism']);
gleich('Suche im Fragetext', elementeFiltern(d, runden, { suche: 'overtourism' }).length, 1);
gleich('Filter Fach', elementeFiltern(d, runden, { fach: 'Englisch' }).length, 1);
gleich('Filter Art', elementeFiltern(d, runden, { art: 'quiz' }).length, 0);
gleich('Vorschlag: Fach zuerst', vorschlagen([...runden].reverse(), 'Englisch')[0].titel, 'Rise oder Fall?');

// ---------- Lückentext bis 20 Lücken (18.12.2026) ----------
const luecke = (n: number): MitVorlage => ({ art: 'luecken', text: Array.from({ length: n }, (_, i) => `Wort${i} ___`).join(' '), luecken: Array.from({ length: n }, (_, i) => `l${i}|x${i}`) });
for (const n of [1, 8, 9, 20]) gleich(`Lücken ${n} gültig`, typeof frageGueltig(luecke(n)), 'object');
gleich('Lücken 21 abgelehnt', frageGueltig(luecke(21)), 'Bitte 1 bis 20 Lücken mit je drei Unterstrichen markieren.');
gleich('Lücken 0 abgelehnt', typeof frageGueltig({ art: 'luecken', text: 'ohne', luecken: [] }), 'string');

console.log(`mitvorbereiten: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
