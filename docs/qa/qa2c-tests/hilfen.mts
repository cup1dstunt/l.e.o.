// QA 2C: Hilfen für deterministische Tests ohne Netz und ohne echte Daten.
// Eigene kleine Schulwelt, feste Uhr, Mock-Sitzung, Zustandsvergleich und Datenschutzprüfung.
import type { Daten } from '../../../app/src/lib/typen.ts';
import { beispielDaten } from '../../../app/src/lib/beispiel.ts';
import {
  type Halbjahr, type Schule, type Welt, type Stunde, type BuchZeile, type Person,
  HALBJAHRE, LEHRER_ID, FACH_ENGLISCH, FACH_MATHE, machSitzung, schuelerZeilen, berichtCsv,
  leereDaten, erzeugePlan, erzeugeBuch, standardWelt
} from './welt.mts';
import { holen } from '../../../app/src/lib/untisimport/abruf.ts';
import { geprueftUebernehmen } from '../../../app/src/lib/untisimport/datencheck.ts';

export { HALBJAHRE, LEHRER_ID, FACH_ENGLISCH, FACH_MATHE, machSitzung, schuelerZeilen, berichtCsv, leereDaten, erzeugePlan, erzeugeBuch, standardWelt };

// ---------- Feste Uhr ----------

const ECHTE_ZEIT = Date;
let festeZeit = new ECHTE_ZEIT('2026-11-13T13:00:00+01:00').getTime();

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
  if (!Number.isFinite(neu)) throw new Error('Ungültige Uhrzeit: ' + iso);
  festeZeit = neu;
}
export function uhrEin() { (globalThis as any).Date = TestUhr; }
export function uhrAus() { (globalThis as any).Date = ECHTE_ZEIT; }
export function jetztIso() { return new ECHTE_ZEIT(festeZeit).toISOString(); }

// ---------- Kleine Schulwelt (eine eigene Klasse) ----------

export const KLEIN_HJ: Halbjahr = {
  index: 2, schuljahr: 2, name: '2026/27 H1', von: '2026-08-24', bis: '2027-01-29',
  startDate: 20260824, endDate: 20270129, eigeneKlassen: [51]
};

const KLEINE_NAMEN: [string, string, 'w' | 'm'][] = [
  ['Alex', 'Gleich', 'm'], ['Bea', 'Muster', 'w'], ['Cem', 'Yildiz', 'm'],
  ['Dana', 'Krüger', 'w'], ['Elif', 'Şahin', 'w'], ['Finn', 'Öztürk', 'm']
];

export function kleineSchule(seed = 1, personen = 6): Schule {
  const namen: [string, string, 'w' | 'm'][] = [];
  for (let i = 0; i < personen; i++) {
    const [v, n, g] = KLEINE_NAMEN[i % KLEINE_NAMEN.length];
    namen.push([v, n, g]);
  }
  const ps: Person[] = namen.map(([v, n, g], i) => ({
    id: 1001 + i, key: `K${i}`, vorname: v, nachname: n, gender: g === 'w' ? 'female' : g === 'm' ? 'male' : 'diverse',
    geburt: `2008-0${1 + (i % 9)}-1${(i % 8) + 1}`, klasseHj: ['', '', 'KBM 26-1', 'KBM 26-1']
  }));
  return {
    seed,
    personen: ps,
    klassen: [
      { id: 51, name: 'KBM 26-1', schuljahr: 2, zweig: 'BFS' },
      { id: 52, name: 'KBM 26-2', schuljahr: 2, zweig: 'BFS' },
      { id: 53, name: 'FOS 26-1', schuljahr: 2, zweig: 'FOS' }
    ]
  };
}

export function kleinerPlan(schule: Schule, opt: { bis?: string; klasseId?: number } = {}): Stunde[] {
  const klasseId = opt.klasseId ?? 51;
  const bis = opt.bis ?? '2026-10-30';
  const plan: Stunde[] = [];
  let d = new Date('2026-09-07T12:00:00Z');
  let woche = 0;
  while (d.toISOString().slice(0, 10) <= bis && woche < 12) {
    const iso = d.toISOString().slice(0, 10);
    const wt = d.getUTCDay();
    if (!(iso >= '2026-10-12' && iso <= '2026-10-23')) {
      if (wt === 1) plan.push({ datum: iso, beginn: 800, ende: 845, klasseId, fachId: FACH_ENGLISCH, raum: 'R101' });
      if (wt === 3) plan.push({ datum: iso, beginn: 800, ende: 845, klasseId, fachId: FACH_MATHE, raum: 'R102' });
    }
    d = new Date(d.getTime() + 86400000);
    if (wt === 0) woche++;
  }
  return plan;
}

