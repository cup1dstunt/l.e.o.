// QA-1 DeepSeek: deterministische, erfundene Welt für den WebUntis-Verlauf.
// Keine echten Personen, Schulen, Konten oder Anfragen. Alle Kalender- und Stundenwerte sind fest verdrahtet.
// Diese Datei importiert absichtlich nichts aus src/, damit Sollwerte unabhängig vom Produktivcode feststehen.

export const SCHULJAHR = { start: '2026-08-24', end: '2027-01-29' };
export const SCHULJAHR_N = { startDate: 20260824, endDate: 20270129 };
export const LEHRER = { id: 77, kuerzel: 'Abc', name: 'Abc' };

export const FERIEN = [
  { name: 'Herbstferien', von: '2026-10-12', bis: '2026-10-23' },
  { name: 'Weihnachtsferien', von: '2026-12-21', bis: '2027-01-01' }
];

export const KLASSEN = [
  { id: 1, name: 'BFS 26-1', teacher1: 77, teacher2: 0 },
  { id: 2, name: 'FOS 26-1', teacher1: 88, teacher2: 0 }
];
export const FAECHER = [
  { id: 10, name: 'E', longName: 'Englisch' },
  { id: 11, name: 'M', longName: 'Mathematik' },
  { id: 12, name: 'LF', longName: 'Lernfeld' }
];
export const RAEUME = [{ id: 1, name: 'R101' }, { id: 2, name: 'R102' }, { id: 3, name: 'R201' }, { id: 4, name: 'R202' }];

export const BFS_BLOCKWOCHEN = [
  ['2026-09-14', '2026-09-15', '2026-09-16', '2026-09-17', '2026-09-18'],
  ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06'],
  ['2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19', '2026-11-20'],
  ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'],
  ['2027-01-11', '2027-01-12', '2027-01-13', '2027-01-14', '2027-01-15']
];

const TAG_MS = 86400000;
const tagNr = (iso: string) => Date.parse(iso + 'T00:00:00Z') / TAG_MS;
export const isoVonNr = (nr: number) => new Date(nr * TAG_MS).toISOString().slice(0, 10);
export const wochentag = (iso: string) => new Date(iso + 'T00:00:00Z').getUTCDay(); // 0 So, 1 Mo ... 6 Sa

export function inFerien(iso: string): boolean {
  return FERIEN.some((f) => iso >= f.von && iso <= f.bis);
}

/** Alle Kalendertage des Schuljahres, inklusive. */
export function alleTage(): string[] {
  const a = tagNr(SCHULJAHR.start), b = tagNr(SCHULJAHR.end);
  const out: string[] = [];
  for (let n = a; n <= b; n++) out.push(isoVonNr(n));
  return out;
}

/** Alle 23 Kalenderwochen (Montag bis Freitag) des Schuljahres. */
export function kalenderwochen(): string[][] {
  const out: string[][] = [];
  for (const t of alleTage()) {
    if (wochentag(t) !== 1) continue;
    const w: string[] = [];
    for (let i = 0; i < 5; i++) w.push(isoVonNr(tagNr(t) + i));
    out.push(w);
  }
  return out;
}

export interface FixtureStunde {
  datum: string;
  beginn: number;
  ende: number;
  klasse: number;
  fach: number;
  raum?: string;
  code?: 'cancelled' | 'irregular';
  lstext?: string;
  /** Vertretung: andere Lehrkraft (id 99), eigene id nur noch als orgid. */
  vertretung?: boolean;
  /** Nur zur Info, wird nicht an WebUntis geliefert. */
  notiz?: string;
}

/** Regulärer Stundenplan: BFS als Blockwochen, FOS wöchentlich (Mo E, Mi M, Fr LF). Einzel- und Doppelstunden. */
export function basisStundenplan(): FixtureStunde[] {
  const out: FixtureStunde[] = [];
  for (const w of BFS_BLOCKWOCHEN) {
    for (const datum of w) {
      if (inFerien(datum)) throw new Error('Blockwoche liegt in Ferien: ' + datum);
      out.push({ datum, beginn: 800, ende: 845, klasse: 1, fach: 10, raum: 'R101' });
      out.push({ datum, beginn: 900, ende: 1030, klasse: 1, fach: 11, raum: 'R101' });
      if (wochentag(datum) === 3) out.push({ datum, beginn: 1100, ende: 1230, klasse: 1, fach: 12, raum: 'R102' });
    }
  }
  for (const t of alleTage()) {
    if (inFerien(t)) continue;
    const wt = wochentag(t);
    if (wt === 1) out.push({ datum: t, beginn: 800, ende: 930, klasse: 2, fach: 10, raum: 'R201' });
    if (wt === 3) out.push({ datum: t, beginn: 1000, ende: 1130, klasse: 2, fach: 11, raum: 'R201' });
    if (wt === 5) out.push({ datum: t, beginn: 800, ende: 845, klasse: 2, fach: 12, raum: 'R202' });
  }
  return out;
}

