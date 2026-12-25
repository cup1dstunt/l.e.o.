// Notenbuch für Excel kopieren (I22): eine Zeile je Schüler, Spalten durch Tabulator getrennt.
// Einträge wie im Notenbuch (Zahl, E, UE, offen), dahinter die aktuelle Gesamtnote. Keine Notizen, kein NTA.
import { rechne, zellSchluessel, stufenText } from './rechnen.ts';
import type { Kurs, Schueler, Zelle } from './typen.ts';

const zelle = (z: Zelle | undefined) =>
  !z ? '' : z.status ?? (z.wert !== undefined ? String(z.wert).replace('.', ',') : z.prozent !== undefined ? `${z.prozent} %` : '');
// Namen und Überschriften dürfen die Tabelle nicht zerlegen und in Excel keine Formel werden
const text = (s: string) => {
  const t = s.replace(/[\t\r\n]+/g, ' ').trim();
  return /^[=+\-@]/.test(t) ? `'${t}` : t;
};
const REIHE = { klausuren: 0, mitarbeit: 1, sl: 2 };

export function notenTabelle(kurs: Kurs, schueler: Pick<Schueler, 'id' | 'vorname' | 'nachname'>[]): string {
  const spalten = [...kurs.leistungen].sort((a, b) => REIHE[a.gruppe] - REIHE[b.gruppe]);
  const fos = kurs.profil === 'FOS';
  const kopf = ['Nachname', 'Vorname', ...spalten.map((l) => text(l.name)), 'Gesamtnote'];
  const zeilen = schueler.map((s) => {
    const e = rechne(kurs, s.id);
    const ges = stufenText(e, 'gesamt', fos);
    return [text(s.nachname), text(s.vorname), ...spalten.map((l) => zelle(kurs.zellen[zellSchluessel(l.id, s.id)])), ges === '–' ? '' : ges];
  });
  return [kopf, ...zeilen].map((z) => z.join('\t')).join('\n');
}
