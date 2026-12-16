// QA 2C: erfundene, deterministische Schulwelt mit 500 Personen, 30 Klassen,
// zwei Schuljahren (vier Halbjahren), Klassenwechseln, Austritt, Rückkehr,
// Volljährigkeit und den Berliner Zeitumstellungen. Keine echten Daten, kein Netz.
export const PRUEF_SEED = 20261216;
export const LEHRER_ID = 77;
export const LEHRER_KUERZEL = 'Prf';
export const FACH_ENGLISCH = 10;
export const FACH_MATHE = 11;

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

export const HALBJAHRE: Halbjahr[] = [
  { index: 0, schuljahr: 1, name: '2025/26 H1', von: '2025-08-25', bis: '2026-01-30', startDate: 20250825, endDate: 20260130, eigeneKlassen: [1, 2, 9, 10] },
  { index: 1, schuljahr: 1, name: '2025/26 H2', von: '2026-02-02', bis: '2026-07-03', startDate: 20260202, endDate: 20260703, eigeneKlassen: [1, 2, 9, 10] },
  { index: 2, schuljahr: 2, name: '2026/27 H1', von: '2026-08-24', bis: '2027-01-29', startDate: 20260824, endDate: 20270129, eigeneKlassen: [16, 17, 24, 25] },
  { index: 3, schuljahr: 2, name: '2026/27 H2', von: '2027-02-01', bis: '2027-07-02', startDate: 20270201, endDate: 20270702, eigeneKlassen: [16, 17, 24, 25] }
];

export const FERIEN = [
  { name: 'Herbstferien', von: '2025-10-06', bis: '2025-10-17' },
  { name: 'Weihnachtsferien', von: '2025-12-22', bis: '2026-01-02' },
  { name: 'Winterferien', von: '2026-02-09', bis: '2026-02-13' },
  { name: 'Osterferien', von: '2026-03-30', bis: '2026-04-10' },
  { name: 'Herbstferien', von: '2026-10-12', bis: '2026-10-23' },
  { name: 'Weihnachtsferien', von: '2026-12-21', bis: '2027-01-01' },
  { name: 'Winterferien', von: '2027-02-08', bis: '2027-02-12' },
  { name: 'Osterferien', von: '2027-03-22', bis: '2027-04-02' }
];

export interface Klasse { id: number; name: string; schuljahr: 1 | 2; zweig: 'BFS' | 'FOS'; }
export interface Person {
  id: number;
  key: string;
  vorname: string;
  nachname: string;
  gender: 'male' | 'female' | 'diverse';
  geburt: string;
  klasseHj: [string, string, string, string];
  austritt?: string;
  eintritt?: string;
  rueckkehr?: string;
}
export interface Schule { seed: number; personen: Person[]; klassen: Klasse[]; }

export interface Stunde {
  datum: string;
  beginn: number;
  ende: number;
  klasseId: number;
  klassen?: number[];
  fachId: number;
  raum?: string;
  code?: string;
  lehrer?: number[];
  orgLehrer?: number;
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
  fehler?: { methode?: string; ab?: number };
  delay?: (methode: string) => Promise<void> | void;
  extraMethoden?: Record<string, (params: any) => any>;
}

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

/** Unabhängige Altersrechnung in ganzen Jahren zum Stichtag. */
export function alterAm(geburt: string, stichtag: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(geburt)) return NaN;
  const [gj, gm, gt] = geburt.split('-').map(Number);
  const [sj, sm, st] = stichtag.split('-').map(Number);
  return sj - gj - (sm < gm || (sm === gm && st < gt) ? 1 : 0);
}

