// Fertige Einstiegsvorlagen für den Stundenanfang (18.12.2026, E249). Keine neuen Formate: Jede Vorlage ist eine normale
// Fragenfolge (MitRunde art 'folge') aus vorhandenen Arten und lässt sich danach wie jede eigene Aktivität bearbeiten.
// Texte selbst formuliert, Beispiele fachübergreifend. Reine Daten, ohne Browser testbar (tests/einstiege.test.ts).
import type { MitRunde, MitVorlage } from './typen.ts';
import { frageGueltig } from './mitvorbereiten.ts';

export interface Einstieg {
  id: string;
  /** Titel der entstehenden Aktivität. */
  titel: string;
  /** Kurz auf der Kachel. */
  kurz: string;
  /** Hilfekarte: wozu, wie vorbereiten, wie läuft es, welche Fächer. */
  hilfe: { zweck: string; vorbereitung: string[]; ablauf: { du: string; klasse: string; tafel: string }; beispiele: { fach: string; text: string }[]; dauer: string };
  /** Art der Vorlage: eine Methode zum Anpassen oder ein ausgefülltes Beispiel. */
  sorte: 'vorlage' | 'beispiel';
  fach?: string;
  /** Nur Warm-ups (P45): für wen und höchstens wie lange. */
  ziel?: ('fos' | 'bs' | 'it')[];
  minuten?: number;
  folien: MitVorlage[];
}

const b = (fach: string, text: string) => ({ fach, text });

