// Bildungsgang und Notenschlüssel je Klasse und Fach (E212).
// L.E.O. speichert den Schlüssel am Kurs (Klasse + Fach), nicht an der Klasse allein. Das reicht für die
// Doppelqualifikation: KA-Klassen (Kaufmännische Assistenz mit Fachhochschulreife) werden in den Lernfeldern nach dem
// OSZ-Schlüssel bewertet (Prozentkette wie die UPZ), in den FHR-Fächern Deutsch, Englisch, Mathe (und WLSK) mit
// Noten 1–6 nach FOS-Art: Notenschnitt ohne Prozente, wie die KA-Notentabelle (Profil „FHR“). Die Schul-Excel der KA
// (Bildungsgang A) nimmt in allen Fächern nur Noten 1–6; Punkte gibt es erst in der FHR-Prüfung. Hier steht nur die Vorbelegung;
// die Lehrkraft kann den Schlüssel je Klasse im Notenbuch umstellen (dann gilt ihre Wahl, Kurs.profilFest).
import type { Kurs, Profil } from './typen.ts';

/** KA-Klasse (Doppelqualifikation) am Klassennamen erkennen, z. B. „KA25i“, „KA 25m“. */
export const istKA = (klasse: string) => /^\s*KA/i.test(klasse ?? '');

const norm = (s: string) => (s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss').replace(/[^a-z]/g, '');

/** Kürzel und Namen der Fächer, die in KA-Klassen nach FOS-Art bewertet werden (Deutsch, Englisch, Mathe, WLSK). */
const FOS_KURZ = new Set(['d', 'de', 'deu', 'e', 'en', 'eng', 'm', 'ma', 'mat', 'wlsk', 'wiso', 'wsk']);
const FOS_LANG = [/^deutsch/, /^englisch/, /^mathe/, /^wirtschaft(s|slehre)?undsozialkunde/, /^wirtschaftslehresozialkunde/];

/** Ist das Fach in einer KA-Klasse ein FOS-Fach? */
export function kaFosFach(fach: string): boolean {
  const f = norm(fach);
  if (!f) return false;
  return FOS_KURZ.has(f) || FOS_LANG.some((r) => r.test(f));
}

/** Vorgeschlagener Schlüssel für Klasse + Fach: FOS-Klassen FOS, KA-Klassen je Fach, sonst OSZ. */
export function profilVorschlag(klasse: string, fach: string): Profil {
  if (/FOS/i.test(klasse ?? '')) return 'FOS';
  if (istKA(klasse) && kaFosFach(fach)) return 'FHR';
  return 'OSZ';
}

/** Hat die Klasse schon Noten (Zellen mit Wert, Einträge oder festgelegte Endnoten)? Dann wird nichts still umgestellt. */
export function hatNoten(k: Pick<Kurs, 'zellen' | 'endnoten'>): boolean {
  if (Object.keys(k.endnoten ?? {}).length) return true;
  return Object.values(k.zellen ?? {}).some((z) => z && (z.wert !== undefined || z.prozent !== undefined || (z.eintraege?.length ?? 0) > 0));
}

/**
 * Weicht der Schlüssel einer KA-Klasse von der Vorbelegung ab und hat die Lehrkraft ihn nicht selbst gewählt?
 * Gibt den vorgeschlagenen Schlüssel zurück, sonst null. Nur KA, weil dort früher alles als OSZ angelegt wurde.
 */
export function kaVorschlagOffen(k: Pick<Kurs, 'klasse' | 'fach' | 'profil' | 'profilFest'>): Profil | null {
  if (k.profilFest || !istKA(k.klasse)) return null;
  const v = profilVorschlag(k.klasse, k.fach);
  return v === k.profil ? null : v;
}

/**
 * Einmalig beim Laden und beim WebUntis-Abgleich: KA-Klassen ohne Noten bekommen still den passenden Schlüssel.
 * Mit Noten bleibt alles, wie es ist; das Notenbuch zeigt dann einen Hinweis zum Umstellen. Gibt true zurück, wenn geändert.
 */
export function kaSchluesselAngleichen(k: Kurs): boolean {
  const v = kaVorschlagOffen(k);
  if (!v || hatNoten(k)) return false;
  k.profil = v;
  return true;
}

/** Kurzer Text für Kopfzeilen und Hinweise, z. B. „KA · Englisch nach FOS“. */
export function schluesselText(k: Pick<Kurs, 'klasse' | 'fach' | 'profil'>): string {
  if (k.profil === 'FHR') return 'KA · FHR-Fach';
  return istKA(k.klasse) ? `KA · ${k.profil}` : k.profil;
}

/** Name des Schlüssels für Auswahl und Hinweise. */
export const PROFIL_NAME: Record<Profil, string> = {
  FOS: 'FOS: Notenpunkte 0–15, Rundung in Stufen (UPZ)',
  OSZ: 'OSZ: Noten 1–6, Prozente wie die UPZ',
  FHR: 'FHR-Fach (KA): Noten 1–6, Notenschnitt ohne Prozente'
};
