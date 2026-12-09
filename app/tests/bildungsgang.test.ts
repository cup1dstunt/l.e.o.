// Prüft KA-Klassen mit Doppelqualifikation (E213): Schlüssel je Fach, stilles Angleichen nur ohne Noten,
// FHR-Rechnung als Notenschnitt ohne Prozente. Aufruf: npm test. Alle Namen erfunden.
import { fristProfil, istKA, kaFosFach, profilVorschlag, kaWahlOffen, kaNotenProfil, kaSchluesselAngleichen, hatNoten, schluesselText, zeugnisInNoten, endProfil, npTendenz } from '../src/lib/bildungsgang.ts';
import { profilAus } from '../src/lib/untisimport.ts';
import { rechne, bestanden, SKALA } from '../src/lib/rechnen.ts';
import { einzelRechnen } from '../src/lib/einzel.ts';
import { mitKonferenz } from '../src/lib/halbjahr.ts';
import { FRIST_TAGE } from '../src/lib/nachschreiben.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

// ---------- Erkennen ----------
gleich('KA-Klassen', ['KA25i', 'ka 25m', ' KA24', 'KBM 25-2', '2FOS 25-1', 'BKA1'].map(istKA), [true, true, true, false, false, false]);
gleich('FHR-Fächer lang', ['Englisch', 'Deutsch / Kommunikation', 'Mathematik', 'Mathe', 'Wirtschafts- und Sozialkunde', 'WLSK'].map(kaFosFach), [true, true, true, true, true, true]);
gleich('FHR-Fächer kurz', ['E', 'D', 'M', 'En', 'De', 'Ma', 'wlsk'].map(kaFosFach), [true, true, true, true, true, true, true]);
gleich('keine FHR-Fächer', ['LF1', ' LF2', 'Biologie', 'Sport', 'BWL', 'Rechnungswesen', ''].map(kaFosFach), [false, false, false, false, false, false, false]);
gleich('Vorschlag KA Englisch: Punkte', profilVorschlag('KA25i', 'Englisch'), 'FOS');
gleich('Vorschlag KA Lernfeld', profilVorschlag('KA25i', 'LF3'), 'OSZ');
gleich('Vorschlag FOS bleibt FOS', profilVorschlag('2FOS 25-1', 'Englisch'), 'FOS');
gleich('Vorschlag duale Klasse Englisch', profilVorschlag('KBM 25-2', 'Englisch'), 'OSZ');
gleich('WebUntis: neue KA-Klasse je Fach', [profilAus('KA25m', 'Mathematik'), profilAus('KA25m', 'LF1'), profilAus('2FOS 25-1')], ['FOS', 'OSZ', 'FOS']);
gleich('Noten statt Punkte: FHR-Fach Notenschnitt, Lernfeld OSZ', [kaNotenProfil('Englisch'), kaNotenProfil('LF1')], ['FHR', 'OSZ']);

// ---------- Wahl und Angleichen ----------
const leer = (): any => ({ klasse: 'KA25i', fach: 'Englisch', profil: 'OSZ', zellen: {}, endnoten: {} });
let k = leer();
gleich('KA ohne eigene Wahl: Notenbuch fragt', kaWahlOffen(k), true);
gleich('ohne Noten: still auf Punkte', [kaSchluesselAngleichen(k), k.profil], [true, 'FOS']);
gleich('Frage bleibt, bis gewählt', kaWahlOffen(k), true);
k = leer(); k.zellen = { 'l1:a': { wert: 2 } };
gleich('mit Noten: nichts still ändern', [hatNoten(k), kaSchluesselAngleichen(k), k.profil], [true, false, 'OSZ']);
k = leer(); k.zellen = { 'l1:a': { status: 'E' } };
gleich('nur Status zählt nicht als Note', hatNoten(k), false);
k = leer(); k.profil = 'FHR'; k.profilFest = true;
gleich('selbst gewählt: keine Frage, kein Angleichen', [kaWahlOffen(k), kaSchluesselAngleichen(k), k.profil], [false, false, 'FHR']);
k = { ...leer(), fach: 'LF2', profil: 'FOS' };
gleich('Lernfeld ohne Wahl zurück auf OSZ', [kaSchluesselAngleichen(k), k.profil], [true, 'OSZ']);
k = { ...leer(), klasse: 'KBM 25-2', profil: 'FOS' };
gleich('nur KA-Klassen', [kaWahlOffen(k), kaSchluesselAngleichen(k)], [false, false]);
gleich('Kurztext', [schluesselText({ klasse: 'KA25i', fach: 'Englisch', profil: 'FOS' }), schluesselText({ klasse: 'KA25i', fach: 'Englisch', profil: 'FHR' }), schluesselText({ klasse: 'KA25i', fach: 'LF1', profil: 'OSZ' }), schluesselText({ klasse: '2FOS 25-1', fach: 'E', profil: 'FOS' })], ['KA · Punkte, Zeugnis 1–6', 'KA · Noten (FHR-Fach)', 'KA · OSZ', 'FOS']);

