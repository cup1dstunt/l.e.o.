// WebUntis-Übernahme: Gegencheck mit der Wochenansicht der WebUntis-Webseite (E168) und Tagesprüfung
import { alsListe, type Sitzung } from '../untis.ts';
import { zeitAusUntis } from './bausteine.ts';
import { istVertretung } from './abruf.ts';

// ---------- Gegencheck mit der Wochenansicht der WebUntis-Webseite (E168) ----------
// Dieselbe Abfrage nutzt die WebUntis-Webseite und die Bibliothek SchoolUtils/WebUntis (getTimetableForWeek):
// GET /WebUntis/api/public/timetable/weekly/data. Dort ist jede Stunde ausdrücklich als regulär, vertreten oder
// entfallen gekennzeichnet (`cellState`, `is`, je Lehrkraft `state`/`orgId`).

export interface Gegencheck { wochen: number; fehler: number; korrigiert: number }
export type WebZustand = 'ausfall' | 'vertreten' | 'regulaer';

/** Antwort der Wochenansicht lesen: Zustand je `Datum|Beginn|Klassen` (Klassen sortiert, kommagetrennt). */
export function wochenZustaende(antwort: any, ichId: number): Map<string, WebZustand> {
  const daten = antwort?.data?.result?.data ?? antwort?.result?.data ?? antwort;
  const perioden: any[] = daten?.elementPeriods?.[ichId] ?? daten?.elementPeriods?.[String(ichId)] ?? [];
  const aus = new Map<string, WebZustand>();
  for (const p of Array.isArray(perioden) ? perioden : []) {
    if (typeof p?.date !== 'number' || typeof p?.startTime !== 'number') continue;
    const el: any[] = Array.isArray(p.elements) ? p.elements : [];
    const klassen = el.filter((e) => e?.type === 1 && typeof e.id === 'number').map((e) => e.id as number);
    const lehrer = el.filter((e) => e?.type === 2);
    const zelle = String(p.cellState ?? '').toUpperCase();
    let z: WebZustand = 'regulaer';
    if (p.is?.cancelled || p.is?.free || zelle === 'CANCEL' || zelle === 'FREE' || zelle === 'CANCELLED') z = 'ausfall';
    else if (lehrer.some((e) => typeof e.id === 'number') && !lehrer.some((e) => e.id === ichId && e.state !== 'ABSENT')) z = 'vertreten';
    const key = `${p.date}|${p.startTime}|${[...new Set(klassen)].sort((a, b) => a - b).join(',')}`;
    // Mehrere Einträge zur selben Zeit und Klasse: Unterricht gewinnt (nie fälschlich frei)
    const alt = aus.get(key);
    aus.set(key, alt === 'regulaer' || z === 'regulaer' ? 'regulaer' : alt ?? z);
  }
  return aus;
}

/** Zustand einer JSON-RPC-Stunde in der Wochenansicht; ohne Klassen in der Webansicht reicht Datum und Beginn, wenn eindeutig. */
export function webZustandFuer(z: Map<string, WebZustand>, datum: number, beginn: number, klassen: number[]): WebZustand | undefined {
  const genau = z.get(`${datum}|${beginn}|${[...new Set(klassen)].sort((a, b) => a - b).join(',')}`);
  if (genau) return genau;
  const gleichzeitig = [...z].filter(([k]) => k.startsWith(`${datum}|${beginn}|`));
  return gleichzeitig.length === 1 && gleichzeitig[0][0].endsWith('|') ? gleichzeitig[0][1] : undefined;
}

/** Wochenansicht für die Wochen der angegebenen Tage holen. Fehler (z. B. keine Berechtigung) werden nur gezählt. */
export async function wochenansichtHolen(sz: Pick<Sitzung, 'rest' | 'person'>, tage: string[]): Promise<{ zustaende: Map<string, WebZustand>; pruefungen: Set<string>; wochen: number; fehler: number }> {
  const zustaende = new Map<string, WebZustand>();
  const pruefungen = new Set<string>();
  let wochen = 0, fehler = 0;
  for (const tag of tage) {
    try {
      const j = await sz.rest(`api/public/timetable/weekly/data?elementType=${sz.person.typ || 2}&elementId=${sz.person.id}&date=${tag}&formatId=1`);
      const z = wochenZustaende(j, sz.person.id);
      if (!z.size && !(j?.data?.result?.data?.elementPeriods)) { fehler++; continue; }
      for (const [k, v] of z) zustaende.set(k, v);
      for (const k of wochenPruefungen(j, sz.person.id)) pruefungen.add(k);
      wochen++;
    } catch { fehler++; }
  }
  return { zustaende, pruefungen, wochen, fehler };
}

/** Schlüssel einer Stunde für den Abgleich mit der Wochenansicht: `Datum|Beginn|Klassen` (sortiert). */
export const webSchluessel = (datum: number, beginn: number, klassen: number[]) => `${datum}|${beginn}|${[...new Set(klassen)].sort((a, b) => a - b).join(',')}`;

