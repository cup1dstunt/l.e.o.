# Leo Live · Speicher, Abgleich und Abmeldung

30.12.2026 · E319/E320 · L.E.O. und Leo Live 0.78 · Quellstand `ce1c4d0` aus #282. Die letzte Änderung an der Anwendung war `657a2b2`. [Auftrag](../../konzept/ui-abnahme/AUFTRAG-CODEX.md) · [Architektur](../../konzept/architektur/README.md)

## Gegenprobe nach E322 am 30.12.2026

Mit den Browser-Builds aus #284 (`51e6179`) und der aktualisierten Probe im strengen Modus blieben Kurse, Schüler, Fehlzeiten und Mitarbeit in Live bei null. Die persönliche Testanwendung enthielt 7 Kurse, 115 Schüler, 265 Fehlzeiten und 2115 Mitarbeitseinträge. Nach Abmeldung in A zeigte B die Ersteinrichtung ohne Namen oder Sitzungsschlüssel. Neuladen, Zurück und ein Neustart von Chromium mit demselben Profil gaben den Bestand nicht frei. Die persönlichen Zählwerte blieben erhalten. Bei einem vorhandenen persönlichen Konto am gemeinsamen Testdienst gab es beim geprüften Live-Start und Besuch der Datenkarte keinen persönlichen Abgleichaufruf.

