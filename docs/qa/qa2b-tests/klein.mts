// QA 2B: kleine Sitzungssimulation auf Basis von app/tests/fixtures/untisverlauf.ts.
// Alle Personen und Daten sind erfunden. Keine Netzwerkzugriffe.
import {
  SCHULJAHR, LEHRER, KLASSEN, FAECHER, RAEUME, SCHUELER, BUCH_A, BERICHTSPALTEN,
  stundenplan, berichtCsv, type FixtureStunde, type FixtureBuch, type FixtureSchueler
} from '../../../app/tests/fixtures/untisverlauf.ts';
import { beispielDaten } from '../../../app/src/lib/beispiel.ts';

export { SCHULJAHR, LEHRER, KLASSEN, FAECHER, RAEUME, SCHUELER, BUCH_A, BERICHTSPALTEN, stundenplan, berichtCsv };
export type { FixtureStunde, FixtureBuch, FixtureSchueler };

export interface KPlanStunde extends FixtureStunde {
  /** Mehrere Klassen in einer Stunde (zusammengelegt), z. B. [1, 2]. */
  klassen?: number[];
  /** Vertretung durch andere Lehrkraft: eigene ID nur als orgid, andere als te.id. */
  vertretung?: boolean;
}

export interface KleinOption {
  plan?: KPlanStunde[];
  buch?: FixtureBuch[];
  schueler?: any[];
  klassen?: any[];
  schuljahr?: { startDate: number; endDate: number };
  bericht?: (klasseId: number) => string | null | 'fehler';
  leitungPlan?: 'normal' | 'leer' | 'fehler';
  klassenPlan?: any[];
  classreg?: any[];
  fehler?: { methode: string; ab: number };
  weekly?: (datum: number) => any;
}

const untisZahl = (iso: string) => Number(iso.replaceAll('-', ''));

export function webSchueler(rows: any[] = SCHUELER): any[] {
  return rows.map((x) => ({
    id: x.id, key: x.key, foreName: x.foreName ?? x.vorname, longName: x.longName ?? x.nachname,
    name: x.name ?? x.nachname, gender: x.gender, birthDate: x.birthDate === undefined ? x.geburt : x.birthDate
  }));
}

function buchUntis(z: FixtureBuch) {
  const art = z.art === 'verspaetung'
    ? { excuseStatus: 'Verspätung', absenceReason: 'V (z)', absentTime: z.minuten ?? 0 }
    : z.art === 'E' ? { excuseStatus: 'entsch.', absenceReason: 'K', absentTime: 90 }
    : z.art === 'UE' ? { excuseStatus: 'nicht entsch.', absenceReason: 'UE', absentTime: 90 }
    : { excuseStatus: '', absenceReason: 'Abw oM', absentTime: 90 };
  return { studentId: z.key, date: untisZahl(z.datum), startTime: z.beginn, teacherIds: (z as any).teacherIds ?? [LEHRER.kuerzel], ...art };
}

function stundeUntis(s: KPlanStunde) {
  const ids = s.klassen ?? [s.klasse];
  const k = ids.map((id) => KLASSEN.find((x) => x.id === id) ?? { id, name: `Klasse ${id}` });
  const f = FAECHER.find((x) => x.id === s.fach) ?? { id: s.fach, name: 'X', longName: 'Unbekannt' };
  const te = s.vertretung
    ? [{ id: 99, name: 'Neu', orgid: LEHRER.id }]
    : [{ id: LEHRER.id, name: LEHRER.name }];
  return {
    date: untisZahl(s.datum), startTime: s.beginn, endTime: s.ende,
    kl: k.map((x) => ({ id: x.id, name: x.name })),
    su: [{ id: f.id, name: f.name, longname: f.longName }],
    te, ro: [{ id: 1, name: 'R 101' }],
    ...(s.code ? { code: s.code } : {}), ...(s.lstext ? { lstext: s.lstext } : {})
  };
}

