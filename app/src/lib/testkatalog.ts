// Fragenkatalog für den Test der Interaktiv-Funktionen (E251, gekürzt mit E262): nur, was ein Mensch vor Ort prüfen muss.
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
    id: 'handy', titel: '1 · Mit ein oder zwei Handys (etwa 5 Minuten)',
    vorab: 'Nur das, was ein echtes Gerät im Schulnetz braucht. Erst möglich, wenn der Briefkasten auf dem Schulserver läuft. Es reichen erfundene Namen.',
    punkte: [
      { id: 'briefkasten-verbinden', titel: 'Lehr-PC mit dem Schul-Briefkasten verbinden',
        tue: 'Am Lehr-PC: Mehr › Daten und Geräte › Schul-Briefkasten, den Schulcode eintragen und prüfen.',
        erwartet: '„Verbunden“ erscheint.' },
      { id: 'handy-umfrage', titel: 'QR-Code scannen und beitreten',
        tue: 'Planung › Interaktiver Unterricht › „Jetzt starten ohne Klasse“, zwei erfundene Namen einfügen, eine Umfrage starten. Am Handy im Schüler-WLAN den QR-Code von der Tafel scannen, Namen antippen, antworten.',
        erwartet: 'Der QR-Code führt auf leolivehandshake.osz-lus.de, die Seite öffnet sich ohne Zertifikatswarnung, die Antwort erscheint an der Tafel. Notiere bei einem Fehler, in welchem Netz das Handy war.', handy: true },
      { id: 'handy-neuladen', titel: 'Handy sperren und wieder öffnen',
        tue: 'In derselben Runde das Handy eine Minute sperren, dann entsperren.',
        erwartet: 'Das Handy ist noch auf demselben Platz, ohne neue Namenswahl.', handy: true },
      { id: 'handy-galerie', titel: 'Foto aus der Handykamera abgeben',
        tue: 'Eine Galerie mit Abgabe „Foto“ starten, am Handy ein Foto aufnehmen und abschicken, dann an der Tafel freigeben.',
        erwartet: 'Die Kamera öffnet sich, das Foto kommt richtig herum an und ist erst nach der Freigabe für alle sichtbar.', handy: true }
    ]
  },
  {
    id: 'start', titel: '2 · Am Rechner: verständlich?',
    punkte: [
      { id: 'start-hilfe', titel: 'Hilfe-Fragezeichen an den Formaten',
        tue: 'Planung › Interaktiver Unterricht › neues Element: an einem Format auf das Fragezeichen tippen, auch per Tastatur (Tab, Enter) und mit Escape schließen.',
        erwartet: 'Eine Hilfekarte mit Wozu, Vorbereiten, So läuft es, Beispielen. Schließt mit Escape und Tipp daneben. Verständlich für jemanden, der das Format nicht kennt?' },
      { id: 'alltag-finden', titel: 'Wo ist was?',
        tue: 'Ohne Anleitung: Eine Umfrage vorbereiten, an eine Stunde hängen und starten. Dabei laut denken.',
        erwartet: 'Du findest den Weg ohne Hilfe. Wo du suchst oder zögerst, ist ein Befund.' },
      { id: 'alltag-kollegen', titel: 'Würde das eine Kollegin nutzen?',
        tue: 'Stell dir eine Kollegin vor, die L.E.O. nicht kennt. Was würde sie nicht verstehen?',
        erwartet: 'Eine Notiz mit den drei größten Hürden.' }
    ]
  },
  {
    id: 'median', titel: '3 · MEDIAN: Inhalt und Papier',
    punkte: [
      { id: 'median-karten', titel: 'Kartenmethoden in der Planung',
        tue: 'Eine Stunde planen und Sortieraufgabe, Dreiergespräch, Partnerinterview, Netzwerkspiel oder Strukturlegen einsetzen.',
        erwartet: 'Jede Methode hat eine kurze, eigene Beschreibung und eine druckbare Vorlage. Stimmen die Beschreibungen mit dem MEDIAN-Material überein?' },
      { id: 'median-druck', titel: 'Vorlagen auf Papier',
        tue: 'Eine Methodenkarte und das Grafiz-Blatt ausdrucken.',
        erwartet: 'Nichts ist abgeschnitten, die Schrift ist auf Papier gut lesbar.' }
    ]
  },
  {
    id: 'tafel', titel: '4 · Tafel im Raum',
    vorab: 'Nur am Tafel-PC oder Beamer.',
    punkte: [
      { id: 'tafel-skala', titel: 'Lesbarkeit aus der letzten Reihe',
        tue: 'Eine laufende Runde an der Tafel zeigen und aus der letzten Reihe lesen.',
        erwartet: 'Fragetext, Antworten und Ranglisten sind lesbar, nichts muss gescrollt werden. Notiere Bildschirmgröße und Windows-Skalierung beim Befund.' },
      { id: 'tafel-timer', titel: 'Timer, Zufall und Gruppen an der Tafel',
        tue: 'Timer starten, Zufall ziehen, Gruppen bilden (ohne Namensliste auch mit Zahlen).',
        erwartet: 'Alles lässt sich an der Tafel bedienen, auch ohne Handys und ohne Internet.' }
    ]
  }
];

