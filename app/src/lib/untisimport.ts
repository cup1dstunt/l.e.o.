// Echte Übernahme aus WebUntis (V11, Stufe 1: nur lesen).
// Datenschutz: Das Lehrerkonto sieht die ganze Schule. Übernommen wird nur, was zu den EIGENEN Stunden gehört;
// alles andere wird direkt nach dem Abruf im Arbeitsspeicher verworfen und nie gespeichert.
// Ehrlich: Die Zuordnung über das Lehrerkürzel ist aus dem Verbindungstest abgeleitet, aber noch nicht mit echten Daten geprüft.
import type { Daten, Fehlzeit, Kurs, Leistung, Schueler, Stunde, Termin, UntisTag, Verspaetung } from './typen.ts';
import { quelleAbgleichen, type AbgleichZahlen } from './kalender.ts';
import { alsListe, kennungenVon, type Sitzung } from './untis.ts';
import { alleSitzplaene, ausVorlage } from './sitzplan.ts';
import { BEISPIEL_KURSE, istBeispielSchueler } from './beispiel.ts';
import { schluessel } from './ablage.ts';
import { profilVorschlag, kaSchluesselAngleichen } from './bildungsgang.ts';
import { leitungErkennen, klassenStunden, einheitenZaehlen, Sammler, auswerten, eintraegeAus, listeAusBericht, leitungMischen, type KlStunde } from './klassenleitung.ts';
import type { LeitungKlasse, LeitungSchueler } from './typen.ts';

// ---------- kleine, getestete Bausteine ----------

/** 20261118 → 2026-11-18 */
export const isoAusUntis = (n: number | string) => {
  const s = String(n);
  return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
};
/** 815 → 08:15 */
export const zeitAusUntis = (n: number | string) => {
  const s = String(n).padStart(4, '0');
  return `${s.slice(0, 2)}:${s.slice(2, 4)}`;
};
const minutenVon = (n: number) => Math.floor(n / 100) * 60 + (n % 100);
/** Unterrichtseinheiten zu 45 Minuten (eine Doppelstunde = 2). */
export const einheiten = (start: number, ende: number) => Math.max(1, Math.round((minutenVon(ende) - minutenVon(start)) / 45));
export const untisDatumAus = (d: Date) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();

export type Art = 'E' | 'UE' | 'offen' | 'verspaetung' | null;

