// Freiwillige Begleitung. Nur Laufzeitdaten im Fenster, kein Teil der gespeicherten Runde.
import type { Phase } from './ablauf.ts';

export interface Uhr {
  phase: number;
  restMs: number;
  seit: number | null;
}

export interface Begleitung {
  sichtbar: boolean;
  erledigt: boolean[];
  uhr: Uhr | null;
}

export function anfang(phasen: readonly Phase[]): Begleitung {
  return { sichtbar: false, erledigt: phasen.map(() => false), uhr: null };
}

export function begleitungWechseln(b: Begleitung): Begleitung {
  return { ...b, sichtbar: !b.sichtbar && b.erledigt.length > 0, uhr: null };
}

export function abhaken(b: Begleitung, index: number): Begleitung {
  if (!b.sichtbar || !Number.isInteger(index) || index < 0 || index >= b.erledigt.length) return b;
  return { ...b, erledigt: b.erledigt.map((wert, i) => i === index ? !wert : wert) };
}

// Aus der verstrichenen Zeit rechnen, auch nach einem inaktiven Tab. Der Aufrufer
// liefert für alle Aktionen dieselbe Uhr in Millisekunden. Kein automatischer Wechsel.
export function restMs(uhr: Uhr, jetzt: number): number {
  const vergangen = uhr.seit === null ? 0 : Math.max(0, jetzt - uhr.seit);
  return Math.max(0, uhr.restMs - vergangen);
}

export function timerStarten(b: Begleitung, phasen: readonly Phase[], index: number, jetzt: number): Begleitung {
  if (!b.sichtbar || !Number.isInteger(index) || !phasen[index] || phasen.length !== b.erledigt.length) return b;
  return { ...b, uhr: { phase: index, restMs: phasen[index].min * 60000, seit: jetzt } };
}

export function timerAktion(b: Begleitung, aktion: 'pause' | 'weiter' | 'mehr', jetzt: number): Begleitung {
  const u = b.uhr;
  if (!u || !b.sichtbar) return b;
  const rest = restMs(u, jetzt);
  if (aktion !== 'mehr' && !rest) return b;
  const seit = aktion === 'pause' || (aktion === 'mehr' && u.seit === null) ? null : jetzt;
  return { ...b, uhr: { phase: u.phase, restMs: rest + (aktion === 'mehr' ? 120000 : 0), seit } };
}
