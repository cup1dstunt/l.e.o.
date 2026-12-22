// Gemeinsamer Zustand der Schnellnotiz (D8): Heute öffnet sie mit einem Eintrag aus dem Eingang zum Zuordnen.
// Entwurf (E257): Esc oder ein Tipp daneben schließt nur. Der Text bleibt bis zum Sperren oder Neuladen und kommt über den Knopf wieder.
import { entwurfDazu, type Entwurf, type Ziel } from './schnellnotiz.ts';

export const schnell = $state<{ offen: boolean; text: string; eingangId: string; ziel: Ziel | null; entwurf: Entwurf | null }>({ offen: false, text: '', eingangId: '', ziel: null, entwurf: null });

export function schnellOeffnen(text = '', eingangId = '', ziel: Ziel | null = null) {
  if (schnell.offen) schnellBeiseite(schnell.ziel); // z. B. Strg+K, während noch eine Notiz offen ist
  schnell.text = text;
  schnell.eingangId = eingangId;
  schnell.ziel = ziel;
  schnell.offen = true;
}
/** Knopf „＋ Notiz“: mit dem Entwurf weiterschreiben, falls einer da ist. */
export function schnellKnopf() {
  const e = schnell.entwurf;
  schnell.entwurf = null;
  schnellOeffnen(e?.text, e?.eingangId, e?.ziel ?? null);
}
/** Schließen und verwerfen (×, Abbrechen, nach dem Speichern). */
export function schnellZu() { schnell.offen = false; schnell.text = ''; schnell.eingangId = ''; schnell.ziel = null; }
/** Schließen und als Entwurf behalten (Esc, Tipp daneben). `vorher` = unveränderter Text aus dem Eingang, der braucht keinen Entwurf. */
export function schnellBeiseite(ziel: Ziel | null, vorher = '') {
  schnell.entwurf = entwurfDazu(schnell.entwurf, { text: schnell.text, eingangId: schnell.eingangId, ziel }, vorher);
  schnellZu();
}
/** Beim Sperren: Notizen können Namen enthalten, nichts davon bleibt stehen. */
export function schnellVergessen() { schnellZu(); schnell.entwurf = null; }
