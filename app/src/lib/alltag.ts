// Alltagshelfer (Winterplan P11, F6, PB11, E163): kleine Hinweise, die Arbeit abnehmen, ohne zu unterbrechen.
// - fehlende Werte je Notenspalte und „damit unter der Grenze“ beim Eintragen (P11, Q5, Q6)
// - öfter gefehlt in den letzten vier Wochen, für die Frühwarnung „braucht Aufmerksamkeit“ (F6)
// - Wochenrückblick: was diese Woche erfasst wurde und was offen ist (PB11)
// Reine Funktionen, getestet in tests/alltag.test.ts.
import type { Daten, Kurs, Leistung, Profil } from './typen.ts';
import { bestanden } from './rechnen.ts';
import { jeSchueler } from './nachschlagen.ts';

const TAG = 86_400_000;
const plusTage = (iso: string, n: number) => new Date(Date.parse(iso + 'T12:00') + n * TAG).toISOString().slice(0, 10);

// ---------- P11: fehlende Werte in einer Spalte ----------
/** Hat die Zelle etwas drin? Note oder Status (E, UE, offen) zählt, ein bloßer Vorbehalt oder ein Gewicht nicht. */
const drin = (kurs: Pick<Kurs, 'zellen'>, lid: string, sid: string) => {
  const z = kurs.zellen[`${lid}:${sid}`];
  return z?.wert !== undefined || !!z?.status;
};

/**
 * Wer in einer angefangenen Spalte noch keinen Wert hat. Eine Spalte ohne jeden Eintrag ist nicht angefangen (zum
 * Beispiel ein Test nächste Woche) und meldet nichts. Wer am Tag der Leistung laut Fehlzeiten fehlte, steht hier
 * nicht: Das regelt das Nachschreiben.
 */
export function fehlendInSpalte(kurs: Pick<Kurs, 'id' | 'zellen'>, l: Pick<Leistung, 'id' | 'datum' | 'sammel'>, ids: string[], fehlzeiten: Daten['fehlzeiten'] = []): string[] {
  if (l.sammel) return []; // Einzelleistungen (E175): leer heißt „kein Eintrag“, nicht „vergessen“
  if (!ids.some((sid) => drin(kurs, l.id, sid))) return [];
  return ids.filter((sid) => !drin(kurs, l.id, sid) && (kurs.zellen[`${l.id}:${sid}`]?.anwesend || !(l.datum && jeSchueler(fehlzeiten, kurs.id, sid).some((f) => f.datum === l.datum))));
}

/** „1 fehlt“, „3 fehlen“ oder leer. */
export const fehltText = (n: number) => (n === 0 ? '' : n === 1 ? '1 fehlt' : `${n} fehlen`);

// ---------- P11: Grenze beim Eintragen ----------
/** Rutscht die Gesamtnote durch eine Eingabe unter die Grenze (FOS unter 5 NP, OSZ schlechter als 4) oder wieder darüber? */
export function grenzWechsel(profil: Profil, vorher: number | null, nachher: number | null): 'unter' | 'drueber' | null {
  if (nachher === null) return null;
  const jetztOk = bestanden(profil, nachher);
  if (vorher === null) return jetztOk ? null : 'unter';
  const vorOk = bestanden(profil, vorher);
  if (vorOk && !jetztOk) return 'unter';
  if (!vorOk && jetztOk) return 'drueber';
  return null;
}

/** Text für den kurzen Hinweis unten: „Damit liegt Anna M. bei 4 NP, unter der Grenze.“ */
export function grenzText(profil: Profil, wer: string, nachher: number, art: 'unter' | 'drueber') {
  const w = profil === 'FOS' ? `${nachher} NP` : `Note ${nachher}`;
  return art === 'unter' ? `Damit liegt ${wer} bei ${w}, unter der Grenze` : `Damit liegt ${wer} mit ${w} wieder über der Grenze`;
}

// ---------- F6: öfter gefehlt ----------
export const FEHL_FENSTER = 28; // Tage
export const FEHL_MEHR_AB = 4; // so viele Stunden im letzten Fenster mindestens

/**
 * Fehlstunden in den letzten vier Wochen (bis heute) und in den vier Wochen davor. Gilt WebUntis für einen Tag,
 * zählt die eigene Erfassung dort nicht doppelt (wie bei der Quote).
 */
