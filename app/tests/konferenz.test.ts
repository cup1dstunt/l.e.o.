// Prüft die Konferenzvorbereitung (P4, E144): Klassenübersicht nach Quote, „knapp“, Stunden nach E/UE/offen,
// Monate mit Quote aus WebUntis-Terminen, Wochentag-Muster, Folge am Stück, Verspätungen getrennt. Alle Namen erfunden.
import { konferenzKlasse, konferenzKlassen, konferenzBlatt, laengsteFolge, stundenNachStatus, gehaltenJeMonat, blattText } from '../src/lib/konferenz.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}
const am = (iso: string, zeit = '12:00') => new Date(`${iso}T${zeit}`);
const e: any = { untis: { halbjahrVon: '2026-08-31', halbjahrBis: '2027-07-07', ausfaelle: [] } };

const schueler = [
  { id: 'a', vorname: 'Ada', nachname: 'Fantasia', geburt: '', geschlecht: 'w', mailDienst: '' },
  { id: 'b', vorname: 'Bo', nachname: 'Erfunden', geburt: '', geschlecht: 'm', mailDienst: '' },
  { id: 'c', vorname: 'Cem', nachname: 'Beispiel', geburt: '', geschlecht: 'm', mailDienst: '' }
];
// Montags 2 Std. (08:00–09:30) von September bis Januar laut WebUntis
const termine: string[] = [];
for (let t = new Date('2026-08-31T12:00'); t <= new Date('2027-07-05T12:00'); t.setDate(t.getDate() + 7)) {
  const iso = t.toISOString().slice(0, 10);
  termine.push(`${iso}|08:00|09:30`);
}
const kurs: any = {
  id: 'k', name: '2FOS-X Mathe', fach: 'Mathe', klasse: '2FOS-X', raum: '1', profil: 'FOS',
  schueler: ['a', 'b', 'c'],
  leistungen: [
    { id: 'k1', name: 'Klausur 1', art: 'Klausur', gruppe: 'klausuren', gewicht: 1, datum: '2026-10-01' },
    { id: 't1', name: 'Test 1', art: 'Test', gruppe: 'sl', gewicht: 1, datum: '2026-11-01' },
    { id: 'm1', name: 'Okt', art: 'Monatsnote', gruppe: 'mitarbeit', gewicht: 1, monat: '2026-10' }
  ],
  gewichte: { klausuren: 0.5, sonstige: 0.5, mitarbeit: 1, sl: 1 },
  zellen: { 'k1:a': { wert: 6 }, 'k1:b': { wert: 10 }, 'k1:c': { wert: 12 }, 't1:a': { wert: 5, stern: 'Mappe fehlt' }, 'm1:a': { wert: 7 } },
  endnoten: { b: 10 }, stundenGehalten: 0, lernstoff: {}, uebergang: null, untisStunden: termine,
  sitzplan: { vorlage: 'reihen', spalten: 1, reihen: 1, tische: [true], belegung: {} }
};
// a: vier Montage am Stück im Oktober (5., 12., 19., 26.) plus 9.11., 16.11. → 12 Std.
const f = (id: string, sid: string, datum: string, status: string, quelle?: string) => ({ id, kursId: 'k', schuelerId: sid, datum, stunden: 2, status, ...(quelle ? { quelle } : {}) });
const d: any = {
  schueler, kurse: [kurs], mitarbeit: [
    { id: 'm1', kursId: 'k', schuelerId: 'a', zeit: '2026-10-05T08:30:00Z', stufe: 4, bausteine: [] },
    { id: 'm2', kursId: 'k', schuelerId: 'a', zeit: '2026-11-09T08:30:00Z', stufe: 2, bausteine: [] }
  ],
  verspaetungen: [
    { id: 'v1', kursId: 'k', schuelerId: 'a', datum: '2026-09-07', ankunft: '08:10', minuten: 10 },
    { id: 'v2', kursId: 'k', schuelerId: 'a', datum: '2026-09-14', ankunft: '08:05', minuten: 5 },
    { id: 'v3', kursId: 'k', schuelerId: 'a', datum: '2026-09-21', ankunft: '08:15', minuten: 15 },
    { id: 'v4', kursId: 'k', schuelerId: 'a', datum: '2026-06-01', ankunft: '08:15', minuten: 15 } // altes Schuljahr
  ],
  notizen: [
    { id: 'n1', schuelerId: 'a', datum: '2026-10-20', text: 'Attest liegt vor.' },
    { id: 'n2', schuelerId: 'a', datum: '2026-05-20', text: 'altes Schuljahr' }
  ],
  nachschreiben: [], termine: [], material: [], stundenplan: [{ kursId: 'k', tag: 1, beginn: '08:00', ende: '09:30' }],
  fehlzeiten: [
    f('f1', 'a', '2026-10-05', 'E', 'untis'), f('f2', 'a', '2026-10-12', 'E', 'untis'), f('f3', 'a', '2026-10-19', 'E', 'untis'),
    f('f4', 'a', '2026-10-26', 'UE', 'untis'), f('f5', 'a', '2026-11-09', 'UE', 'untis'), f('f6', 'a', '2026-11-16', 'offen'),
    f('f7', 'b', '2026-10-05', 'E', 'untis'), f('f8', 'b', '2026-11-02', 'E', 'untis'), f('f9', 'b', '2026-11-23', 'E', 'untis'),
    f('f10', 'b', '2026-11-30', 'E', 'untis')
  ],
  einstellungen: e
};
const jetzt = am('2026-12-01');

