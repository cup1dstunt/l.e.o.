import { leereFrage, neueFolge } from './mitvorbereiten.ts';
import { neueRunde } from './wettkampf.ts';
import { artName } from './mitmachen.ts';
import type { MitArt, MitVorlage, MitRunde } from './typen.ts';

export type Format = MitArt | 'wettkampf' | 'ablauf';
type Beispiel = { fach: string; text: string; ergebnis: string[]; daten?: Partial<MitVorlage> };
function b(fach: string, text: string, ergebnis: string | string[], daten?: Partial<MitVorlage>): Beispiel {
  return { fach, text, ergebnis: typeof ergebnis === 'string' ? [ergebnis] : ergebnis, daten };
}
const quiz = [
  b('Mathematik','Welche Zahl ist eine Primzahl?', '7 hat genau zwei positive Teiler.', { optionen:['7','9','15'], richtig:0 }),
  b('Englisch','Choose the past tense of go.', 'We went home.', { optionen:['goes','went','gone'], richtig:1 })
];
const karten = (a: string, z: string) => ({ karten: [{ name:'A',text:a },{ name:'B',text:z }] });
export const muster: Partial<Record<Format, Beispiel[]>> = {
  quiz, wettkampf: quiz, ablauf: quiz,
  galerie: [
    b('Politik','Fasst in drei Sätzen zusammen, was der Bundesrat tut.', [
      'Der Bundesrat vertritt die Länder. Er wirkt an Gesetzen mit. Die Stimmenzahl hängt von der Einwohnerzahl ab.',
      'Im Bundesrat sitzen Mitglieder der Landesregierungen. Manche Gesetze brauchen seine Zustimmung. Bei Streit kann der Vermittlungsausschuss helfen.',
      'Die Landesregierungen entsenden ihre Vertreter. Jedes Land stimmt einheitlich ab. Der Bundesrat kann gegen Gesetze Einspruch einlegen.'
    ]),
    b('Mathematik','Zeigt einen Lösungsweg oder eine Probe für 3x + 6 = 18.', ['6 abziehen, dann durch 3 teilen.','Durch 3 teilen, dann 2 abziehen.','Probe für x = 4 ergibt 18.']),
    b('Englisch','Write one slogan for a bike rental service.', ['Ride the city.','Two wheels, one adventure.','Your next ride starts here.'])
  ],
  umfrage: [
    b('Politik','Soll das Wahlalter sinken?', '12 dafür, 8 dagegen', {optionen:['Dafür','Dagegen']}),
    b('Wirtschaft','Welche Zahlungsart nutzt du am häufigsten?', '7 bar, 13 mit Karte', {optionen:['Bar','Karte']})
  ],
  janein: [b('Mathematik','Ist 0 eine gerade Zahl?', 'Ja, sie ist durch 2 teilbar.'), b('Englisch','Is went a regular verb form?', 'No.')],
  skala: [b('Deutsch','Wie sicher erkennst du eine Metapher?', '12 von 20 wählen 4.'), b('Politik','Wie gut kennst du den Bundesrat?', 'Die meisten wählen 3.')],
  schaetzen: [b('Mathematik','Wie viele Sekunden hat ein Tag?', '86 400 Sekunden', {richtig:86400}), b('Politik','Wie viele Bundesländer hat Deutschland?', '16 Länder', {richtig:16})],
  reihenfolge: [
    b('Geschichte','Ordnet die Ereignisse zeitlich.', '1949 → 1989 → 1990', {optionen:['Gründung der Bundesrepublik','Mauerfall','Wiedervereinigung']}),
    b('Wirtschaft','Ordnet den üblichen Ablauf eines Einkaufs.', 'Bestellen → Erhalten → Bezahlen', {optionen:['Bestellung','Lieferung','Zahlung auf Rechnung']})
  ],
  zuordnen: [
    b('Deutsch','Ordnet die Wortarten zu.', 'laufen ist ein Verb.', {optionen:['laufen','Haus'],kategorien:['Verb','Nomen']}),
    b('Politik','Ordnet die Aufgaben zu.', 'Die Polizei gehört zur Exekutive.', {optionen:['Polizei','Gericht'],kategorien:['Exekutive','Judikative']})
  ],
  mehrfach: [
    b('Mathematik','Welche Zahlen sind gerade?', '2 und 4', {optionen:['2','4','7'],loesung:[0,1]}),
    b('Deutsch','Welche Wörter sind Nomen?', 'Haus und Baum', {optionen:['Haus','Baum','blau'],loesung:[0,1]})
  ],
  luecken: [b('Englisch','She ___ to work yesterday. (go)', 'went', {luecken:['went']}), b('Mathematik','Die Winkelsumme im ebenen Dreieck beträgt ___ Grad.', '180', {luecken:['180']})],
  wortwolke: [b('Politik','Was bedeutet Demokratie?', 'Wahlen · Freiheit · Teilhabe'), b('Deutsch','Woran denkst du bei Heimat?', 'Familie · Sprache · Freunde')],
  frei: [b('Mathematik','Was ist eine Funktion?', 'Jedem Argument wird genau ein Wert zugeordnet.'), b('Politik','Was heißt Gewaltenteilung?', 'Staatsmacht wird auf mehrere Organe verteilt.')],
  fragen: [b('Wirtschaft','Was ist an der Gehaltsabrechnung unklar?', 'Wer bezahlt die Krankenversicherung?'), b('Politik','Was möchtet ihr zur Wahl wissen?', 'Wie wird ausgezählt?')],
  ampel: [b('Mathematik','Kommst du beim Umformen mit?', '15 grün, 5 gelb'), b('Englisch','Can you follow the interview?', '18 grün, 2 rot')],
  linie: [b('Politik','Wählen sollte ab 16 erlaubt sein.', 'Viele stimmen eher zu.'), b('Wirtschaft','Bargeld sollte abgeschafft werden.', 'Die Klasse ist geteilter Meinung.')],
  feedback: [b('Englisch','Feedback zum Kurzvortrag über London', 'Der Einstieg war anschaulich.'), b('Deutsch','Feedback zur Gedichtlesung', 'Die Pausen waren gut gesetzt.')],
  themen: [b('Politik','Wählt ein Verfassungsorgan.', 'Bundesrat vergeben', {optionen:['Bundestag','Bundesrat']}), b('Deutsch','Wählt eine Epoche.', 'Romantik vergeben', {optionen:['Romantik','Realismus']})],
  bildpunkt: [b('Mathematik','Markiere den höchsten Punkt des Dreiecks.', 'Die Punkte liegen an der oberen Ecke.'), b('Englisch','Mark the bottom right corner of the triangle.', 'The marks cluster at the bottom right.')],
  mindmap: [b('Wirtschaft','Sammelt Kosten eines Betriebs.', 'Miete gehört zu den Fixkosten.', {optionen:['Fix','Variabel']}), b('Deutsch','Sammelt Merkmale eines Märchens.', 'Eine Hexe tritt auf.', {optionen:['Figuren','Orte']})],
  escape: [
    b('Mathematik','Öffnet beide Zahlenschlösser.', '12 → 6', {optionen:['3 × 4','18 : 3'],antwortenSoll:['12','6']}),
    b('Englisch','Unlock both past tense verbs.', 'went → ran', {optionen:['go','run'],antwortenSoll:['went','ran']})
  ],
  duell: [
    b('Englisch','Übersetzt ins Englische.', 'price · cost', {optionen:['Preis','Kosten'],antwortenSoll:['price','cost|costs']}),
    b('Spanisch','Übersetzt ins Spanische.', 'casa · libro', {optionen:['Haus','Buch'],antwortenSoll:['casa','libro']})
  ],
  tps: [b('Wirtschaft','Was senkt den Nettolohn?', 'Steuern und Sozialabgaben.'), b('Politik','Warum sind Wahlen geheim?', 'Damit niemand Druck ausüben kann.')],
  interview: [b('Wirtschaft','Befragt euch zum Praktikum.', 'Ich habe gelernt, Kundengespräche zu führen.'), b('Sport','Befragt euch zur Teamarbeit im Spiel.', 'Absprachen sparen Zeit.')],
  peer: [b('Deutsch','Gebt Rückmeldung zur Einleitung.', 'Die These ist klar, ein Beispiel fehlt.'), b('Mathematik','Prüft den Rechenweg zu zweit.', 'Ergänze die Einheiten.')],
  werkstatt: [b('Politik','Begründet eure Meinung zum Wahlalter.', 'Jugendliche sind von politischen Entscheidungen betroffen.'), b('Deutsch','Begründet eure Meinung zum Lesen in der Schule.', 'Gemeinsames Lesen fördert Austausch.')],
  belege: [
    b('Deutsch','Markiert die direkte Rede.', '„Hallo!“', {optionen:['„Hallo!“','Sie grüßte.'],loesung:[0]}),
    b('Englisch','Find the sentence in the past.', 'I ran.', {optionen:['I ran.','I run.'],loesung:[0]})
  ],
  fehler: [
    b('Englisch','Korrigiert die Verben.', 'She runs.', {optionen:['She run.','I runs.'],korrekturen:['She runs.','I run.']}),
    b('Deutsch','Korrigiert die Artikel.', 'das Haus', {optionen:['die Haus','das Baum'],korrekturen:['das Haus','der Baum']})
  ],
  argumente: [b('Politik','Wir brauchen eine Wahlpflicht.', 'Pro höhere Beteiligung, contra Entscheidungsfreiheit.'), b('Wirtschaft','Die Vier-Tage-Woche lohnt sich.', 'Pro Erholung, contra längere Arbeitstage.')],
  karten: [
    b('Deutsch','Sortiert die Wortkarten.', 'Haus ist ein Nomen.', {optionen:['Haus','gehen'],kategorien:['Nomen','Verben']}),
    b('Mathematik','Sortiert die Zahlen.', '4 ist gerade.', {optionen:['4','7'],kategorien:['Gerade','Ungerade']})
  ],
  budget: [b('Politik','Verteilt fünf Punkte für die Stadtplanung.', '3 für Radwege, 2 für Parks', {optionen:['Radwege','Parks']}), b('Wirtschaft','Was zählt beim Praktikum?', '4 für Aufgaben, 1 für Nähe', {optionen:['Aufgaben','Nähe']})],
  daten: [b('Mathematik','Wie viele Buchstaben hat das Wort, das du gewählt hast?', 'Median 6'), b('Sport','Wie viele Treffer gelangen dir in zehn Versuchen?', 'Mittelwert 7')],
  graph: [b('Mathematik','Trefft die Parabel mit dem Scheitel bei (−1 | −4).', 'x² + 2x − 3'), b('Physik','Modelliert die Flughöhe h(t) = −t² + 4t.', 'Scheitel bei (2 | 4)', {graph:{typ:'parabel',ziel:[-1,4,0]}})],
  zufall: [b('Mathematik','Würfelt zehnmal und vergleicht die Häufigkeiten.', 'Zwei Sechsen'), b('Informatik','Simuliert zehn Zufallszahlen zwischen 1 und 6.', 'Die Werte treten unterschiedlich oft auf.')],
  infogap: [b('Englisch','Find the time and place of the meeting.', 'Room 2 at noon', karten('The meeting is at noon. Ask where.','We meet in room 2. Ask when.')), b('Wirtschaft','Berechnet den Gesamtpreis.', '30 Euro', karten('Ihr bestellt 3 Stück. Frage nach dem Preis.','Ein Stück kostet 10 Euro. Frage nach der Menge.'))],
  rollen: [b('Englisch','Agree on a new delivery date.', 'Friday works for both.', karten('You need the delivery by Friday.','You can deliver on Friday or Monday.')), b('Wirtschaft','Klärt die Reklamation.', 'Ersatzlieferung vereinbart', karten('Dein Gerät ist defekt. Du möchtest Ersatz.','Du kannst einen Austausch anbieten.'))],
  lesen: [b('Deutsch','Lina fährt am Freitag mit dem Zug nach Köln.', 'Köln'), b('Englisch','Sam takes the train to London on Monday.', 'London')]
};

