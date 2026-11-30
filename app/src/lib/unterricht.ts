// Phase „Unterricht“ (Umsetzungsplan Winter 2026/27, BACKLOG P7–P10, E155):
// Aufmerksamkeitsradar, Hausaufgabenkontrolle, „Alle füllen“ beim Verspätungstest, Weitermachen.
// Nur Rechnung, keine Oberfläche: die Seiten (Live-Stunde, Notenbuch, Heute) holen sich hier ihre Listen.
import type { Daten, Kurs, Leistung, Zelle } from './typen.ts';

const tag = (iso: string) => iso.slice(0, 10);

// ---------- Aufmerksamkeitsradar (P7, I10) ----------

/** So viele Stunden ohne Kontakt, dann gilt jemand als „länger nicht dran“ … */
export const RADAR_STUNDEN = 3;
/** … und mindestens so viele Tage. So meldet eine Klasse, die man täglich hat, nicht schon nach drei Tagen. */
export const RADAR_TAGE = 14;

export interface Stille {
  sid: string;
  stunden: number; // Stunden der Klasse seit dem letzten Kontakt, in denen die Person da war
  tage: number; // Tage seit dem letzten Kontakt (nie dran: seit der ersten Stunde)
  nie: boolean; // noch nie mündlich bewertet oder aufgerufen
  seit?: string; // ISO-Datum des letzten Kontakts
}

/**
 * Wer war länger nicht dran? Kontakt = mündlicher Eintrag (Smiley) oder Aufruf über den Zufall.
 * Als Stunde zählt ein Tag, an dem du in der Klasse mündlich bewertet hast (vor `heute`), und nur, wenn die Person da war.
 * Still ist, wer seit mindestens drei solchen Stunden und mindestens 14 Tagen keinen Kontakt hatte: einmal pro Woche
 * = drei Wochen (wie I10), täglich = zwei Wochen.
 * Wer heute schon dran war, ist nie still. Ergebnis: am längsten still zuerst.
 */
export function radar(d: Pick<Daten, 'mitarbeit' | 'fehlzeiten'>, kurs: Pick<Kurs, 'id' | 'zufall'>, ids: string[], heute: string, n = RADAR_STUNDEN, minTage = RADAR_TAGE): Stille[] {
  const eintraege = d.mitarbeit.filter((e) => e.kursId === kurs.id);
  const stunden = [...new Set(eintraege.map((e) => tag(e.zeit)).filter((t) => t < heute))].sort();
  if (stunden.length < n) return []; // zu wenig Stunden zum Vergleichen
  const fehlte = new Set(d.fehlzeiten.filter((f) => f.kursId === kurs.id).map((f) => `${f.datum}|${f.schuelerId}`));
  const kontakt = new Map<string, string>();
  const merke = (sid: string, t: string) => { if (t <= heute && (kontakt.get(sid) ?? '') < t) kontakt.set(sid, t); };
  for (const e of eintraege) merke(e.schuelerId, tag(e.zeit));
  for (const a of kurs.zufall?.protokoll ?? []) merke(a.schuelerId, tag(a.zeit));
  const raus: Stille[] = [];
  for (const sid of ids) {
    const zuletzt = kontakt.get(sid);
    if (zuletzt === heute) continue;
    const da = stunden.filter((t) => (!zuletzt || t > zuletzt) && !fehlte.has(`${t}|${sid}`)).length;
    const tage = Math.round((Date.parse(heute + 'T12:00') - Date.parse((zuletzt ?? stunden[0]) + 'T12:00')) / 86_400_000);
    if (da >= n && tage >= minTage) raus.push({ sid, stunden: da, tage, nie: !zuletzt, seit: zuletzt });
  }
  return raus.sort((a, b) => Number(b.nie) - Number(a.nie) || b.stunden - a.stunden);
}

export const stilleText = (x: Stille) => (x.nie ? `noch nie dran` : x.tage >= 21 ? `seit ${Math.floor(x.tage / 7)} Wochen` : `seit ${x.tage} Tagen`);

