// Schreibtrainer (P36, E283): Aufgabe für die Schülerseite /schreiben/. Die Aufgabe steht komplett im Link hinter #,
// nichts geht an einen Server, die Texte bleiben auf dem Handy. Reine Funktionen (tests/schreibaufgabe.test.ts).

export type SchreibArt = 'pee' | 'outline';
export interface Schreibaufgabe {
  id: string;
  art: SchreibArt;
  titel: string;
  these?: string; // pee: Aussage, zu der argumentiert wird
  aspekte?: string[]; // outline: wonach die Aufgabe fragt, z. B. „reasons“
  woerter?: number; // outline: Wortgrenze
  geaendert: string;
}

export const LIMITS = [120, 130, 140];

export function aufgabeFehler(a: Schreibaufgabe): string | null {
  if (!a.titel.trim()) return 'Gib der Aufgabe einen Titel.';
  if (a.art === 'pee') return a.these?.trim() ? null : 'Trag die These oder Frage ein.';
  const n = (a.aspekte ?? []).filter((x) => x.trim()).length;
  return n >= 1 && n <= 3 ? null : 'Trag ein bis drei Aspekte ein, nach denen die Aufgabe fragt.';
}

/** Nur was die Schülerseite braucht, ohne Id und Datum. */
export function fuersHandy(a: Schreibaufgabe) {
  return a.art === 'pee'
    ? { a: 'pee', t: a.titel.trim().slice(0, 80), th: (a.these ?? '').trim().slice(0, 300) }
    : { a: 'outline', t: a.titel.trim().slice(0, 80), as: (a.aspekte ?? []).map((x) => x.trim().slice(0, 60)).filter(Boolean).slice(0, 3), w: a.woerter ?? 140 };
}

/** base64url von UTF-8, passend zum Lesen in static/schreiben/index.html. */
export function verpacken(a: Schreibaufgabe): string {
  const bytes = new TextEncoder().encode(JSON.stringify(fuersHandy(a)));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export const schreibLink = (basis: string, a: Schreibaufgabe) => `${basis}/schreiben/#${verpacken(a)}`;
