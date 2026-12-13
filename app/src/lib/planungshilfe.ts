// Planungshilfen (Phase 5, P20, P21, E160): Tätigkeitsbereiche nach der kognitiven Landkarte und Methoden bzw.
// Arbeitstechniken je Block. Angelehnt an das MEDIAN-Methodenhandbuch der Schule, Texte selbst formuliert, nur Anregung.
// Reine Funktionen, getestet in tests/planungshilfe.test.ts.
import type { Lernstoff, MethodenPlan } from './typen.ts';

export interface Taetigkeit { id: string; name: string; frage: string; beispiele: string }

/** Fünf Tätigkeitsbereiche: Aufgaben einer Reihe sollen nicht nur aus einem Bereich kommen. */
export const TAETIGKEITEN: Taetigkeit[] = [
  { id: 'ordnen', name: 'Ordnen', frage: 'Wie hängt das zusammen?', beispiele: 'Begriffe sammeln und sortieren, Regeln finden, Mindmap oder Lernplakat, Modell bauen' },
  { id: 'erkunden', name: 'Erkunden', frage: 'Wie funktioniert es, worum geht es?', beispiele: 'Fragen stellen und recherchieren, Quellen erschließen, ausprobieren, Erkundung oder Betriebsbesuch' },
  { id: 'argumentieren', name: 'Argumentieren', frage: 'Was spricht dafür, was dagegen?', beispiele: 'begründen, Pro und Contra, Thesen vertreten, in Rollen debattieren' },
  { id: 'urteilen', name: 'Urteilen', frage: 'Was halte ich davon, und warum?', beispiele: 'Positionen vergleichen und prüfen, Kriterien entwickeln, sich begründet entscheiden, Feedback geben' },
  { id: 'imaginieren', name: 'Imaginieren', frage: 'Wie könnte es anders sein?', beispiele: 'Perspektive wechseln, Neues erfinden, Bekanntes verfremden, gestalterisch arbeiten' }
];

export interface Methode { id: string; name: string; art: 'methode' | 'technik'; kurz: string }

/** Methoden (Sozialform, Ablauf) und Arbeitstechniken (was die Schüler dabei üben). */
export const METHODEN: Methode[] = [
  { id: 'gruppenpuzzle', name: 'Gruppenpuzzle', art: 'methode', kurz: 'Stammgruppen teilen Teilthemen auf, Expertengruppen erarbeiten sie, zurück in der Stammgruppe erklärt jeder seinen Teil.' },
  { id: 'placemat', name: 'Placemat', art: 'methode', kurz: 'Erst allein ins eigene Feld schreiben, dann in der Gruppe vergleichen und das Gemeinsame in die Mitte.' },
  { id: 'lerntempoduett', name: 'Lerntempoduett', art: 'methode', kurz: 'Allein arbeiten, wer fertig ist, sucht sich jemanden mit gleichem Stand zum Austausch.' },
  { id: 'stationen', name: 'Stationenlernen', art: 'methode', kurz: 'Aufgaben an Stationen, Pflicht und Wahl, mit Laufzettel in eigener Reihenfolge.' },
  { id: 'lerntheke', name: 'Lerntheke', art: 'methode', kurz: 'Material auf verschiedenen Niveaus liegt bereit, jeder wählt passend zum eigenen Stand.' },
  { id: 'think-pair-share', name: 'Denken, Austauschen, Vorstellen', art: 'methode', kurz: 'Allein nachdenken, zu zweit abgleichen, dann in der Klasse vorstellen.' },
  { id: 'rollen', name: 'Gruppenarbeit mit Rollen', art: 'methode', kurz: 'Feste Rollen wie Zeitwächter, Schreiber, Sprecher, Materialchef; Rollen wechseln.' },
  { id: 'kartenabfrage', name: 'Kartenabfrage', art: 'methode', kurz: 'Ideen auf Karten, an der Wand clustern und gewichten.' },
  { id: 'kanban', name: 'Kanban-Board', art: 'technik', kurz: 'Aufgaben als Karten in „zu tun“, „in Arbeit“, „fertig“; hilft Gruppen bei längeren Aufgaben.' },
  { id: 'texterschliessung', name: 'Texte erschließen', art: 'technik', kurz: 'Überfliegen, Fragen stellen, gründlich lesen, markieren, in eigenen Worten zusammenfassen.' },
  { id: 'mindmap', name: 'Mindmap oder Concept-Map', art: 'technik', kurz: 'Begriffe um ein Thema anordnen und Beziehungen beschriften.' },
  { id: 'urteilen', name: 'Kriteriengeleitet urteilen', art: 'technik', kurz: 'Kriterien festlegen, Möglichkeiten danach prüfen, Urteil begründen.' },
  { id: 'infografik', name: 'Infografiken lesen', art: 'technik', kurz: 'Quelle, Aussage und Darstellung prüfen, die Kernaussage in einem Satz.' },
  { id: 'operatoren', name: 'Mit Operatoren arbeiten', art: 'technik', kurz: 'Klären, was „erläutern“, „beurteilen“ usw. verlangen, und die Antwort danach bauen.' },
  { id: 'ki', name: 'KI gezielt nutzen', art: 'technik', kurz: 'Gute Prompts schreiben, Antworten prüfen, Herkunft angeben.' },
  { id: 'zitieren', name: 'Richtig zitieren', art: 'technik', kurz: 'Quellen angeben, wörtlich und sinngemäß zitieren.' }
];