// ---------- Hausaufgabenkontrolle (P8, M5, M6) ----------

export type HaStatus = 'fehlt' | 'teils';
/** Ab so vielen fehlenden Hausaufgaben im Halbjahr zeigt L.E.O. einen Hinweis. */
export const HA_SCHWELLE = 3;
export const haSchluessel = (datum: string, sid: string) => `${datum}:${sid}`;

/** Stand eines Schülers in einer Stunde; fehlt = gemacht (nur Ausnahmen werden angetippt). */
export const haVon = (kurs: Pick<Kurs, 'hausaufgaben'>, datum: string, sid: string): HaStatus | undefined => kurs.hausaufgaben?.[haSchluessel(datum, sid)];

/** Antippen: gemacht → fehlt → unvollständig → gemacht. Gibt den neuen Stand zurück. */
export function haWeiter(kurs: Pick<Kurs, 'hausaufgaben'>, datum: string, sid: string): HaStatus | undefined {
  const k = haSchluessel(datum, sid);
  const alt = kurs.hausaufgaben?.[k];
  const neu: HaStatus | undefined = alt === undefined ? 'fehlt' : alt === 'fehlt' ? 'teils' : undefined;
  kurs.hausaufgaben ??= {};
  if (neu) kurs.hausaufgaben[k] = neu; else delete kurs.hausaufgaben[k];
  return neu;
}

/** Wie oft fehlte oder war unvollständig, im Zeitraum (beide Tage eingeschlossen)? */
export function haZaehler(kurs: Pick<Kurs, 'hausaufgaben'>, sid: string, von: string, bis: string) {
  const raus = { fehlt: 0, teils: 0, tage: [] as string[] };
  for (const [k, st] of Object.entries(kurs.hausaufgaben ?? {})) {
    const [datum, s] = k.split(':');
    if (s !== sid || datum < von || datum > bis) continue;
    raus[st]++;
    raus.tage.push(datum);
  }
  raus.tage.sort();
  return raus;
}

export const haText = (z: { fehlt: number; teils: number }) =>
  [z.fehlt ? `${z.fehlt}× ohne HA` : '', z.teils ? `${z.teils}× unvollständig` : ''].filter(Boolean).join(', ');

// ---------- „Alle füllen“ beim Verspätungstest (P9, N20, Q4) ----------

export const VERSPAETUNGSTEST = 'Verspätungstest';
export const istVerspaetungstest = (l: Pick<Leistung, 'art'>) => l.art === VERSPAETUNGSTEST;

export interface FuellPlan {
  voll: string[]; // pünktlich da: voller Wert
  spaet: string[]; // an dem Tag verspätet: niedrigster Wert
  fehlt: string[]; // an dem Tag gefehlt: bleibt leer
  schon: string[]; // steht schon etwas drin: bleibt, wie es ist
}

/** Was „Alle füllen“ mit einer Spalte machen würde. Ohne Datum gibt es keine Verspäteten und Fehlenden. */
export function fuellPlan(d: Pick<Daten, 'fehlzeiten' | 'verspaetungen'>, kurs: Pick<Kurs, 'id' | 'zellen'>, l: Pick<Leistung, 'id' | 'datum'>, ids: string[]): FuellPlan {
  const p: FuellPlan = { voll: [], spaet: [], fehlt: [], schon: [] };
  for (const sid of ids) {
    const z = kurs.zellen[`${l.id}:${sid}`];
    if (z?.wert !== undefined || z?.status) p.schon.push(sid);
    else if (l.datum && d.fehlzeiten.some((f) => f.kursId === kurs.id && f.schuelerId === sid && f.datum === l.datum)) p.fehlt.push(sid);
    else if (l.datum && d.verspaetungen.some((v) => v.kursId === kurs.id && v.schuelerId === sid && v.datum === l.datum)) p.spaet.push(sid);
    else p.voll.push(sid);
  }
  return p;
}

