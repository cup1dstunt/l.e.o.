// Hilfekarten zu allen Mitmach-Arten (Phase 2, P2-0/P2-1, 18.12.2026). Eine Quelle für Fragezeichen, Hilfeseite und Probelauf.
// Texte selbst formuliert, Beispiele fachübergreifend (Englisch, Deutsch, Mathematik, Politik, Wirtschaft u. a.). Reine Daten, kein Original-
// material. Pflichttest in tests/mithilfe.test.ts: Jede Art aus PLAN_ARTEN hat eine vollständige Karte.
import type { MitArt } from './typen.ts';

export interface MitHilfe {
  /** Ein Satz: wozu dieses Format gut ist. */
  zweck: string;
  /** Was du vorher festlegen oder bereithalten musst (kurz, 1 bis 4 Punkte). */
  vorbereitung: string[];
  /** So läuft es ab: was du tust, was die Klasse tut, was die Tafel zeigt. */
  ablauf: { du: string; klasse: string; tafel: string };
  /** Was am Ende entsteht und was davon bleibt. */
  ergebnis: string;
  /** Beispiele aus verschiedenen Fächern. */
  beispiele: { fach: string; text: string }[];
  /** Grobe Dauer in Minuten, als Text. */
  dauer: string;
}

const b = (fach: string, text: string) => ({ fach, text });

