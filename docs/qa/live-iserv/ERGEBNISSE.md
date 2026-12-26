# Ergebnismatrix · Testläufe 2026-12-26

Basis `main` `0b8eba8` (PR #270, nur Doku; App-Baum wie `9a5d1af1d1087642d18295e7c8cfac16a2f44dfa`, 0.76.0), Arbeitsbranch `deepseek/live-iserv`.
Alle Läufe lokal in Chromium 153 (Playwright 1.63.0, Headless-Shell), Node 26.15.1, Zeitzone Europe/Berlin.
Rohdaten: `ergebnisse/01-speicher.json`, `02-profil.json`, `03-offline.json`, `04-update.json`.

## Läufe

| Lauf | Befehl | Ergebnis |
|---|---|---|
| Gesamtlauf 13:59 bis 14:00 (Ortszeit) | `node docs/qa/live-iserv/tests/run-all.mjs` | 4 von 4 Skripten Exit 0 |
| Einzelprobe Update | `04-update.mjs` mehrfach nach Anpassung | Exit 0, Ergebnis wie unten |
| Builds | `LEO_EDITION=live LEO_AUSGABE=build-live npx vite build` (Version `1798288152960`), `… LEO_AUSGABE=build-live-test VITE_LEO_TESTHAKEN=1` (Version `1798288421430`) | beide gebaut, nicht eingecheckt |

Test 01 läuft gegen den Testhaken-Build, weil es den Klartext-Zustand (`window.__leo.app.d`) mit dem Speicher vergleicht. Die Tests 02 bis 04 laufen gegen den normalen Live-Build. Keine Datei unter `app/` wurde geändert.

## 01 · Speicher und Lebensdauer (`01-speicher.json`)

| Nr | Prüfung | Ergebnis | Beleg |
|---|---|---|---|
| 01-1 | Anmeldung und Briefkasten eintragen | Einstellungen vorhanden, Briefkastenadresse und Schulcode im Klartextzustand (verschlüsselt gespeichert) | `1_eingerichtet` |
| 01-2 | Klassenliste wählen | Feld `Muster, Anna` / `Beispiel, Ben`; Klartextsuche im Speicher leer (0 Treffer) | `2_klassenliste` |
| 01-3 | Neuladen ohne Runde | Feld leer, bleibt entsperrt | `2b_nach_neuladen` |
| 01-4 | Runde läuft, ein Handy antwortet | 1 Antwort; sessionStorage `leo-ausstehend`, `leo-entsperrt`, `leo-schluessel`; Cache `leo-1798288421430` mit 309 Einträgen; IndexedDB `leo` mit 3 Sätzen | `3_runde_laeuft` |
| 01-5 | Antwort ausblenden | `aus: true`, Name noch nicht an der Antwort | `4_ausgeblendet` |
| 01-6 | Runde beenden | `beendet` gesetzt, `namen: []`, `privat` weg, Briefkastenraum gelöscht; Antwort bleibt mit `name: "Anna M."`; Meldung „Namen sind entfernt“ | `5_runde_beendet` |
| 01-7 | Sperren | Anmeldung sichtbar; sessionStorage nur `leo-entsperrt` und SvelteKit-Schlüssel; localStorage leer; IndexedDB unverändert (3 Sätze); Cache unverändert; Controller aktiv | `6_gesperrt` |
| 01-8 | Entsperren | Stand und Runde wieder da | `7_wieder_entsperrt` |
| 01-9 | App schließen, Profil wieder öffnen | beim Öffnen gesperrt (sessionStorage leer), danach alles da | `8_app_geschlossen` |
| 01-10 | Absturz (CDP `Page.crash`) | neuer Tab gesperrt; Runde läuft weiter; Antwortliste direkt nach Entsperren leer, auf `/schnellstart` wieder `Absturzantwort acht` | `9_absturz` |
| 01-11 | Sicherung herunterladen | `leo-sicherung-2026-12-26.json`, 2022 Bytes, verschlüsselt (kein Testname im Klartext) | `10_sicherung` |
| 01-12 | Fremder Rechner, Abmelden | „Passwort festlegen“; IndexedDB `leo` 0 und `leo-prototyp` 0 Sätze; localStorage leer; Cache weiter 309 Einträge; Sicherungsdatei noch auf der Platte | `11_abgemeldet` |

## 02 · Gemeinsames und frisches Profil (`02-profil.json`)

| Nr | Prüfung | Ergebnis | Beleg |
|---|---|---|---|
| 02-1 | A im gemeinsamen Profil: Runde, Antwort, Sicherung | Raum läuft, Cache 308 Einträge, Datei außerhalb des Browsers | `1_A_gemeinsames_profil` |
| 02-2 | B im selben Profil nach Schließen des Fensters | Überschrift „Anmelden“, einziger Knopf „Entsperren“, kein Neuanfang; Hinweis „Passwort vergessen? … Browserdaten dieser Seite löschen“; falsches Passwort: „Passwort stimmt nicht.“ | `2_B_auf_gemeinsamem_profil` |
| 02-3 | B in frischem Profil | Anmeldung mit eigenem Passwort möglich; kein Stand von A; Klartextsuche leer | `3_B_frisches_profil` |
| 02-4 | A meldet ab (Fremder Rechner), B öffnet dasselbe Profil | „Passwort festlegen“ wieder da, B kann starten; IndexedDB leer, localStorage leer, Cache 308 Einträge bleibt, Sicherungsdatei bleibt | `4_B_nach_abmelden` |

## 03 · Service Worker, Cache, Offline, Briefkasten (`03-offline.json`)

| Nr | Prüfung | Ergebnis | Beleg |
|---|---|---|---|
| 03-1 | Erster Start offline, kein Cache | `net::ERR_INTERNET_DISCONNECTED`, nichts geladen | `1_erster_start_offline_ohne_cache` |
| 03-2 | Vorbereiteter Cache, Kontrolle | Controller nach 318 ms, Registrierung aktiv, Cache `leo-1798288152960` mit 308 Einträgen, Name passt zu `version.json` | `2_vorbereiteter_cache` |
| 03-3 | Offline neu laden | App lädt, bleibt entsperrt, Titel „Leo Live“ | `3_offline_neuladen` |
| 03-4 | Werkzeuge offline | Timer 5:00 → 4:58; PDF gezeichnet, Textnotiz „Bienenstock“ im Klartext in `leo-pdf-marker:f:synthetische-folie:593`; Gruppen, Namen ziehen, Placemat funktionieren | `4_werkzeuge_offline` |
| 03-5 | Runde starten, obwohl offline | Warnung Klassenlisten nicht erreichbar und „Server nicht erreichbar (offline?)“, keine Tafel geöffnet | `5_runde_offline` |
| 03-6 | Briefkasten fällt während der Runde aus | „Server nicht erreichbar (offline?)“, Antwort bleibt sichtbar; nach Wiederverbindung 1 → 2 Antworten, Fehler weg | `6_briefkasten_ausfall_und_wieder` |
| 03-7 | Raum auf dem Server weg (Neustart/4 h) | „nicht mehr da“, „Runde wieder öffnen“ vergibt neuen Code `235 617` → `358 245`, Antworten bleiben | `7_runde_weg_und_wieder` |
| 03-8 | Cache von Hand geleert | offline Neuladen `net::ERR_FAILED`; nach Online-Neuladen weiter 0 Einträge, Worker aktiv | `8_cache_geleert` |

## 04 · Update während der Runde (`04-update.json`)

| Nr | Prüfung | Ergebnis | Beleg |
|---|---|---|---|
| 04-1 | Runde läuft (Version 1) | Code `980 453`, `version.json` `1798288152960`, keine Kennung im HTML | `1_runde_laeuft` |
| 04-2 | Timer läuft | 4:58 | `2_timer_vorher` |
| 04-3 | Neue Version auf dem Server, 5-Minuten-Prüfung | `version.json` liefert `1798288153960` | `3_update_bemerkt` |
| 04-4 | Seitenwechsel löst Neuladen aus (Ziel `/`) | erste Anzeige alte Hülle (Kennung fehlt), Cache schon `leo-1798288153960`, Controller aktiv, bleibt entsperrt; zweites Neuladen zeigt Kennung 2 | `4_nach_dem_update` |
| 04-5 | Runde danach | gleicher Code `980 453`, 1 dabei, Antwort sichtbar | `5_runde_nach_update` |
| 04-6 | Timer danach | 5:00 (vorher 4:58) | `6_timer_nachher` |

## Nicht getestet (ehrliche Grenzen)

- **[nur Windows]** Edge als Browser, Edge-Richtlinie `WebAppInstallForceList`, installierte PWA als eigenes Fenster, Profilordner, Entfernen der Richtlinie.
- **[nur Windows]** IServ-Softwareverteilung, opsi-Kontext, echte Domänen- und Benutzerkonten, AppLocker, SmartScreen.
- **[nur Windows]** Druckdialog und Ziel von „Als PDF speichern“.
- Kein echtes Tablet, kein iPad, kein Firefox/WebKit in diesem Lauf; nur Chromium 153.
- Keine echte Schule, kein echter Briefkasten; Briefkasten lokal als eigener Prozess mit `LEO_NUR_BRIEFKASTEN=1`, `LEO_SCHULCODE`, `LEO_KLASSEN` (erfundene Klassenliste).
- Absturz ist ein simulierter Absturz des Seitenprozesses (`Page.crash`), kein Stromausfall und kein Windows-Neustart.
- Inaktivitätssperre nicht simuliert (nur aus `+layout.svelte:60-66` gelesen).
