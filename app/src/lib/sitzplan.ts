// Vorlagen für Tischaufstellungen (E86). Jede Vorlage ist ein Raster; Tische lassen sich danach einzeln ein- und ausschalten.
import type { EigeneVorlage, Sitzplan } from './typen.ts';

export const VORLAGEN: { id: string; name: string; spalten: number; reihen: number; tisch: (s: number, r: number) => boolean }[] = [
  { id: 'reihen', name: 'Reihen (2er-Tische)', spalten: 8, reihen: 5, tisch: (s) => s !== 2 && s !== 5 },
  { id: 'u', name: 'U-Form', spalten: 9, reihen: 6, tisch: (s, r) => (r >= 1 && (s === 0 || s === 8)) || r === 5 },
  { id: 'gruppen', name: 'Gruppentische (4er)', spalten: 8, reihen: 8, tisch: (s, r) => s % 3 !== 2 && r % 3 !== 2 },
  { id: 'doppel-u', name: 'Doppel-U', spalten: 10, reihen: 7, tisch: (s, r) => ((s === 0 || s === 9) && r >= 1) || r === 6 || ((s === 3 || s === 6) && r >= 2 && r <= 4) || (r === 4 && s >= 3 && s <= 6) },
  { id: 'leer', name: 'Eigene (leer)', spalten: 8, reihen: 6, tisch: () => false }
];

export function ausVorlage(id: string): Sitzplan {
  const v = VORLAGEN.find((x) => x.id === id) ?? VORLAGEN[0];
  const tische: boolean[] = [];
  for (let r = 0; r < v.reihen; r++) for (let s = 0; s < v.spalten; s++) tische.push(v.tisch(s, r));
  return { vorlage: v.id, spalten: v.spalten, reihen: v.reihen, tische, belegung: {} };
}

/** Sitzplan aus einer eigenen Vorlage; Tische werden kopiert, damit spätere Änderungen die Vorlage nicht verändern. */
export function ausEigener(v: EigeneVorlage): Sitzplan {
  return { vorlage: v.id, spalten: v.spalten, reihen: v.reihen, tische: [...v.tische], belegung: {} };
}

/** Aktuelle Tischaufstellung als eigene Vorlage (ohne Belegung). */
export function alsVorlage(plan: Sitzplan, id: string, name: string): EigeneVorlage {
  return { id, name, spalten: plan.spalten, reihen: plan.reihen, tische: [...plan.tische] };
}

/** Schüler der Reihe nach auf freie Tische setzen (vorne zuerst). */
export function verteilen(plan: Sitzplan, schuelerIds: string[]) {
  plan.belegung = {};
  const frei = plan.tische.map((t, i) => (t ? i : -1)).filter((i) => i >= 0);
  schuelerIds.forEach((id, i) => {
    if (i < frei.length) plan.belegung[frei[i]] = id;
  });
}

/**
 * Schüler auf ein Feld setzen (Ziehen oder Antippen). Ist dort noch kein Tisch, entsteht einer: So lässt sich der
 * Raum auch beim Setzen aufbauen. Sitzt dort schon jemand, wird getauscht (oder er kommt nach „Ohne Platz“).
 */
export function setzen(plan: Sitzplan, sid: string, ziel: number) {
  if (ziel < 0 || ziel >= plan.tische.length) return;
  const alt = Object.entries(plan.belegung).find(([, v]) => v === sid)?.[0];
  if (alt !== undefined && Number(alt) === ziel) return;
  const dort = plan.belegung[ziel];
  if (alt !== undefined) delete plan.belegung[Number(alt)];
  if (dort && alt !== undefined) plan.belegung[Number(alt)] = dort; // tauschen
  plan.tische[ziel] = true;
  plan.belegung[ziel] = sid;
}

/** Leeres Feld antippen: wird ein freier Platz. Freien Platz antippen: wieder leer. Besetzte Plätze bleiben. */
export function feldUmschalten(plan: Sitzplan, i: number) {
  if (plan.belegung[i]) return;
  plan.tische[i] = !plan.tische[i];
}

/** Neue Tischaufstellung übernehmen. Wer auf einem Feld sitzt, das auch in der neuen Aufstellung ein Tisch ist,
 *  bleibt sitzen; alle anderen kommen nach „Ohne Platz“. Es wird niemand automatisch verteilt. */
export function aufstellungWechseln(alt: Sitzplan, neu: Sitzplan): Sitzplan {
  const belegung: Record<number, string> = {};
  if (alt.spalten === neu.spalten && alt.reihen === neu.reihen) {
    for (const [i, sid] of Object.entries(alt.belegung)) if (neu.tische[Number(i)]) belegung[Number(i)] = sid;
  }
  return { ...neu, belegung };
}

/** Reihenfolge der Plätze in Lehrersicht (E91): um 180° gedreht, vorne ist unten, links und rechts aus Sicht der Lehrkraft. */
export function lehrersicht(anzahl: number): number[] {
  return Array.from({ length: anzahl }, (_, i) => anzahl - 1 - i);
}

/** Spaltenbreiten fürs Raster (Testrunde B3): Gänge ohne Tisch schmal, Tischspalten mit Mindestbreite,
 *  damit die Namen am Handy lesbar bleiben (lieber waagrecht wischen als „K… Y.“). */
export function spaltenVorlage(plan: Pick<Sitzplan, 'spalten' | 'reihen' | 'tische'>, min = 48, leer = 'minmax(8px, 0.35fr)'): string {
  const spalten: string[] = [];
  for (let sp = 0; sp < plan.spalten; sp++) {
    let tisch = false;
    for (let r = 0; r < plan.reihen; r++) if (plan.tische[r * plan.spalten + sp]) tisch = true;
    spalten.push(tisch ? `minmax(${min}px, 1fr)` : leer);
  }
  return spalten.join(' ');
}