// Bis 30.11. gehalten: Montage 31.8. … 30.11. = 14 Termine = 28 Std.
const kk = konferenzKlasse(d, kurs, jetzt);
gleich('Regel FOS', kk.regel, true);
gleich('sortiert nach Quote', kk.zeilen.map((z) => z.s.id), ['a', 'b', 'c']);
gleich('a Quote', [kk.zeilen[0].fz.stunden, kk.zeilen[0].fz.basis.gehalten], [12, 28]);
gleich('a Stunden nach Status', kk.zeilen[0].std, { E: 6, UE: 4, offen: 2 });
gleich('a über 30 %', kk.zeilen[0].lage, 'drueber');
gleich('b knapp (8/28 ≈ 29 %)', kk.zeilen[1].lage, 'knapp');
gleich('c ohne', kk.zeilen[2].lage, '');
gleich('Zähler', [kk.drueber, kk.knapp, kk.offenTage], [1, 1, 1]);
gleich('Verspätungen nur Halbjahr', kk.zeilen[0].versp, { anzahl: 3, minuten: 30 });
gleich('Endnote b', kk.zeilen[1].endnote, 10);

// OSZ-Klasse ohne KA zählt nicht als Konferenzklasse
const osz = { ...kurs, id: 'o', klasse: 'IT26-X', profil: 'OSZ', schueler: ['c'] };
gleich('nur FOS/KA', konferenzKlassen({ ...d, kurse: [kurs, osz] }, jetzt).map((k) => k.kurs.id), ['k']);
gleich('KA zählt', konferenzKlassen({ ...d, kurse: [{ ...osz, klasse: 'KA26-1' }] }, jetzt).map((k) => k.kurs.id), ['o']);
gleich('umgestellt', konferenzKlassen({ ...d, kurse: [{ ...kurs, konferenz: false }] }, jetzt).length, 0);

// ---------- Blatt ----------
const b = konferenzBlatt(d, kurs, 'a', jetzt)!;
gleich('Blatt Raum', b.raum.id, '2026-1');
gleich('Tage älteste zuerst', b.tage.map((x) => x.datum).slice(0, 2), ['2026-10-05', '2026-10-12']);
gleich('Monate', b.monate.map((m) => m.name), ['Aug 26', 'Sep 26', 'Okt 26', 'Nov 26', 'Dez 26']);
const okt = b.monate.find((m) => m.monat === '2026-10')!;
gleich('Oktober', [okt.E, okt.UE, okt.offen, okt.tage, okt.gehalten, okt.quote], [6, 2, 0, 4, 8, 1]);
const sep = b.monate.find((m) => m.monat === '2026-09')!;
gleich('September Verspätungen', [sep.verspaetet, sep.minuten, sep.quote], [3, 30, 0]);
gleich('Wochentage', b.wochentage.map((w) => w.tage), [6, 0, 0, 0, 0]);
gleich('Muster', b.muster, [
  '6 von 6 Fehltagen an einem Montag.',
  '3 von 3 Verspätungen an einem Montag.',
  '4 Unterrichtstage am Stück gefehlt (05.10. bis 26.10.).',
  '2 Fehlstunden noch ohne E/UE (in WebUntis klären).',
  'Im Okt 100 % gefehlt.'
]);
gleich('Leistungen ohne Monatsnoten', b.leistungen.map((l) => [l.name, l.anzeige, l.stern ?? '']), [['Klausur 1', '6', ''], ['Test 1', '5', 'Mappe fehlt']]);
gleich('Klassenschnitt Klausur', b.leistungen[0].schnitt, 28 / 3);
gleich('mündlich je Monat', b.muendlich.filter((m) => m.anzahl).map((m) => [m.name, m.schnitt]), [['Okt 26', 4], ['Nov 26', 2]]);
gleich('Notizen nur Halbjahr', b.notizen.map((n) => n.id), ['n1']);
gleich('Blatt fremder Schüler', konferenzBlatt(d, kurs, 'x', jetzt), null);
gleich('Text', blattText(b, true).split('\n').slice(0, 3), [
  'Ada Fantasia · 2FOS-X · Mathe · 1. Hj. 2026/27',
  'Fehlzeiten: 43 % (12 von 28 Std.), davon E 6, UE 4, offen 2 Std.',
  'Verspätungen (zählen nicht): 3×, 30 Min.'
]);

// ---------- Einzelteile ----------
gleich('Stunden nach Status', stundenNachStatus([{ status: 'E', stunden: 2 }, { status: 'offen', stunden: 1 }]), { E: 2, UE: 0, offen: 1 });
const raum = b.raum;
gleich('Folge mit Lücke', laengsteFolge(['2026-10-05', '2026-10-19'], kurs, raum).n, 1);
gleich('Folge ohne WebUntis nach Stundenplan', laengsteFolge(['2026-10-05', '2026-10-12', '2026-10-19'], { ...kurs, untisStunden: undefined }, raum, d.stundenplan), { n: 3, von: '2026-10-05', bis: '2026-10-19' });
gleich('Folge ohne Plan: Werktage', laengsteFolge(['2026-10-09', '2026-10-12'], { ...kurs, untisStunden: undefined }, raum).n, 2);
gleich('Ausfall zählt nicht als gehalten', gehaltenJeMonat({ ...d, einstellungen: { untis: { ...e.untis, ausfaelle: ['k|2026-10-05|08:00'] } } }, kurs, raum, jetzt).get('2026-10'), 6);
gleich('ohne Termine keine Monatsquote', konferenzBlatt(d, { ...kurs, untisStunden: undefined, stundenGehalten: 20 }, 'a', jetzt)!.monate[2].quote, undefined);

console.log(`konferenz: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
