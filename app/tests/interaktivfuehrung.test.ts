// Interaktiver Unterricht geführt (P30): Zähler und nächster Schritt
// Aufruf: npm test
import { readFileSync } from 'node:fs';
import { kommendeMit, fuehrung, stundenZweiWochen } from '../src/lib/interaktivfuehrung.ts';
import type { Lernstoff, MitRunde } from '../src/lib/typen.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}
const jetzt = '2026-12-10T10:00:00.000Z';
const quiz: MitRunde = { id: 'q1', art: 'quiz', titel: 'Linking words', folien: [], erstellt: jetzt, geaendert: jetzt };
const folge: MitRunde = { id: 'f1', art: 'folge', titel: 'Einstieg', folien: [], erstellt: jetzt, geaendert: jetzt };
const e = { mitRunden: [quiz, folge] };
const kurs = (id: string, lernstoff: Record<string, Partial<Lernstoff>>) => ({ id, klasse: id.toUpperCase(), name: id, lernstoff: lernstoff as Record<string, Lernstoff> });
const stunde = (k: ReturnType<typeof kurs>, datum: string, beginn: string, zustand = 'unterricht') => ({ kurs: k, block: { datum, beginn, schluessel: datum, zustand } });

const a = kurs('a', { '2026-12-17': { text: 'Mediation', runden: ['f1', 'q1'], rundenPhase: { q1: 'Abschluss' } }, '2026-12-14': { text: 'Streikrecht' } });
const liste = [
  stunde(a, '2026-12-11', '08:00'),
  stunde(a, '2026-12-11', '10:15'),
  stunde(a, '2026-12-14', '08:00'),
  stunde(a, '2026-12-15', '08:00', 'ausfall'),
  stunde(a, '2026-12-17', '08:00')
];
const k = kommendeMit(e, liste, '2026-12-11', '09:00');
gleich('Vorbeigegangene Stunde heute fällt weg, Ausfall auch', k.map((s) => s.datum + ' ' + s.beginn), ['2026-12-11 10:15', '2026-12-14 08:00', '2026-12-17 08:00']);
gleich('Elemente mit Art und Phase', k[2].elemente, [{ id: 'f1', titel: 'Einstieg', art: 'folge', phase: undefined }, { id: 'q1', titel: 'Linking words', art: 'quiz', phase: 'Abschluss' }]);
gleich('Thema', k[1].thema, 'Streikrecht');
gleich('Stunde ohne Eintrag hat leeres Thema', k[0].thema, '');
gleich('Anzahl begrenzt', kommendeMit(e, liste, '2026-12-01', '00:00', 2).length, 2);

const f = fuehrung(e, k, '2026-12-11');
gleich('Zähler', [f.sammlung, f.stunden, f.mit, f.ohne], [2, 3, 1, 2]);
gleich('Nächste ohne Element', f.naechsteOhne?.datum, '2026-12-11');
gleich('Schritt 2: es fehlt noch etwas', f.schritt, 2);
gleich('Schritt 1: nichts vorbereitet', fuehrung({ mitRunden: [] }, k, '2026-12-11').schritt, 1);
gleich('Schritt 1 auch ohne mitRunden', fuehrung({}, [], '2026-12-11').schritt, 1);
const heuteStunde = kommendeMit(e, [stunde(a, '2026-12-17', '08:00')], '2026-12-17', '07:00');
const fh = fuehrung(e, heuteStunde, '2026-12-17');
gleich('Schritt 3: heute ist etwas bereit', [fh.schritt, fh.heuteBereit?.klasse, fh.naechsteOhne], [3, 'A', undefined]);
const alle = fuehrung(e, kommendeMit(e, [stunde(a, '2026-12-17', '08:00')], '2026-12-11'), '2026-12-11');
gleich('Schritt 4: alles angehängt, nichts heute', [alle.schritt, alle.ohne], [4, 0]);

// Ferien (E273): liegt in dieser und der nächsten Woche kein Unterricht mehr, kommt die erste Unterrichtswoche dazu
const daten = JSON.parse(readFileSync(new URL('../../docs/testfaelle/fantasie-sicherung.json', import.meta.url), 'utf8'));
const kommt = (heute: string) => stundenZweiWochen(daten, daten.kurse, heute).filter((x) => x.block.zustand === 'unterricht' && x.block.datum >= heute).map((x) => x.block.datum);
gleich('Ferien: erste Stunde nach den Ferien', kommt('2026-12-23')[0], '2027-01-04');
gleich('Letzte Tage vor den Ferien ohne Unterricht', kommt('2026-12-22')[0], '2027-01-04');
gleich('Schulzeit: nur diese und nächste Woche', kommt('2026-12-07').every((t) => t <= '2026-12-18'), true);

console.log(fehler ? `${fehler} Fehler, ${ok} ok` : `Interaktiv geführt: ${ok} Prüfungen ok`);
if (fehler) process.exit(1);
