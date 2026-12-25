// Mathe-Vorlagen für die FOS (E307). Wie Stundeneinstieg und Warm-ups: keine neuen Formate, sondern ausgefüllte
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
  }
];
