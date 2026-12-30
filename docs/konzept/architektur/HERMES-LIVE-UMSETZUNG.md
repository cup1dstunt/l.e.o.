# Hermes · zwei getrennte Änderungen nach der Messung

Jedes Paket in eigener Arbeitskopie ab aktuellem main umsetzen. Zuerst 4, danach 5 auf neuer Basis. AGENTS.md, E317 und E322 lesen. Basis-SHA und offene PRs abgleichen. Nur synthetische Daten. Keine sichtbaren Änderungen, kein Umbau von Datenbank, Abgleich, Journal, Verschlüsselung, Windows-Pilot oder CI. Falls sich doch etwas sichtbar ändern müsste, zuerst Vorher-Bild und separaten Nachher-Entwurf zur Freigabe vorlegen. Je Paket einen PR öffnen, keinen Merge oder Deployment ausführen.

## 4 · Live ohne Fantasieschule starten

**Ziel** ist ein inhaltlich identischer leerer Live-Start, ohne zuvor zwei Beispielkurse und die dazugehörigen Personen, Leistungen und Fehlzeiten zu generieren. Der normale Beispielbestand in L.E.O. bleibt erhalten.

1. Alle Aufrufe von `beispielDaten` in `app/src/lib/speicher.svelte.ts` einschließlich Rücksetzen und Fehlerpfaden prüfen. Einen kleinen gemeinsamen Startzustand mit denselben leeren Listen, derselben Version und denselben Einstellungen nutzen. Live bleibt eingerichtet. Vorhandene Bestände weder neu initialisieren noch migrieren.
2. Falls nötig die Kennungen `BEISPIEL_KURSE` aus dem Generator lösen. Vorhandene Exporte und die Erkennung von Testkursen in `hilfen.ts` erhalten. Keine mitgelieferten Unterrichtsbeispiele entfernen.
3. Gegen den bisherigen Live-Start mit festem Testdatum die gesamte Datenstruktur vergleichen, in der Vollausgabe beide Beispielkurse prüfen. Im Browser Ersteinrichtung, Sammlung nach Neuladen, Offline-Start und Abmeldung am fremden Rechner nachweisen. Der Generator darf in Live weder ausgeführt noch im ausgelieferten JavaScript enthalten sein. Auch fehlerhafte gespeicherte Daten dürfen keinen stillen Verlust auslösen.

## 5 · CSV-Helfer von WebUntis lösen

**Ziel** ist, dass die Live-Klassenliste weder das WebUntis-Importmodul noch das Sammelmodul für dessen Hilfsfunktionen benötigt. Eine Verschiebung identischen Codes ist keine gemessene Platzersparnis.

1. `datumLesen`, `geschlechtAus` und `tabelleLesen` aus den Importabhängigkeiten lösen. In `app/src/lib/csv.ts` und `app/src/lib/ui/KlassenDatei.svelte` nur die benötigten neutralen Helfer direkt importieren. Bestehende Aufrufer über Re-Exporte erhalten. Keine doppelte Implementierung. WebUntis-Automatik und Layout bleiben unangetastet.
2. Dieselben synthetischen CSV- und XLSX-Fälle vor und nach der Änderung vergleichen. Umlaute, Trennzeichen in Anführungszeichen, leere Werte, Datum, gleichnamige Personen und ungültige Zeilen abdecken. Namen, Zuordnung und lokale IDs bei Wiederholung erhalten. Abbruch lässt den Bestand unverändert.
3. In Live den Export von `klassen.json` und die Klassenwahl mit Schulcode prüfen, in L.E.O. den Stammdaten- und WebUntis-Import mit Testdaten. Die zuvor gemessenen Herkunftsmodule dürfen im Live-Build nur noch dann Code beitragen, wenn ein anderer belegter Pfad sie benötigt. Verbleibende Pfade benennen.

## Nachweis je PR

Die [Prüffolge](README.md) mit beiden Ausgaben nacheinander durchführen. Neue reguläre Tests im passenden npm-Skript registrieren. Die [Messung aus #285](https://github.com/cup1dstunt/l.e.o./pull/285) ab `d1d298f` vor und nach der Änderung in derselben Umgebung verwenden. Fehlt #285 auf main, das korrigierte Skript in einer separaten Messkopie nutzen und nicht im Produkt-PR mitliefern. Im Bericht Startseite, später geladene Dateien, Offline-Cache und gesamte JS-Größe getrennt ausweisen. Geteilte Dateien einmal zählen. Bei verschobenen Helfern auch das neue Modul messen. Keine Quellkarten, Profile oder Builds einchecken. Commit, Befehle, Ausfälle, verbleibende Risiken und Rückweg nennen.