/** Stunden, die die Wochenansicht als Prüfung zeigt (`cellState` EXAM, `is.exam`, `exam`), z. B. eine Klassenarbeit (4.12.2026). */
export function wochenPruefungen(antwort: any, ichId: number): Set<string> {
  const daten = antwort?.data?.result?.data ?? antwort?.result?.data ?? antwort;
  const perioden: any[] = daten?.elementPeriods?.[ichId] ?? daten?.elementPeriods?.[String(ichId)] ?? [];
  const aus = new Set<string>();
  for (const p of Array.isArray(perioden) ? perioden : []) {
    if (typeof p?.date !== 'number' || typeof p?.startTime !== 'number') continue;
    if (String(p.cellState ?? '').toUpperCase() !== 'EXAM' && !p.is?.exam && !p.exam) continue;
    const klassen = (Array.isArray(p.elements) ? p.elements : []).filter((e: any) => e?.type === 1 && typeof e.id === 'number').map((e: any) => e.id as number);
    aus.add(webSchluessel(p.date, p.startTime, klassen));
  }
  return aus;
}

/** Prüfung laut Stundenplan-Abfrage: Stundenart `ex` oder Texte wie „Klassenarbeit“, „Klausur“, „Prüfung“. */
export const istPruefung = (s: any) => s?.lstype === 'ex' || /klassenarbeit|klausur|pr[üu]fung/i.test([s?.lstext, s?.info, s?.substText].filter(Boolean).join(' '));

/**
 * Unterrichtet eine andere Lehrkraft diese Stunde aus dem eigenen Stundenplan (Bug 1.12.2026)? Dann steht man selbst
 * nur noch als `orgid` (ursprüngliche Lehrkraft) drin, nicht mehr als `id`; eine offene Vertretung hat `id: 0`.
 * WebUntis setzt dabei oft keinen `code`, die Stunde sah deshalb wie regulärer Unterricht aus, obwohl man frei hat.
 * Ohne Lehrkraft-Nummern (fehlende Rechte) wird nichts geschlossen: dann gilt die Stunde wie bisher als eigene.
 */
export function ohneMich(s: any, ichId: number): boolean {
  const te = ((s?.te ?? []) as any[]).filter((t) => t && typeof t === 'object');
  if (!ichId || !te.some((t) => typeof t.id === 'number')) return false;
  return !te.some((t) => t.id === ichId);
}

/** Was L.E.O. aus einer Stunde des eigenen Plans macht, mit den Rohfeldern dazu (Tagesprüfung unter Mehr › WebUntis). */
export interface TagZeile { zeit: string; klasse: string; fach: string; leo: string; ich: string; code: string; art: string; texte: string; web: string }

/**
 * Tagesprüfung: zeigt für einen Tag jede Stunde des eigenen Plans mit den Feldern, nach denen L.E.O. entscheidet.
 * Nur Stundenplandaten, keine Schüler. Andere Lehrkräfte erscheinen nur als „andere“, ohne Kürzel.
 */
export async function tagPruefen(sz: Pick<Sitzung, 'r' | 'rest' | 'person'>, datum: string): Promise<TagZeile[]> {
  const n = Number(datum.replaceAll('-', ''));
  const web = await wochenansichtHolen(sz, [datum]);
  const sp = alsListe(await sz.r('getTimetable', {
    options: {
      element: { id: sz.person.id, type: sz.person.typ || 2 }, startDate: n, endDate: n,
      showSubstText: true, showLsText: true, showInfo: true, showStudentgroup: true,
      klasseFields: ['id', 'name'], subjectFields: ['id', 'name', 'longname'], teacherFields: ['id']
    }
  })) as any[];
  const ich = sz.person.id;
  return sp.sort((a, b) => a.startTime - b.startTime).map((s) => {
    const te = ((s.te ?? []) as any[]).filter((t) => t && typeof t === 'object');
    const rolle = te.map((t) => t.id === ich ? (t.orgid !== undefined && t.orgid !== null && t.orgid !== ich ? 'ich (vertrete)' : 'ich')
      : t.orgid === ich ? (t.id ? 'andere statt mir' : 'offen statt mir') : 'andere').join(', ') || 'keine Angabe';
    const klIds = ((s.kl ?? []) as any[]).map((k) => k?.id).filter((x): x is number => typeof x === 'number');
    const wz = web.wochen ? webZustandFuer(web.zustaende, s.date, s.startTime, klIds) : undefined;
    const abgegeben = s.code !== 'cancelled' && (ohneMich(s, ich) || wz === 'vertreten');
    const leo = s.code === 'cancelled' || wz === 'ausfall' ? 'Ausfall' : abgegeben ? 'frei (vertreten)' : istVertretung(s, ich) ? 'Vertretung' : istPruefung(s) || web.pruefungen.has(webSchluessel(s.date, s.startTime, klIds)) ? 'Prüfung' : 'Unterricht';
    return {
      zeit: `${zeitAusUntis(s.startTime)}–${zeitAusUntis(s.endTime)}`,
      klasse: ((s.kl ?? []) as any[]).map((k) => k?.name).filter(Boolean).join(', '),
      fach: s.su?.[0]?.longname || s.su?.[0]?.name || s.lstext || '',
      leo, ich: rolle, code: s.code ?? '', art: [s.lstype, s.activityType, s.statflags].filter(Boolean).join(' · '),
      texte: [s.substText, s.lstext, s.info].filter((x) => typeof x === 'string' && x.trim()).join(' · ').slice(0, 80),
      web: !web.wochen ? 'nicht erreichbar' : wz === 'ausfall' ? 'entfällt' : wz === 'vertreten' ? 'vertreten' : wz === 'regulaer' ? 'regulär' : 'fehlt'
    };
  });
}