export interface Person {
  id: number;
  key: string;
  vorname: string;
  nachname: string;
  gender: string;
  klasse: 'BFS 26-1' | 'FOS 26-1';
  /** Rohwert aus getStudents (verschiedene Formate, teils leer oder ungültig). */
  getBirth: string;
  /** Rohwert im Stammdaten-Bericht. Fehlt er, gilt getBirth. */
  reportBirth: string;
}

const P = (id: number, key: string, vorname: string, nachname: string, gender: string, klasse: Person['klasse'], getBirth: string, reportBirth = getBirth): Person =>
  ({ id, key, vorname, nachname, gender, klasse, getBirth, reportBirth });

export const PERSONEN: Person[] = [
  // 15 in BFS 26-1 (Blockunterricht)
  P(1001, 'B1', 'Alex', 'Gleich', 'male', 'BFS 26-1', '2008-01-15', '15.01.2008'),
  P(1002, 'B2', 'Mia', 'Ohne', 'female', 'BFS 26-1', '2008-02-20', '2008-02-20'),
  P(1003, 'B3', 'Noa', 'OhneGeburt', 'diverse', 'BFS 26-1', '', '21.02.2008'),
  P(1004, 'B4', 'Lena', 'Wechsel', 'female', 'BFS 26-1', '2008-03-10', '20080310'),
  P(1005, 'B5', 'Ben', 'Fokus', 'male', 'BFS 26-1', '06.05.2008', '2008-05-06T00:00:00.000Z'),
  P(1006, 'B6', 'Cara', 'Fokus', 'female', 'BFS 26-1', '20080607', '07.06.2008'),
  P(1007, 'B7', 'Dario', 'Klein', 'male', 'BFS 26-1', '2008-07-08T00:00:00.000Z', '2008-07-08'),
  P(1008, 'B8', 'Ema', 'Lang', 'female', 'BFS 26-1', '2008-08-09', '2008-08-09'),
  P(1009, 'B9', 'Finn', 'Mohr', 'male', 'BFS 26-1', '2008-09-10', '10.09.2008'),
  P(1010, 'B10', 'Greta', 'Nolte', 'female', 'BFS 26-1', '2008-10-11', '2008-10-11'),
  P(1011, 'B11', 'Hedi', 'Ost', 'female', 'BFS 26-1', '2008-11-12', '2008-11-12'),
  P(1012, 'B12', 'Ivo', 'Pohl', 'male', 'BFS 26-1', '31.02.2008', ''),
  P(1013, 'B13', 'Jule', 'Quandt', 'female', 'BFS 26-1', '2008-12-13', '2008-12-13'),
  P(1014, 'B14', 'Karl', 'Roth', 'male', 'BFS 26-1', '2009-01-14', '2009-01-14'),
  P(1015, 'B15', 'Lea', 'Sturm', 'female', 'BFS 26-1', '2009-02-15', '2009-02-15'),
  // 10 in FOS 26-1 (wöchentlicher Unterricht), darunter ein gleichnamiges Paar in derselben Klasse
  P(2001, 'F1', 'Alex', 'Gleich', 'male', 'FOS 26-1', '2008-04-05', '2008-04-05'),
  P(2002, 'F2', 'Jonas', 'Klein', 'male', 'FOS 26-1', '2008-05-06', '2008-05-06'),
  P(2003, 'F3', 'Jonas', 'Klein', 'male', 'FOS 26-1', '2009-06-07', '07.06.2009'),
  P(2004, 'F4', 'Nina', 'Muster', 'female', 'FOS 26-1', '0000-00-00', ''),
  P(2005, 'F5', 'Omar', 'Neu', 'male', 'FOS 26-1', '2008-08-09', '2008-08-09'),
  P(2006, 'F6', 'Paula', 'Ohm', 'female', 'FOS 26-1', '15.08.2008', '2008-08-15'),
  P(2007, 'F7', 'Quinn', 'Pohl', 'male', 'FOS 26-1', '20080910', '2008-09-10'),
  P(2008, 'F8', 'Rosa', 'Roth', 'female', 'FOS 26-1', '2008-10-11', '2008-10-11'),
  P(2009, 'F9', 'Sven', 'Quiet', 'male', 'FOS 26-1', '2008-11-12', '2008-11-12'),
  P(2010, 'F10', 'Tara', 'Sturm', 'female', 'FOS 26-1', '2008-12-13', '13.12.2008')
];

export function personNachId(id: number): Person {
  const p = PERSONEN.find((x) => x.id === id);
  if (!p) throw new Error('Unbekannte Person ' + id);
  return p;
}

