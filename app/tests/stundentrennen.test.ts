// Prüft E208: zwei Stunden derselben Klasse am selben Tag sind getrennt planbar (Thema, Hausaufgabe, Stand).
// Alte Einträge (je Tag) bleiben bei der ersten Stunde. Aufruf: npm test
import { bloecke, semesterPlan, blockAm, blockZu, schluesselAm } from '../src/lib/semester.ts';
import { stundeSchluessel, datumVon, stundeNr, datumWt } from '../src/lib/hilfen.ts';
import { letzteStunde, standSetzen, verlauf, faelligeMerker, merkerDazu, tageZwischen } from '../src/lib/stand.ts';
import { formatStaende } from '../src/lib/klausurplan.ts';
import { materialListe } from '../src/lib/material.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

// Schlüssel
gleich('erste Stunde = Datum', stundeSchluessel('2027-01-07', 1), '2027-01-07');
gleich('zweite Stunde', stundeSchluessel('2027-01-07', 2), '2027-01-07#2');
gleich('Datum aus Schlüssel', datumVon('2027-01-07#2'), '2027-01-07');
gleich('Nummer', [stundeNr('2027-01-07'), stundeNr('2027-01-07#3')], [1, 3]);
gleich('Sortierung nach Zeit', ['2027-01-08', '2027-01-07#2', '2027-01-07'].sort(), ['2027-01-07', '2027-01-07#2', '2027-01-08']);
gleich('Anzeige mit Schlüssel', datumWt('2027-01-07#2'), datumWt('2027-01-07'));
gleich('Tage zwischen mit Schlüssel', tageZwischen('2027-01-07#2', '2027-01-14'), 7);

// Donnerstag 10:00–11:30 und 13:45–15:15 (wie im Screenshot): zwei Blöcke, jeder mit eigenem Schlüssel
const kurs: any = { id: 'k', klasse: 'FOS', fach: 'Englisch', leistungen: [], reihen: [{ id: 'r', titel: 'Unit 3', bloecke: 3 }],
  lernstoff: { '2027-01-07': { text: 'Alt: Vokabeln', hausaufgabe: 'S. 12' } }, uebergang: null, merker: [] };
const d: any = {
  kurse: [kurs],
  stundenplan: [
    { kursId: 'k', tag: 4, beginn: '10:00', ende: '10:45' }, { kursId: 'k', tag: 4, beginn: '10:45', ende: '11:30' },
    { kursId: 'k', tag: 4, beginn: '13:45', ende: '14:30' }, { kursId: 'k', tag: 4, beginn: '14:30', ende: '15:15' }
  ],
  einstellungen: { untis: { halbjahrVon: '2026-08-31', halbjahrBis: '2027-07-07' }, ferien: [] },
  termine: [], nachschreiben: [], material: []
};
const b = bloecke(d, kurs, '2027-01-07', '2027-01-08');
gleich('zwei Blöcke am Donnerstag', b.map((x) => `${x.beginn}-${x.ende}`), ['10:00-11:30', '13:45-15:15']);
gleich('Schlüssel je Block', b.map((x) => x.schluessel), ['2027-01-07', '2027-01-07#2']);
gleich('Blockzählung unverändert: zwei Blöcke je Donnerstag', semesterPlan(d, kurs, { nr: 2, name: '', von: '2027-01-07', bis: '2027-01-14' } as any, '2027-01-01').unterricht, 4);
const plan = semesterPlan(d, kurs, { nr: 2, name: '', von: '2027-01-07', bis: '2027-01-14' } as any, '2027-01-01');
gleich('Reihe läuft über beide Blöcke', plan.bloecke.map((x) => x.nr ?? 0), [1, 2, 3, 0]);

