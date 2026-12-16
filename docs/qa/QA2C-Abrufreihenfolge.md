# QA 2C – Abrufreihenfolge und Anschlussprüfung

## Befund und Reichweite

Der Prüfsatz [#203](https://github.com/cup1dstunt/l.e.o./pull/203) bei `bd4272e` liefert mit Seed 20261216 auf main `7331d2a` 87 bestandene, 61 fehlgeschlagene und 6 offene Prüfungen. Auf dem separaten Identitätspatch `defc6ff` sind es 94, 54 und 6. Die Zahlen beziehen sich auf 154 Fälle. C13-09 und C13-16 zeigen zusätzliche Sperren bei legitimen Korrekturen. C13-02/03/12/13 bleiben offen.

Der Branch `codex/qa2c-abgleich` setzt direkt auf main auf. Die drei Einstiegspunkte Mehr › WebUntis, Anmeldungen und Automatik teilen sich eine Sperre pro geöffnetem Datenbestand. Ein zweiter manueller Start zeigt eine Meldung. Die Automatik überspringt einen belegten Lauf. Auch bei einem Fehler wird die Sperre freigegeben.

Jedes mit `holen` erzeugte Paket erhält vor der ersten asynchronen Anfrage eine laufende Nummer. Erst nach erfolgreicher Übernahme wird diese Nummer für den jeweiligen Datenbestand im Arbeitsspeicher vermerkt. Ältere Pakete werden vor Rückfrage und Änderung zurückgewiesen. Die Reihenfolge bezieht sich auf den lokalen Abrufstart. Sie sagt nichts über die Aktualität der Daten auf dem Server aus. Es gibt keinen Schutz über mehrere Tabs, Geräte oder einen Neustart hinweg. Manuell gebaute Pakete ohne Sequenz bleiben kompatibel.

## Auftrag für DeepSeek in Hermes

Arbeite im eigenen offenen PR #203 ausschließlich unter `docs/qa/qa2c-tests/`. Kein Merge und keine Produktänderungen. Nur synthetische Daten, simulierte Zeit und Sitzungen, keine externen Dienste im Test. Verwende getrennte Arbeitskopien für main, den Identitätsbranch #204 und `codex/qa2c-abgleich`. Den kombinierten Stand zusätzlich nur lokal prüfen. SHA und App-Baum je Lauf angeben.

1. Unveränderten C07-Satz zuerst ausführen. Auf dem Abrufbranch sind acht von zehn Fällen grün. Untersuche die beiden übrigen Fälle und dokumentiere die alte und neue Testbedingung.
2. C07-08 verwendet beim Rückweg das ältere E-Paket erneut. Für die legitime Korrektur nach UE ein neues E-Paket abrufen. Unabhängig davon belegen, dass die Wiederverwendung des alten E-Pakets scheitert. C07-09 und c07-minimal.mts müssen den erwarteten Pruefstopp erkennen und vollständige Zustandsgleichheit einschließlich Zeitstempeln nachweisen. Andere Ausnahmen als Fehler zählen.
3. Überprüfe die realen Einstiegspunkte mit kontrolliert angehaltenen Promises. Alle neun Paarungen, Doppelklick, Seitenwechsel, Abmeldung, Entsperren, Netzfehler, abgelehnte Rückfrage und Wiederanlauf. Zähle Anmeldung, Abruf, Speicherung und Abmeldung je Lauf. Unterscheide Tests der Hilfsfunktion von Tests der tatsächlichen Aufrufwege. Fehlende Browserabdeckung benennen.
4. Überprüfe alle sechs Abschlussreihenfolgen für drei Pakete mit gleichem Zeitstempel und rückwärts laufender Uhr. Prüfe Kurz- und Vollabgleich, unabhängige Datenbestände, fehlgeschlagenen neueren Abruf, direkte und geprüfte Übernahme. Finde heraus, ob ein verworfenes Vollpaket nach einem Kurzabruf eine spätere vollständige Aktualisierung verhindert.
5. Prüfe C13-09 und C13-16 separat auf #204. Stelle je eine legitime Korrektur und eine gefährliche Verwechslung mit identischen Eingabefeldern gegenüber. Skizziere eine explizite Bestätigung pro Person, die Noten und Notizen schützt. Keine fachliche Freigabe aus Namensgleichheit ableiten.
6. Alle Gruppen erneut ausführen. Differenzen zum Ausgangsstand nach Ursache trennen. Frühere Tests, die ein altes Paket als Folgeabruf wiederverwenden, einzeln belegen. Kurzen Bericht mit Einzelbefehlen und offenen Risiken im eigenen PR aktualisieren.
