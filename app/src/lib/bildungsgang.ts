// Bildungsgang und Bewertungsschema je Klasse und Fach (E213).
// L.E.O. speichert das Schema am Kurs (Klasse + Fach). KA-Klassen (Kaufmännische Assistenz mit Fachhochschulreife) sind
// Doppelqualifikationsklassen: Die Halbjahresnote ist dort in jedem Fach eine Note 1–6 (KA-Notentabelle, Bildungsgang A).
// Die Einzelleistungen bewertet die Lehrkraft nach eigener Wahl je Klasse: in Notenpunkten 0–15 (Profil FOS, gerechnet
// wie die FOS, am Ende Vorschlag als Note 1–6 mit Tendenz) oder in Noten 1–6 (Lernfelder: OSZ mit Prozentkette,
// FHR-Fächer Deutsch/Englisch/Mathe/WLSK: Profil FHR = Notenschnitt ohne Prozente). Vorbelegung: FHR-Fächer in Punkten,
// Lernfelder OSZ. Die Wahl der Lehrkraft gilt (Kurs.profilFest).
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
  if (istKA(klasse) && kaFosFach(fach)) return 'FOS'; // Punkte 0–15, Halbjahresnote 1–6 (Konstantin 09.12.)
  return 'OSZ';
}

/** Hat die Klasse schon Noten (Zellen mit Wert, Einträge oder festgelegte Endnoten)? Dann wird nichts still umgestellt. */
export function hatNoten(k: Pick<Kurs, 'zellen' | 'endnoten'>): boolean {
  if (Object.keys(k.endnoten ?? {}).length) return true;
  return Object.values(k.zellen ?? {}).some((z) => z && (z.wert !== undefined || z.prozent !== undefined || (z.eintraege?.length ?? 0) > 0));
}

/** KA-Klasse, deren Schema die Lehrkraft noch nicht selbst gewählt hat: Das Notenbuch fragt einmal nach. */
export const kaWahlOffen = (k: Pick<Kurs, 'klasse' | 'profilFest'>) => istKA(k.klasse) && !k.profilFest;

/** Noten 1–6 als Alternative zu Punkten: FHR-Fach als Notenschnitt, sonst OSZ. */
export const kaNotenProfil = (fach: string): Profil => (kaFosFach(fach) ? 'FHR' : 'OSZ');

/**
 * Einmalig beim Laden und beim WebUntis-Abgleich: KA-Klassen ohne Noten und ohne eigene Wahl bekommen still die
 * Vorbelegung. Mit Noten bleibt alles, wie es ist. Gibt true zurück, wenn geändert.
 */
export function kaSchluesselAngleichen(k: Kurs): boolean {
  if (!kaWahlOffen(k) || hatNoten(k)) return false;
  const v = profilVorschlag(k.klasse, k.fach);
  if (v === k.profil) return false;
  k.profil = v;
  return true;
}

/** Wird die Halbjahresnote als Note 1–6 vergeben? Überall außer in reinen FOS-Klassen. */
export const zeugnisInNoten = (k: Pick<Kurs, 'klasse' | 'profil'>) => k.profil !== 'FOS' || istKA(k.klasse);

/** Profil, in dem die Endnote festgelegt wird (Tasten, Grenze): KA mit Punkten → Noten 1–6. */
export const endProfil = (k: Pick<Kurs, 'klasse' | 'profil'>): Profil => (k.profil === 'FOS' && istKA(k.klasse) ? 'OSZ' : k.profil);

/** Notenpunkte je Note (UPZ-Tabelle): Note 1 = 15–13 … Note 6 = 0. */
const STUFEN: [number, number, number][] = [[1, 13, 15], [2, 10, 12], [3, 7, 9], [4, 5, 6], [5, 1, 4], [6, 0, 0]];

/**
 * Punkte → Note mit Tendenz für die pädagogische Entscheidung (KA mit Punkten). `np` ist die gerundete Gesamtpunktzahl,
 * `exakt` der Wert ohne Zwischenrundung. Oben in der Stufe → Tendenz zur besseren Note, unten → zur schlechteren.
 */
export function npTendenz(np: number, exakt?: number | null): { note: number; tendenz: number | null; text: string } {
  const p = Math.max(0, Math.min(15, Math.round(np)));
  const [note, von, bis] = STUFEN.find(([, a, b]) => p >= a && p <= b)!;
  const x = exakt ?? p;
  let tendenz: number | null = null;
  if (bis > von && note > 1 && x >= bis - 0.25) tendenz = note - 1;
  else if (bis > von && note < 6 && x < von + 0.25) tendenz = note + 1;
  const stufe = von === bis ? `${von} P` : `${von}–${bis} P`;
  const lage = tendenz === null ? '' : tendenz < note ? `, oben in der Stufe, Tendenz ${tendenz}` : `, unten in der Stufe, Tendenz ${tendenz}`;
  return { note, tendenz, text: `${p} P = Note ${note} (Stufe ${stufe}${lage})` };
}

/** Kurzer Text für Kopfzeilen und Hinweise, z. B. „KA · Englisch nach FOS“. */
export function schluesselText(k: Pick<Kurs, 'klasse' | 'fach' | 'profil'>): string {
  if (!istKA(k.klasse)) return k.profil;
  return k.profil === 'FOS' ? 'KA · Punkte, Zeugnis 1–6' : k.profil === 'FHR' ? 'KA · Noten (FHR-Fach)' : 'KA · OSZ';
}

/** Name des Schlüssels für Auswahl und Hinweise. */
export const PROFIL_NAME: Record<Profil, string> = {
  FOS: 'Notenpunkte 0–15, Rundung in Stufen wie FOS (UPZ)',
  OSZ: 'Noten 1–6, Prozente wie die UPZ (OSZ)',
  FHR: 'Noten 1–6, Notenschnitt ohne Prozente (FHR-Fach KA)'
};

/** Profil für die Entschuldigungsfrist: richtet sich nach der Schulform, nicht nach der Notenskala. KA wie bisher 14 Tage (E213, Rückfrage offen). */
export const fristProfil = (k: Pick<Kurs, 'klasse' | 'profil'>): Profil => (istKA(k.klasse) ? 'OSZ' : k.profil);
