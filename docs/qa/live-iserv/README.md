# Leo Live im Schulbetrieb mit IServ · QA-Ordner

Auftrag: Leo Live auf dem Weg in den Schulbetrieb prüfen (IServ-Verteilung, Speicher, Offline, Lehrerwechsel). Nur Analyse, synthetische Tests und Dokumentation. **Keine Änderungen an Produkt, CI oder gemeinsamen Dokumenten**; alle Dateien liegen unter `docs/qa/live-iserv/`. Keine Zugangsdaten, keine echten Schülerdaten, keine Verteilung, keine Änderung an Registry, Schulserver oder fremden Profilen.

Basis: `main` `0b8eba8` (PR #270, nur Doku; App-Baum unverändert zu `9a5d1af`, App 0.76.0, Stand 26.12.2026). Branch `deepseek/live-iserv`. Der [Pilotstand](../../konzept/live-pilot/README.md) sagt, Verhalten und Datenbereinigung von „Unterricht beenden“ seien noch zu spezifizieren; [BEFUNDE.md](BEFUNDE.md) und [DATENLEBENSZYKLUS.md](DATENLEBENSZYKLUS.md) liefern dafür den geprüften Ist-Stand.

## Offene Punkte zuerst

1. **[nur Windows]** Edge-Richtlinie `WebAppInstallForceList`: Wird die PWA beim Entfernen der URL automatisch deinstalliert, und was bleibt in `edge://apps` und im Edge-Profil? (Siehe [ISERV_VARIANTEN.md](ISERV_VARIANTEN.md).)
2. **[nur Windows]** Windows-App über IServ/opsi: Installation läuft im Kontext `System`; `currentUser`-Installer und `HKCU`-Richtlinie sind dort der falsche Ort. Mit der IServ-Verwaltung klären, was ein Paket darf.
3. **[geklärt für Lehrerrechner]** Jede Lehrkraft nutzt dort ein persönliches, mit IServ verknüpftes Windows-Profil. Der Kontotyp im Klassenraum bleibt offen. [Windows-Vorprüfung](../../../pilot/windows/README.md) und [Datentrennung seit E322](../../konzept/live-trennung/README.md) ergänzen die historischen Befunde unten.
4. **[nur Windows]** Wohin „Als PDF speichern“ an Schul-PCs schreibt und ob Edge/WebView2-Profilordner beim Entfernen Daten behalten.
5. **[offen]** Wo soll der Schul-Briefkasten im Schulnetz laufen und wer betreut ihn (Neustart nur außerhalb laufender Runden)?

## Inhalt

| Datei | Inhalt |
|---|---|
| [BEFUNDE.md](BEFUNDE.md) | Priorisierte Befunde B-01 bis B-14 mit Datei- und Zeilenangaben, Kennzeichnung beobachtet / abgeleitet / nur Windows |
| [DATENLEBENSZYKLUS.md](DATENLEBENSZYKLUS.md) | Jede Datenart mit Speicherort, Lebensdauer, Löschauslöser; Ereignismatrix für Sperren, Runde beenden, App schließen, Absturz, Lehrerwechsel |
| [ISERV_VARIANTEN.md](ISERV_VARIANTEN.md) | Edge-Richtlinie gegen lokal verpackte Windows-App: Paketinhalt, Installationskontext, Erkennung, Rollback, Entfernen, fremde Richtlinien und Nutzerdaten, Gerät gegen Benutzer, Quellen |
| [ERGEBNISSE.md](ERGEBNISSE.md) | Ergebnismatrix aller Testfälle mit Belegstellen in `ergebnisse/*.json` |
| [IT-CHECKLISTE.md](IT-CHECKLISTE.md) | Kurze Checkliste für die Schul-IT |
| `tests/lib.mjs` | Gemeinsame Hilfen: statischer App-Server mit CSP-Anpassung, Briefkastenprozess, Profile, Speicherinventar, Klartextsuche, Teststand |
| `tests/01-speicher.mjs` | Speicher und Lebensdauer (Sperren, Runde beenden, App schließen, Absturz, Abmelden), gegen den Testhaken-Build |
| `tests/02-profil.mjs` | Gemeinsames Profil gegen frisches Profil, Lehrkraft A und B |
| `tests/03-offline.mjs` | Service Worker zulassen und Kontrolle prüfen, leerer und vorbereiteter Cache, Offline-Neuladen, fehlender Briefkasten, Wiederverbindung, lokale Werkzeuge |
| `tests/04-update.mjs` | Update während einer laufenden Runde (5-Minuten-Prüfung, Neuladen, Timer) |
| `tests/run-all.mjs` | Alle vier Skripte nacheinander |
| `ergebnisse/*.json` | Rohdaten des Gesamtlaufs vom 2026-12-26 |

## Testumgebung und Aufruf

Voraussetzungen wie im Repo (AGENTS.md): Node 22 oder neuer, `npm ci` in `app/`, Playwright-Chromium (`npx playwright install chromium`).

```sh
cd app
# 1. Normaler Live-Build (Tests 02 bis 04)
LEO_EDITION=live LEO_AUSGABE=build-live npx vite build
# 2. Testhaken-Build nur für Test 01 (window.__leo, wird nur gelesen)
LEO_EDITION=live LEO_AUSGABE=build-live-test VITE_LEO_TESTHAKEN=1 npx vite build
# 3. Tests (aus dem Repo-Stamm oder mit vollem Pfad)
node docs/qa/live-iserv/tests/run-all.mjs
# einzeln
node docs/qa/live-iserv/tests/03-offline.mjs
```

Laufzeit: etwa 2 bis 3 Minuten für alle vier. Ergebnisse landen in `docs/qa/live-iserv/ergebnisse/`. Die Builds sind nicht eingecheckt (`build-live-test` gehört nicht zur `.gitignore` und bleibt deshalb außerhalb des Commits; vor einem PR löschen oder liegen lassen, nicht stagen).

### Hinweis zur hier benutzten Umgebung

Der Container hat keine Systembibliotheken für Chromium (kein `libglib-2.0`, kein Fontconfig). Ich habe die fehlenden Debian-Pakete als Benutzer in ein eigenes Verzeichnis entpackt und nur für die Testläufe gesetzt:

```sh
export LD_LIBRARY_PATH=<prefix>/usr/lib/x86_64-linux-gnu:<prefix>/usr/lib
export FONTCONFIG_PATH=<prefix>/etc/fonts
export FONTCONFIG_FILE=<prefix>/etc/fonts/fonts.conf
export XDG_DATA_DIRS=<prefix>/usr/share
```

Auf einem normalen Rechner mit `npm ci` und Playwright-Chromium ist das nicht nötig. Das Skript `tests/lib.mjs` reicht `LD_LIBRARY_PATH` an den Briefkastenprozess weiter, sonst startet `node` dort nicht.

### Wie die Tests aufgebaut sind

- **Gemeinsames Profil:** `chromium.launchPersistentContext` auf einem festen Ordner, nacheinander geöffnet und geschlossen (wie ein Windows-Benutzerprofil mit einem Edge-Profil). **Frisches Profil:** eigener Kontext oder eigener Ordner. **Handy:** eigener Browser mit eigenem Kontext.
- **Service Worker ausdrücklich zugelassen:** `serviceWorkers: 'allow'` in allen Kontexten; die Kontrolle wird über `navigator.serviceWorker.controller` und `getRegistrations()` geprüft.
- **Briefkasten:** `app/abgleich/server.mjs` als eigener Prozess mit `LEO_NUR_BRIEFKASTEN=1`, `LEO_SCHULCODE`, `LEO_ERLAUBT` (App-Adresse) und `LEO_KLASSEN` (erfundene `klassen.json`). Läuft nur im Arbeitsspeicher, nichts auf der Platte.
- **Nur erfundene Daten:** `Muster, Anna`, `Beispiel, Ben`, „Synthetische Frage sieben“, „Bienenstock Antwort sieben“, Schulcode `schulcode-synthetisch-live-iserv-0123456789`, Klasse `2FOS Test`.
- **Update:** zweite Build-Kopie in `/tmp` mit neuer `_app/version.json`, neuem Cache-Namen im Service Worker und einer Kennung im HTML; die Uhr ist über Playwright `clock` gestellt, damit die 5-Minuten-Prüfung ohne Warten ausgelöst wird.
- **Klartextsuche:** liest localStorage, sessionStorage, alle IndexedDB-Sätze und Textantworten im Cache Storage und sucht nach Testnamen, Frage, Antwort und Schulcode. Nur so lässt sich zeigen, was im Klartext liegt und was nicht (Verschlüsselung).
- **Testhaken:** nur Test 01 baut mit `VITE_LEO_TESTHAKEN=1` und liest `window.__leo.app.d`, um den entschlüsselten Zustand (etwa `antwort.name` nach dem Beenden) mit dem Speicher zu vergleichen. Der Haken wird nie geschrieben und fehlt im normalen Build.

### Kennzeichnung in den Dokumenten

**[beobachtet]** im Testlauf gesehen, Beleg in `ergebnisse/*.json`. **[abgeleitet]** aus dem Code gelesen, nicht ausgelöst. **[nur Windows]** auf Windows, Edge oder echtem IServ zu prüfen; hier nicht möglich.