// ---------- Halbjahresnote in KA immer 1–6 ----------
gleich('Zeugnis in Noten', [zeugnisInNoten({ klasse: 'KA25i', profil: 'FOS' }), zeugnisInNoten({ klasse: '2FOS 25-1', profil: 'FOS' }), zeugnisInNoten({ klasse: 'KBM', profil: 'OSZ' })], [true, false, true]);
gleich('Endnote-Profil', [endProfil({ klasse: 'KA25i', profil: 'FOS' }), endProfil({ klasse: '2FOS', profil: 'FOS' }), endProfil({ klasse: 'KA25i', profil: 'FHR' })], ['OSZ', 'FOS', 'FHR']);
gleich('Tendenz: 9 P oben in 3 → Tendenz 2', [npTendenz(9, 9.1).note, npTendenz(9, 9.1).tendenz], [3, 2]);
gleich('Tendenz: 7 P unten in 3 → Tendenz 4', [npTendenz(7, 6.9).note, npTendenz(7, 6.9).tendenz], [3, 4]);
gleich('Tendenz: 8 P Mitte', [npTendenz(8, 8).note, npTendenz(8, 8).tendenz], [3, null]);
gleich('Tendenz: 15 P = 1 ohne besser', [npTendenz(15, 15).note, npTendenz(15, 15).tendenz], [1, null]);
gleich('Tendenz: 13 P unten in 1 → 2', npTendenz(13, 12.9).tendenz, 2);
gleich('Tendenz: 0 P = 6', [npTendenz(0, 0).note, npTendenz(0, 0).tendenz], [6, null]);
gleich('Tendenz Text', npTendenz(9, 9).text, '9 P = Note 3 (Stufe 7–9 P, oben in der Stufe, Tendenz 2)');

// KA mit Punkten: Rechnung wie FOS, Vorschlag als Note 1–6
const kp: any = {
  id: 'kp', klasse: 'KA25i', fach: 'Englisch', profil: 'FOS', schueler: ['a'],
  leistungen: [{ id: 'k1', name: 'Klausur 1', gruppe: 'klausuren', art: 'Klausur', gewicht: 1 }, { id: 't', name: 'Test', gruppe: 'sl', art: 'Test', gewicht: 1 }],
  zellen: { 'k1:a': { wert: 10 }, 't:a': { wert: 8 } },
  gewichte: { klausuren: 0.5, sonstige: 0.5, mitarbeit: 0.5, sl: 0.5 }, endnoten: {}
};
const ep = rechne(kp, 'a');
gleich('KA Punkte: Gesamt 9 P, Vorschlag Note 3', [ep.gesamt, ep.vorschlag], [9, [3]]);
gleich('KA Punkte: Rechenweg nennt die Note', ep.weg.some((w) => w.startsWith('KA-Klasse: Halbjahresnote')), true);
kp.klasse = '2FOS 25-1';
gleich('FOS-Klasse: Vorschlag bleibt Punkte', rechne(kp, 'a').vorschlag, [9]);

