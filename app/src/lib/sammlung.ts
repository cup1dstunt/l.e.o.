// Meine Sammlung ordnen (E244): Favoriten und Schlagwörter, Filterlogik, Kopie. Reine Funktionen ohne Oberfläche, getestet in tests/sammlung.test.ts.
// Favorit und Schlagwörter sind persönliche Markierungen am Sammlungseintrag (`MitRunde.favorit`, `MitRunde.schlagwoerter`).
// Sie gehören nie in die Austauschdatei (teilen.ts, Positivliste) und werden von Kopien nur zum Teil übernommen.
import type { Daten, MitRunde } from './typen.ts';
import { elementeFiltern, type ElementFilter } from './mitvorbereiten.ts';

export const MAX_SCHLAGWORT = 30;
export const MAX_SCHLAGWOERTER = 10;

// eslint-disable-next-line no-control-regex
const STEUER = /[\u0000-\u001F\u007F]/g;
/** Ein Schlagwort säubern: Steuerzeichen und Zeilenumbrüche weg, Leerraum zusammenfassen und kürzen. Leer = nichts. */
export function schlagwortBereinigen(roh: string): string {
  return String(roh ?? '').replace(STEUER, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_SCHLAGWORT).trim();
}
const schluessel = (s: string) => s.toLocaleLowerCase('de');

/** Eingabe mit Komma oder Semikolon in einzelne Schlagwörter teilen („B1, Outlining“). */
export function schlagwoerterAusText(text: string): string[] {
  return String(text ?? '').split(/[,;\n]/).map(schlagwortBereinigen).filter(Boolean);
}

/** Liste bereinigen: Leerraum, leere Einträge, Doppelte (Groß/klein egal, die erste Schreibweise bleibt), höchstens {@link MAX_SCHLAGWOERTER}. */
export function schlagwoerterBereinigen(liste: readonly string[] | undefined): string[] {
  const gesehen = new Set<string>();
  const aus: string[] = [];
  for (const x of liste ?? []) {
    const w = schlagwortBereinigen(x);
    const k = schluessel(w);
    if (!w || gesehen.has(k)) continue;
    gesehen.add(k);
    aus.push(w);
    if (aus.length >= MAX_SCHLAGWOERTER) break;
  }
  return aus;
}

/** Ein Schlagwort in eine Entwurfsliste aufnehmen. `grund` sagt, warum nichts passiert ist (für die Meldung). */
export function schlagwortDazu(liste: readonly string[], roh: string): { liste: string[]; grund?: 'leer' | 'doppelt' | 'voll' } {
  const w = schlagwortBereinigen(roh);
  if (!w) return { liste: [...liste], grund: 'leer' };
  if (liste.some((x) => schluessel(x) === schluessel(w))) return { liste: [...liste], grund: 'doppelt' };
  if (liste.length >= MAX_SCHLAGWOERTER) return { liste: [...liste], grund: 'voll' };
  return { liste: [...liste, w] };
}

/** Alle in der Sammlung vorkommenden Schlagwörter mit Anzahl, alphabetisch. Gleiche Wörter in anderer Schreibweise zählen zusammen (häufigste Schreibweise). */
export function schlagwoerterAlle(runden: readonly MitRunde[]): { wort: string; anzahl: number }[] {
  const karte = new Map<string, { schreib: Map<string, number>; anzahl: number }>();
  for (const r of runden) {
    for (const w of schlagwoerterBereinigen(r.schlagwoerter)) {
      const k = schluessel(w);
      const e = karte.get(k) ?? { schreib: new Map(), anzahl: 0 };
      e.anzahl++;
      e.schreib.set(w, (e.schreib.get(w) ?? 0) + 1);
      karte.set(k, e);
    }
  }
  return [...karte.values()]
    .map((e) => ({ wort: [...e.schreib.entries()].sort((a, b) => b[1] - a[1])[0][0], anzahl: e.anzahl }))
    .sort((a, b) => a.wort.localeCompare(b.wort, 'de', { sensitivity: 'base' }));
}