export function kleineBuch(anzahl = 8, opt: { klasseId?: number; seed?: number } = {}): BuchZeile[] {
  const klasseId = opt.klasseId ?? 51;
  const schule = kleineSchule();
  const plan = kleinerPlan(schule, { klasseId }).filter((s) => s.fachId === FACH_ENGLISCH && s.datum <= '2026-10-02');
  const rooster = schule.personen.map((p) => p.id);
  const arten: BuchZeile['art'][] = ['offen', 'E', 'UE', 'verspaetung'];
  const out: BuchZeile[] = [];
  for (let i = 0; i < anzahl; i++) {
    const st = plan[i % plan.length];
    out.push({
      studentId: rooster[i % rooster.length], datum: st.datum, beginn: st.beginn,
      art: arten[i % arten.length], ...(i % 4 === 3 ? { minuten: 5 + (i % 7) } : {})
    });
  }
  return out;
}

export function kleinWelt(opt: { buch?: BuchZeile[]; plan?: Stunde[]; schueler?: any[]; bericht?: (id: number) => string | null; personen?: number; klassen?: any[] } = {}): Welt {
  const schule = kleineSchule(1, opt.personen ?? 6);
  if (opt.klassen) schule.klassen = opt.klassen;
  const plan = opt.plan ?? kleinerPlan(schule);
  const buch = opt.buch ?? kleineBuch(8);
  return {
    schule, halbjahr: KLEIN_HJ, plan, buch,
    bericht: opt.bericht ?? ((id: number) => kleinBericht(schule, id)),
    ...(opt.schueler ? { schueler: opt.schueler } : {})
  };
}

export function kleinBericht(schule: Schule, klasseId = 51): string {
  const k = schule.klassen.find((x) => x.id === klasseId) ?? { name: 'KBM 26-1' };
  const kopf = 'id\tforeName\tlongName\tklasse.name\tbirthDate\tattribute.Nachteilsausgleich';
  const zeilen = schule.personen
    .filter((p) => p.klasseHj[2] === k.name)
    .map((p) => [p.id, p.vorname, p.nachname, k.name, p.geburt, ''].join('\t'));
  return [kopf, ...zeilen].join('\n');
}

export function kleinDaten(): any {
  return beispielDaten(new Date('2026-11-13T13:00:00+01:00'));
}

export const OPT = { beispielEntfernen: true, benutzer: 'lehrkraft', schule: 'testschule' };
export const OPT4 = { beispielEntfernen: false, benutzer: 'lehrkraft', schule: 'testschule' };

// ---------- Import über die öffentlichen Wege ----------

export interface LaufErgebnis {
  paket?: any;
  holenFehler?: string;
  holenArt?: string;
  uebernahmeFehler?: string;
  uebernahmeArt?: string;
  ergebnis?: any;
}

/** Name der konkreten Fehlerart, damit Tests Fehlertypen unterscheiden können. */
export function fehlerArt(e: unknown): string {
  if (e instanceof Error) return e.constructor?.name || e.name || 'Error';
  return typeof e;
}

export async function holeUndUebernimm(
  welt: Welt, d: any, opt: any = OPT, hOpt: any = {}, fragen?: (t: string) => boolean
): Promise<LaufErgebnis> {
  const sz = machSitzung(welt);
  let paket: any;
  let holenFehler: string | undefined;
  let holenArt: string | undefined;
  try {
    paket = await holen(sz.sitzung as any, () => {}, hOpt);
  } catch (e) {
    holenFehler = fehlerText(e);
    holenArt = fehlerArt(e);
  }
  if (!paket) return { holenFehler, holenArt };
  let uebernahmeFehler: string | undefined;
  let uebernahmeArt: string | undefined;
  let ergebnis: any;
  try {
    ergebnis = geprueftUebernehmen(d, paket, opt, fragen);
  } catch (e) {
    uebernahmeFehler = fehlerText(e);
    uebernahmeArt = fehlerArt(e);
  }
  return { paket, holenFehler, holenArt, uebernahmeFehler, uebernahmeArt, ergebnis };
}

