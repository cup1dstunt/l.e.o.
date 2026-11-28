// Abruf der Berliner Schulferien (E130): einmal im Monat im Hintergrund, kein Dialog, Fehler still.
// Erst direkt bei der OpenHolidays API, sonst über den Durchreicher /ferien/ des eigenen Servers (nginx, kein CORS-Problem).
// Es gehen keine persönlichen Daten raus, nur Land, Bundesland und Zeitraum.
import { app, speichern } from './speicher.svelte';
import { abrufAdresse, abrufFaellig, abrufFenster, ausOpenHolidays, OPENHOLIDAYS } from './ferien';

export const ferienAbruf = $state({ laeuft: false, fehler: '' });

async function versuchen(basis: string, von: string, bis: string) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 10_000);
  try {
    const r = await fetch(abrufAdresse(basis, von, bis), { headers: { accept: 'application/json' }, signal: ctl.signal, credentials: 'omit' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const liste = ausOpenHolidays(await r.json());
    if (!liste.length) throw new Error('keine Ferien geliefert');
    return liste;
  } finally { clearTimeout(t); }
}

/** Holt die Ferien, wenn es dran ist (oder `vonHand`). Gibt eine kurze Meldung zurück. */
export async function ferienHolen(vonHand = false): Promise<string> {
  const d = app.d;
  if (!d || ferienAbruf.laeuft) return '';
  const heute = new Date();
  if (!vonHand && !abrufFaellig(d.einstellungen.ferienBerlin, heute)) return '';
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return '';
  const { von, bis } = abrufFenster(heute);
  ferienAbruf.laeuft = true;
  try {
    let liste;
    try { liste = await versuchen(OPENHOLIDAYS, von, bis); }
    catch { liste = await versuchen('/ferien', von, bis); }
    const ziel = app.d;
    if (!ziel) return '';
    ziel.einstellungen.ferienBerlin = { liste, von, bis, abgerufen: new Date().toISOString() };
    speichern();
    ferienAbruf.fehler = '';
    return `${liste.length} Ferienzeiten für Berlin aktualisiert`;
  } catch (e) {
    ferienAbruf.fehler = 'Ferien konnten nicht abgerufen werden, L.E.O. nutzt den eingebauten Stand.';
    return vonHand ? ferienAbruf.fehler : '';
  } finally {
    ferienAbruf.laeuft = false;
  }
}