/** Tagesprüfung als Text zum Kopieren (keine Namen, keine Kürzel). */
export const tagBericht = (datum: string, z: TagZeile[]) =>
  [`L.E.O. Tagesprüfung WebUntis ${datum}`, ...z.map((x) => `${x.zeit} | ${x.klasse} ${x.fach} | L.E.O.: ${x.leo} | Webansicht: ${x.web} | Lehrkraft: ${x.ich} | code: ${x.code || '–'} | ${x.art || '–'} | ${x.texte || '–'}`)].join('\n');

/** Texte, mit denen WebUntis abweichende Stunden kennzeichnet: „zusätzliche Unterrichtsstunde“, „Zusatzunterricht“,
 *  „Vertretung“, „statt …“, „Verlegung“ (E151). Groß/klein egal. */
export const ABWEICHUNG_TEXT = /zus[äa]tzlich|zusatz|vertret|\bstatt\b|verleg|sondereinsatz|mitbetreuung/i;

/**
 * Sucht einen Schüler der Schülerliste zu einer Klassenbuch-Nummer: über id, key, name oder externKey.
 * Mit `nummern` (alle Nummern aus dem Klassenbuch) wird zuerst das Feld genommen, zu dem die meisten Nummern passen.
 * Sonst kann die Nummer eines Schülers zufällig gleich dem Kürzel oder der id eines anderen sein, und er landet in der
 * falschen Klasse.
 */
export function schuelerIndex(liste: any[], nummern: unknown[] = []): (nr: unknown) => any | undefined {
  const felder = ['externKey', 'name', 'key', 'id'];
  const je = new Map(felder.map((f) => [f, new Map<string, any>()]));
  for (const f of felder) for (const s of liste) if (s?.[f] !== undefined && s?.[f] !== null && s[f] !== '') {
    const index = je.get(f)!;
    const k = String(s[f]);
    if (index.has(k) && index.get(k)?.id !== s.id) index.set(k, null);
    else if (!index.has(k)) index.set(k, s);
  }
  const nr = [...new Set(nummern.map(String))];
  const treffer = (f: string) => nr.filter((n) => je.get(f)!.has(n)).length;
  const reihe = nr.length ? [...felder].sort((a, b) => treffer(b) - treffer(a) || felder.indexOf(b) - felder.indexOf(a)) : [...felder].reverse();
  return (n) => { const k = String(n); for (const f of reihe) { const index = je.get(f)!; if (index.has(k)) return index.get(k) ?? undefined; } return undefined; };
}

/** Kennung, die in den eigenen Stunden am häufigsten vorkommt. Bevorzugt eine der Vorschläge, wenn sie in ≥ 30 % der Stunden steht. */
export function kennungWaehlen(kennungen: Map<string, Set<string>>, slots: number, vorschlaege: string[]): string {
  if (!slots) return '';
  const anteil = (k: string) => (kennungen.get(k)?.size ?? 0) / slots;
  for (const v of vorschlaege) if (v && anteil(v) >= 0.3) return v;
  const beste = [...kennungen.keys()].sort((a, b) => anteil(b) - anteil(a))[0];
  return beste && anteil(beste) >= 0.5 ? beste : '';
}

/**
 * Eigene Stunden zur Klassenbuch-Zeile (gleicher Tag, Beginn liegt in der Stunde). Gibt es mehrere, zählen zuerst die,
 * in denen die eingetragene Lehrkraft laut Stundenplan steht. Dieselbe Klasse zählt nur einmal.
 */
export function stundenWaehlen<T extends { key: string; start: number; ende: number; te: Set<string> }>(amTag: T[], z: any): T[] {
  const passend = amTag.filter((x) => x.start <= z.startTime && z.startTime < x.ende);
  if (passend.length < 2) return passend;
  const t = Array.isArray(z?.teacherIds) ? z.teacherIds.map(String) : [];
  const mitLehrer = passend.filter((x) => t.some((y: string) => x.te.has(y)));
  return [...new Map((mitLehrer.length ? mitLehrer : passend).map((x) => [x.key, x])).values()];
}

export const zeitAusMinuten = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
