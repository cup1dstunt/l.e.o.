import { dabei } from './klassenzeiten.ts';
import { geburtsdatum } from './untisimport/geburtsdatum.ts';
import { stichtagVon } from './stichtag.ts';
// Klassenleitung (E179): eigene Seite für die Klassenleitung mit Fehlzeiten aller Fächer, Verspätungen,
// Klassenbucheinträgen und Nachteilsausgleich aus WebUntis. KEINE Noten (E29): die bleiben bei den Fachlehrkräften.
//
// Woher L.E.O. weiß, wer Klassenleitung ist: `getKlassen` liefert je Klasse `teacher1`/`teacher2` (Verbindungstest
// 18.11.2026: 68 Klassen mit diesen Feldern). Steht man dort nicht (Feld leer oder anders gepflegt), gibt man die
// Klasse von Hand an („Ich bin Klassenleitung“).
//
// Datenschutz: Das Lehrerkonto sieht Fehlzeiten der ganzen Schule. Behalten wird nur, was zu den Stunden der EIGENEN
// Klasse gehört und Schüler der Klassenliste betrifft. Der Rest wird im Arbeitsspeicher verworfen.
// Nur lesen: L.E.O. setzt nie E/UE in WebUntis. Verspätungen zählen nicht zu den Fehlzeiten (E95).
//
// Ehrlich: gegen echtes WebUntis ungetestet. Getestet mit erfundenen Antworten in tests/klassenleitung.test.ts.
import type { LeitungBlock, LeitungEintrag, LeitungFehl, LeitungKlasse, LeitungSchueler, LeitungStand, LeitungVersp } from './typen.ts';

export const klasseNorm = (n: string) => (n ?? '').toLowerCase().replace(/\s+/g, '');

// ---------- Wer ist Klassenleitung? ----------

/** Kennungen einer Lehrkraft in `teacher1`/`teacher2`: Zahl, Text oder Objekt mit id/name. */
function lehrerKennungen(x: unknown): string[] {
  if (x === null || x === undefined || x === '') return [];
  if (typeof x === 'object') {
    const o = x as Record<string, unknown>;
    return [o.id, o.name, o.longName].filter((v) => v !== undefined && v !== null && v !== '').map(String);
  }
  return [String(x)];
}

/**
 * Klassen, deren Klassenleitung man ist. `ich`: Personennummer und Kürzel aus dem Stundenplan.
 * `hand`: von Hand angegebene Klassennamen (Rückfall). Doppelte Klassen zählen einmal.
 */
export function leitungErkennen(klassen: any[], ich: { id: number; kuerzel?: string }, hand: string[] = []):
  { klasseId: number; name: string; quelle: 'untis' | 'hand' }[] {
  const meine = new Set([String(ich.id), ich.kuerzel ?? ''].filter(Boolean).map((x) => x.toLowerCase()));
  const out = new Map<string, { klasseId: number; name: string; quelle: 'untis' | 'hand' }>();
  for (const k of klassen ?? []) {
    if (!k || k.id === undefined) continue;
    const kenn = [...lehrerKennungen(k.teacher1), ...lehrerKennungen(k.teacher2)].map((x) => x.toLowerCase());
    if (kenn.some((x) => meine.has(x))) out.set(klasseNorm(k.name), { klasseId: Number(k.id), name: String(k.name ?? ''), quelle: 'untis' });
  }
  for (const h of hand) {
    const n = klasseNorm(h);
    if (!n || out.has(n)) continue;
    const k = (klassen ?? []).find((x) => klasseNorm(x?.name) === n);
    out.set(n, { klasseId: k ? Number(k.id) : 0, name: k ? String(k.name) : h.trim(), quelle: 'hand' });
  }
  return [...out.values()];
}

/** Ist teacher1/teacher2 in den Klassen überhaupt gepflegt? Für den Verbindungstest (Anteil der Klassen mit Eintrag). */
export function leitungGepflegt(klassen: any[]): number {
  const l = (klassen ?? []).filter(Boolean);
  if (!l.length) return 0;
  return l.filter((k) => lehrerKennungen(k.teacher1).length || lehrerKennungen(k.teacher2).length).length / l.length;
}

// ---------- Stunden der Klasse ----------

