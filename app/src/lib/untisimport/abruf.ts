import { pruefeSchuelerId, pruefeZuordnung } from './schuelerids.ts';
import { geburtsdatum } from './geburtsdatum.ts';
// WebUntis-Übernahme: Abruf der eigenen Stunden, Klassen, Fehlzeiten und Prüfungen
import type { Daten, Fehlzeit, Kurs, Schueler, Termin, UntisTag } from '../typen.ts';
import { alsListe, kennungenVon, type Sitzung } from '../untis.ts';
import { leitungErkennen, klassenStunden, leitungBasis, einheitenZaehlen, Sammler, auswerten, eintraegeAus, listeAusBericht, type KlStunde } from '../klassenleitung.ts';
import type { LeitungKlasse, LeitungSchueler } from '../typen.ts';
import { isoAusUntis, zeitAusUntis, minutenVon, einheiten, untisDatumAus, artAusUntis, geschlechtAus, tabelleLesen } from './bausteine.ts';
import { type Gegencheck, webZustandFuer, wochenansichtHolen, webSchluessel, istPruefung, ohneMich, ABWEICHUNG_TEXT, schuelerIndex, kennungWaehlen, stundenWaehlen, zeitAusMinuten } from './gegencheck.ts';
import { klassenTeile, eigeneKlassen } from './zusammenfuehren.ts';

// ---------- Abruf ----------

// Reihenfolge der Starts in diesem Tab, unabhängig von Gerätezeit und Netzlaufzeit.
let letzteSequenz = 0;
export interface Paket {
  sequenz?: number;
  prueftage?: string[];
  unklar?: number; // eigene Klassenbuchzeilen ohne eindeutige Person
  ohnePlan?: number; // Einträge mit eigener Kennung ohne passende Stunde
  kuerzel: string;
  gegencheck?: Gegencheck; // Abgleich mit der Wochenansicht der WebUntis-Webseite (E168)
  von: string;
  bis: string;
  kurse: { klasseId: number; klassen?: number[]; fachId: number; name: string; fach: string; klasse: string; raum: string; gehalten: number; anzahl: number; schueler: Set<number> }[];
  schueler: { untisId: number; vorname: string; nachname: string; geschlecht: Schueler['geschlecht']; geburt?: string; klasse?: string }[];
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
  ohneEintraege?: boolean; // Klassenbucheinträge nicht holen (Automatik, E260): der bisherige Stand bleibt
  jetzt?: Date; // feste Uhr für Prüfungen/Proben (z. B. Morgenimport 07:30); fehlt = aktuelle Zeit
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
  const sequenz = ++letzteSequenz;
  const heute = opt.jetzt ?? new Date();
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

