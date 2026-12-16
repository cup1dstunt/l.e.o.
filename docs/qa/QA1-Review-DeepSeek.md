# QA 1 · Gegenprüfung von DeepSeeks Datenproben

16.12.2026 · [PR 196](https://github.com/cup1dstunt/l.e.o./pull/196) auf [c1aec057](https://github.com/cup1dstunt/l.e.o./blob/c1aec057fa7ca0090da9489082f96096ca817aa8/docs/qa/DeepSeek-Befunde.md) · Produktstand 2736ced1 · Windows, Node 22.20 · ausschließlich synthetische Daten

**Als Bestandsaufnahme verwertbar.** Alle sieben Skripte wurden lokal ausgeführt, die Zeitzonenprobe zusätzlich in UTC. Die neun ausgegebenen Abweichungen sind reproduzierbar. Vier betreffen den Import, vier die Noten und eine die Fehlzeitenberechnung. Mehrere Proben prüfen bewusst, ob ein Fehler auftritt. Deshalb bedeuten weder „OK“ noch Exitcode 0 eine Produktfreigabe. Die 24 Einträge enthalten auch Risiken und offene Entscheidungen. Es gab keinen Zugriff auf die Schule.

## Zuerst absichern

Die [bisherigen P0-Befunde](QA1-Befunde.md) zum Sichtschutz und zur parallelen Bearbeitung bleiben bestehen. Für die nächste Runde kommen beim Import drei Prüfziele hinzu.

| Fall | Beobachtung | Abnahmekriterium für die Korrektur |
| --- | --- | --- |
| DS-01 und DS-04 | Ohne externe ID wird eine lokale Person ohne ID umbenannt und erhält eine fremde Fehlzeit. Bei doppelter ID gewinnt der letzte Name. | Fehlende oder widersprüchliche Schlüssel vor jeder Änderung erkennen. Lokale Daten unverändert lassen und betroffene Datensätze nachvollziehbar melden. |
| DS-02, ergänzend DS-06/07 | Bei 15 bisherigen Fehlzeiten entfernt ein Paket mit 12 Einträgen drei ohne Warnung. Bei 11 stoppt die Übernahme. Geplante Stunden sinken in einer anderen Probe von 24 auf 15. | Wegfall im gleichen Zeitraum vor Übernahme sichtbar machen. Unvollständige Antworten dürfen den letzten verlässlichen Stand nicht löschen. Auch eine echte Korrektur, einen leeren Erstimport und einen unveränderten Folgeimport prüfen. |
| DS-03 und DS-05 | Bei gleicher ID, vollständig anderem Namen und fehlendem Geburtsdatum bleiben altes Geburtsdatum und Note erhalten. Eine neue ID kann dagegen eine Dublette erzeugen. | Konflikte zur Prüfung vorlegen. Weder allein anhand des Namens zusammenführen noch bei einer Namensänderung Noten abtrennen. ID-Wiederverwendung ist ein simuliertes Szenario. |

**Zusatzprobe zu DS-02.** In probe-import.mts jeweils mit frischem Ausgangsstand die gekürzte Liste buchTrunc und danach buchTrunc.slice(1) durch holen, datencheck und geprueftUebernehmen schicken. 3 von 15 sind 20 %, 4 von 15 rund 27 %. Die bestehende Schwelle von mindestens drei Einträgen und mindestens 25 % erklärt den Unterschied. Die Anzahl allein belegt keine Vollständigkeit.

## Danach prüfen

- **DS-09 und DS-19 mit QA-03/04.** Um 09:30 stehen einer abgeschlossenen Stunde zwei Fehlstunden aus einer laufenden Doppelstunde gegenüber. Die Begrenzung auf 100 % verdeckt den Fehler. Vor Beginn, während und genau am Ende mit identischem Zeitbezug für Zähler und Nenner prüfen. Tabelle und Profil samt leerer Basis vergleichen.
- **DS-17 als P1 nachstellen.** Beim Einspielen in umgekehrter Reihenfolge setzt das ältere Paket „entschuldigt“ auf „offen“ zurück. Noch offen ist, ob sich manueller und automatischer Abgleich in der App so überschneiden. Zwei verzögert beantwortete Anfragen testen.
- **DS-08 und DS-11.** Die reguläre Prozenteingabe in der Kursseite speichert auch die Note. Für reine Prozentdaten zuerst einen realen Entstehungsweg prüfen. 70 % aus 80 und 60 sind nachvollziehbar, die erwartete OSZ-Note 0 liegt außerhalb der Skala 1 bis 6. Für UE sind 0 % und 4 % reproduzierbar. Vor einem festen Sollwert die Bewertungsregel klären.
- **DS-10/23 und DS-20.** Den Filter „ab 30 %“ getrennt von einer Warnung „über 30 %“ testen. Die Bedeutung von absentTime ohne weitere Angaben ist durch den Mock allein nicht geklärt.

Für automatisierte Regressionstests die ausgewählten Proben auf fachlich bestätigte Sollwerte umstellen und bei Abweichungen fehlschlagen lassen. Die ursprünglichen Diagnoseproben bleiben als Beleg erhalten.