export interface SammlungFilter extends ElementFilter {
  favoriten?: boolean;
  schlagwoerter?: readonly string[];
}
export const KEIN_FILTER: Required<Pick<SammlungFilter, 'suche' | 'art' | 'fach' | 'ungeplant' | 'favoriten'>> & { schlagwoerter: string[] } =
  { suche: '', art: '', fach: '', ungeplant: false, favoriten: false, schlagwoerter: [] };

/** Ist irgendein Filter gesetzt? (für „Filter zurücksetzen“ und die Trefferzeile) */
export function filterAktiv(f: SammlungFilter): boolean {
  return !!((f.suche ?? '').trim() || f.art || f.fach || f.ungeplant || f.favoriten || f.schlagwoerter?.length);
}

/**
 * Sammlung filtern: Suche (Titel, Fragetexte und Schlagwörter), Format, Fach, „noch nicht geplant“, „Nur Favoriten“ und Schlagwörter.
 * Mehrere gewählte Schlagwörter müssen alle zutreffen, Groß/klein egal. Alle Filter gelten gemeinsam, jede Aktivität kommt höchstens einmal vor.
 */
export function sammlungFiltern(d: Pick<Daten, 'kurse'>, runden: MitRunde[], f: SammlungFilter, heute = ''): MitRunde[] {
  const q = (f.suche ?? '').trim().toLocaleLowerCase('de');
  const gewaehlt = (f.schlagwoerter ?? []).map(schluessel);
  // Die vorhandene Suche kennt Titel und Fragen; hier kommen die Schlagwörter dazu, deshalb ohne Suchwort vorfiltern.
  const vor = elementeFiltern(d, runden, { art: f.art, fach: f.fach, ungeplant: f.ungeplant }, heute);
  return vor.filter((r) => {
    if (f.favoriten && !r.favorit) return false;
    const eigene = (r.schlagwoerter ?? []).map(schluessel);
    if (!gewaehlt.every((g) => eigene.includes(g))) return false;
    if (!q) return true;
    return r.titel.toLocaleLowerCase('de').includes(q) || r.folien.some((x) => x.text.toLocaleLowerCase('de').includes(q)) || eigene.some((w) => w.includes(q));
  });
}

/** Favorit setzen oder abnehmen. Gespeichert wird nur `true`; die Zeit der letzten Änderung bleibt unberührt (die Reihenfolge der Sammlung springt nicht). */
export function mitFavorit(r: MitRunde, an: boolean): MitRunde {
  const { favorit: _alt, ...rest } = r;
  return an ? { ...rest, favorit: true } : rest;
}

/** Schlagwörter setzen (bereinigt). Leere Liste entfernt das Feld ganz. Die Zeit der letzten Änderung bleibt unberührt. */
export function mitSchlagwoertern(r: MitRunde, liste: readonly string[]): MitRunde {
  const { schlagwoerter: _alt, ...rest } = r;
  const neu = schlagwoerterBereinigen(liste);
  return neu.length ? { ...rest, schlagwoerter: neu } : rest;
}

/** Kopie einer Aktivität: übernimmt Schlagwörter, aber weder Favorit noch Einsatzverlauf. */
export function kopieVon(r: MitRunde, id: string, jetzt = new Date().toISOString()): MitRunde {
  const k: MitRunde = { ...structuredClone(r), id, titel: `${r.titel} (Kopie)`.slice(0, 120), erstellt: jetzt, geaendert: jetzt, gelaufen: undefined };
  delete k.favorit;
  if (!k.schlagwoerter?.length) delete k.schlagwoerter;
  return k;
}

/** Trefferzeile unter dem Filter: „3 von 12 Aktivitäten“ bzw. „12 Aktivitäten“. */
export function trefferText(treffer: number, gesamt: number, aktiv: boolean): string {
  const wort = (n: number) => (n === 1 ? 'Aktivität' : 'Aktivitäten');
  if (!aktiv) return `${gesamt} ${wort(gesamt)}`;
  return treffer === 0 ? `Keine Treffer in ${gesamt} ${wort(gesamt)}` : `${treffer} von ${gesamt} ${wort(gesamt)}`;
}
