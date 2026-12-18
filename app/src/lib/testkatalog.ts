// Fragenkatalog für den Test der Interaktiv-Funktionen (E251, Entwicklungstest 22.12.2026).
// Jeder Punkt sagt, was zu tun ist und was dabei passieren soll. „Erwartet“ ist aus dem Code gelesen, nicht ausprobiert:
// stimmt es nicht, ist das ein Befund. Der Stand je Punkt liegt in `einstellungen.testStand`.
import type { Einstellungen } from './typen.ts';

export type TestStatus = 'ok' | 'fehler' | 'skip';

export interface TestPunkt {
  id: string;
  /** Kurzer Titel, auch für die Zusammenfassung. */
  titel: string;
  /** Was du tust. */
  tue: string;
  /** Was dabei passieren soll. */
  erwartet: string;
  /** Braucht zwei Geräte (Handy oder zweiter Browser). */
  handy?: true;
}

export interface TestGruppe {
  id: string;
  titel: string;
  /** Eine Zeile zur Vorbereitung. */
  vorab?: string;
  punkte: TestPunkt[];
}

export const KATALOG: TestGruppe[] = [
  {
    id: 'start', titel: '1 · Einrichten (5 Minuten)',
    vorab: 'Nur auf diesem Gerät. Mit „Mehr › Daten und Geräte“ muss der Abgleich mit deinem Server stehen, sonst gehen die Handys später nicht.',
    punkte: [
      { id: 'start-profil', titel: 'Schnellwahl „Interaktiv und Methoden“',
        tue: 'Mehr › Module › Schnellwahl „Interaktiv und Methoden“ antippen.',
        erwartet: 'Es bleiben Stunde, Sitzplan, Zufall, Interaktiv, Planung, Ablage und die Kernmodule. Unten erscheint „Rückgängig“ und holt die alte Auswahl zurück.' },
      { id: 'start-feedback', titel: 'Feedback-Knopf einschalten',
        tue: 'Oben auf dieser Seite „Feedback-Knopf einschalten“ antippen.',
        erwartet: 'Unten rechts erscheint der Feedback-Knopf, Strg+Umschalt+F öffnet ihn.' },
      { id: 'start-klasse', titel: 'Klasse mit erfundenen Namen',
        tue: 'Unter Klassen eine Klasse zum Ausprobieren haben (Beispieldaten). Falls keine da ist, wie sie sich anlegen lässt, ist das selbst schon ein Befund.',
        erwartet: 'Eine Klasse mit Namen, mit der du Runden mit Namen testen kannst. Echte Schülernamen bitte nicht verwenden.' },
      { id: 'start-hilfe', titel: 'Hilfe-Fragezeichen an den Formaten',
        tue: 'Planung › Interaktiver Unterricht › neues Element: an einem Format auf das Fragezeichen tippen, auch per Tastatur (Tab, Enter) und mit Escape schließen.',
        erwartet: 'Eine Hilfekarte mit Wozu, Vorbereiten, So läuft es, Beispielen. Schließt mit Escape und Tipp daneben. Verständlich für jemanden, der das Format nicht kennt?' }
    ]
  },
  {
    id: 'handy', titel: '2 · Mit Handys mitmachen',
    vorab: 'Ein Handy im selben WLAN wie die Tafel oder Mobilfunk. Öffne eine Stunde der Beispielklasse (Heute › Stunde).',
    punkte: [
      { id: 'handy-umfrage', titel: 'Umfrage mit Namen',
        tue: 'Live-Stunde › Werkzeuge › Mitmachen › Umfrage mit „mit Namen“ starten. QR-Code an der Tafel scannen, Namen antippen, antworten.',
        erwartet: 'Das Handy zeigt die Namen der Anwesenden. Nach der Wahl kommt die Frage. Die Tafel zeigt das Ergebnis ohne Namen, du siehst auf deinem Gerät, wer was gewählt hat.', handy: true },
      { id: 'handy-name-weg', titel: 'Vergebener Name ist gesperrt',
        tue: 'Auf einem zweiten Handy (oder zweiten Browser) denselben Code öffnen.',
        erwartet: 'Der schon gewählte Name ist grau und nicht antippbar. Wer sich vertippt hat, kann vom Lehrer freigegeben werden.', handy: true },
      { id: 'handy-code', titel: 'Code statt QR',
        tue: 'Auf dem Handy die Startseite des Mitmachens öffnen und den 6-stelligen Code von der Tafel eintippen.',
        erwartet: 'Dieselbe Runde öffnet sich. Zu viele falsche Codes bremsen.', handy: true },
      { id: 'handy-anonym', titel: 'Anonym ist deutlich als Wagnis markiert',
        tue: 'Eine Runde starten und „anonym“ wählen.',
        erwartet: 'Ein Hinweis in Warnfarbe sagt, dass Unfug sich niemandem zuordnen lässt. „Mit Namen“ ist beim Start vorgewählt.' },
      { id: 'handy-neuladen', titel: 'Handy neu laden',
        tue: 'Auf dem Handy mitten in der Runde die Seite neu laden oder kurz sperren und wieder öffnen.',
        erwartet: 'Das Handy kehrt auf denselben Platz zurück, kein zweiter Name wird belegt.', handy: true },
      { id: 'handy-quiz', titel: 'Quiz-Wettkampf',
        tue: 'Ein Quiz aus der Sammlung als Wettkampf starten, mit zwei Handys spielen, eine Etappe zu Ende bringen.',
        erwartet: 'Rangliste an der Tafel, Etappensieger nach der Etappe, Punkte stimmen mit den Antworten überein.', handy: true },
      { id: 'handy-lesen', titel: 'Leserennen',
        tue: 'Ein Leserennen starten (Beispiel aus der Sammlung) und mit einem Handy lesen und antworten.',
        erwartet: 'Text und Aufgaben auf dem Handy lesbar, Fortschritt an der Tafel.', handy: true },
      { id: 'handy-galerie', titel: 'Galerie mit Foto',
        tue: 'Format Galerie starten, vom Handy ein Foto oder einen Text abgeben, an der Tafel freigeben.',
        erwartet: 'Die Abgabe kommt bei dir an, erst nach Freigabe sehen es alle. Die Freigabe geht auch an der Tafel, nicht nur in der Karte.', handy: true },
      { id: 'handy-ende', titel: 'Tafel beenden',
        tue: 'Tafel beenden und im Auswahlbildschirm weitergehen.',
        erwartet: 'Eine Auswahl mit Kacheln; die Runde bleibt erreichbar oder wird sauber beendet. Das Handy zeigt „Runde beendet“.', handy: true }
    ]
  },
  {
    id: 'vorbereiten', titel: '3 · Zu Hause vorbereiten',
    vorab: 'Planung › Interaktiver Unterricht.',
    punkte: [
      { id: 'vor-neu', titel: 'Quiz im Baukasten bauen',
        tue: 'Ein Quiz mit drei Fragen anlegen, Zeit je Frage einstellen, speichern.',
        erwartet: 'Es erscheint in „Meine Sammlung“ mit Titel und Anzahl der Fragen.' },
      { id: 'vor-probe', titel: 'Probelauf',
        tue: 'Das Quiz mit „Ausprobieren“ im Probelauf spielen.',
        erwartet: 'Tafel und Handy nebeneinander, ohne dass echte Handys nötig sind.' },
      { id: 'vor-luecke', titel: 'Lückentext mit vielen Lücken',
        tue: 'Eine Frage Lückentext mit mehr als 8 Lücken (bis 20) schreiben.',
        erwartet: 'Bis 20 Lücken gehen, die Meldung bei zu vielen steht neben dem Feld und ist verständlich.' },
      { id: 'vor-anhaengen', titel: 'An Stunde hängen und mit einem Tipp starten',
        tue: 'Das Quiz an eine kommende Stunde der Beispielklasse hängen, in der Stunde unter Werkzeuge antippen.',
        erwartet: 'Die Runde startet ohne Zwischenschritt mit den Namen der Anwesenden.' }
    ]
  },
  {
    id: 'teilen', titel: '4 · Als Datei teilen',
    vorab: 'Zum Prüfen brauchst du einen zweiten Browser oder ein zweites Profil.',
    punkte: [
      { id: 'teilen-aus', titel: 'Aktivität als Datei herunterladen',
        tue: 'Meine Sammlung › Aktivität › „Als Datei teilen“ › Datei herunterladen.',
        erwartet: 'Das Fenster nennt, was in der Datei steckt und was nicht. Eine .json-Datei wird geladen.' },
      { id: 'teilen-ein', titel: 'Datei im zweiten Browser importieren',
        tue: 'Im zweiten Browser L.E.O. öffnen, „Aus Datei importieren“, die Datei wählen.',
        erwartet: 'Erst eine Vorschau, dann „In meine Sammlung übernehmen“ legt eine bearbeitbare Kopie an. Abbrechen ändert nichts.' }
    ]
  },
  {
    id: 'median', titel: '5 · MEDIAN-Methoden und Karten',
    vorab: 'Planung › Stundenblatt › Methode wählen und Methodenkarten.',
    punkte: [
      { id: 'median-karten', titel: 'Kartenmethoden in der Planung',
        tue: 'Eine Stunde planen und Sortieraufgabe, Dreiergespräch, Partnerinterview, Netzwerkspiel oder Strukturlegen einsetzen.',
        erwartet: 'Jede Methode hat eine kurze, eigene Beschreibung und eine druckbare Vorlage. Stimmen die Beschreibungen mit dem MEDIAN-Material überein?' },
      { id: 'median-grafiz', titel: 'Grafiz',
        tue: 'Grafiz als Technik einsetzen und das A4-Blatt ausdrucken.',
        erwartet: 'Ein A4-Blatt im Papier-und-Petrol-Stil, lesbar auf Papier.' },
      { id: 'median-druck', titel: 'Methodenkarten drucken',
        tue: 'Methodenkarten aus der Planung als PDF oder auf Papier ausgeben.',
        erwartet: 'Eine Karte je Methode, Schrift nicht abgeschnitten.' }
    ]
  },
  {
    id: 'tafel', titel: '6 · Tafel am echten Gerät',
    vorab: 'Nur am Tafel-PC oder Beamer im Raum. Aus der Planung zum Tafelstandard ist noch nichts gebaut.',
    punkte: [
      { id: 'tafel-skala', titel: 'Lesbarkeit aus der letzten Reihe',
        tue: 'Eine laufende Runde an der Tafel zeigen und aus der letzten Reihe lesen.',
        erwartet: 'Fragetext, Antworten und Ranglisten sind lesbar, nichts muss gescrollt werden. Notiere Bildschirmgröße und Windows-Skalierung beim Befund.' },
      { id: 'tafel-timer', titel: 'Timer, Zufall und Gruppen an der Tafel',
        tue: 'Timer starten, Zufall ziehen, Gruppen bilden (ohne Namensliste auch mit Zahlen).',
        erwartet: 'Alles lässt sich an der Tafel bedienen, auch ohne Handys und ohne Internet.' }
    ]
  },
  {
    id: 'alltag', titel: '7 · Gesamteindruck',
    punkte: [
      { id: 'alltag-finden', titel: 'Wo ist was?',
        tue: 'Ohne Anleitung: Eine Umfrage vorbereiten, an eine Stunde hängen und starten. Dabei laut denken.',
        erwartet: 'Du findest den Weg ohne Hilfe. Wo du suchst oder zögerst, ist ein Befund.' },
      { id: 'alltag-kollegen', titel: 'Würde das eine Kollegin nutzen?',
        tue: 'Stell dir eine Kollegin vor, die L.E.O. nicht kennt. Was würde sie nicht verstehen?',
        erwartet: 'Eine Notiz mit den drei größten Hürden.' }
    ]
  }
];

