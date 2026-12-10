# Quiz schnell erstellen, mit und ohne KI

Stand 10.12.2026 (E222). Gilt für den Quiz-Wettkampf unter **Planung › Sammlung › Meine Sammlung › Neues Quiz**.
Siehe auch [QUIZ_WETTKAMPF.md](QUIZ_WETTKAMPF.md) für das Spiel selbst.

## 1. Ohne KI

Im **Baukasten** wählst du die Frageart, füllst die Felder aus und tippst die richtige Antwort an. Im Reiter **Text** kannst du dieselbe Runde in Kurzschrift bearbeiten oder weitergeben.

1. **Tippen in der Kurzschrift.** Eine Frage beginnt mit `?`, darunter die richtige Antwort mit `+` und die falschen mit `-`.
   Mehr braucht eine Auswahlfrage nicht. Rechts erscheint sofort die Vorschau, Fehler stehen mit Zeilennummer darunter.
2. **Bausteine anfügen.** Unter dem Textfeld fügen die Knöpfe *Auswahl A–D, Wahr/falsch, Schätzen, Reihenfolge, Zuordnen,
   Freitext, Neues Level* ein fertiges Gerüst ein, das du nur noch überschreibst.
3. **In der Vorschau nachschärfen.** Antippen einer Antwort macht sie zur richtigen. Je Frage lassen sich Level, Zeit und
   Risiko umstellen, ohne den Text anzufassen.
4. **Aus Word oder Excel übernehmen.** Fragen und Antworten aus einer alten Datei hineinkopieren und nur die Zeichen
   `?`, `+` und `-` davorsetzen. Nummern wie „1.“ und Fettdruck stören nicht.
5. **Wiederverwenden.** Gespeicherte Runden bleiben in *Meine Sammlung* und lassen sich bearbeiten und erneut spielen.
   Den Text einer Runde kannst du auch kopieren und Kolleginnen und Kollegen schicken, sie fügen ihn in ein neues Quiz ein.

## 2. Mit der eigenen KI

L.E.O. schickt nichts an eine KI. Du nutzt die KI deiner Wahl (z. B. die der Schule) und kopierst nur Text hin und her.
**Keine Schülernamen in die KI schreiben.**

1. Im Quiz-Editor den Reiter **Mit KI** öffnen.
2. Thema mit Klasse und Niveau eintragen (z. B. „Unit 4: Trends beschreiben, B1, FOS 11“), Anzahl Level, Fragen je Level
   und Sprache wählen.
3. **„Bitte kopieren“** drücken und den Text in die KI einfügen.
4. Die Antwort der KI **komplett kopieren** (bei ChatGPT, Copilot und Co. über „Code kopieren“ am Codeblock) und in
   das Feld **Antwort der KI** einfügen. Wähle **In den Baukasten übernehmen**.
5. Die übernommenen Fragekarten prüfen. Im **Studio** kannst du die fertige KI-Runde als **Probespiel** durchgehen. Meldet L.E.O. einen Fehler, steht die Zeile dabei. Entweder dort selbst ändern oder der KI
   schreiben: „Zeile 25: jeden Begriff nur einmal. Bitte korrigieren und das ganze Quiz noch einmal ausgeben.“
6. Inhalt fachlich kontrollieren. Die KI kann sich irren, besonders bei Zahlen für Schätzfragen.

Ohne L.E.O. zur Hand: Die Bitte unten kopieren, die Zeile THEMA ausfüllen und die Zahlen bei UMFANG anpassen.

### Häufige Meldungen

| Meldung | Bedeutung |
|---|---|
| genau eine Antwort mit + markieren | Die KI hat keine oder mehrere richtige Antworten markiert. |
| zwei gleiche Antworten | Zwei Antworten sind wörtlich gleich. |
| nur eine Antwortart je Frage | Unter einer Frage stehen z. B. `+`-Zeilen und eine `=`-Zeile. |
| jeden Begriff nur einmal | Beim Zuordnen kommt ein Begriff doppelt vor. |
| Text vor der ersten Frage wird nicht verwendet | Die KI hat eine Einleitung geschrieben. Harmlos, kann gelöscht werden. |
| höchstens 60 Fragen | Mehr passt nicht in einen Wettkampf. |

## 3. Die Bitte an die KI (Standard: 5 Level × 10 Fragen, Deutsch)

Dieser Text ist genau der, den der Knopf „Bitte kopieren“ liefert (ein Test hält beide gleich).

