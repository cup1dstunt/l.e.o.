// QA 2A DeepSeek: eigene, erfundene Schulwelt fuer unabhaengige Importtests.
// Keine echten Personen, Schulen, Konten oder Netzwerkzugriffe. Alle Werte sind deterministisch
// aus einem festen Startwert abgeleitet. Die Sollwerte stammen aus dieser Datei, nicht aus dem
// geprueften Produktivcode.

export const PRUEF_SEED = 20261216;
export const LEHRER_ID = 77;
export const LEHRER_KUERZEL = 'Prf';
export const FACH_ENGLISCH = 10;
export const FACH_MATHE = 11;
export const FACH_LERNFELD = 12;

export interface Halbjahr {
  index: number;
  schuljahr: 1 | 2;
  name: string;
  von: string;
  bis: string;
  startDate: number;
  endDate: number;
  eigeneKlassen: number[];
}

/** Zwei Schuljahre, je zwei Halbjahre. Die Perioden sind erfunden, liegen aber um echte Berliner Zeitumstellungen. */
export const HALBJAHRE: Halbjahr[] = [
  { index: 0, schuljahr: 1, name: '2025/26 H1', von: '2025-08-25', bis: '2026-01-30', startDate: 20250825, endDate: 20260130, eigeneKlassen: [1, 2, 6, 7] },
  { index: 1, schuljahr: 1, name: '2025/26 H2', von: '2026-02-02', bis: '2026-07-03', startDate: 20260202, endDate: 20260703, eigeneKlassen: [1, 2, 6, 7] },
  { index: 2, schuljahr: 2, name: '2026/27 H1', von: '2026-08-24', bis: '2027-01-29', startDate: 20260824, endDate: 20270129, eigeneKlassen: [11, 12, 16, 17] },
  { index: 3, schuljahr: 2, name: '2026/27 H2', von: '2027-02-01', bis: '2027-07-02', startDate: 20270201, endDate: 20270702, eigeneKlassen: [11, 12, 16, 17] }
];

export const FERIEN = [
  { name: 'Herbstferien', von: '2025-10-06', bis: '2025-10-17' },
  { name: 'Weihnachtsferien', von: '2025-12-22', bis: '2026-01-02' },
  { name: 'Osterferien', von: '2026-03-30', bis: '2026-04-10' },
  { name: 'Herbstferien', von: '2026-10-12', bis: '2026-10-23' },
  { name: 'Weihnachtsferien', von: '2026-12-21', bis: '2027-01-01' },
  { name: 'Osterferien', von: '2027-03-22', bis: '2027-04-02' }
];

export interface Klasse {
  id: number;
  name: string;
  schuljahr: 1 | 2;
  zweig: 'BFS' | 'FOS';
}

export interface Person {
  id: number;
  key: string;
  vorname: string;
  nachname: string;
  gender: 'male' | 'female' | 'diverse';
  geburt: string;
  /* Klasse je Halbjahr; leer bedeutet nicht eingeschult oder ausgetreten. */
  klasseHj: [string, string, string, string];
  austritt?: string;
}

export interface Schule {
  seed: number;
  personen: Person[];
  klassen: Klasse[];
}

export interface Stunde {
  datum: string;
  beginn: number;
  ende: number;
  klasseId: number;
  fachId: number;
  raum?: string;
  code?: string;
}

export interface BuchZeile {
  studentId: number | string;
  datum: string;
  beginn: number;
  art: 'offen' | 'E' | 'UE' | 'verspaetung';
  minuten?: number;
}

export interface Welt {
  schule: Schule;
  halbjahr: Halbjahr;
  plan: Stunde[];
  buch: BuchZeile[];
  schueler?: any[];
  bericht?: (klasseId: number) => string | null;
  leitungPlan?: 'normal' | 'leer' | 'fehler';
  fehler?: { methode: string; ab: number };
  delay?: (methode: string) => Promise<void> | void;
}

// ---------- Kalenderarithmetik ueber UTC-Tage ----------

