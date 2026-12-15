# Methodenkarten (E245)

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