  if (opt.bekannt?.size && (!sp.length || !klassen.size)) {
    throw new Error('WebUntis hat keinen Stundenplan oder keine Klassen geliefert. Der bisherige Stand bleibt erhalten.');
  }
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
        leitung.push(st.length ? { k, st, sammler: new Sammler(st) } : { k, st });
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
    // E129/DS-19: Heutige Stunden zählen erst, wenn sie vorbei sind (nicht schon ab Mitternacht).
    const blockDatum = isoAusUntis(s.date);
    const heuteIso = isoAusUntis(heuteN);
    const vorbei = blockDatum < heuteIso || (blockDatum === heuteIso && minutenVon(Number(s.endTime)) <= heute.getHours() * 60 + heute.getMinutes());
    if (vorbei) k.gehalten += einheiten(s.startTime, s.endTime);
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
  let unklar = 0, ohnePlan = 0;
  const prueftage = new Set<string>();
  const selbst = new Set([kuerzel, String(sz.person.id), 'u:' + sz.benutzer, ...(kuerzel ? ['u:' + kuerzel] : [])].filter(Boolean));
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
    const antwort = await sz.r('getTimetableWithAbsences', { options: { startDate: a, endDate: b } });
    const zeilen = alsListe(antwort) as any[];
    if ((!Array.isArray(antwort) && (!antwort || typeof antwort !== 'object' ||
        Object.values(antwort).filter(Array.isArray).length !== 1)) ||
        zeilen.some(z => !z?.date || z.studentId == null)) {
      throw new Error('Das Klassenbuch hat ein unbekanntes Format. Abgleich abgebrochen, damit keine Fehlzeiten verloren gehen.');
    }
    for (const z of zeilen) {
      if (leitung.length) { const k = kennungenVon(z); for (const l of leitung) l.sammler?.nimm(z, k); }
      const stunden = stundenWaehlen(stundenNachSchluessel.get(String(z.date)) ?? [], z);
      if (!stunden.length) {
        // Zeile außerhalb meiner Stunden, aber mit meiner Kennung: Ich habe für diesen Schüler an diesem Tag auch
        // fremde Stunden eingetragen (z. B. als Klassenleitung die ganztägige Abwesenheit). Merken, siehe `klassenleitung`.
        const k = kennungenVon(z).filter((x) => meineVorschlaege.has(x));
        if (k.some(x => selbst.has(x)) && artAusUntis(z.excuseStatus, z.absenceReason?.name ?? z.absenceReason, z.absentTime)) { ohnePlan++; prueftage.add(isoAusUntis(z.date)); }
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
  // Vor jedem Index prüfen. Eine ausgelassene Zeile könnte wie ein Austritt wirken.
  const dezimaleId = (roh: unknown) =>
    typeof roh === 'string' && /^[1-9][0-9]*$/.test(roh) ? Number(roh) : roh;
  const gesehenIds = new Set<number>();
  const schuelerAlle = alsListe(await sz.r('getStudents')).map((s: any) => {
    const roh = s?.id;
    const id = dezimaleId(roh);
    pruefeSchuelerId(id, gesehenIds);
    return id === roh ? s : { ...s, id };
  });
  if (!schuelerAlle.length && (opt.bekannt?.size || inMeinenStunden.length || leitung.some(l => l.sammler?.zeilen.length))) throw new Error('WebUntis hat keine Schülerliste geliefert. Prüfe die Berechtigungen und versuche den Abgleich erneut.');
  const personNachId = new Map(schuelerAlle.map(s => [Number(s.id), {
    vorname: String(s.foreName ?? ''), nachname: String(s.longName || s.name || ''), geburt: geburtsdatum(s)
  }] as const));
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
  // Vor den Fehlzeiten lesen. Wer nie fehlt, fehlt sonst auch in der Kursliste.
  const stammdaten: string[] = [];
  const berichte = new Map<number, LeitungSchueler[]>();
  const eigene = [...kurse.values()].filter(k => k.anzahl >= 3);
  const zuLesen = new Set(eigene.flatMap(k => k.klassen ?? [k.klasseId]));
  for (const l of leitung) if (l.sammler) zuLesen.add(l.k.klasseId);
  const spalten = ['id', 'foreName', 'longName', 'klasse.name', 'birthDate', 'attribute.Nachteilsausgleich'];
  const klNormBericht = (s: string) => s.trim().toLowerCase().replace(/\s+/g, '');
  for (const klasseId of zuLesen) {
    const klasse = klassen.get(klasseId);
    if (!klasse) continue;
    melde(`Klassenliste und Geburtsdaten · ${klasse}`);
    let t: unknown;
    try {
      t = await sz.rest(`reports.do?name=Student&format=csv&klasseId=${klasseId}&studentsForDate=true&context=klasseId`);
    } catch { continue; } // Ohne Bericht bleiben Klassenbuch oder manueller Export.
    if (typeof t !== 'string') continue;
    const zeilen = tabelleLesen(t).filter(z => klNormBericht(z['klasse.name'] || '') === klNormBericht(klasse));
    if (!zeilen.length) continue;
    // Nur Zeilen der angefragten Klasse prüfen. Ein defekter Bericht darf
    // nicht wie ein fehlender Bericht behandelt werden.
    const berichtIds = new Set<number>();
    for (const z of zeilen) {
      const id = dezimaleId(z.id);
      pruefeSchuelerId(id, berichtIds);
      const person = personNachId.get(id);
      if (!person)
        throw new Error('Abgleich gestoppt. Eine Schüler-ID im Klassenbericht fehlt in der Schülerliste. Bitte beide Listen prüfen.');
      pruefeZuordnung(person, {
        vorname: z.foreName ?? '', nachname: z.longName || z.name || '', geburt: geburtsdatum(z)
      });
    }
    const personen = listeAusBericht(zeilen, klasse);
    if (personen.length !== zeilen.length) continue;
    berichte.set(klasseId, personen);
    const passend = eigene.filter(k => (k.klassen ?? [k.klasseId]).includes(klasseId));
    if (!passend.length) continue;
    for (const [key, k] of kurse) if (passend.includes(k)) {
      const zugeordnet = liste.get(key) ?? new Set<number>();
      for (const id of berichtIds) {
        k.schueler.add(id);
        zugeordnet.add(id);
      }
      liste.set(key, zugeordnet);
    }
    // Nur benötigte Spalten, niemals den gesamten Schulbericht ins Paket übernehmen.
    const reihen = personen.map(p => [p.untisId, p.vorname, p.nachname, klasse, p.geburt, p.nta]
      .map(w => String(w ?? '').replace(/[\t\r\n"]/g, ' ')).join('\t'));
    stammdaten.push([spalten.join('\t'), ...reihen].join('\n'));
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
    if (!s) {
      if (kennungenVon(z).some(x => selbst.has(x) || x === ich)) { unklar++; prueftage.add(isoAusUntis(z.date)); }
      continue;
    }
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
      if (!l.sammler) { leitungKlassen.push({ ...leer, planFehlt: true, teilstand: true, liste: leer.schueler.length ? 'export' : 'klassenbuch' }); continue; }
      melde(`Klassenleitung ${l.k.name}`);
      const liste = leer.schueler.length ? leer.schueler : (berichte.get(l.k.klasseId) ?? []);
      const findeL = schuelerIndex(schuelerAlle, l.sammler.zeilen.map((x) => x.z.studentId));
      const a = auswerten(l.sammler.zeilen, findeL,
        (z) => artAusUntis(z.excuseStatus, typeof z.absenceReason === 'object' ? z.absenceReason?.name : z.absenceReason, z.absentTime),
        liste, schuelerAlle, l.sammler.gesamt);
      for (const s of a.schueler) {
        const geb = personNachId.get(s.untisId)?.geburt;
        if (!s.geburt && geb) s.geburt = geb;
      }
      l.sammler.zeilen.length = 0;
      l.sammler.gesamt.clear();
      const n = einheitenZaehlen(l.st, heuteZahl);
      let eintraege: LeitungKlasse['eintraege'];
      if (!opt.ohneEintraege) try {
        const vonE = abIso ? untisDatumAus(new Date(abIso + 'T12:00')) : von;
        let roh: any[];
        try { roh = alsListe(await sz.r('getClassregEvents', { startDate: vonE, endDate: ende, element: { id: l.k.klasseId, type: 1 } })) as any[]; }
        catch { roh = alsListe(await sz.r('getClassregEvents', { startDate: vonE, endDate: ende })) as any[]; }
        eintraege = eintraegeAus(roh, a.schueler, schuelerIndex(schuelerAlle, roh.map((e) => e?.studentid ?? e?.studentId)));
        roh.length = 0; // Rest der Schule sofort verwerfen
      } catch { /* Klassenbucheinträge nicht abrufbar: Kachel sagt es */ }
      leitungKlassen.push({ ...leer, schueler: a.schueler, liste: a.liste, gehalten: n.gehalten, geplant: n.geplant, basis: leitungBasis(l.st, heuteZahl), kommende: leitungBasis(l.st.filter(s => s.datum > heuteZahl), bis), ...(abIso ? { teilstand: true } : {}), fehl: a.fehl, versp: a.versp, ...(eintraege ? { eintraege } : {}) });
    }
  }

  const alle = new Set([...kurse.values()].flatMap((k) => [...k.schueler]));
  const schueler: Paket['schueler'] = schuelerAlle
    .filter((s) => alle.has(s.id))
    .map((s) => ({ untisId: s.id, vorname: s.foreName ?? '', nachname: s.longName || s.name || '', geschlecht: geschlechtAus(s.gender), ...(geburtsdatum(s) ? { geburt: geburtsdatum(s) } : {}) }));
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

  return {
    sequenz, prueftage: [...prueftage], unklar, ohnePlan, kuerzel, von: isoAusUntis(von), bis: isoAusUntis(bis),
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
