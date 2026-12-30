import { geraeteKey } from './edition.ts';
/** Gerätespezifische Schrift- und Ansichtsgröße (nur lokal im Gerät, nicht über Geräte abgeglichen) */
export type Groesse = 'normal' | 'gross';
export const GROESSE_SCHLUESSEL = geraeteKey('leo-groesse');

export function groesseLesen(speicher?: Pick<Storage, 'getItem'>): Groesse {
  try {
    const s = speicher ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    return s?.getItem(GROESSE_SCHLUESSEL) === 'gross' ? 'gross' : 'normal';
  } catch {
    return 'normal';
  }
}

export function groesseAnwenden(g: Groesse, wurzel?: HTMLElement): void {
  const el = wurzel ?? (typeof document !== 'undefined' ? document.documentElement : undefined);
  if (!el) return;
  if (g === 'gross') el.dataset.groesse = 'gross';
  else delete el.dataset.groesse;
}

export function groesseSetzen(g: Groesse, speicher?: Pick<Storage, 'setItem' | 'removeItem'>, wurzel?: HTMLElement): Groesse {
  try {
    const s = speicher ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    if (s) {
      if (g === 'gross') s.setItem(GROESSE_SCHLUESSEL, 'gross');
      else s.removeItem(GROESSE_SCHLUESSEL);
    }
  } catch { /* privat */ }
  groesseAnwenden(g, wurzel);
  return g;
}
