# Methodenkarten (E245, erweitert E248)

Aus der Methodenplanung im Stundenblatt entstehen druckbare Karten für Stationenlernen, Gruppenpuzzle und Gruppenarbeit mit Rollen. Kein eigener Planungsschritt: Die Angaben stammen aus „Methode“ im Stundenblatt.

## Bedienung
1. Stundenblatt › Methode › Methode wählen › Details öffnen › **Karten drucken**.
2. Vorschau: Karten an- oder abwählen, „Kompakt“ (zwei Spalten) oder „Groß“, bei Rollen die Zahl der Sätze (1–10).
3. **Drucken** öffnet das Druckfenster des Browsers. Für PDF dort „Als PDF speichern“ wählen. Es wird nie automatisch gedruckt.
4. Schließen oder Escape verwirft die Vorschau, die Planung bleibt unverändert.

## Inhalte
| Methode | Karte | Quelle |
|---|---|---|
| Stationen | Nummer, Titel, Pflicht/Wahl, Dauer, Auftrag, Material, Reihenfolge-Hinweis | Liste (Reihenfolge, `*`/„(Wahl)“, „· 10 Min.“), Auftrag, Material |
| Gruppenpuzzle | Thema, Auftrag, Material, Gruppengröße, Rückkehr in die Stammgruppe | Liste, Auftrag, Material, Gruppengröße, Feld „Rückkehr“ (nur wenn gefüllt) |
| Rollen | Rolle, Aufgaben | Liste |

Jede Listenzeile darf „Titel – Auftrag“ (Leerzeichen, Gedankenstrich, Leerzeichen) enthalten. Der Text nach dem Strich steht bei Stationen und Experten als Auftrag (vor dem gemeinsamen Auftrag), bei Rollen als Aufgaben. Fehlende Angaben fehlen auf der Karte, nichts wird ergänzt.

## Datenschutz
Es werden nur die genannten Felder gelesen (Positivliste in `lib/methodenkarten.ts`). Links (http, www, interne Adressen, IP-Adressen) werden aus dem Kartentext entfernt und in der Vorschau gemeldet. Gruppenzuteilungen, Schülernamen, Notizen, Lösungen, Zugangsdaten und Freigabecodes sind nicht Teil dieser Felder. Eigene Texte kann die Lehrkraft in der Vorschau prüfen; ein Name, den sie selbst in eine Liste schreibt, würde gedruckt. Nichts wird übertragen.

## Druck
Eigene Druckansicht: nur der Kartenbogen, keine Navigation. Schwarzweiß, dezente Schnittmarken als Linien (erscheinen auch ohne „Hintergrundgrafiken“), Karten brechen nicht mitten durch, lange Wörter und Aufträge werden vollständig umgebrochen. Es wird keine Seitengröße erzwungen; A4 ist die Standardgröße deutscher Browser.

## Grenzen
- Ein Auftrag je Methode gilt für alle Karten, zusätzlich zum Auftrag je Zeile.
- Eine einzelne Karte, die länger als eine Seite ist, wird vom Browser auf die nächste Seite umbrochen.
- Echter Druck auf Papier und iPad-Druckdialog sind nicht getestet, nur PDF-Ausgabe über Chromium und Tastatur/Bildschirm.

## MEDIAN-Vorlagen (E248)
Zusätzlich zu Stationen, Gruppenpuzzle und Rollen gibt es sechs Vorlagen, angelehnt an die MEDIAN-Kartenmethoden und Grafiz. Alles optional und frei änderbar, Texte eigene Fassung.

| Methode | Typ | Eintrag je Zeile | Druck |
|---|---|---|---|
| Sortieraufgabe, Dreiergespräch, Netzwerkspiel, Strukturlegen | Planungshilfe + Druckvorlage | Begriff (optional „Begriff – Hinweis“) | Ablaufkarte (3 bis 4 Schritte) + eine Begriffskarte je Zeile |
| Partnerinterview | Planungshilfe + Druckvorlage | Frage (optional „Frage – Hinweis“) | Ablaufkarte + eine Fragekarte je Zeile |
| Grafiz (Lernbild) | Technik + Druckvorlage | Thema (optional „Thema – Auftrag“) | Ein A4-Blatt je Zeile: Titel, Name/n (leer), Grafische Umsetzung, Notizen mit drei Kernaussagen, Zusammenfassung. Ohne Eintrag: ein leeres Blatt |

- Die Ablaufkarte steht in der Vorschau vorn und lässt sich abwählen. Gruppengröße, gemeinsamer Auftrag und Material stehen nur auf ihr.
- Grafiz: Fotos der Blätter können über Mitmachen › Galerie an der Tafel gezeigt werden. Die Methodenbeschreibung weist darauf hin, eine eigene Grafiz-Aktivität gibt es nicht.
- Nicht interaktiv gebaut: Die Methoden brauchen Papier und Gespräch. Wer eine Zeitvorgabe braucht, nutzt den Timer der Tafel.
- Offen: Welche der MEDIAN-Karten im Unterricht wirklich genutzt werden (die PDF besteht aus Bildern), ob ein Wiederholungs-Quiz aus den Begriffen sinnvoll wäre.
- Prüfen: `npm test` (Tests in `methodenkarten.test.ts`), im Browser `npm run medianvorlagen` (A4-PDFs nach `/tmp/leo-median` oder `LEO_BILDER`).

### Weitere Blätter (E250)
| Methode | Typ | Eintrag je Zeile | Druck |
|---|---|---|---|
| Placemat | Planungshilfe + Druckvorlage | Impulse (optional), Gruppengröße bestimmt 2 bis 6 Felder | Ein Blatt mit äußeren Feldern „Person n“ und Mitte; 1 bis 10 Blätter. Ohne Eintrag leeres Blatt |
| Mit Operatoren arbeiten | Technik + Druckvorlage | „Operator – Bedeutung“, Beispiel mit zehn Operatoren einsetzbar | Eine Tabelle, ohne Einträge kein Blatt. Hinweis auf abweichende Fach-Operatoren |
| Reflexion nach Klausur oder Test | Technik + Druckvorlage | Aufgabenbezeichnung (optional) | Vorbereitung, Ergebnis, Fehleranalyse, drei Ziele; ohne Eintrag sechs leere Zeilen |

Alle Blätter: eine A4-Seite je Blatt, Namensfelder leer, nichts wird gespeichert oder eingesammelt. Die Reflexion bleibt bei den Lernenden.