/** Füllt nach Plan; Einzelgewicht und Vorbehalt einer Zelle bleiben. Gibt das Rückgängig zurück. */
export function spalteFuellen(kurs: Pick<Kurs, 'zellen'>, l: Pick<Leistung, 'id'>, p: FuellPlan, voll: number, spaet: number): () => void {
  const vorher: Record<string, Zelle | undefined> = {};
  const setze = (sid: string, wert: number) => {
    const k = `${l.id}:${sid}`;
    vorher[k] = kurs.zellen[k] ? { ...kurs.zellen[k] } : undefined;
    kurs.zellen[k] = { ...(kurs.zellen[k] ?? {}), wert };
  };
  for (const sid of p.voll) setze(sid, voll);
  for (const sid of p.spaet) setze(sid, spaet);
  return () => {
    for (const [k, z] of Object.entries(vorher)) if (z) kurs.zellen[k] = z; else delete kurs.zellen[k];
  };
}

// ---------- Weitermachen (P10, I21) ----------

/** So weit zurück sucht L.E.O. nach angefangenen Spalten. */
export const WEITER_TAGE = 21;

export interface OffeneSpalte {
  kursId: string;
  leistungId: string;
  eingetragen: number;
  von: number; // ohne die, die an dem Tag fehlten
}

/**
 * Angefangene Leistungsspalten (Klausuren, Tests, Sonstiges) der letzten drei Wochen bis heute: mindestens eine Note
 * steht drin, aber noch nicht bei allen. Wer am Tag der Leistung fehlte, zählt nicht als offen (Nachschreiben regelt das).
 */
export function offeneSpalten(d: Pick<Daten, 'kurse' | 'fehlzeiten'>, heute: string, tage = WEITER_TAGE): OffeneSpalte[] {
  const ab = new Date(Date.parse(heute + 'T12:00') - tage * 86_400_000).toISOString().slice(0, 10);
  const raus: OffeneSpalte[] = [];
  for (const k of d.kurse) {
    if (k.archiviert) continue;
    for (const l of k.leistungen) {
      if (l.gruppe === 'mitarbeit' || !l.datum || l.datum < ab || l.datum > heute) continue;
      const pflicht = k.schueler.filter((sid) => !d.fehlzeiten.some((f) => f.kursId === k.id && f.schuelerId === sid && f.datum === l.datum));
      const drin = (sid: string) => { const z = k.zellen[`${l.id}:${sid}`]; return z?.wert !== undefined || !!z?.status; };
      const eingetragen = pflicht.filter(drin).length;
      if (eingetragen > 0 && eingetragen < pflicht.length) raus.push({ kursId: k.id, leistungId: l.id, eingetragen, von: pflicht.length });
    }
  }
  return raus;
}

export const ZULETZT = 'leo-zuletzt'; // Schlüssel im localStorage
/** Die zuletzt geöffnete Stelle (je Gerät), für den Knopf „Weitermachen“ auf Heute. */
export interface Zuletzt { pfad: string; titel: string; zeit: number }
/** Nur Stellen, an denen man etwas eingibt; Heute selbst und Übersichten zählen nicht. */
export const merkenswert = (pfad: string) => /^\/(kurs|stunde|muendlich|sitzplan|planung|gruppenarbeit|nachschreiben|halbjahr\/|schueler|import)/.test(pfad);
/** Wie lange der Knopf erscheint (8 Stunden: Klingel, Pause, Konferenz). */
export const ZULETZT_MS = 8 * 3600_000;
export function zuletztZeigen(z: Zuletzt | null | undefined, jetzt = Date.now()): boolean {
  return !!z && merkenswert(z.pfad) && jetzt - z.zeit < ZULETZT_MS && jetzt >= z.zeit;
}
export function vorText(zeit: number, jetzt = Date.now()) {
  const min = Math.max(0, Math.round((jetzt - zeit) / 60_000));
  return min < 1 ? 'gerade eben' : min < 60 ? `vor ${min} min` : `vor ${Math.round(min / 60)} Std.`;
}
