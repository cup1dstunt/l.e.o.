// Sortier- und Filterlogik im Notenbuch
// Aufruf: npm test
import { schuelerFiltern, schuelerSortieren } from '../src/lib/notenbuchFilter.ts';
import type { Kurs, Leistung, Schueler } from '../src/lib/typen.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

const s = (id: string, vorname: string, nachname: string): Schueler =>
  ({ id, vorname, nachname, geschlecht: 'd', geburt: '', mailDienst: '' });

const sus = [s('a', 'Zoe', 'Alpha'), s('b', 'Max', 'Beta'), s('c', 'Anna', 'Gamma')];
const spalten: Leistung[] = [
  { id: 'l1', name: '1. Klausur', art: 'Klausur', gruppe: 'klausuren', datum: '2026-10-01', gewicht: 1 },
  { id: 'l2', name: 'Test', art: 'Test', gruppe: 'sl', datum: '2026-10-10', gewicht: 1 }
];

const kursFos: Pick<Kurs, 'profil' | 'leistungen' | 'zellen'> = {
  profil: 'FOS',
  leistungen: spalten,
  zellen: {
    'l1:a': { wert: 3 },
    'l2:a': { wert: 4, stern: 'nachfragen' },
    'l1:b': { wert: 12 },
    'l2:b': { wert: 10 },
    'l1:c': { wert: 8 } // l2:c fehlt
  }
};
const ergFos = { a: { gesamt: 3.5 }, b: { gesamt: 11 }, c: { gesamt: 8 } };

// Filtern FOS
gleich('Filter alle', schuelerFiltern(sus, kursFos, ergFos, spalten, 'alle').map((x) => x.id), ['a', 'b', 'c']);
gleich('Filter unter Grenze (FOS < 5)', schuelerFiltern(sus, kursFos, ergFos, spalten, 'unter_grenze').map((x) => x.id), ['a']);
gleich('Filter mit Vorbehalt ★', schuelerFiltern(sus, kursFos, ergFos, spalten, 'vorbehalt').map((x) => x.id), ['a']);
gleich('Filter fehlende Werte', schuelerFiltern(sus, kursFos, ergFos, spalten, 'fehlend').map((x) => x.id), ['c']);

// Sortieren FOS (größer = besser)
gleich('Sortiert nach Name', schuelerSortieren(sus, kursFos, ergFos, 'name').map((x) => x.id), ['a', 'b', 'c']);
gleich('FOS schlechteste zuerst', schuelerSortieren(sus, kursFos, ergFos, 'gesamt_schlecht').map((x) => x.id), ['a', 'c', 'b']);
gleich('FOS beste zuerst', schuelerSortieren(sus, kursFos, ergFos, 'gesamt_gut').map((x) => x.id), ['b', 'c', 'a']);
gleich('FOS nach Spalte l1 (beste zuerst)', schuelerSortieren(sus, kursFos, ergFos, 'spalte:l1').map((x) => x.id), ['b', 'c', 'a']);

// Sortieren OSZ/FHR (1-6, kleiner = besser)
const kursOsz: Pick<Kurs, 'profil' | 'leistungen' | 'zellen'> = {
  profil: 'OSZ',
  leistungen: spalten,
  zellen: { 'l1:a': { wert: 5 }, 'l1:b': { wert: 1 }, 'l1:c': { wert: 3 } }
};
const ergOsz = { a: { gesamt: 5 }, b: { gesamt: 1 }, c: { gesamt: 3 } };
gleich('OSZ unter Grenze (> 4)', schuelerFiltern(sus, kursOsz, ergOsz, spalten, 'unter_grenze').map((x) => x.id), ['a']);
gleich('OSZ schlechteste zuerst', schuelerSortieren(sus, kursOsz, ergOsz, 'gesamt_schlecht').map((x) => x.id), ['a', 'c', 'b']);
gleich('OSZ beste zuerst', schuelerSortieren(sus, kursOsz, ergOsz, 'gesamt_gut').map((x) => x.id), ['b', 'c', 'a']);
gleich('OSZ nach Spalte l1 (beste zuerst)', schuelerSortieren(sus, kursOsz, ergOsz, 'spalte:l1').map((x) => x.id), ['b', 'c', 'a']);

// Fehlende Werte landen beim Sortieren am Ende
const ergMitNull = { a: { gesamt: 4 }, b: { gesamt: null }, c: { gesamt: 10 } };
gleich('null am Ende bei Sortierung', schuelerSortieren(sus, kursFos, ergMitNull, 'gesamt_gut').map((x) => x.id), ['c', 'a', 'b']);

console.log(`notenbuchFilter: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
