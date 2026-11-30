// Prüft das Halbjahresende (E143): Halbjahre aus dem WebUntis-Schuljahr, Notenschluss, „Eindeutige übernehmen“,
// N-Hinweis (30 %, nur FOS/KA), Zeugnisliste zum Kopieren, Halbjahreswechsel mit Archiv. Aufruf: npm test. Alle Namen erfunden.
import { halbjahrRaum, laufenderRaum, naechsterRaum, fehlzeitenVon } from '../src/lib/hilfen.ts';
import {
  abschlussRaum, klassenSchluss, eindeutigeUebernehmen, zeugnisZeilen, zeugnisText, halbjahrAbschliessen, archivAlsKurs,
  mitKonferenz, wechselVorschlag, kannWiederOeffnen, wiederOeffnen, notenschlussHinweis, aktiveKurse, startLeistungen
} from '../src/lib/halbjahr.ts';
import { rechne } from '../src/lib/rechnen.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}
const am = (iso: string, zeit = '12:00') => new Date(`${iso}T${zeit}`);

// ---------- Halbjahre ----------
const e: any = { untis: { halbjahrVon: '2026-08-31', halbjahrBis: '2027-07-07' } };
gleich('1. Hj', halbjahrRaum({ einstellungen: e } as any, '2026-11-30'), { id: '2026-1', nr: 1, name: '1. Hj. 2026/27', von: '2026-08-31', bis: '2027-01-31' });
gleich('2. Hj', halbjahrRaum({ einstellungen: e } as any, '2027-02-01'), { id: '2026-2', nr: 2, name: '2. Hj. 2026/27', von: '2027-02-01', bis: '2027-07-07' });
gleich('eigene Grenze', halbjahrRaum({ einstellungen: { ...e, halbjahrGrenze: '2027-01-30' } } as any, '2027-01-30').id, '2026-2');
gleich('ohne WebUntis', halbjahrRaum({ einstellungen: {} } as any, '2027-09-10').name, '1. Hj. 2027/28');
gleich('nach dem 2. Hj kommt das neue Schuljahr', naechsterRaum({ einstellungen: e } as any, halbjahrRaum({ einstellungen: e } as any, '2027-03-01')).id, '2027-1');
gleich('abgeschlossen vor dem Stichtag: nächstes gilt', laufenderRaum({ einstellungen: e } as any, { halbjahre: [{ id: '2026-1' }] } as any, am('2027-01-29')).id, '2026-2');

// ---------- Klasse ----------
const schueler = [
  { id: 'a', vorname: 'Ada', nachname: 'Fantasia', geburt: '', geschlecht: 'w', mailDienst: '' },
  { id: 'b', vorname: 'Bo', nachname: 'Erfunden', geburt: '', geschlecht: 'm', mailDienst: '' },
  { id: 'c', vorname: 'Cem', nachname: 'Beispiel', geburt: '', geschlecht: 'm', mailDienst: '' },
  { id: 'd', vorname: 'Dana', nachname: 'Ausgedacht', geburt: '', geschlecht: 'd', mailDienst: '' }
];
function klasse(profil: 'FOS' | 'OSZ'): any {
  return {
    id: 'k', name: 'FOS Fantasie Mathe', fach: 'Mathe', klasse: profil === 'FOS' ? '2FOS-X' : 'IT26-X', raum: '1', profil,
    schueler: ['a', 'b', 'c', 'd'],
    leistungen: [
      { id: 'k1', name: 'Klausur 1', art: 'Klausur', gruppe: 'klausuren', gewicht: 1, datum: '2026-10-01' },
      { id: 'm1', name: 'Okt', art: 'Monatsnote', gruppe: 'mitarbeit', gewicht: 1, monat: '2026-10' },
      { id: 't1', name: 'Test 1', art: 'Test', gruppe: 'sl', gewicht: 1, datum: '2026-11-01' }
    ],
    gewichte: { klausuren: 0.5, sonstige: 0.5, mitarbeit: 1, sl: 1 },
    zellen: {}, endnoten: {}, stundenGehalten: 20, lernstoff: {}, uebergang: null,
    sitzplan: { vorlage: 'reihen', spalten: 1, reihen: 1, tische: [true], belegung: {} },
    untisStunden: ['2026-09-02|08:00|09:30', '2027-02-03|08:00|09:30'],
    projekte: [{ id: 'p', titel: 'Podcast', leistungId: 't1', gruppen: [] }]
  };
}
const fos = klasse('FOS');
const z = (k: any, l: string, s: string, wert: number | string) => (k.zellen[`${l}:${s}`] = typeof wert === 'number' ? { wert } : { status: wert });
// a: eindeutig 10; b: Nachschreiben offen; c: Vorbehalt; d: Test leer
for (const s of ['a', 'b', 'c', 'd']) { z(fos, 'm1', s, 10); }
z(fos, 'k1', 'a', 10); z(fos, 't1', 'a', 10);
z(fos, 'k1', 'b', 'E'); z(fos, 't1', 'b', 9);
z(fos, 'k1', 'c', 8); z(fos, 't1', 'c', 8); fos.zellen['t1:c'].stern = 'wenn Mappe kommt, 9';
z(fos, 'k1', 'd', 4);
const d: any = {
  schueler, kurse: [fos], mitarbeit: [], verspaetungen: [], notizen: [], nachschreiben: [], termine: [], material: [], stundenplan: [],
  fehlzeiten: [
    // d fehlt 8 von 20 Stunden (40 %), davon entschuldigt: zählt trotzdem (E62); Verspätungen stehen nicht hier (E95)
    { id: 'f1', kursId: 'k', schuelerId: 'd', datum: '2026-10-05', stunden: 4, status: 'E' },
    { id: 'f2', kursId: 'k', schuelerId: 'd', datum: '2026-10-12', stunden: 4, status: 'UE' },
    // aus dem letzten Schuljahr: zählt nicht
    { id: 'f3', kursId: 'k', schuelerId: 'a', datum: '2026-06-01', stunden: 9, status: 'UE' }
  ],
  einstellungen: { ...e, notenschluss: '2027-01-15' }
};
// Ohne echte Termine im Halbjahr zählt stundenGehalten als Nenner: Termine entfernen
const termine = fos.untisStunden;
delete fos.untisStunden;
const jetzt = am('2027-01-08');
gleich('Fehlzeiten nur aktuelles Halbjahr', fehlzeitenVon(d, 'k', 'a', jetzt).stunden, 0);

