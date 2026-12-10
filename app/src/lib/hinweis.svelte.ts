// Hinweisleiste unten und Rückgängig-Verlauf (aus speicher.svelte.ts ausgelagert, EF11).
// Seiten importieren zeige/hinweis weiter aus $lib/speicher.svelte; dort wird alles weitergereicht.
import { undoMerken, undoAusfuehren, undoPerHinweis, undoAenderung, undoLeeren, type UndoStand } from './undo.ts';

// Hinweisleiste unten mit „Rückgängig“ (DESIGN 1.5: nichts unterbricht) und mehrstufigem Verlauf (Strg+Z)
export const hinweis = $state<{ text: string; rueck?: () => void; n: number }>({ text: '', n: 0 });
// Kein $state: der Verlauf wird nirgends angezeigt, und die Rückgängig-Funktionen sollen keine Proxys werden.
const undo: UndoStand = { verlauf: [], z: 0 };
/** Für den Rückgängig-Knopf: wie viele Schritte gehen gerade sicher zurück, und welcher ist der nächste. */
export const undoVerlauf = $state<{ n: number; text: string }>({ n: 0, text: '' });
function undoZeigen() {
  const oben = undo.verlauf[undo.verlauf.length - 1];
  const n = oben && oben.z === undo.z ? undo.verlauf.length : 0;
  if (undoVerlauf.n !== n) undoVerlauf.n = n;
  const text = n ? oben.text : '';
  if (undoVerlauf.text !== text) undoVerlauf.text = text;
}
/** Jede gespeicherte Änderung (auch vom Abgleich) zählt mit, damit Strg+Z nichts Neueres überschreibt (E217). */
export function undoAenderungMelden() {
  undoAenderung(undo);
  undoZeigen();
}
/** Verlauf vergessen (Sperren, Daten einspielen). */
export function undoVergessen() {
  undoLeeren(undo);
  undoZeigen();
}
let hz: ReturnType<typeof setTimeout> | undefined;
export function zeige(text: string, rueck?: () => void) {
  // Erst nach dem laufenden Klick merken: manche Stellen speichern nach zeige(), der Zähler soll den Schritt enthalten.
  if (rueck) queueMicrotask(() => { undoMerken(undo, text, rueck); undoZeigen(); });
  hinweis.text = text;
  hinweis.rueck = rueck;
  hinweis.n++;
  clearTimeout(hz);
  hz = setTimeout(() => (hinweis.text = ''), 5000);
}
export function hinweisRueckgaengig() {
  const fn = hinweis.rueck;
  if (!fn) return;
  hinweis.text = '';
  hinweis.rueck = undefined;
  undoPerHinweis(undo, fn);
  undoZeigen();
}
export function rueckgaengig(): boolean {
  const eintrag = undoAusfuehren(undo);
  undoZeigen();
  if (!eintrag) return false;
  hinweis.rueck = undefined;
  zeige(eintrag === 'veraltet' ? 'Nicht rückgängig gemacht: Seitdem wurde etwas anderes geändert.' : `Rückgängig: ${eintrag.text}`);
  return true;
}