export const MIT_HILFE: Partial<Record<MitArt, MitHilfe>> = {
  umfrage: {
    zweck: 'Die Klasse wählt eine von bis zu 6 Möglichkeiten. Du siehst sofort, wie die Meinungen oder Kenntnisse verteilt sind.',
    vorbereitung: ['Eine Frage formulieren.', '2 bis 6 Antworten festlegen.', 'Für mehrere Fragen nacheinander legst du im Ablauf weitere Umfragen an.'],
    ablauf: { du: 'Starten, Zähler beobachten, Ergebnis zeigen und beenden.', klasse: 'Am Handy eine Antwort antippen.', tafel: 'Frage mit QR-Code und Code, danach Balken je Antwort.' },
    ergebnis: 'Balken mit Anzahl und Anteil. Mit Namen siehst du als Lehrkraft, wer was gewählt hat. Nichts davon landet in den Noten.',
    beispiele: [b('Englisch', 'Which tense fits: “I ___ there since 2019”? (A) live (B) have lived (C) am living'), b('Politik', 'Welche Aussage über den Bundesrat stimmt?'), b('Wirtschaft', 'Was würdest du bei sinkender Nachfrage zuerst tun?')],
    dauer: '2 bis 5'
  },
  janein: {
    zweck: 'Schnelle Stimmungs- oder Wissensabfrage mit drei Antworten: Ja, Nein, Weiß nicht.',
    vorbereitung: ['Eine Frage, die sich mit Ja oder Nein beantworten lässt.'],
    ablauf: { du: 'Starten und nach der Antwortzeit beenden.', klasse: 'Ja, Nein oder Weiß nicht antippen.', tafel: 'Drei große Balken.' },
    ergebnis: 'Verteilung der drei Antworten. Gut als Einstieg in eine Diskussion.',
    beispiele: [b('Deutsch', 'Ist die Figur im Gedicht glaubwürdig?'), b('Mathematik', 'Ist 0,3 größer als 1/4?'), b('Wirtschaft', 'Sollte der Mindestlohn steigen?')],
    dauer: '1 bis 2'
  },
  skala: {
    zweck: 'Die Klasse schätzt sich oder eine Aussage auf einer Skala von 1 bis 5 ein.',
    vorbereitung: ['Eine Aussage, bei der 1 „gar nicht“ und 5 „voll und ganz“ bedeutet.'],
    ablauf: { du: 'Starten und Ergebnis zeigen.', klasse: 'Eine Zahl von 1 bis 5 antippen.', tafel: 'Verteilung der Stufen, Mittelwert.' },
    ergebnis: 'Verteilung und Durchschnitt. Eignet sich als Vorher/Nachher bei zweimaliger Abfrage.',
    beispiele: [b('Mathematik', 'Ich kann Gleichungen mit Klammern lösen.'), b('Englisch', 'Ich traue mir ein Gespräch ohne Notizen zu.'), b('Politik', 'Ich fühle mich gut informiert zur Wahl.')],
    dauer: '1 bis 2'
  },
  quiz: {
    zweck: 'Eine Frage mit einer richtigen Antwort. Die Auflösung zeigst du erst, wenn alle geantwortet haben.',
    vorbereitung: ['Frage, 2 bis 6 Antworten, die richtige markieren.', 'Optional im Quiz-Studio mehrere Fragen mit Level und Rangliste bauen.'],
    ablauf: { du: 'Starten, auf Antworten warten, auflösen.', klasse: 'Eine Antwort antippen.', tafel: 'Frage mit Antworten, nach der Auflösung die richtige Antwort und die Verteilung.' },
    ergebnis: 'Anteil richtig und Verteilung. Im Quiz-Wettkampf kommen Punkte und Rangliste dazu.',
    beispiele: [b('Mathematik', 'Welche Zahl ist eine Primzahl?'), b('Englisch', 'Which word is a synonym for “enormous”?'), b('Wirtschaft', 'Was gehört zum Umlaufvermögen?')],
    dauer: '2 bis 4'
  },
  schaetzen: {
    zweck: 'Die Klasse schätzt eine Zahl. Danach zeigst du die richtige und seht, wie nah die Gruppe lag.',
    vorbereitung: ['Frage mit einer Zahl als Antwort.', 'Optional die richtige Zahl eintragen.'],
    ablauf: { du: 'Starten, Antworten sammeln, richtige Zahl zeigen.', klasse: 'Eine Zahl eintippen.', tafel: 'Streuung der Schätzungen, nach der Auflösung die richtige Zahl.' },
    ergebnis: 'Verteilung und Mittelwert der Schätzungen, Abstand zur richtigen Zahl.',
    beispiele: [b('Wirtschaft', 'Wie viele Menschen reisen pro Jahr nach Berlin?'), b('Mathematik', 'Wie viele Sekunden hat ein Schuljahr?'), b('Politik', 'Wie hoch ist die Wahlbeteiligung der letzten Bundestagswahl?')],
    dauer: '2 bis 3'
  },
  reihenfolge: {
    zweck: 'Schritte, Ereignisse oder Satzteile in die richtige Reihenfolge bringen.',
    vorbereitung: ['3 bis 8 Einträge in der richtigen Reihenfolge eingeben, L.E.O. mischt sie.'],
    ablauf: { du: 'Starten, nach der Antwortzeit auflösen.', klasse: 'Die Einträge in der Reihenfolge antippen.', tafel: 'Frage, nach der Auflösung die richtige Reihenfolge und wie viele sie hatten.' },
    ergebnis: 'Anteil mit richtiger Reihenfolge.',
    beispiele: [b('Deutsch', 'Handlungsschritte einer Erzählung ordnen'), b('Wirtschaft', 'Schritte vom Angebot bis zur Rechnung'), b('Mathematik', 'Lösungsschritte einer Gleichung')],
    dauer: '3 bis 5'
  },
  zuordnen: {
    zweck: 'Begriffe den richtigen Kategorien zuordnen.',
    vorbereitung: ['2 bis 5 Kategorien.', 'Bis zu 10 Begriffe mit der richtigen Kategorie.'],
    ablauf: { du: 'Starten, nach der Antwortzeit auflösen.', klasse: 'Jedem Begriff eine Kategorie antippen.', tafel: 'Begriffe mit Kategorien, nach der Auflösung die richtige Zuordnung.' },
    ergebnis: 'Anteil richtig je Begriff, so siehst du Stolpersteine.',
    beispiele: [b('Englisch', 'Wörter nach Wortart: noun, verb, adjective'), b('Politik', 'Aufgaben nach Bund, Land, Kommune'), b('Wirtschaft', 'Kosten nach fix oder variabel')],
    dauer: '3 bis 5'
  },
  mehrfach: {
    zweck: 'Mehrere Antworten sind richtig. Teilpunkte für richtig gesetzte Kreuze.',
    vorbereitung: ['3 bis 6 Antworten, mindestens zwei richtig und mindestens eine falsch.'],
    ablauf: { du: 'Starten und auflösen.', klasse: 'Alle passenden Antworten antippen, dann abschicken.', tafel: 'Antworten und nach der Auflösung die richtigen mit Trefferquote.' },
    ergebnis: 'Durchschnittliche Punktzahl und Verteilung je Antwort.',
    beispiele: [b('Englisch', 'Which phrases suit a formal email?'), b('Deutsch', 'Welche Mittel sind Stilmittel der Übertreibung?'), b('Politik', 'Welche Grundrechte stehen im Grundgesetz?')],
    dauer: '3 bis 4'
  },
  luecken: {
    zweck: 'Fehlende Wörter in einem Text ergänzen, bis zu 20 Lücken.',
    vorbereitung: ['Text mit ___ für jede Lücke (bis 300 Zeichen).', 'Je Lücke die Lösung, Alternativen mit | trennen.'],
    ablauf: { du: 'Starten und auflösen.', klasse: 'Für jede Lücke ein Wort eintippen.', tafel: 'Text mit den Lücken, nach der Auflösung die Lösungen und der Anteil richtig je Lücke.' },
    ergebnis: 'Anteil richtig je Lücke, Großschreibung ist egal.',
    beispiele: [b('Englisch', 'She ___ to work by train yesterday.'), b('Mathematik', 'Die Summe der Winkel im Dreieck beträgt ___ Grad.'), b('Wirtschaft', 'Der Gewinn ist der Unterschied zwischen ___ und ___.')],
    dauer: '3 bis 6'
  },
  wortwolke: {
    zweck: 'Alle nennen bis zu drei Wörter. Häufige Wörter erscheinen größer.',
    vorbereitung: ['Eine offene Frage, auf die kurze Wörter passen.'],
    ablauf: { du: 'Starten, Wolke wachsen lassen, beenden.', klasse: 'Bis zu 3 Wörter eintippen.', tafel: 'Wortwolke, die laufend wächst.' },
    ergebnis: 'Häufigste Begriffe auf einen Blick, ohne Wertung.',
    beispiele: [b('Deutsch', 'Was fällt dir zu „Heimat“ ein?'), b('Politik', 'Welche Begriffe verbindest du mit Demokratie?'), b('Wirtschaft', 'Was gehört zu einem guten Arbeitsplatz?')],
    dauer: '2 bis 4'
  },
  frei: {
    zweck: 'Eine kurze, freie Antwort in eigenen Worten.',
    vorbereitung: ['Eine offene Frage.'],
    ablauf: { du: 'Starten, mitlesen, einzelne Antworten zeigen.', klasse: 'Einen kurzen Text eintippen.', tafel: 'Die eingegangenen Antworten, gemischt.' },
    ergebnis: 'Sammlung der Antworten, mit Namen nur für dich sichtbar.',
    beispiele: [b('Mathematik', 'Erkläre in einem Satz, was eine Funktion ist.'), b('Englisch', 'Describe your weekend in two sentences.'), b('Politik', 'Warum wählst du, oder warum nicht?')],
    dauer: '3 bis 5'
  },
  fragen: {
    zweck: 'Alle stellen Fragen. Die anderen stimmen hoch, die wichtigste steht oben.',
    vorbereitung: ['Optional ein Thema oder eine Einleitung.'],
    ablauf: { du: 'Starten, Fragen nacheinander besprechen.', klasse: 'Fragen eintippen und Fragen der anderen hochstimmen.', tafel: 'Fragen nach Stimmen sortiert.' },
    ergebnis: 'Rangliste der Fragen, anonym möglich.',
    beispiele: [b('Mathematik', 'Was ist beim Thema noch unklar?'), b('Politik', 'Welche Fragen hast du an die Gastrednerin?'), b('Deutsch', 'Welche Fragen bleiben nach dem Text offen?')],
    dauer: '5 bis 10'
  },
  galerie: {
    zweck: 'Gruppen schicken ein Ergebnis. Du zeigst alle nebeneinander, sobald du freigibst.',
    vorbereitung: ['Arbeitsauftrag formulieren.', 'Wählen, ob pro Gruppe ein Gerät abgibt.', 'Abgabe als Text; Bilder gehen über Interaktiv › Galerie erstellen.'],
    ablauf: { du: 'Starten, Gruppen arbeiten lassen, Ergebnisse prüfen, freigeben.', klasse: 'Jede Gruppe schickt ihr Ergebnis von einem Gerät ab. Bis zur Freigabe sieht niemand die Abgaben der anderen.', tafel: 'Vor der Freigabe nur der Eingang, danach alle Ergebnisse als Kacheln.' },
    ergebnis: 'Alle Gruppenergebnisse an der Tafel. Einzelne kannst du ausblenden.',
    beispiele: [b('Englisch', 'Jede Gruppe schreibt eine Werbeanzeige.'), b('Politik', 'Jede Gruppe fasst ein Thema in drei Sätzen zusammen.'), b('Mathematik', 'Jede Gruppe zeigt ihren Lösungsweg.')],
    dauer: '10 bis 20'
  },
  ampel: {
    zweck: 'Die Klasse zeigt jederzeit, wie gut sie mitkommt: alles klar, unsicher, ich hänge.',
    vorbereitung: ['Keine. Du kannst jederzeit starten.'],
    ablauf: { du: 'Starten und im Unterricht gelegentlich zur Tafel schauen.', klasse: 'Ampelfarbe antippen, jederzeit änderbar.', tafel: 'Ampel mit Anteilen.' },
    ergebnis: 'Aktuelle Stimmung der Klasse, nicht benotet.',
    beispiele: [b('Mathematik', 'Während einer Erklärung'), b('Englisch', 'Beim Lesen eines Textes'), b('Wirtschaft', 'Bei einer längeren Fallbearbeitung')],
    dauer: 'läuft nebenher'
  },
  linie: {
    zweck: 'Zu einer These Zustimmung per Regler zeigen. Nach der Diskussion nochmals fragen und vergleichen.',
    vorbereitung: ['Eine These formulieren.'],
    ablauf: { du: 'Erste Runde, Diskussion, zweite Runde mit Vergleich.', klasse: 'Regler zwischen Ablehnung und Zustimmung setzen.', tafel: 'Punkte entlang der Linie, in der zweiten Runde mit Verschiebung.' },
    ergebnis: 'Verteilung und Verschiebung der Meinung.',
    beispiele: [b('Politik', 'Wahlen mit 16 sind eine gute Idee.'), b('Deutsch', 'Die Hauptfigur trifft die richtige Entscheidung.'), b('Wirtschaft', 'Homeoffice sollte ein Recht für alle sein.')],
    dauer: '5 bis 10'
  },
  feedback: {
    zweck: 'Rückmeldung zu einer Präsentation nach bis zu 5 Kriterien, ohne Note.',
    vorbereitung: ['Wer präsentiert.', 'Kriterien wählen oder eigene eintragen.'],
    ablauf: { du: 'Starten, beenden, Rückmeldungen vorlesen oder ausgeben.', klasse: 'Je Kriterium einschätzen, optional Text.', tafel: 'Durchschnitt je Kriterium und Kommentare.' },
    ergebnis: 'Rückmeldung für die präsentierende Gruppe, nicht für die Noten.',
    beispiele: [b('Englisch', 'Presentation: structure, pronunciation, eye contact'), b('Wirtschaft', 'Pitch: Idee, Aufbau, Überzeugungskraft'), b('Deutsch', 'Referat: Verständlichkeit, Quellen, Auftreten')],
    dauer: '3 bis 5 je Präsentation'
  },
  themen: {
    zweck: 'Themen oder Referate verteilen. Wer zuerst kommt, bekommt den Platz.',
    vorbereitung: ['Themenzeilen eingeben.', 'Plätze je Thema festlegen (1 bis 5).'],
    ablauf: { du: 'Starten und beenden, wenn alle gewählt haben.', klasse: 'Ein Thema antippen, solange Plätze frei sind.', tafel: 'Themen mit freien Plätzen, später wer welches Thema hat.' },
    ergebnis: 'Verteilung der Themen, mit Namen für dich einsehbar.',
    beispiele: [b('Politik', 'Referatsthemen zu Parteien'), b('Englisch', 'Unit 7 Präsentationsthemen'), b('Wirtschaft', 'Fallstudien zu Unternehmen')],
    dauer: '3 bis 5'
  },
  bildpunkt: {
    zweck: 'Auf einem Bild einen Punkt setzen und die Markierungen der Klasse vergleichen.',
    vorbereitung: ['Ein Bild (JPEG) hochladen.', 'Eine Frage dazu.'],
    ablauf: { du: 'Starten und Ergebnis zeigen.', klasse: 'Einen Punkt auf das Bild setzen.', tafel: 'Das Bild mit allen Punkten.' },
    ergebnis: 'Wolke aus Markierungen, zeigt, worauf die Klasse schaut.',
    beispiele: [b('Mathematik', 'Wo siehst du den Fehler in der Skizze?'), b('Politik', 'Welcher Teil der Karikatur ist entscheidend?'), b('Englisch', 'Find the object that is mentioned in the text.')],
    dauer: '3 bis 5'
  },
  mindmap: {
    zweck: 'Begriffe an Ästen sammeln und bündeln.',
    vorbereitung: ['Thema und Äste (Oberbegriffe) festlegen.'],
    ablauf: { du: 'Starten, Äste wachsen lassen.', klasse: 'Zu jedem Ast einen Begriff schreiben.', tafel: 'Mindmap, häufige Begriffe größer.' },
    ergebnis: 'Gemeinsame Mindmap mit Häufigkeiten.',
    beispiele: [b('Deutsch', 'Zentrales Thema „Medien“ mit Ästen Chancen, Risiken'), b('Wirtschaft', 'Marketing-Mix mit den vier Ps'), b('Politik', 'Europäische Union mit Institutionen')],
    dauer: '5 bis 10'
  },
  escape: {
    zweck: 'Rätsel lösen, Tipps nutzen und Schlösser öffnen.',
    vorbereitung: ['Rätsel mit Lösungen und optionalen Tipps anlegen.'],
    ablauf: { du: 'Starten und Fortschritt beobachten.', klasse: 'Rätsel lösen, bei Bedarf Tipp nehmen.', tafel: 'Fortschritt der Klasse.' },
    ergebnis: 'Anzahl geöffneter Schlösser.',
    beispiele: [b('Mathematik', 'Rechenrätsel mit Codeschloss'), b('Englisch', 'Vocabulary puzzle'), b('Politik', 'Fragen zu den Grundrechten')],
    dauer: '10 bis 20'
  },
  duell: {
    zweck: 'Zwei Personen spielen an einem Gerät dieselben Wörter gegeneinander.',
    vorbereitung: ['Wörter oder Fragen mit Lösungen eintragen.'],
    ablauf: { du: 'Starten, Paare bilden lassen.', klasse: 'Zu zweit am Gerät abwechselnd antworten.', tafel: 'Trefferquote je Wort und Paar.' },
    ergebnis: 'Trefferquote, zeigt schwere Wörter.',
    beispiele: [b('Englisch', 'Vokabelduell Unit 5'), b('Mathematik', 'Formeln zuordnen'), b('Wirtschaft', 'Fachbegriffe erklären')],
    dauer: '5 bis 10'
  },
  tps: {
    zweck: 'Erst selbst nachdenken, dann zu zweit austauschen, dann eine gemeinsame Antwort teilen.',
    vorbereitung: ['Eine Frage.', 'Optional eigene Impulse für jede Phase.'],
    ablauf: { du: 'Starten und die Phasen begleiten.', klasse: 'Think: allein. Pair: zu zweit. Share: gemeinsame Antwort schicken.', tafel: 'Die gemeinsamen Antworten.' },
    ergebnis: 'Gemeinsame Antworten der Paare.',
    beispiele: [b('Deutsch', 'Wie wirkt der Schluss des Textes?'), b('Politik', 'Welche Folgen hat eine Wahlrechtsreform?'), b('Mathematik', 'Welche Lösungswege gibt es?')],
    dauer: '5 bis 10'
  },
  interview: {
    zweck: 'Abwechselnd fragen und Antworten festhalten.',
    vorbereitung: ['Fragen für das Interview.'],
    ablauf: { du: 'Starten und Zeit geben.', klasse: 'Person A fragt, B antwortet und umgekehrt, Notizen am Gerät.', tafel: 'Zusammenfassung der Antworten.' },
    ergebnis: 'Festgehaltene Antworten je Paar.',
    beispiele: [b('Englisch', 'Talk about your last holiday'), b('Wirtschaft', 'Interview zum Praktikum'), b('Politik', 'Meinungen zu einem Gesetz')],
    dauer: '5 bis 10'
  },
  zufall: {
    zweck: 'Erleben, wie sich relative Häufigkeiten bei vielen Versuchen der Wahrscheinlichkeit nähern.',
    vorbereitung: ['Münze, Würfel oder Augensumme wählen.', 'Versuche je Handy festlegen. Für das Gesetz der großen Zahlen erst 5, dann 50.'],
    ablauf: { du: 'Vorher eine Vermutung einholen, dann starten und mit den gestrichelten Marken vergleichen.', klasse: 'Einmal antippen, Ergebnisse ansehen, abschicken.', tafel: 'Säulen aller Versuche und die Wahrscheinlichkeit je Ergebnis.' },
    ergebnis: 'Die relativen Häufigkeiten der ganzen Klasse. Keine Note.',
    beispiele: [b('Mathematik', 'Ist die 7 bei zwei Würfeln wirklich am häufigsten?'), b('Wirtschaft', 'Qualitätskontrolle: Schwankung bei kleinen Stichproben'), b('Sozialkunde', 'Warum kleine Umfragen täuschen können')],
    dauer: '5 bis 10'
  },
  daten: {
    zweck: 'Eigene Daten der Klasse auswerten: Lagemaße und Streuung an Zahlen, die alle kennen.',
    vorbereitung: ['Eine unverfängliche Frage nach einer Zahl stellen und die Einheit nennen.'],
    ablauf: { du: 'Starten, dann Mittelwert und Median vergleichen und nach Ausreißern fragen.', klasse: 'Eine Zahl eintippen.', tafel: 'Punktdiagramm, Boxplot und Kennzahlen, ohne Namen.' },
    ergebnis: 'Mittelwert, Median, Quartile, Minimum und Maximum. Keine Note.',
    beispiele: [b('Mathematik', 'Schulweg in Minuten'), b('Wirtschaft', 'Geschätzter Preis eines Warenkorbs'), b('Englisch', 'Minutes of English you hear per day')],
    dauer: '5 bis 10'
  },
  graph: {
    zweck: 'Verstehen, wie die Parameter einen Graphen verändern: Alle stellen ihre Kurve so ein, dass sie auf der Vorgabe liegt.',
    vorbereitung: ['Gerade oder Parabel wählen und den Zielgraphen mit den Reglern einstellen.', 'Für mehr Nachdenken die eigene Kurve beim Einstellen verdecken.'],
    ablauf: { du: 'Starten, warten, dann beenden und häufige Abweichungen besprechen.', klasse: 'Regler verstellen, bis der Graph passt, dann abschicken.', tafel: 'Vorgabe und alle Kurven übereinander, ohne Namen.' },
    ergebnis: 'Wie viele den Graphen getroffen haben und wo die Parameter verwechselt werden. Keine Note.',
    beispiele: [b('Mathematik', 'Steigung und y-Achsenabschnitt einer Geraden'), b('Mathematik', 'Scheitelpunkt und Streckfaktor einer Parabel'), b('Wirtschaft', 'Kostengerade mit fixen und variablen Kosten'), b('Physik', 'Weg-Zeit-Gerade einer Bewegung')],
    dauer: '5 bis 10'
  },
  infogap: {
    zweck: 'Zwei Personen haben verschiedene Informationen und lösen die Aufgabe nur, indem sie miteinander sprechen.',
    vorbereitung: ['Einen gemeinsamen Auftrag formulieren.', 'Für jede Karte die Infos, die nur diese Person kennt.', 'Freiwillig: die Lösung für die Besprechung.'],
    ablauf: { du: 'Starten, warten bis alle da sind, „Karten verteilen“, danach aufdecken.', klasse: 'Eigene Karte lesen, nicht zeigen, erzählen und fragen, Lösung eintragen.', tafel: 'Die Gruppen, nach dem Aufdecken beide Karten und die Lösungen.' },
    ergebnis: 'Die eingetragenen Lösungen. Geübt wird das Sprechen, es gibt keine Note.',
    beispiele: [b('Englisch', 'Find a time for a meeting with two diaries'), b('Wirtschaft', 'Compare an order with a delivery note'), b('Politik', 'Zwei Quellen zum selben Ereignis zusammenführen')],
    dauer: '5 bis 10'
  },
  rollen: {
    zweck: 'Jede Person bekommt eine Rolle mit geheimem Ziel. Eine Person beobachtet mit Checkliste.',
    vorbereitung: ['Die Situation beschreiben.', 'Je Rolle die Ausgangslage und ein geheimes Ziel.', 'Checkliste für die Beobachtung.'],
    ablauf: { du: 'Starten, „Karten verteilen“, spielen lassen, Ziele aufdecken, Rollen tauschen.', klasse: 'Karte lesen, geheimes Ziel antippen, spielen. Die Beobachtung hakt ab.', tafel: 'Die Gruppen, nach dem Aufdecken Ziele und Checkliste.' },
    ergebnis: 'Wie oft die Punkte der Checkliste beobachtet wurden und die Kommentare.',
    beispiele: [b('Englisch', 'Complaint about a late delivery'), b('Wirtschaft', 'Gehaltsverhandlung im Betrieb'), b('Politik', 'Anhörung zu einem Bauprojekt')],
    dauer: '8 bis 15'
  },
  peer: {
    zweck: 'Rückmeldung geben und besprechen, am gemeinsamen Gerät.',
    vorbereitung: ['Fragen oder Kriterien für das Feedback.'],
    ablauf: { du: 'Starten und Zeit geben.', klasse: 'Zu zweit Rückmeldung notieren und besprechen.', tafel: 'Rückmeldungen zusammengefasst.' },
    ergebnis: 'Gesammelte Rückmeldungen, ohne Note.',
    beispiele: [b('Deutsch', 'Rückmeldung zu einem Textentwurf'), b('Englisch', 'Peer feedback on a short talk'), b('Wirtschaft', 'Feedback zu einem Angebot')],
    dauer: '5 bis 10'
  },
  werkstatt: {
    zweck: 'Entwurf überarbeiten und anonym einreichen.',
    vorbereitung: ['Arbeitsauftrag und Schritte zum Überarbeiten.'],
    ablauf: { du: 'Starten, Zeit geben, eingereichte Texte besprechen.', klasse: 'Entwurf überarbeiten, dann anonym einreichen.', tafel: 'Die Texte ohne Namen.' },
    ergebnis: 'Anonyme Texte zum gemeinsamen Besprechen. Läuft ohne Namen.',
    beispiele: [b('Deutsch', 'Erörterung überarbeiten'), b('Englisch', 'Application letter'), b('Politik', 'Leserbrief')],
    dauer: '10 bis 20'
  },
  belege: {
    zweck: 'Textstellen markieren und Belege vergleichen.',
    vorbereitung: ['Text in 2 bis 8 Stellen aufteilen.', 'Optional die passenden Stellen markieren.'],
    ablauf: { du: 'Starten und auflösen.', klasse: 'Passende Textstellen antippen.', tafel: 'Textstellen mit Anzahl der Markierungen.' },
    ergebnis: 'Welche Stellen die Klasse als Beleg sieht.',
    beispiele: [b('Deutsch', 'Belege für eine Charakterisierung'), b('Politik', 'Belege für eine Position in einem Zeitungstext'), b('Englisch', 'Evidence for the author’s opinion')],
    dauer: '3 bis 6'
  },
  fehler: {
    zweck: 'Die Klasse sucht Fehler in einer Reihe von Sätzen oder Schritten, markiert die falschen und schreibt die richtige Fassung. Du siehst sofort, welche Fehler übersehen werden.',
    vorbereitung: ['2 bis 8 Zeilen schreiben, jede höchstens 120 Zeichen: ein Satz, ein Rechenschritt oder eine Aussage.', 'Bei den fehlerhaften Zeilen die richtige Fassung als Korrektur eintragen. Richtige Zeilen bleiben ohne Korrektur.', 'Mindestens eine Zeile braucht eine Korrektur. Zwei bis drei Fehler bei fünf bis sechs Zeilen sind meist gut zu schaffen.', 'Für einen Fließtext mit Stellen zum Antippen nimmst du stattdessen die Textmarkierung.'],
    ablauf: { du: 'Starten, nach der Bearbeitungszeit beenden und auflösen. Dann besprichst du die Zeilen mit der geringsten Trefferquote.', klasse: 'Am Handy zu jeder Zeile entscheiden, ob sie falsch ist, und bei falschen Zeilen die Verbesserung eintippen.', tafel: 'Alle Zeilen mit Anteil der Klasse, die den Fehler gefunden hat. Nach der Auflösung steht die richtige Fassung daneben.' },
    ergebnis: 'Je Zeile die Trefferquote und die häufigsten Korrekturen. Nichts davon ist eine Note.',
    beispiele: [b('Englisch', 'Sechs Sätze zu Zeiten, drei mit Fehler: „He has lived here since three years.“'), b('Mathematik', 'Fünf Umformungsschritte einer Gleichung, in einem steckt ein Vorzeichenfehler'), b('Deutsch', 'Kurzer Text mit Komma- und Rechtschreibfehlern, ein Satz je Zeile'), b('Politik', 'Aussagen zum Grundgesetz, zwei davon falsch'), b('Wirtschaft', 'Buchungssätze, bei denen Soll und Haben vertauscht sind')],
    dauer: '4 bis 6'
  },
  argumente: {
    zweck: 'Pro und Contra mit Belegen sammeln.',
    vorbereitung: ['Eine These.'],
    ablauf: { du: 'Starten und Wand beobachten.', klasse: 'Seite wählen, Argument und Beleg schreiben.', tafel: 'Zwei Spalten mit Argumentkarten.' },
    ergebnis: 'Sammlung für eine Diskussion.',
    beispiele: [b('Politik', 'Tempolimit auf Autobahnen'), b('Deutsch', 'Erörterung'), b('Wirtschaft', 'Vier-Tage-Woche')],
    dauer: '5 bis 10'
  },
  karten: {
    zweck: 'Karten frei in Gruppen sortieren und Einordnungen vergleichen.',
    vorbereitung: ['Kategorien festlegen.', '2 bis 8 Karten.'],
    ablauf: { du: 'Starten, Einordnungen vergleichen.', klasse: 'Jede Karte einer Gruppe zuordnen.', tafel: 'Karten mit Verteilung auf die Gruppen.' },
    ergebnis: 'Zeigt, wo sich die Klasse uneins ist.',
    beispiele: [b('Wirtschaft', 'Kostenarten sortieren'), b('Politik', 'Positionen Parteien zuordnen'), b('Deutsch', 'Textsorten sortieren')],
    dauer: '3 bis 6'
  },
  budget: {
    zweck: 'Prioritäten durch Punktevergabe setzen.',
    vorbereitung: ['2 bis 6 Möglichkeiten.', 'Budget von 3, 5 oder 10 Punkten.'],
    ablauf: { du: 'Starten und beenden.', klasse: 'Punkte beliebig auf die Möglichkeiten verteilen.', tafel: 'Punkte je Möglichkeit.' },
    ergebnis: 'Rangfolge der Prioritäten.',
    beispiele: [b('Wirtschaft', 'Was ist bei einem Praktikumsplatz wichtig?'), b('Politik', 'Wofür sollte der Staat mehr Geld ausgeben?'), b('Deutsch', 'Welches Thema wollen wir als Nächstes behandeln?')],
    dauer: '2 bis 4'
  },
  lesen: {
    zweck: 'Leserennen: Die Klasse beantwortet Fragen zu einem Text im eigenen Tempo, auch in Teams.',
    vorbereitung: ['Lesetext und Aufgaben im Leserennen-Baukasten anlegen.'],
    ablauf: { du: 'Starten, Fortschritt beobachten, Ergebnis zeigen.', klasse: 'Aufgaben im eigenen Tempo lösen.', tafel: 'Fortschritt und Ergebnis der Teams.' },
    ergebnis: 'Fortschritt je Person oder Team.',
    beispiele: [b('Englisch', 'Reading comprehension'), b('Deutsch', 'Sachtext verstehen'), b('Politik', 'Zeitungsartikel')],
    dauer: '10 bis 20'
  }
};

export const hilfeZu = (art: MitArt): MitHilfe | undefined => MIT_HILFE[art];

/** Kurztext für Screenreader und Tooltip (ohne die ganze Karte). */
export function hilfeKurz(art: MitArt, fallback = ''): string {
  return MIT_HILFE[art]?.zweck ?? fallback;
}
