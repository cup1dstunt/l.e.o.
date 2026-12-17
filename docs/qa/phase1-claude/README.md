# Phase 1 · Claude: Nachweise zu QA 4

Auftrag: `docs/qa/Phase1-Claude.md` (Branch `codex/stabilisierung`). Entscheidung: E247. Bezug: QA-4-Bericht `docs/qa/qa4-tests/BERICHT.md`.
Basis: main `a31cfb4`. Browser: nur Chromium (Playwright), Emulation für Tablet (1024×768 Touch) und Handy (390×844 Touch), Tafel 1920×1080 (100 und 200 %) und 3840×2160 (100 %). Nur erfundene Daten. **Nicht geprüft:** echtes iPad/Safari, Firefox, WebKit, Windows-Skalierung, Beamer.

```
cd app && npm ci && npm run build
cd ../docs/qa/phase1-claude && node proben.mjs        # alle Blöcke, oder z. B. node proben.mjs b c
```
Ergebnis: `ergebnis.json`, Bilder in `bilder/`. Alle Läufe grün: 32 (a, b) + 22 (c) + 8 (e) + 6 (f) + 7 (d) + 9 (g) Prüfungen, jeweils ohne Konsolenfehler.

| Fall | Vorher (QA 4) | Nachher | Probe |
|---|---|---|---|
| Q4-01 | Leere Klassenseite führt nur zu WebUntis, Import ohne Link | Klassenseite, Heute (leer) und Erste Schritte führen zu „Klasse anlegen oder Datei übernehmen“; Import dort einschaltbar | a (fhd, handy) |
| Q4-02 | Tour fängt Klicks ab, kein sichtbarer Ausweg | „Später“ bei Schritt 1 | a |
| Q4-04 | Verspätungsfenster ohne Abbrechen, Escape wirkt nicht | „Abbrechen“, Escape, Fokus ins Fenster und zurück, nichts gespeichert | b (fhd, tab1024, handy) |
| Q4-05 | Kein Rückgängig aus der Schülerkarte, Plan springt um ca. 50 px | Hinweisleiste, Strg+Z und feste Pille; „Nicht im Raum“ unter dem Plan; Δ y = 0 | b |
| Q4-15 | Nadel läuft durch „noch 85 min“; „+ Notiz“ deckt unten zu | Nadel entfernt, 96 px Platz unten | Bild `bilder` in QA-4-Vergleich; keine Messprobe |
| Q4-03 | Woche fehlt in der Adresse, Zurück springt zur aktuellen Woche | `?woche=`, `?stunde=`; Zurück, Neuladen, Direktaufruf, ungültige Werte | c |
| Q4-07 | Galerie im Schnellstart ohne Hinweis auf „nur Text“ | Hinweis mit Weg zu Bildern, Abgabearten im Editor erklärt | d |
| Q4-08 | Freigabe nur in der Karte, doppelter Zähler | „Galerie jetzt zeigen“ an der Tafel (nur auf Knopfdruck), ein Zähler | d (echter Abgleich-Dienst, 2 Handys) |
| Q4-09 | „Bitte vervollständige die Eingaben.“, Hinweis außerhalb des Bildes | Zähler „n von 8 Lücken“, konkrete Meldung oben; 8 Lücken speichern weiter | e |
| Q4-10 | Terminfeld unter dem Bildrand, Kürzel ohne Erklärung | Legende, Terminfeld klebt unten und wird ins Bild geholt (Handy y 800/844) | f |
| Q4-12 | Tafelleiste bei 4K 14 px | 30,7 px Reiter, 30 px Hinweis (4K); Full HD 15,4 px, kein Überlauf | g |
| Q4-14 | Namen in der unteren Radhälfte auf dem Kopf | Alle Namen lesbar ausgerichtet (kein Winkel über 90°) | g |
| Q4-16 | Weitere Umfragefrage nur über flache Formatliste | Knopf „Weitere Umfragefrage hinzufügen“ im Editor, danach Ablauf mit 2 Schritten | e |

## Berührungspunkte und Grenzen
- `Tafel.svelte` (Q4-12/14), `MitTafel`, `MitErgebnis` (Q4-08) und `FrageFelder`/`FolgeEditor` (Q4-07/09/16) sind gemeinsam genutzt; die QA-4-Läufe `u5-tafel`, `u2-galerie` blieben unberührt. Namenrad: Drehwinkel liegt beim Start des Drehens fest, die Beschriftung der Zielstellung wird daher sofort gewählt (kein Springen am Ende).
- Gelesen, aber nicht geändert: globales CSS, Kursseite (Q4-06/11) und Layout (Q4-13) für Codex; Speicher, Berechnung, Sichtschutz, Feedback.
- Q4-15 ist nur per Sichtprüfung am QA-4-Bild begründet und nicht gemessen.
- Q4-01: Eine leere Klasse ohne Datei anzulegen gibt es weiterhin nicht (der Import braucht eine Datei). Das ist eine Produktfrage, kein Bedienfehler.
- Q4-09: Das Limit 8 bleibt (fachlich ungeklärt, Bericht 9a).
