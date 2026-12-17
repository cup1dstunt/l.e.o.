# L.E.O. Prototyp (Browser-App)

SvelteKit-App ([Version in package.json](package.json)): Daten liegen verschlüsselt im Browser (IndexedDB), als PWA installierbar, später mit Tauri/Capacitor verpackbar (E79).
Einziger Server-Teil ist der kleine Abgleich-Dienst `abgleich/server.mjs` (Node, verschlüsselte Datensätze für den Geräteabgleich, F4/E103).
Betrieb auf Unraid und alle Funktionen: [docs/PROTOTYP_UNRAID.md](../docs/PROTOTYP_UNRAID.md).

| Pfad | Inhalt |
|---|---|
| `src/lib/rechnen.ts` | Rechenkern (FOS/OSZ, Was-wäre-wenn, Warnungen), reine Logik |
| `src/lib/beispiel.ts` | erfundene Beispieldaten |
| `src/lib/speicher.svelte.ts` | lokaler Speicher, Sicherung, Hinweisleiste |
| `src/lib/sicherheit.ts` | lokales Passwort (SHA-256 mit Salz, läuft auch ohne HTTPS) |
| `src/lib/sitzplan.ts` | Sitzplan-Vorlagen und Verteilen |
| `src/lib/ui/` | Anmeldung, Suche, Ø-Kachel, Was-wäre-wenn, Kopf der Klasse |
| `src/routes/` | Heute, Klassen, Notenbuch (`kurs`), Live-Stunde (`stunde`), Sitzplan, Planung, Schüler, Mehr |
| `src/lib/abgleich.ts`, `src/lib/tresor.ts`, `src/lib/ablage.ts` | Abgleich-Regeln und Mischen, Verschlüsselung, Datensätze je Art |
| `abgleich/server.mjs` | Abgleich-Dienst: Konten, Geräte, verschlüsselte Datensätze, Links für Schüler (Selbsteinschätzung, Exit, Mitmachen, Vertretung) |
| `tests/*.test.ts` | ein Test je Bereich, alle über `npm test`; `tests/rechnen.test.ts` gegen RECHENLOGIK.md und UPZ-Referenzwerte, `tests/abgleich*.test.ts` gegen einen echten Dienst im Temp-Ordner |

Prüfen vor jedem PR: `npm test` und `npm run check` (läuft auch automatisch, `.github/workflows/pruefen.yml`).

Farben kommen aus `../design/tokens.css` (E48), keine neuen Farben außer den Mitarbeitsfarben aus E60.
