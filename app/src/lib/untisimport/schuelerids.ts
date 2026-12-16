// Keine Namen oder Kennungen in Fehlermeldungen für den automatischen Abgleich.
import { nameSchluessel } from '../namensnorm.ts';
export function pruefeSchuelerId(id: unknown, gesehen: Set<number>): asserts id is number {
  if (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0)
    throw new Error('Abgleich gestoppt. Eine Schüler-ID fehlt oder ist ungültig. Bitte die Schülerliste prüfen.');
  if (gesehen.has(id))
    throw new Error('Abgleich gestoppt. Eine Schüler-ID kommt mehrfach vor. Bitte die Schülerliste prüfen.');
  gesehen.add(id);
}

type Person = { vorname: string; nachname: string; geburt?: string };
const normName = (s: string) => nameSchluessel(s);
const abweichend = (a: string, b: string) => !!(a && b && normName(a) !== normName(b));

/**
 * Identitätsmerkmale widersprechen sich: Ein bekanntes abweichendes Geburtsdatum oder ein
 * geänderter Name ohne beidseitig gleiches Geburtsdatum. Nur ein einzelner geänderter
 * Namensbestandteil mit gleichem, bekanntem Geburtsdatum ist eine legitime Korrektur.
 */
export const zuordnungWiderspruch = (a: Person, b: Person): boolean => {
  if (a.geburt && b.geburt && a.geburt !== b.geburt) return true;
  const vornameAbweichend = abweichend(a.vorname, b.vorname);
  const nachnameAbweichend = abweichend(a.nachname, b.nachname);
  if (!vornameAbweichend && !nachnameAbweichend) return false;
  if (vornameAbweichend && nachnameAbweichend) return true;
  return !(a.geburt && b.geburt && a.geburt === b.geburt);
};

// Bei einem geänderten Vornamen und nur einem bekannten Geburtstag
// fehlt die Gegenprobe für eine möglicherweise wiedervergebene ID.
export function pruefeZuordnung(a: Person, b: Person): void {
  if (zuordnungWiderspruch(a, b)) {
    throw new Error('Abgleich gestoppt. Widersprüchliche Personendaten zur selben Schüler-ID. Bitte die Zuordnung in WebUntis prüfen.');
  }
}

// Nur als Warnsignal für einen möglichen ID-Wechsel, nie zur automatischen Zuordnung.
export function wechselMerkmale(p: Person): string | undefined {
  const vor = normName(p.vorname);
  const nach = normName(p.nachname);
  return vor && nach && p.geburt ? JSON.stringify([vor, nach, p.geburt]) : undefined;
}
