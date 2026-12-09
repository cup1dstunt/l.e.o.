// Prüft KA-Klassen mit Doppelqualifikation (E212): Schlüssel je Fach, stilles Angleichen nur ohne Noten,
// FHR-Rechnung als Notenschnitt ohne Prozente. Aufruf: npm test. Alle Namen erfunden.
import { istKA, kaFosFach, profilVorschlag, kaVorschlagOffen, kaSchluesselAngleichen, hatNoten, schluesselText } from '../src/lib/bildungsgang.ts';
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
gleich('Vorschlag KA Englisch', profilVorschlag('KA25i', 'Englisch'), 'FHR');
gleich('Vorschlag KA Lernfeld', profilVorschlag('KA25i', 'LF3'), 'OSZ');
gleich('Vorschlag FOS bleibt FOS', profilVorschlag('2FOS 25-1', 'Englisch'), 'FOS');
gleich('Vorschlag duale Klasse Englisch', profilVorschlag('KBM 25-2', 'Englisch'), 'OSZ');
gleich('WebUntis: neue KA-Klasse je Fach', [profilAus('KA25m', 'Mathematik'), profilAus('KA25m', 'LF1'), profilAus('2FOS 25-1')], ['FHR', 'OSZ', 'FOS']);

// ---------- Angleichen ----------
const leer = (): any => ({ klasse: 'KA25i', fach: 'Englisch', profil: 'OSZ', zellen: {}, endnoten: {} });
let k = leer();
gleich('Vorschlag offen', kaVorschlagOffen(k), 'FHR');
gleich('ohne Noten: still angleichen', [kaSchluesselAngleichen(k), k.profil], [true, 'FHR']);
gleich('danach nichts mehr offen', kaVorschlagOffen(k), null);
k = leer(); k.zellen = { 'l1:a': { wert: 2 } };
gleich('mit Noten: nichts still ändern', [hatNoten(k), kaSchluesselAngleichen(k), k.profil, kaVorschlagOffen(k)], [true, false, 'OSZ', 'FHR']);
k = leer(); k.zellen = { 'l1:a': { status: 'E' } };
gleich('nur Status zählt nicht als Note', hatNoten(k), false);
k = leer(); k.profilFest = true;
gleich('selbst gewählt: kein Vorschlag, kein Angleichen', [kaVorschlagOffen(k), kaSchluesselAngleichen(k), k.profil], [null, false, 'OSZ']);
k = { ...leer(), fach: 'LF2', profil: 'FHR' };
gleich('Lernfeld zurück auf OSZ', [kaSchluesselAngleichen(k), k.profil], [true, 'OSZ']);
k = { ...leer(), klasse: 'KBM 25-2', profil: 'FOS' };
gleich('nur KA-Klassen werden angeglichen', [kaVorschlagOffen(k), kaSchluesselAngleichen(k)], [null, false]);
gleich('Kurztext', [schluesselText({ klasse: 'KA25i', fach: 'Englisch', profil: 'FHR' }), schluesselText({ klasse: 'KA25i', fach: 'LF1', profil: 'OSZ' }), schluesselText({ klasse: '2FOS 25-1', fach: 'E', profil: 'FOS' })], ['KA · FHR-Fach', 'KA · OSZ', 'FOS']);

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
gleich('Frist FHR wie Berufsfachschule bisher', FRIST_TAGE.FHR, 14);

console.log(`bildungsgang: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