export const BERICHTSPALTEN = ['id', 'foreName', 'longName', 'klasse.name', 'birthDate', 'attribute.Nachteilsausgleich'];

export interface BerichtOption {
  /** Für einzelne ids den Geburtstag im Bericht ersetzen ('' löscht die Angabe). */
  geburt?: Record<number, string>;
  /** Andere Klassenname für einzelne ids (Klassenwechsel). */
  klasse?: Record<number, string>;
  /** Andere Namen für einzelne ids. */
  name?: Record<number, { vorname: string; nachname: string }>;
  /** Zusätzliche Zeilen, z.B. doppelte ids oder fremde Personen. */
  extra?: string[];
  /** Zeilen weglassen. */
  ohne?: number[];
}

export function berichtCsvFuer(klasse: string, opt: BerichtOption = {}): string {
  const zeilen = PERSONEN.filter((p) => !opt.ohne?.includes(p.id) && (opt.klasse?.[p.id] ?? p.klasse) === klasse);
  const body = zeilen.map((p) => {
    const n = opt.name?.[p.id];
    const vorname = n?.vorname ?? p.vorname;
    const nachname = n?.nachname ?? p.nachname;
    const geburt = opt.geburt && p.id in opt.geburt ? opt.geburt[p.id] : p.reportBirth;
    return [p.id, vorname, nachname, klasse, geburt, ''].join('\t');
  });
  return [BERICHTSPALTEN.join('\t'), ...body, ...(opt.extra ?? [])].join('\n');
}

export type BuchArt = 'offen' | 'E' | 'UE' | 'verspaetung';

export interface FixtureBuch {
  /** studentId im Klassenbuch: WebUntis-Nummer oder key-Text. */
  studentId: number | string;
  datum: string;
  beginn: number;
  art: BuchArt;
  minuten?: number;
  /** Standard: [LEHRER.id]. Leer = keine Lehrkraft (ganztägig). */
  teacherIds?: (number | string)[];
  user?: string;
  grund?: string;
}

/** Buch-Zeile so bauen, wie sie getTimetableWithAbsences zurückgibt. */
export function buchUntis(z: FixtureBuch) {
  const person = PERSONEN.find((p) => p.id === z.studentId || p.key === z.studentId);
  if (!person) throw new Error('Buch-Zeile ohne bekannte Person: ' + String(z.studentId));
  const basis = z.art === 'verspaetung'
    ? { excuseStatus: 'Verspätung', absenceReason: 'V (z)', absentTime: z.minuten ?? 0 }
    : z.art === 'E' ? { excuseStatus: 'entsch.', absenceReason: 'K', absentTime: 90 }
    : z.art === 'UE' ? { excuseStatus: 'nicht entsch.', absenceReason: 'UE', absentTime: 90 }
    : { excuseStatus: '', absenceReason: 'Abw oM', absentTime: 90 };
  return {
    studentId: z.studentId,
    date: Number(z.datum.replaceAll('-', '')),
    startTime: z.beginn,
    teacherIds: z.teacherIds ?? [LEHRER.id],
    ...(z.user ? { user: z.user } : {}),
    ...basis,
    ...(z.grund ? { absenceReason: z.grund } : {})
  };
}

export const untisZahl = (iso: string) => Number(iso.replaceAll('-', ''));
export const isoAusZahl = (n: number) => {
  const s = String(n);
  return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
};

/** Kalendertage vor einem ISO-Tag (UTC-Rechnung). */
export function tageVor(iso: string, tage: number): string {
  return isoVonNr(tagNr(iso) - tage);
}

/** Unabhängige Zählung: Einheiten einer Stunde (45-Minuten-Raster, mindestens 1). */
export function sollEinheiten(beginn: number, ende: number): number {
  const m = (n: number) => Math.floor(n / 100) * 60 + (n % 100);
  return Math.max(1, Math.round((m(ende) - m(beginn)) / 45));
}

/** Unabhängige Sollwerte für gehaltene Einheiten je Kurs bis einschließlich Stichtag (ohne Ausfälle/Vertretungen). */
export function sollGehalten(plan: FixtureStunde[], bisIso: string): Record<string, number> {
  const fachName: Record<number, string> = { 10: 'Englisch', 11: 'Mathematik', 12: 'Lernfeld' };
  const klName: Record<number, string> = { 1: 'BFS 26-1', 2: 'FOS 26-1' };
  const out: Record<string, number> = {};
  for (const s of plan) {
    if (s.datum > bisIso || s.code === 'cancelled' || s.vertretung) continue;
    const key = `${klName[s.klasse]}|${fachName[s.fach]}`;
    out[key] = (out[key] ?? 0) + sollEinheiten(s.beginn, s.ende);
  }
  return out;
}
