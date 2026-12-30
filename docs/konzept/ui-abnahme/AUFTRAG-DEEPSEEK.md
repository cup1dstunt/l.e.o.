# DeepSeek über Hermes · Hilfen für alle interaktiven Formate

Sofort parallel möglich. Von aktuellem main starten, AGENTS.md und [3d](README.md) lesen. Nur unter docs/konzept/methoden-inhalte/ arbeiten. Ein eigener PR ohne Änderungen an App, Oberfläche oder Abhängigkeiten.

1. Ermittele die tatsächlich auswählbaren Formate aus Sammlung und Registrierungen. Gleiche die stabilen IDs mit app/src/lib/mithilfe.ts und vorhandenen Beispielen ab. Dokumentiere Quelle, Aliase, fehlende oder veraltete Einträge. Ungeklärte Formate getrennt aufführen.
2. Liefere einen maschinenlesbaren JSON-Katalog pro ID mit Lernziel, Zeitspanne in Minuten, Sozialformen, Gruppengröße, benötigten Geräten und Eignung ohne Schülerhandys. Markiere geschätzte Zeiten. Leite „kurz und ohne Handys“ nachvollziehbar ab.
3. Beschreibe je Format den Nutzen in einem Satz, drei bis fünf Schritte für Lehrkraft und Klasse, eine Bildidee je Schritt, ein Musterergebnis und eine typische Stolperfalle. Verwende echte Bezeichnungen aus dem Programm.
4. Liefere je Format zwei fachlich verschiedene, vollständig ausgefüllte Beispiele. Verteile Politik, Mathematik, Wirtschaft, Deutsch, Naturwissenschaften und Englisch. Nutze erfundene Daten. Prüfe die Eingaben gegen die vorhandenen Editoren. Halte fest, welche Felder für Beispielübernahme und Probelauf verfügbar sind und wo Unterstützung fehlt. Keine Bedienelemente erfinden.
5. Lege eine kurze Feldbeschreibung und eine lokal ausführbare Prüfung ohne neue Pakete bei. Prüfe Abdeckung gegen die App, doppelte IDs, Pflichtfelder, Zeitgrenzen, Gerätewidersprüche und Fachvielfalt. Zeige mit fehlerhaften Testdaten, dass die Prüfung anschlägt. Im PR Prüfkommando, Ergebnis, Abdeckung und offene fachliche Fragen nennen.

Keine UI umsetzen oder mergen. Claude übernimmt die Anbindung erst nach inhaltlicher Prüfung und Bildfreigabe.