```text
Du erstellst ein Quiz für einen Quiz-Wettkampf im Unterricht (Berufsschule/Fachoberschule, Schülerinnen und Schüler ab 16).

THEMA: [Thema, Klasse und Niveau eintragen]
SPRACHE der Fragen und Antworten: Deutsch
UMFANG: 5 Level mit steigender Schwierigkeit, je 10 Fragen (zusammen 50).

INHALT
- Mische die Fragearten: vor allem Auswahlfragen, dazu Wahr/Falsch, Schätzfragen, Reihenfolge, Zuordnen und kurze Freitext-Fragen.
- Auswahlfragen: 4 Antworten, genau eine richtig. Die falschen Antworten sind plausibel (typische Fehler) und ungefähr so lang wie die richtige.
- Die Reihenfolge der Antworten ist egal, L.E.O. mischt sie selbst.
- Höchstens 2 Risiko-Fragen (Zeile beginnt mit ?!), am besten in den letzten Leveln. Risiko-Fragen sind Auswahlfragen oder Wahr/Falsch.
- Fragen kurz und eindeutig, höchstens 300 Zeichen. Antworten höchstens 120 Zeichen.
- Nur gesichertes Wissen. Keine Namen von echten Schülerinnen oder Schülern.

SCHREIBWEISE (genau einhalten, jede Angabe in einer eigenen Zeile)
- Erste Zeile: # Titel des Quiz
- Jedes Level beginnt mit: ## Level 1: Name des Levels  (dann ## Level 2: …, höchstens 5 Level)
- Jede Frage beginnt mit ? und dem Fragetext. Zwischen zwei Fragen steht eine Leerzeile.
- Auswahlfrage: darunter 2 bis 6 Zeilen, die richtige mit +, die falschen mit -.
- Wahr/Falsch: darunter genau eine Zeile = wahr oder = falsch.
- Schätzfrage: darunter = Zahl ± Abweichung (Zahl ohne Einheit, ohne Tausenderpunkte; ab dieser Abweichung gibt es 0 Punkte).
- Reihenfolge: darunter 3 bis 8 Zeilen mit >, in der richtigen Reihenfolge.
- Zuordnen: darunter 2 bis 10 Zeilen ~ Begriff = Kategorie, mit 2 bis 5 verschiedenen Kategorien, jeder Begriff nur einmal.
- Freitext: darunter 1 bis 5 Zeilen mit * und einer richtigen Musterlösung (kurz, 1 bis 5 Wörter).
- Risiko-Frage: ?! statt ?.
- Eigene Zeit (nur wenn nötig): unter der Frage eine Zeile @ Sekunden, z. B. @ 40 bei langen Fragen.
- Jede Frage hat genau eine dieser Antwortarten.
- Keine Nummern, kein Fettdruck, keine Aufzählungszeichen, keine Erklärungen, keine Lösungsliste am Ende.

BEISPIEL (nur das Format übernehmen, nicht den Inhalt):

# Wasser im Alltag

## Level 1: Aufwärmen

? Wie viel Prozent der Erdoberfläche sind ungefähr von Wasser bedeckt?
+ etwa 70 %
- etwa 30 %
- etwa 50 %
- etwa 90 %

? Leitungswasser in Deutschland ist eines der am strengsten kontrollierten Lebensmittel.
= wahr

? Wie viele Liter Wasser verbraucht eine Person in Deutschland im Durchschnitt pro Tag im Haushalt?
= 125 ± 60

## Level 2: Jetzt wird es kniffliger

? Bringe den Weg des Trinkwassers in die richtige Reihenfolge.
> Grundwasser wird gefördert
> Wasser wird im Wasserwerk aufbereitet
> Wasser wird im Hochbehälter gespeichert
> Wasser kommt aus dem Wasserhahn

? Ordne die Wörter dem richtigen Aggregatzustand zu.
~ Eis = fest
~ Hagel = fest
~ Regen = flüssig
~ Wasserdampf = gasförmig
@ 40

? Nenne ein Wort für Wasser, das aus dem Boden an die Oberfläche tritt.
* Quelle
* Quellwasser

?! Bei wie viel Grad Celsius siedet Wasser auf Meereshöhe?
+ 100 °C
- 90 °C
- 80 °C
- 120 °C

AUSGABE
Gib NUR das fertige Quiz in dieser Schreibweise aus, als einen einzigen Codeblock, ohne Text davor oder danach.
Prüfe vor der Ausgabe: genau ein + je Auswahlfrage, keine doppelten Antworten, jede Zeile beginnt mit dem richtigen Zeichen.
```

## 4. Kurzschrift auf einen Blick

| Zeile | Bedeutung |
|---|---|
| `# Titel` | Titel des Quiz (erste Zeile) |
| `## Level 2: Name` | neues Level (1 bis 5) |
| `? Frage` | neue Frage |
| `?! Frage` | Risiko-Frage (mit Einsatz) |
| `+ Antwort` / `- Antwort` | richtige / falsche Antwort (2 bis 6) |
| `= wahr` / `= falsch` | Wahr/Falsch |
| `= 125 ± 60` | Schätzfrage mit Toleranz |
| `> Schritt` | Reihenfolge (3 bis 8, in richtiger Reihenfolge) |
| `~ Begriff = Kategorie` | Zuordnen (2 bis 10 Begriffe, 2 bis 5 Kategorien) |
| `* Musterlösung` | Freitext (kurze Antwort) |
| `@ 40` | eigene Sekunden für diese Frage |