export const ALLE_PUNKTE: TestPunkt[] = KATALOG.flatMap((g) => g.punkte);

export interface TestStand { ok: number; fehler: number; skip: number; offen: number; gesamt: number }

export function teststand(e: Pick<Einstellungen, 'testStand'> | undefined): TestStand {
  const s = e?.testStand ?? {};
  let ok = 0, fehler = 0, skip = 0;
  for (const p of ALLE_PUNKTE) {
    const x = s[p.id]?.s;
    if (x === 'ok') ok++; else if (x === 'fehler') fehler++; else if (x === 'skip') skip++;
  }
  const gesamt = ALLE_PUNKTE.length;
  return { ok, fehler, skip, offen: gesamt - ok - fehler - skip, gesamt };
}

/** Zusammenfassung zum Weitergeben (Text, ohne Namen und Zugangsdaten). */
export function zusammenfassung(e: Pick<Einstellungen, 'testStand'> | undefined, version: string, jetzt = new Date()): string {
  const s = e?.testStand ?? {};
  const z = teststand(e);
  const zeilen = [`L.E.O. Testlauf, Version ${version}, ${jetzt.toLocaleDateString('de-DE')}`, `Passt ${z.ok} · Fehler ${z.fehler} · Übersprungen ${z.skip} · Offen ${z.offen} (von ${z.gesamt})`, ''];
  for (const g of KATALOG) {
    zeilen.push(`## ${g.titel}`);
    for (const p of g.punkte) {
      const x = s[p.id];
      const zeichen = x?.s === 'ok' ? '[x]' : x?.s === 'fehler' ? '[FEHLER]' : x?.s === 'skip' ? '[übersprungen]' : '[ ]';
      zeilen.push(`${zeichen} ${p.titel}${x?.n ? ` – ${x.n.replace(/\s+/g, ' ').trim()}` : ''}`);
    }
    zeilen.push('');
  }
  return zeilen.join('\n').trimEnd() + '\n';
}