export interface KlStunde {
  datum: number; // 20261202
  start: number; // 815
  ende: number;
  fach: string;
  lehrer: Set<string>; // Kürzel und Nummern der Lehrkräfte (auch ursprüngliche bei Vertretung)
  mehrere: boolean; // mehrere Klassen zusammen: nicht zum Ableiten der Klassenliste nutzen
  ausfall: boolean;
}
const minutenVon = (n: number) => Math.floor(n / 100) * 60 + (n % 100);
const einheiten = (start: number, ende: number) => Math.max(1, Math.round((minutenVon(ende) - minutenVon(start)) / 45));
const iso = (n: number | string) => { const s = String(n); return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`; };
const zeit = (n: number | string) => { const s = String(n).padStart(4, '0'); return `${s.slice(0, 2)}:${s.slice(2, 4)}`; };

/** Stundenplan der Klasse (getTimetable mit Element Klasse) in Stunden umwandeln. */
export function klassenStunden(sp: any[], faecher: Map<number, string> = new Map()): KlStunde[] {
  return (sp ?? []).filter((s) => s && s.date && s.startTime !== undefined).map((s) => {
    const su = s.su?.[0];
    return {
      datum: Number(s.date), start: Number(s.startTime), ende: Number(s.endTime ?? s.startTime),
      fach: String((su?.id ? faecher.get(su.id) : '') || su?.longname || su?.longName || su?.name || s.lstext || ''),
      lehrer: new Set((s.te ?? []).flatMap((t: any) => [t?.name, t?.id, t?.orgname, t?.orgid]).filter((x: unknown) => x !== undefined && x !== null && x !== '' && x !== 0).map(String)),
      mehrere: Array.isArray(s.kl) && new Set(s.kl.map((k: any) => k?.id)).size > 1,
      ausfall: s.code === 'cancelled'
    };
  });
}

/** Gehaltene und geplante Einheiten: jede Zeit am Tag nur einmal (Teilungsgruppen laufen parallel). */
function plaetzeFuer(st: KlStunde[]) {
  const plaetze = new Map<string, KlStunde>();
  for (const s of st) {
    if (s.ausfall) continue;
    const k = `${s.datum}-${s.start}`;
    const alt = plaetze.get(k);
    if (!alt) plaetze.set(k, s);
    else plaetze.set(k, { ...(s.ende > alt.ende ? s : alt), fach: s.fach === alt.fach ? s.fach : '' });
  }
  return [...plaetze.values()];
}

export function leitungBasis(st: KlStunde[], heute: number): LeitungBlock[] {
  return plaetzeFuer(st).filter((s) => s.datum <= heute).map((s) => ({
    datum: iso(s.datum), beginn: zeit(s.start), ende: zeit(s.ende), fach: s.fach.trim(), stunden: einheiten(s.start, s.ende)
  }));
}

export function einheitenZaehlen(st: KlStunde[], heute: number): { gehalten: number; geplant: number } {
  const plaetze = plaetzeFuer(st);
  let gehalten = 0;
  let geplant = 0;
  for (const s of plaetze.values()) {
    const n = einheiten(s.start, s.ende);
    geplant += n;
    if (s.datum <= heute) gehalten += n;
  }
  return { gehalten, geplant };
}

// ---------- Klassenbuch-Zeilen sammeln ----------

/**
 * Sammelt während des Klassenbuch-Abrufs (getTimetableWithAbsences, ganze Schule) nur Zeilen, die in eine Stunde der
 * Klasse fallen und entweder eine Lehrkraft dieser Stunde tragen oder gar keine (ganztägige Einträge der Klassenleitung).
 * Danach entscheidet die Klassenliste, wer bleibt.
 */
export class Sammler {
  readonly zeilen: { z: any; s: KlStunde; lehrer: boolean }[] = [];
  /** Zeilen mit Lehrkraft je Schüler an Tagen, an denen die Klasse Unterricht hat, egal in welcher Stunde (E186). */
  readonly gesamt = new Map<string, number>();
  private nachTag = new Map<number, KlStunde[]>();
  constructor(stunden: KlStunde[]) {
    for (const s of stunden) {
      if (s.ausfall) continue;
      const l = this.nachTag.get(s.datum) ?? [];
      l.push(s);
      this.nachTag.set(s.datum, l);
    }
  }
  nimm(z: any, kennungen: string[]) {
    const tag = this.nachTag.get(Number(z?.date));
    if (!tag) return;
    if (Array.isArray(z.teacherIds) && z.teacherIds.some(Boolean)) {
      const id = String(z.studentId);
      this.gesamt.set(id, (this.gesamt.get(id) ?? 0) + 1);
    }
    const passend = tag.filter((s) => s.start <= Number(z.startTime) && Number(z.startTime) < s.ende);
    if (!passend.length) return;
    const t = Array.isArray(z.teacherIds) ? z.teacherIds.filter(Boolean) : [];
    // E206: „u:…“ ist, wer die Zeile eingetragen hat, nicht wer die Stunde hält. Trägt die Klassenleitung einer anderen
    // Klasse einen ganzen Fehltag ein und unterrichtet zur selben Zeit unsere Klasse, passte ihr Name auf unsere Stunde
    // und ihre Schüler landeten in unserer Liste. Nennt die Zeile eine Lehrkraft, zählt nur diese.
    const pruefen = t.length ? kennungen.filter((k) => !k.startsWith('u:')) : kennungen;
    const mit = passend.find((s) => pruefen.some((k) => s.lehrer.has(k) || s.lehrer.has(k.replace(/^u:/, ''))));
    if (mit) this.zeilen.push({ z, s: mit, lehrer: true });
    else if (!t.length) this.zeilen.push({ z, s: passend[0], lehrer: false });
  }
}

export type Art = 'E' | 'UE' | 'offen' | 'verspaetung' | null;

/** Mehr Personen hat keine Klasse: größere eingelesene Listen stammen aus einer Datei ohne Klassenspalte (E206). */
export const LISTE_MAX = 60;

/** Mindestanteil der Klassenbuch-Zeilen eines Schülers, die in Stunden der Klasse liegen (E186). */
export const KLASSE_ANTEIL = 0.5;

/**
 * Zeilen der Klasse auswerten. `finde`: Klassenbuch-Nummer → Schüler aus getStudents. `liste`: bekannte Klassenliste
 * (Export); fehlt sie, gilt als Schüler der Klasse, wer an mindestens 2 Tagen in einer Stunde der Klasse mit einer
 * Lehrkraft dieser Stunde eingetragen ist (ohne zusammengelegte Stunden).
 *
 * `gesamt` (E186): alle Zeilen des Schülers mit Lehrkraft an Tagen der Klasse (Sammler.gesamt). Wer dort überwiegend in
 * Stunden anderer Klassen fehlt, gehört nicht zur Klasse, auch wenn er in einem gekoppelten Kurs mit ihr sitzt
 * (WebUntis nennt bei Kopplungen im Klassenplan nicht immer alle Klassen). Fehlt eine Stammklasse ganz, liegt fast alles
 * in ihren Stunden, bei Fremden nur der gemeinsame Kurs.
 */
export function auswerten(
  zeilen: Sammler['zeilen'],
  finde: (nr: unknown) => any | undefined,
  art: (z: any) => Art,
  liste?: LeitungSchueler[],
  alleSchueler?: any[], // getStudents: ordnet Export-Zeilen ohne Nummer über den Namen zu
  gesamt?: Map<string, number>
): { schueler: LeitungSchueler[]; fehl: LeitungFehl[]; versp: LeitungVersp[]; liste: LeitungKlasse['liste'] } {
  const roh = zeilen.map((x) => ({ ...x, st: finde(x.z.studentId) })).filter((x) => x.st);
  let schueler: LeitungSchueler[];
  let herkunft: LeitungKlasse['liste'];
  if (liste?.length) {
    // Export: Nummer passt oder Name passt. Fehlt die Nummer, über den Namen ergänzen.
    const quelle = alleSchueler ?? roh.map((x) => x.st);
    const nachName = new Map<string, any>();
    const doppelt = new Set<string>();
    for (const st of quelle) {
      const k = `${nn(st?.foreName)}|${nn(st?.longName || st?.name)}`;
      if (nachName.has(k) && Number(nachName.get(k).id) !== Number(st.id)) doppelt.add(k);
      nachName.set(k, st);
    }
    for (const k of doppelt) nachName.delete(k); // Gleichnamige an der Schule: nicht raten
    schueler = liste.map((s) => {
      if (s.untisId) return s;
      const t = nachName.get(`${nn(s.vorname)}|${nn(s.nachname)}`);
      return t ? { ...s, untisId: Number(t.id) } : s;
    });
    herkunft = 'export';
  } else {
    const tage = new Map<number, Set<number>>();
    const faecher = new Map<number, Set<string>>(); // E206: verschiedene Fächer (sonst Lehrkräfte) der Klasse je Schüler
    const treffer = new Map<string, number>(); // Zeilen mit Lehrkraft der Klassenstunde, je Klassenbuch-Nummer
    for (const x of roh) {
      if (!x.lehrer) continue;
      const nr = String(x.z.studentId);
      treffer.set(nr, (treffer.get(nr) ?? 0) + 1);
      if (x.s.mehrere) continue;
      const id = Number(x.st.id);
      tage.set(id, (tage.get(id) ?? new Set()).add(Number(x.z.date)));
      faecher.set(id, (faecher.get(id) ?? new Set()).add(x.s.fach || [...x.s.lehrer].sort().join(',')));
    }
    const ueberwiegend = (id: number) => {
      if (!gesamt) return true;
      const nr = roh.find((x) => Number(x.st.id) === id)?.z.studentId;
      const alle = gesamt.get(String(nr)) ?? 0;
      return !alle || (treffer.get(String(nr)) ?? 0) / alle >= KLASSE_ANTEIL;
    };
    // E206: Wer nur in EINEM Fach der Klasse auftaucht, sitzt meist in einem gekoppelten Kurs (Religion/Ethik, Sport,
    // Wahlpflicht), den WebUntis im Klassenplan nicht als zusammengelegt kennzeichnet. Schüler der Klasse fehlen in
    // mehreren Fächern (ganzer Tag) und kommen spätestens mit dem Export dazu.
    schueler = [...tage].filter(([id, t]) => t.size >= 2 && (faecher.get(id)?.size ?? 0) >= 2 && ueberwiegend(id)).map(([id]) => {
      const st = roh.find((x) => Number(x.st.id) === id)!.st;
      return { untisId: id, vorname: String(st.foreName ?? ''), nachname: String(st.longName || st.name || ''), geschlecht: gesch(st.gender) };
    });
    herkunft = 'klassenbuch';
  }
  const ids = new Set(schueler.map((s) => s.untisId).filter(Boolean));
  const fehl: LeitungFehl[] = [];
  const versp: LeitungVersp[] = [];
  const gesehen = new Set<string>();
  for (const x of roh) {
    const id = Number(x.st.id);
    if (!ids.has(id)) continue;
    const k = `${id}-${x.s.datum}-${x.s.start}`;
    if (gesehen.has(k)) continue;
    gesehen.add(k);
    const a = art(x.z);
    if (!a) continue;
    const grund = String(x.z.absenceReason?.name ?? x.z.absenceReason ?? '');
    if (a === 'verspaetung') versp.push({ untisId: id, datum: iso(x.s.datum), beginn: zeit(x.s.start), minuten: Number(x.z.absentTime) || 0, ...(x.s.fach ? { fach: x.s.fach } : {}) });
    else fehl.push({ untisId: id, datum: iso(x.s.datum), beginn: zeit(x.s.start), stunden: einheiten(x.s.start, x.s.ende), status: a, ...(grund ? { grund } : {}), ...(x.s.fach ? { fach: x.s.fach } : {}) });
  }
  schueler.sort((a, b) => a.nachname.localeCompare(b.nachname, 'de') || a.vorname.localeCompare(b.vorname, 'de'));
  return { schueler, fehl, versp, liste: herkunft };
}
const nn = (x: unknown) => String(x ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
const gesch = (g?: string): LeitungSchueler['geschlecht'] => (/^(f|w)/i.test(g ?? '') ? 'w' : /^m/i.test(g ?? '') ? 'm' : undefined);

/**
 * Klassenbucheinträge (getClassregEvents) der Klassenliste. Felder laut WebUntis-Doku: studentid, surname, forname,
 * date, subject, reason, text. Andere Schüler werden verworfen.
 */
export function eintraegeAus(roh: any[], schueler: LeitungSchueler[], finde: (nr: unknown) => any | undefined): LeitungEintrag[] {
  const ids = new Set(schueler.map((s) => s.untisId));
  const nachName = new Map(schueler.map((s) => [`${nn(s.vorname)}|${nn(s.nachname)}`, s.untisId]));
  const out: LeitungEintrag[] = [];
  for (const e of roh ?? []) {
    if (!e || !e.date) continue;
    let id = Number(finde(e.studentid ?? e.studentId)?.id);
    if (!ids.has(id)) id = nachName.get(`${nn(e.forname ?? e.foreName)}|${nn(e.surname ?? e.longName)}`) ?? NaN;
    if (!ids.has(id)) continue;
    const text = String(e.text ?? '').trim().slice(0, 500);
    const art = String(e.reason ?? e.category ?? '').trim();
    out.push({ untisId: id, datum: iso(e.date), ...(e.subject ? { fach: String(e.subject) } : {}), ...(art ? { art } : {}), text });
  }
  return out.sort((a, b) => b.datum.localeCompare(a.datum));
}

/**
 * Kurzer Abgleich (nur letzte Wochen): ältere Fehlzeiten, Verspätungen und Einträge aus dem alten Stand behalten.
 * Klassenliste: Ein Export bleibt, bis ein neuer kommt.
 */
export function leitungMischen(alt: LeitungStand | undefined, neu: LeitungStand): LeitungStand {
  const ab = neu.klassenbuchAb;
  if (!alt) return neu;
  return {
    ...neu,
    klassen: neu.klassen.map((k) => {
      const a = alt.klassen.find((x) => klasseNorm(x.name) === klasseNorm(k.name));
      if (!a) return k;
      if (a.von !== k.von || a.bis !== k.bis) return k;
      if (!k.klasseId || a.klasseId !== k.klasseId) return k;
      if (k.planFehlt) return { ...a, quelle: k.quelle, planFehlt: true, teilstand: true, letzterPlan: a.letzterPlan ?? alt.abgerufen };
      const vorher = <T extends { datum: string }>(l: T[] | undefined) => (ab ? (l ?? []).filter((x) => x.datum < ab) : []);
      return {
        ...k,
        ...(ab && k.basis && a.basis && !a.teilstand ? { teilstand: false } : {}),
        fehl: [...vorher(a.fehl), ...k.fehl],
        versp: [...vorher(a.versp), ...k.versp],
        ...(k.eintraege ? { eintraege: [...k.eintraege, ...vorher(a.eintraege)] } : a.eintraege ? { eintraege: a.eintraege } : {})
      };
    })
  };
}

// ---------- Klassenliste aus dem Export ----------

/**
 * Klassenliste aus dem Stammdaten-Export (wie E119). Zeilen anderer Klassen werden verworfen, ebenso alles außer
 * Name, Geschlecht, Geburtsdatum, Nachteilsausgleich und WebUntis-Nummer. Ohne Klassenspalte gelten alle Zeilen.
 */
export function listeAusExport(zeilen: { vorname: string; nachname: string; klasse: string; geschlecht?: LeitungSchueler['geschlecht']; nta: string; geburt: string; untisId?: number }[], klasse: string): LeitungSchueler[] {
  const n = klasseNorm(klasse);
  const passend = zeilen.filter((z) => z.nachname && (!z.klasse || klasseNorm(z.klasse) === n));
  return passend.map((z) => ({
    untisId: z.untisId ?? 0, vorname: z.vorname, nachname: z.nachname,
    ...(z.geschlecht ? { geschlecht: z.geschlecht } : {}), ...(z.nta ? { nta: z.nta } : {}), ...(z.geburt ? { geburt: z.geburt } : {})
  })).sort((a, b) => a.nachname.localeCompare(b.nachname, 'de') || a.vorname.localeCompare(b.vorname, 'de'));
}

// ---------- Auswertung für die Seite ----------

export const profilVon = (klasse: string) => (/FOS/i.test(klasse) ? 'FOS' : 'OSZ');
/** Frist für die Entschuldigung ab dem ersten Fehltag (E94): FOS 3 Tage, Berufsschule 14 Tage. */
export const fristTage = (klasse: string) => (profilVon(klasse) === 'FOS' ? 3 : 14);
const plusTage = (isoDatum: string, n: number) => {
  const d = new Date(isoDatum + 'T12:00');
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};

export interface SchuelerZahlen {
  s: LeitungSchueler;
  fehl: number; // Einheiten E + UE + offen
  e: number; ue: number; offen: number;
  quote: number | null; // 0–1, Basis gehaltene Einheiten der Klasse; null = unsicher/gesperrt
  versp: number; minuten: number;
  eintraege: number;
  nta: string;
}

export type LeitungSpalte = 'fehl' | 'minuten' | 'name' | 'quote' | 'e' | 'ue' | 'offen' | 'versp' | 'eintraege';

/** Gleiche Werte bleiben alphabetisch, auch bei absteigender Zahlensortierung. */
export function leitungSortieren(liste: readonly SchuelerZahlen[], spalte: LeitungSpalte, aufsteigend: boolean): SchuelerZahlen[] {
  const richtung = aufsteigend ? 1 : -1;
  const zahl = (x: SchuelerZahlen) => {
    const v = (x as unknown as Record<string, unknown>)[spalte];
    return typeof v === 'number' ? v : -1;
  };
  return [...liste].sort((a, b) => {
    if (spalte !== 'name' && zahl(a) !== zahl(b)) return richtung * (zahl(a) - zahl(b));
    const name = a.s.nachname.localeCompare(b.s.nachname, 'de') || a.s.vorname.localeCompare(b.s.vorname, 'de');
    return spalte === 'name' ? richtung * name : name;
  });
}

/** Dieselbe Zeitbasis für Tabelle, Profil, Bericht und Vergleich: nur abgeschlossene Tage vor dem Stichtag. */
function mitStichtag(k: LeitungKlasse, abruf?: string): LeitungKlasse {
  const tag = stichtagVon(k, abruf);
  if (!tag || !k.basis?.length) return k;
  const basis = k.basis.filter((b) => b.datum < tag);
  const fehl = k.fehl.filter((f) => f.datum < tag);
  const versp = k.versp.filter((v) => v.datum < tag);
  if (basis.length === k.basis.length && fehl.length === k.fehl.length && versp.length === k.versp.length) return k;
  return { ...k, basis, fehl, versp, gehalten: basis.reduce((n, b) => n + b.stunden, 0) };
}

/** Strukturelle Prüfung der Fehlzeitenbasis (Dubletten, Teilstunden, fehlende Blöcke) ohne Listen-/Teilstandregeln. */
function basisUnklar(k: LeitungKlasse): boolean {
  const ids = new Set(k.schueler.map((s) => s.untisId).filter(Boolean));
  const fehl = k.fehl.filter((x) => ids.has(x.untisId));
  const basis = k.basis ?? [];
  const slot = (b: { datum: string; beginn: string }) => b.datum + '/' + b.beginn;
  const nachZeit = new Map(basis.map((b) => [slot(b), b]));
  const eindeutig = new Set(fehl.map((f) => f.untisId + '/' + slot(f))).size === fehl.length;
  return !eindeutig || basis.some((b) => !(Number.isInteger(b.stunden) && b.stunden > 0)) ||
    !basis.length || !ids.size || !!k.teilstand || nachZeit.size !== basis.length ||
    basis.reduce((n, b) => n + b.stunden, 0) !== k.gehalten ||
    fehl.some((f) => nachZeit.get(slot(f))?.stunden !== f.stunden);
}

export function zahlen(k: LeitungKlasse, nta: Record<string, string> = {}): SchuelerZahlen[] {
  const kk = mitStichtag(k);
  // Eine unklare/dublette Basis sperrt die Tabellenquote für die Klasse (R-02/R-03), wie Profil und Bericht.
  const klasseUnsicher = kk.basis?.length ? basisUnklar(kk) : false;
  return kk.schueler.map((s) => {
    const soll = kk.auswertung ? kk.auswertung.soll[s.untisId] : kk.gehalten;
    const f = kk.fehl.filter((x) => x.untisId === s.untisId);
    const sum = (st?: LeitungFehl['status']) => f.filter((x) => !st || x.status === st).reduce((a, x) => a + x.stunden, 0);
    const v = kk.versp.filter((x) => x.untisId === s.untisId);
    const gesperrt = !!kk.auswertung?.gesperrt.includes(s.untisId);
    const quote: number | null = kk.basis?.length
      ? (klasseUnsicher || gesperrt || !soll || sum() > soll ? null : sum() / soll)
      : (soll && !gesperrt ? sum() / soll : 0);
    return {
      s, fehl: sum(), e: sum('E'), ue: sum('UE'), offen: sum('offen'),
      quote,
      versp: v.length, minuten: v.reduce((a, x) => a + x.minuten, 0),
      eintraege: (kk.eintraege ?? []).filter((x) => x.untisId === s.untisId).length,
      nta: ntaVon(kk, s, nta)
    };
  });
}

/** Nachteilsausgleich: von der Klassenleitung in L.E.O. eingetragen geht vor dem Export. Leer = keiner. */
export function ntaVon(k: Pick<LeitungKlasse, 'name'>, s: LeitungSchueler, nta: Record<string, string> = {}): string {
  const eigen = nta[`${klasseNorm(k.name)}|${s.untisId || nn(s.nachname + ' ' + s.vorname)}`];
  return eigen !== undefined ? eigen : s.nta ?? '';
}
export const ntaSchluessel = (k: Pick<LeitungKlasse, 'name'>, s: LeitungSchueler) => `${klasseNorm(k.name)}|${s.untisId || nn(s.nachname + ' ' + s.vorname)}`;

export interface OffenerTag { untisId: number; datum: string; stunden: number; frist: string; abgelaufen: boolean }
/** Offene Tage (Entschuldigung ungeklärt) mit Frist; je Schüler und Tag einmal. Sortiert: abgelaufene zuerst, dann älteste. */
export function offeneTage(k: LeitungKlasse, heute: string): OffenerTag[] {
  const tage = new Map<string, OffenerTag>();
  const n = fristTage(k.name);
  for (const f of k.fehl) {
    if (f.status !== 'offen') continue;
    const key = `${f.untisId}|${f.datum}`;
    const t = tage.get(key) ?? { untisId: f.untisId, datum: f.datum, stunden: 0, frist: plusTage(f.datum, n), abgelaufen: false };
    t.stunden += f.stunden;
    t.abgelaufen = heute > t.frist;
    tage.set(key, t);
  }
  return [...tage.values()].sort((a, b) => Number(b.abgelaufen) - Number(a.abgelaufen) || a.datum.localeCompare(b.datum));
}

/** Verspätungen je Wochentag (Mo–Fr): Anzahl und Minuten. */
export function wochentage(v: LeitungVersp[]): { tag: string; anzahl: number; minuten: number }[] {
  const t = ['Mo', 'Di', 'Mi', 'Do', 'Fr'].map((tag) => ({ tag, anzahl: 0, minuten: 0 }));
  for (const x of v) {
    const w = new Date(x.datum + 'T12:00').getDay();
    if (w < 1 || w > 5) continue;
    t[w - 1].anzahl++;
    t[w - 1].minuten += x.minuten;
  }
  return t;
}

/** Stufen wie in der 30-%-Übersicht: unter 15 %, ab 15, ab 20, ab 30 %. */
export const quoteStufe = (q: number): 'ok' | 'achtung' | 'hoch' | 'n' => (q >= 0.3 ? 'n' : q >= 0.2 ? 'hoch' : q >= 0.15 ? 'achtung' : 'ok');

/** Tage eines Schülers für die aufgeklappte Zeile: Fehlzeiten und Verspätungen nach Datum, neueste zuerst. */
export function tageVon(k: LeitungKlasse, untisId: number) {
  const m = new Map<string, { datum: string; fehl: LeitungFehl[]; versp: LeitungVersp[]; eintraege: LeitungEintrag[] }>();
  const tag = (d: string) => { let t = m.get(d); if (!t) { t = { datum: d, fehl: [], versp: [], eintraege: [] }; m.set(d, t); } return t; };
  for (const f of k.fehl) if (f.untisId === untisId) tag(f.datum).fehl.push(f);
  for (const v of k.versp) if (v.untisId === untisId) tag(v.datum).versp.push(v);
  for (const e of k.eintraege ?? []) if (e.untisId === untisId) tag(e.datum).eintraege.push(e);
  for (const t of m.values()) t.fehl.sort((a, b) => a.beginn.localeCompare(b.beginn));
  return [...m.values()].sort((a, b) => b.datum.localeCompare(a.datum));
}

/**
 * Klassenliste aus dem Stammdaten-Bericht von WebUntis (feste englische Spalten wie in stammdatenEinlesen).
 * Nur die eigene Klasse, nur Name, Geschlecht, Geburtsdatum, Nachteilsausgleich und Nummer.
 */
export function listeAusBericht(zeilen: Record<string, string>[], klasse: string): LeitungSchueler[] {
  // Ohne Klassenspalte lässt sich nicht prüfen, ob WebUntis wirklich nur diese Klasse geliefert hat (E186): verwerfen,
  // dann leitet L.E.O. die Liste aus dem Klassenbuch ab. Ein von Hand eingelesener Export darf ohne Spalte sein.
  if (!zeilen.some((z) => (z['klasse.name'] ?? '').trim())) return [];
  return listeAusExport(zeilen.map((z) => {
    const nta = (z['attribute.Nachteilsausgleich'] ?? '').trim();
    const id = Number(z['id']);
    return {
      vorname: (z['foreName'] ?? '').trim(), nachname: (z['longName'] || z['name'] || '').trim(), klasse: (z['klasse.name'] ?? '').trim(),
      geschlecht: gesch(z['gender']),
      nta: nta && !/^(nein|false|0)$/i.test(nta) ? (/^(ja|true|1|x)$/i.test(nta) ? 'Nachteilsausgleich (laut WebUntis)' : nta) : '',
      geburt: geburtsdatum(z),
      untisId: Number.isFinite(id) && id > 0 ? id : undefined
    };
  }), klasse);
}

/** Was der WebUntis-Abruf für die Klassenleitung braucht. undefined = nicht abfragen (Modul ausgeschaltet). */
export function leitungOpt(e: { leitungHand?: string[]; leitung?: LeitungStand; module?: Partial<Record<string, boolean>> }): { hand: string[]; listen: Record<string, LeitungSchueler[]> } | undefined {
  if (e.module?.klassenleitung === false) return undefined;
  const listen: Record<string, LeitungSchueler[]> = {};
  // Nur von Hand eingelesene Listen bleiben (E186). Bericht und Ableitung prüft jeder Abgleich neu, damit eine falsche
  // Liste nicht für immer hängen bleibt.
  // E206: Eine eingelesene „Klassenliste“ mit mehr als 60 Personen war eine Datei ohne Klassenspalte (ganze Schule):
  // nicht weiter behalten, dann schätzt der Abgleich neu.
  for (const k of e.leitung?.klassen ?? []) if (k.liste === 'export' && k.vonHand && k.schueler.length && k.schueler.length <= LISTE_MAX) listen[klasseNorm(k.name)] = k.schueler;
  return { hand: e.leitungHand ?? [], listen };
}

/** Klassen, für die die Seite Reiter zeigt: Stand aus WebUntis, dazu von Hand genannte, die noch nicht abgerufen sind. */
export function leitungKlassen(e: { leitungHand?: string[]; leitung?: LeitungStand }): { name: string; k?: LeitungKlasse }[] {
  const out: { name: string; k?: LeitungKlasse }[] = (e.leitung?.klassen ?? []).map((k) => ({ name: k.name, k }));
  for (const h of e.leitungHand ?? []) if (h.trim() && !out.some((x) => klasseNorm(x.name) === klasseNorm(h))) out.push({ name: h.trim() });
  return out;
}

// ---------- Von Hand ausgeblendet (E186) ----------

/** Schlüssel für „gehört nicht zu meiner Klasse“: WebUntis-Nummer, sonst Name. */
export const ausSchluessel = (s: LeitungSchueler) => (s.untisId ? String(s.untisId) : nn(s.nachname + ' ' + s.vorname));

/**
 * Klasse ohne die Schüler, die die Klassenleitung ausgeblendet hat; Fehlzeiten usw. hängen an der Liste.
 * `bekannt` (E206): Schüler aus den eigenen Kursen. Steht dort für eine abgeleitete Liste (Klassenbuch) eine ANDERE
 * Klasse sicher fest (LUSD- oder WebUntis-Export, `klasseSicher`), fällt der Schüler ebenfalls raus.
 */
export function ohneAusgeblendete(k: LeitungKlasse, aus: Record<string, string[]> = {}, bekannt: { untisId?: number; klasse?: string; klasseSicher?: boolean }[] = []): LeitungKlasse {
  const weg = new Set(aus[klasseNorm(k.name)] ?? []);
  const fremd = new Set(k.liste === 'klassenbuch'
    ? bekannt.filter((s) => s.untisId && s.klasseSicher && s.klasse && !klassenTeileN(s.klasse).includes(klasseNorm(k.name))).map((s) => s.untisId)
    : []);
  if (!weg.size && !fremd.size) return k;
  return { ...k, schueler: k.schueler.filter((s) => !weg.has(ausSchluessel(s)) && !fremd.has(s.untisId)) };
}
const klassenTeileN = (k: string) => [klasseNorm(k), ...k.split(/[+,/]/).map(klasseNorm)].filter(Boolean);

/** Nur identische Zeitfenster vergleichen. Bei unklarer Zuordnung keine Prozentwerte erfinden. */
function profilBasis(k: LeitungKlasse, person?: number, abruf?: string) {
  const kk = mitStichtag(k, abruf);
  const ids = new Set(kk.schueler.map((s) => s.untisId).filter((id) => id && (person === undefined || person === id)));
  const fehl = kk.fehl.filter((x) => ids.has(x.untisId));
  const basis = kk.basis ?? [];
  const slot = (b: {datum: string; beginn: string}) => b.datum + '/' + b.beginn;
  const nachZeit = new Map(basis.map((b) => [slot(b), b]));
  const unklar = (person === undefined ? basisUnklar(kk) : false) ||
    (() => {
      const eigene = fehl.filter((x) => ids.has(x.untisId));
      const eindeutig = new Set(eigene.map(f => f.untisId + '/' + slot(f))).size === eigene.length;
      return !eindeutig || basis.some(b => !(Number.isInteger(b.stunden) && b.stunden > 0)) ||
        !basis.length || !ids.size || kk.teilstand || nachZeit.size !== basis.length ||
        basis.reduce((n, b) => n + b.stunden, 0) !== kk.gehalten ||
        eigene.some((f) => nachZeit.get(slot(f))?.stunden !== f.stunden);
    })();
  const fachUnklar = basis.some((b) => !b.fach) || fehl.some((f) => f.fach && f.fach.trim() !== nachZeit.get(slot(f))?.fach);
  const proKlasse = person === undefined;
  const unsicher = !!unklar || !!kk.auswertung?.gesperrt.some(id=>ids.has(id)) || (proKlasse && (kk.liste !== 'export' || ids.size !== kk.schueler.length));
  const gewicht = (b: LeitungBlock) => kk.auswertung
    ? [...ids].filter(id=>dabei(kk,id,b.datum)).length : ids.size;
  const aktiv = kk.auswertung ? basis.filter(b=>gewicht(b)>0) : basis;
  return { ids, basis:aktiv, fehl, nachZeit, slot, gewicht, unsicher:unsicher || !aktiv.length, fachUnklar };
}

export function fehlprofil(k: LeitungKlasse, person?: number, abruf?: string) {
  const { ids, basis, fehl, nachZeit, slot, gewicht, unsicher, fachUnklar } = profilBasis(k, person, abruf);
  const summen = (gruppe: (b: LeitungBlock) => string, sperre = false) => {
    const m = new Map<string, { name: string; soll: number; fehl: number; ue: number; offen: number }>();
    function zeile(name: string) {
      if (!m.has(name)) m.set(name, { name, soll: 0, fehl: 0, ue: 0, offen: 0 });
      return m.get(name)!;
    }
    for (const b of basis) zeile(gruppe(b)).soll += b.stunden * gewicht(b);
    for (const f of fehl) {
      const z = zeile(gruppe(nachZeit.get(slot(f)) ?? { ...f, fach: f.fach ?? '' }));
      z.fehl += f.stunden;
      if (f.status === 'UE') z.ue += f.stunden;
      if (f.status === 'offen') z.offen += f.stunden;
    }
    return [...m.values()].map((z) => ({ ...z, quote: unsicher || sperre || !z.soll || z.fehl > z.soll ? null : z.fehl / z.soll }))
      .sort((a, b) => a.name.localeCompare(b.name, 'de'));
  };
  const tage = summen((b) => b.datum);
  const woche = summen((b) => String((new Date(b.datum + 'T12:00').getDay() + 6) % 7))
    .map((x) => ({ ...x, name: ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'][Number(x.name)] }));
  return {
    unsicher, fachUnklar, anzahl: ids.size, gesamt: summen(() => 'Alle Fächer')[0],
    fehltage: tage.filter((t) => t.fehl > 0).length,
    ganz: tage.filter((t) => t.quote === 1).length,
    faecher: summen((b) => b.fach || 'Ohne eindeutiges Fach', fachUnklar),
    woche, monate: summen((b) => b.datum.slice(0, 7)), beginn: summen((b) => b.beginn)
  };
}


/** Wochen beziehen sich auf den Berliner Abgleichzeitpunkt, nicht auf den heutigen Gerätetag.
 * Montag bis Sonntag. Ganze Wochen ohne Klassenunterricht zählen nicht mit. */
export function fehlmuster(k: LeitungKlasse, abgerufen: string, person?: number) {
  const { ids, basis, fehl, slot, gewicht, unsicher } = profilBasis(k, person);
  if (unsicher) return null;
  const tagMs = 86400000;
  const tag = (datum: string) => Date.parse(datum + 'T00:00:00Z') / tagMs;
  const isoTag = (nr: number) => new Date(nr * tagMs).toISOString().slice(0, 10);
  const wochentag = (nr: number) => (nr + 3) % 7;
  const montag = (nr: number) => nr - wochentag(nr);
  const zeitpunkt = new Date(abgerufen);
  const stichtag = Number.isFinite(zeitpunkt.getTime())
    ? tag(new Intl.DateTimeFormat('sv-SE', { timeZone:'Europe/Berlin' }).format(zeitpunkt)) : null;
  const wochen = new Map<number, { soll:number; fehl:number }>();
  const abwesend = new Map<string, number>();
  const jePerson = new Map<number,number>();
  for (const f of fehl) {
    abwesend.set(slot(f), (abwesend.get(slot(f)) ?? 0) + f.stunden);
    jePerson.set(f.untisId, (jePerson.get(f.untisId) ?? 0) + f.stunden);
  }

  type Feld = { soll:number; fehl:number; termine:{ datum:string; soll:number; fehl:number }[] };
  const raster = new Map<string,Map<number,Feld>>();
  const tage = new Set<number>();
  for (const b of basis) {
    const nr = tag(b.datum);
    if (!Number.isInteger(nr) || isoTag(nr) !== b.datum || (stichtag !== null && nr > stichtag)) return null;
    const start = montag(nr);
    const soll = b.stunden * gewicht(b);
    const fehlt = abwesend.get(slot(b)) ?? 0;
    if (stichtag !== null && start < montag(stichtag)) {
      const w = wochen.get(start) ?? { soll:0, fehl:0 };
      w.soll += soll;
      w.fehl += fehlt;
      wochen.set(start,w);
    }
    const wt = wochentag(nr);
    tage.add(wt);
    const zeile = raster.get(b.beginn) ?? new Map<number,Feld>();
    const feld: Feld = zeile.get(wt) ?? {soll:0,fehl:0,termine:[]};
    feld.soll += soll;
    feld.fehl += fehlt;
    feld.termine.push({datum:b.datum,soll,fehl:fehlt});
    zeile.set(wt,feld);
    raster.set(b.beginn,zeile);
  }
  const zeitraum = (starts:number[]) => {
    let fehl = 0, soll = 0;
    for (const start of starts) {
      const w = wochen.get(start)!;
      fehl += w.fehl;
      soll += w.soll;
    }
    return {von:isoTag(starts[0]), bis:isoTag(starts[3]+6), fehl, soll, quote:fehl/soll};
  };
  const acht = [...wochen.keys()].sort((a,b)=>a-b).slice(-8);
  const vergleich = acht.length === 8 ? { davor:zeitraum(acht.slice(0,4)), zuletzt:zeitraum(acht.slice(4)) } : null;
  const quoten = [...ids].flatMap(id=>{
    const soll = k.auswertung ? basis.reduce((n,b)=>n+(dabei(k,id,b.datum)?b.stunden:0),0) : k.gehalten;
    return soll ? [(jePerson.get(id) ?? 0)/soll] : [];
  }).sort((a,b)=>a-b);
  const mitte = Math.floor(quoten.length/2);
  const median = person === undefined ? (quoten[mitte] + quoten[Math.floor((quoten.length-1)/2)])/2 : null;
  const spalten = [...tage].sort((a,b)=>a-b);
  return {
    median, vergleich, wochen:stichtag === null ? null : acht.length,
    tage:spalten.map(i=>['Mo','Di','Mi','Do','Fr','Sa','So'][i]),
    zeilen:[...raster.entries()].sort(([a],[b])=>a.localeCompare(b,'de',{numeric:true})).map(([beginn,zeile])=>({
      beginn, felder:spalten.map(i=>zeile.get(i))
    }))
  };
}
