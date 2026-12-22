// Die eingefügten Namen als „Anwesende“ für Tafel und Methodenhelfer (B4, E263). Nichts davon wird gespeichert.
import { app } from './speicher.svelte';
import { eingefuegt, gebildet } from './namen.svelte';
import { namenAusText, schnellKurs, schnellstartHolen } from './schnellstart';
import { kurznameIn } from './hilfen';

export function ohneKlasse() {
  const s = schnellstartHolen(app.d!.einstellungen);
  const liste = namenAusText(eingefuegt.text);
  const kn = kurznameIn(liste, app.d!.einstellungen.kurzname);
  const kurs = { ...schnellKurs(s.titel), schueler: liste.map((x) => x.id) };
  return { s, liste, kurs, kurzVon: (id: string) => { const x = liste.find((y) => y.id === id); return x ? kn(x) : '?'; } };
}

/** Geänderte Namen: alte Einteilungen passen nicht mehr (die Kennungen zählen die Zeilen durch). */
export function einteilungVerwerfen() {
  gebildet.gruppen = [];
  const l = app.d?.einstellungen.schnellstart?.lernstoff;
  if (l?.methode) delete l.methode;
}
