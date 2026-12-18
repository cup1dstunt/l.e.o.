// Planungshilfen (Phase 5, P20, P21, E160): Tätigkeitsbereiche nach der kognitiven Landkarte und Methoden bzw.
// Arbeitstechniken je Block. Angelehnt an das MEDIAN-Methodenhandbuch der Schule, Texte selbst formuliert, nur Anregung.
// Reine Funktionen, getestet in tests/planungshilfe.test.ts.
import type { Lernstoff, MethodenPlan, MethodenVorlage, Einstellungen } from './typen.ts';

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
  { id: 'fishbowl', name: 'Fishbowl', art: 'methode', kurz: 'Ein Innenkreis diskutiert. Wer von außen beitragen möchte, nimmt den freien Stuhl.' },
  { id: 'kugellager', name: 'Kugellager', art: 'methode', kurz: 'Zwei Kreise bilden Paare. Nach jeder Frage rückt der Außenkreis einen Platz weiter.' },
  { id: 'world-cafe', name: 'World Café', art: 'methode', kurz: 'Die Gruppen wechseln die Tische. Eine Person bleibt und fasst die Ideen für die nächste Gruppe zusammen.' },
  { id: 'speed-dating', name: 'Speed Dating', art: 'methode', kurz: 'Kurze Gespräche zu zweit führen, nach jeder Runde wechseln und einen Gedanken mitnehmen.' },
  { id: 'vier-ecken', name: 'Vier Ecken', art: 'methode', kurz: 'Eine Position im Raum wählen, sich dort austauschen und die Entscheidung begründen.' },
  { id: 'gallery-walk', name: 'Gallery Walk', art: 'methode', kurz: 'Arbeitsergebnisse ausstellen. Die Gruppen gehen herum und hinterlassen konkretes Feedback.' },
  { id: 'gruppenrallye', name: 'Gruppenrallye', art: 'methode', kurz: 'Im Team üben, Aufgaben einzeln lösen und den individuellen Fortschritt für das Team auswerten.' },
  { id: 'debatte', name: 'Debatte', art: 'methode', kurz: 'Zwei Seiten vertreten gegensätzliche Positionen. Das Publikum prüft die Argumente.' },
  { id: 'mystery', name: 'Mystery', art: 'methode', kurz: 'Hinweiskarten ordnen und verknüpfen, um eine rätselhafte Leitfrage zu beantworten.' },
  { id: 'schreibgespraech', name: 'Schreibgespräch', art: 'methode', kurz: 'Gedanken still aufschreiben und schriftlich auf die Beiträge der anderen reagieren.' },
  { id: 'kartenabfrage', name: 'Kartenabfrage', art: 'methode', kurz: 'Ideen auf Karten, an der Wand clustern und gewichten.' },
  { id: 'sortieraufgabe', name: 'Sortieraufgabe', art: 'methode', kurz: 'Begriffskarten in „kann ich erklären“ und „noch nicht“ sortieren, den zweiten Stapel mit Partnern klären und von Runde zu Runde verkleinern.' },
  { id: 'dreiergespraech', name: 'Dreiergespräch', art: 'methode', kurz: 'Zu dritt mit Begriffskarten: eine Person erklärt in kurzer Zeit, die zweite fasst zusammen, die dritte stoppt und ergänzt. Rollen wechseln.' },
  { id: 'partnerinterview', name: 'Partnerinterview', art: 'methode', kurz: 'Zu zweit zuerst jede Frage allein beantworten, dann abwechselnd befragen und die Antworten des anderen festhalten.' },
  { id: 'netzwerkspiel', name: 'Netzwerkspiel', art: 'methode', kurz: 'Begriffskarten reihum zu einem Netz legen. Wer anlegt, erklärt die Verbindung zum bereits liegenden Begriff.' },
  { id: 'strukturlegen', name: 'Strukturlegen', art: 'methode', kurz: 'Begriffe zu Gruppen ordnen, mit Pfeilen verbinden und beschriften, bis ein eigenes Strukturbild entsteht.' },
  { id: 'grafiz', name: 'Grafiz (Lernbild)', art: 'technik', kurz: 'Ein Thema als Skizze oder Diagramm darstellen, daneben drei Kernaussagen notieren und unten kurz zusammenfassen. Fotos der Blätter lassen sich über Mitmachen › Galerie zeigen.' },
  { id: 'klausurreflexion', name: 'Reflexion nach Klausur oder Test', art: 'technik', kurz: 'Nach der Rückgabe Vorbereitung, Fehlerursachen und nächste Schritte auf einem Blatt festhalten. Das Blatt bleibt bei den Lernenden.' },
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
  { id: 'rollen', feld: 'Rollen', beispiel: 'Moderation\nZeitkontrolle\nProtokoll\nPräsentation' },
  { id: 'placemat', feld: 'Felder', beispiel: 'Eigene Idee\nBegründung\nGemeinsames Ergebnis in der Mitte' },
  { id: 'lerntempoduett', feld: 'Aufgaben', beispiel: 'Text allein lesen\nMit einem Partner vergleichen\nZusatzaufgabe auswählen' },
  { id: 'fishbowl', feld: 'Rollen und Beobachtungsaufträge', beispiel: 'Innenkreis · Positionen vertreten\nFreier Stuhl · nachfragen\nAußenkreis · überzeugende Belege notieren' },
  { id: 'kugellager', feld: 'Gesprächsimpulse', beispiel: 'Erkläre einen Begriff.\nNenne ein Praxisbeispiel.\nStelle eine Rückfrage.' },
  { id: 'world-cafe', feld: 'Tischfragen', beispiel: 'Welche Probleme treten im Betrieb auf?\nWas können wir selbst ändern?\nWoran erkennen wir eine Verbesserung?' },
  { id: 'speed-dating', feld: 'Gesprächsrunden', beispiel: 'Introduce your placement.\nDescribe a typical task.\nAsk about a challenge.' },
  { id: 'vier-ecken', feld: 'Positionen', beispiel: 'Stimme zu\nStimme eher zu\nStimme eher nicht zu\nStimme nicht zu' },
  { id: 'gallery-walk', feld: 'Beobachtungsaufträge', beispiel: 'Eine Stärke benennen\nEine Rückfrage stellen\nEinen Verbesserungsvorschlag machen' },
  { id: 'gruppenrallye', feld: 'Aufgaben', beispiel: 'Begriffe gemeinsam klären\nFall einzeln lösen\nLernfortschritt vergleichen' },
  { id: 'debatte', feld: 'Redebeiträge', beispiel: 'These vorstellen\nGegenargument mit Beleg\nErwiderung\nSchlussplädoyer' },
  { id: 'mystery', feld: 'Hinweiskarten', beispiel: 'Eine Bestellung trifft zu spät ein.\nDie Lieferadresse wurde geändert.\nDas Lager druckt Versandetiketten am Vortag.' },
  { id: 'schreibgespraech', feld: 'Schreibimpulse', beispiel: 'Das überrascht mich …\nDem widerspreche ich, weil …\nDazu möchte ich wissen …' },
  // Angelehnt an MEDIAN-Kartenmethoden und Grafiz (Dezember 2026). Beispiele und Texte selbst formuliert, frei änderbar.
  { id: 'sortieraufgabe', feld: 'Begriffe', beispiel: 'Angebot\nNachfrage\nMarktpreis\nGleichgewicht\nKonkurrenz' },
  { id: 'dreiergespraech', feld: 'Begriffe', beispiel: 'Lieferkette\nLagerbestand\nBestellpunkt\nLieferzeit\nMindestmenge' },
  { id: 'partnerinterview', feld: 'Fragen', beispiel: 'Was hast du verstanden?\nWas ist dir noch unklar?\nWo hast du ein Beispiel aus dem Betrieb?' },
  { id: 'netzwerkspiel', feld: 'Begriffe', beispiel: 'Kunde\nAuftrag\nRechnung\nZahlung\nMahnung\nVertrag' },
  { id: 'strukturlegen', feld: 'Begriffe', beispiel: 'Einnahmen\nAusgaben\nGewinn\nKosten\nUmsatz\nRücklagen' },
  { id: 'operatoren', feld: 'Operatoren (Operator – Bedeutung)', beispiel: 'nennen – Informationen aufzählen, ohne sie zu erklären\nbeschreiben – Sachverhalte oder Abläufe mit eigenen Worten darstellen\nanwenden – Bekanntes auf einen neuen Fall übertragen\nerklären – Ursachen und Zusammenhänge verständlich machen\nanalysieren – Bestandteile untersuchen und ihre Beziehungen herausarbeiten\nvergleichen – Gemeinsamkeiten und Unterschiede nach Kriterien gegenüberstellen\nbegründen – Eine Aussage mit Argumenten und Belegen stützen\nbeurteilen – Eine Einschätzung nach Kriterien treffen und begründen\nStellung nehmen – Eine eigene, begründete Position formulieren\nentwickeln – Eine eigene Lösung oder einen Vorschlag erarbeiten' },
  { id: 'klausurreflexion', feld: 'Aufgaben der Klausur (optional)', beispiel: 'Aufgabe 1\nAufgabe 2\nAufgabe 3\nAufgabe 4' },
  { id: 'grafiz', feld: 'Themen (ein Blatt je Zeile)', beispiel: 'Der Kreislauf von Angebot und Nachfrage\nAufbau einer Argumentation' }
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