// Live-Stunde findet die richtige Stunde über die Uhrzeit
gleich('10:00 → erste', schluesselAm(d, kurs, '2027-01-07', '10:00'), '2027-01-07');
gleich('10:45 (zweite Hälfte) → erste', schluesselAm(d, kurs, '2027-01-07', '10:45'), '2027-01-07');
gleich('13:45 → zweite', schluesselAm(d, kurs, '2027-01-07', '13:45'), '2027-01-07#2');
gleich('14:30 → zweite', schluesselAm(d, kurs, '2027-01-07', '14:30'), '2027-01-07#2');
gleich('ohne Uhrzeit → erste', schluesselAm(d, kurs, '2027-01-07'), '2027-01-07');
gleich('Tag mit einer Stunde → Datum', schluesselAm(d, kurs, '2027-01-08', '10:00'), '2027-01-08');
gleich('blockAm mit Beginn', blockAm(d, kurs, '2027-01-07', '2027-01-07', '14:30')?.beginn, '13:45');
gleich('blockAm ohne Beginn = erster', blockAm(d, kurs, '2027-01-07')?.beginn, '10:00');
gleich('blockZu', blockZu(d, kurs, '2027-01-07#2')?.beginn, '13:45');

// Alte Daten bleiben bei der ersten Stunde, die zweite ist leer und eigenständig
gleich('alter Eintrag bei Stunde 1', kurs.lernstoff[b[0].schluessel].text, 'Alt: Vokabeln');
gleich('Stunde 2 leer', kurs.lernstoff[b[1].schluessel], undefined);
kurs.lernstoff['2027-01-07#2'] = { text: 'Hörverstehen', hausaufgabe: '' };

// Stand: die zweite Stunde sieht den Stand der ersten, die nächste Woche den der zweiten
standSetzen(kurs, '2027-01-07', 'Vokabeln fertig');
gleich('2. Stunde startet mit Stand der 1.', letzteStunde(kurs, '2027-01-07#2')?.stand, 'Vokabeln fertig');
gleich('… und ihrer Hausaufgabe', letzteStunde(kurs, '2027-01-07#2')?.hausaufgabe, 'S. 12');
standSetzen(kurs, '2027-01-07#2', 'Hörtext 1 bis Minute 3');
gleich('eigener Stand der 2. Stunde', [kurs.lernstoff['2027-01-07'].stand, kurs.lernstoff['2027-01-07#2'].stand], ['Vokabeln fertig', 'Hörtext 1 bis Minute 3']);
gleich('nächste Woche: Stand der 2. Stunde', letzteStunde(kurs, '2027-01-14')?.stand, 'Hörtext 1 bis Minute 3');
gleich('übergang ist der neueste', kurs.uebergang, { text: 'Hörtext 1 bis Minute 3', datum: '2027-01-07#2' });
gleich('Verlauf getrennt', verlauf(kurs, [], '2027-01-14').map((x) => [x.datum, x.thema]), [['2027-01-07#2', 'Hörverstehen'], ['2027-01-07', 'Alt: Vokabeln']]);

// Merker aus der ersten Stunde erscheinen in der zweiten
merkerDazu(kurs, 'Kopien', 'm1', '2027-01-07');
gleich('Merker in 2. Stunde fällig', faelligeMerker(kurs, '2027-01-07#2').map((m) => m.text), ['Kopien']);
gleich('Merker nicht in derselben Stunde', faelligeMerker(kurs, '2027-01-07').length, 0);

// Formate: zweite Stunde heute zählt als geübt, Datum ohne #
kurs.lernstoff['2027-01-07#2'].formate = ['med'];
gleich('Format mit Schlüssel', formatStaende([{ id: 'med', name: 'Mediation', fach: 'Englisch' } as any], kurs, '2027-01-07').map((s) => [s.eingefuehrt, s.geuebt]), [['2027-01-07', 1]]);

// Dateiablage je Stunde
const mat: any[] = [
  { id: 'a', kursId: 'k', ort: 'stunde', datum: '2027-01-07', titel: 'AB Vokabeln' },
  { id: 'b', kursId: 'k', ort: 'stunde', datum: '2027-01-07#2', titel: 'Hörtext' }
];
gleich('Material 1. Stunde', materialListe(mat, 'k', '2027-01-07').map((m) => m.titel), ['AB Vokabeln']);
gleich('Material 2. Stunde', materialListe(mat, 'k', '2027-01-07#2').map((m) => m.titel), ['Hörtext']);

console.log(`stundentrennen: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
