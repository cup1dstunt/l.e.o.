# Entscheidungen

Neue Entscheidungen oben anfügen, mit Datum. **Vorschläge** (V…) gelten erst, wenn Konstantin sie bestätigt.

## Festgelegt

| # | Datum | Entscheidung | Warum |
|---|---|---|---|
| E258 | 22.12.2026 | **WebUntis sparsamer abfragen (Entwurf):** Weist WebUntis die Verbindung des Servers ab (Vorfall vom 22.12.), meldet L.E.O. das als eigene Ursache, getrennt von DNS, Zertifikat, Zeitüberschreitung und Störung. Der automatische Abgleich pausiert dann 1, 3, 6 und höchstens 12 Stunden statt 10 Minuten, auch über ein Neuladen hinweg. „Erneut versuchen“ und der Abgleich von Hand gehen sofort. Zur Unterscheidung baut der Server höchstens alle 5 Minuten eine TLS-Verbindung zu WebUntis auf, ohne Anfrage und ohne Zugangsdaten. | Alle 10 Minuten neu anzuklopfen kann eine Schutzsperre verlängern. Die Pause gilt je Gerät. |
