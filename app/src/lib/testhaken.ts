// Testhaken für den Zwei-Geräte-Abgleichtest (EF6, tests/zweigeraete.mjs).
// Nur im Test-Build (VITE_LEO_TESTHAKEN=1, `npm run zweigeraete`) vorhanden. Vite ersetzt die Bedingung beim Bauen,
// im normalen Build fällt der ganze Block weg: die ausgelieferte App hat keinen Haken.
import { app, abgleich, speichern, abgleichen, sofortSichern, neueId, geheimHolen, geheimSetzen } from './speicher.svelte';
import { untisZugangLesen, untisZugangMerken } from './untisauto.svelte';
import { fehltSetzen, daSetzen, verspaetungSetzen, bewerten } from './erfassen';
import { monatsSpalte } from './raster';
import type { Kurs } from './typen';

export function testhakenSetzen() {
  if (import.meta.env.VITE_LEO_TESTHAKEN !== '1') return;
  (window as any).__leo = {
    app, abgleich, speichern, abgleichen, sofortSichern, fehltSetzen, daSetzen, verspaetungSetzen, bewerten,
    geheimHolen, geheimSetzen, untisZugangLesen, untisZugangMerken,
    monatsSpalte: (k: Kurs, m: string) => monatsSpalte(k, m, neueId)
  };
}
