import { geraeteKey } from './edition.ts';
// Ein-Tipp-Sichtschutz (G15): verschleiert Noten (Notenbuch, Schülerkarte, Auswertung, Halbjahr, Konferenz, Zeugnisliste, Gesprächsblatt, Notenstand-Zettel),
// mit Einstellung sichtschutzMehr (E218) auch Fehlzeiten, Verspätungen und Notizen (Klasse .sensibel-mehr)
// ohne Passwort-Sperre, z. B. wenn jemand neben dem Lehrertisch steht oder der Bildschirm geteilt wird.
const key = 'leo.sichtschutz';
function startwert() {
  if (typeof window === 'undefined') return false;
  try { return sessionStorage.getItem(geraeteKey(key)) === '1'; }
  catch { return true; }
}
export const sichtschutz = $state({ an: startwert() });

export function sichtschutzUmschalten(ziel?: boolean) {
  sichtschutz.an = ziel ?? !sichtschutz.an;
  try { sessionStorage.setItem(geraeteKey(key), sichtschutz.an ? '1' : '0'); }
  catch { /* Bei gesperrtem Speicher startet der nächste Aufruf geschützt. */ }
}
