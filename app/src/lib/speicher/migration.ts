// Ältere Daten auf den aktuellen Stand bringen (aus speicher.svelte.ts ausgelagert, EF11).
// Neue Felder eines Moduls hier mit ??= vorbelegen.
import type { Daten, Kurs } from '../typen.ts';
import { ausVorlage, alleUmstellen } from '../sitzplan.ts';
import { rasterTexteUmstellen } from '../raster.ts';
import { bausteineUmstellen } from '../bausteine.ts';
import { kaSchluesselAngleichen } from '../bildungsgang.ts';
import { vorlagenUmziehen } from '../mitvorbereiten.ts';

/** Ältere Sicherungen (0.4) auf den aktuellen Stand bringen. */
export function migrieren(d: Daten): Daten {
  d.verspaetungen ??= [];
  d.nachschreiben ??= [];
  d.termine ??= [];
  d.material ??= [];
  d.eingang ??= [];
  d.klassenbuch ??= [];
  d.zugaenge ??= [];
  d.einstellungen.liveAnsicht ??= 'sitzplan';
  // Live-Stunde (E175): Sitzplan ist jetzt Standard, einmalig umstellen; danach gilt wieder die eigene Wahl
  if (!d.einstellungen.liveSitzplanStandard) { d.einstellungen.liveAnsicht = 'sitzplan'; d.einstellungen.liveSitzplanStandard = true; }
  d.einstellungen.sperreMinuten ??= 15;
  vorlagenUmziehen(d.einstellungen); // gemerkte Fragen werden Fragenfolgen (E229), feste Ids: auf zwei Geräten nicht doppelt
  d.einstellungen.eingerichtet ??= true; // vorhandene Daten aus der Zeit vor dem Einrichtungsassistenten
  rasterTexteUmstellen(d.einstellungen.raster); // Kopien alter Vorlagen: Lehrkrafttext ohne Ich-Form (E127)
  bausteineUmstellen(d.einstellungen.bausteine); // „macht in der Gruppe kaum mit“ → „lenkt andere ab“ (E152)
  for (const k of d.kurse) kursMigrieren(k);
  alleUmstellen(d); // Sitzpläne: jedes Feld ein freier Platz, Leerspalten werden Gänge (E162)
  return d;
}
export function kursMigrieren(k: Kurs) {
  k.gewichte.klausuren = 0.5;
  k.gewichte.sonstige = 0.5;
  if (!k.sitzplan) k.sitzplan = ausVorlage('reihen');
  kaSchluesselAngleichen(k); // KA-Klassen ohne Noten: Englisch, Deutsch, Mathe, WLSK nach FOS (E213)
}
