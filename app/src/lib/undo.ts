// Mehrstufiger Rückgängig-Verlauf im Arbeitsspeicher (höchstens MAX_UNDO Einträge).
export interface UndoEintrag {
  text: string;
  rueck: () => void;
}

export const MAX_UNDO = 15;

export function undoMerken(verlauf: UndoEintrag[], text: string, rueck: () => void, max = MAX_UNDO) {
  verlauf.push({ text, rueck });
  while (verlauf.length > max) verlauf.shift();
}

export function undoAusfuehren(verlauf: UndoEintrag[]): UndoEintrag | undefined {
  const eintrag = verlauf.pop();
  if (!eintrag) return undefined;
  eintrag.rueck();
  return eintrag;
}

export function undoEntfernen(verlauf: UndoEintrag[], rueck: () => void) {
  for (let i = verlauf.length - 1; i >= 0; i--) {
    if (verlauf[i].rueck === rueck) {
      verlauf.splice(i, 1);
      return true;
    }
  }
  return false;
}
