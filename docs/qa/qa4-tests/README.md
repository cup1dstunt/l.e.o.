# QA 4 (Claude) – Skripte und Ergebnisse

Bericht: [BERICHT.md](BERICHT.md). Nur erfundene Daten, nur lokal. Keine Produktänderung.

## Start
```
cd app && npm ci && npm run build        # einmalig
cd ../docs/qa/qa4-tests
node <skript>.mjs                         # Chromium: /opt/pw-browsers/chromium
```
Passwort des Testprofils: `rundgang-1234`. Gemeinsame Hilfen: `lib.mjs` (Server, Abgleich-Dienst, Kontexte je Person, feste Uhr Do 17.12.2026).

| Skript | Inhalt | Ergebnis |
|---|---|---|
| `onboarding.mjs`, `u1-frisch.mjs` | Einrichtung, leeres Profil | `ergebnisse/u1-onboarding.json`, `u1-leer-fhd.json` |
| `u1-planung.mjs` | Woche → Stundenblatt → Klassenplanung → Zurück | `u1-planung-fhd.json` |
| `cl-recheck.mjs` | CL-01/02/03/04/09/12/19 | `cl-recheck.json` |
| `u2-live.mjs` | Live-Stunde, Anwesenheit, Tafel, Beenden | `u2-live-fhd.json` |
| `u2-umfrage.mjs`, `u2-kanban.mjs`, `u2-galerie.mjs` | Mitmachen/Kanban mit echtem Abgleich-Dienst, 2 Handyprofile | `u2-*.json`, `.log` |
| `luecken.mjs` | Lückentext mit 7–10 Lücken | `u4-luecken.json` |
| `u3-klausur.mjs`, `u3-genehmigung.mjs`, `u3-gh.mjs` | Klausurauswertung, Einreichen/Genehmigung | `u3-*.json` |
| `u3-nach.mjs`, `u3-leistung.mjs`, `u3-muendlich.mjs`, `u3-auswertung.mjs` | Nachschreiben, Leistung, mündlich, Auswertung | `u3-*.json` |
| `u5-geraete.mjs` | 13 Seiten × 5 Größen: Überlauf, kleine Tippziele | `u5-geraete.json` |
| `u5-tafel.mjs` | Tafel 1080p, 4K, DPR 2 (Reiter-Zuordnung unzuverlässig, siehe Bericht 7) | `u5-tafel.json.log` |
| `u5-tastatur.mjs` | Tab-Folge, Strg+K, 200 % Schrift | `u5-tastatur.json` |

Vorhandene Repo-Skripte (Läufe in `ergebnisse/vorhandene-laeufe*.txt`): `rundgang`, `probelauf`, `galeriebilder`, `sammlung`, `probehandy`, `teilen`, `quizspiel` u. a.

Bilder in `bilder/` (anonym, erfundene Namen). Dateien mit `_` am Anfang sind Zwischenstände und nicht enthalten.
