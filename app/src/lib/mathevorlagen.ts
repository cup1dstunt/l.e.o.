// Mathe-Vorlagen für die FOS (E308). Wie Stundeneinstieg und Warm-ups: keine neuen Formate, sondern ausgefüllte
// Fragenfolgen aus vorhandenen Arten. Themen nach dem Berliner Rahmenlehrplan FOS Mathematik (Rechentechniken,
// ganzrationale Funktionen, Differential- und Integralrechnung, Stochastik). Reine Daten (tests/einstiege.test.ts).
import type { Einstieg } from './einstiege.ts';

const b = (fach: string, text: string) => ({ fach, text });

export const MATHEVORLAGEN: Einstieg[] = [
  {
    id: 'mathe-fehlerdetektiv', sorte: 'beispiel', fach: 'Mathematik', minuten: 10, titel: 'Fehlerdetektiv: Gleichung', kurz: 'Ein Rechenweg mit typischen Fehlern. Fehler finden und richtig aufschreiben.',
    folien: [
      { art: 'fehler', text: 'Jemand löst $2(x-3)^2 = 8$. Welche Zeilen sind falsch? Schreibe sie richtig auf.', optionen: ['$(x-3)^2 = 4$', '$x^2 - 9 = 4$', '$x^2 = 13$', 'Probe: $2(5-3)^2 = 8$'], korrekturen: ['', '$x - 3 = 2$ oder $x - 3 = -2$', '$x = 5$ oder $x = 1$', ''] }
    ],
    hilfe: {
      zweck: 'Typische Umformungsfehler erkennen, bevor sie in der eigenen Rechnung passieren.',
      vorbereitung: ['Zeilen durch Fehler aus den letzten Arbeiten ersetzen, ohne Namen. Richtige Zeilen ohne Korrektur lassen.'],
      ablauf: { du: 'Starten, dann jede Korrektur begründen lassen. Die Antworten werden nicht automatisch bewertet.', klasse: 'Falsche Zeilen antippen und verbessern.', tafel: 'Die Zeilen, danach die Markierungen und deine Lösung.' },
      beispiele: [b('Binomische Formeln', '$(x-3)^2$ als $x^2-9$'), b('Brüche', 'aus Summen kürzen'), b('Ableitung', 'Faktorregel vergessen')],
      dauer: '8 bis 10'
    }
  },
  {
    id: 'mathe-schritte', sorte: 'beispiel', fach: 'Mathematik', minuten: 5, titel: 'Lösungsschritte ordnen', kurz: 'Extrempunkte bestimmen: die Schritte in die richtige Reihenfolge bringen.',
    folien: [
      { art: 'reihenfolge', text: 'Extrempunkte einer ganzrationalen Funktion bestimmen: Was kommt wann?', optionen: ['Erste und zweite Ableitung bilden', 'Erste Ableitung gleich null setzen', 'Gefundene Stellen in die zweite Ableitung einsetzen', 'Funktionswerte mit f berechnen', 'Hoch- und Tiefpunkte angeben'] }
    ],
    hilfe: {
      zweck: 'Den Ablauf eines Verfahrens sichern, ohne zu rechnen.',
      vorbereitung: ['Schritte an euer Vorgehen anpassen. Die eingetragene Reihenfolge ist die richtige, gemischt wird automatisch.'],
      ablauf: { du: 'Starten, auflösen und bei der häufigsten Verwechslung nachfragen: Warum geht es anders herum nicht?', klasse: 'Die Schritte nacheinander antippen.', tafel: 'Die richtige Reihenfolge und wie viele jeden Schritt richtig hatten.' },
      beispiele: [b('Analysis', 'Extrem- oder Wendepunkte'), b('Integral', 'Fläche zwischen zwei Graphen'), b('Stochastik', 'Baumdiagramm auswerten')],
      dauer: '5'
    }
  },
  {
    id: 'mathe-passt-nicht', sorte: 'vorlage', fach: 'Mathematik', minuten: 8, titel: 'Welche passt nicht?', kurz: 'Vier Funktionsterme, für jeden gibt es ein Argument. Wählen und begründen.',
    folien: [
      { art: 'umfrage', text: 'Welche Funktion passt nicht zu den anderen?', optionen: ['$f(x) = x^2 - 4$', '$g(x) = (x-2)^2$', '$h(x) = -x^2 + 4$', '$k(x) = 2x - 4$'] },
      { art: 'frei', text: 'Warum passt deine Wahl nicht? Ein Satz mit Fachbegriff.' }
    ],
    hilfe: {
      zweck: 'Eigenschaften vergleichen und mit Fachbegriffen begründen. Es gibt mehrere richtige Antworten.',
      vorbereitung: ['Vier Terme, Graphenbeschreibungen oder Zahlen wählen, bei denen jede Möglichkeit aus einem anderen Grund herausfällt.'],
      ablauf: { du: 'Abstimmen lassen, dann zu jeder Möglichkeit ein Argument sammeln.', klasse: 'Eine Funktion wählen und einen Satz schreiben.', tafel: 'Die Stimmen, danach die Begründungen.' },
      beispiele: [b('Funktionen', 'Öffnung, Nullstellen, Grad'), b('Zahlen', '$0,5$ · $1/3$ · $sqrt(2)$ · $25 %$'), b('Stochastik', 'vier Zufallsexperimente')],
      dauer: '5 bis 8'
    }
  },
  {
    id: 'mathe-immer-manchmal-nie', sorte: 'vorlage', fach: 'Mathematik', minuten: 10, titel: 'Immer, manchmal oder nie?', kurz: 'Eine Aussage prüfen, abstimmen, begründen und noch einmal abstimmen.',
    folien: [
      { art: 'umfrage', text: '„Eine Funktion dritten Grades hat einen Hochpunkt.“ Ist das immer, manchmal oder nie wahr?', optionen: ['immer', 'manchmal', 'nie'] },
      { art: 'frei', text: 'Nenne ein Beispiel oder Gegenbeispiel.' },
      { art: 'umfrage', text: 'Nach der Besprechung: Immer, manchmal oder nie?', optionen: ['immer', 'manchmal', 'nie'] }
    ],
    hilfe: {
      zweck: 'Vermutungen prüfen und mit Gegenbeispielen arbeiten.',
      vorbereitung: ['Aussage in Folie 1 ersetzen. Gut sind Aussagen, die oft, aber nicht immer stimmen.'],
      ablauf: { du: 'Erst allein abstimmen, Beispiele sammeln, ein Gegenbeispiel an die Tafel, dann erneut abstimmen.', klasse: 'Wählen, ein Beispiel schreiben, noch einmal wählen.', tafel: 'Beide Abstimmungen und die Beispiele.' },
      beispiele: [b('Analysis', '„Wo $f\'(x) = 0$ ist, liegt ein Extrempunkt.“'), b('Algebra', '„$sqrt(a^2) = a$“'), b('Stochastik', '„$P(A) + P(B) <= 1$“')],
      dauer: '8 bis 10'
    }
  },
  {
    id: 'mathe-info-gap', sorte: 'beispiel', fach: 'Mathematik', minuten: 12, titel: 'Info-Gap: Parabel gesucht', kurz: 'Zwei Handys, zwei Informationen. Gemeinsam die Funktionsgleichung finden.',
    folien: [
      { art: 'infogap', text: 'Findet gemeinsam die Gleichung der Parabel. Nicht das Handy zeigen, nur reden.', karten: [
        { name: 'Partner A', text: 'Die Parabel schneidet die x-Achse bei $x = 1$.\nSie ist nach oben geöffnet.\nSie ist so weit wie die Normalparabel, aber mit Faktor 2 gestreckt.' },
        { name: 'Partner B', text: 'Die zweite Nullstelle liegt bei $x = 5$.\nGesucht: Gleichung in der Form $f(x) = a(x - x_1)(x - x_2)$ und der Scheitelpunkt.' }],
        aufloesung: '$f(x) = 2(x-1)(x-5)$ mit Scheitelpunkt $S(3 | -8)$.' }
    ],
    hilfe: {
      zweck: 'Über Fachbegriffe sprechen: Nullstellen, Öffnung, Streckfaktor, Scheitelpunkt.',
      vorbereitung: ['Werte auf den Karten ändern, dann auch die Auflösung anpassen.'],
      ablauf: { du: 'Starten, „Karten verteilen“, Gleichung eintragen lassen, dann aufdecken.', klasse: 'Zu zweit die Informationen austauschen und die Lösung eintragen.', tafel: 'Die Gruppen, danach Karten, Auflösung und Antworten.' },
      beispiele: [b('Geraden', 'zwei Punkte, je einer pro Karte'), b('Parabeln', 'Scheitel und ein weiterer Punkt'), b('Stochastik', 'Vierfeldertafel, jede Karte kennt zwei Werte')],
      dauer: '10 bis 12'
    }
  },
  {
    id: 'mathe-triff-den-graphen', sorte: 'beispiel', fach: 'Mathematik', minuten: 8, titel: 'Triff den Graphen', kurz: 'Erst Geraden, dann eine Parabel: Regler stellen, bis der eigene Graph passt.',
    folien: [
      { art: 'graph', text: 'Triff die gestrichelte Gerade.', graph: { typ: 'gerade', ziel: [2, -3] } },
      { art: 'graph', text: 'Triff die gestrichelte Parabel.', graph: { typ: 'parabel', ziel: [-0.5, 2, 3] } },
      { art: 'graph', text: 'Noch eine Parabel. Deine Kurve siehst du erst an der Tafel.', graph: { typ: 'parabel', ziel: [2, -1, -4], blind: true } }
    ],
    hilfe: {
      zweck: 'Erfahren, was Steigung, Achsenabschnitt, Streckfaktor und Scheitelpunkt am Graphen bewirken.',
      vorbereitung: ['Zielgraphen mit den Reglern anpassen.'],
      ablauf: { du: 'Starten, beenden, die häufigste Abweichung besprechen: Welcher Parameter war falsch?', klasse: 'Regler stellen und abschicken.', tafel: 'Vorgabe und alle Kurven übereinander.' },
      beispiele: [b('Geraden', 'Steigung und Achsenabschnitt'), b('Parabeln', 'Scheitelpunkt ablesen'), b('Wirtschaft', 'Kostengerade')],
      dauer: '8'
    }
  },
  {
    id: 'mathe-term-graph', sorte: 'beispiel', fach: 'Mathematik', minuten: 5, titel: 'Term und Graph zuordnen', kurz: 'Vier Graphen, vier Terme: Was gehört zusammen?',
    folien: [
      { art: 'zuordnen', text: 'Welcher Term gehört zu welchem Graphen?', optionen: ['$graph: x^2 - 4$', '$graph: (x-2)^2$', '$graph: -x^2 + 4$', '$graph: 2x - 4$'], kategorien: ['$x^2 - 4$', '$(x-2)^2$', '$-x^2 + 4$', '$2x - 4$'], loesung: [0, 1, 2, 3] }
    ],
    hilfe: {
      zweck: 'Öffnung, Nullstellen und Verschiebung am Bild erkennen.',
      vorbereitung: ['Terme ändern: im Graphen und in der Kategorie denselben Term eintragen.'],
      ablauf: { du: 'Starten, auflösen und bei der häufigsten Verwechslung nachfragen.', klasse: 'Jedem Graphen einen Term zuordnen.', tafel: 'Die Graphen mit der richtigen Zuordnung und Trefferquote.' },
      beispiele: [b('Parabeln', 'verschoben und gespiegelt'), b('Grad 3', 'Nullstellen und Verhalten im Unendlichen'), b('Geraden', 'Steigung und Achsenabschnitt')],
      dauer: '5'
    }
  },
  {
    id: 'mathe-darstellungen', sorte: 'beispiel', fach: 'Mathematik', minuten: 10, titel: 'Vier Darstellungen', kurz: 'Graph, Gleichung, Wertetabelle, Alltag: Welche Karten gehören zur selben Funktion?',
    folien: [
      { art: 'zuordnen', text: 'Lineare Funktionen: Ordne jede Karte ihrer Gleichung zu.', kategorien: ['$y = 2x + 3$', '$y = 3x$', '$y = 6 - x$'],
        optionen: ['$graph: 2x+3$', '$graph: 3x$', '$graph: 6-x$', '$tabelle: 2x+3; x 0 4$', '$tabelle: 3x; x 0 4$', '$tabelle: 6-x; x 0 4$', 'Taxi: 3 € Grundpreis und 2 € je Kilometer', 'Äpfel: 3 € je Kilogramm', 'Kerze: 6 cm hoch, brennt 1 cm je Stunde ab'],
        loesung: [0, 1, 2, 0, 1, 2, 0, 1, 2] },
      { art: 'zuordnen', text: 'Parabeln: Welche Tabelle und welcher Graph gehören zu welcher Gleichung?', kategorien: ['$y = x^2 - 4$', '$y = 4 - x^2$', '$y = (x-2)^2$'],
        optionen: ['$graph: 4-x^2$', '$graph: (x-2)^2$', '$graph: x^2-4$', '$tabelle: x^2-4$', '$tabelle: (x-2)^2; x 0 4$', '$tabelle: 4-x^2$'],
        loesung: [1, 2, 0, 0, 2, 1] }
    ],
    hilfe: {
      zweck: 'Zwischen Gleichung, Graph, Wertetabelle und Sachsituation wechseln.',
      vorbereitung: ['Eigene Funktionen: in Karten und Gleichungen denselben Term eintragen.', 'Am Handy in Ruhe arbeiten lassen, die erste Frage hat neun Karten.'],
      ablauf: { du: 'Starten, auflösen und bei der häufigsten Verwechslung fragen: Woran erkennt man das?', klasse: 'Jeder Karte eine Gleichung zuordnen, gern zu zweit.', tafel: 'Alle Karten mit Lösung und Trefferquote.' },
      beispiele: [b('Geraden', 'Grundpreis und Preis je Einheit'), b('Parabeln', 'Scheitelpunkt in Tabelle und Graph finden'), b('Wirtschaft', 'Kosten, Erlös und Gewinn')],
      dauer: '10'
    }
  },
  {
    id: 'mathe-beschreiben', sorte: 'beispiel', fach: 'Mathematik', minuten: 10, titel: 'Graph beschreiben', kurz: 'A sieht den Graphen und beschreibt ihn, B skizziert und findet die Gleichung.',
    folien: [
      { art: 'infogap', text: 'A beschreibt den Graphen nur mit Worten. B skizziert ihn auf Papier und gibt die Gleichung an.', karten: [
        { name: 'Partner A', text: 'Beschreibe diesen Graphen, ohne ihn zu zeigen:\n$graph: (x+1)^2 - 4$' },
        { name: 'Partner B', text: 'Skizziere, was A beschreibt. Frage nach Scheitelpunkt, Öffnung und Nullstellen. Gib dann die Gleichung an.' }],
        aufloesung: '$f(x) = (x+1)^2 - 4$' }
    ],
    hilfe: {
      zweck: 'Fachsprache für Graphen nutzen: Scheitelpunkt, Nullstellen, Öffnung, Streckung.',
      vorbereitung: ['Term auf Karte A und in der Auflösung ändern. Für die zweite Runde die Rollen tauschen.'],
      ablauf: { du: 'Starten, „Karten verteilen“, Gleichungen eintragen lassen, dann aufdecken und Skizzen vergleichen.', klasse: 'A beschreibt, B skizziert und antwortet.', tafel: 'Karten, Graph und Antworten.' },
      beispiele: [b('Parabeln', 'Scheitelform'), b('Geraden', 'Steigungsdreieck beschreiben'), b('Grad 3', 'Verlauf beschreiben')],
      dauer: '10'
    }
  },
  {
    id: 'mathe-wuerfeln', sorte: 'beispiel', fach: 'Mathematik', minuten: 8, titel: 'Zwei Würfel: Augensumme', kurz: 'Erst vermuten, dann würfeln alle: Welche Summe kommt am häufigsten?',
    folien: [
      { art: 'umfrage', text: 'Zwei Würfel: Welche Augensumme kommt am häufigsten?', optionen: ['6', '7', '8', 'Alle gleich oft'] },
      { art: 'zufall', text: 'Jedes Handy würfelt 5-mal mit zwei Würfeln.', zufall: { typ: 'summe', wuerfe: 5 } },
      { art: 'zufall', text: 'Jetzt 50-mal. Was ändert sich?', zufall: { typ: 'summe', wuerfe: 50 } }
    ],
    hilfe: {
      zweck: 'Gesetz der großen Zahlen erleben und die Augensumme mit Laplace begründen.',
      vorbereitung: ['Nichts vorzubereiten.'],
      ablauf: { du: 'Starten, nach jedem Durchgang mit den Marken vergleichen, dann die 36 Ergebnisse an die Tafel.', klasse: 'Vermuten, würfeln, abschicken.', tafel: 'Säulen aller Würfe und die Wahrscheinlichkeiten.' },
      beispiele: [b('Würfel', 'ein Würfel: Gleichverteilung'), b('Münze', 'relative Häufigkeit von Kopf'), b('Augensumme', 'Pfadregel begründen')],
      dauer: '8'
    }
  },
  {
    id: 'mathe-klassendaten', sorte: 'beispiel', fach: 'Mathematik', minuten: 8, titel: 'Unser Schulweg', kurz: 'Alle geben ihre Minuten ein: Median, Mittelwert und Boxplot aus den eigenen Daten.',
    folien: [
      { art: 'daten', text: 'Wie viele Minuten dauert dein Schulweg? Runde auf ganze Minuten.' }
    ],
    hilfe: {
      zweck: 'Lagemaße und Streuung an eigenen Daten verstehen.',
      vorbereitung: ['Frage ändern, wenn etwas anderes besser passt. Keine sensiblen Angaben erfragen.'],
      ablauf: { du: 'Starten, beenden, fragen: Warum liegen Mittelwert und Median auseinander? Was macht ein Ausreißer?', klasse: 'Eine Zahl eintippen.', tafel: 'Punktdiagramm, Boxplot und Kennzahlen.' },
      beispiele: [b('Schulweg', 'Minuten'), b('Schätzen', 'Länge des Raums in Metern'), b('Alltag', 'Nachrichten heute Morgen')],
      dauer: '8'
    }
  }
];