const ks = klassenSchluss(d, fos, jetzt);
const zeile = (id: string) => ks.zeilen.find((x) => x.s.id === id)!;
gleich('Raum', ks.raum.id, '2026-1');
gleich('sortiert nach Nachname', ks.zeilen.map((x) => x.s.id), ['d', 'c', 'b', 'a']);
gleich('a eindeutig', [zeile('a').eindeutig, zeile('a').vorschlag], [true, [10]]);
gleich('b Nachschreiben', [zeile('b').eindeutig, zeile('b').offen.some((t) => t.startsWith('Nachschreiben offen'))], [false, true]);
gleich('c Vorbehalt', [zeile('c').eindeutig, zeile('c').sterne.length], [false, 1]);
gleich('d leer', zeile('d').leer, ['Test 1']);
gleich('d über 30 % (FOS)', [zeile('d').fz.quote, zeile('d').fz.hoch], [0.4, true]);
gleich('Zähler', [ks.festgelegt, ks.eindeutigOffen, ks.klaeren, ks.nachschreiben, ks.hoch, ks.fertig], [0, 1, 3, 1, 1, false]);

const gesetzt = eindeutigeUebernehmen(fos, ks.zeilen);
gleich('nur eindeutige übernommen', [gesetzt, fos.endnoten], [['a'], { a: 10 }]);
fos.endnoten.c = 7; fos.endnoten.d = 6;
gleich('Rechnung geändert erkannt', klassenSchluss(d, fos, jetzt).zeilen.find((x) => x.s.id === 'c')!.geaendert, true);

// N-Hinweis: OSZ ohne Konferenz, KA-Klasse mit, umstellbar
gleich('Konferenz FOS', mitKonferenz(fos), true);
gleich('Konferenz OSZ', mitKonferenz({ profil: 'OSZ', klasse: 'IT26-X', name: '' }), false);
gleich('Konferenz KA', mitKonferenz({ profil: 'OSZ', klasse: 'KA26-1', name: '' }), true);
gleich('Konferenz eingestellt', mitKonferenz({ profil: 'FOS', klasse: '2FOS', name: '', konferenz: false }), false);