[Umstellung und Grenzen](../../konzept/live-trennung/README.md) · [Wiederholung](#4--wiederholen-und-grenzen)

## Historischer Befund vor E322

**Ursprüngliche Empfehlung vor einem Schulpilot mit echten Daten** — Zwei Befunde zuerst beheben. Eine Anmeldung am persönlichen Abgleich kann den Verwaltungsbestand auf den Schulrechner holen. Bei „Fremder Rechner“ bleibt ein bereits entsperrtes zweites Fenster nach der Abmeldung benutzbar. Bis zur Gegenprobe nur lokale Testprofile mit Fantasiedaten verwenden. Diese Prüfung ändert keine Produktfunktion.

## 1 · Getrennte Adressen, gleiches Konto

**Beobachtung.** Zwei lokale Adressen mit unterschiedlichem Port, dasselbe frische Chromium-Profil. Beide Apps erreichten denselben lokalen Testdienst. Die Tabelle zeigt die Anzahl der Datensätze in IndexedDB. Es wurden weder einzelne Einträge noch Schlüssel protokolliert.

| Bestand | Kurse | Schüler | Fehlzeiten | Mitarbeit |
|---|---:|---:|---:|---:|
| Persönliches L.E.O. mit Fantasiesicherung | 7 | 115 | 265 | 2.115 |
| Leo Live mit eigener lokaler Einrichtung | 0 | 0 | 0 | 0 |
| Leo Live nach Anmeldung am selben Testkonto | 7 | 115 | 265 | 2.115 |

Die Anmeldung erfolgte ausdrücklich über „Ich nutze L.E.O. schon mit Server-Abgleich“. Die Übertragung erfordert in diesem Versuch Zugriff auf denselben Dienst und das passende Konto. Eine Windows-Anmeldung mit IServ allein löst sie nicht aus. Die Messung belegt lokal vorhandene Verwaltungsdaten. Ob eine bestimmte Ansicht diese Daten darstellen könnte, wurde nicht getestet.

**Ursache im Code.** [Anmeldung](../../../app/src/lib/ui/Anmeldung.svelte) und der Weg über „Mehr › Daten und Geräte“ verwenden den persönlichen Abgleich. In [kontoUebernehmen](../../../app/src/lib/speicher.svelte.ts) kommen alle Änderungen ab Stand null an. Die Filterung richtet sich nach den gemeinsamen [Objektarten](../../../app/src/lib/ablage.ts). Auch beim späteren Abgleich fehlt eine auf Unterrichtsmaterial begrenzte Auswahl. Die Trennung der Routen beim Bau schützt diesen Datenweg nicht. Das [Dockerfile](../../../app/Dockerfile) packt den Dienst weiterhin in beide Ausgaben. Welche Dienste und Volumes eine konkrete Schule verbindet, ist getrennt zu prüfen.

**Klassenwahl erhalten.** [KlassenWahl](../../../app/src/lib/ui/KlassenWahl.svelte) ruft über den Schul-Briefkasten mit Schulcode zuerst Klassenname, Anzahl und Stand ab. Erst die Wahl einer Klasse fordert ihre Namenspaare an. Der [Dienst](../../../app/abgleich/server.mjs) prüft für `POST /abgleich/mit/klassen` den Schulcode. Das belegt keine individuelle Kursberechtigung einer Lehrkraft. Die Schule muss die Freigabe und den Umfang der Liste klären. Der Weg benötigt weder Noten noch Fehlzeiten oder ein persönliches Abgleichkonto. Vor dem Anlegen einer Runde bleiben die gewählten Namen im Arbeitsspeicher des Fensters. Für gestartete Runden gelten die [Regeln des Briefkastens](../live-iserv/DATENLEBENSZYKLUS.md#klassenlisten).

## 2 · Abmeldung mit zwei Tabs

**Beobachtung.** A im Modus „Fremder Rechner“, B im selben Browserprofil mit demselben lokalen Live-Bestand entsperrt. In B unter Methoden einen erfundenen Namen einfügen. In A auf der Startseite „Unterricht beenden“ und „Jetzt beenden“ wählen.

| Zeitpunkt | Beobachtung |
|---|---|
| 2,2 Sekunden nach dem Wechsel auf die Abmeldeadresse | In B blieb der Name sichtbar und der Sitzungsschlüssel vorhanden. A war noch nicht bereit für die Neueinrichtung. |
| B neu geladen | Name leer, Methoden geöffnet, Entsperrmerkmal und Schlüssel im Tab noch vorhanden. Die Probe prüft nur das Vorhandensein des Schlüssels. |
| Zurück in A | Neueinrichtung sichtbar, Methoden gesperrt. |
| Chromium geschlossen und mit demselben Testprofil neu gestartet | Live zeigte die Neueinrichtung. Nach dem Entsperren des persönlichen L.E.O. auf der anderen Adresse waren die vier Zählwerte unverändert. |

**Ursache im Code.** [Unterrichtsende](../../../app/src/lib/unterrichtsende.svelte.ts) leert den aktuellen Zustand einschließlich der [eingefügten Namen](../../../app/src/lib/namen.svelte.ts). [Abmelden](../../../app/src/lib/fremd.svelte.ts) ruft am fremden Rechner `geraetLeeren` auf. Die [Datenbankverbindung](../../../app/src/lib/speicher/db.ts) besteht je Tab. Eine andere offene Verbindung kann die Löschung blockieren. In [geraetLeeren](../../../app/src/lib/speicher.svelte.ts) endet das Warten bei `onblocked` nach 1,5 Sekunden, auch bei `onerror` wird fortgefahren. Die Abmeldeadresse beweist daher keine abgeschlossene Löschung. Das Leeren von `sessionStorage` in A betrifft B nicht. Der Befund ergänzt die [frühere Bestandsaufnahme](../live-iserv/DATENLEBENSZYKLUS.md) um den Mehrfensterfall.

## 3 · Getrennte Folgeaufträge

1. **Speicher und Auslieferung, vor Änderungen am Löschen.** Eigene HTTPS-Origin für Live festlegen. Protokoll, Host und Port bestimmen die Origin. Ein anderer URL-Pfad reicht nicht. Beide Ausgaben nutzen derzeit die Datenbanken `leo` und `leo-prototyp`, Schlüssel mit dem Präfix `leo` im lokalen Speicher und die Tab-Einträge `leo-schluessel`, `leo-entsperrt` und `leo-ausstehend`. Der [Service Worker](../../../app/src/service-worker.ts) verwaltet `leo-<version>` und entfernt beim Aktivieren andere Caches mit demselben Präfix. Abgleich und WebUntis sind vom App-Cache ausgenommen. Eigene Live-Namen für Datenbanken, Geräte- und Sitzungszustand, Cache und Registrierung einführen. Beim Wechsel keine unbekannten Altbestände importieren oder löschen. Mit getrennten und absichtlich gemeinsam genutzten Testadressen prüfen, dass Aktualisierung und Live-Abmeldung persönliche Daten und Offline-Start von L.E.O. unangetastet lassen.
2. **Abgleich, parallel zur Speichertrennung.** Persönliches Konto in Live an Einrichtungs-, Verbindungs-, Wiederaufnahme- und Importwegen ausschließen. Den persönlichen Dienst serverseitig getrennt halten. Für Live nur ausdrücklich ausgewählte Unterrichtsaktivitäten übertragen. Eine spätere Synchronisation braucht ein eigenes Datenformat mit erlaubten Feldern. Gegenproben mit vorhandenem Konto, leerem Profil und Wiederanmeldung. Keine Verwaltungsdatensätze in Live und keine Änderungen am persönlichen Konto. Schulcode, Klassenwahl und Rundenteilnahme separat positiv prüfen. Für Änderungen an den sichtbaren Zugängen gilt E317.
3. **Abmeldung, nach Festlegung der Speichergrenzen.** Bei bestätigter Abmeldung zuerst in allen Live-Tabs den Unterricht verdecken und neue Schreibvorgänge stoppen. Offene Übertragungen und ungesicherte Änderungen wie bisher berücksichtigen. Sitzungen, Schlüssel, Namen und Gruppen je Fenster verwerfen, Datenbankverbindungen schließen und den Löschabschluss tatsächlich abwarten. Bei Blockade oder Fehler gesperrt bleiben. Bei Fokus, Wiederherstellung und Zurück die Gültigkeit erneut prüfen. Eine normale Unterrichtsbeendigung im persönlichen Profil muss die Sammlung erhalten. Ein Fremdprofil darf nach dem Abmelden weder Methoden noch Namen ohne neue Anmeldung zeigen.

## 4 · Wiederholen und Grenzen

In `app/` mit Node 22 oder neuer und lokalem Chromium ausführen. Für abweichende Installationen `LEO_CHROMIUM` setzen.

```sh
npm run build
LEO_EDITION=live LEO_AUSGABE=build-live npm run build
node ../docs/qa/architektur-live/sitzungen.mjs
```

Die [Probe](sitzungen.mjs) verwendet nur die Fantasiesicherung, zwei lokale Webserver, ein temporäres Datenverzeichnis und den lokalen Abgleich-Dienst. Der normale Lauf protokolliert den Istzustand. Mit `--streng` müssen die geprüften Risiken ausbleiben. Die Probe kontrolliert, dass die persönlichen Einstiege fehlen und kein Kontoaufruf erfolgt. Die getrennte [Containerprüfung](container.mjs) kontrolliert die serverseitige Ablehnung. Die Probe ersetzt weder einen Test des Service Workers noch eine Prüfung aller Speicherinhalte. Der Browserneustart wurde unter Linux geprüft. Windows-Neustart, Wiederherstellung abgestürzter Fenster und Profilwechsel bleiben offen.

**Offener IServ-Versuch.** [IT-Checkliste](../live-iserv/IT-CHECKLISTE.md) für Edge-PWA und Windows-Paket mit demselben Live-Stand durchlaufen. Auf dem Lehrerrechner persönliche Windows-Testkonten A → B → A mit IServ verwenden. Zusätzlich A auf einem zweiten Lehrerrechner prüfen. Mitwandernde Profildaten und das automatisch eingebundene persönliche Netzlaufwerk getrennt protokollieren. Kein eigenes Dienstgerät voraussetzen. Je Variante Installation, ersten Start, Offline-Neustart, Update, Unterrichtsende, Windows-Abmeldung und Deinstallation prüfen. Auf dem Klassenraumrechner zuerst die dortige Anmeldeart klären. Für die Paketentscheidung fehlen echte Messungen.