/** Die Liste bleibt als Klartext kopierbar, auch für bestehende Stunden und den Druck. */
export function stationenLesen(liste = '') {
  return liste.split('\n').map((zeile, index) => {
    const wahl = /(?:\*|\(wahl\))\s*$/i.test(zeile);
    const inhalt = zeile.replace(/\s*(?:\*|\(wahl\))\s*$/i, '').trim();
    const zeit = inhalt.match(/\s*·\s*(\d{1,3})\s*min\.?$/i);
    return { index, wahl, titel: zeit ? inhalt.slice(0, zeit.index).trim() : inhalt, minuten: zeit ? Number(zeit[1]) : 0 };
  }).filter((x) => x.titel);
}

export function stationAendern(liste: string, index: number, aenderung: 'wahl' | 'hoch' | 'runter' | number) {
  const stationen = stationenLesen(liste);
  const pos = stationen.findIndex((s) => s.index === index);
  const s = stationen[pos];
  if (!s) return liste;
  const zeilen = liste.split('\n');
  if (aenderung === 'hoch' || aenderung === 'runter') {
    const ziel = stationen[pos + (aenderung === 'hoch' ? -1 : 1)];
    if (!ziel) return liste;
    [zeilen[index], zeilen[ziel.index]] = [zeilen[ziel.index], zeilen[index]];
  } else {
    if (aenderung === 'wahl') s.wahl = !s.wahl;
    else if (Number.isInteger(aenderung) && aenderung >= 0 && aenderung <= 999) s.minuten = aenderung;
    else return liste;
    zeilen[index] = s.titel + (s.minuten ? ' · ' + s.minuten + ' Min.' : '') + (s.wahl ? ' *' : '');
  }
  return zeilen.join('\n');
}

export function methodeMerken(e: Einstellungen, id: PlanMethode) {
  e.letzteMethoden = [id, ...(e.letzteMethoden ?? []).filter((x) => x !== id)].slice(0, 3);
}

/** Vorlagen enthalten ausschließlich die Methodendetails und sind unabhängig von der Stunde. */
export function vorlageEinsetzen(l: Lernstoff, v: MethodenVorlage) {
  if (!PLANMETHODEN.some((m) => m.id === v.methode)) return;
  if (!l.methoden?.includes(v.methode)) umschalten(l, 'methoden', v.methode);
  l.methodenPlan ??= {};
  l.methodenPlan[v.methode] = { ...v.plan };
}