export const EINSTIEGE: Einstieg[] = [
  {
    id: 'einstieg-bild-frage', sorte: 'vorlage', titel: 'Ein Bild, eine Frage', kurz: 'Rätselhaftes Bild, Zitat oder Zahl an der Tafel. Alle schreiben bis zu 3 Wörter, die Wortwolke zeigt die Vermutungen.',
    folien: [{ art: 'wortwolke', text: 'Schau an die Tafel. Welche drei Wörter fallen dir dazu ein?', max: 3 }],
    hilfe: {
      zweck: 'Neugier wecken: Die Klasse deutet ein Bild, ein Zitat oder eine Zahl, bevor du das Thema nennst.',
      vorbereitung: ['Bild, Zitat oder Zahl bereithalten, zum Beispiel als PDF in der Tafel-Ansicht oder in der Dateiablage der Stunde.', 'Die Frage im Text anpassen, etwa „Was ist hier passiert?“ oder „Wofür steht die Zahl?“.'],
      ablauf: { du: 'Bild zeigen, Wortwolke starten, nach etwa einer Minute beenden und die größten Wörter besprechen.', klasse: 'Am Handy bis zu 3 Wörter eintippen.', tafel: 'QR-Code, danach die Wortwolke: häufige Wörter erscheinen größer.' },
      beispiele: [b('Politik', 'Foto einer Wahlurne: Was fällt dir auf?'), b('Mathematik', 'Die Zahl 0,1 + 0,2 = 0,30000000000000004: Was vermutest du?'), b('Englisch', 'Ein Zitat ohne Quelle: Wer könnte das gesagt haben?'), b('Wirtschaft', 'Ein Preisschild mit durchgestrichenem Preis: Was denkst du?')],
      dauer: '3 bis 5'
    }
  },
  {
    id: 'einstieg-drei-woerter', sorte: 'vorlage', titel: 'Drei Wörter zur letzten Stunde', kurz: 'Rückblick als Wortwolke: Was ist von der letzten Stunde hängen geblieben?',
    folien: [{ art: 'wortwolke', text: 'Drei Wörter zur letzten Stunde: Was ist bei dir hängen geblieben?', max: 3 }],
    hilfe: {
      zweck: 'Wiederholen ohne Abfragen: Alle rufen sich die letzte Stunde ins Gedächtnis, du siehst, was haften blieb und was fehlt.',
      vorbereitung: ['Nichts. Bei Bedarf das Thema der letzten Stunde in die Frage schreiben.', 'Gut mit „Wo wir stehengeblieben sind“ zu kombinieren.'],
      ablauf: { du: 'Starten, 1 Minute warten, beenden. Auf fehlende Begriffe gezielt eingehen.', klasse: 'Bis zu 3 Wörter eintippen.', tafel: 'Wortwolke. Große Wörter wurden oft genannt.' },
      beispiele: [b('Englisch', 'Letzte Stunde: Conditional sentences'), b('Mathematik', 'Letzte Stunde: Lineare Gleichungen'), b('Wirtschaft', 'Letzte Stunde: Kaufvertrag'), b('Deutsch', 'Letzte Stunde: Erörterung')],
      dauer: '2 bis 3'
    }
  },
  {
    id: 'einstieg-ja-nein-begruendung', sorte: 'vorlage', titel: 'Ja oder Nein mit Begründung', kurz: 'Strittige These: erst abstimmen, dann zwei Freiwillige begründen. Zwei Folien in einer Folge.',
    folien: [
      { art: 'janein', text: 'These: Hausaufgaben sollten abgeschafft werden.' },
      { art: 'frei', text: 'Begründe deine Antwort in einem Satz.' }
    ],
    hilfe: {
      zweck: 'Eine strittige These wird zuerst offen abgestimmt, dann begründet. So hat jede Person eine Meinung, bevor die Diskussion beginnt.',
      vorbereitung: ['Die These in der ersten Folie umformulieren. Sie sollte zwei Seiten haben.', 'Die zweite Folie kann bleiben.'],
      ablauf: { du: 'Erste Folie starten und beenden, Verteilung zeigen, zweite Folie starten, zwei Freiwillige oder gezielt eine Ja- und eine Nein-Stimme vorlesen lassen.', klasse: 'Ja, Nein oder Weiß nicht antippen, danach einen Satz schreiben.', tafel: 'Drei Balken, danach die Begründungen ohne Namen.' },
      beispiele: [b('Politik', 'Das Wahlalter sollte auf 16 sinken.'), b('Wirtschaft', 'Ein Mindestlohn schadet kleinen Betrieben.'), b('Englisch', 'English should be the only language in the office.'), b('Deutsch', 'Ist das Ende der Geschichte gerecht?')],
      dauer: '5 bis 8'
    }
  },
  {
    id: 'einstieg-beispiel-schaetzen', sorte: 'beispiel', titel: 'Beispiel: Schätzfrage', kurz: 'Fertig ausgefüllt: Wie viel Prozent der Erde sind von Wasser bedeckt? Mit Lösung.', fach: 'Politik',
    folien: [{ art: 'schaetzen', text: 'Wie viel Prozent der Erdoberfläche sind von Wasser bedeckt?', richtig: 71 }],
    hilfe: {
      zweck: 'Zeigt, wie eine Schätzfrage aussieht: Frage mit Einheit im Text, Lösung eingetragen.',
      vorbereitung: ['Frage und Lösung durch eigene ersetzen, die Einheit steht in der Frage („in Prozent“, „in Millionen“).', 'Gute Schätzfragen haben eine überprüfbare Zahl und einen Überraschungseffekt.'],
      ablauf: { du: 'Starten, beenden, dann die Lösung zeigen.', klasse: 'Eine Zahl eintippen.', tafel: 'Streuung aller Schätzungen, Mitte und nächste Schätzung, nach der Auflösung die richtige Zahl.' },
      beispiele: [b('Mathematik', 'Wie viele Sekunden hat ein Schultag mit 6 Stunden zu 45 Minuten?'), b('Wirtschaft', 'Wie viel Prozent der Beschäftigten in Deutschland arbeiten in Teilzeit?'), b('Politik', 'Wie viele Abgeordnete hat der Bundestag mindestens?'), b('Englisch', 'Wie viele Menschen sprechen weltweit Englisch (in Millionen)?')],
      dauer: '2 bis 3'
    }
  },
  {
    id: 'einstieg-beispiel-fehler', sorte: 'beispiel', titel: 'Beispiel: Fehlerdetektiv', kurz: 'Fertig ausgefüllt: sechs englische Sätze, drei davon mit Fehler. Mit Korrektur.', fach: 'Englisch',
    folien: [{
      art: 'fehler', text: 'Welche Sätze enthalten einen Fehler? Markiere sie und verbessere sie.',
      optionen: ['She don’t like coffee.', 'We went to Berlin last week.', 'He has lived here since three years.', 'Their house is bigger than ours.', 'I have saw that film already.', 'Can you help me, please?'],
      korrekturen: ['She doesn’t like coffee.', '', 'He has lived here for three years.', '', 'I have seen that film already.', '']
    }],
    hilfe: {
      zweck: 'Fehler suchen und verbessern. Gut für Grammatik, Rechenwege oder Fakten, wenn jeder Satz oder Schritt eine Zeile ist.',
      vorbereitung: ['2 bis 8 Zeilen, ein Teil mit Fehler und Korrektur, die übrigen ohne Korrektur.', 'Richtige Sätze lässt du in der Korrektur leer, so erkennt L.E.O. sie als richtig.', 'Pro Zeile höchstens 120 Zeichen.'],
      ablauf: { du: 'Starten, beenden, auflösen und die Trefferquote je Zeile besprechen.', klasse: 'Falsche Sätze markieren und die Korrektur eintippen.', tafel: 'Sätze mit Trefferquote, danach die richtige Fassung.' },
      beispiele: [b('Englisch', 'Sätze mit Zeit- oder Verbfehlern'), b('Mathematik', 'Fünf Rechenschritte, in einem steckt der Fehler'), b('Deutsch', 'Kommafehler und Schreibweisen'), b('Politik', 'Aussagen zur Verfassung, eine davon falsch'), b('Wirtschaft', 'Buchungssätze mit falscher Seite')],
      dauer: '4 bis 6'
    }
  }
];

/** Bereinigte Folien einer Vorlage (geht durch dieselbe Prüfung wie jede Folge). */
export function einstiegFolien(e: Einstieg): MitVorlage[] {
  return e.folien.map((v) => {
    const ok = frageGueltig(structuredClone(v));
    if (typeof ok === 'string') throw new Error(`Einstieg ${e.id}: ${ok}`);
    return ok;
  });
}

/** Aus einer Vorlage eine neue Aktivität für „Meine Sammlung“ machen. Immer eine neue Id, nichts wird überschrieben. */
export function einstiegAlsRunde(e: Einstieg, id: string, jetzt = new Date().toISOString()): MitRunde {
  return { id, art: 'folge', titel: e.titel.replace(/^Beispiel: /, ''), folien: einstiegFolien(e), erstellt: jetzt, geaendert: jetzt, ...(e.fach ? { fach: e.fach } : {}) };
}
