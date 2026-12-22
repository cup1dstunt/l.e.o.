// Schnellnotiz (D8, 04.12.2026): ein Gedanke, überall in zwei Tipps festgehalten. L.E.O. schlägt das Ziel vor:
// Schüler, deren Name im Text steht, die Klasse der laufenden oder gerade offenen Stunde, sonst der Eingang auf Heute.
// Ohne Netz und ohne Oberfläche, damit es testbar ist.
import type { Daten, Kurs, Schueler } from './typen.ts';

export type Ziel = { art: 'schueler'; id: string } | { art: 'kurs'; id: string } | { art: 'eingang' };

const klein = (t: string) => t.toLocaleLowerCase('de-DE');
/** Wörter mit Buchstaben inkl. Umlauten und Akzenten, ab drei Zeichen. */
export const woerter = (t: string) => new Set(klein(t).split(/[^\p{L}]+/u).filter((w) => w.length >= 3));

/** Schüler aus eigenen, nicht archivierten Klassen, deren Vor- oder Nachname im Text vorkommt. Volltreffer zuerst. */
export function schuelerImText(d: Pick<Daten, 'schueler' | 'kurse'>, text: string, max = 3): Schueler[] {
  const w = woerter(text);
  if (!w.size) return [];
  const eigene = new Set(d.kurse.filter((k) => !k.archiviert).flatMap((k) => k.schueler));
  const treffer: { s: Schueler; p: number }[] = [];
  for (const s of d.schueler) {
    if (!eigene.has(s.id)) continue;
    const vn = klein(s.vorname), nn = klein(s.nachname);
    const p = (w.has(vn) ? 1 : 0) + (w.has(nn) ? 2 : 0);
    if (p) treffer.push({ s, p });
  }
  return treffer.sort((a, b) => b.p - a.p || a.s.nachname.localeCompare(b.s.nachname, 'de')).slice(0, max).map((t) => t.s);
}

/** Klasse aus der aktuellen Adresse (Notenbuch, Stunde, Sitzplan …) oder Schülerkarte (?kurs=). */
export function kursAusPfad(pfad: string, such: URLSearchParams, kurse: Pick<Kurs, 'id'>[]): string | undefined {
  const m = /^\/(kurs|stunde|sitzplan|muendlich|anwesenheit|planung|gruppenarbeit|auswertung|notenstand|kannliste|vertretung)\/([^/]+)/.exec(pfad);
  const id = m?.[2] ?? such.get('kurs') ?? undefined;
  return id && kurse.some((k) => k.id === id) ? id : undefined;
}

/** Vorgeschlagenes Ziel: genau ein Schüler im Text, sonst Schüler der offenen Schülerkarte, sonst Eingang. */
export function vorschlag(treffer: Schueler[], schuelerSeite?: string): Ziel {
  if (treffer.length === 1) return { art: 'schueler', id: treffer[0].id };
  if (schuelerSeite && !treffer.length) return { art: 'schueler', id: schuelerSeite };
  return { art: 'eingang' };
}

/** Beiseitegelegte Schnellnotiz (E257): Text, dazu der Eintrag aus dem Eingang und das von Hand gewählte Ziel. */
export interface Entwurf { text: string; eingangId: string; ziel: Ziel | null }

/**
 * Neuer Entwurf beim Schließen ohne Speichern. Leerer oder unveränderter Text legt nichts an, ein älterer Entwurf bleibt dann.
 * Liegt schon einer da, wird der neue Text angehängt, damit keiner verloren geht; Ziel und Eingang gelten nur, wenn beide gleich sind.
 */
export function entwurfDazu(alt: Entwurf | null, neu: Entwurf, vorher = ''): Entwurf | null {
  if (!neu.text.trim() || neu.text === vorher) return alt;
  if (!alt) return neu;
  return {
    text: `${alt.text.trimEnd()}\n${neu.text}`,
    eingangId: alt.eingangId === neu.eingangId ? alt.eingangId : '',
    ziel: JSON.stringify(alt.ziel) === JSON.stringify(neu.ziel) ? alt.ziel : null
  };
}
