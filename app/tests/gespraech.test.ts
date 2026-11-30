// Prüft Gespräche und Ausdrucke (P13, E157): Notenstand nur eigene Werte, Mail-Entwurf, häufige Bausteine, Gesprächsnotiz. Namen erfunden.
import { notenstand, notenstandMail, haeufigeBausteine, gespraechsNotiz, zahlText, noteText, fruehereGespraeche } from '../src/lib/gespraech.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}
const kurs: any = {
  id: 'k', name: '2FOS-X Mathe', fach: 'Mathe', klasse: '2FOS-X', profil: 'FOS', schueler: ['a', 'b'],
  gewichte: { klausuren: 0.5, sonstige: 0.5, mitarbeit: 0.5, sl: 0.5 },
  leistungen: [
    { id: 'k1', name: 'Klausur 1', art: 'Klausur', gruppe: 'klausuren', gewicht: 1, datum: '2026-10-01' },
    { id: 't1', name: 'Test 1', art: 'Test', gruppe: 'sl', gewicht: 1, datum: '2026-11-01' },
    { id: 'k2', name: 'Klausur 2', art: 'Klausur', gruppe: 'klausuren', gewicht: 1, datum: '2026-12-10' },
    { id: 'm1', name: 'Okt', art: 'Monatsnote', gruppe: 'mitarbeit', gewicht: 1, monat: '2026-10' }
  ],
  zellen: { 'k1:a': { wert: 9 }, 't1:a': { status: 'E' }, 'm1:a': { wert: 11 }, 'k1:b': { wert: 2 } },
  endnoten: {}
};
const ns = notenstand(kurs, 'a');
gleich('Klausuren nur eigene', ns.klausuren.map((p) => p.anzeige), ['9']);
gleich('E bleibt E', ns.tests.map((p) => p.anzeige), ['E']);
gleich('Monat', ns.muendlichMonate.map((p) => p.anzeige), ['11']);
gleich('zahlText FOS', zahlText(9.6, true), '10');
gleich('zahlText OSZ', zahlText(2.25, false), '2,3');
gleich('noteText vorläufig', noteText(ns, true).vorlaeufig, true);
const s: any = { id: 'a', vorname: 'Ada', nachname: 'Fantasia' };
const m = notenstandMail(kurs, s, ns, true, 'K. Lehrkraft');
gleich('Betreff', m.betreff, 'Notenstand Mathe 2FOS-X');
gleich('Anrede', m.text.startsWith('Hallo Ada,'), true);
gleich('kein anderer Wert', m.text.includes(': 2'), false);
gleich('Gesamt drin', m.text.includes('Vorläufige Gesamtnote:'), true);
gleich('ohne Gesamt', notenstandMail(kurs, s, ns, false).text.includes('Gesamtnote'), false);
gleich('keine doppelten Leerzeilen', m.text.includes('\n\n\n'), false);
gleich('Endnote', noteText({ ...ns, endnote: 10 }, true), { text: '10', vorlaeufig: false });

const ma: any[] = [
  { kursId: 'k', schuelerId: 'a', zeit: '2026-10-02T09:00', stufe: 2, bausteine: ['arbeitet konzentriert', 'meldet sich oft'] },
  { kursId: 'k', schuelerId: 'a', zeit: '2026-10-09T09:00', stufe: 1, bausteine: ['meldet sich oft'] },
  { kursId: 'k', schuelerId: 'b', zeit: '2026-10-09T09:00', stufe: 5, bausteine: ['meldet sich oft'] },
  { kursId: 'k', schuelerId: 'a', zeit: '2025-10-09T09:00', stufe: 5, bausteine: ['alt'] }
];
gleich('häufige Bausteine', haeufigeBausteine(ma, 'k', 'a', '2026-08-01', '2027-01-31'), [{ text: 'meldet sich oft', anzahl: 2, stufe: 2 }, { text: 'arbeitet konzentriert', anzahl: 1, stufe: 2 }]);
gleich('Notiz', gespraechsNotiz(kurs, 'Mutter', 'Vokabeln täglich'), 'Gespräch (Mathe, mit Mutter): Vokabeln täglich');
gleich('Notiz leer', gespraechsNotiz(kurs, '', ''), 'Gespräch (Mathe) geführt.');
gleich('frühere', fruehereGespraeche({ notizen: [{ id: '1', schuelerId: 'a', datum: '2026-11-01', text: 'Gespräch (Mathe) geführt.' }, { id: '2', schuelerId: 'a', datum: '2026-11-02', text: 'anderes' }] } as any, 'a').length, 1);

console.log(`gespraech: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