const TAG_MS = 86400000;
export const tagNr = (iso: string) => Date.parse(iso + 'T00:00:00Z') / TAG_MS;
export const isoVonNr = (nr: number) => new Date(nr * TAG_MS).toISOString().slice(0, 10);
export const wochentag = (iso: string) => new Date(iso + 'T00:00:00Z').getUTCDay();
export const alleTage = (von: string, bis: string): string[] => {
  const out: string[] = [];
  for (let n = tagNr(von); n <= tagNr(bis); n++) out.push(isoVonNr(n));
  return out;
};
export const inFerien = (iso: string) => FERIEN.some((f) => iso >= f.von && iso <= f.bis);
export const untisZahl = (iso: string) => Number(iso.replaceAll('-', ''));

/** Unabhaengige Altersrechnung in ganzen Jahren zum Stichtag. */
export function alterAm(geburt: string, stichtag: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(geburt)) return NaN;
  const [gj, gm, gt] = geburt.split('-').map(Number);
  const [sj, sm, st] = stichtag.split('-').map(Number);
  return sj - gj - (sm < gm || (sm === gm && st < gt) ? 1 : 0);
}

// ---------- Determinierter Zufall ----------

function mulberry32(start: number) {
  let a = start >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const VORNAMEN = ['Ayda', 'Benno', 'Ceyda', 'Dorian', 'Elif', 'Fiete', 'Gulnaz', 'Henri', 'Ipek', 'Jarno', 'Kira', 'Leif', 'Marisol', 'Nico', 'Ozan', 'Pia', 'Quirin', 'Rhea', 'Selin', 'Timo', 'Ulla', 'Viktor', 'Wanda', 'Yusra', 'Zeno'];
const NACHNAMEN = ['Albers', 'Berken', 'Cimen', 'Dorn', 'Ebert', 'Fink', 'Graf', 'Halm', 'Illner', 'Jung', 'Kern', 'Lohr', 'Mert', 'Nolten', 'Ortmann', 'Pahl', 'Quint', 'Ried', 'Saal', 'Tietz', 'Ulrich', 'Vogt', 'Wenzel', 'Yildiz', 'Zander'];

const KLASSEN: Klasse[] = [
  ...[1, 2, 3, 4, 5].map((i) => ({ id: i, name: `BFS 25-${i}`, schuljahr: 1 as const, zweig: 'BFS' as const })),
  ...[1, 2, 3, 4, 5].map((i) => ({ id: 5 + i, name: `FOS 25-${i}`, schuljahr: 1 as const, zweig: 'FOS' as const })),
  ...[1, 2, 3, 4, 5].map((i) => ({ id: 10 + i, name: `BFS 26-${i}`, schuljahr: 2 as const, zweig: 'BFS' as const })),
  ...[1, 2, 3, 4, 5].map((i) => ({ id: 15 + i, name: `FOS 26-${i}`, schuljahr: 2 as const, zweig: 'FOS' as const })),
  ...[6, 7, 8, 9, 10].map((i, k) => ({ id: 21 + k, name: `BFS 26-${i}`, schuljahr: 2 as const, zweig: 'BFS' as const })),
  ...[6, 7, 8, 9, 10].map((i, k) => ({ id: 26 + k, name: `FOS 26-${i}`, schuljahr: 2 as const, zweig: 'FOS' as const }))
];
export const KLASSEN_LISTE = KLASSEN;

const klasseName = (id: number) => KLASSEN.find((k) => k.id === id)!.name;
const klasseIdVon = (name: string) => KLASSEN.find((k) => k.name === name)?.id ?? 0;

function verschiebeKlasse(id: number, schritte: number): number {
  const k = KLASSEN.find((x) => x.id === id)!;
  const block = k.zweig === 'BFS' ? (k.schuljahr === 1 ? [1, 2, 3, 4, 5] : (id <= 15 ? [11, 12, 13, 14, 15] : [21, 22, 23, 24, 25]))
    : (k.schuljahr === 1 ? [6, 7, 8, 9, 10] : (id <= 20 ? [16, 17, 18, 19, 20] : [26, 27, 28, 29, 30]));
  const pos = block.indexOf(id);
  return block[(pos + schritte + block.length) % block.length];
}

/**
 * Erzeugt 500 erfundene Personen ueber zwei Schuljahre:
 * 250 in 2025/26, davon 50 Austritte und 200 Wechsel ins zweite Schuljahr,
 * dazu 250 neue Personen in 2026/27. Klassenwechsel an beiden Halbjahresgrenzen,
 * viele Volljaehrige im zweiten Schuljahr, gleiche Namen bei verschiedenen IDs.
 */
export function erzeugeSchule(seed = PRUEF_SEED): Schule {
  const rnd = mulberry32(seed);
  const personen: Person[] = [];
  const nameFuer = (i: number) => {
    const v = VORNAMEN[Math.floor(rnd() * VORNAMEN.length)];
    const n = NACHNAMEN[Math.floor(rnd() * NACHNAMEN.length)];
    return { vorname: v, nachname: n };
  };
  for (let i = 0; i < 500; i++) {
    const id = 10001 + i;
    const nm = nameFuer(i);
    const bj = 2007 + (i % 4); // 2007 bis 2010, Mischung aus volljaehrig und minderjaehrig
    const bm = 1 + Math.floor(rnd() * 12);
    const bt = 1 + Math.floor(rnd() * 28);
    const geburt = `${bj}-${String(bm).padStart(2, '0')}-${String(bt).padStart(2, '0')}`;
    const gender: Person['gender'] = i % 2 === 0 ? 'female' : (i % 5 === 0 ? 'diverse' : 'male');
    let klasseHj: Person['klasseHj'] = ['', '', '', ''];
    let austritt: string | undefined;

    if (i < 250) {
      const start = (i % 10) + 1; // 1..10, je 25 Personen
      klasseHj[0] = klasseName(start);
      if (i < 20) {
        austritt = '2026-01-30'; // Austritt an der Halbjahresgrenze
        // kein H2
      } else if (i < 50) {
        klasseHj[1] = klasseName(start);
        austritt = '2026-07-03'; // Austritt am Schuljahresende
      } else {
        let h2 = i >= 50 && i < 70 ? verschiebeKlasse(start, i % 2 === 0 ? 1 : 2) : start;
        if (i >= 70 && i < 110) {
          // Wechsel zum zweiten Schuljahr, teilweise auch zwischen BFS und FOS
          const ziel = i % 2 === 0 ? verschiebeKlasse(start, 2) : start;
          h2 = ziel;
        }
        klasseHj[1] = klasseName(h2);
        // Wechsel ins zweite Schuljahr: Hochstufung, bei 40 Personen zugleich Zweig- oder Klassenwechsel.
        let k2 = start + 10;
        if (i >= 70 && i < 110) k2 = verschiebeKlasse(k2, 1);
        klasseHj[2] = klasseName(k2);
        if (i >= 150 && i < 165) {
          austritt = '2027-01-29'; // Austritt an der Halbjahresgrenze 2026/27
        } else if (i >= 110 && i < 150) {
          klasseHj[3] = klasseName(verschiebeKlasse(k2, 2));
        } else {
          klasseHj[3] = klasseName(k2);
        }
      }
    } else {
      const start = 21 + ((i - 250) % 10); // BFS/FOS 26-6 bis 26-10, je 25 Personen
      klasseHj[2] = klasseName(start);
      if (i >= 475 && i < 490) {
        austritt = '2027-01-29';
      } else {
        klasseHj[3] = klasseName(verschiebeKlasse(start, 1));
      }
    }
    personen.push({ id, key: `S${i}`, ...nm, gender, geburt, klasseHj, austritt });
  }
  // Gleiche Namen bei verschiedenen IDs, auch innerhalb eigener Klassen.
  personen[51].vorname = personen[50].vorname;
  personen[51].nachname = personen[50].nachname;
  personen[61].vorname = personen[60].vorname;
  personen[61].nachname = personen[60].nachname;
  personen[251].vorname = personen[250].vorname;
  personen[251].nachname = personen[250].nachname;
  return { seed, personen, klassen: KLASSEN };
}

export function klasseFuer(p: Person, hjIndex: number): string {
  return p.klasseHj[hjIndex] ?? '';
}

export function personenInKlasse(schule: Schule, klasseId: number, hjIndex: number): Person[] {
  const name = klasseName(klasseId);
  return schule.personen.filter((p) => klasseFuer(p, hjIndex) === name);
}

export function eigeneKlassenIds(hj: Halbjahr): number[] {
  return hj.eigeneKlassen;
}

export function eigeneSchueler(schule: Schule, hj: Halbjahr): Person[] {
  const namen = new Set(hj.eigeneKlassen.map(klasseName));
  return schule.personen.filter((p) => namen.has(klasseFuer(p, hj.index)));
}

export function istEigenePerson(schule: Schule, personId: number, hj: Halbjahr): boolean {
  return eigeneSchueler(schule, hj).some((p) => p.id === personId);
}

// ---------- Stundenplan, Klassenbuch, Berichte ----------

const zeitText = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

export function erzeugePlan(schule: Schule, hj: Halbjahr, opt: { bis?: string } = {}): Stunde[] {
  const plan: Stunde[] = [];
  const bis = opt.bis ?? hj.bis;
  const tage = alleTage(hj.von, bis).filter((t) => {
    const wt = wochentag(t);
    return wt >= 1 && wt <= 5 && !inFerien(t);
  });
  hj.eigeneKlassen.forEach((klasseId, j) => {
    const beginn = 800 + j * 100;
    const kuerzel = klasseName(klasseId);
    for (const datum of tage) {
      const wt = wochentag(datum);
      if (wt === 1 || wt === 3) plan.push({ datum, beginn, ende: beginn + 45, klasseId, fachId: FACH_ENGLISCH, raum: `R10${(j % 4) + 1}` });
      if (wt === 2) plan.push({ datum, beginn, ende: beginn + 45, klasseId, fachId: FACH_MATHE, raum: `R20${(j % 4) + 1}` });
      if (wt === 4) plan.push({ datum, beginn, ende: beginn + 90, klasseId, fachId: FACH_MATHE, raum: `R20${(j % 4) + 1}` });
      // Eine ausgefallene Stunde je Klasse und Halbjahr, damit der Plan nicht nur gerade Zahlen hat.
      if (datum === tage[Math.min(4, tage.length - 1)] && wt === 1) {
        const letzte = plan[plan.length - 1];
        if (letzte && letzte.klasseId === klasseId && letzte.datum === datum) letzte.code = 'cancelled';
      }
    }
    void kuerzel;
  });
  return plan;
}

/** Klassenbuch mit genau `anzahl` Zeilen, verteilt auf die eigenen Klassen. */
export function erzeugeBuch(schule: Schule, hj: Halbjahr, plan: Stunde[], anzahl = 60): BuchZeile[] {
  const out: BuchZeile[] = [];
  const proKlasse = Math.max(1, Math.floor(anzahl / hj.eigeneKlassen.length));
  const arten: BuchZeile['art'][] = ['offen', 'E', 'UE', 'verspaetung'];
  let gesamt = 0;
  hj.eigeneKlassen.forEach((klasseId, j) => {
    const rooster = personenInKlasse(schule, klasseId, hj.index);
    if (!rooster.length) return;
    const stunden = plan.filter((s) => s.klasseId === klasseId && !s.code);
    // Jede dritte Stunde, damit die Zeilen ueber das Halbjahr verteilt sind.
    let genommen = 0;
    const gesehen = new Set<string>();
    for (let k = j; k < stunden.length && genommen < proKlasse && gesamt < anzahl; k += 3) {
      const st = stunden[k];
      const p = rooster[(k + j) % rooster.length];
      const schluessel = `${p.id}|${st.datum}|${st.beginn}`;
      if (gesehen.has(schluessel)) continue;
      gesehen.add(schluessel);
      const art = arten[(genommen + j) % arten.length];
      out.push({ studentId: p.id, datum: st.datum, beginn: st.beginn, art, ...(art === 'verspaetung' ? { minuten: 5 + (genommen % 15) } : {}) });
      genommen++;
      gesamt++;
    }
  });
  return out;
}

const BERICHT_SPALTEN = ['id', 'foreName', 'longName', 'klasse.name', 'birthDate', 'attribute.Nachteilsausgleich'];

export function geburtsText(geburt: string): string {
  const [j, m, t] = geburt.split('-');
  return `${t}.${m}.${j}`;
}

export function berichtCsv(schule: Schule, klasseId: number, hjIndex: number, opt: { extra?: string[]; ohne?: number[]; nurId?: boolean } = {}): string {
  const name = klasseName(klasseId);
  const zeilen = personenInKlasse(schule, klasseId, hjIndex)
    .filter((p) => !opt.ohne?.includes(p.id))
    .map((p) => [p.id, p.vorname, p.nachname, name, opt.nurId ? p.geburt : geburtsText(p.geburt), ''].join('\t'));
  return [BERICHT_SPALTEN.join('\t'), ...zeilen, ...(opt.extra ?? [])].join('\n');
}

export function schuelerZeilen(schule: Schule): any[] {
  return schule.personen.map((p) => ({
    id: p.id, key: p.key, foreName: p.vorname, longName: p.nachname, name: p.nachname, gender: p.gender,
    birthDate: p.geburt
  }));
}

function buchRoh(z: BuchZeile) {
  const basis = z.art === 'verspaetung'
    ? { excuseStatus: 'Verspaetung', absenceReason: 'V (z)', absentTime: z.minuten ?? 0 }
    : z.art === 'E' ? { excuseStatus: 'entsch.', absenceReason: 'K', absentTime: 90 }
    : z.art === 'UE' ? { excuseStatus: 'nicht entsch.', absenceReason: 'UE', absentTime: 90 }
    : { excuseStatus: '', absenceReason: 'Abw oM', absentTime: 90 };
  return { studentId: z.studentId, date: untisZahl(z.datum), startTime: z.beginn, teacherIds: [LEHRER_ID], ...basis };
}

export interface SitzungsMock {
  sitzung: any;
  aufrufe: Map<string, number>;
  log: string[];
}

export function machSitzung(welt: Welt): SitzungsMock {
  const aufrufe = new Map<string, number>();
  const log: string[] = [];
  const zaehle = (m: string) => {
    const n = (aufrufe.get(m) ?? 0) + 1;
    aufrufe.set(m, n);
    log.push(m);
    if (welt.fehler?.methode === m && n >= welt.fehler.ab) throw new Error('Simulierter Abbruch bei ' + m);
  };
  const klassen = () => welt.schule.klassen;
  const plan = () => welt.plan;
  const buch = () => welt.buch;
  const r = async (methode: string, params: any = {}) => {
    zaehle(methode);
    if (welt.delay) await welt.delay(methode);
    if (methode === 'getCurrentSchoolyear') return { startDate: welt.halbjahr.startDate, endDate: welt.halbjahr.endDate };
    if (methode === 'getKlassen') {
      return klassen().filter((k) => k.schuljahr === welt.halbjahr.schuljahr).map((k) => ({ id: k.id, name: k.name, teacher1: LEHRER_ID, teacher2: 0 }));
    }
    if (methode === 'getSubjects') return [{ id: FACH_ENGLISCH, name: 'E', longName: 'Englisch' }, { id: FACH_MATHE, name: 'M', longName: 'Mathematik' }, { id: FACH_LERNFELD, name: 'LF', longName: 'Lernfeld' }];
    if (methode === 'getRooms') return [{ id: 1, name: 'R101' }, { id: 2, name: 'R102' }, { id: 3, name: 'R201' }, { id: 4, name: 'R202' }];
    if (methode === 'getHolidays') return FERIEN.map((f, i) => ({ id: i + 1, name: f.name, longName: f.name, startDate: untisZahl(f.von), endDate: untisZahl(f.bis) }));
    if (methode === 'getExamTypes') return [];
    if (methode === 'getExams') return [];
    if (methode === 'getStudents') {
      const quelle = welt.schueler ?? schuelerZeilen(welt.schule);
      return quelle.map((s) => ({ ...s }));
    }
    if (methode === 'getTimetable') {
      const o = params?.options ?? {};
      const el = o.element;
      const von = Number(o.startDate), bis = Number(o.endDate);
      if (el?.type === 1) {
        if (welt.leitungPlan === 'fehler') throw new Error('Klassenplan nicht verfuegbar');
        if (welt.leitungPlan === 'leer') return [];
        return plan().filter((x) => x.klasseId === el.id && untisZahl(x.datum) >= von && untisZahl(x.datum) <= bis).map((x) => stundeUntis(x));
      }
      return plan().filter((x) => untisZahl(x.datum) >= von && untisZahl(x.datum) <= bis).map((x) => stundeUntis(x));
    }
    if (methode === 'getTimetableWithAbsences') {
      const o = params?.options ?? {};
      const von = Number(o.startDate), bis = Number(o.endDate);
      return buch().filter((z) => untisZahl(z.datum) >= von && untisZahl(z.datum) <= bis).map((z) => buchRoh(z));
    }
    if (methode === 'getClassregEvents') return [];
    throw new Error('Unbekannte Abfrage: ' + methode);
  };
  const rest = async (pfad: string) => {
    zaehle('rest');
    if (welt.delay) await welt.delay('rest');
    if (pfad.startsWith('api/public/timetable/weekly/data')) return { data: { result: { data: { elementPeriods: {} } } } };
    if (pfad.startsWith('reports.do')) {
      const id = Number(/klasseId=(\d+)/.exec(pfad)?.[1]);
      if (welt.bericht) return welt.bericht(id);
      const k = klassen().find((x) => x.id === id);
      if (!k) return null;
      return berichtCsv(welt.schule, id, welt.halbjahr.index);
    }
    throw new Error('Unbekannter REST-Pfad: ' + pfad);
  };
  const sitzung = {
    schule: 'testschule', benutzer: 'lehrkraft', person: { typ: 2, id: LEHRER_ID }, rechte: 0,
    r, rest, abmelden: async () => {}
  };
  return { sitzung, aufrufe, log };
}

function stundeUntis(s: Stunde) {
  const k = weltKlasse(s.klasseId);
  const fach = s.fachId === FACH_ENGLISCH ? { id: FACH_ENGLISCH, name: 'E', longname: 'Englisch' }
    : s.fachId === FACH_MATHE ? { id: FACH_MATHE, name: 'M', longname: 'Mathematik' }
    : { id: FACH_LERNFELD, name: 'LF', longname: 'Lernfeld' };
  return {
    date: untisZahl(s.datum), startTime: s.beginn, endTime: s.ende,
    kl: [{ id: s.klasseId, name: k }],
    su: [fach],
    te: [{ id: LEHRER_ID, name: LEHRER_KUERZEL }],
    ...(s.raum ? { ro: [{ id: 1, name: s.raum }] } : {}),
    ...(s.code ? { code: s.code } : {})
  };
}
const weltKlasse = (id: number) => KLASSEN.find((k) => k.id === id)!.name;

// ---------- Feste Uhr, auch fuer Zeitumstellungen ----------

const ECHTE_ZEIT = Date;
let festeZeit = new ECHTE_ZEIT('2026-11-25T13:00:00+01:00').getTime();

export class TestUhr extends ECHTE_ZEIT {
  constructor(...args: any[]) {
    if (args.length === 0) super(festeZeit);
    else if (args.length === 1) super(args[0]);
    else super(args[0], args[1], args[2] ?? 1, args[3] ?? 0, args[4] ?? 0, args[5] ?? 0, args[6] ?? 0);
  }
  static now() { return festeZeit; }
}

export function uhr(iso: string) {
  const neu = ECHTE_ZEIT.parse(iso);
  if (!Number.isFinite(neu)) throw new Error('Ungueltige Uhrzeit: ' + iso);
  festeZeit = neu;
}
export function uhrEin() { (globalThis as any).Date = TestUhr; }
export function uhrAus() { (globalThis as any).Date = ECHTE_ZEIT; }
export function jetztIso() { return new ECHTE_ZEIT(festeZeit).toISOString(); }

// ---------- Kleine Ausgangsdaten ohne Produktivbeispiel ----------

export function leereDaten(): any {
  return {
    version: 1, schueler: [], kurse: [], mitarbeit: [], fehlzeiten: [], verspaetungen: [], notizen: [],
    nachschreiben: [], termine: [], material: [], stundenplan: [],
    einstellungen: { navigation: 'links', theme: 'system', stundenendeHinweis: true, liveAnsicht: 'sitzplan', liveSitzplanStandard: true, sperreMinuten: 15, eingerichtet: false }
  };
}

export const KURS_KEYS = (hj: Halbjahr) => hj.eigeneKlassen.flatMap((id) => [`${id}-${FACH_ENGLISCH}`, `${id}-${FACH_MATHE}`]);

export function eigeneRosterIds(schule: Schule, hj: Halbjahr): number[] {
  return eigeneSchueler(schule, hj).map((p) => p.id).sort((a, b) => a - b);
}

export function standardWelt(schule: Schule, hjIndex: number, opt: { buch?: BuchZeile[]; anzahlBuch?: number } = {}): Welt {
  const hj = HALBJAHRE[hjIndex];
  const plan = erzeugePlan(schule, hj);
  const buch = opt.buch ?? erzeugeBuch(schule, hj, plan, opt.anzahlBuch ?? 60);
  return { schule, halbjahr: hj, plan, buch };
}