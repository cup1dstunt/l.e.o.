// Prüft die Schul-Excel (P3, E170): Vorlage erkennen, Zeilen 4–43 den Schülern zuordnen, Blatt und Halbjahr raten,
// Notenspalte mit „min.70%“ bilden. Aufbau wie die Notentabellen der Schule (FOS/OSZ/Assistenten). Alle Namen erfunden.
import { schulExcelLesen, wahlBilden, excelSpalte, excelSpaltenText, zuordnen, hjRaten, blattRaten, erlaubt, zielZelle, ohneExcel } from '../src/lib/schulexcel.ts';
import type { Blatt, Mappe, Wert } from '../src/lib/xlsx.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}
const blatt = (name: string, z: Record<string, Wert>): Blatt => ({ name, zellen: new Map(Object.entries(z)), zeilen: 60, spalten: 30 });
const fachblatt = (name: string) => blatt(name, { B2: 'Name', C2: 'Vorname', D3: 'Note', E3: 'min.70%' });

function mappe(art: 'A' | 'F' | 'X', wochen: number[]): Mappe {
  const tafel: Record<string, Wert> = { D29: art, B47: 2, C51: 'Fantasie-Bildungsgang', B5: 'Deutsch', C5: 'Deutsch / Kommunikation', B6: 'WiSo', C6: 'Wirtschafts- und Sozialkunde', B7: 'LF1', C7: 'Lernfeld 1' };
  ['F', 'H', 'J', 'L', 'N', 'P'].forEach((s, i) => { tafel[`${s}3`] = wochen[i] ?? 0; });
  return {
    blaetter: [
      blatt('Namen', {
        B4: 'Ausgedacht', C4: 'Dana', B5: 'Beispiel', C5: 'Cem', B6: 'Erfunden', C6: 'Bo Luca', B7: 'Fantasía', C7: 'Ada',
        B8: 'Weggang', C8: 'Wim', J8: 'x'
      }),
      fachblatt('Deutsch'), fachblatt('WiSo'), fachblatt(' LF1'), blatt('1. Hj', {}), blatt('Stundentafel', tafel)
    ]
  };
}

// ---------- Vorlage erkennen ----------
gleich('fremde Datei', 'fehler' in schulExcelLesen({ blaetter: [blatt('Tabelle1', {})] }), true);
const x = schulExcelLesen(mappe('X', [10, 10, 10, 10, 20, 0]));
if ('fehler' in x) throw new Error(x.fehler);
gleich('Bildungsgang dual', x.bildungsgang, 'X');
gleich('Bezeichnung aus Tafel-Nr.', x.bezeichnung, 'Fantasie-Bildungsgang');
gleich('Fächer mit Leerzeichen im Blattnamen', x.faecher.map((f) => f.blatt), ['Deutsch', 'WiSo', ' LF1']);
gleich('Halbjahre aus den Wochen', x.halbjahre, 5);
gleich('belegte Zeilen', x.zeilen.map((z) => z.zeile), [4, 5, 6, 7, 8]);
gleich('Abbrecher erkannt', x.zeilen.find((z) => z.zeile === 8)?.weg, true);

// ---------- Zuordnung ----------
const schueler = [
  { id: 'a', vorname: 'Ada', nachname: 'Fantasia' }, // Akzent fehlt in L.E.O.
  { id: 'b', vorname: 'Bo', nachname: 'Erfunden' }, // zweiter Vorname fehlt
  { id: 'c', vorname: 'Cem', nachname: 'Beispiel' },
  { id: 'd', vorname: 'Dana', nachname: 'Ausgedacht' },
  { id: 'e', vorname: 'Eva', nachname: 'Neuzugang' } // steht nicht in der Excel
];
const zu = zuordnen(x.zeilen, schueler);
gleich('Zuordnung', [...zu.entries()].sort((p, q) => p[0] - q[0]), [[4, 'd'], [5, 'c'], [6, 'b'], [7, 'a']]);
gleich('türkisches ı', zuordnen([{ zeile: 4, nachname: 'Aydin', vorname: 'Leyla', weg: false }], [{ id: 'l', vorname: 'Leyla', nachname: 'Aydın' }]).get(4), 'l');
gleich('gleicher Nachname, zwei Schüler: nicht raten', [...zuordnen([{ zeile: 4, nachname: 'Muster', vorname: 'Xaver', weg: false }], [{ id: '1', vorname: 'Anna', nachname: 'Muster' }, { id: '2', vorname: 'Ben', nachname: 'Muster' }]).keys()], []);

