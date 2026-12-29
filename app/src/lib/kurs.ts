// Neue, leere Klasse für Tabellenimport und Schnellstart-Raum (ohne WebUntis).
import type { Kurs, Profil } from './typen.ts';
import { ausVorlage } from './sitzplan.ts';

/** Neue, leere Klasse für den Import (ohne WebUntis). Der Sitzplan wird beim Übernehmen gefüllt. */
export function kursAnlegen(id: string, a: { name: string; fach: string; klasse: string; profil: Profil }): Kurs {
  return {
    id, name: a.name, fach: a.fach, klasse: a.klasse, raum: '', profil: a.profil, schueler: [], leistungen: [],
    gewichte: { klausuren: 0.5, sonstige: 0.5, mitarbeit: 0.6, sl: 0.4 },
    zellen: {}, endnoten: {}, stundenGehalten: 0, lernstoff: {}, uebergang: null, sitzplan: ausVorlage('reihen')
  };
}
