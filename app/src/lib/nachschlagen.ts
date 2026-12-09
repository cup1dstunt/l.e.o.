// EF12: Schnelles Nachschlagen in den großen Listen (Mitarbeit, Fehlzeiten, Verspätungen).
// Mit Ganzjahresdaten (rund 17 000 Smileys, 2 000 Fehlzeiten) bremste das wiederholte Durchsuchen der ganzen Liste
// je Schüler die Seiten auf mehrere Sekunden aus (Notenbuch, Klassen, Woche, Auswertung, Schülerkarte).
//
// Die Ordnung nach Klasse und Person wird einmal gebaut und nur innerhalb derselben Rechenrunde (bis zur nächsten
// Mikroaufgabe) wiederverwendet. Danach wird sie verworfen, sodass jede Änderung beim nächsten Rechnen sicher gilt.
// Zusätzlich prüft jeder Zugriff Länge sowie erstes und letztes Element, falls in derselben Runde etwas dazukam.
// Nur zum Lesen in Anzeigen gedacht; Stellen, die in derselben Runde ändern und wieder suchen (erfassen.ts), suchen direkt.

interface Eintrag { kursId?: string; schuelerId: string }
interface Ordnung { laenge: number; erstes: unknown; letztes: unknown; je: Map<string, unknown[]> }

let runde = new WeakMap<object, Ordnung>();
let geplant = false;
function verwerfenPlanen() {
  if (geplant) return;
  geplant = true;
  queueMicrotask(() => { runde = new WeakMap(); geplant = false; });
}

const LEER: never[] = [];

/** Alle Einträge einer Person in einer Klasse, in der Reihenfolge der Liste. Nicht verändern. */
export function jeSchueler<T extends Eintrag>(liste: T[], kursId: string | undefined, schuelerId: string): readonly T[] {
  const n = liste.length; // liest die Länge, damit Anzeigen bei neuen Einträgen neu rechnen
  let o = runde.get(liste);
  if (!o || o.laenge !== n || o.erstes !== liste[0] || o.letztes !== liste[n - 1]) {
    const je = new Map<string, unknown[]>();
    for (const x of liste) {
      const k = `${x.kursId}|${x.schuelerId}`;
      const l = je.get(k);
      if (l) l.push(x); else je.set(k, [x]);
    }
    o = { laenge: n, erstes: liste[0], letztes: liste[n - 1], je };
    runde.set(liste, o);
    verwerfenPlanen();
  }
  return (o.je.get(`${kursId}|${schuelerId}`) as T[] | undefined) ?? LEER;
}
