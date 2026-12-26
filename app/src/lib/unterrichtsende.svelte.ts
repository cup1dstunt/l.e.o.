// „Unterricht beenden“ auf dem Start von Leo Live (E318): schließt die Runde und entfernt, was nur zu dieser Stunde gehört.
// Bleibt: Sammlung, Schulcode, Einstellungen und geplante Methoden. Am fremden Rechner (E143) meldet der Aufrufer zusätzlich ab.
import { app, speichern, sofortSichern } from './speicher.svelte';
import { undoVergessen } from './hinweis.svelte';
import { mitBeenden, mitLauf } from './mitlauf.svelte';
import { eingefuegt, gebildet } from './namen.svelte';
import type { MitRaum } from './typen';

/** Gibt es etwas, das man vor dem Beenden als PDF sichern könnte? */
export const hatErgebnisse = (raum: MitRaum | undefined) => !!raum?.fragen.some((f) => f.antworten.length > 0);

/** Wartet höchstens `ms` auf den Briefkasten. Danach gilt er als nicht erreichbar, damit das Beenden nie hängt. */
const hoechstens = (p: Promise<unknown>, ms: number) => Promise.race([p, new Promise((_, nein) => setTimeout(() => nein(new Error('Zeit abgelaufen')), ms))]);

/** true: auch auf dem Server ist die Runde weg. false: nicht erreichbar, dort räumt der Briefkasten nach 4 Stunden selbst auf. */
export async function unterrichtBeenden(ms = 8000): Promise<boolean> {
  const s = app.d?.einstellungen.schnellstart;
  const raum = s?.lernstoff.mitmachen;
  let server = true;
  if (raum && !raum.beendet) {
    try { await hoechstens(mitBeenden(raum), ms); } catch { server = false; }
  }
  if (s) {
    delete s.lernstoff.mitmachen;
    delete s.lernstoff.methode;
    s.titel = '';
  }
  eingefuegt.text = '';
  gebildet.gruppen = [];
  mitLauf.fehler = '';
  mitLauf.weg = false;
  mitLauf.dabei = 0;
  mitLauf.belegt = [];
  speichern();
  undoVergessen(); // Strg+Z soll nichts aus der beendeten Stunde zurückholen
  await sofortSichern();
  return server;
}