// ---------- Zeugnisliste ----------
fos.nVermerk = { d: true };
const zl = zeugnisZeilen(d, fos, undefined, 'nachname', jetzt);
gleich('Zeugnis Noten', zl.map((x) => x.note), ['N', '7', '', '10']);
gleich('Zeugnis Hinweis offen', zl[2].hinweis, 'noch nicht festgelegt (Vorschlag 10)');
gleich('Zeugnis Hinweis N', zl[0].hinweis, 'N laut Konferenz, Note wäre 6');
gleich('nur Noten', zeugnisText(zl, 'noten', true), 'N\n7\n\n10');
gleich('Tabelle Kopf', zeugnisText(zl, 'alle', true).split('\n')[0], 'Nr.\tNachname\tVorname\tPunkte\tFehlzeiten\tHinweis');
gleich('Tabelle Zeile', zeugnisText(zl, 'alle', true).split('\n')[4], '4\tFantasia\tAda\t10\t0 %\t');
gleich('nach Vorname', zeugnisZeilen(d, fos, undefined, 'vorname', jetzt).map((x) => x.vorname), ['Ada', 'Bo', 'Cem', 'Dana']);
delete fos.nVermerk;
const zl2 = zeugnisZeilen(d, fos, undefined, 'nachname', jetzt);
gleich('Hinweis 30 %', zl2[0].hinweis, 'über 30 % Fehlzeiten, N möglich (Konferenz)');
fos.nVermerk = { d: true };

// ---------- Halbjahreswechsel ----------
gleich('Vorschlag weiter (Stunden im 2. Hj)', wechselVorschlag(d, { ...fos, untisStunden: termine }, ks.raum), 'weiter');
gleich('Vorschlag beenden (keine Stunden)', wechselVorschlag(d, { ...fos, untisStunden: ['2026-09-02|08:00|09:30'] }, ks.raum), 'beenden');
gleich('abschlussRaum Anfang Februar: noch das 1.', abschlussRaum(d, fos, am('2027-02-03')).id, '2026-1');
let n = 0;
const id = () => `n${++n}`;
const vorher = JSON.stringify(fos.zellen);
const archiv = halbjahrAbschliessen(d, fos, ks.raum, 'weiter', id, am('2027-01-29'));
gleich('Archiv', [archiv.id, archiv.name, archiv.endnoten, archiv.nVermerk, JSON.stringify(archiv.zellen) === vorher], ['2026-1', '1. Hj. 2026/27', { a: 10, c: 7, d: 6 }, { d: true }, true]);
gleich('Archiv Fehlzeiten', archiv.fehl!.d.stunden, 8);
gleich('neues Notenbuch leer', [Object.keys(fos.zellen).length, Object.keys(fos.endnoten).length, fos.nVermerk], [0, 0, undefined]);
gleich('neue Spalten', fos.leistungen.map((l: any) => l.name), ['Klausur 1', 'Klausur 2', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul']);
gleich('Projekt abgeschlossen', fos.projekte[0].abgeschlossen, true);
gleich('Klasse aktiv', aktiveKurse(d).length, 1);
gleich('laufendes Halbjahr jetzt das 2.', laufenderRaum(d, fos, am('2027-01-29')).id, '2026-2');
gleich('Vorhalbjahr in der Zeile', klassenSchluss(d, fos, am('2027-03-01')).zeilen.find((x) => x.s.id === 'a')!.vorher, { name: '1. Hj. 2026/27', note: 10, n: false });
// Rechnen im Archiv: gleiche Note wie vorher
gleich('Archiv rechnet', rechne(archivAlsKurs(fos, archiv), 'a').gesamt, 10);
gleich('Zeugnisliste aus dem Archiv', zeugnisZeilen(d, fos, archiv).map((x) => x.note), ['N', '7', '', '10']);
gleich('Archiv-Quote', zeugnisZeilen(d, fos, archiv)[0].quote, 0.4);
// Wieder öffnen, solange nichts Neues eingetragen ist
gleich('kann wieder öffnen', kannWiederOeffnen(fos), true);
wiederOeffnen(fos);
gleich('wieder offen', [fos.halbjahre.length, fos.endnoten.a, fos.leistungen.length], [0, 10, 3]);
// Beenden
halbjahrAbschliessen(d, fos, ks.raum, 'beenden', id, am('2027-01-29'));
gleich('beendet', [!!fos.archiviert, aktiveKurse(d).length], [true, 0]);
// Ohne Monatsnoten keine Monatsspalten
gleich('ohne Monatsnoten', startLeistungen({ leistungen: [] } as any, ks.raum, id).length, 2);

// ---------- Hinweis auf Heute ----------
const d2: any = { ...d, kurse: [klasse('OSZ')], einstellungen: { ...e, notenschluss: '2027-01-15' } };
gleich('Hinweis 7 Tage vorher', notenschlussHinweis(d2, am('2027-01-08')), { tage: 7, offen: 1, klassen: 1 });
gleich('kein Hinweis 30 Tage vorher', notenschlussHinweis(d2, am('2026-12-16')), null);

console.log(`Halbjahresende: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
