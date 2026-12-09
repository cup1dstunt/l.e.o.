// Sortier- und Filterlogik für das Notenbuch (pure Funktionen, unabhängig von Svelte).
import { bestanden, zellSchluessel, zellWert, type Ergebnis } from './rechnen.ts';
import type { Kurs, Leistung, Schueler } from './typen.ts';

export type SortierArt = 'name' | 'gesamt_schlecht' | 'gesamt_gut' | `spalte:${string}`;
export type FilterArt = 'alle' | 'unter_grenze' | 'vorbehalt' | 'fehlend';

export const FILTER_TEXT: Record<FilterArt, string> = {
  alle: 'Alle',
  unter_grenze: 'Unter Grenze',
  vorbehalt: 'Mit Vorbehalt ★',
  fehlend: 'Fehlende Werte'
};

function nachName(a: Schueler, b: Schueler): number {
  return a.nachname.localeCompare(b.nachname, 'de-DE') || a.vorname.localeCompare(b.vorname, 'de-DE');
}

export function schuelerFiltern(
  schueler: Schueler[],
  kurs: Pick<Kurs, 'profil' | 'leistungen' | 'zellen'>,
  ergebnisse: Record<string, Pick<Ergebnis, 'gesamt'>>,
  sichtbareSpalten: Leistung[],
  filter: FilterArt
): Schueler[] {
  if (filter === 'alle') return schueler;
  if (filter === 'unter_grenze') {
    return schueler.filter((s) => {
      const g = ergebnisse[s.id]?.gesamt;
      return g !== null && g !== undefined && !bestanden(kurs.profil, g);
    });
  }
  if (filter === 'vorbehalt') {
    return schueler.filter((s) =>
      kurs.leistungen.some((l) => !!kurs.zellen[zellSchluessel(l.id, s.id)]?.stern?.trim())
    );
  }
  // filter === 'fehlend': mind. eine leere/offene Zelle in den sichtbaren Spalten
  return schueler.filter((s) =>
    sichtbareSpalten.some((l) => {
      const z = kurs.zellen[zellSchluessel(l.id, s.id)];
      return z?.wert === undefined && !z?.status;
    })
  );
}

export function schuelerSortieren(
  schueler: Schueler[],
  kurs: Pick<Kurs, 'profil' | 'zellen'>,
  ergebnisse: Record<string, Pick<Ergebnis, 'gesamt'>>,
  sortierung: SortierArt
): Schueler[] {
  const kopie = [...schueler];
  if (sortierung === 'name') return kopie.sort(nachName);

  const fos = kurs.profil === 'FOS';
  if (sortierung === 'gesamt_schlecht' || sortierung === 'gesamt_gut') {
    const schlechtZuerst = sortierung === 'gesamt_schlecht';
    return kopie.sort((a, b) => {
      const ga = ergebnisse[a.id]?.gesamt ?? null;
      const gb = ergebnisse[b.id]?.gesamt ?? null;
      if (ga === null && gb === null) return nachName(a, b);
      if (ga === null) return 1;
      if (gb === null) return -1;
      if (ga === gb) return nachName(a, b);
      // FOS: kleiner = schlechter; OSZ/FHR: größer = schlechter
      const diff = fos ? ga - gb : gb - ga;
      return (schlechtZuerst ? diff : -diff) || nachName(a, b);
    });
  }

  const spalteId = sortierung.slice('spalte:'.length);
  return kopie.sort((a, b) => {
    const wa = zellWert(kurs.profil, kurs.zellen[zellSchluessel(spalteId, a.id)]);
    const wb = zellWert(kurs.profil, kurs.zellen[zellSchluessel(spalteId, b.id)]);
    if (wa === null && wb === null) return nachName(a, b);
    if (wa === null) return 1;
    if (wb === null) return -1;
    if (wa === wb) return nachName(a, b);
    // Beste Note zuerst (FOS: größer = besser; OSZ/FHR: kleiner = besser)
    return (fos ? wb - wa : wa - wb) || nachName(a, b);
  });
}
