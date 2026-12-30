import { geraeteKey } from './edition.ts';
// Fremder Rechner (E143): Wer sich an einem Rechner anmeldet, der nicht der eigene ist (Lehrerzimmer, Vertretungsraum),
// lässt beim Abmelden nichts zurück. Die Einstellung gilt nur für dieses Gerät und diesen Browser (localStorage),
// sie wird nicht abgeglichen. Aus ist „Sperren“ wie bisher: Daten bleiben verschlüsselt im Gerät.
import { sitzung } from './sitzung.svelte';
import { geraetLeeren, zeige } from './speicher.svelte';
import { dateiModusAn, dateiPruefen, datei } from './dateimodus.svelte';

const MERK = 'leo-fremd';
function gemerkt() {
  try { return localStorage.getItem(geraeteKey(MERK)) === '1'; } catch { return false; }
}

/** an: beim Abmelden alles löschen; warten: ungesendete Änderungen beim letzten Versuch (dann fragt die Leiste nach). */
export const fremd = $state({ an: gemerkt(), warten: 0, laeuft: false });

export function fremdSetzen(an: boolean) {
  fremd.an = an;
  try { if (an) localStorage.setItem(geraeteKey(MERK), '1'); else localStorage.removeItem(geraeteKey(MERK)); } catch { /* privat */ }
}

export const abmeldeText = () => (fremd.an ? 'Abmelden' : 'Sperren');

/** Knopf in Navigation und auf Heute: am fremden Rechner abmelden und löschen, sonst sperren. */
export async function abmelden(ohneDatei = false) {
  // Datei-Modus (E187): erst an die Datei erinnern (Leiste im Layout, kein Dialog)
  if (!ohneDatei && dateiModusAn() && dateiPruefen()) { datei.warnen = 'abmelden'; return; }
  if (!fremd.an) { sitzung.entsperrt = false; return; }
  await loeschenUndAbmelden(false);
}

/** Löscht alles und lädt neu. Liegen noch ungesendete Änderungen, wird nichts gelöscht, außer mit `trotzdem`. */
export async function loeschenUndAbmelden(trotzdem: boolean): Promise<boolean> {
  if (fremd.laeuft) return false;
  fremd.laeuft = true;
  try {
    const r = await geraetLeeren(trotzdem);
    if (!r.ok) {
      fremd.warten = r.warten ?? 0;
      return false;
    }
    fremd.warten = 0;
    sitzung.entsperrt = false;
    datei.verlassenOk = true;
    location.replace('/?abgemeldet=1');
    return true;
  } catch (e) {
    zeige('Löschen fehlgeschlagen: ' + (e as Error).message);
    return false;
  } finally {
    fremd.laeuft = false;
  }
}

/** Sperre nach Inaktivität am fremden Rechner: löschen, wenn alles gesendet ist, sonst nur sperren (Daten bleiben verschlüsselt). */
export async function automatischAbmelden() {
  // Datei-Modus (E187): Steht etwas noch in keiner Datei, nur sperren statt löschen, sonst wäre es weg
  if (dateiModusAn() && dateiPruefen()) { sitzung.entsperrt = false; return; }
  const ok = await loeschenUndAbmelden(false);
  if (!ok) { fremd.warten = 0; sitzung.entsperrt = false; }
}
