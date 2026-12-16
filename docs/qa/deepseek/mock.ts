// QA-1 DeepSeek: lokaler Mock der WebUntis-Sitzung. Keine Netzwerkzugriffe, keine echten Daten.
// Liefert bei jedem Aufruf frische Arrays/Objekte, filtert nach Datum und kann Fehler, Verzögerungen und Rechteausfälle simulieren.
import {
  SCHULJAHR_N, LEHRER, KLASSEN, FAECHER, RAEUME, FERIEN, PERSONEN, berichtCsvFuer,
  buchUntis, untisZahl, basisStundenplan, type FixtureStunde, type FixtureBuch, type BerichtOption
} from './fixture.ts';

export type BuchZeile = FixtureBuch & { roh?: any };

export interface Welt {
  schuljahr?: { startDate: number; endDate: number };
  klassen?: { id: number; name: string; teacher1: number; teacher2: number }[];
  schueler?: any[];
  plan?: FixtureStunde[];
  buch?: BuchZeile[];
  bericht?: (klasseId: number) => string | null | 'fehler';
  berichtOpt?: BerichtOption;
  ferien?: typeof FERIEN;
  leitungPlan?: 'normal' | 'leer' | 'fehler';
  classreg?: any[];
  classregFehler?: boolean;
  fehler?: { methode: string; ab: number };
  delay?: (methode: string) => Promise<void> | void;
  weekly?: (datum: number, ichId: number) => any;
}

export function schuelerAus(opt: { ohne?: number[]; name?: Record<number, { vorname: string; nachname: string }>; birth?: Record<number, string>; extra?: any[] } = {}) {
  return [
    ...PERSONEN.filter((p) => !opt.ohne?.includes(p.id)).map((p) => ({
      id: p.id, key: p.key, foreName: opt.name?.[p.id]?.vorname ?? p.vorname,
      longName: opt.name?.[p.id]?.nachname ?? p.nachname, name: opt.name?.[p.id]?.nachname ?? p.nachname,
      gender: p.gender, birthDate: opt.birth && p.id in opt.birth ? opt.birth[p.id] : p.getBirth
    })),
    ...(opt.extra ?? [])
  ];
}

function raumId(name?: string): number | undefined {
  return name ? RAEUME.find((r) => r.name === name)?.id : undefined;
}

export function stundeUntis(s: FixtureStunde) {
  const k = KLASSEN.find((x) => x.id === s.klasse)!;
  const f = FAECHER.find((x) => x.id === s.fach)!;
  const te = s.vertretung
    ? [{ id: 99, name: 'Neu', orgid: LEHRER.id }]
    : [{ id: LEHRER.id, name: LEHRER.kuerzel }];
  return {
    date: untisZahl(s.datum), startTime: s.beginn, endTime: s.ende,
    kl: [{ id: k.id, name: k.name }],
    su: [{ id: f.id, name: f.name, longname: f.longName }],
    te,
    ...(s.raum ? { ro: [{ id: raumId(s.raum) ?? 1, name: s.raum }] } : {}),
    ...(s.code ? { code: s.code } : {}),
    ...(s.lstext ? { lstext: s.lstext } : {})
  };
}

function zuUntisBuch(z: BuchZeile) {
  if (z.roh) return { ...z.roh };
  return buchUntis(z);
}

export function machSitzung(welt: Welt = {}) {
  const aufrufe = new Map<string, number>();
  const log: string[] = [];
  const plan = () => welt.plan ?? basisStundenplan();
  const schueler = () => welt.schueler ?? schuelerAus();
  const klassen = () => welt.klassen ?? KLASSEN;
  const sj = () => welt.schuljahr ?? SCHULJAHR_N;
  const zaehle = (m: string) => {
    const n = (aufrufe.get(m) ?? 0) + 1;
    aufrufe.set(m, n);
    log.push(m);
    if (welt.fehler?.methode === m && n >= welt.fehler.ab) throw new Error('Simulierter Abbruch bei ' + m);
  };
  const r = async (methode: string, params: any = {}) => {
    zaehle(methode);
    if (welt.delay) await welt.delay(methode);
    if (methode === 'getCurrentSchoolyear') return { ...sj() };
    if (methode === 'getKlassen') return klassen().map((k) => ({ ...k }));
    if (methode === 'getSubjects') return FAECHER.map((f) => ({ id: f.id, name: f.name, longName: f.longName }));
    if (methode === 'getRooms') return RAEUME.map((x) => ({ ...x }));
    if (methode === 'getHolidays') {
      return (welt.ferien ?? FERIEN).map((f) => ({ id: 0, name: f.name, longName: f.name, startDate: untisZahl(f.von), endDate: untisZahl(f.bis) }));
    }
    if (methode === 'getExamTypes') return [];
    if (methode === 'getExams') return [];
    if (methode === 'getStudents') return schueler().map((s) => ({ ...s }));
    if (methode === 'getTimetable') {
      const o = params?.options ?? {};
      const el = o.element;
      const von = Number(o.startDate), bis = Number(o.endDate);
      if (el?.type === 1) {
        if (welt.leitungPlan === 'fehler') throw new Error('Klassenplan nicht verfügbar');
        if (welt.leitungPlan === 'leer') return [];
        return plan().filter((x) => x.klasse === el.id && untisZahl(x.datum) >= von && untisZahl(x.datum) <= bis).map((x) => stundeUntis(x));
      }
      return plan().filter((x) => untisZahl(x.datum) >= von && untisZahl(x.datum) <= bis).map((x) => stundeUntis(x));
    }
    if (methode === 'getTimetableWithAbsences') {
      const o = params?.options ?? {};
      const von = Number(o.startDate), bis = Number(o.endDate);
      return (welt.buch ?? []).filter((z) => {
        const d = z.roh?.date ?? untisZahl(z.datum);
        return d >= von && d <= bis;
      }).map(zuUntisBuch);
    }
    if (methode === 'getClassregEvents') {
      if (welt.classregFehler) throw new Error('Klassenbucheinträge nicht verfügbar');
      return (welt.classreg ?? []).map((x) => ({ ...x }));
    }
    throw new Error('Unbekannte Abfrage: ' + methode);
  };
  const rest = async (pfad: string) => {
    zaehle('rest');
    if (welt.delay) await welt.delay('rest');
    if (pfad.startsWith('api/public/timetable/weekly/data')) {
      const datum = Number(/date=(\d{8})/.exec(pfad)?.[1] ?? 0);
      if (welt.weekly) return welt.weekly(datum, LEHRER.id);
      return { data: { result: { data: { elementPeriods: {} } } } };
    }
    if (pfad.startsWith('reports.do')) {
      const id = Number(/klasseId=(\d+)/.exec(pfad)?.[1]);
      if (welt.bericht) {
        const t = welt.bericht(id);
        if (t === 'fehler') throw new Error('Kein Bericht');
        if (t === null) return null;
        return t;
      }
      const name = klassen().find((k) => k.id === id)?.name ?? '';
      return berichtCsvFuer(name, welt.berichtOpt ?? {});
    }
    throw new Error('Unbekannter REST-Pfad: ' + pfad);
  };
  const sitzung = {
    schule: 'testschule', benutzer: 'lehrkraft', person: { typ: 2, id: LEHRER.id }, rechte: 0,
    r, rest, abmelden: async () => {}
  };
  return { sitzung, aufrufe, log };
}