/** Bis 18.12. auf der Seite, am 22.12. gestrichen (E262): Kennung und Titel bleiben, damit alte Einträge lesbar und im Export sind. */
export const GESTRICHEN: { id: string; titel: string }[] = [
  { id: 'start-profil', titel: 'Schnellwahl „Interaktiv und Methoden“' },
  { id: 'start-feedback', titel: 'Feedback-Knopf einschalten' },
  { id: 'start-klasse', titel: 'Klasse mit erfundenen Namen' },
  { id: 'handy-name-weg', titel: 'Vergebener Name ist gesperrt' },
  { id: 'handy-code', titel: 'Code statt QR' },
  { id: 'handy-anonym', titel: 'Anonym ist deutlich als Wagnis markiert' },
  { id: 'handy-quiz', titel: 'Quiz-Wettkampf' },
  { id: 'handy-lesen', titel: 'Leserennen' },
  { id: 'handy-ende', titel: 'Tafel beenden' },
  { id: 'vor-neu', titel: 'Quiz im Baukasten bauen' },
  { id: 'vor-probe', titel: 'Probelauf' },
  { id: 'vor-luecke', titel: 'Lückentext mit vielen Lücken' },
  { id: 'vor-anhaengen', titel: 'An Stunde hängen und mit einem Tipp starten' },
  { id: 'teilen-aus', titel: 'Aktivität als Datei herunterladen' },
  { id: 'teilen-ein', titel: 'Datei im zweiten Browser importieren' },
  { id: 'median-grafiz', titel: 'Grafiz' }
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

/** Einträge zu gestrichenen Punkten, in der früheren Reihenfolge. */
export function fruehereEintraege(e: Pick<Einstellungen, 'testStand'> | undefined) {
  const s = e?.testStand ?? {};
  return GESTRICHEN.filter((g) => s[g.id]).map((g) => ({ ...g, ...s[g.id] }));
}

function zeile(titel: string, x: { s?: TestStatus; n?: string } | undefined): string {
  const zeichen = x?.s === 'ok' ? '[x]' : x?.s === 'fehler' ? '[FEHLER]' : x?.s === 'skip' ? '[übersprungen]' : '[ ]';
  return `${zeichen} ${titel}${x?.n ? ` – ${x.n.replace(/\s+/g, ' ').trim()}` : ''}`;
}

/** Zusammenfassung zum Weitergeben (Text, ohne Namen und Zugangsdaten). */
export function zusammenfassung(e: Pick<Einstellungen, 'testStand'> | undefined, version: string, jetzt = new Date()): string {
  const s = e?.testStand ?? {};
  const z = teststand(e);
  const zeilen = [`L.E.O. Testlauf, Version ${version}, ${jetzt.toLocaleDateString('de-DE')}`, `Passt ${z.ok} · Fehler ${z.fehler} · Übersprungen ${z.skip} · Offen ${z.offen} (von ${z.gesamt})`, ''];
  for (const g of KATALOG) {
    zeilen.push(`## ${g.titel}`);
    for (const p of g.punkte) zeilen.push(zeile(p.titel, s[p.id]));
    zeilen.push('');
  }
  const frueher = fruehereEintraege(e);
  if (frueher.length) {
    zeilen.push('## Frühere Punkte (inzwischen gestrichen)');
    for (const p of frueher) zeilen.push(zeile(p.titel, p));
    zeilen.push('');
  }
  return zeilen.join('\n').trimEnd() + '\n';
}
