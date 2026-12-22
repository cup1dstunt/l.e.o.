// Klassenlisten im Schul-Briefkasten (E265): aus dem LUSD-Export wird eine kleine Datei mit Klasse, Vorname und Nachname.
// Sie entsteht im Browser; der volle Export verlässt den Rechner nicht. Die Datei liegt auf dem Schulserver (LEO_KLASSEN).
import { spaltenErkennen, zeileLesen, FELDER } from './stammdaten.ts';

export const DATEINAME = 'klassen.json';
export type Person = [vorname: string, nachname: string];
export interface Klassendatei { v: 1; stand: string; klassen: { name: string; namen: Person[] }[] }
export interface Ergebnis { datei: Klassendatei; anzahl: number; ohneName: number; ohneKlasse: number; abgegangen: number }

// Komma und Semikolon trennen beim Einfügen Namen (schnellstart.ts), in einem Namen selbst haben sie nichts verloren
const sauber = (s: string) => s.replace(/[,;\s]+/g, ' ').trim().slice(0, 40);
const sortiert = (a: string, b: string) => a.localeCompare(b, 'de', { numeric: true });

export function klassenAus(zeilen: Record<string, string>[], heute: string): Ergebnis | { fehler: string } {
  const z = spaltenErkennen(Object.keys(zeilen[0] ?? {}));
  const fehlt = (['klasse', 'vorname', 'nachname'] as const).filter((f) => !z[f]);
  if (fehlt.length) return { fehler: `In der Datei fehlen diese Spalten: ${fehlt.map((f) => FELDER.find((x) => x.feld === f)!.titel).join(', ')}.` };
  const klassen = new Map<string, Map<string, Person>>();
  let ohneName = 0, ohneKlasse = 0, abgegangen = 0;
  for (const r of zeilen) {
    const p = zeileLesen(r, z);
    const vor = sauber(p.vorname), nach = sauber(p.nachname), klasse = sauber(p.klasse);
    if (p.abgang && p.abgang <= heute) { abgegangen++; continue; } // wie beim Stammdaten-Import (E200)
    if (!vor && !nach) { ohneName++; continue; }
    if (!klasse) { ohneKlasse++; continue; }
    const k = klassen.get(klasse) ?? new Map<string, Person>();
    klassen.set(klasse, k);
    k.set(p.lusd || `${vor} ${nach}`.toLowerCase(), [vor, nach]);
  }
  if (!klassen.size) return { fehler: 'In der Datei steht niemand mit Name und Klasse.' };
  const datei: Klassendatei = {
    v: 1, stand: heute,
    klassen: [...klassen].sort(([a], [b]) => sortiert(a, b)).map(([name, k]) => ({ name, namen: [...k.values()].sort((a, b) => sortiert(a[1], b[1]) || sortiert(a[0], b[0])) }))
  };
  return { datei, anzahl: datei.klassen.reduce((n, k) => n + k.namen.length, 0), ohneName, ohneKlasse, abgegangen };
}

/** Eine Zeile je Person für das Namensfeld: „Nachname, Vorname“, damit Doppelnamen richtig getrennt bleiben. */
export const alsText = (namen: Person[]) => namen.map(([vor, nach]) => (vor && nach ? `${nach}, ${vor}` : vor || nach)).join('\n');
