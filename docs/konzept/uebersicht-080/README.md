# Heute, Navigation und Notenbuch · Entwürfe für 0.80

01.01.2027 · [Verfahren nach E317](../../ROADMAP_UNTERRICHT.md#abnahme) · Basis `main` `a441dac7250614b643c1e1a9429fffd02582d20f` (Version 0.79)

**Status: nur Entwürfe, nichts freigegeben, keine Produktdatei geändert.** Jedes Bildpaar ist eine eigene Entscheidung und kann einzeln freigegeben oder abgelehnt werden. Umgesetzt wird erst in einem Folgeauftrag.

Die Vorher-Bilder zeigen die unveränderte, gebaute App. Für das Nachher-Bild ändert ein Skript nur die geöffnete Seite im Browser und setzt oben die Marke „ENTWURF“. Daten, Uhrzeit, Weg und Bildschirmgröße sind je Paar gleich. Jedes Nachher enthält **nur** seine eigene Änderung. Die Nachher-Bilder sind keine lauffähige Umsetzung.

## Überblick

| Nr. | Entscheidung | Empfehlung | Tipper vorher → nachher |
|---|---|---|---|
| [01](#01) | Heute: Code-Hinweis zurücknehmen | Ja, zusammen mit 05 | unverändert |
| [02](#02) | Heute: wichtigste Aufgabe kennzeichnen | Ja | 1 → 1 |
| [03](#03) | Heute frei: Vertretung am nächsten Tag zeigen | Ja | bisher nur über den Stundenplan, danach 0 |
| [04](#04) | Heute: WebUntis-Warnung kürzen | Ja, wenn die Erklärung auf der Folgeseite steht | 1 → 1 |
| [05](#05) | Heute: Klassenbuch-Zeile lesbar machen (Fehler) | Ja, zuerst | unverändert |
| [06](#06) | Navigation: fester Rückweg auf Heute | Ja | 2 plus Rollen → 1 |
| [07](#07) | Navigation: Ausschnitt im Notenbuch behalten | Ja | 2 plus zweimal Rollen → 2 |
| [08](#08) | Navigation: „Klassen“ auf Unterseiten markieren | Ja | unverändert |
| [09](#09) | Mehr: Fehlerprotokoll direkt zeigen | Ja | Kopieren 3 → 2; Lesen bisher nicht möglich |
| [10](#10) | Notenbuch: Gruppenköpfe beim Querrollen | Ja | unverändert |
| [11](#11) | Notenbuch: leere Zelle und null Punkte | Ja, nach Blick auf das iPad | unverändert |
| [12](#12) | Notenbuch: Person und Leistung bei der Eingabe | Ja | 1 → 1 |
| [13](#13) | Spaltenfenster: „Aus Punkten berechnen“ nach oben | Eher ja | 2 → 2 |
| [14](#14) | Spaltenfenster: zusätzlich Rückgängig | Nein, vorerst nicht | nach Ablauf der Hinweisleiste 2 → 1 |

„Tipper“ sind aus Ablauf und Code abgezählt. Es gab keine Nutzertests und keine Zeitmessung.

<a id="01"></a>

## 01 · Heute: Code-Hinweis zurücknehmen

**Szene** · Laufender Unterricht, Freitag 10:00.

**Änderung** · Die Karte über dem Tag wird zu einer Zeile unter „Zu erledigen“. „Code einrichten“ und „×“ bleiben. Die laufende Stunde rückt nach oben.

**Nachteile** · Der Hinweis fällt weniger auf, obwohl ein vergessenes Passwort ohne Code Datenverlust bedeutet. Bei 1024 px liegt die Zeile ohne Paar 05 unter dem ersten Bildschirm.

**Offen** · Soll der Hinweis nach einigen Wochen ohne Code wieder oben erscheinen?

| Vorher | Nachher · Entwurf |
|---|---|
| [![01 1366×768 vorher](bilder/01-hinweis-pc-vorher.png)](bilder/01-hinweis-pc-vorher.png) | [![01 1366×768 nachher](bilder/01-hinweis-pc-nachher.png)](bilder/01-hinweis-pc-nachher.png) |
| [![01 1024×768 Touch vorher](bilder/01-hinweis-touch-vorher.png)](bilder/01-hinweis-touch-vorher.png) | [![01 1024×768 Touch nachher](bilder/01-hinweis-touch-nachher.png)](bilder/01-hinweis-touch-nachher.png) |

<a id="02"></a>

## 02 · Heute: wichtigste Aufgabe kennzeichnen

**Szene** · Laufender Unterricht.

**Änderung** · Die erste Zeile der bestehenden Rangfolge bekommt „Als erstes“, eine Fläche und einen gefüllten Knopf. Die Rangfolge selbst bleibt.

**Nachteile** · Zwei gefüllte Knöpfe auf einer Seite („Unterricht öffnen“ und die Aufgabe). Die Rangfolge ist eine Regel; sie weiß nicht, was dir heute wirklich am wichtigsten ist.

**Offen** · Auch markieren, wenn die erste Aufgabe nur Dringlichkeit „ruhig“ hat? Vorschlag: nein, nur bei roter oder gelber Aufgabe.

| Vorher | Nachher · Entwurf |
|---|---|
| [![02 1366×768 vorher](bilder/02-erste-aufgabe-pc-vorher.png)](bilder/02-erste-aufgabe-pc-vorher.png) | [![02 1366×768 nachher](bilder/02-erste-aufgabe-pc-nachher.png)](bilder/02-erste-aufgabe-pc-nachher.png) |
| [![02 1024×768 Touch vorher](bilder/02-erste-aufgabe-touch-vorher.png)](bilder/02-erste-aufgabe-touch-vorher.png) | [![02 1024×768 Touch nachher](bilder/02-erste-aufgabe-touch-nachher.png)](bilder/02-erste-aufgabe-touch-nachher.png) |

<a id="03"></a>

## 03 · Heute frei: Vertretung am nächsten Tag zeigen

**Szene** · Samstag. Am Montag steht laut Testdaten eine Vertretung um 13:30 in einer fremden Klasse.

**Änderung** · Die Karte „Montag“ nennt die Vertretung in der Kopfzeile und führt sie in der Zeitfolge auf. Heute lässt die Karte Stunden ohne eigene Klasse weg.

**Nachteile** · Die Liste wird länger. Bei 1024 px ist ohne Rollen nur die Kopfzeile zu sehen.

**Offen** · Vertretungen in einer eigenen Klasse mit anderem Fach ebenso aufnehmen? Vorschlag: ja.

| Vorher | Nachher · Entwurf |
|---|---|
| [![03 1366×768 vorher](bilder/03-vertretung-naechster-tag-pc-vorher.png)](bilder/03-vertretung-naechster-tag-pc-vorher.png) | [![03 1366×768 nachher](bilder/03-vertretung-naechster-tag-pc-nachher.png)](bilder/03-vertretung-naechster-tag-pc-nachher.png) |
| [![03 1024×768 Touch vorher](bilder/03-vertretung-naechster-tag-touch-vorher.png)](bilder/03-vertretung-naechster-tag-touch-vorher.png) | [![03 1024×768 Touch nachher](bilder/03-vertretung-naechster-tag-touch-nachher.png)](bilder/03-vertretung-naechster-tag-touch-nachher.png) |

<a id="04"></a>

## 04 · Heute: WebUntis-Warnung kürzen

**Szene** · Samstag, Stand älter als einen Tag, kein Schlüssel auf dem Gerät.

**Änderung** · Die dringende Warnung bleibt oben und rot, mit Titel, Stand, „Schlüssel eintragen“ und „Mehr zu WebUntis“.

**Nachteile** · Der Satz, dass der Schlüssel mit Abgleich dann auf allen Geräten gilt, entfällt hier. Er muss beim Eintragen oder unter „Mehr zu WebUntis“ stehen; ob er dort schon steht, ist nicht geprüft. Nur dieser eine Warnfall ist entworfen.

**Offen** · Die anderen Warnfälle (abgelehnter Schlüssel, falsche Uhr) erst nach eigenen Bildern kürzen.

| Vorher | Nachher · Entwurf |
|---|---|
| [![04 1366×768 vorher](bilder/04-warnung-kurz-pc-vorher.png)](bilder/04-warnung-kurz-pc-vorher.png) | [![04 1366×768 nachher](bilder/04-warnung-kurz-pc-nachher.png)](bilder/04-warnung-kurz-pc-nachher.png) |
| [![04 1024×768 Touch vorher](bilder/04-warnung-kurz-touch-vorher.png)](bilder/04-warnung-kurz-touch-vorher.png) | [![04 1024×768 Touch nachher](bilder/04-warnung-kurz-touch-nachher.png)](bilder/04-warnung-kurz-touch-nachher.png) |

<a id="05"></a>

## 05 · Heute: Klassenbuch-Zeile lesbar machen (Fehler)

**Szene** · Laufender Unterricht, Seite um 150 px gerollt.

**Änderung** · Die drei Knöpfe stehen unter dem Text. **Heute bricht der Titel bei 1024 px mit Touch Buchstabe für Buchstabe um**; bei 1366 px ist die zweite Zeile abgeschnitten.

**Nachteile** · Die Zeile ist auch am PC etwas anders aufgebaut als die übrigen.

**Offen** · Keine.

| Vorher | Nachher · Entwurf |
|---|---|
| [![05 1366×768 vorher](bilder/05-klassenbuch-zeile-pc-vorher.png)](bilder/05-klassenbuch-zeile-pc-vorher.png) | [![05 1366×768 nachher](bilder/05-klassenbuch-zeile-pc-nachher.png)](bilder/05-klassenbuch-zeile-pc-nachher.png) |
| [![05 1024×768 Touch vorher](bilder/05-klassenbuch-zeile-touch-vorher.png)](bilder/05-klassenbuch-zeile-touch-vorher.png) | [![05 1024×768 Touch nachher](bilder/05-klassenbuch-zeile-touch-nachher.png)](bilder/05-klassenbuch-zeile-touch-nachher.png) |

<a id="06"></a>

## 06 · Navigation: fester Rückweg auf Heute

**Szene** · Notenbuch 1FOS Englisch geöffnet, dann „Heute“.

**Änderung** · Im Kopf steht „Zurück zu 1FOS 26-2 Englisch · Noten“ an fester Stelle. Heute gibt es den Eintrag nur in der Aufgabenliste; hier liegt er hinter „Alle zeigen (24)“. Der andere Weg ist Klassen → Klasse. Keine neue Startseite, die Leiste bleibt.

**Nachteile** · Bei 1024 px weicht „Teststunde“ aus dem Kopf (müsste dann anderswo erreichbar bleiben, etwa unter Mehr). Der Kopf zeigt einen Klassennamen, auch wenn jemand mitliest; Noten zeigt er nicht.

**Offen** · Gewünschte Dauer wie bisher acht Stunden? Den Listeneintrag dann entfernen?

| Vorher | Nachher · Entwurf |
|---|---|
| [![06 1366×768 vorher](bilder/06-rueckweg-pc-vorher.png)](bilder/06-rueckweg-pc-vorher.png) | [![06 1366×768 nachher](bilder/06-rueckweg-pc-nachher.png)](bilder/06-rueckweg-pc-nachher.png) |
| [![06 1024×768 Touch vorher](bilder/06-rueckweg-touch-vorher.png)](bilder/06-rueckweg-touch-vorher.png) | [![06 1024×768 Touch nachher](bilder/06-rueckweg-touch-nachher.png)](bilder/06-rueckweg-touch-nachher.png) |

<a id="07"></a>

## 07 · Navigation: Ausschnitt im Notenbuch behalten

**Szene** · Notenbuch bis zur 20. Person und ganz nach rechts gerollt, dann Heute → Klassen → 1FOS Englisch.

**Änderung** · Das Notenbuch öffnet an derselben Stelle, kurz mit „Wieder an deiner Stelle“ und „Zum Anfang“. Heute beginnt es wieder oben links.

**Nachteile** · Wer oben anfangen will, braucht einen Tipp mehr. Die Hinweisleiste verdeckt kurz eine Zeile. Das Wiederherstellen ist im Bild nur simuliert.

**Offen** · Je Klasse, Reiter, Sortierung und Filter merken, nur bis zum Sperren? Vorschlag: ja.

| Vorher | Nachher · Entwurf |
|---|---|
| [![07 1366×768 vorher](bilder/07-ausschnitt-pc-vorher.png)](bilder/07-ausschnitt-pc-vorher.png) | [![07 1366×768 nachher](bilder/07-ausschnitt-pc-nachher.png)](bilder/07-ausschnitt-pc-nachher.png) |
| [![07 1024×768 Touch vorher](bilder/07-ausschnitt-touch-vorher.png)](bilder/07-ausschnitt-touch-vorher.png) | [![07 1024×768 Touch nachher](bilder/07-ausschnitt-touch-nachher.png)](bilder/07-ausschnitt-touch-nachher.png) |

<a id="08"></a>

## 08 · Navigation: „Klassen“ auf Unterseiten markieren

**Szene** · Notenbuch → Spalte → „Aus Punkten berechnen“.

**Änderung** · In der Leiste bleibt „Klassen“ markiert. Heute ist dort kein Bereich aktiv. Dasselbe betrifft laut Code auch Mündlich, Abgaben, Anwesenheit, Kann-Liste, Notenstand, Vertretung, Klausur, Gruppenarbeit und Gespräch einer Klasse; abgebildet ist nur die Einzelnote.

**Nachteile** · Keiner erkennbar.

**Offen** · Die Stunde einer Klasse bleibt wie bisher bei „Heute“ bzw. „Stundenplan“ (CL-03).

| Vorher | Nachher · Entwurf |
|---|---|
| [![08 1366×768 vorher](bilder/08-aktiver-bereich-pc-vorher.png)](bilder/08-aktiver-bereich-pc-vorher.png) | [![08 1366×768 nachher](bilder/08-aktiver-bereich-pc-nachher.png)](bilder/08-aktiver-bereich-pc-nachher.png) |
| [![08 1024×768 Touch vorher](bilder/08-aktiver-bereich-touch-vorher.png)](bilder/08-aktiver-bereich-touch-vorher.png) | [![08 1024×768 Touch nachher](bilder/08-aktiver-bereich-touch-nachher.png)](bilder/08-aktiver-bereich-touch-nachher.png) |

<a id="09"></a>

## 09 · Mehr: Fehlerprotokoll direkt zeigen

**Szene** · Zwei erfundene Programmfehler im Geräteprotokoll, dann „Mehr“.

**Änderung** · Nur wenn Fehler vorliegen, stehen sie mit Zeit, Seitenmuster und Meldung oben, mit „Kopieren“. Der Weg über Hilfe bleibt.

**Nachteile** · Technische Meldungen fallen auch denen auf, die damit nichts anfangen. Das Protokoll enthält bis zu 20 Einträge, die Karte sollte höchstens drei zeigen.

**Offen** · Soll ein Fehlerfenster direkt zu diesem Eintrag führen? Das ist hier nicht entworfen.

| Vorher | Nachher · Entwurf |
|---|---|
| [![09 1366×768 vorher](bilder/09-fehlerprotokoll-pc-vorher.png)](bilder/09-fehlerprotokoll-pc-vorher.png) | [![09 1366×768 nachher](bilder/09-fehlerprotokoll-pc-nachher.png)](bilder/09-fehlerprotokoll-pc-nachher.png) |
| [![09 1024×768 Touch vorher](bilder/09-fehlerprotokoll-touch-vorher.png)](bilder/09-fehlerprotokoll-touch-vorher.png) | [![09 1024×768 Touch nachher](bilder/09-fehlerprotokoll-touch-nachher.png)](bilder/09-fehlerprotokoll-touch-nachher.png) |

<a id="10"></a>

## 10 · Notenbuch: Gruppenköpfe beim Querrollen

**Szene** · Ganz nach rechts gerollt, achte Zeile oben.

**Änderung** · „Sonstige Leistungen (AT)“ und „Tests und Sonstiges 40 %“ bleiben neben der Namensspalte stehen. Heute sind die beiden Kopfzeilen dort leer.

**Nachteile** · Mehr Text im Blick.

**Offen** · Keine.

| Vorher | Nachher · Entwurf |
|---|---|
| [![10 1366×768 vorher](bilder/10-gruppenkopf-pc-vorher.png)](bilder/10-gruppenkopf-pc-vorher.png) | [![10 1366×768 nachher](bilder/10-gruppenkopf-pc-nachher.png)](bilder/10-gruppenkopf-pc-nachher.png) |
| [![10 1024×768 Touch vorher](bilder/10-gruppenkopf-touch-vorher.png)](bilder/10-gruppenkopf-touch-vorher.png) | [![10 1024×768 Touch nachher](bilder/10-gruppenkopf-touch-nachher.png)](bilder/10-gruppenkopf-touch-nachher.png) |

<a id="11"></a>

## 11 · Notenbuch: leere Zelle und null Punkte

**Szene** · Spalte „Projektmappe“ (11 von 31): 0 Punkte bei Rana Nguyen, darunter leere Zellen.

**Änderung** · In einer angefangenen Spalte steht „leer“ mit Schraffur. 0 bleibt eine rote Zahl mit „0%“. Noch nicht begonnene Spalten bleiben ruhig.

**Nachteile** · Bei vielen offenen Zellen unruhiger. „leer“ darf nicht mit „offen“ (gefehlt, Status ungeklärt, E104) verwechselt werden. Bei Sichtschutz muss auch die Schraffur verschwinden.

**Offen** · Genügt die Schraffur ohne Wort?

| Vorher | Nachher · Entwurf |
|---|---|
| [![11 1366×768 vorher](bilder/11-leer-oder-null-pc-vorher.png)](bilder/11-leer-oder-null-pc-vorher.png) | [![11 1366×768 nachher](bilder/11-leer-oder-null-pc-nachher.png)](bilder/11-leer-oder-null-pc-nachher.png) |
| [![11 1024×768 Touch vorher](bilder/11-leer-oder-null-touch-vorher.png)](bilder/11-leer-oder-null-touch-vorher.png) | [![11 1024×768 Touch nachher](bilder/11-leer-oder-null-touch-nachher.png)](bilder/11-leer-oder-null-touch-nachher.png) |

<a id="12"></a>

## 12 · Notenbuch: Person und Leistung bei der Eingabe

**Szene** · Leere Zelle bei Sena Özdemir angetippt.

**Änderung** · Spaltenkopf, Spalte und ganze Zeile sind markiert. Heute sind nur Name und Zelle hervorgehoben.

**Nachteile** · Mehr Farbe. Das Tippfeld verdeckt weiterhin den unteren Teil der Tabelle.

**Offen** · Keine.

| Vorher | Nachher · Entwurf |
|---|---|
| [![12 1366×768 vorher](bilder/12-aktive-zelle-pc-vorher.png)](bilder/12-aktive-zelle-pc-vorher.png) | [![12 1366×768 nachher](bilder/12-aktive-zelle-pc-nachher.png)](bilder/12-aktive-zelle-pc-nachher.png) |
| [![12 1024×768 Touch vorher](bilder/12-aktive-zelle-touch-vorher.png)](bilder/12-aktive-zelle-touch-vorher.png) | [![12 1024×768 Touch nachher](bilder/12-aktive-zelle-touch-nachher.png)](bilder/12-aktive-zelle-touch-nachher.png) |

<a id="13"></a>

## 13 · Spaltenfenster: „Aus Punkten berechnen“ nach oben

**Szene** · Eine Note aus Punkten übernommen, zurück im Notenbuch, Spalte „Projektmappe“ geöffnet.

**Änderung** · Stand der Spalte (mit Zahl der leeren Zellen) und „Aus Punkten berechnen“ stehen vor den Einstellungen. Der Weg ist in E327 freigegeben und bleibt.

**Nachteile** · Wer Name oder Datum ändern will, sucht sie weiter unten. Das Namensfeld bekommt weiterhin den Fokus, obwohl es nicht mehr oben steht.

**Offen** · Soll der Fokus dann auf „Aus Punkten berechnen“ liegen?

| Vorher | Nachher · Entwurf |
|---|---|
| [![13 1366×768 vorher](bilder/13-spaltenfenster-pc-vorher.png)](bilder/13-spaltenfenster-pc-vorher.png) | [![13 1366×768 nachher](bilder/13-spaltenfenster-pc-nachher.png)](bilder/13-spaltenfenster-pc-nachher.png) |
| [![13 1024×768 Touch vorher](bilder/13-spaltenfenster-touch-vorher.png)](bilder/13-spaltenfenster-touch-vorher.png) | [![13 1024×768 Touch nachher](bilder/13-spaltenfenster-touch-nachher.png)](bilder/13-spaltenfenster-touch-nachher.png) |

<a id="14"></a>

## 14 · Spaltenfenster: zusätzlich Rückgängig

**Szene** · Wie 13.

**Änderung** · Im Fenster steht ein Rückgängig-Knopf für die übernommene Note.

**Nachteile** · Dritter Weg neben der Hinweisleiste unten und „↶ Rückgängig“ im Kopf. Neben „Löschen“ und „Fertig“ wird es eng. Er nimmt immer die letzte Änderung zurück, auch wenn sie eine andere Spalte betraf.

**Offen** · Nur nötig, wenn dir Fertig → Rückgängig zu weit ist.

| Vorher | Nachher · Entwurf |
|---|---|
| [![14 1366×768 vorher](bilder/14-rueckgaengig-pc-vorher.png)](bilder/14-rueckgaengig-pc-vorher.png) | [![14 1366×768 nachher](bilder/14-rueckgaengig-pc-nachher.png)](bilder/14-rueckgaengig-pc-nachher.png) |
| [![14 1024×768 Touch vorher](bilder/14-rueckgaengig-touch-vorher.png)](bilder/14-rueckgaengig-touch-vorher.png) | [![14 1024×768 Touch nachher](bilder/14-rueckgaengig-touch-nachher.png)](bilder/14-rueckgaengig-touch-nachher.png) |

## Bereits freigegebene Wege

Unverändert bleiben „Unterricht öffnen“, „+ Leistung“, Blockfortschritt und die ersten fünf Aufgaben (E321), „Aus Punkten berechnen“ (E327), die linke Leiste und die vier Klassenreiter. Vertraulichkeit nach E29/E31: Kein Entwurf teilt Noten oder zeigt sie an neuer Stelle.

## Testdaten

`docs/testfaelle/fantasie-sicherung.json`, alle Namen erfunden. Beim Aufnehmen ergänzt (die Datei selbst bleibt unverändert): je eine Vertretung in fremder Klasse am 27. und 30.11.2026, elf Notenspalten in 1FOS 26-2 Englisch, 0 Punkte und eine leere Zelle in „Projektmappe“. Feste Uhrzeit Freitag, 27.11.2026, 10:00 bzw. Samstag, 28.11.2026, 10:00. Zwei gleiche Namen („Bastian Iwanow“) sind ein gewollter Grenzfall der Testdaten. Der Code-Hinweis und die WebUntis-Warnung sind echtes Verhalten der App mit diesem Stand.

## Neu erzeugen

```
cd app && npm ci && npm run build
node ../docs/konzept/uebersicht-080/quelle/bilder.mjs          # alle, oder z. B. … bilder.mjs 05 12
```

[`lauf.mjs`](quelle/lauf.mjs) Testumgebung · [`entwurf.mjs`](quelle/entwurf.mjs) die Änderungen je Paar · [`bilder.mjs`](quelle/bilder.mjs) Szenen und Wege. Die Bilder haben doppelte Pixeldichte.

## Bildprüfung und Grenzen

- Kein seitlicher Seitenüberlauf in den 56 Bildern (das Skript meldet ihn), keine Programmfehler. Die Bilder wurden paarweise angesehen.
- Tabellen und lange Seiten laufen absichtlich aus dem Ausschnitt. Schon heute gekürzte Untertitel in der Aufgabenliste („…“) bleiben außerhalb von Paar 05 so.
- Bestehend und nicht bearbeitet: „+ Notiz“ liegt über Inhalten am rechten unteren Rand. Bei 768 px Höhe mit Touch ist der Speicherstand unten in der Leiste angeschnitten.
- Nur Chromium mit nachgeahmtem Touch. Kein iPad, keine Tafel, kein dunkles Design, keine Breite unter 1024 px, kein Sichtschutz-Durchlauf.