export function fehlerText(e: unknown): string {
  if (e instanceof Error) return e.message;
  return String(e);
}

/** Direkter WebUntis-Uebernahmeweg ohne Abruf (Stammdaten- und Schuelerpaket). */
export function paketAus(
  rows: { id?: number; vorname: string; nachname: string; geburt?: string; klasse?: string; geschlecht?: 'w' | 'm' | 'd' }[],
  opt: { von?: string; bis?: string; klassenbuchAb?: string; stammdaten?: boolean; kurse?: any[] } = {}
): any {
  const kopf = 'id\tforeName\tlongName\tklasse.name\tbirthDate\tattribute.Nachteilsausgleich';
  const klasse = (r: any) => r.klasse ?? '2FOS 25-1';
  return {
    kuerzel: 'Abc', von: opt.von ?? '2026-08-24', bis: opt.bis ?? '2027-01-29',
    ...(opt.klassenbuchAb ? { klassenbuchAb: opt.klassenbuchAb } : {}),
    kurse: opt.kurse ?? [],
    schueler: rows.filter((r) => r.id !== undefined).map((r) => ({
      untisId: r.id, vorname: r.vorname, nachname: r.nachname, geschlecht: r.geschlecht ?? 'w',
      ...(r.geburt ? { geburt: r.geburt } : {}), ...(r.klasse ? { klasse: r.klasse } : {})
    })),
    stunden: [], fehlzeiten: [], verspaetungen: [], ausfaelle: [],
    stammdaten: opt.stammdaten === false ? [] : [
      [kopf, ...rows.map((r) => [r.id ?? '', r.vorname, r.nachname, klasse(r), r.geburt ?? '', ''].join('\t'))].join('\n')
    ]
  };
}

// ---------- Dateiimport-Hilfen ----------

