# Realer Browserlauf zu C16-18 (0d622d8, App-Baum 7aca50d37e1f8dbad3fe2283244c4c427288982b)

Separat von den Node-Funktionstests (`C16-01` bis `C16-20`) und nicht Teil des 197-Fälle-Laufs. Durchgeführt am 16.12.2026 mit gebauter App (`vite build`) auf `0d622d8`, Chromium über Playwright, synthetischer Fantasie-Sicherung (`docs/testfaelle/fantasie-sicherung.json`) und zwei temporären CSV-Dateien. Keine echten Dienste, keine Netzanfragen; Abgleich-/WebUntis-Routen wurden auf 503 umgeleitet.

## Aufbau

- Login mit der Fantasie-Sicherung, dann `/mehr/webuntis`.
- Datei 1: `Kim;Browser;05.06.2008;2FOS 25-1;L-BROWSER;kim.a@osz-lus.de;;w`
- Datei 2: `Kim;Browser;05.06.2008;2FOS 25-1;L-BROWSER;kim.b@osz-lus.de;;w`
- Beide über „Export einlesen“ (Datei-Eingabefeld) geladen.

## Beobachtung Mail-Konflikt

Der Hinweis erscheint als `role="alert"`:

```text
Abweichende Angaben zur gleichen LUSD-Kennung

Datei 1 · Kim Browser · 2FOS 25-1 · Schulmail kim.a@osz-lus.de

Datei 2 · Kim Browser · 2FOS 25-1 · Schulmail kim.b@osz-lus.de

Wähle die unzutreffende Zeile oben ab oder prüfe die Quelldateien und lade sie erneut. Bis dahin wird nichts übernommen.
```

- „Übernehmen“ ist deaktiviert (`disabled: true`).
- Nach Klick auf einen der beiden „Kim Browser“-Chips (Abwahl einer Quelle): Hinweis verschwindet (`alertNochDa: false`), „Übernehmen“ ist wieder aktiv (`disabled: false`).
- Keine Programmfehler im Browser (`pageerror: []`).

## Beobachtung Geschlechts-Konflikt

Zweiter Upload mit sonst identischen Zeilen, nur `Geschlecht w` gegen `m` (`L-BROWSER-G`):

```text
Abweichende Angaben zur gleichen LUSD-Kennung

Datei 1 · Kim BrowserG · 2FOS 25-1

Datei 2 · Kim BrowserG · 2FOS 25-1

Wähle die unzutreffende Zeile oben ab oder prüfe die Quelldateien und lade sie erneut. Bis dahin wird nichts übernommen.
```

Die beiden Personen-Zeilen unterscheiden sich nur in der Dateinummer; es gibt keinen Hinweis auf „Geschlecht“ oder die Werte `w`/`m`. Damit ist im echten Browser bestätigt, was C16-18 aus dem Quelltext ableitet: `lusdKonflikt` sperrt wegen `geschlecht`, der Hinweis macht den Unterschied aber nicht erkennbar. Entsprechend werden auch `abgang` und `untisId` von `lusdKonflikt` verglichen, im Hinweis aber nicht dargestellt.

## Abgrenzung

- **Reale Browserabdeckung:** Mail-Konflikt (Anzeige, Sperre, Abwahl), Geschlechts-Konflikt (fehlende Erkennbarkeit), Login/Seite/CSV-Upload.
- **Reine Funktionsprüfungen (Node):** alle übrigen C16-Fälle mit exakten Zustands-, Noten-, Notiz-, Kurs- und Zählerprüfungen; C15-Aufrufwege über den Quelltext-Harness.
- Der Browserlauf ändert keine Daten im Repository und ist nicht Teil des automatischen `einstieg.mts`-Laufs.
