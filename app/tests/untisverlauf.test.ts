// WebUntis-Verlaufstest (erfundene Daten, keine Anmeldung, kein Netzwerk): mehrwöchiger Schulbetrieb mit
// Blockwochen- und FOS-Klasse, Vollabgleich, Kurzabgleich, Fehlern und Datenprüfung. Aufruf: npm test
import { beispielDaten } from '../src/lib/beispiel.ts';
import { bekanntAus, holen, KURZ_TAGE, uebernehmen } from '../src/lib/untisimport.ts';
import { datencheck, geprueftUebernehmen, Pruefstopp } from '../src/lib/untisimport/datencheck.ts';
import { abgleichArt } from '../src/lib/untisauto.ts';
import type { Daten } from '../src/lib/typen.ts';
import type { Paket } from '../src/lib/untisimport/abruf.ts';
import { SCHULJAHR, LEHRER, KLASSEN, FAECHER, RAEUME, SCHUELER, BUCH_A, BERICHTSPALTEN, stundenplan, berichtCsv, type FixtureStunde, type FixtureBuch, type FixtureSchueler } from './fixtures/untisverlauf.ts';

const ECHTE_ZEIT = Date;
let festeZeit = new ECHTE_ZEIT(2026, 10, 13, 12, 0, 0).getTime();
class TestUhr extends ECHTE_ZEIT {
  constructor(...args: any[]) {
    if (args.length === 0) super(festeZeit);
    else if (args.length === 1) super(args[0]);
    else super(args[0], args[1], args[2] ?? 1, args[3] ?? 0, args[4] ?? 0, args[5] ?? 0, args[6] ?? 0);
  }
  static now() { return festeZeit; }
}
(globalThis as any).Date = TestUhr;
function uhr(jahr: number, monat: number, tag: number, std = 12, min = 0) {
  festeZeit = new ECHTE_ZEIT(jahr, monat - 1, tag, std, min, 0).getTime();
}
function isoPlus(iso: string, tage: number) {
  const [j, m, t] = iso.split('-').map(Number);
  const d = new ECHTE_ZEIT(j, m - 1, t + tage, 12);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const untisZahl = (iso: string) => Number(iso.replaceAll('-', ''));

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}
function enthaelt(name: string, text: string, teil: string) {
  if (text.includes(teil)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: erwartet ${JSON.stringify(teil)} in ${JSON.stringify(text)}`); }
}

function buchUntis(z: FixtureBuch) {
  const art = z.art === 'verspaetung'
    ? { excuseStatus: 'Verspätung', absenceReason: 'V (z)', absentTime: z.minuten ?? 0 }
    : z.art === 'E' ? { excuseStatus: 'entsch.', absenceReason: 'K', absentTime: 90 }
    : z.art === 'UE' ? { excuseStatus: 'nicht entsch.', absenceReason: 'UE', absentTime: 90 }
    : { excuseStatus: '', absenceReason: 'Abw oM', absentTime: 90 };
  return { studentId: z.key, date: untisZahl(z.datum), startTime: z.beginn, teacherIds: [LEHRER.kuerzel], ...art };
}
function stundeUntis(s: FixtureStunde, ich = LEHRER) {
  const k = KLASSEN.find((x) => x.id === s.klasse)!;
  const f = FAECHER.find((x) => x.id === s.fach)!;
  return {
    date: untisZahl(s.datum), startTime: s.beginn, endTime: s.ende,
    kl: [{ id: k.id, name: k.name }], su: [{ id: f.id, name: f.name, longname: f.longName }],
    te: [{ id: ich.id, name: ich.name }], ro: [{ id: 1 }],
    ...(s.code ? { code: s.code } : {}), ...(s.lstext ? { lstext: s.lstext } : {})
  };
}

interface Szene {
  plan?: FixtureStunde[];
  buch?: FixtureBuch[];
  schueler?: FixtureSchueler[];
  klassen?: typeof KLASSEN;
  schuljahr?: { startDate: number; endDate: number };
  bericht?: (klasseId: number) => string | null;
  leitungPlan?: 'normal' | 'leer' | 'fehler';
  classreg?: any[];
  fehler?: { methode: string; ab: number };
}
function sitzung(s: Szene = {}) {
  const aufrufe = new Map<string, number>();
  const zaehle = (m: string) => {
    const n = (aufrufe.get(m) ?? 0) + 1;
    aufrufe.set(m, n);
    if (s.fehler?.methode === m && n >= s.fehler.ab) throw new Error('Simulierter Abbruch bei ' + m);
  };
  const plan = s.plan ?? stundenplan();
  const buch = s.buch ?? BUCH_A;
  const schueler = s.schueler ?? SCHUELER;
  const klassen = s.klassen ?? KLASSEN;
  const sj = s.schuljahr ?? SCHULJAHR;
  const r = async (m: string, p: any = {}) => {
    zaehle(m);
    if (m === 'getCurrentSchoolyear') return sj;
    if (m === 'getKlassen') return klassen.map((k) => ({ ...k }));
    if (m === 'getSubjects') return FAECHER.map((f) => ({ ...f }));
    if (m === 'getRooms') return RAEUME.map((x) => ({ ...x }));
    if (m === 'getHolidays' || m === 'getExamTypes' || m === 'getExams') return [];
    if (m === 'getStudents') {
      return schueler.map((x) => ({ id: x.id, key: x.key, foreName: x.vorname, longName: x.nachname, name: x.nachname, gender: x.gender, birthDate: x.birthDate }));
    }
    if (m === 'getTimetable') {
      const o = p?.options ?? {};
      const el = o.element;
      if (el?.type === 1) {
        if (s.leitungPlan === 'fehler') throw new Error('Klassenplan nicht verfügbar');
        if (s.leitungPlan === 'leer') return [];
        return plan.filter((x) => x.klasse === el.id && untisZahl(x.datum) >= o.startDate && untisZahl(x.datum) <= o.endDate).map((x) => stundeUntis(x));
      }
      return plan.filter((x) => untisZahl(x.datum) >= o.startDate && untisZahl(x.datum) <= o.endDate).map((x) => stundeUntis(x));
    }
    if (m === 'getTimetableWithAbsences') {
      const o = p?.options ?? {};
      return buch.filter((z) => untisZahl(z.datum) >= o.startDate && untisZahl(z.datum) <= o.endDate).map(buchUntis);
    }
    if (m === 'getClassregEvents') return (s.classreg ?? []).map((x) => ({ ...x }));
    throw new Error('Unbekannte Abfrage: ' + m);
  };
  const rest = async (pfad: string) => {
    zaehle('rest');
    if (pfad.startsWith('api/public/timetable/weekly/data')) return { data: { result: { data: { elementPeriods: {} } } } };
    if (pfad.startsWith('reports.do')) {
      const id = Number(/klasseId=(\d+)/.exec(pfad)?.[1]);
      if (s.bericht) {
        const t = s.bericht(id);
        if (t === null) throw new Error('Kein Bericht');
        return t;
      }
      const name = klassen.find((k) => k.id === id)?.name ?? '';
      return berichtCsv(name);
    }
    throw new Error('Unbekannter REST-Pfad');
  };
  return { schule: 'testschule', benutzer: 'lehrkraft', person: { typ: 2, id: LEHRER.id }, rechte: 0, r, rest, abmelden: async () => {} };
}
const opt = { beispielEntfernen: true, benutzer: 'lehrkraft', schule: 'testschule' };
const leitungOpt = () => ({ leitung: { hand: [], listen: {} } });
const kursVon = (d: Daten, klasse: string, fach: string) => {
  const k = d.kurse.find((x) => x.klasse === klasse && x.fach === fach);
  if (!k) throw new Error(`Kurs fehlt: ${klasse} ${fach}`);
  return k;
};
const namenIn = (d: Daten, k: ReturnType<typeof kursVon>) => k.schueler.map((id) => {
  const s = d.schueler.find((x) => x.id === id)!;
  return `${s.vorname} ${s.nachname}`;
}).sort();
const idsIn = (d: Daten, k: ReturnType<typeof kursVon>) => k.schueler.map((id) => d.schueler.find((x) => x.id === id)?.untisId ?? 0).sort((a, b) => a - b);
const fehlText = (d: Daten, f: Daten['fehlzeiten'][number]) => {
  const s = d.schueler.find((x) => x.id === f.schuelerId)!;
  const k = d.kurse.find((x) => x.id === f.kursId)!;
  return `${s.vorname} ${s.nachname}|${k.klasse}|${k.fach}|${f.datum}|${f.beginn}|${f.stunden}|${f.status}`;
};
const verspText = (d: Daten, v: Daten['verspaetungen'][number]) => {
  const s = d.schueler.find((x) => x.id === v.schuelerId)!;
  const k = d.kurse.find((x) => x.id === v.kursId)!;
  return `${s.vorname} ${s.nachname}|${k.klasse}|${k.fach}|${v.datum}|${v.ankunft}|${v.minuten}`;
};

try {
  // ---------- Phase A: erster Vollabgleich am 13.11.2026 ----------
  uhr(2026, 11, 13, 13);
  const d = beispielDaten(new ECHTE_ZEIT(2026, 10, 13, 13));
  const pA = await holen(sitzung() as any, () => {}, leitungOpt());
  const eA = geprueftUebernehmen(d, pA, opt);
  gleich('A: Kurse und Personen neu', [eA.kurseNeu, eA.schuelerNeu, eA.schueler], [4, 7, 7]);
  gleich('A: Klassenlisten BFS und FOS', [
    namenIn(d, kursVon(d, 'BFS 25-1', 'Englisch')),
    namenIn(d, kursVon(d, 'FOS 26-1', 'Englisch')),
    namenIn(d, kursVon(d, 'FOS 26-1', 'Mathematik'))
  ], [
    ['Alex Gleich', 'Lena Wechsel', 'Mia Ohne', 'Noa OhneGeburt'],
    ['Alex Gleich', 'Ben Fokus', 'Cara Fokus'],
    ['Alex Gleich', 'Ben Fokus', 'Cara Fokus']
  ]);
  gleich('A: gleiche Namen bleiben getrennte Personen', d.schueler.filter((s) => s.vorname === 'Alex' && s.nachname === 'Gleich').map((s) => s.untisId).sort(), [1001, 1002]);
  gleich('A: Person ohne Geburtstag', d.schueler.find((s) => s.untisId === 1004)?.geburt, '');
  gleich('A: fremde Person nicht übernommen', d.schueler.some((s) => s.untisId === 9999), false);
  gleich('A: Mia ohne Fehlzeiten und Verspätungen', [d.fehlzeiten.filter((f) => d.schueler.find((s) => s.id === f.schuelerId)?.untisId === 1003).length, d.verspaetungen.filter((v) => d.schueler.find((s) => s.id === v.schuelerId)?.untisId === 1003).length], [0, 0]);
  gleich('A: handgerechnete Fehlzeiten', d.fehlzeiten.filter((f) => f.quelle === 'untis').map((f) => fehlText(d, f)).sort(), [
    'Alex Gleich|BFS 25-1|Englisch|2026-11-03|08:00|2|offen',
    'Alex Gleich|FOS 26-1|Mathematik|2026-11-04|10:00|2|offen',
    'Cara Fokus|FOS 26-1|Mathematik|2026-11-11|10:00|2|E',
    'Lena Wechsel|BFS 25-1|Englisch|2026-09-15|08:00|2|E',
    'Lena Wechsel|BFS 25-1|Lernfeld|2026-11-04|10:00|2|E',
    'Noa OhneGeburt|BFS 25-1|Englisch|2026-11-04|08:00|2|E'
  ]);
  gleich('A: eine Verspätung getrennt gezählt', d.verspaetungen.filter((v) => v.quelle === 'untis').map((v) => verspText(d, v)), ['Ben Fokus|FOS 26-1|Englisch|2026-11-09|08:12|12']);
  gleich('A: keine doppelten Einträge', d.fehlzeiten.filter((f) => f.quelle === 'untis').length, 6);
  gleich('A: gehaltene Stunden je Kurs', [
    ['BFS Englisch', kursVon(d, 'BFS 25-1', 'Englisch').stundenGehalten],
    ['BFS Lernfeld', kursVon(d, 'BFS 25-1', 'Lernfeld').stundenGehalten],
    ['FOS Englisch', kursVon(d, 'FOS 26-1', 'Englisch').stundenGehalten],
    ['FOS Mathe', kursVon(d, 'FOS 26-1', 'Mathematik').stundenGehalten]
  ], [['BFS Englisch', 18], ['BFS Lernfeld', 4], ['FOS Englisch', 4], ['FOS Mathe', 4]]);
  gleich('A: Ausfälle', pA.ausfaelle.map((a) => `${a.key.startsWith('1-') ? 'BFS 25-1' : 'FOS 26-1'}|${a.datum}|${a.beginn}`).sort(), ['BFS 25-1|2026-11-05|08:00', 'FOS 26-1|2026-11-23|08:00']);
  const verschiebung = pA.tage?.find((t) => t.datum === '2026-11-24' && t.beginn === '08:00');
  gleich('A: Verschiebung sichtbar, Ausfall getrennt', [verschiebung?.vertretung, !!verschiebung?.ausfall, pA.tage?.some((t) => t.datum === '2026-11-23' && t.ausfall)], [true, false, true]);
  gleich('A: Wochenmuster ohne einzelne Verlegung', pA.stunden?.map((s) => `${s.key}|${s.tag}|${s.beginn}|${s.ende}`).sort(), [
    '1-10|1|08:00|09:30', '1-10|2|08:00|09:30', '1-10|3|08:00|09:30', '1-10|4|08:00|09:30', '1-10|5|08:00|09:30',
    '1-12|3|10:00|11:30', '2-11|3|10:00|11:30', '2-10|1|08:00|09:30'
  ].sort());

  // Noten und Sitzplan für die Erhaltungsprüfungen
  const fosEnA = kursVon(d, 'FOS 26-1', 'Englisch');
  fosEnA.zellen[`${fosEnA.leistungen[0].id}:u1002`] = { wert: 11 };
  fosEnA.sitzplan!.belegung[5] = 'u1002';
  const noteVorher = () => JSON.stringify(kursVon(d, 'FOS 26-1', 'Englisch').zellen);
  const sitzVorher = () => JSON.stringify(kursVon(d, 'FOS 26-1', 'Englisch').sitzplan);
  const noteA = noteVorher(), sitzA = sitzVorher();
  const leitungA = d.einstellungen.leitung?.klassen[0];
  gleich('A: Klassenleitung BFS gespeichert', [
    leitungA?.name, leitungA?.liste, leitungA?.schueler.map((s) => s.untisId).sort(),
    leitungA?.fehl.map((f) => `${f.datum}|${f.beginn}|${f.untisId}`).sort()
  ], [
    'BFS 25-1', 'export', [1001, 1003, 1004, 1005],
    ['2026-09-15|08:00|1005', '2026-11-03|08:00|1001', '2026-11-04|08:00|1004', '2026-11-04|10:00|1005']
  ]);
  const dA = structuredClone(d);

  // ---------- Phase B: unveränderte Wiederholung ----------
  uhr(2026, 11, 13, 15);
  const pB = await holen(sitzung() as any, () => {}, { ...leitungOpt(), bekannt: bekanntAus(d) });
  const eB = geprueftUebernehmen(d, pB, opt);
  gleich('B: nichts Neues', [eB.kurseNeu, eB.schuelerNeu, eB.kurse, eB.schueler], [0, 0, 4, 7]);
  gleich('B: keine doppelten Fehlzeiten', d.fehlzeiten.filter((f) => f.quelle === 'untis').length, 6);
  gleich('B: Note und Sitzplan erhalten', [noteVorher() === noteA, sitzVorher() === sitzA], [true, true]);

  // Drei Starts in derselben Sekunde. Auch ein späterer Abschluss des ersten
  // Abrufs darf den Status aus dem dritten Abruf nicht zurücksetzen.
  {
    const abrufe = await Promise.all([0, 1, 2].map(() => holen(sitzung() as any, () => {}, leitungOpt())));
    const werte = ['offen', 'E', 'UE'] as const;
    abrufe.forEach((p, i) => { p.fehlzeiten[0].status = werte[i]; });
    for (const reihe of ['012', '021', '102', '120', '201', '210']) {
      const ziel = structuredClone(dA);
      let letzter = -1;
      for (const zeichen of reihe) {
        const i = Number(zeichen);
        const vorher = JSON.stringify(ziel);
        let stopp = false;
        try { geprueftUebernehmen(ziel, structuredClone(abrufe[i]), opt, () => true); }
        catch (e) { if (!(e instanceof Pruefstopp)) throw e; stopp = true; }
        gleich('Reihenfolge ' + reihe + ' Schritt ' + i, stopp, i < letzter);
        if (stopp) gleich('Keine Teiländerung ' + reihe, JSON.stringify(ziel) === vorher, true);
        letzter = Math.max(i, letzter);
      }
      const f = abrufe[2].fehlzeiten[0];
      const sid = ziel.schueler.find(s => s.untisId === f.untisId)!.id;
      gleich('Neuester Status ' + reihe, ziel.fehlzeiten.find(x => x.schuelerId === sid && x.datum === f.datum && x.beginn === f.beginn)?.status, 'UE');
    }
    const ziel = structuredClone(dA);
    for (const status of ['UE', 'E', 'UE'] as const) {
      const frisch = await holen(sitzung() as any, () => {}, leitungOpt());
      const f = frisch.fehlzeiten[0];
      f.status = status;
      geprueftUebernehmen(ziel, frisch, opt, () => true);
      const sid = ziel.schueler.find(s => s.untisId === f.untisId)!.id;
      gleich('Neue Korrektur nach ' + status, ziel.fehlzeiten.find(x => x.schuelerId === sid && x.datum === f.datum && x.beginn === f.beginn)?.status, status);
    }
    const testDaten = structuredClone(dA);
    const defekt = structuredClone(abrufe[2]);
    defekt.schueler.push(defekt.schueler[0]);
    try { uebernehmen(testDaten, defekt, opt); } catch (e) { if (!String(e).includes('mehrfach')) throw e; }
    uebernehmen(testDaten, abrufe[1], opt);
    let abgelehnt = false;
    try { uebernehmen(testDaten, abrufe[0], opt); } catch (e) { abgelehnt = String(e).includes('neuerer'); }
    gleich('Direkte Übernahme schützt letzten Erfolg', abgelehnt, true);
  }

  // ---------- Phase C: kurzer Abgleich am 25.11.2026, alte Zeile bleibt ----------
  uhr(2026, 11, 25, 13);
  const abKurz = isoPlus('2026-11-25', -KURZ_TAGE);
  const buchC = (): FixtureBuch[] => [
    { key: 'B1', datum: '2026-11-03', beginn: 800, art: 'E' },
    { key: 'B3', datum: '2026-11-04', beginn: 800, art: 'E' },
    { key: 'B4', datum: '2026-11-04', beginn: 1000, art: 'E' },
    { key: 'B4', datum: '2026-09-15', beginn: 800, art: 'E' },
    { key: 'F1', datum: '2026-11-04', beginn: 1000, art: 'offen' },
    { key: 'B3', datum: '2026-11-18', beginn: 800, art: 'offen' },
    { key: 'F2', datum: '2026-11-09', beginn: 800, art: 'verspaetung', minuten: 12 },
    { key: 'F2', datum: '2026-11-16', beginn: 800, art: 'verspaetung', minuten: 8 }
  ];
  const pC = await holen(sitzung({ buch: buchC() }) as any, () => {}, { ...leitungOpt(), bekannt: bekanntAus(d), ab: abKurz });
  const checkC = datencheck(d, pC);
  gleich('C: Kurzfenster erkennt die fehlende Zeile', [pC.klassenbuchAb, checkC.kurz, checkC.ab, checkC.warnungen.some((w) => w.includes('1 von 5 bisherigen Fehlzeiteinträgen fehlen'))], [abKurz, true, abKurz, true]);
  gleich('C: Kurzabruf liefert die alte Zeile nicht mit', pC.fehlzeiten.some((f) => f.datum === '2026-09-15'), false);
  const eC = geprueftUebernehmen(d, pC, opt, () => true);
  gleich('C: Warnung bei Zustimmung gespeichert', d.einstellungen.untis?.datencheck?.warnungen.some((w) => w.includes('1 von 5 bisherigen Fehlzeiteinträgen fehlen')), true);
  gleich('C: Ergebnis zählt die verbliebenen Einträge', [eC.fehlzeiten, eC.offen, eC.verspaetungen], [6, 2, 2]);
  const leitungC = d.einstellungen.leitung?.klassen[0];
  gleich('C: Klassenleitung behält alte Zeile und neue Zeile', [leitungC?.fehl.some((f) => f.datum === '2026-09-15'), leitungC?.fehl.some((f) => f.datum === '2026-11-18')], [true, true]);
  gleich('C: Statuswechsel, neue Zeile und entfernte Zeile', d.fehlzeiten.filter((f) => f.quelle === 'untis').map((f) => fehlText(d, f)).sort(), [
    'Alex Gleich|BFS 25-1|Englisch|2026-11-03|08:00|2|E',
    'Alex Gleich|FOS 26-1|Mathematik|2026-11-04|10:00|2|offen',
    'Lena Wechsel|BFS 25-1|Englisch|2026-09-15|08:00|2|E',
    'Lena Wechsel|BFS 25-1|Lernfeld|2026-11-04|10:00|2|E',
    'Noa OhneGeburt|BFS 25-1|Englisch|2026-11-04|08:00|2|E',
    'Noa OhneGeburt|BFS 25-1|Englisch|2026-11-18|08:00|2|offen'
  ]);
  gleich('C: alte Zeile außerhalb des Kurzfensters bleibt', d.fehlzeiten.some((f) => f.datum === '2026-09-15' && f.quelle === 'untis'), true);
  gleich('C: entfernte Zeile ist weg', d.fehlzeiten.some((f) => f.datum === '2026-11-11'), false);
  gleich('C: zwei Verspätungen', d.verspaetungen.filter((v) => v.quelle === 'untis').map((v) => verspText(d, v)).sort(), [
    'Ben Fokus|FOS 26-1|Englisch|2026-11-09|08:12|12',
    'Ben Fokus|FOS 26-1|Englisch|2026-11-16|08:08|8'
  ]);
  gleich('C: gehaltene Stunden nach zwei Blockwochen', [
    kursVon(d, 'BFS 25-1', 'Englisch').stundenGehalten, kursVon(d, 'BFS 25-1', 'Lernfeld').stundenGehalten,
    kursVon(d, 'FOS 26-1', 'Englisch').stundenGehalten, kursVon(d, 'FOS 26-1', 'Mathematik').stundenGehalten
  ], [28, 6, 8, 8]);
  gleich('C: Noten und Sitzplan erhalten', [noteVorher() === noteA, sitzVorher() === sitzA], [true, true]);

  // ---------- Phase D: neuer Vollabgleich am 09.12.2026 mit Klassenwechsel ----------
  uhr(2026, 12, 9, 13);
  const buchD = (): FixtureBuch[] => [
    { key: 'B1', datum: '2026-11-03', beginn: 800, art: 'E' },
    { key: 'B3', datum: '2026-11-04', beginn: 800, art: 'E' },
    { key: 'B3', datum: '2026-11-18', beginn: 800, art: 'E' },
    { key: 'F1', datum: '2026-11-04', beginn: 1000, art: 'E' },
    { key: 'F2', datum: '2026-11-09', beginn: 800, art: 'verspaetung', minuten: 12 },
    { key: 'F2', datum: '2026-11-16', beginn: 800, art: 'verspaetung', minuten: 8 }
  ];
  const berichtD = (id: number) => id === 1
    ? berichtCsv('BFS 25-1', [1001, 1003, 1004])
    : berichtCsv('FOS 26-1', [1002, 1005, 1007, 1008]);
  const pD = await holen(sitzung({ buch: buchD(), bericht: berichtD }) as any, () => {}, { ...leitungOpt(), bekannt: bekanntAus(d) });
  const checkD = datencheck(d, pD);
  gleich('D: Klassenwechsel erkannt, keine Warnung', [checkD.warnungen, checkD.wechsel], [[], [{ weg: 'BFS 25-1 → FOS 26-1', anzahl: 1 }]]);
  const eD = geprueftUebernehmen(d, pD, opt);
  gleich('D: Ergebnis zählt vier Fehlzeiten', [eD.fehlzeiten, eD.offen, eD.verspaetungen], [4, 0, 2]);
  const leitungD = d.einstellungen.leitung?.klassen[0];
  gleich('D: Klassenleitung ohne gewechselte Person', [leitungD?.schueler.map((s) => s.untisId).sort(), leitungD?.fehl.some((f) => f.untisId === 1005)], [[1001, 1003, 1004], false]);
  gleich('D: entfernte alte und neue Einträge sind weg', d.fehlzeiten.filter((f) => f.quelle === 'untis').map((f) => fehlText(d, f)).sort(), [
    'Alex Gleich|BFS 25-1|Englisch|2026-11-03|08:00|2|E',
    'Alex Gleich|FOS 26-1|Mathematik|2026-11-04|10:00|2|E',
    'Noa OhneGeburt|BFS 25-1|Englisch|2026-11-04|08:00|2|E',
    'Noa OhneGeburt|BFS 25-1|Englisch|2026-11-18|08:00|2|E'
  ]);
  gleich('D: Lena ist jetzt in der FOS, nicht mehr in BFS', [
    d.schueler.find((s) => s.untisId === 1005)?.klasse,
    namenIn(d, kursVon(d, 'BFS 25-1', 'Englisch')),
    namenIn(d, kursVon(d, 'FOS 26-1', 'Englisch'))
  ], [
    'FOS 26-1',
    ['Alex Gleich', 'Mia Ohne', 'Noa OhneGeburt'],
    ['Alex Gleich', 'Ben Fokus', 'Cara Fokus', 'Lena Wechsel']
  ]);
  gleich('D: gleiche Namen weiter getrennt', d.schueler.filter((s) => s.vorname === 'Alex' && s.nachname === 'Gleich').map((s) => [s.untisId, s.klasse]).sort(), [[1001, 'BFS 25-1'], [1002, 'FOS 26-1']]);
  gleich('D: Mia weiter ohne Fehlzeiten', d.fehlzeiten.some((f) => d.schueler.find((s) => s.id === f.schuelerId)?.untisId === 1003), false);
  gleich('D: Geburtstag fehlt weiterhin', d.schueler.find((s) => s.untisId === 1004)?.geburt, '');
  gleich('D: gehaltene Stunden nach drei Blockwochen', [
    kursVon(d, 'BFS 25-1', 'Englisch').stundenGehalten, kursVon(d, 'BFS 25-1', 'Lernfeld').stundenGehalten,
    kursVon(d, 'FOS 26-1', 'Englisch').stundenGehalten, kursVon(d, 'FOS 26-1', 'Mathematik').stundenGehalten
  ], [38, 8, 12, 12]);
  gleich('D: Noten und Sitzplan erhalten', [noteVorher() === noteA, sitzVorher() === sitzA], [true, true]);

  const notenSitz = (x: Daten) => JSON.stringify({
    zellen: kursVon(x, 'FOS 26-1', 'Englisch').zellen,
    sitzplan: kursVon(x, 'FOS 26-1', 'Englisch').sitzplan
  });
  const noteSitzA = notenSitz(dA);
  const pruefeWarnung = (name: string, paket: Paket, basis: Daten, warnung: string) => {
    const kopie = structuredClone(basis);
    let stopp: unknown;
    try { geprueftUebernehmen(kopie, paket, opt); } catch (e) { stopp = e; }
    gleich(name + ': Automatik bricht ab', stopp instanceof Pruefstopp && String((stopp as Error).message).includes(warnung), true);
    gleich(name + ': Automatik ohne Schreibzugriff', JSON.stringify(kopie), JSON.stringify(basis));
    const kopieAblehnen = structuredClone(basis);
    let frage = '';
    let stoppAblehnen: unknown;
    try { geprueftUebernehmen(kopieAblehnen, paket, opt, (t) => { frage = t; return false; }); } catch (e) { stoppAblehnen = e; }
    gleich(name + ': manuelle Ablehnung bricht ab', [stoppAblehnen instanceof Pruefstopp, frage.includes(warnung)], [true, true]);
    gleich(name + ': manuelle Ablehnung ohne Schreibzugriff', JSON.stringify(kopieAblehnen), JSON.stringify(basis));
    const kopieZustimmen = structuredClone(basis);
    let frageJa = '';
    const ergebnis = geprueftUebernehmen(kopieZustimmen, paket, opt, (t) => { frageJa = t; return true; });
    gleich(name + ': manuelle Zustimmung fragt und speichert Warnung', [frageJa.includes(warnung), kopieZustimmen.einstellungen.untis?.datencheck?.warnungen.some((w) => w.includes(warnung))], [true, true]);
    gleich(name + ': Zustimmung erhält Noten und Sitzplan', notenSitz(kopieZustimmen), noteSitzA);
    return { kopieZustimmen, ergebnis };
  };

  // Erst die angefragte Klasse auswählen, dann ihre Roh-IDs prüfen.
  const mitBericht = (text: string) => holen(sitzung({ bericht: (id) =>
    id === 1 ? text : berichtCsv('FOS 26-1') }) as any, () => {}, { bekannt: bekanntAus(dA) });
  const bfs = berichtCsv('BFS 25-1');
  for (const id of ['', '0', '-1', '1.5', '01001', '1001e0', '9007199254740993', '8888', '1003']) {
    let meldung = '';
    try { await mitBericht(bfs.replace('1001', id)); }
    catch (e) { if (e instanceof Error) meldung = e.message; }
    gleich('Klassenbericht stoppt bei ID ' + id, meldung.includes('Schüler-ID') && !/Alex|Gleich|BFS|[0-9]/.test(meldung), true);
  }
  for (const text of [bfs.replace('1001', '9999'), bfs.replace('Alex', 'Andere').replace('Gleich', 'Person')]) {
    let fehler = '';
    try { await mitBericht(text); } catch (e) { if (e instanceof Error) fehler = e.message; }
    gleich('Widerspruch zwischen Bericht und Schülerliste', fehler.includes('Zuordnung') && !/9999|Alex|Gleich/.test(fehler), true);
  }
  for (const aenderung of [{ vorname: 'Neue', nachname: 'Person', geburt: '' }, { geburt: '2009-09-09' }]) {
    const paket = structuredClone(pA);
    Object.assign(paket.schueler.find(s => s.untisId === 1001)!, aenderung);
    for (const schule of [opt.schule, 'andere-schule']) {
      const kopie = structuredClone(dA);
      let stopp = false;
      try { geprueftUebernehmen(kopie, paket, { ...opt, schule }, () => true); }
      catch (e) { stopp = e instanceof Error && e.message.includes('Zuordnung'); }
      gleich('Identitätskonflikt trotz Zustimmung vor jeder Änderung gestoppt', stopp && JSON.stringify(kopie) === JSON.stringify(dA), true);
    }
  }
  // Gleiche Person unter neuer Nummer: nicht neu anlegen oder Noten umhängen.
  const wechsel = structuredClone(pA);
  const neu = wechsel.schueler.find(s => s.untisId === 1001)!;
  neu.untisId = 1501;
  neu.vorname = ' ALEX ';
  for (const k of wechsel.kurse) if (k.schueler.delete(1001)) k.schueler.add(1501);
  for (const fragen of [undefined, () => true]) {
    const kopie = structuredClone(dA);
    let fehler = '';
    try { geprueftUebernehmen(kopie, wechsel, opt, fragen); }
    catch (e) { if (e instanceof Error) fehler = e.message; }
    gleich('ID-Wechsel stoppt ohne Personendaten', fehler.includes('geänderte Schüler-ID') && !/\b(Alex|Gleich)\b|[0-9]/i.test(fehler), true);
    gleich('ID-Wechsel lässt Bestand unverändert', JSON.stringify(kopie) === JSON.stringify(dA), true);
  }
  const anders = structuredClone(wechsel);
  anders.schueler.find(s => s.untisId === 1501)!.geburt = '2008-07-14';
  const getrennt = structuredClone(dA);
  const vorTrennung = JSON.stringify(getrennt);
  let trennFehler = '';
  try { geprueftUebernehmen(getrennt, anders, opt, () => true); }
  catch (e) { trennFehler = e instanceof Error ? e.message : String(e); }
  gleich('Gleiche Namen mit anderem Geburtstag stoppen automatisch vor jeder Änderung',
    [trennFehler.includes('geänderte Schüler-ID'), JSON.stringify(getrennt) === vorTrennung], [true, true]);
  geprueftUebernehmen(getrennt, anders, opt, () => true, [{ untisId: 1501, entscheidung: 'neu' }]);
  gleich('Gleiche Namen mit anderem Geburtstag bleiben nach bewusster Entscheidung getrennt',
    getrennt.schueler.filter(s => s.untisId === 1001 || s.untisId === 1501).length, 2);

  const wieder = await mitBericht(bfs + '\n\tTest\tFremd\tAndere');
  gleich('Gültiger Wiederanlauf trotz fremder Leer-ID', wieder.stammdaten.length, 2);

  // ---------- Leerer Bericht ----------
  uhr(2026, 11, 13, 14);
  const pLeer = await holen(sitzung({ bericht: () => '' }) as any, () => {}, { bekannt: bekanntAus(dA) });
  const cLeer = datencheck(dA, pLeer);
  gleich('Leerer Bericht: keine Warnung, Bericht fehlt', [pLeer.stammdaten.length, cLeer.warnungen, cLeer.klassen.map((k) => [k.klasse, k.gemeldet])], [
    0, [], [['BFS 25-1', null], ['FOS 26-1', null]]
  ]);
  const dLeer = structuredClone(dA);
  const eLeer = geprueftUebernehmen(dLeer, pLeer, opt);
  gleich('Leerer Bericht: gespeicherte Listen bleiben vollständig', [
    namenIn(dLeer, kursVon(dLeer, 'BFS 25-1', 'Englisch')),
    namenIn(dLeer, kursVon(dLeer, 'FOS 26-1', 'Englisch')),
    dLeer.fehlzeiten.filter((f) => f.quelle === 'untis').length,
    eLeer.stammdaten
  ], [
    ['Alex Gleich', 'Lena Wechsel', 'Mia Ohne', 'Noa OhneGeburt'],
    ['Alex Gleich', 'Ben Fokus', 'Cara Fokus'],
    6, 0
  ]);
  gleich('Leerer Bericht: Noten und Sitzplan bleiben', notenSitz(dLeer), noteSitzA);

  // ---------- Unvollständiger Bericht ----------
  const pTeil = await holen(sitzung({ bericht: (id) => id === 1 ? berichtCsv('BFS 25-1', [1001]) : berichtCsv('FOS 26-1') }) as any, () => {}, { bekannt: bekanntAus(dA) });
  const teilWarnung = 'BFS 25-1 · 3 von 4 bisherigen Personen fehlen im Bericht.';
  const cTeil = datencheck(dA, pTeil);
  gleich('Unvollständiger Bericht: Warnung und Zahlen', [cTeil.warnungen, cTeil.klassen.find((k) => k.klasse === 'BFS 25-1')], [
    [teilWarnung], { klasse: 'BFS 25-1', vorher: 4, gemeldet: 1, weg: 3, neu: 0 }
  ]);
  const teil = pruefeWarnung('Unvollständiger Bericht', pTeil, dA, teilWarnung);
  gleich('Unvollständiger Bericht: Zustimmung zeigt die gemeldete und die Klassenbuch-Liste', [
    namenIn(teil.kopieZustimmen, kursVon(teil.kopieZustimmen, 'BFS 25-1', 'Englisch')),
    idsIn(teil.kopieZustimmen, kursVon(teil.kopieZustimmen, 'BFS 25-1', 'Englisch'))
  ], [
    ['Alex Gleich', 'Lena Wechsel', 'Noa OhneGeburt'],
    [1001, 1004, 1005]
  ]);
  gleich('Unvollständiger Bericht: Zustimmung lässt angegebene Inhalte zu', teil.ergebnis.stammdaten > 0, true);

  // ---------- Klassenübergreifender Bericht ----------
  const kopf = BERICHTSPALTEN.join('\t');
  const fremdZeile = [1002, 'Alex', 'Gleich', 'BFS 25-1', '2008-04-05', ''].join('\t');
  const berichtKreuz = (id: number) => id === 1
    ? [kopf, fremdZeile, ...berichtCsv('BFS 25-1').split('\n').slice(1)].join('\n')
    : berichtCsv('FOS 26-1');
  const pKreuz = await holen(sitzung({ bericht: berichtKreuz }) as any, () => {}, { bekannt: bekanntAus(dA) });
  const kreuzWarnung = '1 Personen stehen in widersprüchlichen Klassenberichten.';
  const cKreuz = datencheck(dA, pKreuz);
  gleich('Klassenübergreifender Bericht: Widerspruch erkannt', cKreuz.warnungen.includes(kreuzWarnung), true);
  const kreuz = pruefeWarnung('Klassenübergreifender Bericht', pKreuz, dA, kreuzWarnung);
  gleich('Klassenübergreifender Bericht: getrennte Listen und keine doppelte Person', [
    kreuz.kopieZustimmen.schueler.filter((s) => s.untisId === 1002).length,
    idsIn(kreuz.kopieZustimmen, kursVon(kreuz.kopieZustimmen, 'BFS 25-1', 'Englisch')),
    idsIn(kreuz.kopieZustimmen, kursVon(kreuz.kopieZustimmen, 'FOS 26-1', 'Englisch'))
  ], [1, [1001, 1003, 1004, 1005], [1002, 1007, 1008]]);

  // ---------- Doppelte Schlüssel in der Schülerliste ----------
  const schuelerDoppelt = SCHUELER.map((s) => s.id === 1001 ? { ...s, key: 'B4' } : s);
  const pDoppelt = await holen(sitzung({ schueler: schuelerDoppelt }) as any, () => {}, { bekannt: bekanntAus(dA) });
  const doppeltWarnung = '3 von 6 bisherigen Fehlzeiteinträgen fehlen im Abruf.';
  const cDoppelt = datencheck(dA, pDoppelt);
  gleich('Doppelte Schlüssel: unklare Zeilen und Warnung', [pDoppelt.unklar, cDoppelt.warnungen.some((w) => w.includes(doppeltWarnung))], [4, true]);
  gleich('Doppelte Schlüssel: keine falsche Zuordnung', pDoppelt.fehlzeiten.some((f) => f.datum === '2026-11-03' || f.datum === '2026-11-04' && f.beginn === '10:00' && f.key === '1-12'), false);
  const doppelt = pruefeWarnung('Doppelte Schlüssel', pDoppelt, dA, doppeltWarnung);
  gleich('Doppelte Schlüssel: Zustimmung behält die getrennten Listen', [
    idsIn(doppelt.kopieZustimmen, kursVon(doppelt.kopieZustimmen, 'BFS 25-1', 'Englisch')),
    idsIn(doppelt.kopieZustimmen, kursVon(doppelt.kopieZustimmen, 'FOS 26-1', 'Englisch'))
  ], [[1001, 1003, 1004, 1005], [1002, 1007, 1008]]);

  // ---------- Fehlender Klassenplan (leer und Fehler) ----------
  for (const modus of ['leer', 'fehler'] as const) {
    const pPlan = await holen(sitzung({ leitungPlan: modus }) as any, () => {}, leitungOpt());
    const cPlan = datencheck(dA, pPlan);
    const leitungAlt = dA.einstellungen.leitung!.klassen[0];
    gleich('Klassenplan fehlt (' + modus + '): Vermerk und Lücke', [pPlan.leitung?.[0]?.planFehlt, pPlan.leitung?.[0]?.teilstand, cPlan.planLuecken, cPlan.warnungen], [true, true, 1, []]);
    const dPlan = structuredClone(dA);
    geprueftUebernehmen(dPlan, pPlan, opt);
    const leitungNeu = dPlan.einstellungen.leitung!.klassen[0];
    gleich('Klassenplan fehlt (' + modus + '): alter Stand bleibt', [
      leitungNeu.schueler.map((s) => s.untisId).sort(),
      leitungNeu.fehl.map((f) => `${f.datum}|${f.beginn}|${f.untisId}`).sort(),
      leitungNeu.planFehlt,
      leitungNeu.teilstand
    ], [
      leitungAlt.schueler.map((s) => s.untisId).sort(),
      leitungAlt.fehl.map((f) => `${f.datum}|${f.beginn}|${f.untisId}`).sort(),
      true, true
    ]);
    gleich('Klassenplan fehlt (' + modus + '): Noten und Sitzplan bleiben', notenSitz(dPlan), noteSitzA);
  }

  // ---------- Fehler mitten im Abruf ----------
  for (const methode of ['getTimetableWithAbsences', 'getStudents']) {
    const kopie = structuredClone(dA);
    const vorher = JSON.stringify(kopie);
    let abbruch: unknown;
    let angewendet = 0;
    try {
      const p = await holen(sitzung({ fehler: { methode, ab: methode === 'getTimetableWithAbsences' ? 2 : 1 } }) as any, () => {}, { bekannt: bekanntAus(kopie) });
      geprueftUebernehmen(kopie, p, opt);
      angewendet++;
    } catch (e) { abbruch = e; }
    gleich('Abbruch bei ' + methode + ': kein Schreibzugriff', [String((abbruch as Error)?.message ?? '').includes('Simulierter Abbruch'), angewendet, JSON.stringify(kopie) === vorher], [true, 0, true]);
  }

  // ---------- Warnschranken: bei Fehlzeiten und Verspätungen zählt jeder fehlende Eintrag ----------
  const altFehl = (anzahl: number, weg: number) => {
    const basis = structuredClone(dA);
    const p = structuredClone(pA);
    const kurs = kursVon(basis, 'FOS 26-1', 'Mathematik');
    const st = basis.schueler.find((s) => s.untisId === 1008)!;
    const daten = Array.from({ length: anzahl }, (_, i) => isoPlus('2026-09-01', i));
    basis.fehlzeiten = daten.map((datum, i) => ({ id: `alt-${i}`, kursId: kurs.id, schuelerId: st.id, datum, stunden: 2, status: 'E' as const, quelle: 'untis' as const, grund: '', beginn: '10:00' }));
    p.fehlzeiten = daten.slice(0, anzahl - weg).map((datum) => ({ key: '2-11', untisId: 1008, datum, beginn: '10:00', stunden: 2, status: 'E' as const, grund: '' }));
    return datencheck(basis, p).warnungen.some((w) => w.includes('bisherigen Fehlzeiteinträgen fehlen'));
  };
  gleich('Fehlzeiten: 16 mit 1 weg = Warnung', altFehl(16, 1), true);
  gleich('Fehlzeiten: 16 mit 3 weg = Warnung', altFehl(16, 3), true);
  gleich('Fehlzeiten: 8 mit 2 weg = genau 25 Prozent = Warnung', altFehl(8, 2), true);
  gleich('Fehlzeiten: 8 mit 3 weg = Warnung', altFehl(8, 3), true);
  gleich('Fehlzeiten: 3 mit 2 weg = Warnung', altFehl(3, 2), true);
  gleich('Fehlzeiten: 3 mit 3 weg = alle fehlen', altFehl(3, 3), true);
  gleich('Fehlzeiten: 12 mit 0 weg = keine Warnung', altFehl(12, 0), false);

  const altSpaet = (anzahl: number, weg: number) => {
    const basis = structuredClone(dA);
    const p = structuredClone(pA);
    const kurs = kursVon(basis, 'FOS 26-1', 'Englisch');
    const st = basis.schueler.find((s) => s.untisId === 1007)!;
    const daten = Array.from({ length: anzahl }, (_, i) => isoPlus('2026-09-01', i));
    basis.fehlzeiten = [];
    basis.verspaetungen = daten.map((datum, i) => ({ id: `alt-v-${i}`, kursId: kurs.id, schuelerId: st.id, datum, ankunft: '08:12', minuten: 12, quelle: 'untis' as const }));
    p.fehlzeiten = [];
    p.verspaetungen = daten.slice(0, anzahl - weg).map((datum) => ({ key: '2-10', untisId: 1007, datum, ankunft: '08:12', minuten: 12 }));
    return datencheck(basis, p).warnungen.some((w) => w.includes('bisherigen Verspätungen fehlen'));
  };
  gleich('Verspätungen: 12 mit 1 weg = Warnung', altSpaet(12, 1), true);
  gleich('Verspätungen: 12 mit 3 weg = genau 25 Prozent = Warnung', altSpaet(12, 3), true);
  gleich('Verspätungen: 8 mit 2 weg = Warnung', altSpaet(8, 2), true);
  gleich('Verspätungen: 8 mit 0 weg = keine Warnung', altSpaet(8, 0), false);

  const berichtTeil = (ids: number[]) => {
    const p = structuredClone(pA);
    p.stammdaten = [berichtCsv('BFS 25-1', ids), berichtCsv('FOS 26-1')];
    return datencheck(dA, p).warnungen.some((w) => w.includes('bisherigen Personen fehlen im Bericht'));
  };
  gleich('Schwelle Personen: 2 von 4 fehlen = keine Warnung', berichtTeil([1001, 1003]), false);
  gleich('Schwelle Personen: 3 von 4 fehlen = Warnung', berichtTeil([1001]), true);

  // ---------- Wechsel des Schulzeitraums ----------
  const pGleicheLeer = await holen(sitzung({ buch: [] }) as any, () => {}, { bekannt: bekanntAus(dA) });
  const cGleicheLeer = datencheck(dA, pGleicheLeer);
  gleich('Gleicher Zeitraum mit leeren Fehlzeiten würde warnen', cGleicheLeer.warnungen.some((w) => w.includes('6 von 6 bisherigen Fehlzeiteinträgen fehlen')), true);
  const pNeu = await holen(sitzung({ schuljahr: { ...SCHULJAHR, endDate: 20270715 }, buch: [] }) as any, () => {}, { ...leitungOpt(), bekannt: bekanntAus(dA) });
  const cNeu = datencheck(dA, pNeu);
  gleich('Schulzeitraum wechselt: keine Verlustwarnung', [pNeu.von, pNeu.bis, cNeu.warnungen], ['2026-08-24', '2027-07-15', []]);
  const dNeu = structuredClone(dA);
  geprueftUebernehmen(dNeu, pNeu, opt);
  gleich('Schulzeitraum gespeichert, Noten und Sitzplan bleiben', [
    dNeu.einstellungen.untis?.halbjahrVon, dNeu.einstellungen.untis?.halbjahrBis, notenSitz(dNeu)
  ], ['2026-08-24', '2027-07-15', noteSitzA]);
  // ---------- QA 2D D3: kein falscher Erfolg beim ersten Abruf ----------
  {
    uhr(2026, 11, 25, 12);
    const frisch = () => beispielDaten(new ECHTE_ZEIT(2026, 10, 25, 12));
    const dLeer = frisch();
    const vorLeer = JSON.stringify(dLeer);
    let pLeer: Paket | undefined;
    let holenFehler = '';
    try { pLeer = await holen(sitzung({ plan: [], buch: [] }) as any, () => {}, {}); }
    catch (e) { holenFehler = e instanceof Error ? e.message : String(e); }
    let uebernahmeFehler = '';
    if (pLeer) {
      try { geprueftUebernehmen(dLeer, pLeer, opt); }
      catch (e) { uebernahmeFehler = e instanceof Error ? e.message : String(e); }
    }
    gleich('D3 leerer Erstabruf: kein Erfolg, kein Zeitstempel, kein Schreibzugriff', [
      !!holenFehler || !!uebernahmeFehler,
      dLeer.einstellungen.untis?.vollAbgerufen ?? null,
      dLeer.einstellungen.untis?.abgerufen ?? null,
      JSON.stringify(dLeer) === vorLeer,
      abgleichArt(dLeer.einstellungen.untis?.vollAbgerufen) === 'voll'
    ], [true, null, null, true, true]);
    if (pLeer) {
      const dJa = frisch();
      const vorJa = JSON.stringify(dJa);
      let fehlerJa = '';
      try { geprueftUebernehmen(dJa, pLeer, opt, () => true); }
      catch (e) { fehlerJa = e instanceof Error ? e.message : String(e); }
      gleich('D3 leerer Erstabruf: allgemeine Zustimmung schaltet ihn nicht frei', [!!fehlerJa, !dJa.einstellungen.untis?.vollAbgerufen, JSON.stringify(dJa) === vorJa], [true, true, true]);
    }

    const dOhnePersonen = frisch();
    const vorOhne = JSON.stringify(dOhnePersonen);
    const pOhne = await holen(sitzung({ plan: stundenplan(), buch: [], schueler: [], bericht: () => null }) as any, () => {}, {});
    let fehlerOhne = '';
    try { geprueftUebernehmen(dOhnePersonen, pOhne, opt, () => true); }
    catch (e) { fehlerOhne = e instanceof Error ? e.message : String(e); }
    gleich('D3 Plan ohne Personen und Klassenliste: kein Erfolg trotz Zustimmung', [
      !!fehlerOhne, (pOhne.schueler?.length ?? 0) + (pOhne.stammdaten?.length ?? 0), (pOhne.termine?.length ?? 0) > 0,
      dOhnePersonen.einstellungen.untis?.vollAbgerufen ?? null, dOhnePersonen.einstellungen.untis?.abgerufen ?? null,
      JSON.stringify(dOhnePersonen) === vorOhne
    ], [true, 0, true, null, null, true]);

    // Vorhandene Stammdaten, etwa eine einzelne untisId, sind kein erfolgreicher bisheriger Vollabruf.
    const dStamm = frisch();
    dStamm.schueler[0].untisId = 98765;
    const vorStamm = JSON.stringify(dStamm);
    let fehlerStamm = '';
    try { geprueftUebernehmen(dStamm, pOhne, opt, () => true); }
    catch (e) { fehlerStamm = e instanceof Error ? e.message : String(e); }
    gleich('D3 vorhandene Stammdaten-untisId umgeht die Erstabrufprüfung nicht', [
      !!fehlerStamm, dStamm.einstellungen.untis?.vollAbgerufen ?? null, dStamm.einstellungen.untis?.abgerufen ?? null, JSON.stringify(dStamm) === vorStamm
    ], [true, null, null, true]);

    const dKursRest = frisch();
    dKursRest.kurse[0].untis = { klasseId: 1, fachId: 10 };
    const vorKursRest = JSON.stringify(dKursRest);
    let fehlerKursRest = '';
    try { geprueftUebernehmen(dKursRest, pOhne, opt, () => true); }
    catch (e) { fehlerKursRest = e instanceof Error ? e.message : String(e); }
    gleich('D3 vorhandene Kurskennung ohne Vollabruf umgeht die Erstabrufprüfung nicht', [!!fehlerKursRest, dKursRest.einstellungen.untis?.vollAbgerufen ?? null, JSON.stringify(dKursRest) === vorKursRest], [true, null, true]);

    const dNurAbgerufen = frisch();
    dNurAbgerufen.einstellungen.untis = { schule: 'testschule', benutzer: 'lehrkraft', kuerzel: 'Abc', abgerufen: '2026-11-24T11:00:00.000Z', halbjahrVon: '2026-08-24', halbjahrBis: '2027-01-29', ausfaelle: [] };
    const vorNurAbgerufen = JSON.stringify(dNurAbgerufen);
    let fehlerNurAbgerufen = '';
    try { geprueftUebernehmen(dNurAbgerufen, pOhne, opt, () => true); }
    catch (e) { fehlerNurAbgerufen = e instanceof Error ? e.message : String(e); }
    gleich('D3 Zeitstempel ohne vollAbgerufen ist kein erfolgreicher Vollabruf', [!!fehlerNurAbgerufen, dNurAbgerufen.einstellungen.untis?.vollAbgerufen ?? null, JSON.stringify(dNurAbgerufen) === vorNurAbgerufen], [true, null, true]);

    // Nach dem unbrauchbaren Versuch gelingt ein plausibler vollständiger Abruf ohne Fehlzeiten.
    const dOk = frisch();
    const pOk = await holen(sitzung({ plan: stundenplan(), buch: [] }) as any, () => {}, {});
    let fehlerOk = '';
    let eOk: any;
    try { eOk = geprueftUebernehmen(dOk, pOk, opt); }
    catch (e) { fehlerOk = e instanceof Error ? e.message : String(e); }
    const zeitOk = new ECHTE_ZEIT(2026, 10, 25, 12).toISOString();
    gleich('D3 plausibler Abruf ohne Fehlzeiten bucht Erfolg und Zeitstempel', [
      fehlerOk, eOk?.kurse > 0, eOk?.schueler > 0, eOk?.fehlzeiten, dOk.einstellungen.untis?.abgerufen, dOk.einstellungen.untis?.vollAbgerufen,
      abgleichArt(dOk.einstellungen.untis?.vollAbgerufen, new ECHTE_ZEIT(2026, 10, 25, 13)) === 'kurz'
    ], ['', true, true, 0, zeitOk, zeitOk, true]);
    const pOk2 = await holen(sitzung({ plan: stundenplan(), buch: [] }) as any, () => {}, {});
    eOk = geprueftUebernehmen(dOk, pOk2, opt);
    gleich('D3 späterer vollständiger Abruf funktioniert erneut', [eOk.schueler > 0, !!dOk.einstellungen.untis?.vollAbgerufen], [true, true]);

    // Ein erfolgreicher bisheriger Vollabruf ist vorhanden: dann greift die normale Verlustprüfung, nicht die Erstabrufprüfung.
    const dBestand = structuredClone(dOk);
    const vorBestand = JSON.stringify(dBestand);
    let fehlerBestand = '';
    try { geprueftUebernehmen(dBestand, pOhne, opt); }
    catch (e) { fehlerBestand = e instanceof Error ? e.message : String(e); }
    gleich('D3 erfolgreicher Vollabruf bleibt Bestand, pOhne löst normale Stopp-Prüfung aus', [
      !!fehlerBestand, !fehlerBestand.includes('erste WebUntis-Abruch'), JSON.stringify(dBestand) === vorBestand, !!dBestand.einstellungen.untis?.vollAbgerufen
    ], [true, true, true, true]);
  }
} finally {
  (globalThis as any).Date = ECHTE_ZEIT;
}
console.log(`untisverlauf: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