export function mulberry32(start: number) {
  let a = start >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Kstufe = 'BFS' | 'FOS';
const KLASSEN: Klasse[] = [];
for (let i = 1; i <= 8; i++) KLASSEN.push({ id: i, name: `BFS 25-${i}`, schuljahr: 1, zweig: 'BFS' });
for (let i = 1; i <= 7; i++) KLASSEN.push({ id: 8 + i, name: `FOS 25-${i}`, schuljahr: 1, zweig: 'FOS' });
for (let i = 1; i <= 8; i++) KLASSEN.push({ id: 15 + i, name: `BFS 26-${i}`, schuljahr: 2, zweig: 'BFS' });
for (let i = 1; i <= 7; i++) KLASSEN.push({ id: 23 + i, name: `FOS 26-${i}`, schuljahr: 2, zweig: 'FOS' });
export const KLASSEN_LISTE = KLASSEN;
const klasseName = (id: number) => KLASSEN.find((k) => k.id === id)!.name;
export const klasseIdVon = (name: string) => KLASSEN.find((k) => k.name === name)?.id ?? 0;

const VORNAMEN = ['Alina', 'Baran', 'Ceren', 'Dario', 'Emre', 'Frida', 'Gero', 'Hale', 'Ilias', 'Josef', 'Karla', 'Lenn', 'Mina', 'Nolan', 'Orhan', 'Pelin', 'Quirin', 'Rania', 'Sami', 'Tessa', 'Umut', 'Vera', 'Wim', 'Yara', 'Zeno'];
const NACHNAMEN = ['Ackermann', 'Berger', 'Cakir', 'Dornbach', 'Engelmann', 'Finke', 'Gries', 'Hofmann', 'Ivanov', 'Jentsch', 'Kraus', 'Lohmann', 'Mertens', 'Nowak', 'Ostrowski', 'Peters', 'Quandt', 'Riedel', 'Sander', 'Timm', 'Uhlig', 'Voss', 'Wendt', 'Yilmaz', 'Ziegler'];

/**
 * 500 Personen: 250 im ersten Schuljahr, 250 im zweiten. Klassenwechsel an
 * Halbjahresgrenzen, Austritte, Rückkehr nach einem halben Jahr, Geburtsdaten
 * über die Volljährigkeitsgrenze und einzelne Geburtstage an Zeitumstellungstagen.
 */
export function erzeugeSchule(seed = PRUEF_SEED): Schule {
  const rnd = mulberry32(seed);
  const personen: Person[] = [];
  for (let i = 0; i < 500; i++) {
    const id = 20001 + i;
    const vorname = VORNAMEN[Math.floor(rnd() * VORNAMEN.length)];
    const nachname = NACHNAMEN[Math.floor(rnd() * NACHNAMEN.length)];
    const bj = 2007 + (i % 4);
    const bm = 1 + Math.floor(rnd() * 12);
    const bt = 1 + Math.floor(rnd() * 28);
    let geburt = `${bj}-${String(bm).padStart(2, '0')}-${String(bt).padStart(2, '0')}`;
    if (i % 47 === 0) geburt = `${bj}-03-29`; // Geburtstag an der Frühjahrsumstellung
    if (i % 53 === 0) geburt = `${bj}-10-25`; // Geburtstag an der Herbstumstellung
    const gender: Person['gender'] = i % 2 === 0 ? 'female' : (i % 5 === 0 ? 'diverse' : 'male');
    let klasseHj: Person['klasseHj'] = ['', '', '', ''];
    let austritt: string | undefined;
    let eintritt: string | undefined;
    let rueckkehr: string | undefined;
    if (i < 250) {
      const start = 1 + ((i * 7) % 15);
      klasseHj[0] = klasseName(start);
      if (i % 11 === 0) {
        austritt = '2026-01-30';
      } else if (i % 17 === 0) {
        austritt = '2026-07-03';
      } else {
        let h1 = start;
        if (i % 7 === 0) h1 = ((start - 1 + 1) % 15) + 1;
        if (i % 23 === 0) {
          // Rückkehr: ein Halbjahr pausiert, danach wieder in einer Klasse
          klasseHj[1] = '';
          austritt = '2026-07-03';
          eintritt = '2027-02-01';
          rueckkehr = '2027-02-01';
          klasseHj[3] = klasseName(16 + ((i * 3) % 15));
        } else {
          klasseHj[1] = klasseName(h1);
          if (i % 13 === 0) {
            // Austritt zum Schuljahresende
            austritt = '2026-07-03';
          } else {
            const k2 = 16 + ((i * 11 + 3) % 15);
            if (i % 29 === 0) {
              // Pause im ersten Halbjahr des zweiten Schuljahres, Rückkehr im zweiten
              klasseHj[2] = '';
              eintritt = '2027-02-01';
              rueckkehr = '2027-02-01';
              klasseHj[3] = klasseName(k2);
            } else {
              klasseHj[2] = klasseName(k2);
              klasseHj[3] = klasseName(i % 19 === 0 ? 16 + ((k2 - 16 + 1) % 15) : k2);
            }
          }
        }
      }
    } else {
      const start = 16 + ((i * 5) % 15);
      klasseHj[2] = klasseName(start);
      if (i % 31 === 0) {
        austritt = '2027-01-29';
      } else {
        klasseHj[3] = klasseName(i % 19 === 0 ? 16 + ((start - 16 + 2) % 15) : start);
      }
    }
    personen.push({ id, key: `S${i}`, vorname, nachname, gender, geburt, klasseHj, ...(austritt ? { austritt } : {}), ...(eintritt ? { eintritt } : {}), ...(rueckkehr ? { rueckkehr } : {}) });
  }
  // Absichtlich gleiche Namen bei verschiedenen Personen und Klassen.
  personen[20].vorname = personen[19].vorname; personen[20].nachname = personen[19].nachname;
  personen[60].vorname = personen[59].vorname; personen[60].nachname = personen[59].nachname;
  personen[270].vorname = personen[269].vorname; personen[270].nachname = personen[269].nachname;
  personen[330].vorname = personen[329].vorname; personen[330].nachname = personen[329].nachname;
  return { seed, personen, klassen: KLASSEN };
}

export const klasseFuer = (p: Person, hjIndex: number): string => p.klasseHj[hjIndex] ?? '';

export function personenInKlasse(schule: Schule, klasseId: number, hjIndex: number): Person[] {
  const name = klasseName(klasseId);
  return schule.personen.filter((p) => klasseFuer(p, hjIndex) === name);
}

export function eigeneSchueler(schule: Schule, hj: Halbjahr): Person[] {
  const namen = new Set(hj.eigeneKlassen.map(klasseName));
  return schule.personen.filter((p) => namen.has(klasseFuer(p, hj.index)));
}

export function eigeneRosterIds(schule: Schule, hj: Halbjahr): number[] {
  return eigeneSchueler(schule, hj).map((p) => p.id).sort((a, b) => a - b);
}

export function erzeugePlan(schule: Schule, hj: Halbjahr, opt: { bis?: string } = {}): Stunde[] {
  const plan: Stunde[] = [];
  const bis = opt.bis ?? hj.bis;
  const tage = alleTage(hj.von, bis).filter((t) => {
    const wt = wochentag(t);
    return wt >= 1 && wt <= 5 && !inFerien(t);
  });
  hj.eigeneKlassen.forEach((klasseId, j) => {
    const beginn = 800 + j * 100;
    const raum = `R${100 + j}`;
    for (const datum of tage) {
      const wt = wochentag(datum);
      if (wt === 1) plan.push({ datum, beginn, ende: beginn + 45, klasseId, fachId: FACH_ENGLISCH, raum });
      if (wt === 3) plan.push({ datum, beginn, ende: beginn + 45, klasseId, fachId: FACH_MATHE, raum: `R${200 + j}` });
    }
  });
  // Genau eine ausgefallene Stunde je Klasse und Halbjahr.
  for (const klasseId of hj.eigeneKlassen) {
    const derKlasse = plan.filter((s) => s.klasseId === klasseId);
    const ziel = derKlasse[Math.min(2, derKlasse.length - 1)];
    if (ziel) ziel.code = 'cancelled';
  }
  return plan;
}

export function erzeugeBuch(schule: Schule, hj: Halbjahr, plan: Stunde[], anzahl = 24): BuchZeile[] {
  const out: BuchZeile[] = [];
  const arten: BuchZeile['art'][] = ['offen', 'E', 'UE', 'verspaetung'];
  const gesehen = new Set<string>();
  let runde = 0;
  while (out.length < anzahl && runde < anzahl * 40) {
    for (let j = 0; j < hj.eigeneKlassen.length && out.length < anzahl; j++) {
      const klasseId = hj.eigeneKlassen[j];
      const stunden = plan.filter((s) => s.klasseId === klasseId && !s.code);
      const rooster = personenInKlasse(schule, klasseId, hj.index);
      if (!stunden.length || !rooster.length) continue;
      const st = stunden[(runde * 3 + j * 2) % stunden.length];
      const p = rooster[(runde * 5 + j * 3) % rooster.length];
      const key = `${p.id}|${st.datum}|${st.beginn}`;
      if (gesehen.has(key)) continue;
      gesehen.add(key);
      const art = arten[(runde + j) % arten.length];
      out.push({ studentId: p.id, datum: st.datum, beginn: st.beginn, art, ...(art === 'verspaetung' ? { minuten: 5 + ((runde + j) % 11) } : {}) });
    }
    runde++;
  }
  return out;
}

export const BERICHT_SPALTEN = ['id', 'foreName', 'longName', 'klasse.name', 'birthDate', 'attribute.Nachteilsausgleich'];

export function geburtsText(geburt: string): string {
  const [j, m, t] = geburt.split('-');
  return `${t}.${m}.${j}`;
}

export function berichtCsv(schule: Schule, klasseId: number, hjIndex: number, opt: { ohne?: number[]; nurId?: boolean } = {}): string {
  const name = klasseName(klasseId);
  const zeilen = personenInKlasse(schule, klasseId, hjIndex)
    .filter((p) => !opt.ohne?.includes(p.id))
    .map((p) => [p.id, p.vorname, p.nachname, name, opt.nurId ? p.geburt : geburtsText(p.geburt), ''].join('\t'));
  return [BERICHT_SPALTEN.join('\t'), ...zeilen].join('\n');
}

export function schuelerZeilen(schule: Schule): any[] {
  return schule.personen.map((p) => ({
    id: p.id, key: p.key, foreName: p.vorname, longName: p.nachname, name: p.nachname, gender: p.gender, birthDate: p.geburt
  }));
}

function stundeUntis(s: Stunde, schule: Schule) {
  const klassen = s.klassen ?? [s.klasseId];
  const klName = (id: number) => schule.klassen.find((k) => k.id === id)?.name ?? `Klasse ${id}`;
  const fach = s.fachId === FACH_ENGLISCH ? { id: FACH_ENGLISCH, name: 'E', longname: 'Englisch' }
    : s.fachId === FACH_MATHE ? { id: FACH_MATHE, name: 'M', longname: 'Mathematik' }
    : { id: s.fachId, name: 'LF', longname: 'Lernfeld' };
  const te = s.orgLehrer !== undefined
    ? [{ id: 99, name: 'Vertretung', orgid: s.orgLehrer }]
    : (s.lehrer ?? [LEHRER_ID]).map((id) => ({ id, name: id === LEHRER_ID ? LEHRER_KUERZEL : 'Andere' }));
  return {
    date: untisZahl(s.datum), startTime: s.beginn, endTime: s.ende,
    kl: klassen.map((id) => ({ id, name: klName(id) })),
    su: [fach], te, ro: [{ id: 1, name: s.raum ?? 'R101' }],
    ...(s.code ? { code: s.code } : {})
  };
}

function buchRoh(z: BuchZeile) {
  const basis = z.art === 'verspaetung'
    ? { excuseStatus: 'Verspätung', absenceReason: 'V (z)', absentTime: z.minuten ?? 0 }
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
    if (welt.fehler?.methode === m && n >= (welt.fehler.ab ?? 1)) throw new Error('Simulierter Abbruch bei ' + m);
  };
  const r = async (methode: string, params: any = {}) => {
    zaehle(methode);
    if (welt.delay) await welt.delay(methode);
    if (welt.extraMethoden?.[methode]) return welt.extraMethoden[methode](params);
    if (methode === 'getCurrentSchoolyear') return { startDate: welt.halbjahr.startDate, endDate: welt.halbjahr.endDate };
    if (methode === 'getKlassen') {
      return welt.schule.klassen.filter((k) => k.schuljahr === welt.halbjahr.schuljahr).map((k) => ({ id: k.id, name: k.name, teacher1: LEHRER_ID, teacher2: 0 }));
    }
    if (methode === 'getSubjects') return [{ id: FACH_ENGLISCH, name: 'E', longName: 'Englisch' }, { id: FACH_MATHE, name: 'M', longName: 'Mathematik' }];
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
        return welt.plan.filter((x) => (x.klassen ?? [x.klasseId]).includes(el.id) && untisZahl(x.datum) >= von && untisZahl(x.datum) <= bis).map((x) => stundeUntis(x, welt.schule));
      }
      const eigeneStunden = welt.plan.filter((x) => (x.lehrer ?? [LEHRER_ID]).includes(LEHRER_ID) || x.orgLehrer === LEHRER_ID);
      return eigeneStunden.filter((x) => untisZahl(x.datum) >= von && untisZahl(x.datum) <= bis).map((x) => stundeUntis(x, welt.schule));
    }
    if (methode === 'getTimetableWithAbsences') {
      const o = params?.options ?? {};
      const von = Number(o.startDate), bis = Number(o.endDate);
      return welt.buch.filter((z) => untisZahl(z.datum) >= von && untisZahl(z.datum) <= bis).map(buchRoh);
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
      const k = welt.schule.klassen.find((x) => x.id === id);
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

export function standardWelt(schule: Schule, hjIndex: number, opt: { buch?: BuchZeile[]; anzahlBuch?: number } = {}): Welt {
  const hj = HALBJAHRE[hjIndex];
  const plan = erzeugePlan(schule, hj);
  const buch = opt.buch ?? erzeugeBuch(schule, hj, plan, opt.anzahlBuch ?? 24);
  return { schule, halbjahr: hj, plan, buch };
}

export function leereDaten(): any {
  return {
    version: 1, schueler: [], kurse: [], mitarbeit: [], fehlzeiten: [], verspaetungen: [], notizen: [],
    nachschreiben: [], termine: [], material: [], stundenplan: [],
    einstellungen: { navigation: 'links', theme: 'system', stundenendeHinweis: true, liveAnsicht: 'sitzplan', liveSitzplanStandard: true, sperreMinuten: 15, eingerichtet: false }
  };
}
