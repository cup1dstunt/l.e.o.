// Abgaben mit Frist (I19, Q14): wer hat schon abgegeben, wer fehlt noch. Keine Note.
import type { Abgabe, Kurs } from './typen.ts';

type K = Pick<Kurs, 'id' | 'schueler' | 'abgaben' | 'abgegeben' | 'archiviert' | 'test'>;
export const abgabeSchluessel = (a: Pick<Abgabe, 'id'>, sid: string) => `${a.id}:${sid}`;
export const hatAbgegeben = (k: Pick<Kurs, 'abgegeben'>, a: Pick<Abgabe, 'id'>, sid: string) => !!k.abgegeben?.[abgabeSchluessel(a, sid)];
export const fehlende = (k: Pick<Kurs, 'schueler' | 'abgegeben'>, a: Pick<Abgabe, 'id'>) => k.schueler.filter((sid) => !hatAbgegeben(k, a, sid));

export function abgabeSchalten(k: Pick<Kurs, 'abgegeben'>, a: Pick<Abgabe, 'id'>, sid: string, heute: string) {
  const s = abgabeSchluessel(a, sid);
  k.abgegeben ??= {};
  if (k.abgegeben[s]) delete k.abgegeben[s];
  else k.abgegeben[s] = heute;
}

/** Entfernt eine Abgabe samt Häkchen. Gibt eine Funktion zum Zurückholen zurück. */
export function abgabeEntfernen(k: Pick<Kurs, 'abgaben' | 'abgegeben'>, id: string): () => void {
  const liste = k.abgaben ?? [];
  const i = liste.findIndex((a) => a.id === id);
  if (i < 0) return () => {};
  const [a] = liste.splice(i, 1);
  const haken = Object.entries(k.abgegeben ?? {}).filter(([s]) => s.startsWith(id + ':'));
  for (const [s] of haken) delete k.abgegeben![s];
  return () => {
    (k.abgaben ??= []).splice(i, 0, a);
    for (const [s, t] of haken) (k.abgegeben ??= {})[s] = t;
  };
}

export interface FaelligeAbgabe { kursId: string; id: string; titel: string; frist: string; fehlt: number; von: number }

/** Für Heute: Frist erreicht oder vorbei, nicht abgeschlossen, und es fehlt noch jemand. Älteste zuerst. */
export function faelligeAbgaben(kurse: K[], heute: string): FaelligeAbgabe[] {
  return kurse.filter((k) => !k.archiviert && !k.test).flatMap((k) =>
    (k.abgaben ?? []).filter((a) => !a.fertig && a.frist && a.frist <= heute)
      .map((a) => ({ kursId: k.id, id: a.id, titel: a.titel, frist: a.frist, fehlt: fehlende(k, a).length, von: k.schueler.length }))
      .filter((x) => x.fehlt > 0)
  ).sort((a, b) => a.frist.localeCompare(b.frist));
}
