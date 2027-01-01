// Einzelnote berechnen (N-EN, V21, E327): Punkte je Aufgabe oder nur die Summe → Prozent → Note nach Schlüssel.
// Die Punkte stehen in der Zelle und bleiben erhalten, ins Notenbuch geht die Note erst mit „übernehmen“.
// Reine Funktionen ohne Speicher, getestet in tests/einzelnote.test.ts.
import type { Kurs, Leistung, Profil, Zelle } from './typen.ts';
import { npZuNote, prozentAusPunkten, prozentZuOszNote, zellSchluessel } from './rechnen.ts';
import { prozentZuNp } from './import.ts';

/** Punktzahl als Text („6,5“) lesen. Leer = null, ungültig = undefined. */
export function punkteLesen(text: string): number | null | undefined {
  const t = text.trim().replace(',', '.');
  if (t === '') return null;
  if (!/^\d+(\.\d+)?$|^\.\d+$/.test(t)) return undefined;
  return Number(t);
}

/** Aufgaben der Leistung: Höchstpunkte je Aufgabe, bei „nur Gesamtpunkte“ eine Spalte mit der Höchstpunktzahl. */
export function hoechstwerte(l: Pick<Leistung, 'aufgaben' | 'maxPunkte' | 'nurSumme'>): number[] {
  if (l.nurSumme) return [l.maxPunkte ?? 0];
  return l.aufgaben?.length ? l.aufgaben : [l.maxPunkte ?? 0];
}

/** Eingetragene Punkte eines Schülers, auf die Zahl der Aufgaben gebracht. */
export function punkteVon(l: Pick<Leistung, 'nurSumme'>, z: Zelle | undefined, anzahl: number): (number | null)[] {
  const p = l.nurSumme ? [z?.punkte ?? null] : z?.aufgaben ?? [];
  return Array.from({ length: anzahl }, (_, i) => p[i] ?? null);
}

export const summe = (werte: (number | null)[]) => Math.round(werte.reduce<number>((a, b) => a + (b ?? 0), 0) * 100) / 100;

export interface Berechnet {
  summe: number;
  prozent: number;
  wert: number; // Notenpunkte (FOS) bzw. Note
  note: number; // Note 1–6
}

/** Ergebnis, sobald alle Aufgaben eingetragen sind und die Höchstpunktzahlen stimmen, sonst null. */
export function berechnen(profil: Profil, punkte: (number | null)[], max: number[]): Berechnet | null {
  if (punkte.some((p, i) => p === null || !(max[i] > 0) || p > max[i])) return null;
  const s = summe(punkte);
  const prozent = prozentAusPunkten(s, summe(max));
  if (prozent === null) return null;
  const wert = profil === 'FOS' ? prozentZuNp(prozent / 100) : prozentZuOszNote(prozent);
  return { summe: s, prozent, wert, note: profil === 'FOS' ? npZuNote(wert) : wert };
}

/** Ø erreicht je Aufgabe in ganzen Prozent (null = noch nichts eingetragen). */
export function aufgabenSchnitt(zeilen: (number | null)[][], max: number[]): (number | null)[] {
  return max.map((m, i) => {
    const w = zeilen.map((z) => z[i]).filter((x): x is number => x !== null && x !== undefined);
    return w.length && m > 0 ? Math.round((w.reduce((a, b) => a + b, 0) / w.length / m) * 100) : null;
  });
}

/** Steht die berechnete Note so schon im Notenbuch? */
export const istUebernommen = (z: Zelle | undefined, b: Berechnet) => !!z && !z.status && z.wert === b.wert && z.prozent === b.prozent;

/** Berechnete Noten ins Notenbuch schreiben. Gibt die Anzahl und eine Rücknahme zurück. */
export function uebernehmen(kurs: Kurs, l: Leistung, ids: string[]): { anzahl: number; zurueck: () => void } {
  const max = hoechstwerte(l);
  const alt: [string, Zelle][] = [];
  for (const sid of ids) {
    const key = zellSchluessel(l.id, sid);
    const z = kurs.zellen[key];
    const b = berechnen(kurs.profil, punkteVon(l, z, max.length), max);
    if (!z || !b || istUebernommen(z, b)) continue;
    alt.push([key, { ...z }]);
    const neu: Zelle = { ...z, wert: b.wert, prozent: b.prozent };
    delete neu.status; // Punkte liegen vor, also mitgeschrieben bzw. nachgeschrieben
    kurs.zellen[key] = neu;
  }
  return { anzahl: alt.length, zurueck: () => { for (const [k, z] of alt) kurs.zellen[k] = z; } };
}