// ---------- FHR rechnen: Notenschnitt ohne Prozente ----------
const kurs: any = {
  id: 'k', klasse: 'KA25i', fach: 'Englisch', profil: 'FHR', schueler: ['a', 'b', 'c'],
  leistungen: [
    { id: 'k1', name: 'Klausur 1', gruppe: 'klausuren', art: 'Klausur', gewicht: 1 },
    { id: 'k2', name: 'Klausur 2', gruppe: 'klausuren', art: 'Klausur', gewicht: 1 },
    { id: 'm', name: 'Mündlich', gruppe: 'mitarbeit', art: 'Monatsnote', gewicht: 1 },
    { id: 't', name: 'Test', gruppe: 'sl', art: 'Test', gewicht: 1 }
  ],
  zellen: {
    // a: Klausuren 2 und 3 (Ø 2,5), mündlich 2, Test 3 (72 % getippt, Note 2 → Prozent zählt nicht)
    'k1:a': { wert: 2 }, 'k2:a': { wert: 3 }, 'm:a': { wert: 2 }, 't:a': { wert: 2, prozent: 72 },
    // b: Klausuren 1 und 2 → 1,5; AT 2 → Gesamt 1,75
    'k1:b': { wert: 1 }, 'k2:b': { wert: 2 }, 'm:b': { wert: 2 }, 't:b': { wert: 2 },
    // c: UE zählt als 6
    'k1:c': { status: 'UE' }, 'k2:c': { wert: 4 }, 'm:c': { wert: 3 }
  },
  gewichte: { klausuren: 0.5, sonstige: 0.5, mitarbeit: 0.5, sl: 0.5 }, endnoten: {}
};
const ea = rechne(kurs, 'a');
gleich('FHR a: Klausur-Ø ohne Rundung', ea.klausuren, 2.5);
gleich('FHR a: Gesamt 2,25 → Vorschlag 2', [ea.gesamt, ea.vorschlag], [2.25, [2]]);
gleich('FHR a: keine Prozente', ea.prozent, undefined);
const eb = rechne(kurs, 'b');
gleich('FHR b: 1,75 → Vorschlag 2', [eb.gesamt, eb.vorschlag], [1.75, [2]]);
const ec = rechne(kurs, 'c');
gleich('FHR c: UE = 6, Klausuren 5, AT 3 → 4,0', [ec.klausuren, ec.gesamt, ec.vorschlag], [5, 4, [4]]);
kurs.zellen['t:b'] = { wert: 1 }; kurs.zellen['m:b'] = { wert: 1 };
const eb2 = rechne(kurs, 'b');
gleich('FHR b: genau 1,25 → 1', eb2.vorschlag, [1]);
kurs.zellen['k2:b'] = { wert: 1 }; kurs.zellen['m:b'] = { wert: 3 }; kurs.zellen['t:b'] = { wert: 3 };
const eb3 = rechne(kurs, 'b');
gleich('FHR b: genau 2,0 aus 1 und 3', eb3.vorschlag, [2]);
kurs.zellen['m:b'] = { wert: 2 }; kurs.zellen['t:b'] = { wert: 2 };
kurs.zellen['k1:b'] = { wert: 2 }; kurs.zellen['k2:b'] = { wert: 3 }; kurs.zellen['m:b'] = { wert: 3 }; kurs.zellen['t:b'] = { wert: 2 };
const eb4 = rechne(kurs, 'b');
gleich('FHR b: genau 2,5 → du entscheidest (2 oder 3)', [eb4.gesamt, eb4.vorschlag], [2.5, [2, 3]]);
gleich('FHR Rechenweg nennt den Weg', eb4.weg.some((w) => w.startsWith('FHR-Fach (KA)')), true);
gleich('FHR Skala und Grenze', [SKALA.FHR.werte, bestanden('FHR', 4), bestanden('FHR', 4.46), bestanden('FHR', 4.5), bestanden('FHR', 4.51), bestanden('FHR', 5)], [[1, 2, 3, 4, 5, 6], true, true, true, false, false]);

// Sammelspalte: Notenschnitt ohne Prozent
const z: any = { eintraege: [{ wert: 2 }, { wert: 3 }, { wert: 3 }] };
einzelRechnen('FHR', z);
gleich('FHR Sammelspalte', [z.wert, z.prozent], [2.67, undefined]);

// Konferenz und Frist
gleich('Konferenz auch im FHR-Fach', mitKonferenz({ profil: 'FHR', klasse: 'KA25i', name: 'KA25i Englisch' }), true);
gleich('Frist KA immer 14 Tage, FOS 3', [FRIST_TAGE[fristProfil({ klasse: 'KA25i', profil: 'FOS' })], FRIST_TAGE[fristProfil({ klasse: 'KA25i', profil: 'FHR' })], FRIST_TAGE[fristProfil({ klasse: '2FOS', profil: 'FOS' })]], [14, 14, 3]);

console.log(`bildungsgang: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
