import type { Daten } from './typen.ts';

/** Kennungen der Beispielklassen auch für die Testkurserkennung ohne Generator. */
export const BEISPIEL_KURSE = ['k-fos', 'k-osz'];

export function leereDaten(eingerichtet: boolean): Daten {
  return {
    version: 1, schueler: [], kurse: [], mitarbeit: [], fehlzeiten: [], verspaetungen: [],
    notizen: [], nachschreiben: [], termine: [], material: [], stundenplan: [],
    einstellungen: { navigation: 'links', theme: 'system', stundenendeHinweis: true, liveAnsicht: 'sitzplan', liveSitzplanStandard: true, sperreMinuten: 15, eingerichtet }
  };
}
