# CLAUDE.md

**Verbindlich für alle Beteiligten, auch Hermes/DeepSeek (E317)** — Vor jeder UI-Änderung in L.E.O. oder Leo Live Konstantin Vorher-Screenshot und Nachher-Screenshot eines separaten Entwurfs vorlegen. Erst nach seiner ausdrücklichen Freigabe am Produkt umsetzen. [Ablauf und Vorschläge](docs/ROADMAP_UNTERRICHT.md) in jeden UI-Auftrag übernehmen.

L.E.O. (Leistung, Entwicklung, Organisation): selbst gehostetes Werkzeug für Lehrkräfte der Leopold-Ullstein-Schule (OSZ Berlin),
iDoceo-Ersatz, ausgelegt für ca. 100 Lehrkräfte mit IServ-SSO. Stand: Prototyp mit [Version aus package.json](app/package.json) in `app/` (SvelteKit-PWA, lokal-first und im Gerät verschlüsselt, E79/E101; Abgleich-Dienst `app/abgleich/server.mjs`, E103), Testbetrieb auf Unraid mit erfundenen Daten, Betrieb siehe `docs/PROTOTYP_UNRAID.md`. Ziel 1.0: schulweit mit IServ-SSO.

Aktuelle Prüfaufträge und Restpunkte stehen im [Konsolidierungsstand](docs/qa/QA5-Stand.md).

## Befehle
- Alles in `app/`: `npm ci`, `npm run dev`, `npm test` (alle Tests, Node 22 mit `--experimental-strip-types`), `npm run check` (svelte-check), `npm run build && npm run rundgang` (alle Seiten im Browser, EF6), `npm run zweigeraete` (PC und iPad gegen den Abgleich-Dienst, E205; baut selbst nach `build-test/`).
- Vor jedem PR müssen `npm test` und `npm run check` grün sein; der Workflow „Prüfen“ (`.github/workflows/pruefen.yml`) prüft das bei Pull Requests innerhalb seiner Pfadfilter. „Image bauen“ baut beim Push auf `main` das Image (Tests laufen im Docker-Build noch einmal).
- Neue Testdatei: in `app/package.json` beim Skript `test` anhängen, sonst läuft sie nicht.
- Version: Haupt.Neben in `app/package.json` von Hand (E135), dritte Stelle ist die Build-Nummer aus GitHub.
- Abgleich-Dienst: Änderungen am Konto immer über `ladenZumAendern()` (Kopie) und `sichern()`, nie am Zwischenspeicher direkt (T05, E191).

Vor jeder Arbeit lesen: `docs/PLANUNG.md`, `docs/ENTSCHEIDUNGEN.md`, `docs/BACKLOG.md`, `docs/FRAGEN_SCHULE.md`.

## Zusammenarbeit
- Sprache Deutsch, Anrede du. Alle Texte, Kommentare und Doku auf Deutsch.
- Ideen kommen ins Backlog (mit Herkunft K/B/C). Gebaut wird erst auf Ansage.
- Neue Entscheidungen mit Datum in `docs/ENTSCHEIDUNGEN.md`.
- Notenbuch: Aufbau und Rechenlogik nach Konstantins iDoceo-Vorlagen. Design und Farben auf keinen Fall an iDoceo orientieren (E34).
- Gestaltung nach `docs/DESIGN.md` und `design/tokens.css` (E48), Logo nach E47. Keine neuen Farben ohne Grund.
- Noten sieht nur die eigene Lehrkraft; einzige Ausnahme Doppelsteckung im selben Fach (E29, E31).
- EWH bleibt eigenständig. Neben dem Betriebs- und Sicherungskonzept sind Klausurregeln und Vordrucke nach E134 zugelassen.
- Funktionen sollen Arbeit abnehmen: antippen statt eintippen, keine unterbrechenden Dialoge.
- Datenschutz: keine echten Schülerdaten im Repo, keine Schülernamen an KI-Dienste.
- Ehrlich sein bei Ungetestetem.
- Version und Entscheidung: größere Schritte bekommen eine E-Nummer in `docs/ENTSCHEIDUNGEN.md`; erledigte Backlog-Punkte dort als „(umgesetzt als Entwurf, E…)“ markieren.