export function tabellenText(
  rows: Record<string, string>[], trenner: ';' | '\t' | ',' = ';',
  opt: { bom?: boolean; quote?: boolean; kopf?: string[]; anfuehrung?: Set<string> } = {}
): string {
  const kopf = opt.kopf ?? Object.keys(rows[0] ?? {});
  const q = (v: string, spalte: string) => {
    const braucht = opt.quote || (opt.anfuehrung?.has(spalte) ?? false) || v.includes(trenner) || /["\r\n]/.test(v);
    return braucht ? '"' + v.replaceAll('"', '""') + '"' : v;
  };
  const zeilen = [kopf.map((k) => q(k, k)).join(trenner), ...rows.map((r) => kopf.map((k) => q(r[k] ?? '', k)).join(trenner))];
  return (opt.bom ? '\uFEFF' : '') + zeilen.join('\n');
}

export function beispielBasis(): any {
  return beispielDaten(new Date('2026-11-13T13:00:00+01:00'));
}

// ---------- Zustand, Differenz, Datenschutz ----------

export const zustand = (d: unknown) => JSON.stringify(d);

export function diffZustand(soll: any, ist: any, pfad = '', out: string[] = [], max = 40): string[] {
  if (out.length >= max) return out;
  if (soll === ist) return out;
  if (typeof soll !== typeof ist || soll === null || ist === null || typeof soll !== 'object') {
    out.push(`${pfad || '(wurzel)'}: soll=${JSON.stringify(soll)} ist=${JSON.stringify(ist)}`);
    return out;
  }
  if (Array.isArray(soll) || Array.isArray(ist)) {
    if (!Array.isArray(soll) || !Array.isArray(ist)) { out.push(`${pfad}: Array-Form verschieden`); return out; }
    if (soll.length !== ist.length) out.push(`${pfad}.laenge: soll=${soll.length} ist=${ist.length}`);
    const n = Math.max(soll.length, ist.length);
    for (let i = 0; i < n; i++) diffZustand(soll[i], ist[i], `${pfad}[${i}]`, out, max);
    return out;
  }
  const keys = new Set([...Object.keys(soll), ...Object.keys(ist)]);
  for (const k of keys) diffZustand(soll[k], ist[k], pfad ? `${pfad}.${k}` : k, out, max);
  return out;
}

export function enthaeltPersonendaten(text: string, personen: { vorname: string; nachname: string; geburt?: string }[], ids: (number | string)[] = []): string[] {
  const treffer: string[] = [];
  const quelle = text ?? '';
  const ganz = (wort: string) => {
    if (!wort) return false;
    const esc = wort.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?<![A-Za-zÄÖÜäöüß])${esc}(?![A-Za-zÄÖÜäöüß])`, 'i').test(quelle);
  };
  for (const p of personen) {
    for (const w of [p.vorname, p.nachname, `${p.vorname} ${p.nachname}`]) if (ganz(w)) treffer.push(w);
    if (p.geburt && quelle.includes(p.geburt)) treffer.push(p.geburt);
  }
  for (const id of ids) {
    const esc = String(id).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`(?<!\\d)${esc}(?!\\d)`).test(quelle)) treffer.push(String(id));
  }
  return [...new Set(treffer)];
}

export function kuerze(x: unknown, max = 600): string {
  let s: string;
  try { s = typeof x === 'string' ? x : JSON.stringify(x); } catch { s = String(x); }
  if (s === undefined) s = String(x);
  return s.length > max ? s.slice(0, max) + '...' : s;
}

export function personName(d: any, untisId: number): any {
  return d.schueler.find((s: any) => s.untisId === untisId);
}

export function lokalSpurSetzen(d: any, untisId: number, seq = 0): { schuelerId: string; noteId: string; notizId: string; wert: number; sitzplatz: string | null; kursId: string; leistungId: string; zelle: string } {
  const s = d.schueler.find((x: any) => x.untisId === untisId);
  if (!s) throw new Error('Person für lokale Spur fehlt: ' + untisId);
  const k = d.kurse.find((x: any) => x.schueler.includes(s.id)) ?? d.kurse.find((x: any) => x.untis);
  if (!k) throw new Error('Kein Kurs für lokale Spur');
  const wert = 7 + (seq % 8);
  const zelle = `${k.leistungen[0].id}:${s.id}`;
  k.zellen[zelle] = { wert };
  const notizId = `q-${seq}-${s.id}`;
  d.notizen.push({ id: notizId, schuelerId: s.id, datum: '2026-11-13', text: 'bleibt bei derselben Person' });
  let sitzplatz: string | null = null;
  const plan = k.sitzplan;
  if (plan?.belegung) {
    const frei = Object.keys(plan.belegung).sort().find((p) => plan.belegung[p] === s.id);
    if (frei) sitzplatz = frei;
  }
  return { schuelerId: s.id, noteId: k.leistungen[0].id, notizId, wert, sitzplatz, kursId: k.id, leistungId: k.leistungen[0].id, zelle };
}

export function spurStand(d: any, untisId: number, notizId: string): any {
  const s = d.schueler.find((x: any) => x.untisId === untisId);
  const notiz = d.notizen.find((n: any) => n.id === notizId);
  const notizPerson = notiz ? d.schueler.find((x: any) => x.id === notiz.schuelerId) : null;
  let note: number | null = null;
  let notePerson: any = null;
  for (const k of d.kurse) {
    for (const [key, z] of Object.entries(k.zellen ?? {}) as [string, any][]) {
      if (key.includes(':' + s?.id) && (z as any)?.wert !== undefined) { note = (z as any).wert; notePerson = s; break; }
    }
    if (note !== null) break;
  }
  return {
    person: s ? { id: s.id, name: `${s.vorname} ${s.nachname}`, geburt: s.geburt, klasse: s.klasse ?? null } : null,
    doppelt: d.schueler.filter((x: any) => x.untisId === untisId).length,
    doppeltName: d.schueler.filter((x: any) => s && x.vorname === s.vorname && x.nachname === s.nachname).length,
    note, notePerson: notePerson?.id ?? null,
    notiz: !!notiz, notizPerson: notizPerson?.id ?? null, notizGehoertZuAnderer: !!notizPerson && notizPerson.id !== s?.id
  };
}