/** Status aus WebUntis auf L.E.O. abbilden (E94, E95). null = anwesend. */
export function artAusUntis(excuseStatus?: string | null, grund?: string | null, minuten?: number | null): Art {
  const st = (excuseStatus ?? '').trim().toLowerCase();
  const g = (grund ?? '').trim();
  if (!st && !g && !minuten) return null;
  if (st.startsWith('versp') || /^V\s*\(/.test(g)) return 'verspaetung';
  if (st.startsWith('nicht')) return 'UE';
  if (st.startsWith('entsch')) return 'E';
  if (g === 'UE') return 'UE';
  return 'offen';
}

export const geschlechtAus = (g?: string): Schueler['geschlecht'] => (/^(f|w)/i.test(g ?? '') ? 'w' : /^m/i.test(g ?? '') ? 'm' : 'd');

/** Schlüssel für eine neue Klasse aus WebUntis: FOS-Klassen FOS, KA-Klassen je Fach (E212), sonst OSZ. */
export const profilAus = (klasse: string, fach = ''): Kurs['profil'] => profilVorschlag(klasse, fach);

/** Tabelle aus einem WebUntis-Export (CSV oder Tab) lesen. Trennzeichen wird erkannt, Anführungszeichen beachtet. */
export function tabelleLesen(text: string): Record<string, string>[] {
  const zeilen = text.replace(/^﻿/, '').split(/\r?\n/).filter((z) => z.trim());
  if (!zeilen.length) return [];
  const kopf = zeilen[0];
  const trenner = ['\t', ';', ','].map((t) => [t, kopf.split(t).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const teilen = (z: string) => {
    const out: string[] = [];
    let cur = '';
    let q = false;
    for (let i = 0; i < z.length; i++) {
      const c = z[i];
      if (c === '"') { if (q && z[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
      else if (c === trenner && !q) { out.push(cur); cur = ''; }
      else cur += c;
    }
    out.push(cur);
    return out.map((x) => x.trim());
  };
  const namen = teilen(kopf);
  return zeilen.slice(1).map((z) => {
    const w = teilen(z);
    return Object.fromEntries(namen.map((n, i) => [n, w[i] ?? '']));
  });
}

/** 05.02.2006, 2006-02-05 oder 20060205 → 2006-02-05; sonst leer */
export function datumLesen(t: string): string {
  const s = (t ?? '').trim();
  let m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(s);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = /^(\d{4})(\d{2})(\d{2})$/.exec(s);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  return '';
}

/**
 * Geburtsdatum und Nachteilsausgleich aus dem Stammdaten-Export übernehmen.
 * Nur für Schüler, die schon in L.E.O. sind (eigene Klassen). Adressen, Telefon, Mail und alles andere werden ignoriert.
 */
export function stammdatenEinlesen(d: Daten, text: string): { gelesen: number; zugeordnet: number } {
  const zeilen = tabelleLesen(text);
  let zugeordnet = 0;
  for (const z of zeilen) {
    const id = Number(z['id']);
    const s =
      d.schueler.find((x) => x.untisId !== undefined && x.untisId === id) ??
      d.schueler.find((x) => x.nachname === (z['longName'] || z['name']) && x.vorname === z['foreName']);
    if (!s) continue;
    zugeordnet++;
    const geb = datumLesen(z['birthDate']);
    if (geb) s.geburt = geb;
    const nta = (z['attribute.Nachteilsausgleich'] ?? '').trim();
    if (nta && !/^(nein|false|0)$/i.test(nta)) s.nta = /^(ja|true|1|x)$/i.test(nta) ? 'Nachteilsausgleich (laut WebUntis)' : nta;
    if (z['klasse.name']) { s.klasse = z['klasse.name']; s.klasseSicher = true; }
  }
  // Der Bericht ist die vollständige Klassenliste (siehe gehoertInKurs)
  const klassen = zeilen.map((z) => z['klasse.name']).filter(Boolean);
  if (klassen.length) for (const k of d.kurse) if (k.untis) exportVermerken(k, klassen);
  return { gelesen: zeilen.length, zugeordnet };
}

// ---------- Abruf ----------

export interface Paket {
  kuerzel: string;
  gegencheck?: Gegencheck; // Abgleich mit der Wochenansicht der WebUntis-Webseite (E168)
  von: string;
  bis: string;
  kurse: { klasseId: number; klassen?: number[]; fachId: number; name: string; fach: string; klasse: string; raum: string; gehalten: number; anzahl: number; schueler: Set<number> }[];
  schueler: { untisId: number; vorname: string; nachname: string; geschlecht: Schueler['geschlecht']; klasse?: string }[];
  stunden: { key: string; tag: number; beginn: string; ende: string; raum?: string }[];
  fehlzeiten: { key: string; untisId: number; datum: string; beginn: string; stunden: number; status: Fehlzeit['status']; grund: string }[];
  verspaetungen: { key: string; untisId: number; datum: string; ankunft: string; minuten: number }[];
  ausfaelle: { key: string; datum: string; beginn: string }[];
  termine?: { key: string; datum: string; beginn: string; ende: string }[]; // alle eigenen Stunden im Schuljahr (Semesterplanung)
  // eigene Stunden je Tag rund um heute (E149), mit Klasse, Raum, Ausfall und Vertretung; fehlt = altes Paket
  tage?: { key: string; datum: string; beginn: string; ende: string; titel: string; raum?: string; ausfall?: boolean; abgegeben?: boolean; vertretung?: boolean; pruefung?: boolean; klassen?: number[]; fachId?: number; klasse?: string }[];
  tageVon?: string;
  tageBis?: string;
  ferien?: { name: string; von: string; bis: string }[]; // Ferien und Feiertage (getHolidays)
  pruefungen?: Pruefung[]; // Prüfungen der eigenen Klassen (V17); fehlt = Abruf nicht möglich, alter Stand bleibt
  stammdaten: string[]; // CSV-Texte, falls der Bericht automatisch abrufbar war
  klassenbuchAb?: string; // gesetzt beim kurzen Abgleich: Fehlzeiten und Verspätungen nur ab diesem Tag (E119)
  leitung?: LeitungKlasse[]; // Klassen, deren Klassenleitung man ist (E179); fehlt = nicht abgefragt (Modul aus)
}

/** Wie weit der kurze Abgleich zurückschaut: Berufsschulfrist 14 Tage plus Zeit, bis die Klassenleitung einträgt. */
export const KURZ_TAGE = 28;
/** Tagesgenaue Stunden (E149, E151): eine Woche zurück bis zum Ende des Schuljahres */
export const TAGE_ZURUECK = 7;

export interface HolenOpt {
  ab?: string; // ISO-Datum: Klassenbuch erst ab hier lesen (kurzer Abgleich); fehlt = ganzes Halbjahr
  bekannt?: Map<string, Set<number>>; // schon bekannte Schüler je Klasse (`klasseId-fachId`), z. B. aus dem Export
  leitung?: { hand: string[]; listen: Record<string, LeitungSchueler[]> }; // Klassenleitung (E179): von Hand genannte Klassen, Klassenlisten aus dem Export; fehlt = nicht abfragen
}

/** Bekannte WebUntis-Schüler je Klasse, damit deren Fehlzeiten auch ohne eigenen Klassenbuch-Eintrag ankommen. */
export function bekanntAus(d: Daten): Map<string, Set<number>> {
  const m = new Map<string, Set<number>>();
  for (const k of d.kurse) {
    if (!k.untis) continue;
    const ids = new Set<number>();
    for (const id of k.schueler) { const s = d.schueler.find((x) => x.id === id); if (s?.untisId !== undefined) ids.add(s.untisId); }
    m.set(untisKey(k.untis), ids);
  }
  return m;
}

const kursKey = (klasseId: number, fachId: number, klassen?: number[]) =>
  klassen && klassen.length > 1 ? `${[...klassen].sort((a, b) => a - b).join('+')}-${fachId}` : `${klasseId}-${fachId}`;
/** Schlüssel einer Klasse aus WebUntis. Zusammengelegte Klassen (z. B. KA und FOS gemeinsam) bekommen einen eigenen Schlüssel. */
export const untisKey = (u: { klasseId: number; fachId: number; klassen?: number[] }) => kursKey(u.klasseId, u.fachId, u.klassen);

/** Prüfung aus WebUntis, schon auf eigene Klassen bezogen, ohne Schülerliste. */
export interface Pruefung {
  id: string;
  keys: string[]; // eigene Klassen (Klasse + Fach), bei fremden Prüfungen die eigenen Klassen derselben Klasse
  fremd: boolean; // andere Lehrkraft bzw. anderes Fach
  titel: string;
  datum: string;
  beginn?: string;
  ende?: string;
}

type KursRef = { key: string; klasseId: number; klassen?: number[]; fachId: number; klasse: string; fach: string; fachKurz?: string };

/**
 * Prüfungen aus WebUntis (JSON-RPC `getExams` oder Web-Schnittstelle `api/exams`, beide Formen) den eigenen Klassen zuordnen.
 * Eigen = Klasse und Fach passen zu einer eigenen Klasse. Fremd = andere Prüfung in einer eigenen Klasse (Hinweis gegen
 * Klausurhäufung). Alles andere wird verworfen, Schülerlisten werden nie übernommen. Ungetestet mit echtem WebUntis.
 */
export function pruefungenZuordnen(roh: any[], kurse: KursRef[], klassenNamen: Map<number, string>, faecher: Map<number, string>): Pruefung[] {
  const norm = (x: unknown) => String(x ?? '').trim().toLowerCase();
  const out: Pruefung[] = [];
  const gesehen = new Set<string>();
  for (const p of roh) {
    if (!p) continue;
    const datumRoh = p.examDate ?? p.date;
    if (!datumRoh) continue;
    const datum = isoAusUntis(datumRoh);
    // Klassen: Zahlen (ids), Texte (Namen) oder Objekte
    const kl = ([] as any[]).concat(p.classes ?? p.klassen ?? p.studentClass ?? []);
    const klIds = new Set(kl.map((x) => (typeof x === 'object' ? x?.id : typeof x === 'number' ? x : undefined)).filter((x) => x !== undefined));
    const klNamen = new Set(kl.map((x) => norm(typeof x === 'object' ? x?.name : typeof x === 'string' ? x : klassenNamen.get(x))).filter(Boolean));
    const su = p.subject;
    const suId = typeof su === 'number' ? su : typeof su === 'object' ? su?.id : undefined;
    const suName = norm(typeof su === 'string' ? su : typeof su === 'object' ? su?.name ?? su?.longName : suId !== undefined ? faecher.get(suId) : '');
    const inKlasse = kurse.filter((k) => (k.klassen ?? [k.klasseId]).some((x) => klIds.has(x)) || klassenTeile(k.klasse).some((x) => klNamen.has(norm(x))));
    if (!inKlasse.length) continue;
    const fachPasst = (k: KursRef) => (suId !== undefined && suId === k.fachId) || (!!suName && [norm(k.fach), norm(k.fachKurz)].includes(suName));
    const eigene = inKlasse.filter(fachPasst);
    const fremd = !eigene.length;
    const art = String(p.examType ?? p.typeName ?? p.name ?? 'Prüfung').trim() || 'Prüfung';
    const fachText = (typeof su === 'string' ? su : su?.longName || su?.name || (suId !== undefined ? faecher.get(suId) : '')) || '';
    const titel = fremd ? `${art}${fachText ? ' ' + fachText : ''} (andere Lehrkraft)` : `${art}${p.name && p.name !== art ? ' · ' + p.name : ''}`;
    const id = String(p.id ?? `${datum}-${[...klIds, ...klNamen].join('.')}-${suId ?? suName}`);
    if (gesehen.has(id)) continue;
    gesehen.add(id);
    out.push({
      id, keys: (fremd ? inKlasse : eigene).map((k) => k.key), fremd, titel: titel.slice(0, 120), datum,
      beginn: p.startTime ? zeitAusUntis(p.startTime) : undefined, ende: p.endTime ? zeitAusUntis(p.endTime) : undefined
    });
  }
  return out;
}

/** Prüfungen in Kalendertermine verwandeln (Quelle WebUntis). */
export function pruefungenAlsTermine(p: Pruefung[], kid: Map<string, string>): Termin[] {
  return p.map((x) => {
    const kursIds = [...new Set(x.keys.map((k) => kid.get(k)).filter((k): k is string => !!k))];
    const t: Termin = { id: 'up' + x.id.replace(/[^\w.-]/g, ''), uid: x.id, quelle: 'untis', art: 'pruefung', titel: x.titel, datum: x.datum, kursIds };
    if (x.beginn) { t.beginn = x.beginn; t.ende = x.ende; }
    if (x.fremd) t.fremd = true;
    return t;
  }).filter((t) => t.kursIds?.length);
}

/** Holt alles für die eigenen Stunden des laufenden Halbjahres. `melde` zeigt den Fortschritt. */
export async function holen(sz: Sitzung, melde: (t: string) => void, opt: HolenOpt = {}): Promise<Paket> {
  const heute = new Date();
  const heuteN = untisDatumAus(heute);

  melde('Schuljahr und Stammlisten');
  const sj = await sz.r('getCurrentSchoolyear');
  const von: number = sj.startDate;
  const bis: number = sj.endDate;
  const name = (l: unknown[]) => new Map(l.map((x: any) => [x.id as number, (x.name ?? '') as string]));
  const lang = (l: unknown[]) => new Map(l.map((x: any) => [x.id as number, (x.longName || x.name || '') as string]));
  const klassenRoh = alsListe(await sz.r('getKlassen')) as any[];
  const klassen = name(klassenRoh);
  const faecherL = alsListe(await sz.r('getSubjects'));
  const faecher = lang(faecherL);
  const raeume = name(alsListe(await sz.r('getRooms')));

  // Ferien und Feiertage für die Semesterplanung (E114); fehlen sie, nimmt L.E.O. Beispielwerte
  let ferien: Paket['ferien'] = [];
  try {
    ferien = (alsListe(await sz.r('getHolidays')) as any[])
      .filter((f) => f?.startDate && f?.endDate)
      .map((f) => ({ name: String(f.longName || f.name || 'frei'), von: isoAusUntis(f.startDate), bis: isoAusUntis(f.endDate) }))
      .filter((f) => f.bis >= isoAusUntis(von) && f.von <= isoAusUntis(bis));
  } catch { /* ohne Ferien weiter */ }

  // Gegencheck (E168): Wochenansicht der WebUntis-Webseite, letzte Woche bis übernächste Woche
  melde('Wochenansicht von WebUntis');
  const web = await wochenansichtHolen(sz, [-7, 0, 7, 14].map((n) => isoAusUntis(untisDatumAus(new Date(heute.getTime() + n * 864e5)))));
  const gegencheck: Gegencheck = { wochen: web.wochen, fehler: web.fehler, korrigiert: 0 };

  melde('Eigener Stundenplan im Halbjahr');
  const faecherKurz = name(faecherL);
  const sp = alsListe(await sz.r('getTimetable', {
    options: {
      element: { id: sz.person.id, type: sz.person.typ || 2 },
      startDate: von, endDate: bis,
      // Texte zu Vertretung und Zusatzunterricht (E151): ohne diese Schalter liefert WebUntis sie nicht mit
      showSubstText: true, showLsText: true, showInfo: true,
      klasseFields: ['id', 'name'], subjectFields: ['id', 'name', 'longname'], roomFields: ['id', 'name'], teacherFields: ['id', 'name']
    }
  })) as any[];

  let kuerzel = '';
  for (const s of sp) for (const t of s.te ?? []) if (t.id === sz.person.id && t.name) kuerzel = t.name;

  // Klassenleitung (E179): Stundenplan der eigenen Klasse(n), damit das Klassenbuch über alle Fächer gelesen werden kann
  const heuteZahl = heuteN;
  const leitung: { k: { klasseId: number; name: string; quelle: 'untis' | 'hand' }; st: KlStunde[]; sammler?: Sammler }[] = [];
  if (opt.leitung) {
    for (const k of leitungErkennen(klassenRoh, { id: sz.person.id, kuerzel }, opt.leitung.hand)) {
      if (!k.klasseId) { leitung.push({ k, st: [] }); continue; }
      melde(`Stundenplan der Klasse ${k.name}`);
      try {
        const st = klassenStunden(alsListe(await sz.r('getTimetable', {
          options: { element: { id: k.klasseId, type: 1 }, startDate: von, endDate: bis, klasseFields: ['id', 'name'], subjectFields: ['id', 'name', 'longname'], teacherFields: ['id', 'name'] }
        })) as any[], faecher);
        leitung.push({ k, st, sammler: new Sammler(st) });
      } catch { leitung.push({ k, st: [] }); }
    }
  }

  const kurse = new Map<string, Paket['kurse'][number]>();
  const raumZaehler = new Map<string, Map<string, number>>();
  type EigeneStunde = { key: string; start: number; ende: number; lehrer: Set<string>; te: Set<string> };
  const stundenNachSchluessel = new Map<string, EigeneStunde[]>();
  const muster = new Map<string, Paket['stunden'][number]>();
  const ausfaelle: Paket['ausfaelle'] = [];
  const termine: Paket['termine'] = [];
  const in14 = untisDatumAus(new Date(heute.getTime() + 14 * 864e5));
  const vor14 = untisDatumAus(new Date(heute.getTime() - 14 * 864e5));
  // Tagesgenaue Stunden für Heute, Stundenplan und Live-Stunde (E149, E151)
  const tageAb = Math.max(von, untisDatumAus(new Date(heute.getTime() - TAGE_ZURUECK * 864e5)));
  const tageBis = bis; // bis zum Ende des Schuljahres laut WebUntis: Heute und Stundenplan brauchen kein Wochenmuster mehr
  const tage: NonNullable<Paket['tage']> = [];
  // Ins Wochenmuster kommt ein Platz (Wochentag, Beginn, Klasse) nur, wenn er im Zeitfenster regulär belegt ist oder
  // eine Vertretung dort mindestens 3-mal vorkommt (längere Vertretung). Eine einzelne Vertretung stand sonst jede
  // Woche im Stundenplan (Bug 30.11.2026).
  const platzRegulaer = new Set<string>();
  const platzKuenftig = new Set<string>(); // Plätze, die ab heute im Zeitfenster vorkommen
  const platzVertretung = new Map<string, Set<number>>();

  for (const s of sp) {
    const kl = s.kl?.[0];
    // Stunden ohne Fach (z. B. manche Doppelsteckungen) zählen als „Unterricht“ der Klasse
    const su = s.su?.[0] ?? { id: 0, name: s.lstext || 'Unterricht' };
    if (!kl?.id) continue;
    // Mehrere Klassen in einer Stunde (zusammengelegt) sind eine eigene Lerngruppe. Früher landeten sie unter der
    // ersten Klasse, dadurch standen z. B. FOS-Schüler in der KA-Klasse.
    const klIds = [...new Set((s.kl as any[]).map((k) => k?.id).filter((x): x is number => typeof x === 'number'))];
    const key = kursKey(kl.id, su.id, klIds);
    // Frei hat die Lehrkraft, wenn die Stunde ausfällt ODER eine andere Lehrkraft sie übernimmt (Bug 1.12.2026):
    // WebUntis liefert die vertretene Stunde weiter im eigenen Plan, aber ohne `code`, nur mit `orgid` = ich.
    const webZustand = webZustandFuer(web.zustaende, s.date, s.startTime, klIds);
    const abgegeben = s.code !== 'cancelled' && (ohneMich(s, sz.person.id) || webZustand === 'vertreten');
    const frei = s.code === 'cancelled' || abgegeben || webZustand === 'ausfall';
    // Die Webansicht macht eine Stunde nur frei, nie zusätzlich: Was beide Wege als Unterricht sehen, bleibt Unterricht
    if (frei && s.code !== 'cancelled' && !ohneMich(s, sz.person.id)) gegencheck.korrigiert++;
    const klasse = s.kl.map((k: any) => k.name || klassen.get(k.id) || '').filter(Boolean).join(', ');
    const fach = (su.id ? faecher.get(su.id) : '') || su.longname || su.longName || su.name || '';
    if (!kurse.has(key)) kurse.set(key, { klasseId: kl.id, ...(klIds.length > 1 ? { klassen: klIds } : {}), fachId: su.id, name: `${klasse} ${fach}`.trim(), fach, klasse, raum: '', gehalten: 0, anzahl: 0, schueler: new Set() });
    const k = kurse.get(key)!;
    const raum = s.ro?.[0]?.name || raeume.get(s.ro?.[0]?.id) || '';
    if (raum) {
      const z = raumZaehler.get(key) ?? new Map();
      z.set(raum, (z.get(raum) ?? 0) + 1);
      raumZaehler.set(key, z);
    }
    termine.push({ key, datum: isoAusUntis(s.date), beginn: zeitAusUntis(s.startTime), ende: zeitAusUntis(s.endTime) });
    if (s.date >= tageAb && s.date <= tageBis) {
      tage.push({
        key, datum: isoAusUntis(s.date), beginn: zeitAusUntis(s.startTime), ende: zeitAusUntis(s.endTime), titel: `${klasse} ${fach}`.trim(),
        klassen: klIds, fachId: su.id, klasse,
        ...(raum ? { raum } : {}), ...(frei ? { ausfall: true } : {}), ...(abgegeben ? { abgegeben: true } : {}),
        ...(!frei && (istPruefung(s) || web.pruefungen.has(webSchluessel(s.date, s.startTime, klIds))) ? { pruefung: true } : {}),
        ...(!frei && istVertretung(s, sz.person.id) ? { vertretung: true } : {})
      });
    }
    const wochentag = new Date(isoAusUntis(s.date) + 'T12:00').getDay();
    const platz = `${wochentag}-${zeitAusUntis(s.startTime)}-${key}`;
    if (frei) {
      ausfaelle.push({ key, datum: isoAusUntis(s.date), beginn: zeitAusUntis(s.startTime) });
      continue;
    }
    // Ausgefallene Stunden gehören nicht in die Zuordnung: sonst landen Einträge einer Vertretung oder
    // verlegten Stunde zur selben Zeit in der ausgefallenen Klasse.
    const tagKey = String(s.date);
    const liste = stundenNachSchluessel.get(tagKey) ?? [];
    liste.push({ key, start: s.startTime, ende: s.endTime, lehrer: new Set((s.te ?? []).map((t: any) => t?.name).filter(Boolean).map((n: string) => 'u:' + n)), te: new Set((s.te ?? []).flatMap((t: any) => [t?.name, t?.id, t?.orgname, t?.orgid]).filter((x: unknown) => x !== undefined && x !== null && x !== '').map(String)) });
    stundenNachSchluessel.set(tagKey, liste);
    k.anzahl++;
    if (s.date <= heuteN) k.gehalten += einheiten(s.startTime, s.endTime);
    if (s.date >= vor14 && s.date <= in14) {
      if (s.date >= heuteN) platzKuenftig.add(platz);
      if (istVertretung(s, sz.person.id)) platzVertretung.set(platz, (platzVertretung.get(platz) ?? new Set()).add(s.date));
      else platzRegulaer.add(platz);
      muster.set(platz, { key, tag: wochentag, beginn: zeitAusUntis(s.startTime), ende: zeitAusUntis(s.endTime), ...(raum ? { raum } : {}) });
    }
  }
  for (const platz of [...muster.keys()]) if (!platzRegulaer.has(platz) && (platzVertretung.get(platz)?.size ?? 0) < 3) muster.delete(platz);
  // Gibt es in den nächsten 14 Tagen überhaupt Unterricht (keine Ferien), zählt nur, was dort auch vorkommt (E151):
  // zwei vergangene Vertretungen ohne Kennzeichen werden so kein regulärer Unterricht.
  if (platzKuenftig.size) for (const platz of [...muster.keys()]) if (!platzKuenftig.has(platz)) muster.delete(platz);
  for (const [key, z] of raumZaehler) kurse.get(key)!.raum = [...z].sort((a, b) => b[1] - a[1])[0][0];

  // Klassenbuch in 14-Tage-Stücken. Behalten werden nur Zeilen, die zeitlich in eine eigene Stunde fallen.
  // Welche Kennung in teacherIds „ich“ bin, ist nicht dokumentiert: gezählt wird, welche Kennung in den
  // eigenen Stunden fast immer vorkommt. Bevorzugt wird das Kürzel aus dem Stundenplan, wenn es passt.
  const ende = Math.min(heuteN, bis);
  // `stunden`: alle eigenen Stunden, die zu der Zeile passen (meist eine). Mehrere nur, wenn ich zur selben Zeit
  // mehrere Klassen getrennt im Stundenplan habe; dann entscheidet die Klassenliste, nicht die Reihenfolge.
  const inMeinenStunden: { z: any; stunde: EigeneStunde; stunden: EigeneStunde[] }[] = [];
  const kennungen = new Map<string, Set<string>>();
  const slots = new Set<string>();
  const abIso = opt.ab && opt.ab > isoAusUntis(von) ? opt.ab : '';
  const meineVorschlaege = new Set([kuerzel, String(sz.person.id), 'u:' + sz.benutzer, ...(kuerzel ? ['u:' + kuerzel] : [])].filter(Boolean));
  // Auch Kolleginnen und Kollegen meiner Stunden (Doppelsteckung): Trägt eine von ihnen als Klassenleitung einen ganzen
  // Fehltag ein, gilt für ihre Zeilen dasselbe wie für meine.
  for (const tag of stundenNachSchluessel.values()) for (const st of tag) for (const l of st.lehrer) meineVorschlaege.add(l);
  const fremdMeine = new Map<string, Set<string>>(); // Schüler|Datum → meine Kennungen in Zeilen außerhalb meiner Stunden
  let start = new Date((abIso || isoAusUntis(von)) + 'T12:00');
  while (untisDatumAus(start) <= ende) {
    const stueckEnde = new Date(start.getTime() + 13 * 864e5);
    const a = untisDatumAus(start);
    const b = Math.min(untisDatumAus(stueckEnde), ende);
    melde(`Klassenbuch ${isoAusUntis(a).slice(8, 10)}.${isoAusUntis(a).slice(5, 7)}. bis ${isoAusUntis(b).slice(8, 10)}.${isoAusUntis(b).slice(5, 7)}.`);
    const zeilen = alsListe(await sz.r('getTimetableWithAbsences', { options: { startDate: a, endDate: b } })) as any[];
    for (const z of zeilen) {
      if (leitung.length) { const k = kennungenVon(z); for (const l of leitung) l.sammler?.nimm(z, k); }
      const stunden = stundenWaehlen(stundenNachSchluessel.get(String(z.date)) ?? [], z);
      if (!stunden.length) {
        // Zeile außerhalb meiner Stunden, aber mit meiner Kennung: Ich habe für diesen Schüler an diesem Tag auch
        // fremde Stunden eingetragen (z. B. als Klassenleitung die ganztägige Abwesenheit). Merken, siehe `klassenleitung`.
        const k = kennungenVon(z).filter((x) => meineVorschlaege.has(x));
        if (k.length) {
          const key = `${z.studentId}|${z.date}`;
          fremdMeine.set(key, new Set([...(fremdMeine.get(key) ?? []), ...k]));
        }
        continue;
      }
      const stunde = stunden[0];
      const slot = `${z.date}-${stunde.start}`;
      slots.add(slot);
      for (const k of kennungenVon(z)) {
        if (!kennungen.has(k)) kennungen.set(k, new Set());
        kennungen.get(k)!.add(slot);
      }
      inMeinenStunden.push({ z, stunde, stunden });
    }
    zeilen.length = 0; // Rest der Schule sofort verwerfen
    start = new Date(stueckEnde.getTime() + 864e5);
  }
  const ich = kennungWaehlen(kennungen, slots.size, [kuerzel, String(sz.person.id), 'u:' + sz.benutzer]);

  // Schülerliste: Die Nummer im Klassenbuch (studentId, Text) ist nicht immer die id aus getStudents.
  // Deshalb über id, key, name und externKey nachschlagen. Der Rest der Schule wird danach verworfen.
  melde('Schüler der eigenen Klassen');
  const schuelerAlle = alsListe(await sz.r('getStudents')) as any[];
  const finde = schuelerIndex(schuelerAlle, inMeinenStunden.map((x) => x.z.studentId));

  // Klassenleitungs-Einträge (28.11.2026): Das Klassenbuch nennt keine Klasse, `teacherIds` ist leer, eigene Zeilen
  // erkennt L.E.O. nur über `user` = wer eingetragen hat. Trägt die Klassenleitung eine ganztägige Abwesenheit ein,
  // steht ihr Name in allen Stunden des Schülers, auch in denen, die zeitgleich mit eigenen Stunden anderer Klassen
  // liegen. So landeten FOS-Schüler in KA- und AM-Klassen. Solche Zeilen zählen nicht für die Klassenliste.
  const klassenleitung = (z: any) => {
    const f = fremdMeine.get(`${z.studentId}|${z.date}`);
    return !!f && kennungenVon(z).some((x) => f.has(x));
  };

  // 1. Klassenlisten: Schüler aus Zeilen, die ich selbst eingetragen habe (bzw. mit meiner Kennung)
  const liste = new Map<string, Set<number>>();
  for (const { z, stunde, stunden } of inMeinenStunden) {
    // Passt die Zeile zu mehreren eigenen Klassen gleichzeitig, ist unklar, wohin der Schüler gehört: nicht raten.
    if (stunden.length > 1) continue;
    if (klassenleitung(z)) continue;
    // eigene Einträge, bei Doppelsteckung auch die der Kollegen, die laut Stundenplan in dieser Stunde stehen
    const k = kennungenVon(z);
    if (!(ich && k.includes(ich)) && !k.some((x) => stunde.lehrer.has(x))) continue;
    const s = finde(z.studentId);
    if (!s) continue;
    if (!liste.has(stunde.key)) liste.set(stunde.key, new Set());
    liste.get(stunde.key)!.add(s.id);
  }
  // 2. Fehlzeiten: alle Zeilen in meinen Stunden von Schülern meiner Klassenliste (auch wenn jemand anderes eingetragen hat)
  const fehlzeiten: Paket['fehlzeiten'] = [];
  const verspaetungen: Paket['verspaetungen'] = [];
  const gesehen = new Set<string>();
  // Zeile gehört zu meiner Stunde, wenn sie meine Kennung oder die einer Lehrkraft dieser Stunde trägt (oder gar keine).
  // Sonst ist es eine andere Stunde zur selben Zeit (z. B. ganztägig fehlender Schüler einer anderen Klasse): Diese darf
  // einen früher falsch zugeordneten Schüler nicht über `bekannt` immer wieder in der Klasse halten.
  const meineZeile = (z: any, x: EigeneStunde) => {
    const k = kennungenVon(z);
    return !k.length || (!!ich && k.includes(ich)) || k.some((y) => x.lehrer.has(y) || x.te.has(y));
  };
  for (const { z, stunden } of inMeinenStunden) {
    const s = finde(z.studentId);
    if (!s) continue;
    const stunde = stunden.find((x) => liste.get(x.key)?.has(s.id) || (opt.bekannt?.get(x.key)?.has(s.id) && meineZeile(z, x) && !klassenleitung(z)));
    if (!stunde) continue;
    const doppelt = `${s.id}-${z.date}-${stunde.start}`;
    if (gesehen.has(doppelt)) continue;
    gesehen.add(doppelt);
    kurse.get(stunde.key)!.schueler.add(s.id);
    const art = artAusUntis(z.excuseStatus, typeof z.absenceReason === 'object' ? z.absenceReason?.name : z.absenceReason, z.absentTime);
    if (!art) continue;
    const datum = isoAusUntis(z.date);
    if (art === 'verspaetung') {
      const min = Number(z.absentTime) || 0;
      verspaetungen.push({ key: stunde.key, untisId: s.id, datum, minuten: min, ankunft: zeitAusMinuten(minutenVon(stunde.start) + min) });
    } else {
      fehlzeiten.push({ key: stunde.key, untisId: s.id, datum, beginn: zeitAusUntis(stunde.start), stunden: einheiten(stunde.start, stunde.ende), status: art, grund: String(z.absenceReason?.name ?? z.absenceReason ?? '') });
    }
  }
  inMeinenStunden.length = 0;
  if (ich) kuerzel = ich;

  // Klassenleitung (E179): Klassenliste, Fehlzeiten aller Fächer, Verspätungen, Klassenbucheinträge
  let leitungKlassen: LeitungKlasse[] | undefined;
  if (opt.leitung) {
    leitungKlassen = [];
    for (const l of leitung) {
      const hand = opt.leitung.listen[l.k.name.toLowerCase().replace(/\s+/g, '')] ?? [];
      const leer: LeitungKlasse = { klasseId: l.k.klasseId, name: l.k.name, quelle: l.k.quelle, schueler: hand, liste: 'export', ...(hand.length ? { vonHand: true } : {}), gehalten: 0, geplant: 0, von: isoAusUntis(von), bis: isoAusUntis(bis), fehl: [], versp: [] };
      if (!l.sammler) { leitungKlassen.push({ ...leer, liste: leer.schueler.length ? 'export' : 'klassenbuch' }); continue; }
      melde(`Klassenleitung ${l.k.name}`);
      let liste = leer.schueler;
      if (!liste.length) {
        // Stammdaten-Bericht der Klasse versuchen (klappt evtl. nicht mit dieser Anmeldung, dann Export von Hand)
        try {
          const t = await sz.rest(`reports.do?name=Student&format=csv&klasseId=${l.k.klasseId}&studentsForDate=true&context=klasseId`);
          if (typeof t === 'string' && /longName|foreName/.test(t.slice(0, 500))) liste = listeAusBericht(tabelleLesen(t), l.k.name);
        } catch { /* dann aus dem Klassenbuch */ }
      }
      const findeL = schuelerIndex(schuelerAlle, l.sammler.zeilen.map((x) => x.z.studentId));
      const a = auswerten(l.sammler.zeilen, findeL,
        (z) => artAusUntis(z.excuseStatus, typeof z.absenceReason === 'object' ? z.absenceReason?.name : z.absenceReason, z.absentTime),
        liste, schuelerAlle, l.sammler.gesamt);
      l.sammler.zeilen.length = 0;
      l.sammler.gesamt.clear();
      const n = einheitenZaehlen(l.st, heuteZahl);
      let eintraege: LeitungKlasse['eintraege'];
      try {
        const vonE = abIso ? untisDatumAus(new Date(abIso + 'T12:00')) : von;
        let roh: any[];
        try { roh = alsListe(await sz.r('getClassregEvents', { startDate: vonE, endDate: ende, element: { id: l.k.klasseId, type: 1 } })) as any[]; }
        catch { roh = alsListe(await sz.r('getClassregEvents', { startDate: vonE, endDate: ende })) as any[]; }
        eintraege = eintraegeAus(roh, a.schueler, schuelerIndex(schuelerAlle, roh.map((e) => e?.studentid ?? e?.studentId)));
        roh.length = 0; // Rest der Schule sofort verwerfen
      } catch { /* Klassenbucheinträge nicht abrufbar: Kachel sagt es */ }
      leitungKlassen.push({ ...leer, schueler: a.schueler, liste: a.liste, gehalten: n.gehalten, geplant: n.geplant, fehl: a.fehl, versp: a.versp, ...(eintraege ? { eintraege } : {}) });
    }
  }

  const alle = new Set([...kurse.values()].flatMap((k) => [...k.schueler]));
  const schueler: Paket['schueler'] = schuelerAlle
    .filter((s) => alle.has(s.id))
    .map((s) => ({ untisId: s.id, vorname: s.foreName ?? '', nachname: s.longName || s.name || '', geschlecht: geschlechtAus(s.gender) }));
  schuelerAlle.length = 0; // Rest der Schule sofort verwerfen

  // Prüfungen (V17): erst JSON-RPC je Prüfungsart, sonst die Web-Schnittstelle. Schülerlisten werden verworfen.
  melde('Prüfungen');
  let pruefungen: Paket['pruefungen'];
  const eigeneKurse = [...kurse.entries()].filter(([, k]) => k.anzahl >= 3)
    .map(([key, k]) => ({ key, klasseId: k.klasseId, klassen: k.klassen, fachId: k.fachId, klasse: k.klasse, fach: k.fach, fachKurz: faecherKurz.get(k.fachId) }));
  try {
    let roh: any[] = [];
    try {
      let arten: any[] = [];
      try { arten = alsListe(await sz.r('getExamTypes')) as any[]; } catch { /* manche Server kennen das nicht */ }
      for (const a of arten.length ? arten : [{ id: 0 }]) roh.push(...(alsListe(await sz.r('getExams', { examTypeId: a.id, startDate: von, endDate: bis })) as any[]));
    } catch {
      const j = await sz.rest(`api/exams?startDate=${von}&endDate=${bis}`);
      roh = alsListe(j?.data?.exams ?? j?.exams ?? j) as any[];
    }
    pruefungen = pruefungenZuordnen(roh, eigeneKurse, klassen, faecher);
    roh.length = 0; // Rest der Schule sofort verwerfen
  } catch { /* ohne Prüfungen weiter, alter Stand bleibt */ }

  // Stammdaten-Bericht je Klasse (wie in WebUntis › Stammdaten › Bericht). Klappt evtl. nicht mit dieser Anmeldung.
  melde('Stammdaten-Bericht (Geburtsdatum)');
  const stammdaten: string[] = [];
  for (const klasseId of new Set([...kurse.values()].flatMap((k) => k.klassen ?? [k.klasseId]))) {
    try {
      const t = await sz.rest(`reports.do?name=Student&format=csv&klasseId=${klasseId}&studentsForDate=true&context=klasseId`);
      if (typeof t === 'string' && /birthDate/.test(t.slice(0, 500))) stammdaten.push(t);
    } catch { /* dann per Datei */ }
  }

  return {
    kuerzel, von: isoAusUntis(von), bis: isoAusUntis(bis),
    // Einzelne Vertretungsstunden in fremden Klassen sind keine eigenen Klassen: mindestens 3 Stunden im Halbjahr
    kurse: [...kurse.values()].filter((k) => k.anzahl >= 3),
    schueler, stunden: [...muster.values()], fehlzeiten, verspaetungen, ausfaelle, termine, ferien, pruefungen, stammdaten,
    tage, tageVon: isoAusUntis(tageAb), tageBis: isoAusUntis(tageBis), gegencheck,
    ...(abIso ? { klassenbuchAb: abIso } : {}),
    ...(leitungKlassen ? { leitung: leitungKlassen } : {})
  };
}

/**
 * Tagesgenaue Stunden den eigenen Klassen zuordnen (E150). WebUntis-Schlüssel passt → diese Klasse. Sonst über die
 * WebUntis-Klassen der Stunde: Gehört eine davon zu einer eigenen Klasse im selben Fach (z. B. KA25i und KA25m
 * zusammengelegt, beide sind eigene Englischklassen), erscheint die Stunde bei jeder dieser Klassen, mit Hinweis
 * „zusammen“. Eigene Klasse, aber anderes Fach: Hinweis mit Verweis auf die Klasse. Sonst eine fremde Klasse.
 */
export function tageZuordnen(d: Pick<Daten, 'kurse'>, tage: NonNullable<Paket['tage']>, kid: Map<string, string>): UntisTag[] {
  const kurse = d.kurse.filter((k) => k.untis && !k.archiviert);
  const klassenVon = (k: Kurs) => k.untis!.klassen ?? [k.untis!.klasseId];
  const aus: UntisTag[] = [];
  for (const t of tage) {
    const basis: UntisTag = { datum: t.datum, beginn: t.beginn, ende: t.ende, titel: t.titel,
      ...(t.raum ? { raum: t.raum } : {}), ...(t.ausfall ? { ausfall: true } : {}), ...(t.abgegeben ? { abgegeben: true } : {}), ...(t.pruefung ? { pruefung: true } : {}), ...(t.vertretung ? { vertretung: true } : {}) };
    const zusammen = (t.klassen?.length ?? 0) > 1 && t.klasse ? { zusammen: t.klasse } : {};
    const direkt = kid.get(t.key);
    if (direkt) { aus.push({ ...basis, kursId: direkt, ...zusammen }); continue; }
    const kl = new Set(t.klassen ?? []);
    const verwandt = kurse.filter((k) => klassenVon(k).some((x) => kl.has(x)));
    const gleichesFach = verwandt.filter((k) => k.untis!.fachId === t.fachId);
    if (gleichesFach.length) for (const k of gleichesFach) aus.push({ ...basis, kursId: k.id, ...zusammen });
    else if (verwandt.length) aus.push({ ...basis, eigeneKlassen: verwandt.map((k) => k.id) });
    else aus.push(basis);
  }
  return aus;
}

/**
 * Ist diese Stunde eine Vertretung oder sonst eine Abweichung vom regulären Plan? WebUntis markiert solche Stunden mit
 * `code: 'irregular'` oder einem Text („zusätzliche Unterrichtsstunde“, `substText`/`lstext`/`info`); wer vertritt,
 * steht zudem mit `orgid` (der eigentlichen Lehrkraft) im Eintrag.
 * Solche Stunden zählen für Klassenbuch und Fehlzeiten, aber nicht für das Wochenmuster des Stundenplans.
 */
export function istVertretung(s: any, ichId: number): boolean {
  if (s?.code === 'irregular') return true;
  if (ABWEICHUNG_TEXT.test([s?.substText, s?.lstext, s?.info].filter(Boolean).join(' '))) return true;
  if (['oh', 'sb', 'bs'].includes(s?.lstype)) return true; // Sprechstunde, Bereitschaft, Aufsicht: kein Unterricht der Klasse
  return (s?.te ?? []).some((t: any) => t?.id === ichId && t?.orgid !== undefined && t?.orgid !== null && t.orgid !== ichId);
}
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
  for (const f of felder) for (const s of liste) if (s?.[f] !== undefined && s?.[f] !== null && s[f] !== '') je.get(f)!.set(String(s[f]), s);
  const nr = [...new Set(nummern.map(String))];
  const treffer = (f: string) => nr.filter((n) => je.get(f)!.has(n)).length;
  const reihe = nr.length ? [...felder].sort((a, b) => treffer(b) - treffer(a) || felder.indexOf(b) - felder.indexOf(a)) : [...felder].reverse();
  return (n) => { const k = String(n); for (const f of reihe) { const s = je.get(f)!.get(k); if (s) return s; } return undefined; };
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

const zeitAusMinuten = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

// ---------- Zusammenführen ----------

function neueLeistungen(id: string, von: string, bis: string): Leistung[] {
  const monate: string[] = [];
  const d = new Date(von.slice(0, 7) + '-01T12:00');
  while (d.toISOString().slice(0, 7) <= bis.slice(0, 7) && monate.length < 7) {
    monate.push(d.toISOString().slice(0, 7));
    d.setMonth(d.getMonth() + 1);
  }
  const monatsName = (m: string) => new Date(m + '-01T12:00').toLocaleDateString('de-DE', { month: 'short' }).replace('.', '');
  return [
    { id: `${id}-k1`, name: 'Klausur 1', art: 'Klausur', gruppe: 'klausuren', gewicht: 1 },
    { id: `${id}-k2`, name: 'Klausur 2', art: 'Klausur', gruppe: 'klausuren', gewicht: 1 },
    ...monate.map((m) => ({ id: `${id}-m${m}`, name: monatsName(m), art: 'Monatsnote', gruppe: 'mitarbeit' as const, gewicht: 1, monat: m }))
  ];
}

export interface Ergebnis {
  kurseNeu: number;
  wiedergefunden?: number; // Klassen, deren WebUntis-Schlüssel sich geändert hat (zusammengelegt oder getrennt, R6)
  kurse: number;
  schuelerNeu: number;
  schueler: number;
  fehlzeiten: number;
  offen: number;
  verspaetungen: number;
  stammdaten: number;
  pruefungen?: AbgleichZahlen; // Prüfungen im Kalender (V17)
  umgezogen?: number; // aus einer falschen Klasse genommen (Klasse laut Export passt nicht)
  aufgeraeumt?: number; // beim vollen Abgleich nicht mehr belegt und ohne eigene Einträge, aus der Klasse genommen
}

const klNorm = (x: string) => (x ?? '').toLowerCase().replace(/\s+/g, '');
/** Zusammengelegte Klassen zerlegen (Testrunde B7): Komma wie in WebUntis, auch „/“, „+“ und „&“.
 *  Fehlt beim zweiten Teil der Bildungsgang („GH 25-1/25-2“), wird er vom vorigen Teil übernommen. */
export function klassenTeile(klasse: string): string[] {
  const teile: string[] = [];
  for (const roh of (klasse ?? '').split(/[,/+&]/)) {
    const t = roh.trim();
    if (!t) continue;
    const vorne = teile.length ? teile[teile.length - 1].replace(/\S+$/, '') : '';
    teile.push(/^[\d-]+$/.test(t) && vorne.trim() ? `${vorne}${t}` : t);
  }
  return teile;
}
const klassenListe = (klasse: string) => klassenTeile(klasse).map(klNorm).filter(Boolean);

/** Alle Klassennamen der eigenen WebUntis-Klassen (für den Abgleich mit der Klasse aus dem Export). */
export const eigeneKlassen = (d: Daten, dazu: string[] = []) => new Set([...d.kurse.filter((k) => k.untis).map((k) => k.klasse), ...dazu].flatMap(klassenListe));

/**
 * Passt ein Schüler zu einer Klasse? Nein nur, wenn seine Klasse sicher bekannt ist (Export), es eine eigene Klasse
 * dieses Namens gibt und die Klasse nicht dazugehört. Schreibt der Export Klassen anders, wird nichts aussortiert.
 */
export function klassePasst(s: Schueler | undefined, kursKlasse: string, bekannt: Set<string>): boolean {
  if (!s?.klasseSicher || !s.klasse || !bekannt.has(klNorm(s.klasse))) return true;
  const kl = klassenListe(kursKlasse);
  return !kl.length || kl.includes(klNorm(s.klasse));
}

/** Liegt für alle Teile dieser Klasse ein eingelesener Export vor? Dann ist der Export die vollständige Liste. */
export function exportVollstaendig(kurs: Pick<Kurs, 'klasse' | 'exportKlassen'>): boolean {
  const teile = klassenListe(kurs.klasse);
  return !!kurs.exportKlassen?.length && teile.length > 0 && teile.every((t) => kurs.exportKlassen!.includes(t));
}

/** Export einer Klasse vermerken (Namen wie im Export). */
export function exportVermerken(kurs: Pick<Kurs, 'klasse' | 'exportKlassen'>, klassen: Iterable<string>): void {
  const im = new Set([...klassen].map(klNorm).filter(Boolean));
  const teile = klassenListe(kurs.klasse).filter((t) => im.has(t));
  if (teile.length) kurs.exportKlassen = [...new Set([...(kurs.exportKlassen ?? []), ...teile])];
}

/**
 * Gehört ein Schüler in diese Klasse? Wie `klassePasst`, dazu (28.11.2026): Ist der Export aller Teile der Klasse
 * eingelesen, gehört nur hinein, wer laut Export in diese Klasse geht. Das Klassenbuch allein (Uhrzeit + wer
 * eingetragen hat) reicht dann nicht mehr, so kommt niemand aus einer Parallel- oder Vorjahresklasse hinein.
 */
export function gehoertInKurs(s: Schueler | undefined, kurs: Pick<Kurs, 'klasse' | 'exportKlassen'>, bekannt: Set<string>): boolean {
  if (!klassePasst(s, kurs.klasse, bekannt)) return false;
  if (!exportVollstaendig(kurs)) return true;
  return !!s?.klasseSicher && !!s.klasse && klassenListe(kurs.klasse).includes(klNorm(s.klasse));
}

/**
 * Räumt alte Fehlzuordnungen auf: Schüler mit sicher bekannter Klasse (Export), die in einer WebUntis-Klasse einer
 * anderen Klasse stehen, werden dort aus der Liste und dem Sitzplan genommen. Noten und Einträge bleiben gespeichert.
 */
export function falscheKlasseEntfernen(d: Daten): number {
  let n = 0;
  const bekannt = eigeneKlassen(d);
  for (const k of d.kurse) {
    if (!k.untis) continue;
    const weg = k.schueler.filter((i) => !gehoertInKurs(d.schueler.find((x) => x.id === i), k, bekannt));
    if (!weg.length) continue;
    k.schueler = k.schueler.filter((i) => !weg.includes(i));
    if (k.sitzplan) for (const plan of alleSitzplaene(k)) for (const [platz, id] of Object.entries(plan.belegung)) if (weg.includes(id)) delete plan.belegung[platz as any];
    n += weg.length;
  }
  return n;
}

/**
 * Alte Fehlzuordnungen aufräumen (28.11.2026): Beim vollen Abgleich (ganzes Halbjahr) steht fest, welche Schüler WebUntis
 * einer Klasse zuordnet. Wer aus WebUntis stammt, dort nicht mehr in dieser Klasse auftaucht, nicht aus dem Export kommt
 * und in dieser Klasse nichts Eigenes hat (keine Note, kein Smiley, keine eigene Anwesenheit), wird aus Liste und Sitzplan
 * genommen. Mit eigenen Einträgen bleibt der Schüler, damit nichts still verschwindet.
 */
function nichtMehrBelegtEntfernen(d: Daten, p: Paket, kid: Map<string, string>, sid: Map<number, string>): number {
  let n = 0;
  for (const k of p.kurse) {
    const kurs = d.kurse.find((x) => x.id === kid.get(untisKey(k)));
    if (!kurs) continue;
    const frisch = new Set([...k.schueler].map((x) => sid.get(x)).filter((x): x is string => !!x));
    if (!frisch.size) continue; // ohne Befund nichts wegnehmen
    const eigenes = (i: string) =>
      Object.keys(kurs.zellen ?? {}).some((z) => z.endsWith(':' + i)) ||
      Object.keys(kurs.endnoten ?? {}).includes(i) ||
      d.mitarbeit.some((m) => m.kursId === kurs.id && m.schuelerId === i) ||
      d.fehlzeiten.some((f) => f.kursId === kurs.id && f.schuelerId === i && f.quelle !== 'untis') ||
      d.verspaetungen.some((v) => v.kursId === kurs.id && v.schuelerId === i && v.quelle !== 'untis');
    const weg = kurs.schueler.filter((i) => {
      const s = d.schueler.find((x) => x.id === i);
      return !!s && s.untisId !== undefined && s.herkunft !== 'datei' && !frisch.has(i) && !eigenes(i);
    });
    if (!weg.length) continue;
    kurs.schueler = kurs.schueler.filter((i) => !weg.includes(i));
    if (kurs.sitzplan) for (const plan of alleSitzplaene(kurs)) for (const [platz, id] of Object.entries(plan.belegung)) if (weg.includes(id)) delete plan.belegung[platz as any];
    n += weg.length;
  }
  return n;
}

/**
 * Paket in die lokalen Daten übernehmen. Eigene Einträge (Noten, Mitarbeit, Notizen, Sitzplan, eigene Anwesenheit) bleiben.
 * Abgänge werden nicht gelöscht. WebUntis-Fehlzeiten werden bei jedem Abgleich neu gesetzt.
 */
export function uebernehmen(d: Daten, p: Paket, opt: { beispielEntfernen: boolean; benutzer: string; schule: string }): Ergebnis {
  if (opt.beispielEntfernen) {
    // Nur die mitgelieferten Beispielklassen. Eigene, importierte (V20) und Testklassen ohne WebUntis bleiben mit allen Smileys.
    const weg = new Set(d.kurse.filter((k) => !k.untis && BEISPIEL_KURSE.includes(k.id)).map((k) => k.id));
    const bleiben = new Set(d.kurse.filter((k) => !weg.has(k.id)).flatMap((k) => k.schueler));
    const wegS = new Set(d.schueler.filter((s) => istBeispielSchueler(s) && !bleiben.has(s.id)).map((s) => s.id));
    d.kurse = d.kurse.filter((k) => !weg.has(k.id));
    d.schueler = d.schueler.filter((s) => !wegS.has(s.id));
    d.mitarbeit = d.mitarbeit.filter((e) => !weg.has(e.kursId));
    d.fehlzeiten = d.fehlzeiten.filter((e) => !weg.has(e.kursId));
    d.verspaetungen = d.verspaetungen.filter((e) => !weg.has(e.kursId));
    d.notizen = d.notizen.filter((n) => !wegS.has(n.schuelerId));
    d.stundenplan = d.stundenplan.filter((s) => s.quelle === 'untis' || !weg.has(s.kursId));
  }

  // Schüler
  const sid = new Map<number, string>();
  let schuelerNeu = 0;
  for (const u of p.schueler) {
    let s = d.schueler.find((x) => x.untisId === u.untisId);
    // Aus dem Export aufgenommen (E119): über den Namen zuordnen, damit niemand doppelt erscheint
    if (!s) {
      const n = (x: string) => x.trim().toLowerCase();
      const passt = d.schueler.filter((x) => x.herkunft === 'datei' && (x.untisId === undefined || !p.schueler.some((y) => y.untisId === x.untisId)) && n(x.nachname) === n(u.nachname) && n(x.vorname) === n(u.vorname));
      if (passt.length === 1) { s = passt[0]; s.untisId = u.untisId; }
    }
    if (!s) {
      s = { id: `u${u.untisId}`, untisId: u.untisId, vorname: u.vorname, nachname: u.nachname, geschlecht: u.geschlecht, geburt: '', mailDienst: '' };
      d.schueler.push(s);
      schuelerNeu++;
    } else {
      s.vorname = u.vorname; s.nachname = u.nachname; s.geschlecht = u.geschlecht;
    }
    sid.set(u.untisId, s.id);
  }

  // Klassen (Kurse)
  const kid = new Map<string, string>();
  let kurseNeu = 0, wiedergefunden = 0;
  const bekannt = eigeneKlassen(d, p.kurse.map((k) => k.klasse));
  // Klassen, die über ihren Schlüssel genau wiedergefunden werden, stehen für den Rückgriff unten nicht zur Wahl
  const paketKeys = new Set(p.kurse.map(untisKey));
  const genau = new Set(d.kurse.filter((x) => x.untis && paketKeys.has(untisKey(x.untis))).map((x) => x.id));
  for (const k of p.kurse) {
    const key = untisKey(k);
    // Schüler, deren Klasse sicher bekannt ist (Export), nur in Klassen aufnehmen, zu denen diese Klasse gehört
    const ids = [...k.schueler].map((x) => sid.get(x)).filter((x): x is string => !!x)
      .filter((i) => klassePasst(d.schueler.find((x) => x.id === i), k.klasse, bekannt));
    let kurs = d.kurse.find((x) => x.untis && untisKey(x.untis) === key);
    // Rückgriff (R6): Die Stunde wurde in WebUntis zusammengelegt oder wieder getrennt, der Schlüssel ist ein anderer.
    // Dann die bisherige Klasse mit derselben ersten Klasse und demselben Fach weiterverwenden, statt eine leere neue
    // anzulegen. Beim Trennen bekommt die erste Klasse die alte Lerngruppe samt Noten, die anderen Teile sind neu.
    // Früher: zusammengelegte Klassen hatten den Schlüssel der ersten Klasse, auch dieser Fall läuft hier.
    if (!kurs) {
      const vergeben = new Set(kid.values());
      kurs = d.kurse.find((x) => x.untis && x.untis.klasseId === k.klasseId && x.untis.fachId === k.fachId && !genau.has(x.id) && !vergeben.has(x.id));
      if (kurs) {
        const alterName = `${kurs.klasse} ${kurs.fach}`.trim();
        kurs.untis = { klasseId: k.klasseId, fachId: k.fachId, ...(k.klassen ? { klassen: k.klassen } : {}) };
        if (kurs.name === alterName) kurs.name = k.name; // nur den von WebUntis vergebenen Namen nachziehen, eigene bleiben
        kurs.klasse = k.klasse;
        wiedergefunden++;
      }
    }
    if (!kurs) {
      // Die Kennung muss frei sein: Hat eine alte Klasse über den Rückgriff oben einen neuen Schlüssel bekommen, trägt sie
      // noch `uk<alter Schlüssel>`. Eine zweite Klasse mit derselben Kennung überschrieb beim Speichern die erste
      // samt Noten, und neue Noten blieben nicht stehen (28.11.2026).
      let id = `uk${key}`;
      for (let n = 2; d.kurse.some((x) => x.id === id); n++) id = `uk${key}~${n}`;
      const neu: Kurs = {
        id, name: k.name, fach: k.fach, klasse: k.klasse, raum: k.raum, profil: profilAus(k.klasse, k.fach),
        schueler: ids, leistungen: neueLeistungen(id, p.von, p.bis),
        gewichte: { klausuren: 0.5, sonstige: 0.5, mitarbeit: 0.6, sl: 0.4 },
        zellen: {}, endnoten: {}, stundenGehalten: k.gehalten, lernstoff: {}, uebergang: null,
        sitzplan: ausVorlage('reihen'), untis: { klasseId: k.klasseId, fachId: k.fachId, ...(k.klassen ? { klassen: k.klassen } : {}) }
      };
      // Niemand wird automatisch gesetzt: Die Lehrkraft legt den Raum an und setzt dann selbst (30.11.2026)
      d.kurse.push(neu);
      kurs = neu;
      kurseNeu++;
    } else {
      // Neu in einer Klasse, die schon Unterricht hatte: später eingetreten oder gewechselt (F14, E163). Die Quote zählt ab
      // heute, die Lehrkraft kann den Tag in der Schülerkarte ändern oder entfernen.
      const h = new Date();
      const heute = `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}-${String(h.getDate()).padStart(2, '0')}`;
      const lief = (kurs.untisStunden ?? []).some((z) => z < heute) || kurs.stundenGehalten > 0;
      for (const i of ids) if (!kurs.schueler.includes(i) && gehoertInKurs(d.schueler.find((x) => x.id === i), kurs, bekannt)) {
        kurs.schueler.push(i);
        if (lief) (kurs.eintritt ??= {})[i] = heute;
      }
      kurs.stundenGehalten = k.gehalten;
      if (k.raum) kurs.raum = k.raum;
      kaSchluesselAngleichen(kurs); // KA-Klasse ohne Noten: Schlüssel je Fach nachziehen (E212)
    }
    kid.set(key, kurs.id);
    for (const i of ids) { const s = d.schueler.find((x) => x.id === i); if (s && !s.klasse) s.klasse = k.klasse; }
  }

  // Echte Termine je Klasse (Semesterplanung, auch Blockwochen und A/B-Wochen)
  const jeKurs = new Map<string, Set<string>>();
  for (const t of p.termine ?? []) {
    const kursId = kid.get(t.key);
    if (!kursId) continue;
    if (!jeKurs.has(kursId)) jeKurs.set(kursId, new Set());
    jeKurs.get(kursId)!.add(`${t.datum}|${t.beginn}|${t.ende}`);
  }
  for (const [kursId, z] of jeKurs) { const k = d.kurse.find((x) => x.id === kursId); if (k) k.untisStunden = [...z].sort(); }
  if (p.ferien?.length) d.einstellungen.ferien = p.ferien;

  // Stundenplan (Wochenmuster)
  // Gespeichert wird der Stundenplan über Klasse, Tag und Beginn. Ein eigener Eintrag am selben Platz wie eine
  // WebUntis-Stunde ist dieselbe Stunde und weicht bewusst, sonst verschwände er erst still beim nächsten Laden (R7).
  const neuePlaetze = new Set<string>();
  const untisStunden: Stunde[] = [];
  for (const s of p.stunden) {
    const kursId = kid.get(s.key);
    if (!kursId) continue;
    const platz = schluessel('stundenplan', { kursId, tag: s.tag, beginn: s.beginn });
    if (neuePlaetze.has(platz)) continue;
    untisStunden.push({ kursId, tag: s.tag, beginn: s.beginn, ende: s.ende, ...(s.raum ? { raum: s.raum } : {}), quelle: 'untis' } satisfies Stunde);
    neuePlaetze.add(platz);
  }
  d.stundenplan = d.stundenplan.filter((s) => s.quelle !== 'untis' && !neuePlaetze.has(schluessel('stundenplan', s)));
  d.stundenplan.push(...untisStunden);

  // Fehlzeiten und Verspätungen aus WebUntis: jedes Mal neu, eigene Einträge bleiben.
  // Beim kurzen Abgleich nur ab `klassenbuchAb`, ältere WebUntis-Einträge bleiben bis zum nächsten vollen Abgleich.
  const imFenster = (datum: string) => !p.klassenbuchAb || datum >= p.klassenbuchAb;
  d.fehlzeiten = d.fehlzeiten.filter((f) => f.quelle !== 'untis' || !imFenster(f.datum));
  for (const f of p.fehlzeiten) {
    const kursId = kid.get(f.key);
    const schuelerId = sid.get(f.untisId);
    if (!kursId || !schuelerId) continue;
    d.fehlzeiten.push({ id: `uf${f.untisId}-${f.datum}-${f.beginn}`, kursId, schuelerId, datum: f.datum, stunden: f.stunden, status: f.status, quelle: 'untis', grund: f.grund, beginn: f.beginn });
  }
  d.verspaetungen = d.verspaetungen.filter((v) => v.quelle !== 'untis' || !imFenster(v.datum));
  for (const v of p.verspaetungen) {
    const kursId = kid.get(v.key);
    const schuelerId = sid.get(v.untisId);
    if (!kursId || !schuelerId) continue;
    d.verspaetungen.push({ id: `uv${v.untisId}-${v.datum}-${v.ankunft}`, kursId, schuelerId, datum: v.datum, ankunft: v.ankunft, minuten: v.minuten, quelle: 'untis' } satisfies Verspaetung);
  }

  // Prüfungen in den Kalender (V17). Ohne Abruf bleibt der alte Stand.
  let pruefungen: AbgleichZahlen | undefined;
  if (p.pruefungen) pruefungen = quelleAbgleichen(d, 'untis', pruefungenAlsTermine(p.pruefungen, kid));

  let stammdaten = 0;
  for (const t of p.stammdaten) stammdaten += stammdatenEinlesen(d, t).zugeordnet;

  const jetzt = new Date().toISOString();
  const vollAbgerufen = p.klassenbuchAb ? d.einstellungen.untis?.vollAbgerufen : jetzt;
  d.einstellungen.untis = {
    schule: opt.schule, benutzer: opt.benutzer, kuerzel: p.kuerzel, abgerufen: jetzt,
    ...(vollAbgerufen ? { vollAbgerufen } : {}),
    halbjahrVon: p.von, halbjahrBis: p.bis,
    ausfaelle: p.ausfaelle.map((a) => `${kid.get(a.key)}|${a.datum}|${a.beginn}`).filter((x) => !x.startsWith('undefined')),
    ...(p.tage ? { tage: tageZuordnen(d, p.tage, kid), tageVon: p.tageVon, tageBis: p.tageBis } : {}),
    ...(p.gegencheck ? { gegencheck: p.gegencheck } : {})
  };

  // Klassenleitung (E179): eigener Stand, beim kurzen Abgleich bleiben ältere Einträge stehen
  if (p.leitung) d.einstellungen.leitung = leitungMischen(d.einstellungen.leitung, { abgerufen: jetzt, ...(p.klassenbuchAb ? { klassenbuchAb: p.klassenbuchAb } : {}), klassen: p.leitung });

  const aufgeraeumt = p.klassenbuchAb ? 0 : nichtMehrBelegtEntfernen(d, p, kid, sid);
  const umgezogen = falscheKlasseEntfernen(d); // nach dem Stammdaten-Bericht, der die Klassen sicher kennt
  const unsere = d.fehlzeiten.filter((f) => f.quelle === 'untis');
  return {
    kurseNeu, wiedergefunden, umgezogen, aufgeraeumt, kurse: kid.size, schuelerNeu, schueler: sid.size,
    fehlzeiten: unsere.length, offen: unsere.filter((f) => f.status === 'offen').length,
    verspaetungen: d.verspaetungen.filter((v) => v.quelle === 'untis').length, stammdaten, pruefungen
  };
}