export const taetigkeitName = (id: string) => TAETIGKEITEN.find((t) => t.id === id)?.name ?? id;
/** Name einer Methode; eigene Einträge (ohne passende id) stehen als Text drin. */
export const methodeName = (id: string) => METHODEN.find((m) => m.id === id)?.name ?? id;

export const PLANMETHODEN = [
  { id: 'gruppenpuzzle', feld: 'Expertenthemen', beispiel: 'Tourism and jobs\nEnvironmental costs\nLocal residents' },
  { id: 'stationen', feld: 'Stationen', beispiel: 'Vocabulary · 5 Min.\nReading · 10 Min.\nChallenge · 5 Min. *' },
  { id: 'rollen', feld: 'Rollen', beispiel: 'Moderation\nZeitkontrolle\nProtokoll\nPräsentation' }
] as const;
export type PlanMethode = (typeof PLANMETHODEN)[number]['id'];

export function methodenFeld(l: Lernstoff, id: PlanMethode, feld: keyof MethodenPlan, wert: string) {
  if (!l.methoden?.includes(id)) return;
  const plan = { ...l.methodenPlan?.[id] };
  if (wert) plan[feld] = wert; else delete plan[feld];
  l.methodenPlan ??= {};
  if (Object.keys(plan).length) l.methodenPlan[id] = plan;
  else delete l.methodenPlan[id];
  if (!Object.keys(l.methodenPlan).length) delete l.methodenPlan;
}

/** Tätigkeit oder Methode an einem Block an- bzw. abwählen. */
export function umschalten(l: Lernstoff, feld: 'taetigkeiten' | 'methoden', id: string) {
  const alt = l[feld] ?? [];
  const neu = alt.includes(id) ? alt.filter((x) => x !== id) : [...alt, id];
  if (neu.length) l[feld] = neu; else delete l[feld];
  if (feld === 'methoden' && l.methodenPlan && !neu.includes(id)) {
    const m = PLANMETHODEN.find((x) => x.id === id);
    if (m) delete l.methodenPlan[m.id];
    if (!Object.keys(l.methodenPlan).length) delete l.methodenPlan;
  }
}

/** Wie oft jeder Bereich in den Blöcken einer Reihe vorkommt, und welche noch fehlen. */
export function reiheMischung(daten: string[], lernstoff: Record<string, Lernstoff>) {
  const zahl = Object.fromEntries(TAETIGKEITEN.map((t) => [t.id, 0])) as Record<string, number>;
  let markiert = 0;
  for (const d of new Set(daten)) {
    const t = lernstoff[d]?.taetigkeiten ?? [];
    if (t.length) markiert++;
    for (const id of t) if (id in zahl) zahl[id]++;
  }
  const fehlt = markiert ? TAETIGKEITEN.filter((t) => !zahl[t.id]) : [];
  const meist = TAETIGKEITEN.map((t) => ({ t, n: zahl[t.id] })).sort((a, b) => b.n - a.n)[0];
  // Hinweis, wenn ein Bereich mehr als die Hälfte der markierten Blöcke ausmacht (ab 4 markierten Blöcken)
  const einseitig = markiert >= 4 && meist.n > markiert / 2 ? meist.t : undefined;
  return { zahl, markiert, bloecke: new Set(daten).size, fehlt, einseitig };
}