// ---------- Blatt und Halbjahr ----------
gleich('Blatt nach Kürzel', blattRaten(x.faecher, 'WiSo'), 'WiSo');
gleich('Blatt nach Zeugnisname', blattRaten(x.faecher, 'Deutsch / Kommunikation'), 'Deutsch');
gleich('Blatt Lernfeld', blattRaten(x.faecher, 'LF1'), ' LF1');
gleich('Hj Dezember im ersten Jahr', hjRaten('ITS26-2', 6, new Date('2026-12-01T12:00')), 1);
gleich('Hj März im ersten Jahr', hjRaten('ITS26-2', 6, new Date('2027-03-01T12:00')), 2);
gleich('Hj zweites Jahr', hjRaten('AM25-Bl', 5, new Date('2026-12-01T12:00')), 3);
gleich('Hj FOS mit Ziffer vorn', hjRaten('2FOS26-2', 4, new Date('2026-12-01T12:00')), 1);
gleich('Hj begrenzt', hjRaten('KA20-1', 2, new Date('2026-12-01T12:00')), 2);
gleich('Hj ohne Jahr', hjRaten('WiKo', 6), 1);
gleich('Zielzellen', [1, 2, 3, 6].map(zielZelle), ['D4', 'F4', 'H4', 'N4']);

// ---------- Werte ----------
gleich('OSZ erlaubt', ['1', '6', '0', '7', 'N', 'oB', '--', ''].map((n) => erlaubt(n, 'X')), [true, true, false, false, true, true, true, true]);
gleich('FOS erlaubt', ['0', '15', '16'].map((n) => erlaubt(n, 'F')), [true, true, false]);

// ---------- Notenspalte ----------
const w = wahlBilden(x, 'IT26-X.xlsm', { fach: 'WiSo', klasse: 'IT26-X', name: 'IT26-X WiSo' }, schueler, undefined, new Date('2026-12-01T12:00'));
gleich('Wahl Blatt/Hj', [w.blatt, w.hj], ['WiSo', 1]);
gleich('fremde Zeilen', w.fremd, [{ zeile: 8, name: 'Weggang, Wim', weg: true }]);
gleich('ohne Excel', ohneExcel(w, schueler.map((s) => s.id)), ['e']);
const noten = new Map([['a', { note: '2', n: false }], ['b', { note: '5', n: true }], ['c', { note: '', n: false }], ['d', { note: '9', n: false }], ['e', { note: '1', n: false }]]);
const sp = excelSpalte(w, noten, (id) => id);
gleich('Spalte bis letzte belegte Zeile', sp.map((z) => z.zeile), [4, 5, 6, 7, 8]);
gleich('Hinweise', sp.map((z) => z.hinweis), ['„9“ passt nicht zur Tabelle', 'Endnote fehlt', '', '', 'verlassen (laut Excel)']);
gleich('Text Note + min.70%', excelSpaltenText(sp), '\t\n\t\n5\tN\n2\t\n\t');
// vorige Wahl bleibt beim Neueinlesen
const w2 = wahlBilden(x, 'neu.xlsm', { fach: 'WiSo', klasse: 'IT26-X', name: '' }, schueler, { ...w, blatt: ' LF1', hj: 3 });
gleich('vorige Wahl bleibt', [w2.blatt, w2.hj, w2.datei], [' LF1', 3, 'neu.xlsm']);

// ---------- FOS ----------
const f = schulExcelLesen(mappe('F', [20, 20, 20, 20]));
if (!('fehler' in f)) {
  const wf = wahlBilden(f, 'FOS.xlsm', { fach: 'Deutsch', klasse: '2FOS26-2', name: '' }, schueler, undefined, new Date('2026-12-01T12:00'));
  gleich('FOS: 9 Punkte passen', excelSpalte(wf, noten, (id) => id)[0].note, '9');
  gleich('FOS Halbjahre', wf.halbjahre, 4);
}

console.log(`schulexcel: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