// Das Bild entsteht lokal, nur für die gewählte Bildmarkierung.
function dreieck() {
  const c = document.createElement('canvas');
  c.width = 480; c.height = 300;
  const g = c.getContext('2d')!;
  g.fillStyle = 'white'; g.fillRect(0,0,480,300);
  g.lineWidth = 5; g.moveTo(55,260); g.lineTo(240,40); g.lineTo(425,260); g.closePath(); g.stroke();
  return c.toDataURL('image/jpeg');
}
export function beispielRunde(art: Format, x: Beispiel, id: string, bild = dreieck): MitRunde {
  const titel = (art === 'wettkampf' ? 'Quiz' : art === 'ablauf' ? 'Ablauf' : artName(art)) + ' · ' + x.fach;
  if (art === 'lesen') return { ...neueRunde('lesen', id), titel, fach:x.fach, lesetext:x.text,
    aufgaben:[{art:'wort',text:x.fach === 'Deutsch' ? 'Wohin fährt Lina?' : 'Where is Sam going?',woerter:[...x.ergebnis]}] };
  const typ = art === 'wettkampf' || art === 'ablauf' ? 'quiz' : art;
  const r = art === 'wettkampf' ? neueRunde('quiz',id) : neueFolge(typ,id);
  const frage = { ...leereFrage(typ), text:x.text, ...structuredClone(x.daten) };
  if (typ === 'bildpunkt') frage.bild = bild();
  r.folien = [frage];
  if (art === 'ablauf') r.folien.push({art:'frei',text:x.fach === 'Englisch' ? 'Explain your choice.' : 'Begründe deine Wahl.'});
  return { ...r, titel, fach:x.fach };
}