export function fehlVerlauf(d: Pick<Daten, 'fehlzeiten'>, kursId: string, sid: string, heute: string, tage = FEHL_FENSTER) {
  const ab = plusTage(heute, -tage + 1), abDavor = plusTage(heute, -2 * tage + 1);
  const alle = jeSchueler(d.fehlzeiten, kursId, sid).filter((f) => f.datum >= abDavor && f.datum <= heute);
  const ausUntis = new Set(alle.filter((f) => f.quelle === 'untis').map((f) => f.datum));
  const liste = alle.filter((f) => f.quelle === 'untis' || !ausUntis.has(f.datum));
  const jetzt = liste.filter((f) => f.datum >= ab).reduce((a, f) => a + f.stunden, 0);
  const davor = liste.filter((f) => f.datum < ab).reduce((a, f) => a + f.stunden, 0);
  return { jetzt, davor };
}

/** Fehlt jemand zuletzt deutlich öfter? Mindestens 4 Stunden in vier Wochen und mehr als anderthalbmal so viel wie davor. */
export const fehltMehr = (v: { jetzt: number; davor: number }) => v.jetzt >= FEHL_MEHR_AB && v.jetzt > v.davor * 1.5;

export const fehltMehrText = (v: { jetzt: number; davor: number }) =>
  `zuletzt öfter gefehlt: ${v.jetzt} Std. in 4 Wochen, davor ${v.davor}`;

// ---------- PB11: Wochenrückblick ----------
export interface WochenKlasse {
  kursId: string;
  muendlich: number; // Einträge diese Woche
  ohneMuendlich: string[]; // Schüler ohne Eintrag, nur wenn in der Klasse diese Woche mündlich bewertet wurde
  fehlt: number; // erfasste Fehlzeiten (Einträge)
  spaet: number;
  leistungen: { id: string; name: string; fehlen: number }[]; // Leistungen mit Datum in dieser Woche
}

export interface Wochenrueckblick {
  von: string; // Montag
  bis: string; // Sonntag
  muendlich: number;
  fehlt: number;
  spaet: number;
  staende: number; // Stunden mit Stand für das nächste Mal
  klassen: WochenKlasse[]; // nur Klassen, in denen diese Woche etwas war
}

/** Montag der Woche eines Datums (ISO). */
export function montagVon(iso: string): string {
  const t = new Date(iso + 'T12:00');
  return plusTage(iso, -((t.getDay() + 6) % 7));
}

/** Was diese Woche erfasst wurde, wer ohne mündlichen Eintrag blieb und welche Notenspalten der Woche noch Lücken haben. */
export function wochenRueckblick(d: Pick<Daten, 'kurse' | 'mitarbeit' | 'fehlzeiten' | 'verspaetungen'>, heute: string): Wochenrueckblick {
  const von = montagVon(heute), bis = plusTage(von, 6);
  const inWoche = (datum: string) => datum >= von && datum <= bis;
  const m = d.mitarbeit.filter((e) => inWoche(e.zeit.slice(0, 10)));
  const f = d.fehlzeiten.filter((x) => x.quelle !== 'untis' && inWoche(x.datum)); // nur selbst erfasste
  const v = d.verspaetungen.filter((x) => x.quelle !== 'untis' && inWoche(x.datum));
  let staende = 0;
  const klassen: WochenKlasse[] = [];
  for (const k of d.kurse) {
    if (k.archiviert) continue;
    for (const [datum, ls] of Object.entries(k.lernstoff ?? {})) if (inWoche(datum.slice(0, 10)) && ls?.stand?.trim()) staende++; // Schlüssel je Stunde (E208)
    const km = m.filter((e) => e.kursId === k.id);
    const mit = new Set(km.map((e) => e.schuelerId));
    const leistungen = k.leistungen
      .filter((l) => l.gruppe !== 'mitarbeit' && l.datum && inWoche(l.datum) && l.datum <= heute)
      .map((l) => ({ id: l.id, name: l.name, fehlen: fehlendInSpalte(k, l, k.schueler, d.fehlzeiten).length }));
    const w: WochenKlasse = {
      kursId: k.id,
      muendlich: km.length,
      ohneMuendlich: km.length ? k.schueler.filter((sid) => !mit.has(sid)) : [],
      fehlt: f.filter((x) => x.kursId === k.id).length,
      spaet: v.filter((x) => x.kursId === k.id).length,
      leistungen
    };
    if (w.muendlich || w.fehlt || w.spaet || w.leistungen.length) klassen.push(w);
  }
  return { von, bis, muendlich: m.length, fehlt: f.length, spaet: v.length, staende, klassen };
}

/** Der Wochenrückblick steht auf „Heute“ ab Freitag bis Sonntag. */
export const rueckblickZeit = (jetzt: Date) => [5, 6, 0].includes(jetzt.getDay());
