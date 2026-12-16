// QA-1 DeepSeek: Notenberechnung, Profile, Gewichte, Nachschreiben und Klausurauswertung (reine Rechenproben).
// Aufruf: TZ=Europe/Berlin node --experimental-strip-types docs/qa/deepseek/probe-noten.mts
import { uhr, uhrEin, uhrAus, pruefer } from './qa.ts';
import {
  rechne, rechneAngenommen, noetigeNote, monatsVorschlag, warnungen, kaufm, bestanden, mittel,
  notenschnittZuProzent, prozentZuOszNote, zellWert, zellSchluessel, abrunden, prozentAusPunkten,
  type Ergebnis, SKALA
} from '../../../app/src/lib/rechnen.ts';
import { klausurErgebnis, genehmigungspflichtig, hoechstensAusfaelle, vorschlag, kurzText } from '../../../app/src/lib/klausur.ts';
import {
  nachschreibLage, dochAnwesend, dochNichtAnwesend, terminSicht, statusAmTag,
  fristBis, fristAbgelaufen, mailFuer, VORLAGEN_STANDARD, quotenStufe, FRIST_TAGE, fallSchluessel
} from '../../../app/src/lib/nachschreiben.ts';
import { fehlzeitenVon, stundenbasis } from '../../../app/src/lib/hilfen.ts';
import type { Daten, Kurs, Leistung, Zelle, Profil } from '../../../app/src/lib/typen.ts';

const L = (id: string, gruppe: Leistung['gruppe'], gewicht = 1, name = id, datum?: string): Leistung =>
  ({ id, name, art: id, gruppe, gewicht, ...(datum ? { datum } : {}) });
const K = (profil: Profil, leistungen: Leistung[], zellen: Record<string, Zelle>, extra: Partial<Kurs> = {}): Kurs => ({
  id: 'k1', name: 'Testkurs', fach: 'Englisch', klasse: profil === 'FOS' ? 'FOS 26-1' : 'BFS 26-1',
  profil, schueler: ['s1', 's2', 's3', 's4', 's5'],
  leistungen, gewichte: { klausuren: 0.5, sonstige: 0.5, mitarbeit: 0.6, sl: 0.4 },
  zellen, endnoten: {}, stundenGehalten: 0, lernstoff: {}, uebergang: null, ...extra
} as Kurs);
const z = (lid: string, sid: string, wert?: number, extra: Partial<Zelle> = {}): [string, Zelle] =>
  [zellSchluessel(lid, sid), { ...(wert !== undefined ? { wert } : {}), ...extra }];

