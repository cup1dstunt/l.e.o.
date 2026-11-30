// Prüft die Klausurauswertung (P12, E156): Leistungsspiegel wie auf dem Vordruck, Drittel-Regel, UE als „nicht mitgeschrieben“,
// Vorschlag der drei Arbeiten (gut, durchschnittlich, schwach) und eigene Auswahl. Alle Namen erfunden.
import { klausurErgebnis, vorschlag, auswahl, genehmigungspflichtig, hoechstensAusfaelle, vordruck, kurzText } from '../src/lib/klausur.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

gleich('genau ein Drittel = einreichen', genehmigungspflichtig(3, 9), false);
gleich('mehr als ein Drittel = genehmigen', genehmigungspflichtig(4, 9), true);
gleich('ohne Noten nichts', genehmigungspflichtig(0, 0), false);
gleich('höchstens 7 von 22', hoechstensAusfaelle(22), 7);

const namen: Record<string, string> = { a: 'Ada Fantasia', b: 'Bo Erfunden', c: 'Cem Beispiel', d: 'Dana Probe', e: 'Eli Muster', f: 'Fee Test' };
const n = (sid: string) => namen[sid];
const fos: any = {
  profil: 'FOS', zellen: {
    'k1:a': { wert: 14 }, 'k1:b': { wert: 4 }, 'k1:c': { wert: 8 }, 'k1:d': { wert: 0 },
    'k1:e': { status: 'UE' }, 'k1:f': { status: 'E' }
  }
};
const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
const r = klausurErgebnis(fos, { id: 'k1' }, ids);
gleich('Spalten FOS', r.spalten, [1, 0, 1, 0, 1, 1]);
gleich('bewertet ohne UE', r.bewertet, 4);
gleich('Ausfälle', r.ausfaelle, 2);
gleich('nicht mitgeschrieben E und UE', r.nicht, ['e', 'f']);
gleich('leer', r.leer, ['g']);
gleich('2 von 4 = Genehmigung', r.genehmigung, true);
gleich('unvollständig', r.vollstaendig, false);
gleich('Schnitt', r.schnitt, 6.5);

const v = vorschlag('FOS', r.werte, n);
gleich('Vorschlag FOS', v.map((x) => `${x.art}:${x.sid}`), ['gut:a', 'durchschnittlich:c', 'schwach:d']);
gleich('eigene Auswahl', auswahl('FOS', r.werte, [undefined, 'b'], n).map((x) => x.sid), ['a', 'b', 'd']);
gleich('verschwundene Auswahl fällt auf Vorschlag', auswahl('FOS', r.werte, ['zz'], n).map((x) => x.sid), ['a', 'c', 'd']);
gleich('eine Arbeit', vorschlag('FOS', [{ sid: 'a', wert: 9 }], n).map((x) => x.art), ['gut']);
gleich('zwei Arbeiten', vorschlag('FOS', [{ sid: 'a', wert: 9 }, { sid: 'b', wert: 3 }], n).map((x) => x.art), ['gut', 'schwach']);

const osz: any = { profil: 'OSZ', zellen: { 'k:a': { wert: 1.7 }, 'k:b': { wert: 5 }, 'k:c': { wert: 3 }, 'k:d': { wert: 4 } } };
const o = klausurErgebnis(osz, { id: 'k' }, ['a', 'b', 'c', 'd']);
gleich('Spalten OSZ', o.spalten, [0, 1, 1, 1, 1, 0]);
gleich('OSZ 1 von 4 = einreichen', o.genehmigung, false);
gleich('OSZ vollständig', o.vollstaendig, true);
gleich('Vorschlag OSZ', vorschlag('OSZ', o.werte, n).map((x) => x.sid), ['a', 'c', 'b']);
gleich('Kurztext', kurzText('OSZ', o), '1 von 4 schlechter als 4 · einreichen');

const vd = vordruck({ klasse: '2FOS-X', name: '', fach: 'Mathe' }, { id: 'k1', name: 'Klausur 1', gruppe: 'klausuren', art: 'Klausur', gewicht: 1, datum: '2026-11-12', klausur: { nr: '1', thema: 'Funktionen' } }, r, 'K. Lehrkraft');
gleich('Vordruck Datum/Nr', vd.datumNr, '12.11.2026 · Nr. 1');
gleich('Vordruck nicht', vd.nicht, 2);

console.log(`klausur: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
