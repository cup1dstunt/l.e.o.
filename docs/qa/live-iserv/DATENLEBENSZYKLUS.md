# Datenlebenszyklus · Leo Live im Browser

Stand 2026-12-26 · Basis `main` `0b8eba8` (PR #270, nur Doku; App-Baum unverändert zu `9a5d1af`, 0.76.0) (App 0.76.0).
Belege: Code mit Datei und Zeile, dazu die Testläufe aus [ERGEBNISSE.md](ERGEBNISSE.md). Kennzeichnung wie in [BEFUNDE.md](BEFUNDE.md): **[beobachtet]**, **[abgeleitet]**, **[nur Windows]**.

**Nachtrag zu 0.78** — Die Beschreibung der Abmeldung unten gilt nur bei erfolgreicher Löschung. Die [Probe mit zwei Tabs](../architektur-live/SITZUNGEN.md) zeigt eine blockierte Löschung und einen weiterhin entsperrten zweiten Tab.

## 1 · Aufbau

Leo Live ist eine reine Browser-App. Der Server liefert nur Dateien aus (nginx, `app/nginx.conf.template`); Daten liegen im Browserprofil und, solange eine Runde läuft, im Arbeitsspeicher des Schul-Briefkastens.

```
Browserprofil (Windows-Benutzer)
├─ Cache Storage „leo-<version>“        App-Hülle: HTML, JS, CSS, Manifest, Icons (308 bis 309 Einträge, je Build)   service-worker.ts
├─ IndexedDB „leo“ (Version 9)          verschlüsselte Sätze (AES-GCM), Kopf im Klartext
│   ├─ einstellungen (1 Satz)           Schulcode, Briefkastenadresse, Sammlung, laufende Runde, Antworten, Titel
│   ├─ staende (Tagesstände)            Sicherungen im Gerät (F3)
│   ├─ tresor                           verpackter Datenschlüssel, Abgleich-Verbindung
│   ├─ ausgang                          vorgemerkte Änderungen für den Abgleich (in Live ohne Abgleich: 0)
│   └─ dateien, material                Dateiablage (nur wenn benutzt: PDF, Bilder)
├─ IndexedDB „leo-prototyp“ (alt)       Altbestand F1, nur gelesen, wenn kein Stand da ist (erster Start, nach dem Abmelden)
├─ localStorage                         wenige Klartextschlüssel: leo-fremd, leo-pdf-marker:…, leo-tafel-schwebe, …
├─ sessionStorage                       leo-entsperrt, leo-schluessel (roher Schlüssel), leo-ausstehend (Journal), sveltekit:…
├─ Service-Worker-Registrierung         service-worker.js, Scope „/“
└─ Downloads des Windows-Benutzers      Sicherungen, Galerie-Dateien, Druck-PDFs (außerhalb der App)

Arbeitsspeicher der App (je Tab)        app.d (entschlüsselt), eingefügt (Namen), gebildet (Gruppen), Tafel-Timer
Schul-Briefkasten (Prozess, RAM)        Räume: Code, Titel, Namen (Klartext), Fragen, Antworten (verschlüsselt), Dateien
Handy der Schülerin (eigenes Gerät)     localStorage „leo-mit-<raum>“ (Sitzplatzwahl), „leo-mit-lr-…“ (Leserennen)
```

## 2 · Datenarten: Speicherort, Lebensdauer, Löschauslöser

| # | Datenart | Speicherort und Form | Lebensdauer | Löscht bei | Beleg |
|---|---|---|---|---|---|
| 1 | Live-Build (HTML, JS, CSS, Icons, Manifest) | nginx-Dateien, danach Cache Storage `leo-<version>`; HTML no-cache, `/_app/immutable/` ein Jahr | bis zur nächsten Worker-Version | neuer Service Worker löscht alte `leo-`Caches beim `activate` (`service-worker.ts:18`); „Websitedaten löschen“ | `03-offline` `2_vorbereiteter_cache` |
| 2 | Service-Worker-Registrierung | Browserprofil | bis Abmelden vom Browser oder Löschung der Websitedaten; bleibt nach „Abmelden“ | Browserdaten; neue Version ersetzt sie | `01-speicher` `11_abgemeldet` (Controller bleibt) |
| 3 | Manifest / PWA-Installation | `app/static/live/manifest.webmanifest`, App-Fenster im Edge-Profil | bis zur Deinstallation (Edge) | Richtlinie entfernen oder App deinstallieren; **[nur Windows]** | `static/live/manifest.webmanifest` |
| 4 | Einstellungen (Schoolcode, Briefkastenadresse, Sammlung `mitRunden`, Titel, Modulwahl, Sicherungsdatum) | IndexedDB `leo` → `einstellungen`, ein Satz, AES-GCM; Kopf (Art, Kennung, Zeit) im Klartext | dauerhaft im Profil | „Abmelden“ (Fremder Rechner), Browserdaten löschen; einzelne Felder durch Bedienung | `01-speicher` `1_eingerichtet`, `6_gesperrt`, `11_abgemeldet` |
| 5 | Schulcode | in `einstellungen.briefkasten.code`, verschlüsselt; geht als `Authorization: Schule …` nur an die eingetragene Adresse | wie Einstellungen | Abmelden; Briefkasten-Karte (entfernen) | `briefkasten.ts:13-29`, `speicher.svelte.ts:1413-1424`; Test 01 Hook |
| 6 | Klassenlisten der Schule | Datei `klassen.json` auf dem Briefkasten (`LEO_KLASSEN`); Antwort an die App nur im Arbeitsspeicher (`eingefuegt`), sobald eine Runde startet in `raum.namen` (verschlüsselt) | flüchtig im Feld; in der Runde bis Beenden | Neuladen (Feld), „Runde beenden“ (`raum.namen = []`), Abmelden | `KlassenWahl.svelte:5,24`, `namen.svelte.ts:1-7`; Test 01 `2_klassenliste`, `2b` |
| 7 | Vorbereitungen (Quiz, Leserennen, Fragenfolgen, Geschichten, Sprechkarten) | `einstellungen.mitRunden`, `mitVorlagen`, `geschichten`, `sprechkarten`, verschlüsselt | dauerhaft | Abmelden, Löschen in der Sammlung | `typen.ts:805-807`; `themen` in `DATEN` |
| 8 | Laufende Runde (Kennung, Code, Token-Hash, Schlüsselpaar, Titel, Namen, Fragen, Antworten) | lokal: `einstellungen.schnellstart.lernstoff.mitmachen` (verschlüsselt); im RAM `app.d`; Briefkasten: Raum im RAM | lokal bis „Ergebnisse entfernen“ oder Abmelden; Briefkasten 4 Stunden ohne Zugriff oder „Beenden“ | „Runde beenden“ löscht Serverraum und `privat`, lässt Antworten lokal stehen; „Ergebnisse entfernen“ setzt `lernstoff.mitmachen = undefined` | `mitlauf.svelte.ts:24-40, 284-294`, `MitmachenKarte.svelte:201-224`, `server.mjs:688,748-753` |
| 9 | Antworten (Texte, Bilder, Dateien) | Briefkasten: nur verschlüsselt; lokal: verschlüsselt in der Runde | bis „Ergebnisse entfernen“; auf dem Server bis Beenden/4 h | wie 8 | `server.mjs:1097-1122`, `01-speicher` `3`, `5` |
| 10 | Namen in Antworten (ausgeblendete Beiträge) | `antwort.name` in der Runde | bis „Ergebnisse entfernen“ | **bleibt nach „Runde beenden“** (B-03) | `mitmachen.ts:721-728`; Test 01 `5_runde_beendet` |
| 11 | Sitzung (entsperrt, Schlüssel, Journal) | `sessionStorage`: `leo-entsperrt`, `leo-schluessel`, `leo-ausstehend` | bis Tab schließen; Journal bis Speichern/Sperren | Tab zu, „Sperren“, Abmelden | `speicher.svelte.ts:142-157, 286-307`; Test 01 `6_gesperrt` |
| 12 | „Fremder Rechner“ | `localStorage['leo-fremd']` | bis Abmelden (wird mitgelöscht) | Abmelden, Browserdaten | `fremd.svelte.ts:8-19`; Test 01 `11_abgemeldet` |
| 13 | PDF-Markierungen und Notizen | `localStorage['leo-pdf-marker:…']`, `…:text`, Klartext | bis Abmelden oder Löschen | „Abmelden“ entfernt `leo*`; „Sperren“ nicht | `PdfTafel.svelte:168-174`; Test 03 `4_werkzeuge_offline` |
| 14 | Erinnerungen, Tafel-Timerposition, Quiz-Ansicht | `localStorage`: `leo-erinnerungen`, `leo-tafel-schwebe`, `leo.quiz.ansicht` | bis Abmelden | Abmelden | `erinnerung.svelte.ts:6-12`, `Tafel.svelte:161-162`, `RundeEditor.svelte:24,85` |
| 15 | Zuletzt geöffnet, Doppelt-Protokoll | `localStorage`: `leo-zuletzt` (Pfad, Titel, Zeit), `leo-doppelt` (nur Kennungen) | bis Abmelden | Abmelden | `unterricht.ts:161-169`, `speicher.svelte.ts:121-131` |
| 16 | Sicherung (Datei) | Downloads: `leo-sicherung-<datum>.json`, verschlüsselt unter HTTPS | bis der Mensch sie löscht | nicht durch die App | `speicher.svelte.ts:626-648`; Test 01 `10_sicherung` |
| 17 | Druckdateien (Ergebnis-PDF, Karten, Methoden) | Druckdialog des Browsers; „Als PDF speichern“ legt eine Datei im Downloads-Ordner ab | bis der Mensch sie löscht | nicht durch die App | `ergebnisblatt.ts:66-73`, `schnellstart/+page.svelte:26-29` |
| 18 | Dateiablage (Material) | IndexedDB `dateien` + `material`, verschlüsselt | dauerhaft | Abmelden; Löschen des Materials | `speicher/dateien.ts` |
| 19 | Tagesstände | IndexedDB `staende`, verschlüsselt | bis Aufräumen/Abmelden | Abmelden | `speicher.svelte.ts:708-745` |
| 20 | Sitzplatzwahl auf dem Handy | dortiges `localStorage['leo-mit-<raum>']` | bis die Runde weg ist (404) | Antwort 404 oder „neu“ auf der Schülerseite | `static/m/index.html:189-193, 274, 295-299` |

## 3 · Ereignisse: was von welcher Datenart bleibt

| Ereignis | IndexedDB `leo` (Einstellungen, Runde, Antworten) | sessionStorage | localStorage (`leo-*`) | Cache Storage + Worker | Downloads / Druck |
|---|---|---|---|---|---|
| **Sperren** (Knopf, „Jetzt sperren“, Inaktivität ohne „Fremder Rechner“) | bleibt, verschlüsselt; `app.d = null` | Schlüssel, Journal und Entsperrt-Flag weg (`leo-entsperrt` danach „0“) | bleibt unverändert (B-08) | bleibt | bleiben |
| **Runde beenden** | Raum bleibt mit `beendet`; `namen` leer, `privat` weg; **ausgeblendete Antworten behalten den Namen** (B-03); Briefkastenraum gelöscht | unverändert | unverändert | bleibt | bleiben |
| **Ergebnisse entfernen** | `lernstoff.mitmachen` = undefined; Antworten und Titel der Runde weg | unverändert | unverändert | bleibt | bleiben |
| **App schließen** (Fenster/Tab zu) | bleibt, verschlüsselt | weg (neuer Tab ist gesperrt) | bleibt | bleibt | bleiben |
| **Absturz** (Seitenprozess) | bleibt bis zur letzten Speicherung (300 ms Fenster, Journal in sessionStorage schützt davor) | weg | bleibt | bleibt | bleiben |
| **Lehrerwechsel mit „Abmelden“** (Schalter „Fremder Rechner“) | gelöscht (`deleteDatabase`, danach leer neu angelegt) | gelöscht | `leo*` gelöscht, auch der Schalter selbst | bleibt (App-Hülle) | bleiben |
| **Lehrerwechsel ohne „Abmelden“** (nur gesperrt/Fenster zu) | bleibt; nächste Kraft kommt nur bis „Anmelden“ (B-01) | weg | bleibt | bleibt | bleiben |
| **Update während der Runde** | bleibt; Runde und Antworten laufen weiter | bleibt (gleicher Tab), Tab bleibt entsperrt | bleibt | alter Cache wird ersetzt; erste Neuladung kann noch alte Hülle liefern (B-05) | bleiben |
| **Websitedaten löschen (Cache)** | Daten je nach Auswahl; nur Cache gelöscht: Daten bleiben | weg | weg, wenn alles gelöscht | Cache leer, Worker bleibt, **füllt nicht nach** (B-06) | bleiben |
| **Briefkasten nicht erreichbar** | lokal unverändert; keine neuen Antworten | unverändert | unverändert | bleibt | bleiben |
| **Briefkasten neu gestartet / 4 h** | lokal unverändert; Raum auf dem Server weg; „Runde wieder öffnen“ mit neuem Code (B-07) | unverändert | unverändert | bleibt | bleiben |

**[beobachtet]** Alle Zeilen sind in den Tests 01 bis 04 durchgespielt, Ausnahme: Zeile „Ergebnisse entfernen“ nur über den sichtbaren Knopf und den Zustand geprüft (`01-speicher` `7` bis `8`), „Websitedaten löschen“ nur für Cache Storage (`03-offline` `8`), „Inaktivität“ nicht simuliert **[abgeleitet aus `+layout.svelte:60-66`]**.

## 4 · Die einzelnen Datenarten im Klartext

### Klassenlisten

Die Schule erzeugt aus dem LUSD-Export `klassen.json` und legt sie auf dem Briefkasten ab (`LEO_KLASSEN`, `server.mjs:938-970`). Die App holt die Übersicht beim Öffnen der Mitmachen-Karte und die Namen der gewählten Klasse auf Abruf (`KlassenWahl.svelte:19-32`). Die Namen landen nur im Eingabefeld (`eingefuegt`, Arbeitsspeicher) und, sobald eine Runde geöffnet wird, in `raum.namen` (verschlüsselt) und im Briefkasten (Klartext im RAM). Nach Neuladen ohne Runde sind sie weg. Beleg: Test 01 `2_klassenliste` (Feld gefüllt, `klartext: []` im Speicher) und `2b_nach_neuladen` (leer).

### Antworten

Auf dem Handy verschlüsselt (öffentlicher Schlüssel der Runde), im Briefkasten als AES-GCM-Text, in der App entschlüsselt in `app.d` und dort verschlüsselt gespeichert. „Runde beenden“ entfernt den Serverraum und setzt `raum.privat` auf weg, die Antworten bleiben aber lokal, damit die Lehrkraft sie noch sieht und als PDF sichern kann. Erst „Ergebnisse entfernen“ löscht sie. Ein Neuöffnen der Runde nach Serverneustart nutzt denselben Schlüssel und dieselbe Kennung, nur der Code ist neu (`mitWiederOeffnen`, `mitlauf.svelte.ts:55-68`).

### Schulcode

Der Schulcode steht in `einstellungen.briefkasten` (verschlüsselt) und wird von dort für jede Briefkasten-Anfrage als `Authorization: Schule <code>` gesetzt (`speicher.svelte.ts:1413-1418`). Er wird nur an die eingetragene Adresse geschickt; weicht die Adresse der Runde ab, bricht die App mit 409 ab (`mitRufen`). Beim Abmelden ist er mit den Einstellungen weg. Die Klassenlisten-Antwort und der Code selbst tauchten im Klartext-Scan nicht auf (`01-speicher` `3_runde_laeuft.klartext: []`).

### Vorbereitungen

Quiz, Leserennen, Fragenfolgen, Geschichten und Sprechkarten liegen als Teil der Einstellungen in `leo/einstellungen` (verschlüsselt) und überstehen Sperren, Schließen und Absturz. Nur „Abmelden“ oder Löschen in der Sammlung entfernt sie. Die Vorbereitung einer Runde im Feldeingabe (Namen, Titel im Schnellstart) liegt teils nur im Speicher (`eingefuegt`) oder als Feld in den Einstellungen (Titel, Auswahl), siehe B-04.

### Downloads und Druckdateien

Die App erzeugt Dateien nur über einen Download-Link (Sicherung, Galerie) oder den Druckdialog (Ergebnis-PDF, Karten, Methoden, Zeugnisliste). Beides landet im Dateisystem des Windows-Benutzers und ist für die App danach nicht mehr erreichbar. Test 01 zeigt die Sicherung mit 1910 Bytes, verschlüsselt, nach dem Abmelden noch auf der Platte. Für den Lehrerwechsel heißt das: Dateien im Download-Ordner muss die IT oder die nächste Lehrkraft selbst löschen, die App sagt nichts darüber.

### Was ein Absturz kostet

Der Seitenprozess kann zwischen einer Eingabe und dem Speichern (300 ms Wartezeit) abstürzen. Dagegen hält die App den Unterschied verschlüsselt in `sessionStorage['leo-ausstehend']` und schreibt ihn beim nächsten Start in den Stand zurück (`speicher.svelte.ts:142-205`; `journalLesen`). Nach dem Absturz ist der neue Tab gesperrt, weil sessionStorage tabgebunden ist; die Runde und die Antworten kommen beim Öffnen der Mitmachen-Karte vom Briefkasten zurück, sofern er noch läuft (Test 01 `9_absturz`).

## 5 · Löschfunktionen im Code

| Funktion | Datei:Zeile | Wirkt auf |
|---|---|---|
| `sperren()` | `speicher.svelte.ts:463-477` | sessionStorage-Schlüssel, Journal, `app.d`, Arbeitsspeicher; **nicht** IndexedDB, localStorage, Cache |
| `geraetLeeren()` | `speicher.svelte.ts:1347-1376` | IndexedDB `leo` und `leo-prototyp`, localStorage `leo*`, sessionStorage; **nicht** Cache Storage, Downloads |
| `namenEntfernen()` | `mitmachen.ts:721-728` | `raum.namen`, `platz`; ausgeblendete Antworten behalten `name` |
| `mitBeenden()` | `mitlauf.svelte.ts:284-294` | Briefkastenraum, `privat`, `beendet`; Antworten bleiben |
| „Ergebnisse entfernen“ | `MitmachenKarte.svelte:218-224` | `lernstoff.mitmachen = undefined` |
| Service Worker `activate` | `service-worker.ts:15-20` | alte Cache-Namen `leo-*` außer der aktuellen Version |
| Browser: Websitedaten löschen | außerhalb der App | Cache, IndexedDB, localStorage, sessionStorage; Worker bleibt registriert (B-06) |

## 6 · Live-Build, Manifest und Worker

- **Build:** `LEO_EDITION=live` setzt `LIVE` und den Namen „Leo Live“ (`app/src/lib/edition.ts:6-7`), `vite.config.ts:10-15` nimmt `LEO_BUILD`/`LEO_COMMIT` in die Version und die Ausgabe in `LEO_AUSGABE` (Standard `build`). Gebaut wird statisch (adapter-static, `svelte.config.js:19`). Die Auslieferung setzt Cache-Köpfe: alles no-cache, nur `/_app/immutable/` ein Jahr (`app/nginx.conf.template:28-47`), `service-worker.js` no-cache.
- **Manifest:** `app/static/live/manifest.webmanifest` (Name „Leo Live“, `start_url /`, `scope /`, `display standalone`, Icons unter `/live/`), eingebunden in `app/src/app.html` über `PUBLIC_LEO_ORDNER = live/` (`svelte.config.js:10-11`). Das Root-Manifest (`static/manifest.webmanifest`) gehört zur vollen Ausgabe.
- **CSP:** `connect-src` erlaubt `self`, die Ferien-API und `https://leolivehandshake.osz-lus.de`, dazu was `LEO_BRIEFKASTEN_CSP` beim Bauen ergänzt (`svelte.config.js:5-6,33`). Für eine andere Briefkastenadresse muss also mitgebaut werden; im Test schreibt der statische Server die Adresse in `connect-src` (gleiches Verfahren wie `app/tests/leolive.mjs`).
- **Worker:** `app/src/service-worker.ts`. `install` legt `leo-<version>` mit allen Build- und Static-Dateien und `/` an und ruft `skipWaiting()` (:12-14); `activate` löscht alte `leo-`Caches und ruft `clients.claim()` (:15-20); `fetch` bedient nur GET, nur eigene Herkunft, nicht `/WebUntis/`, `/abgleich/`, `/_app/version.json` (:21-26) und sucht zuerst im Cache (:27-31). Die Versionsprüfung fragt alle 5 Minuten `/_app/version.json` (`svelte.config.js:21`), ein Seitenwechsel lädt dann hart neu (`+layout.svelte:118-127`).

## 7 · Kommunikation mit dem Briefkasten

Alle Aufrufe sind POST auf `<briefkastenadresse>/abgleich/mit/…`, die Adresse kommt aus `einstellungen.briefkasten` (nicht aus `location`). Lehrkraft-Aufrufe tragen `Authorization: Schule <schulcode>`; die Adresse muss zur Adresse der Runde passen, sonst bricht die App mit 409 ab (`speicher.svelte.ts:1413-1418`, `abgleich.ts:180-198`). CORS erlaubt der Briefkasten nur Herkünften aus `LEO_ERLAUBT` (`server.mjs:1637`).

| Aufruf | Wer | Inhalt (Klartext / verschlüsselt) |
|---|---|---|
| `mit/pruefen` | Lehrkraft | prüft Schulcode, meldet `nurBriefkasten` |
| `mit/klassen` | Lehrkraft | Klassenübersicht oder Namen einer Klasse (Klartext) |
| `mit/start` | Lehrkraft | Raum anlegen oder ändern: Kennung, Link-Hash, Titel, öffentlicher Schlüssel, Namen (Klartext) |
| `mit/frage` | Lehrkraft | Frage, öffentliche Fassung, Zeit, Auflösung (Klartext); geheime Teile nur im verschlüsselten Feld |
| `mit/stand` | Lehrkraft | seit Index `ab`: neue Antworten (verschlüsselt), Code, belegte Plätze, `dabei`; Abruf alle 2 s bei offener Frage, sonst alle 10 s (`mitmachen.ts:99`, `mitlauf.svelte.ts:353-364`) |
| `mit/freigeben`, `mit/beenden` | Lehrkraft | Namen freigeben; Raum löschen |
| `mit/oeffnen`, `mit/platz`, `mit/antwort`, `mit/galerie-holen` | Handy | Runde per Link oder Code öffnen, Platz wählen, Antwort (verschlüsselt, Datei höchstens 15 MB), Galerie-Datei holen |

Auf dem Server liegt nichts davon auf der Platte: Räume, Namen, Fragen und Antworten nur im Arbeitsspeicher, Antworten verschlüsselt, Namen und Fragen im Klartext (`server.mjs:743, 982-992, 1097-1122`). Der Schulcode geht nur an die eingetragene Adresse, nie an eine andere Herkunft.

## 8 · Was nur auf Windows zu klären ist

- Edge-Profilordner der installierten PWA und ob Daten beim Entfernen der Richtlinie liegen bleiben **[nur Windows]**.
- Druckdatei-Ziel und -Name des Druckdialogs an Schul-PCs **[nur Windows]**.
- Windows-Benutzerprofil: Ein gemeinsames Profil teilt sich IndexedDB, localStorage und Cache; getrennte Profile trennen sie (so beobachtet mit zwei Playwright-Profilen). Ob die Schule gemeinsame oder persönliche Profile nutzt, ist offen.
