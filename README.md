# L.E.O.

**Leistung · Entwicklung · Organisation**

L.E.O. ist ein selbst gehostetes Werkzeug für Lehrkräfte an der Leopold-Ullstein-Schule: Notenbuch, Anwesenheit und Mitarbeit
mit Textbausteinen, Sitzplan, Zufall und Gruppen, Fehlzeiten aus WebUntis, Stundenablauf mit Timer und ein persönlicher Kalender.
Es soll iDoceo ersetzen und so gebaut sein, dass es **schulweit von etwa 100 Lehrkräften** genutzt werden kann,
mit Anmeldung über **IServ (Single-Sign-On)**.

> **Testbetrieb:** Prototyp in [`app/`](app/) mit [Version aus package.json](app/package.json), lokal-first (Daten im Gerät, verschlüsselt), mit Abgleich
> zwischen Geräten über einen kleinen Dienst im selben Container. Testbetrieb mit erfundenen Daten auf Konstantins Unraid.
> Schulweiter Betrieb (IServ-SSO, HTTPS-only, Datenschutzkonzept) ist das Ziel für 1.0.

Für die Weiterentwicklung siehe [AGENTS.md](AGENTS.md) und den [Stand der Konsolidierung](docs/qa/QA5-Stand.md).

## Schnellstart

- **Betrieb auf Unraid:** [docs/PROTOTYP_UNRAID.md](docs/PROTOTYP_UNRAID.md) (fertiges Image `ghcr.io/cup1dstunt/leo-prototyp:latest`). Einladungscode `LEO_EINLADUNG` mindestens 12 Zeichen.
- **Entwickeln:** `cd app && npm ci && npm run dev`; prüfen mit `npm test` und `npm run check`. Der Workflow „Prüfen“ läuft bei Änderungen an App, Design, Testfällen unter `docs/testfaelle/` oder dem Workflow selbst, das Image baut „Image bauen“ beim Push auf `main`.
- **Aufbau:** [app/README.md](app/README.md) und [docs/FUNDAMENT.md](docs/FUNDAMENT.md) (Speicher, Verschlüsselung, Sicherung, Abgleich).

## Dokumente

| Datei | Inhalt |
|---|---|
| [docs/PLANUNG.md](docs/PLANUNG.md) | Zielbild, Module, Grundgerüst für den schulweiten Betrieb, Anbindungen, Fahrplan |
| [docs/IDOCEO_ANALYSE.md](docs/IDOCEO_ANALYSE.md) | Aufbau des iDoceo-Notenbuchs als Vorlage für L.E.O. |
| [docs/UPZ_ANALYSE.md](docs/UPZ_ANALYSE.md) | Analyse der UPZ-Excel-Datei (Schlüssel, Rechenwege, Testwerte in docs/testfaelle/) |
| [docs/RECHENLOGIK.md](docs/RECHENLOGIK.md) | Rechenregeln des Notenbuchs mit Testfällen (Entwurf) |
| [docs/NOTENBUCH_BEDIENUNG.md](docs/NOTENBUCH_BEDIENUNG.md) | Vorschläge zur Bedienung des Notenbuchs (zu entscheiden) |
| [docs/konzept/](docs/konzept/) | Konzeptbilder des Notenbuchs (PC, Tablet, Handy) und klickbare Skizze |
| [docs/konzept/logo/](docs/konzept/logo/) | Logo: Entwürfe A–C und das gewählte Doppellogo (`doppellogo/`, E47) |
| [docs/DESIGN.md](docs/DESIGN.md) | Designsprache: Farben, Schrift, Bausteine, Regeln (Werte in `design/tokens.css`) |
| [docs/BEWERTUNGSBOEGEN.md](docs/BEWERTUNGSBOEGEN.md) | Selbst- und Fremdeinschätzung, Bibliothek, Entwurf Mitarbeit Englisch |
| [docs/IDEEN.md](docs/IDEEN.md) | Ideensammlung: Features, Design, QoL, Onboarding |
| [docs/BACKLOG.md](docs/BACKLOG.md) | alle Ideen und Wünsche mit Herkunft und Priorität |
| [docs/ENTSCHEIDUNGEN.md](docs/ENTSCHEIDUNGEN.md) | was schon festgelegt ist und warum |
| [docs/FRAGEN_SCHULE.md](docs/FRAGEN_SCHULE.md) | offene Fragen an Schulleitung, Untis- und IServ-Admin, Datenschutz |
| [docs/PROTOTYP_UNRAID.md](docs/PROTOTYP_UNRAID.md) | Betrieb des Prototyps, alle Funktionen, bekannte Grenzen |
| [docs/FUNDAMENT.md](docs/FUNDAMENT.md) | Fundament F1–F4: Datenablage, Verschlüsselung, Sicherung, Abgleich |
| [docs/EINFUEHRUNG_SCHULWEIT.md](docs/EINFUEHRUNG_SCHULWEIT.md) | Konzept schulweite Einführung: IServ-Anmeldung, Datentrennung, Betrieb, Pilot (nicht gebaut) |

## Grundsätze in Kürze

- Eigenständiges Werkzeug. Aus EWH Korrektur stammen das Betriebs- und Sicherungskonzept sowie die ausdrücklich zugelassenen Klausurregeln und Vordrucke (E134).
- Nichts doppelt eintippen: Schüler, Stundenplan und Fehlzeiten kommen aus WebUntis.
- Ein Tipp statt eines Formulars: Anwesenheit, Mitarbeit und Hausaufgaben gehen mit einem Finger auf dem iPad.
- Keine echten Schülerdaten im Repo, keine Schülernamen an KI-Dienste.
