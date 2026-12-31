import { StundenSitzung } from './stundendatei.ts';

// Nur im Live-Fenster. Keine Verknüpfung mit der Sammlung oder dem Datentresor.
export const stundenSitzung = new StundenSitzung();

// Beim Seitenwechsel bleibt der Ablauf an genau diese geöffnete Datei gebunden.
// Nach Schließen und Sperren hält die Map keine Stunde am Leben.
import type { Stunde } from './stundendatei.ts';
import type { Begleitung } from './liveAblauf.ts';
export const begleitungen = new WeakMap<Stunde, Begleitung>();
