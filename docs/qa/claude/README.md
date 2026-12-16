# Prüfskripte QA 1 (Claude)

Nur lesende Browserläufe gegen den gebauten Stand (`app/build`), erfundene Daten (`docs/testfaelle/fantasie-sicherung.json`), temporäre Browserprofile.
Voraussetzung: `cd app && npm ci && npm run build`. Aufruf aus `docs/qa/claude/`: `node <skript>.mjs [Breite Höhe touch|mouse Kürzel]`.

- `lib.mjs` Server, Start mit Fantasiesicherung, Klassenleitungsfall (`klassenleitungDaten(n, lang, modus)`).
- `sweep.mjs` Gerätematrix: Überlauf, kleine Ziele, Seitenhöhe je Seite und Größe.
- `abgeschnitten.mjs` Elemente mit abgeschnittenem oder verstecktem horizontalem Inhalt.
- `fluss-heute.mjs`, `methode.mjs`, `reihe.mjs`, `kacheln.mjs`, `noten.mjs`, `fluss-kl.mjs`, `fluss-kl2.mjs`, `wv.mjs` Arbeitsabläufe 1 bis 5 mit Klickzählung.
- `dialoge.mjs` Tastatur und Fokus (Escape, Tab, Rückkehr des Fokus).
- `leer.mjs` Erststart ohne Daten. `doppelt-fehlzeit.mjs` Klassenleitung mit einem doppelten Fehlzeiteintrag.
- `belege.mjs [Filter]` erzeugt die markierten Belegbilder nach `docs/qa/bilder-claude/`.
