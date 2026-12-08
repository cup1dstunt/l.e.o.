// Erfassen in der Live-Stunde: Fehlzeit, Verspätung, mündliche Bewertung. Aus routes/stunde/[id] herausgelöst,
// damit der Zwei-Geräte-Test (tests/zweigeraete.mjs) genau denselben Weg nimmt wie die Seite.
import type { Daten, MitarbeitEintrag, Stufe } from './typen.ts';

/**
 * Feste Kennungen statt Zufall (Zwei-Geräte-Test 08.12.2026): Tragen iPad und PC in derselben Stunde dieselbe Person als
 * fehlend, verspätet oder bewertet ein, entsteht auf beiden Geräten derselbe Datensatz. Der Abgleich nimmt dann die
 * neuere Eingabe, statt beide zu behalten (vorher: doppelte Fehlstunden in der 30-%-Quote, zwei Bewertungen je Stunde).
 */
export const fehlzeitId = (kursId: string, sid: string, datum: string) => `f-${kursId}-${sid}-${datum}`;
export const verspaetungId = (kursId: string, sid: string, datum: string) => `v-${kursId}-${sid}-${datum}`;
export const bewertungId = (kursId: string, sid: string, datum: string) => `m-${kursId}-${sid}-${datum}`;

export const fehltAm = (d: Pick<Daten, 'fehlzeiten'>, kursId: string, sid: string, datum: string) =>
  d.fehlzeiten.find((f) => f.kursId === kursId && f.schuelerId === sid && f.datum === datum);
export const spaetAm = (d: Pick<Daten, 'verspaetungen'>, kursId: string, sid: string, datum: string) =>
  d.verspaetungen.find((v) => v.kursId === kursId && v.schuelerId === sid && v.datum === datum);

/** „fehlt“: Verspätung desselben Tages weg, Fehlzeit eintragen, falls noch keine da ist. */
export function fehltSetzen(d: Pick<Daten, 'fehlzeiten' | 'verspaetungen'>, kursId: string, sid: string, datum: string, stunden: number) {
  const v = spaetAm(d, kursId, sid, datum);
  if (v) d.verspaetungen.splice(d.verspaetungen.indexOf(v), 1);
  if (!fehltAm(d, kursId, sid, datum)) d.fehlzeiten.push({ id: fehlzeitId(kursId, sid, datum), kursId, schuelerId: sid, datum, stunden, status: 'offen' });
}
/** „da“: Fehlzeit und Verspätung dieses Tages weg. */
export function daSetzen(d: Pick<Daten, 'fehlzeiten' | 'verspaetungen'>, kursId: string, sid: string, datum: string) {
  const f = fehltAm(d, kursId, sid, datum);
  if (f) d.fehlzeiten.splice(d.fehlzeiten.indexOf(f), 1);
  const v = spaetAm(d, kursId, sid, datum);
  if (v) d.verspaetungen.splice(d.verspaetungen.indexOf(v), 1);
}
/** Verspätung eintragen (ersetzt Fehlzeit und frühere Verspätung desselben Tages). */
export function verspaetungSetzen(d: Pick<Daten, 'fehlzeiten' | 'verspaetungen'>, kursId: string, sid: string, datum: string, ankunft: string, minuten: number) {
  daSetzen(d, kursId, sid, datum);
  d.verspaetungen.push({ id: verspaetungId(kursId, sid, datum), kursId, schuelerId: sid, datum, ankunft, minuten });
}
/** Mündlich bewerten: gibt es heute schon einen Eintrag, wird er geändert, sonst kommt einer dazu.
 *  Gibt den Eintrag und, falls geändert, die vorige Stufe zurück (für „Rückgängig“). */
export function bewerten(d: Pick<Daten, 'mitarbeit'>, kursId: string, sid: string, datum: string, zeit: string, stufe: Stufe): { e: MitarbeitEintrag; vorher?: Stufe } {
  const alt = d.mitarbeit.filter((e) => e.kursId === kursId && e.schuelerId === sid && e.zeit.slice(0, 10) === datum).at(-1);
  if (alt) { const vorher = alt.stufe; alt.stufe = stufe; return { e: alt, vorher }; }
  const e: MitarbeitEintrag = { id: bewertungId(kursId, sid, datum), kursId, schuelerId: sid, zeit, stufe, bausteine: [] };
  d.mitarbeit.push(e);
  return { e: d.mitarbeit[d.mitarbeit.length - 1] };
}
