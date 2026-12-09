// Einzelleistungen (E175): einzelne Noten für einzelne Schüler, z. B. eine Abfrage in der Live-Stunde, ohne für jeden
// Eintrag eine neue Spalte im Notenbuch zu öffnen. Alle landen in einer Sammelspalte unter Tests/Sonstiges; die Zelle
// hält den Schnitt (FOS Punkte, OSZ Prozent wie die UPZ, E154), damit die Rechnung unverändert bleibt.
// Wer keinen Eintrag hat, bleibt leer und zählt nicht mit.
import type { Kurs, Leistung, Zelle, EinzelEintrag, Profil } from './typen.ts';
import { zellSchluessel, OSZ_MITTE, prozentZuOszNote } from './rechnen.ts';

export const EINZEL_NAME = 'Einzelleistungen';
export const EINZEL_ARTEN = ['Abfrage', 'Kurzvortrag', 'Mitschrift', 'Test nachgeschrieben'];

export function einzelSpalte(kurs: Kurs): Leistung | undefined {
  return kurs.leistungen.find((l) => l.sammel);
}

/** Sammelspalte holen, beim ersten Eintrag anlegen (Tests/Sonstiges, Gewicht 1). */
export function einzelSpalteAnlegen(kurs: Kurs, id: string): Leistung {
  const da = einzelSpalte(kurs);
  if (da) return da;
  const l: Leistung = { id, name: EINZEL_NAME, gruppe: 'sl', art: 'Einzelleistung', gewicht: 1, sammel: true };
  kurs.leistungen.push(l);
  return l;
}

/** Schnitt der Einträge in die Zelle schreiben. FOS: Punkte, FHR: Notenschnitt (je zwei Nachkommastellen), OSZ: Prozent abgerundet + Note. */
export function einzelRechnen(profil: Profil, z: Zelle): void {
  const e = z.eintraege ?? [];
  delete z.wert; delete z.prozent;
  if (!e.length) return;
  if (profil === 'FOS' || profil === 'FHR') {
    z.wert = Math.round((e.reduce((s, x) => s + x.wert, 0) / e.length) * 100) / 100;
  } else {
    const p = Math.floor(e.reduce((s, x) => s + (OSZ_MITTE[x.wert] ?? 0), 0) / e.length + 1e-9);
    z.prozent = p;
    z.wert = prozentZuOszNote(p);
  }
}

/** Einen Eintrag dazu. Gibt eine Rücknahme zurück (für „Rückgängig“). */
export function einzelDazu(kurs: Kurs, sid: string, eintrag: EinzelEintrag, spaltenId: string): () => void {
  const l = einzelSpalteAnlegen(kurs, spaltenId);
  const key = zellSchluessel(l.id, sid);
  const z = (kurs.zellen[key] ??= {});
  (z.eintraege ??= []).push(eintrag);
  einzelRechnen(kurs.profil, z);
  return () => einzelWeg(kurs, sid, eintrag.id);
}

export function einzelWeg(kurs: Kurs, sid: string, eintragId: string): void {
  const l = einzelSpalte(kurs);
  if (!l) return;
  const key = zellSchluessel(l.id, sid);
  const z = kurs.zellen[key];
  if (!z?.eintraege) return;
  z.eintraege = z.eintraege.filter((x) => x.id !== eintragId);
  if (!z.eintraege.length) delete z.eintraege;
  einzelRechnen(kurs.profil, z);
  if (!Object.keys(z).length) delete kurs.zellen[key];
}

export function einzelVon(kurs: Kurs, sid: string): EinzelEintrag[] {
  const l = einzelSpalte(kurs);
  return l ? kurs.zellen[zellSchluessel(l.id, sid)]?.eintraege ?? [] : [];
}
