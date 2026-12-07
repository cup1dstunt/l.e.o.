// Namen lernen ohne Fotos (D10, E196): Sitzplan-Quiz. Ein Platz leuchtet, aus drei Namen den richtigen antippen.
// Falsch beantwortete Plätze kommen zwei Fragen später noch einmal, bis jeder Platz einmal richtig war.
// Reine Logik ohne Svelte, damit sie testbar ist. Nichts wird gespeichert, keine Note.

export type Zufall = () => number;

export interface Quiz {
  /** Plätze (Zellennummern) in der Reihenfolge, in der sie noch drankommen; vorne ist der aktuelle */
  offen: number[];
  /** Plätze, die schon richtig waren */
  gekonnt: number[];
  richtig: number;
  falsch: number;
  /** Plätze, bei denen es mindestens einmal falsch war (für „üben“ am Ende) */
  schwer: number[];
}

/** Fisher-Yates mit austauschbarem Zufall */
export function mischen<T>(liste: T[], zufall: Zufall = Math.random): T[] {
  const a = [...liste];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(zufall() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Neues Quiz über alle besetzten Plätze (oder nur die übergebenen, z. B. die schweren der letzten Runde). */
export function quizStarten(belegung: Record<number, string>, nur?: number[], zufall: Zufall = Math.random): Quiz {
  const plaetze = Object.keys(belegung).map(Number).filter((i) => !!belegung[i] && (!nur || nur.includes(i)));
  return { offen: mischen(plaetze, zufall), gekonnt: [], richtig: 0, falsch: 0, schwer: [] };
}

/** Drei Namen zur Wahl (bei kleinen Klassen weniger): der richtige und zwei andere aus der Klasse, gemischt. */
export function auswahl(richtig: string, alle: string[], zufall: Zufall = Math.random, anzahl = 3): string[] {
  const andere = mischen([...new Set(alle)].filter((x) => x !== richtig), zufall).slice(0, anzahl - 1);
  return mischen([richtig, ...andere], zufall);
}

/** Antwort auf den aktuellen Platz. Gibt zurück, ob sie stimmte. Falsch: der Platz kommt zwei Fragen später wieder. */
export function antworten(q: Quiz, belegung: Record<number, string>, sid: string): boolean {
  const platz = q.offen[0];
  if (platz === undefined) return false;
  const ok = belegung[platz] === sid;
  q.offen.shift();
  if (ok) {
    q.richtig++;
    q.gekonnt.push(platz);
  } else {
    q.falsch++;
    if (!q.schwer.includes(platz)) q.schwer.push(platz);
    q.offen.splice(Math.min(2, q.offen.length), 0, platz);
  }
  return ok;
}

export const fertig = (q: Quiz) => q.offen.length === 0;