const p = pruefer('Noten');
uhrEin();
try {
  // ---------- FOS: handgerechnetes Beispiel ----------
  // K1=8, K2=6 -> Ø 7; M1=9, M2=8 -> Ø 8,5 -> 9; T1=5, T2=6 -> Ø 5,5 -> 6
  // AT = 9*0,6 + 6*0,4 = 5,4 + 2,4 = 7,8 -> 8; Gesamt = 7*0,5 + 8*0,5 = 7,5 -> 8
  const fosLeistungen = [L('k1', 'klausuren'), L('k2', 'klausuren'), L('m1', 'mitarbeit'), L('m2', 'mitarbeit'), L('t1', 'sl'), L('t2', 'sl')];
  const fosZellen = Object.fromEntries([
    z('k1', 's1', 8), z('k2', 's1', 6), z('m1', 's1', 9), z('m2', 's1', 8), z('t1', 's1', 5), z('t2', 's1', 6)
  ]);
  const fos = K('FOS', fosLeistungen, fosZellen);
  const rf = rechne(fos, 's1');
  p.gleich('FOS Handbeispiel: Rohwerte, gerundete Stufen und Gesamt', [rf.klausuren, rf.mitarbeit, rf.sl, rf.sonstige, rf.gesamt, rf.gesamtExakt, rf.vorschlag, rf.schritte.map((s) => s.wert)], [7, 8.5, 5.5, 7.8, 8, 7.15, [8], [7, 9, 6, 8, 8]]);
  p.gleich('FOS Handbeispiel: Rechenweg', [rf.weg[0], rf.weg[1], rf.weg[2], rf.weg[3], rf.weg[4]], [
    'Klausuren: 7,00 → 7', 'Mündliche Leistungen: 8,50 → 9', 'Tests und Sonstiges: 5,50 → 6',
    'AT = mündlich × 0.6 + Tests × 0.4: 7,80 → 8', 'Gesamt = Klausuren 50 % + AT 50 %: 7,50 → 8'
  ]);
  p.gleich('FOS: Weg enthält keinen fremden FHR/KA-Hinweis', rf.weg.some((t) => /FHR|KA/.test(t)), false);
  p.gleich('FOS: Warnungen bei bestandenem Schnitt', warnungen(fos, rf), []);
  // Tatsächliche Null zählt, leere Zelle fällt samt Gewicht aus dem Nenner
  const fosNull = K('FOS', fosLeistungen, Object.fromEntries([
    z('k1', 's1', 0), z('k2', 's1'), z('m1', 's1', 10), z('t1', 's1', 10)
  ]));
  const r0 = rechne(fosNull, 's1');
  // kaRoh = (0 + 10)/2 = 5; k2 leer mit Gewicht 1 fällt aus Nenner -> K1=0 und K2 fehlt => warte: gruppenPosten nimmt beide, k2 wert null fällt raus -> kaRoh=0!
  // maRoh = 10; slRoh = 10 -> sonstRoh = 10; gesRoh = 0*0,5 + 10*0,5 = 5 -> 5
  p.gleich('FOS Null und leer: Null zählt, leer fällt heraus', [r0.klausuren, r0.mitarbeit, r0.sl, r0.gesamt, r0.fehlend], [0, 10, 10, 5, 3]);
  p.gleich('FOS Null in Zelle ist nicht leer', zellWert('FOS', { wert: 0 }), 0);
  // UE zählt in FOS als 0 Punkte, E und offen werden übersprungen
  const fosUe = K('FOS', fosLeistungen, Object.fromEntries([
    z('k1', 's1', 8), z('k2', 's1', undefined, { status: 'UE' }), z('m1', 's1', 8), z('t1', 's1', undefined, { status: 'E' })
  ]));
  const ru = rechne(fosUe, 's1');
  p.gleich('FOS UE wird 0, E wird übersprungen', [ru.klausuren, ru.mitarbeit, ru.sl, ru.fehlend, ru.nachschreiben], [4, 8, null, 2, ['t1']]);
  // Nachträglich geänderte Ergebnisse
  const fosGeaendert = structuredClone(fos);
  fosGeaendert.zellen[zellSchluessel('k2', 's1')] = { wert: 10 };
  p.gleich('FOS nachträglich geändert: K2 6 -> 10', [rf.gesamt, rechne(fosGeaendert, 's1').gesamt], [8, 9]);
  // Nachschreiben: E in K2, nach Eintragen der Note zählt sie
  const fosE = structuredClone(fos);
  fosE.zellen[zellSchluessel('k2', 's1')] = { status: 'E' };
  const rE = rechne(fosE, 's1');
  p.gleich('FOS Nachschreiben offen: K2 zählt nicht, erscheint in nachschreiben', [rE.klausuren, rE.gesamt, rE.nachschreiben], [8, 8, ['k2']]);
  fosE.zellen[zellSchluessel('k2', 's1')] = { wert: 10, status: undefined };
  p.gleich('FOS nach Nachschreiben: Note zählt', rechne(fosE, 's1').klausuren, 9);
  // Was-wäre-wenn
  p.gleich('FOS noetigeNote', [noetigeNote(fosE, 's1', 'k1', 10), noetigeNote(fosE, 's1', 'k1', 15)], [11, 'unmoeglich']);
  const fosNoetig = K('FOS', [L('k1', 'klausuren'), L('m1', 'mitarbeit')], Object.fromEntries([z('k1', 's1', 8), z('m1', 's1', 8)]));
  p.gleich('FOS noetigeNote Ziel 9', noetigeNote(fosNoetig, 's1', 'k1', 9), 9);
  // Angenommen
  p.gleich('FOS rechneAngenommen', rechneAngenommen(fosNoetig, 's1', { k1: 10 }).gesamt, 9);

  // ---------- OSZ: handgerechnetes Beispiel ----------
  // K1 72 %, K2 Note 2 (77 %) -> Ø 74,5 -> 74 %; T1 Note 3 (62 %) -> 62 %
  // M1 Note 2, M2 Note 3 -> Notenschnitt 2,5 -> 70 %
  // AT = 70*0,6 + 62*0,4 = 42 + 24,8 = 66,8 -> 66 %; Gesamt = 74*0,5 + 66*0,5 = 70 -> 70 % -> Note 2
  const oszLeistungen = [L('k1', 'klausuren'), L('k2', 'klausuren'), L('m1', 'mitarbeit'), L('m2', 'mitarbeit'), L('t1', 'sl')];
  const oszZellen = Object.fromEntries([
    z('k1', 's1', undefined, { prozent: 72, wert: 3 }), z('k2', 's1', 2), z('m1', 's1', 2), z('m2', 's1', 3), z('t1', 's1', 3)
  ]);
  const osz = K('OSZ', oszLeistungen, oszZellen);
  const ro = rechne(osz, 's1');
  p.gleich('OSZ Handbeispiel: Prozente und Gesamtnote', [ro.prozent?.klausuren, ro.prozent?.sl, ro.prozent?.mitarbeit, ro.prozent?.sonstige, ro.prozent?.gesamt, ro.gesamt, ro.vorschlag], [74, 62, 70, 66, 70, 2, [2]]);
  p.gleich('OSZ Schwellen', [prozentZuOszNote(0), prozentZuOszNote(44), prozentZuOszNote(45), prozentZuOszNote(54), prozentZuOszNote(55), prozentZuOszNote(69), prozentZuOszNote(70), prozentZuOszNote(84), prozentZuOszNote(85), prozentZuOszNote(100)], [6, 5, 4, 4, 3, 3, 2, 2, 1, 1]);
  p.gleich('OSZ Notenschnitt-Anker', [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6].map((n) => notenschnittZuProzent(n)), [92, 85, 77, 70, 62, 55, 50, 45, 27, 9, 4]);
  p.gleich('OSZ abrunden und Prozent aus Punkten', [abrunden(74.99), abrunden(70), prozentAusPunkten(34, 40), prozentAusPunkten(0, 40)], [74, 70, 85, 0]);
  // Null-Prozent bleibt echte Null, leere Zelle fällt heraus
  const oszNull = K('OSZ', oszLeistungen, Object.fromEntries([
    z('k1', 's1', undefined, { prozent: 0 }), z('k2', 's1', undefined, { prozent: 100 }), z('m1', 's1', 1), z('t1', 's1', 1)
  ]));
  const ro0 = rechne(oszNull, 's1');
  p.gleich('OSZ 0 % zählt, 100 % zählt, leere Leistung fehlt', [ro0.prozent?.klausuren, ro0.prozent?.mitarbeit, ro0.prozent?.sl, ro0.fehlend], [50, 92, 92, 1]);
  // Nur Noten ohne Prozente: Mitte der Notenstufe; UE = 0 %
  const oszNote = K('OSZ', [L('k1', 'klausuren'), L('m1', 'mitarbeit'), L('t1', 'sl')], Object.fromEntries([z('k1', 's1', 1), z('m1', 's1', undefined, { status: 'UE' }), z('t1', 's1', 2)]));
  const roN = rechne(oszNote, 's1');
  p.gleich('OSZ UE in mündlich = 6, Note 1 = 92 %', [roN.prozent?.klausuren, roN.mitarbeit, roN.prozent?.mitarbeit, roN.prozent?.sl], [92, 6, 4, 77]);
  // Mündliche Prozente, nur wenn alle Einträge Prozente haben
  const oszMp = K('OSZ', [L('k1', 'klausuren'), L('m1', 'mitarbeit'), L('m2', 'mitarbeit')], Object.fromEntries([
    z('k1', 's1', undefined, { prozent: 80 }), z('m1', 's1', undefined, { prozent: 80 }), z('m2', 's1', undefined, { prozent: 60 })
  ]));
  p.gleich('OSZ mündlich nur mit Prozentwerten wird nicht ignoriert', [rechne(oszMp, 's1').prozent?.mitarbeit, rechne(oszMp, 's1').mitarbeit], [70, 0]);
  const oszUeEin = K('OSZ', [L('m1', 'mitarbeit')], { 'm1:s1': { status: 'UE' } } as any);
  const oszUeZwei = K('OSZ', [L('m1', 'mitarbeit'), L('m2', 'mitarbeit')], { 'm1:s1': { status: 'UE' }, 'm2:s1': { wert: 6 } } as any);
  p.gleich('OSZ UE mündlich: gleicher schlechtester Wert ergibt 4 %', [rechne(oszUeEin, 's1').prozent?.mitarbeit, rechne(oszUeZwei, 's1').prozent?.mitarbeit], [4, 4]);
  // nachträglich ändern
  const oszGeaendert = structuredClone(osz);
  oszGeaendert.zellen[zellSchluessel('k1', 's1')] = { prozent: 85 };
  p.gleich('OSZ nachträglich geändert: K1 72 -> 85 %', [rechne(osz, 's1').gesamt, rechne(oszGeaendert, 's1').gesamt], [2, 2]);

  // ---------- FHR: handgerechnetes Beispiel ----------
  // K1=2, K2=3 -> Ø 2,5; M1=2, M2=3 -> Ø 2,5; T1=4, T2=3 -> Ø 3,5
  // AT = 2,5*0,6 + 3,5*0,4 = 1,5 + 1,4 = 2,9; Gesamt = 2,5*0,5 + 2,9*0,5 = 2,7 -> Vorschlag kaufm 3
  const fhrLeistungen = [L('k1', 'klausuren'), L('k2', 'klausuren'), L('m1', 'mitarbeit'), L('m2', 'mitarbeit'), L('t1', 'sl'), L('t2', 'sl')];
  const fhrZellen = Object.fromEntries([
    z('k1', 's1', 2), z('k2', 's1', 3), z('m1', 's1', 2), z('m2', 's1', 3), z('t1', 's1', 4), z('t2', 's1', 3)
  ]);
  const fhr = K('FHR', fhrLeistungen, fhrZellen, { klasse: 'KA 26-1' });
  const rfh = rechne(fhr, 's1');
  p.gleich('FHR Handbeispiel: kein Zwischenrunden, Gesamt 2,70', [rfh.klausuren, rfh.mitarbeit, rfh.sl, Math.round(rfh.sonstige * 100) / 100, rfh.gesamt, rfh.gesamtExakt, rfh.vorschlag], [2.5, 2.5, 3.5, 2.9, 2.7, 2.7, [3]]);
  const fhrHalb = K('FHR', [L('k1', 'klausuren'), L('m1', 'mitarbeit')], Object.fromEntries([z('k1', 's1', 4), z('m1', 's1', 3)]), { klasse: 'KA 26-1' });
  // K=4, M=3 -> AT=3; Gesamt=3,5 -> zwei Vorschläge
  p.gleich('FHR genau 3,50: zwei Vorschläge', [rechne(fhrHalb, 's1').gesamt, rechne(fhrHalb, 's1').vorschlag], [3.5, [3, 4]]);
  p.gleich('FHR bestanden bis 4,50', [bestanden('FHR', 4.5), bestanden('FHR', 4.51), bestanden('FHR', 3.5)], [true, false, true]);
  // FHR ohne Rundung: 2,5 bleibt 2,5
  p.gleich('FHR Note 4,5 mit K4 M5', (() => { const k = K('FHR', [L('k1', 'klausuren'), L('m1', 'mitarbeit')], Object.fromEntries([z('k1', 's1', 4), z('m1', 's1', 5)]), { klasse: 'KA 26-1' }); const r = rechne(k, 's1'); return [r.gesamt, r.vorschlag]; })(), [4.5, [4, 5]]);

  // ---------- Profile, Gewichte, ungültige Werte ----------
  p.gleich('FOS Gewichte: klausuren:sonstige fest 50:50, mitarbeit:sl 0.6:0.4', (() => {
    const k = K('FOS', fosLeistungen, fosZellen, { gewichte: { klausuren: 1, sonstige: 9, mitarbeit: 0, sl: 1 } });
    const r = rechne(k, 's1');
    return [r.mitarbeit, r.sl, r.gesamt];
  })(), [8.5, 5.5, 7]);
  p.gleich('Zellwert außerhalb der Skala wird nicht abgewiesen (FOS 99)', zellWert('FOS', { wert: 99 }), 99);
  p.gleich('OSZ unbekannter Wert 0 wird still ignoriert', [rechne(K('OSZ', [L('k1', 'klausuren')], { 'k1:s1': { wert: 0 } } as any), 's1').prozent?.klausuren, rechne(K('OSZ', [L('k1', 'klausuren')], { 'k1:s1': { wert: 0 } } as any), 's1').fehlend], [null, 0]);

  // ---------- Monatsvorschlag ----------
  p.gleich('Monatsvorschlag FOS/OSZ', [monatsVorschlag('FOS', [1, 2]), monatsVorschlag('FOS', [1]), monatsVorschlag('OSZ', [1, 2]), monatsVorschlag('OSZ', [2, 2, 1])], [
    { note: 1.5, wert: 13 }, { note: 1, wert: 14 }, { note: 1.5, wert: 2 }, { note: 1.6666666666666667, wert: 2 }
  ]);

  // ---------- Klausurauswertung und Drittel-Regel ----------
  const kKurs = K('FOS', [L('ka', 'klausuren', 1, 'Klausur 1', '2026-11-10')], Object.fromEntries([
    z('ka', 's1', 13), z('ka', 's2', 8), z('ka', 's3', 4), z('ka', 's4', undefined, { status: 'E' }), z('ka', 's5', undefined, { status: 'UE' })
  ]));
  const kErg = klausurErgebnis(kKurs, { id: 'ka' }, ['s1', 's2', 's3', 's4', 's5']);
  p.gleich('Klausur: bewertet, Ausfälle, nicht, Spalten', [kErg.bewertet, kErg.ausfaelle, kErg.nicht.sort(), kErg.leer, kErg.spalten, kErg.schnitt, kErg.vollstaendig], [3, 1, ['s4', 's5'], [], [1, 0, 1, 0, 1, 0], 25 / 3, false]);
  const kErg2 = klausurErgebnis(K('FOS', [L('ka', 'klausuren')], { 'ka:s1': { wert: 13 }, 'ka:s2': { wert: 8 }, 'ka:s3': { wert: 4 }, 'ka:s4': { wert: 10 }, 'ka:s5': { status: 'UE' } }), { id: 'ka' }, ['s1', 's2', 's3', 's4', 's5']);
  p.gleich('Klausur: UE blockiert Vollständigkeit nicht, E schon', [kErg2.vollstaendig, kErg.vollstaendig], [true, false]);
  p.gleich('Klausur: Genehmigung 1 von 3 genau ein Drittel = nein, 2 von 5 = ja', [genehmigungspflichtig(1, 3), genehmigungspflichtig(2, 5), genehmigungspflichtig(1, 2), hoechstensAusfaelle(6), hoechstensAusfaelle(7)], [false, true, true, 2, 2]);
  p.gleich('Klausur: kurzText', [kurzText('FOS', kErg), kurzText('FOS', klausurErgebnis(K('FOS', [], {}), { id: 'ka' }, []))], ['1 von 3 unter 5 NP · einreichen', 'noch keine Noten']);
  const kVorschlag = vorschlag('FOS', [{ sid: 'a', wert: 13 }, { sid: 'b', wert: 8 }, { sid: 'c', wert: 5 }, { sid: 'd', wert: 8 }], (sid) => sid);
  p.gleich('Klausur: Vorschlag gut/durchschnittlich/schwach stabil', kVorschlag.map((x) => [x.sid, x.art]), [['a', 'gut'], ['b', 'durchschnittlich'], ['c', 'schwach']]);
  // Teilnahme trotz Fehlzeit am Klausurtag
  const dK = {
    schueler: [{ id: 's1', vorname: 'A', nachname: 'A', geburt: '' }, { id: 's2', vorname: 'B', nachname: 'B', geburt: '' }, { id: 's3', vorname: 'C', nachname: 'C', geburt: '' }, { id: 's4', vorname: 'D', nachname: 'D', geburt: '' }, { id: 's5', vorname: 'E', nachname: 'E', geburt: '' }],
    kurse: [
      K('FOS', [L('ka', 'klausuren', 1, 'Klausur 1', '2026-11-10')], Object.fromEntries([
        z('ka', 's1', 12), z('ka', 's2', undefined, { status: 'E' }), z('ka', 's3', undefined, { status: 'E' }), z('ka', 's4', undefined, { status: 'E' }), z('ka', 's5', 5)
      ])),
    ],
    fehlzeiten: [
      { id: 'f1', kursId: 'k1', schuelerId: 's1', datum: '2026-11-10', stunden: 2, status: 'E' as const },
      { id: 'f2', kursId: 'k1', schuelerId: 's2', datum: '2026-11-10', stunden: 2, status: 'E' as const },
      { id: 'f3', kursId: 'k1', schuelerId: 's3', datum: '2026-11-10', stunden: 2, status: 'UE' as const },
      { id: 'f4', kursId: 'k1', schuelerId: 's4', datum: '2026-11-10', stunden: 2, status: 'E' as const }
    ],
    nachschreiben: [], mitarbeit: [], verspaetungen: [], notizen: []
  } as unknown as Daten;
  const lage0 = nachschreibLage(dK);
  p.gleich('Nachschreiben: Fälle aus Zelle und Fehlzeit', [lage0.faelle.map((f) => [f.schueler.id, f.status, f.quelle]).sort(), lage0.hinweise.map((h) => [h.schueler.id, h.setzen]).sort(), lage0.anwesend.length], [
    [['s2', 'E', 'notenbuch'], ['s3', 'E', 'notenbuch'], ['s4', 'E', 'notenbuch']], [['s3', 'UE']], 0
  ]);
  // s1 hat Note trotz Fehlzeit E: kein Fall, kein Hinweis
  // s2 doch anwesend
  const kRef = dK.kurse[0];
  const alt = dochAnwesend(kRef, 'ka', 's2');
  const lage1 = nachschreibLage(dK);
  p.gleich('dochAnwesend: s2 raus aus Fällen, in anwesend, Zelle anwesend', [lage1.faelle.map((f) => f.schueler.id).sort(), lage1.anwesend.map((f) => f.schueler.id), kRef.zellen['ka:s2']], [['s3', 's4'], ['s2'], { anwesend: true }]);
  dochNichtAnwesend(kRef, 'ka', 's2');
  p.gleich('dochNichtAnwesend: s2 wieder Fall', [nachschreibLage(dK).faelle.map((f) => f.schueler.id).sort(), kRef.zellen['ka:s2']], [['s2', 's3', 's4'], null]);
  // TerminSicht
  const termin = { id: 't1', datum: '2026-11-18', beginn: '15:30', raum: '2002', faelle: [fallSchluessel('k1', 'ka', 's2'), fallSchluessel('k1', 'ka', 's3')], vorbereitet: false, gedruckt: false, mails: {} };
  const sicht = terminSicht(dK, termin);
  p.gleich('TerminSicht: Status und offen', [sicht.eintraege.map((e) => [e.schueler.id, e.status, e.stand]), sicht.erledigt], [[['s2', 'E', 'offen'], ['s3', 'E', 'offen']], false]);
  // Fristen
  p.gleich('Fristen: FOS 3, OSZ/FHR 14 Tage', [FRIST_TAGE, fristBis('FOS', '2026-11-06'), fristBis('OSZ', '2026-11-06'), fristAbgelaufen('FOS', '2026-11-06', '2026-11-09'), fristAbgelaufen('FOS', '2026-11-06', '2026-11-10'), fristAbgelaufen('OSZ', '2026-11-06', '2026-11-20'), fristAbgelaufen('OSZ', '2026-11-06', '2026-11-21')], [
    { FOS: 3, OSZ: 14, FHR: 14 }, '2026-11-09', '2026-11-20', false, true, false, true
  ]);
  p.gleich('quotenStufe bei 30 % (nachschreiben.ts)', [quotenStufe(0.2999), quotenStufe(0.3), quotenStufe(0.3001), quotenStufe(0.1999), quotenStufe(0.2)], ['mittel', 'mittel', 'hoch', '', 'mittel']);
  // DST-Frist über die Zeitumstellung
  p.gleich('Frist über Sommerzeit (26.03.2027 + 14 Tage)', fristBis('OSZ', '2027-03-26'), '2027-04-09');
  p.gleich('fristAbgelaufen über Sommerzeit', [fristAbgelaufen('OSZ', '2027-03-26', '2027-04-09'), fristAbgelaufen('OSZ', '2027-03-26', '2027-04-10')], [false, true]);
  // aufeinanderfolgende Fehltage? offeneTage prüft nur offen; hier Stichprobe statusAmTag
  p.gleich('statusAmTag: WebUntis gewinnt', statusAmTag([
    { id: 'e', kursId: 'k1', schuelerId: 's1', datum: '2026-11-10', stunden: 2, status: 'E' as const },
    { id: 'u', kursId: 'k1', schuelerId: 's1', datum: '2026-11-10', stunden: 2, status: 'offen' as const, quelle: 'untis' as const }
  ], 'k1', 's1', '2026-11-10'), 'offen');
} finally {
  uhrAus();
}
p.ende();
