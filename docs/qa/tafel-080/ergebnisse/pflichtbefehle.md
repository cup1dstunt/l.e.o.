# Pflichtbefehle am Stand 8b27ad6

Alle Befehle liefen in `app/` nacheinander, nie mit parallelen Builds. Chromium 156.0.8078.149 (headless, Linux), Node 24.21.0. Der Lauf wurde nach dem Vorrücken von `main` auf `8b27ad6` (Codex-Tempo-PR #294) wiederholt; `app/`-Änderungen lagen nur in `ablage.ts` und `speicher.svelte.ts` und berühren die geprüften Oberflächen nicht.

| Befehl | Ergebnis | Exit |
|---|---|---|
| `npm ci` | Abhängigkeiten installiert | 0 |
| `npm run build` | Build nach `build/` | 0 |
| `npm run leolive` | Leo Live nach `build-live/`, „Leo-Live-Abnahme ok“ | 0 |
| `npm run formatsuche` | „build-live Sammlung, Probelauf und Schnellstart ok“, „build Sammlung, Probelauf und Schnellstart ok“ | 0 |
| `npm run tafelstandard` | „tafelstandard: alles gut“ (1920×1080) | 0 |
| `npm run quiztafel` | „quiztafel: alles gut“ | 0 |
| `LEO_GROESSE=3840x2160 npm run tafelstandard` | „tafelstandard: alles gut“ (4K, 100 %) | 0 |
| `LEO_GROESSE=2560x1440 npm run tafelstandard` | „tafelstandard: alles gut“ (4K, 150 % CSS) | 0 |
| `npm run check` | 0 Fehler, 0 Warnungen | 0 |
| `npm test` | alle Testdateien bestanden (letzte Zusammenfassung: 9 pass, 0 fail) | 0 |

Die Befehle `npm run leolive`, `npm run tafelstandard` und `npm run quiztafel` bauen jeweils selbst neu. `formatsuche` prüft danach beide Ausgaben. Die zusätzlichen 4K- und 150-%-Läufe bauen `build-test` erneut, alle aus demselben Quellstand.

Hinweis für die Reproduktion: `LEO_CHROMIUM=/pfad/zu/chromium` setzen, falls Playwright keinen Chromium findet. Die Zahlen zu Schrift und Tippflächen in den Prüfskripten werden aus dem gerenderten DOM gelesen; bei den Tafel-Reitern ist das CSS-`zoom` der Tafel eingerechnet.
