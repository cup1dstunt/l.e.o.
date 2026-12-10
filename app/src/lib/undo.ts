// Mehrstufiger Rückgängig-Verlauf im Arbeitsspeicher (höchstens MAX_UNDO Einträge).
// Sicherung gegen stilles Überschreiben: Jede gespeicherte Änderung (auch ohne Rückgängig, auch vom Abgleich)
// zählt den Änderungszähler hoch. Ein Schritt wird nur zurückgenommen, wenn seitdem nichts anderes geändert wurde.
// Lag zwischen zwei Schritten eine fremde Änderung, ist die Kette dort gerissen und ältere Schritte fallen weg.
export interface UndoEintrag {
  text: string;
  rueck: () => void;
  /** Stand des Änderungszählers direkt nach diesem Schritt */
  z: number;
}
export interface UndoStand {
  verlauf: UndoEintrag[];
  /** Änderungszähler: steigt bei jedem Speichern und bei jeder Übernahme vom Abgleich */
  z: number;
}

export const MAX_UNDO = 15;

/** Eine Änderung ist passiert (Speichern, Abgleich). */
export function undoAenderung(s: UndoStand) {
  s.z++;
}

/** Alles vergessen (Sperren, Daten einspielen). */
export function undoLeeren(s: UndoStand) {
  s.verlauf.length = 0;
}

/** Schritt merken; aufrufen, nachdem der Schritt gespeichert wurde. Der Schritt selbst darf einmal speichern. */
export function undoMerken(s: UndoStand, text: string, rueck: () => void, max = MAX_UNDO) {
  const vorher = s.verlauf[s.verlauf.length - 1];
  if (vorher && s.z - vorher.z > 1) undoLeeren(s); // dazwischen wurde etwas ohne Rückgängig geändert
  s.verlauf.push({ text, rueck, z: s.z });
  while (s.verlauf.length > max) s.verlauf.shift();
}

function zuruecknehmen(s: UndoStand, e: UndoEintrag) {
  e.rueck();
  // Jetzt gilt wieder der Stand nach dem vorigen Schritt; die Kette war beim Merken geprüft.
  const neu = s.verlauf[s.verlauf.length - 1];
  if (neu) neu.z = s.z;
}

/** Strg+Z: letzten Schritt zurücknehmen. „veraltet“, wenn seitdem etwas anderes geändert wurde (dann bleibt alles, wie es ist). */
export function undoAusfuehren(s: UndoStand): UndoEintrag | 'veraltet' | undefined {
  const e = s.verlauf[s.verlauf.length - 1];
  if (!e) return undefined;
  if (e.z !== s.z) { undoLeeren(s); return 'veraltet'; }
  s.verlauf.pop();
  zuruecknehmen(s, e);
  return e;
}

/** „Rückgängig“ in der Hinweisleiste: nimmt genau den angezeigten Schritt zurück (wie bisher, innerhalb von 5 Sekunden). */
export function undoPerHinweis(s: UndoStand, rueck: () => void) {
  const e = s.verlauf[s.verlauf.length - 1];
  if (e && e.rueck === rueck && e.z === s.z) {
    s.verlauf.pop();
    zuruecknehmen(s, e);
    return;
  }
  rueck();
  undoLeeren(s); // ältere Schritte passen nicht mehr sicher dazu
}