export function kleinSitzung(o: KleinOption = {}) {
  const aufrufe = new Map<string, number>();
  const log: string[] = [];
  const zaehle = (m: string) => {
    const n = (aufrufe.get(m) ?? 0) + 1;
    aufrufe.set(m, n);
    log.push(m);
    if (o.fehler?.methode === m && n >= o.fehler.ab) throw new Error('Simulierter Abbruch bei ' + m);
  };
  const plan = o.plan ?? (stundenplan() as KPlanStunde[]);
  const buch = o.buch ?? BUCH_A;
  const schueler = o.schueler ?? SCHUELER;
  const klassen = o.klassen ?? KLASSEN;
  const sj = o.schuljahr ?? SCHULJAHR;
  const r = async (methode: string, params: any = {}) => {
    zaehle(methode);
    if (methode === 'getCurrentSchoolyear') return { ...sj };
    if (methode === 'getKlassen') return klassen.map((k) => ({ ...k }));
    if (methode === 'getSubjects') return FAECHER.map((f) => ({ ...f }));
    if (methode === 'getRooms') return RAEUME.map((x) => ({ ...x }));
    if (methode === 'getHolidays' || methode === 'getExamTypes' || methode === 'getExams') return [];
    if (methode === 'getStudents') return webSchueler(schueler);
    if (methode === 'getTimetable') {
      const opt = params?.options ?? {};
      const el = opt.element;
      const von = Number(opt.startDate), bis = Number(opt.endDate);
      if (el?.type === 1) {
        if (o.leitungPlan === 'fehler') throw new Error('Klassenplan nicht verfügbar');
        if (o.leitungPlan === 'leer') return [];
        const q = o.klassenPlan ?? plan;
        return q.filter((x: any) => (x.klassen ?? [x.klasse]).includes(el.id) && untisZahl(x.datum) >= von && untisZahl(x.datum) <= bis).map(stundeUntis);
      }
      return plan.filter((x) => untisZahl(x.datum) >= von && untisZahl(x.datum) <= bis).map(stundeUntis);
    }
    if (methode === 'getTimetableWithAbsences') {
      const opt = params?.options ?? {};
      const von = Number(opt.startDate), bis = Number(opt.endDate);
      return buch.filter((z) => untisZahl(z.datum) >= von && untisZahl(z.datum) <= bis).map(buchUntis);
    }
    if (methode === 'getClassregEvents') return (o.classreg ?? []).map((x) => ({ ...x }));
    throw new Error('Unbekannte Abfrage: ' + methode);
  };
  const rest = async (pfad: string) => {
    zaehle('rest');
    if (pfad.startsWith('api/public/timetable/weekly/data')) {
      const datum = Number(/date=(\d{8})/.exec(pfad)?.[1] ?? 0);
      return o.weekly ? o.weekly(datum) : { data: { result: { data: { elementPeriods: {} } } } };
    }
    if (pfad.startsWith('reports.do')) {
      const id = Number(/klasseId=(\d+)/.exec(pfad)?.[1]);
      if (o.bericht) {
        const t = o.bericht(id);
        if (t === 'fehler') throw new Error('Kein Bericht');
        if (t === null) return null;
        return t;
      }
      const name = klassen.find((k) => k.id === id)?.name ?? '';
      return berichtCsv(name);
    }
    throw new Error('Unbekannter REST-Pfad: ' + pfad);
  };
  const sitzung = {
    schule: 'testschule', benutzer: 'lehrkraft', person: { typ: 2, id: LEHRER.id }, rechte: 0,
    r, rest, abmelden: async () => {}
  };
  return { sitzung, aufrufe, log };
}

export const OPT = { beispielEntfernen: true, benutzer: 'lehrkraft', schule: 'testschule' };

export function kleinDaten(clock = '2026-11-13T13:00:00+01:00'): any {
  return beispielDaten(new Date(clock));
}

export function berichtMitId(text: string, alt: string, neu: string, nurErste = true): string {
  const zeilen = text.split('\n');
  let ersetzt = false;
  return zeilen.map((z) => {
    const teile = z.split('\t');
    if (!ersetzt && teile[0] === alt) {
      if (!nurErste) return z;
      teile[0] = neu; ersetzt = true; return teile.join('\t');
    }
    return z;
  }).join('\n');
}

export function berichtZeile(id: string | number, vorname: string, nachname: string, klasse: string, geburt = '', nta = ''): string {
  return [String(id), vorname, nachname, klasse, geburt, nta].join('\t');
}

export function berichtMitZeile(text: string, zeile: string, position: 'start' | 'mitte' | 'ende'): string {
  const z = text.split('\n');
  const kopf = z[0]; const daten = z.slice(1);
  const pos = position === 'start' ? 0 : position === 'mitte' ? Math.floor(daten.length / 2) : daten.length;
  daten.splice(pos, 0, zeile);
  return [kopf, ...daten].join('\n');
}

export function ersetzeTrenner(text: string, trenner: string): string {
  return text.split('\n').map((z) => z.split('\t').join(trenner)).join('\n');
}

/** Vollständige Importschritte getrennt ausführen. Unerwartete Ausnahmen werden nicht als fachlicher Stopp akzeptiert. */
export async function holeUndUebernimm(
  sitzung: any,
  d: any,
  opt: { beispielEntfernen: boolean; benutzer: string; schule: string } = OPT,
  holenOpt: any = {},
  fragen?: (text: string) => boolean
) {
  const { holen } = await import('../../../app/src/lib/untisimport/abruf.ts');
  const { geprueftUebernehmen } = await import('../../../app/src/lib/untisimport/datencheck.ts');
  let paket: any;
  let holenFehler = '';
  try { paket = await holen(sitzung, () => {}, holenOpt); }
  catch (e) { holenFehler = e instanceof Error ? e.message : String(e); }
  let uebernahmeFehler = '';
  let ergebnis: any;
  if (paket) {
    try { ergebnis = geprueftUebernehmen(d, paket, opt, fragen); }
    catch (e) { uebernahmeFehler = e instanceof Error ? e.message : String(e); }
  }
  return { paket, holenFehler, uebernahmeFehler, ergebnis };
}