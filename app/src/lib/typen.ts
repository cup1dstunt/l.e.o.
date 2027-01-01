// Datenmodell des Prototyps. Alles liegt lokal im Gerät (IndexedDB), es gibt keinen Notenserver.

// FHR (E213): FHR-Prüfungsfach einer KA-Klasse (Doppelqualifikation), Noten 1–6 als Notenschnitt ohne Prozente
export type Profil = 'FOS' | 'OSZ' | 'FHR';
export type Gruppe = 'klausuren' | 'sl' | 'mitarbeit';
export type Stufe = 1 | 2 | 3 | 4 | 5; // Smiley 1 = Note 1 (sehr gut) … Smiley 5 = Note 5 (E72)

export interface Schueler {
  id: string;
  vorname: string;
  nachname: string;
  geburt: string; // ISO-Datum, leer wenn unbekannt (WebUntis liefert es nur per Export)
  geschlecht: 'w' | 'm' | 'd';
  mailDienst: string;
  mailPrivat?: string;
  nta?: string; // Nachteilsausgleich, z. B. „Zeitverlängerung 25 %“
  untisId?: number; // Herkunft WebUntis (V11): Abgleich über diese Nummer
  klasse?: string; // Klassenname laut WebUntis
  klasseSicher?: boolean; // Klasse stammt aus dem Export bzw. Stammdaten-Bericht, nicht aus dem Stundenplan geraten
  lusd?: string; // LokalerCode aus dem LUSD-Export (D12, E200): ordnet wiederholte Importe sicher zu
  herkunft?: 'datei'; // aus dem Stammdaten-Export aufgenommen (E119); der WebUntis-Abgleich ordnet später über den Namen zu
}

export interface Leistung {
  id: string;
  name: string;
  gruppe: Gruppe;
  art: string; // Klausur, Test, Präsentation, Abgabe, Monatsnote …
  gewicht: number; // relativ innerhalb der Gruppe (E41)
  datum?: string;
  monat?: string; // nur Monatsnoten, Format JJJJ-MM
  ewh?: { titel: string; geholt: string }; // Noten aus EWH Korrektur übernommen (optionales Modul, N4)
  klausur?: KlausurAngaben; // nur Klausuren: Angaben für Einreichen/Genehmigung (Klausurauswertung, E156)
  maxPunkte?: number; // Höchstpunktzahl: „34“ im Modus Erreicht wird zu 34/max → Prozent → Note (Tippfeld, E204)
  aufgaben?: number[]; // Einzelnote berechnen (E327): Höchstpunkte je Aufgabe
  nurSumme?: boolean; // Einzelnote berechnen: nur Gesamtpunkte statt Punkte je Aufgabe
  sammel?: boolean; // Sammelspalte „Einzelleistungen“ (E175): mehrere Einträge je Schüler, die Zelle hält den Schnitt
}

/** Angaben zur Klausur für die Vordrucke und der Stand der Abgabe (klausur.ts, E156). */
export interface KlausurAngaben {
  nr?: string; // Nr. der Arbeit im Semester
  thema?: string;
  dauer?: string; // Minuten
  stunden?: string; // Unterrichtsstunden, in denen der Stoff behandelt wurde (Genehmigung)
  fachsemester?: string;
  auswahl?: string[]; // eigene Wahl der drei Arbeiten (gut, durchschnittlich, schwach), Schüler-ids
  abgegeben?: string; // ISO-Datum: eingereicht bzw. zur Genehmigung gegeben
  genehmigt?: string; // ISO-Datum der Genehmigung
  zurueck?: string; // ISO-Datum: an die Klasse zurückgegeben (Korrektur-Uhr, D9/E195)
  inhalte?: KlausurInhalt[]; // Klausurstoff (P27, E212): was in der Klausur drankommt
  haken?: Record<string, string>; // Checkliste (E212): Punkt-id → ISO-Datum von Hand abgehakt oder „aus“ (ausgeblendet)
  eigene?: { id: string; text: string }[]; // eigene Checklisten-Punkte nur dieser Klausur
}

/** Ein Inhalt des Klausurstoffs (P27, E212): gleiche Form wie ein Kann-Punkt, nur ohne „Ich kann“. */
export interface KlausurInhalt {
  id: string; // eindeutig in der Klasse, steht in lernstoff[…].klausurStoff
  text: string;
  level: 1 | 2 | 3;
  bereich: 'fach' | 'ueber';
  herkunft?: string; // „reihe:<id>“, „format:<id>“, „curriculum“, „klausur:<id>“ oder leer = eigener
}

export interface Zelle {
  wert?: number;
  prozent?: number; // erreichte Prozent (0–100, ganze Zahl wie in der UPZ), wenn aus Punkten berechnet; OSZ rechnet damit (E154)
  status?: 'E' | 'UE' | 'offen'; // offen = gefehlt, Entschuldigung noch ungeklärt; darf nachschreiben (E104)
  gewicht?: number; // Einzelgewicht, ersetzt das Spaltengewicht für diesen Schüler
  stern?: string; // Vorbehalt (E42)
  eintraege?: EinzelEintrag[]; // nur Sammelspalte (E175): einzelne Leistungen, wert/prozent sind ihr Schnitt
  aufgaben?: (number | null)[]; // Einzelnote berechnen (E327): erreichte Punkte je Aufgabe
  punkte?: number; // Einzelnote berechnen: erreichte Gesamtpunkte
  anwesend?: boolean; // nur Klausuren: trotz Fehlzeit am Tag mitgeschrieben, kein Nachschreiben (E223)
}

/** Eine einzelne Leistung in der Sammelspalte „Einzelleistungen“ (E175), z. B. aus der Live-Stunde. */
export interface EinzelEintrag {
  id: string;
  datum: string; // ISO-Datum
  art: string; // Abfrage, Kurzvortrag …
  wert: number; // FOS 0–15, OSZ Note 1–6
}

/** Sitzordnung nur für eine Stunde (E175): Schüler-id → Tischnummer im Plan des Raums; die Tische bleiben gleich. */
export interface SitzHeute {
  datum: string;
  raum: string;
  platz: Record<string, number>;
}

export interface Gewichte {
  klausuren: number; // fest 0,5 (E83, Schulvorgabe), nur aus Kompatibilität gespeichert
  sonstige: number; // fest 0,5
  mitarbeit: number; // mündliche Leistungen innerhalb AT (E85), frei
  sl: number; // übrige sonstige Leistungen (Tests, Präsentationen …)
}

export interface Abgabe {
  id: string;
  titel: string;
  frist: string; // ISO-Datum
  fertig?: true; // abgeschlossen: kein Hinweis mehr auf Heute
}

export interface Kurs {
  id: string;
  name: string;
  fach: string;
  klasse: string;
  raum: string;
  profil: Profil;
  profilFest?: boolean; // Schlüssel von der Lehrkraft selbst gewählt: keine Vorbelegung, kein Hinweis mehr (KA-Klassen, E213)
  schueler: string[];
  leistungen: Leistung[];
  gewichte: Gewichte;
  zellen: Record<string, Zelle>; // Schlüssel `${leistungId}:${schuelerId}`
  endnoten: Record<string, number>; // festgelegte Endnote je Schüler
  stundenGehalten: number; // Basis der Fehlzeitenquote
  eintritt?: Record<string, string>; // später eingetreten oder gewechselt (F14, E163): ISO-Datum je Schüler, Quote erst ab da
  lernstoff: Record<string, Lernstoff>; // je Stunde (E208): erster Block des Tages = Datum, weitere `datum#2` …
  uebergang: { text: string; datum: string } | null; // neuester Stand („Wo wir stehengeblieben sind“), aus lernstoff[datum].stand nachgeführt (lib/stand.ts)
  hausaufgaben?: Record<string, 'fehlt' | 'teils'>; // Hausaufgabenkontrolle (P8, E155), Schlüssel `${datum}:${schuelerId}`; fehlt = gemacht
  abgaben?: Abgabe[]; // Abgaben mit Frist (I19, Q14), neueste zuerst
  abgegeben?: Record<string, string>; // Schlüssel `${abgabeId}:${schuelerId}`, Wert = Tag der Abgabe; fehlt = noch offen
  parallel?: string; // Parallelklasse (gleiches Fach): Stundenblätter lassen sich dorthin übertragen (E224)
  merker?: Merker[]; // „Nicht vergessen“ für die nächste Stunde der Klasse, bis abgehakt (V18)
  sitzplan: Sitzplan; // Hauptplan (ohne Raum oder im häufigsten Raum)
  sitzplaene?: Sitzplan[]; // weitere Sitzordnungen derselben Klasse in anderen Räumen (E146)
  sitzHeute?: SitzHeute; // nur heute umgesetzt (E175), gilt nur am Datum und im Raum
  test?: boolean; // Testklasse für die Teststunde (E126), erfundene Namen, kein Stundenplan
  untis?: { klasseId: number; fachId: number; klassen?: number[] }; // Herkunft WebUntis: Klasse + Fach; `klassen` bei zusammengelegten Klassen
  zufall?: ZufallStand; // fairer Zufall über mehrere Stunden (P5, E109)
  gruppenRegeln?: GruppenRegeln; // „nicht zusammen“ / „gern zusammen“ (P7)
  sitzWuensche?: Record<string, { vorne?: boolean; fest?: boolean }>; // Platzwünsche je Schüler (vorne sitzen, fester Platz)
  gruppensaetze?: Gruppensatz[]; // gespeicherte Gruppen, neueste zuerst (P8)
  gruppenAktiv?: string; // id des Gruppensatzes, der im Sitzplan erscheint
  muendlich?: MuendlichEinstellung; // Raster und Schwelle für die mündlichen Leistungen (FB7, E110)
  einschaetzungen?: Record<string, RasterEinschaetzung>; // Schlüssel `${monat}:${schuelerId}`
  selbst?: Record<string, SelbstRunde>; // Selbsteinschätzung per Link (FB7b, E116), Schlüssel = Monat
  kannListen?: KannListe[]; // Kann-Listen je Reihe oder Klausur (P19, E161), neueste zuerst
  lernkarten?: Lernkarte[]; // Lernlandkarten der Klasse (E278), Punkte liegen in der verknüpften Kann-Liste
  vertretungen?: Record<string, { id: string; schluessel: string; basis: string; erstellt: string }>; // Vertretungslinks (P13, E158), Schlüssel = Datum
  schulExcel?: import('./schulexcel.ts').SchulExcelWahl; // Schul-Excel der Klasse (P3, E170): Blatt, Halbjahr, Zuordnung der Zeilen 4–43
  projekte?: Projekt[]; // Gruppenarbeit über mehrere Stunden (P9, E118), neueste zuerst
  reihen?: Reihe[]; // Semesterplanung (PB16, E114): Unterrichtsreihen in Reihenfolge
  vorrat?: Reihe[]; // Bausteine, die (noch) nicht eingeplant sind, z. B. abgewählte Sequenzen eines Lernfelds (E169)
  formatGeprueft?: Record<string, string>; // Format-id → Datum, an dem es geprüft wurde (E169)
  lernfeldVorlage?: LernfeldVorlage; // Feldbeschriftungen des zuletzt importierten Lernfelds, für den Export (E169)
  exportKlassen?: string[]; // Klassen (klein, ohne Leerzeichen), deren Export eingelesen wurde: dann gilt der Export als vollständige Liste
  untisStunden?: string[]; // echte Termine laut WebUntis im Schuljahr, `${datum}|${beginn}|${ende}` (auch Blockwochen, A/B-Wochen)
  // Halbjahresende (E143)
  nVermerk?: Record<string, true>; // Zeugniskonferenz hat „N“ beschlossen: Zeugnisliste zeigt N statt der Note
  konferenz?: boolean; // 30-%-Regel und Zeugniskonferenz in dieser Klasse; fehlt = FOS oder Klasse beginnt mit „KA“ (E134)
  halbjahre?: HalbjahrArchiv[]; // abgeschlossene Halbjahre, neueste zuerst, nur noch zum Lesen
  archiviert?: string; // ISO-Datum: Klasse beendet, erscheint nur noch im Archiv
}

/** Ein abgeschlossenes Halbjahr einer Klasse (E143): Notenbuch zum Lesen, Endnoten, Fehlzeiten beim Abschluss. */
export interface HalbjahrArchiv {
  id: string; // `${Startjahr des Schuljahres}-${1|2}`, z. B. „2026-1“
  name: string; // „1. Hj. 2026/27“
  von: string;
  bis: string;
  abgeschlossen: string; // ISO-Zeitpunkt
  profil: Profil;
  gewichte: Gewichte;
  schueler: string[];
  leistungen: Leistung[];
  zellen: Record<string, Zelle>;
  endnoten: Record<string, number>;
  nVermerk?: Record<string, true>;
  fehl?: Record<string, { stunden: number; gehalten: number; quote: number | null }>; // Stand beim Abschluss
}

export interface MethodenVorlage {
  id: string;
  titel: string;
  methode: import('./planungshilfe').PlanMethode;
  plan: MethodenPlan;
}

export interface MethodenPlan {
  reihenfolge?: string; // Stationen: frei oder fest
  liste?: string; // je Zeile ein Expertenthema, eine Station oder eine Rolle
  auftrag?: string;
  material?: string;
  groesse?: string;
  rueckkehr?: string; // Gruppenpuzzle: Auftrag für die Rückkehr in die Stammgruppe (optional, Kartendruck)
}

/** Was in einer Stunde dran ist (PB15) und wo man stehengeblieben ist (PB1). */
export interface Lernstoff {
  vorbereitet?: true; // bewusst abgeschlossen, auch ohne Ablauf
  text: string; // Thema / Stoff
  hausaufgabe: string;
  stand?: string; // „Wo wir stehengeblieben sind“, beim Tippen gespeichert
  taetigkeiten?: string[]; // Tätigkeitsbereiche der kognitiven Landkarte (P20, E160), ids aus planungshilfe.ts
  methodenPlan?: Partial<Record<import('./planungshilfe').PlanMethode, MethodenPlan>>;
  methoden?: string[]; // Methoden und Arbeitstechniken (P21, E160), id aus planungshilfe.ts oder eigener Text
  ablauf?: string; // optionaler Stundenablauf (E164), eine Zeile je Schritt mit Minuten, z. B. „10 Einstieg“ (lib/ablauf.ts)
  tafel?: string; // Aufgabe, die die Tafel-Ansicht groß zeigt (E164)
  exit?: ExitTicket; // Exit-Ticket der Stunde (P15, E167)
  methode?: MethodeStand; // Methodenhelfer der Stunde (P15, E167)
  mitmachen?: MitRaum; // Blitzfragen der Stunde (Interaktiv Stufe 1, E174)
  formate?: string[]; // geübte Formate in diesem Block (E169), ids aus einstellungen.formate
  klausurStoff?: string[]; // Klausurinhalte, die in dieser Stunde drankommen (P27, E212), ids aus Leistung.klausur.inhalte
  ziel?: string; // Ziel der Stunde (Stundenblatt, P28/E224)
  runden?: string[]; // vorbereitete Mitmach-Elemente (Quiz, Leserennen, Fragenfolge) aus einstellungen.mitRunden (E224, E229)
  rundenPhase?: Record<string, string>; // Element-Id → Phase des Ablaufs, in der es drankommt (E229)
  fragen?: MitVorlage[]; // vorbereitete Mitmachen-Fragen (Kopien aus der Sammlung, E224)
  ausfallOk?: boolean; // Stunde fällt aus, Planung soll trotzdem am Tag bleiben (Nachrücken nicht mehr fragen, E224)
  phasenstand?: { erledigt: string[]; offen: string[]; ziel?: string }; // E321, Momentaufnahme beim Abschluss
  geschafft?: 'ja' | 'teil' | 'nein'; // Soll/Ist am Stundenende (E224)
}

/** Gespeicherte Unterrichtsreihe zum Wiederverwenden („Meine Reihen“, P28/E224): Stundenblätter der Reihe der Reihe nach. */
export interface GespeicherteReihe {
  faehigkeiten?: string[]; // geplante Format-IDs der Reihe, unabhängig von den tatsächlich geübten Stunden
  id: string;
  titel: string;
  fach: string;
  bloecke: number;
  stunden: Partial<Lernstoff>[]; // Block 1 … n der Reihe, nur Planungsfelder
  herkunft: string; // Klasse, aus der sie gespeichert wurde
  gespeichert: string; // ISO-Zeit
}

/** Exit-Ticket per QR (P15, E167): ein Link für die Klasse, Antworten anonym und verschlüsselt (lib/interaktiv.ts). */
export interface ExitTicket {
  id: string; // 16 Hex-Zeichen, Datei auf dem Server
  token: string; // Link-Token (Id + Zufall), steht im QR-Code
  basis: string; // Adresse des Servers für den Link
  privat: JsonWebKey; // privater Schlüssel, nur auf den Geräten der Lehrkraft
  fragen: string[];
  skala: boolean; // „Wie gut hast du das heute verstanden?“
  bis: string; // ISO-Zeitpunkt, danach nimmt der Server nichts mehr an
  erstellt: string;
  antworten: ExitAntwort[]; // entschlüsselt, ohne Namen
  geholt?: string;
  beendet?: string; // auf dem Server gelöscht
}
export interface ExitAntwort { skala?: 1 | 2 | 3; texte: string[]; zeit: string }

/** Mitmachen (Interaktiv Stufe 1, E174, lib/mitmachen.ts): ein Raum je Stunde, Fragen nacheinander. */
export type MitArt = 'bildpunkt' | 'mindmap' | 'escape' | 'duell' | 'tps' | 'interview' | 'peer' | 'werkstatt' | 'belege' | 'fehler' | 'argumente' | 'karten' | 'mehrfach' | 'budget' | 'luecken' | 'umfrage' | 'janein' | 'skala' | 'wortwolke' | 'frei' | 'schaetzen' | 'quiz' | 'ampel' | 'linie'
  | 'fragen' | 'feedback' | 'reihenfolge' | 'zuordnen' | 'themen' | 'galerie' | 'lesen'
  | 'graph' // „Triff den Graphen“ (E309)
  | 'zufall' // Zufallsexperiment am Handy (E310)
  | 'daten' // Klassendaten: eine Zahl je Person, Kennzahlen und Boxplot (E310)
  | 'infogap' | 'rollen' // Partnerkarten (E281): jedes Handy bekommt eine andere Karte
  | 'einsatz'; // Risiko-Frage im Quiz-Wettkampf: Einsatz-Phase vor der eigentlichen Frage (E219), nicht als Blitzfrage wählbar
export type GalerieTyp = 'pdf' | 'pptx' | 'odp' | 'docx' | 'jpg' | 'png';
export interface GalerieDatei { typ: GalerieTyp; key: string; iv: string }
/** Karte eines Info-Gap oder Rollenspiels (E281). `ziel` ist verdeckt, `punkte` ist die Checkliste der beobachtenden Person. */
export interface MitKarte { name: string; text: string; ziel?: string; redemittel?: string; punkte?: string[]; beobachter?: boolean }
export interface MitVorlage {
  kette?: string[]; // Kettengeschichte (E294): letzter Satz je Geschichte, jedes Handy sieht nur einen
  ketteRunde?: number; // ab 1, nur Lehrgerät
  tabu?: number; // Tabu-Karten schreiben (E314): so viele gesperrte Wörter; die Antwort ist „Wort: a, b, c“
  regel?: string; // Zusatzregel der Lehrkraft dazu
  nurIch?: boolean; // mit `kette`: nur diese Person liest ihre Karte
  stirn?: boolean; // „Wer bin ich?“ (E312): das Handy zeigt den eigenen Namen aus `kette` zum Hinhalten, keine Antwort
  karten?: MitKarte[]; // Info-Gap: Partner A und B; Rollenspiel: 2 bis 4 Rollen
  vorbereitung?: number; // Rollenspiel (E311): Minuten Vorbereitung, bevor das Gespräch startet
  telefon?: boolean; // Rollenspiel: als Anruf, Rücken an Rücken
  wendung?: string; // Rollenspiel: Ereignis, das die Lehrkraft mittendrin sendet
  wendungAn?: number; // nur an diese Karte, fehlt = an alle
  nachfass?: string; // Rollenspiel (E315): zweite Runde nach dem Gespräch, Auftrag auf Englisch
  nachfassSprache?: boolean; // als Sprachnachricht (bleibt auf dem Handy), sonst als Mail
  aufloesung?: string; // Lösung oder Gesprächsimpuls, erst nach dem Auflösen auf Tafel und Handys
  bild?: string; // kompaktes JPEG
  antwortenSoll?: string[]; // Escape und Duell, nur Lehrgerät
  tipps?: string[];
  korrekturen?: string[]; // Fehlerdetektiv: leere Einträge sind korrekte Sätze, nur Lehrgerät
  budget?: number;
  luecken?: string[]; // eine Lösung je Lücke, Alternativen mit |, nur Lehrgerät
  abgabe?: 'text' | 'beides' | 'datei';
  art: MitArt; text: string; optionen?: string[]; richtig?: number; max?: number;
  vorher?: number; // Meinungslinie: Nr. der Vorher-Frage
  zufall?: { typ: 'muenze' | 'wuerfel' | 'summe'; wuerfe: number }; // (E310)
  graph?: { typ: 'gerade' | 'parabel'; ziel: number[]; blind?: boolean }; // „Triff den Graphen“ (E309); blind: eigene Kurve beim Einstellen verdeckt
  kategorien?: string[]; // Zuordnen: Kategorien
  loesung?: number[]; // Zuordnen: Kategorie je Begriff (Reihenfolge der optionen)
  misch?: number[]; // Reihenfolge/Zuordnen: Handy-Reihenfolge, misch[j] = Index in optionen
  plaetze?: number; // Themenvergabe: Plätze je Thema
  // Quiz-Wettkampf (Stufe 2, E181): Folie einer Runde aus der Sammlung
  wk?: number; // Nummer der Folie in raum.wettkampf (ab 0)
  sek?: number; // Zeit für die Antwort in Sekunden (0/fehlt = ohne Zeit); in einer Runde: eigene Zeit dieser Folie (E219)
  stufe?: number; // Quiz-Wettkampf (E219): Level 1–5, fehlt = 1
  risiko?: boolean; // Quiz-Wettkampf (E219): Risiko-Frage mit Einsatz-Phase vorher
  toleranz?: number; // Schätzen im Wettkampf (E219): ab dieser Abweichung 0 Punkte, fehlt = 50 % des Zielwerts
  muster?: string[]; // Freitext im Wettkampf (E219): Musterlösungen (nie aufs Handy)
  // Leserennen (Stufe 3, E181)
  lesetext?: string;
  aufgaben?: LeseAufgabe[];
  lesezeit?: number; // Minuten nur lesen, bevor die Aufgaben erscheinen
  teams?: number[]; // Team je Platz in namen (ab 0), fehlt = einzeln
}
/** Aufgabe im Leserennen: Auswahl (A–D), Wort im Text finden (kleine Tippfehler zählen), wahr/falsch/nicht im Text. */
export interface LeseAufgabe { art: 'auswahl' | 'wort' | 'wfn'; text: string; optionen?: string[]; richtig?: number; woerter?: string[] }
/** Gespeicherte Runde in „Meine Sammlung“ unter Interaktiv (E181): Quiz-Wettkampf oder Leserennen. Nie Ergebnisse je Person. */
export interface MitRunde {
  id: string;
  art: 'quiz' | 'lesen' | 'folge'; // folge (E229): Blitzfragen beliebiger Art nacheinander, ohne Punkte
  titel: string;
  folien: MitVorlage[]; // Quiz: Quizfragen (auch wahr/falsch), Reihenfolge, Zuordnen; Folge: Blitzfragen jeder Art
  fach?: string; // für Filter und Vorschlag im Stundenblatt (E229)
  favorit?: boolean; // persönliche Markierung (E244), nur `true` wird gespeichert, geht nie in die Austauschdatei, Kopien starten ohne
  schlagwoerter?: string[]; // persönliche Schlagwörter (E244), höchstens 10, ohne Doppelte (Groß/klein egal), gehen nie in die Austauschdatei
  lesetext?: string; // Leserennen
  aufgaben?: LeseAufgabe[]; // Leserennen
  sek?: number; // Quiz: Sekunden je Frage, 0 = ohne Zeit
  tempo?: boolean; // Quiz: schnellere Antworten bekommen mehr Punkte (Standard aus)
  knapp?: boolean; // Quiz: Handy zeigt nur A–D, die Antworten stehen an der Tafel
  lesezeit?: number; // Leserennen: Minuten nur lesen
  team?: number; // Leserennen: Personen je Team, fehlt = einzeln
  stufen?: { name: string; faktor: number }[]; // Quiz (E219): Level 1–5 (Index 0–4), Name aus „## Level n: Name“, Punktfaktor
  etappen?: boolean; // Quiz (E243): Etappensieger nach jedem Level zeigen; fehlt = an, sobald die Runde mehrere Level hat
  erstellt: string;
  geaendert: string;
  gelaufen?: { datum: string; klasse: string; anteil?: number }[]; // neueste zuerst, ohne Namen
}
/** Laufender Wettkampf oder Leserennen im Raum der Stunde. */
export interface MitWettkampf {
  rundeId: string;
  art: 'quiz' | 'lesen';
  titel: string;
  folien: MitVorlage[]; // Kopie beim Start (Quiz)
  pos: number; // aktuelle Folie, -1 = noch nicht begonnen
  ab: number; // erste Fragennummer dieses Wettkampfs im Raum (frühere Fragen zählen nicht mit)
  sek: number;
  tempo: boolean;
  knapp: boolean;
  top: number; // so viele Plätze zeigt die Tafel
  klasse: string; // für „lief am … in …“ in der Sammlung
  datum: string;
  av?: number; // E221: Saat für die zufälligen Avatare (Quiz), je Start neu
  ende?: boolean; // Endstand gezeigt
  stufen?: { name: string; faktor: number }[]; // Level-Namen und Faktoren (E219), Kopie beim Start
  level?: { stufe: number; seit: string }; // Level-Bildschirm an der Tafel vor der nächsten Folie (E219)
  gezeigt?: number; // zuletzt angekündigtes Level
  etappen?: boolean; // E243: Etappensieger zeigen (fehlt = an bei mehreren Leveln), Kopie beim Start
  etappe?: number; // E243: Level, dessen Etappen-Ende-Bildschirm gerade an der Tafel steht (bis „Weiter“)
}
export interface MitRaum {
  id: string; // 16 Hex-Zeichen
  token: string; // Link-Token (Id + Zufall), steht im QR-Code
  code: string; // sechsstellig, vom Server vergeben
  basis: string;
  bk?: boolean; // Runde liegt im Schul-Briefkasten (Adresse = basis), Aufrufe mit Schulcode statt Konto (E259)
  privat?: JsonWebKey; // nur auf den Geräten der Lehrkraft, nach „Beenden“ weg
  anonym: boolean;
  namen: { sid: string; name: string }[]; // Platz = Index; leer bei anonym und nach „Beenden“
  erstellt: string;
  beendet?: string;
  fragen: MitFrage[];
  wettkampf?: MitWettkampf; // Quiz-Wettkampf oder Leserennen (E181)
  folge?: { rundeId: string; titel: string; fragen: MitVorlage[]; pos: number }; // laufende Fragenfolge (E229), pos = zuletzt gestellt
}
export interface MitFrage extends MitVorlage {
  nr: number;
  start: string;
  ende?: string; // geschlossen, keine Antworten mehr
  aufgeloest?: boolean; // Quiz/Schätzen: richtige Antwort an der Tafel
  freigegeben?: boolean; // anonym: freie Texte an der Tafel zeigen; Galerie: Ergebnisse zeigen
  sstart?: string; // Startzeit laut Server (für den Tempo-Bonus, die Antwortzeiten kommen auch vom Server)
  liste?: string[]; // Fragenbox: eingegangene Fragen in Reihenfolge des Eingangs (Nummer = Index, für Stimmen)
  antworten: MitAntwort[];
  verteilt?: boolean; // Partnerkarten: Karten sind ausgeteilt
  drehung?: number; // Partnerkarten: so oft wurden die Rollen in der Gruppe weitergereicht
  gruppen?: { wer: number; platz: number; karte: number }[][]; // Partnerkarten: Einteilung laut Briefkasten
  verteiltUm?: string; // nur Lehrgerät: Beginn der Vorbereitungszeit
  los?: boolean; // Gespräch gestartet
  gewendet?: boolean; // Wendung gesendet
  nachgefasst?: boolean; // zweite Runde läuft
}
/** Fragenbox {f: eigene Frage, s: hochgestimmte Nummern}, Feedback {k: 0–3 je Kriterium, t: Kommentar}, Galerie {g: Gruppe, t: Text},
 *  Reihenfolge/Zuordnen: Zahlenfolge (Handy-Reihenfolge). */
export type MitWert = number | string | string[] | number[] | { f?: string; s?: number[] } | { k: number[]; t?: string } | { g?: string; t: string; datei?: GalerieDatei } | LeseWert
  | { p: number[]; t?: string } // Rollenspiel (E281): abgehakte Punkte der Beobachtung
  | { z?: number; m?: string }; // Rollenspiel (E311, E315): Ziel erreicht (0 nein, 1 teilweise, 2 ja) und Mail der zweiten Runde
/** Leserennen: alle Antworten bisher (Zahl = Auswahl, Text = Wort, null = offen), Fassung v, Fehlversuche x je Aufgabe. */
export interface LeseWert { a: (number | string | null)[]; v: number; x: number[] }
export interface MitAntwort {
  wer: number; // Teilnehmer-Nummer im Raum (vom Server, ohne Bedeutung)
  platz: number; // Index in namen, -1 = anonym oder nach „Beenden“
  name?: string; // nur bei ausgeblendeten Antworten nach „Beenden“ (Nachvollziehen)
  wert: MitWert;
  zeit: string;
  aus?: boolean; // von der Lehrkraft an der Tafel ausgeblendet
  ok?: boolean; // grobes Wort trotzdem zeigen / anonym einzeln freigegeben
  bewertet?: 0 | 0.5 | 1; // Freitext im Wettkampf: Urteil der Lehrkraft (richtig/halb/falsch), fehlt = Vorschlag (E219)
}

/** Stand eines Methodenhelfers in der Stunde (P15, I3, E167). */
export type MethodeStand =
  | { art: 'puzzle'; themen: string[]; mitglieder: { sid: string; stamm: number; thema: number }[]; phase: 'stamm' | 'experten' | 'zurueck' }
  | { art: 'tempo'; wartet: string[]; paare: string[][] }
  | { art: 'placemat'; gruppen: string[][]; phase: 0 | 1 | 2 }
  | { art: 'stationen'; thema: string; stationen: { name: string; pflicht: boolean }[] };

/** Merker für die nächste Stunde einer Klasse (Modul „Wo wir stehengeblieben sind“, V18). */
export interface Merker {
  id: string;
  text: string; // z. B. „Klausuren zurückgeben“, „Laptopwagen bestellen“
  seit: string; // ISO-Datum, an dem er notiert wurde; erscheint ab der nächsten Stunde
}

/** Unterrichtsreihe der Semesterplanung: Titel und wie viele Blöcke sie braucht (E114). */
export interface Reihe {
  faehigkeiten?: string[]; // geplante Format-IDs der Reihe, unabhängig von den tatsächlich geübten Stunden
  id: string;
  titel: string;
  bloecke: number;
  puffer?: boolean; // Platzhalter für Ausfälle vor der Klausur (Klausur-Assistent, E169); schrumpft, wenn Blöcke ausfallen
  vorKlausur?: string; // Datum der Klausur, vor der die Reihe fertig sein soll (Klausur-Assistent, E169)
  herkunft?: ReiheHerkunft; // aus dem schulinternen Curriculum übernommen (IServ-Export, E169)
}

/** Sequenz aus einem IServ-Lernfeld-Export (E169): Felder der Schulvorlage bleiben mit ihrer Beschriftung erhalten. */
export interface ReiheHerkunft {
  lernfeld: string; // Titel des Lernfelds
  kuerzel?: string;
  nr: string; // Nummer der Sequenz, z. B. „4.1“
  uuid?: string; // zum Wiedererkennen beim nächsten Import
  stunden?: number; // laut Curriculum
  felder: { label: string; text: string }[]; // Thema, Beschreibung, Kompetenzen, Szenario … wie in der Vorlage
}

/** Vorlage eines IServ-Curriculums: Beschriftungen der Felder je Sequenz und je Phase (E169). */
export interface LernfeldVorlage { id?: number; titel: string; uuid?: string; sequenz: VorlagenFeld[]; phase: VorlagenFeld[] }
export interface VorlagenFeld { id: number; ord: number; label: string; hidden?: boolean; uuid?: string }

/** Wiederkehrendes Format eines Fachs (E169), z. B. Mediation in Englisch: eingeführt, geübt, geprüft je Klasse. */
export interface Format { id: string; name: string; fach: string; beschreibung?: string } // in der Oberfläche „Fähigkeit“ (E237)

/** Material je Stunde (Modul Dateiablage, V14): Datei oder Link an Reihe, Stunde oder Klasse. */
export interface Material {
  id: string;
  kursId: string;
  ort: 'reihe' | 'stunde' | 'klasse';
  reiheId?: string; // bei ort „reihe“: gilt für jeden Block der Reihe
  datum?: string; // bei ort „stunde“: Schlüssel des Blocks (ISO-Datum, zweiter Block am Tag `datum#2`, E208)
  titel: string;
  art: 'datei' | 'link';
  url?: string; // bei Links
  datei?: { id: string; name: string; typ: string; groesse: number }; // Inhalt liegt im Speicher „dateien“
  loesung?: boolean; // nur für die Lehrkraft (Lösung, Erwartungshorizont)
  gezeigt?: string[]; // Daten, an denen es in der Live-Stunde geöffnet wurde
  erstellt: string; // ISO-Zeit
}

/** Kalendereintrag (K2, E115). Unterrichtsfrei + keine Klassen = für alle eigenen Klassen frei. */
export interface Termin {
  id: string;
  datum: string; // ISO-Datum
  bis?: string; // letzter Tag bei mehrtägigen Terminen
  beginn?: string; // HH:MM, fehlt = ganztägig
  ende?: string;
  titel: string;
  art: TerminArt;
  kursIds?: string[]; // betroffene Klassen (Ausfall, Exkursion, Abgabe)
  unterrichtFrei?: boolean; // zählt in der Semesterplanung nicht als Block
  notiz?: string;
  // Herkunft (K3, K10, V17): ics = Datei-Import, iserv = IServ-Kalender-Abo, untis = WebUntis-Prüfung.
  // Fehlt = eigener Termin. Abgeglichene Termine werden beim nächsten Abgleich ersetzt (Quelle gewinnt bei Titel und Zeit).
  quelle?: 'ics' | 'iserv' | 'untis';
  uid?: string; // UID aus der Kalenderdatei bzw. Prüfungs-ID aus WebUntis
  ort?: string;
  // Was die Lehrkraft an einem abgeglichenen Termin selbst festlegt (Art, Klassen, unterrichtsfrei, ausgeblendet),
  // bleibt beim nächsten Abgleich erhalten.
  angepasst?: boolean;
  ausgeblendet?: boolean;
  fremd?: boolean; // WebUntis-Prüfung einer anderen Lehrkraft in einer eigenen Klasse (nur Hinweis, kein eigener Block)
  kalender?: string; // bei IServ: welcher Kalender (z. B. „osz-info“, „persoenlich“; fehlt = weiterer Kalender per Link), E120
}
export type TerminArt = 'konferenz' | 'aufsicht' | 'sprechtag' | 'abgabe' | 'ausflug' | 'ausfall' | 'frei' | 'sonstiges' | 'pruefung';

/** Ferien und Feiertage (aus WebUntis); ohne Abgleich nimmt L.E.O. Beispielwerte (semester.ts). */
export interface FreieZeit {
  name: string;
  von: string;
  bis: string;
}

/** Gruppenarbeit über mehrere Stunden bis ein Halbjahr (P9, E118): feste Gruppen, Gruppennote aus dem Raster, Abweichung je Mitglied. */
export interface Projekt {
  id: string;
  titel: string;
  von: string; // ISO-Datum
  bis: string; // ISO-Datum, Abgabe oder Präsentation
  rasterId: string; // Projektraster (Raster mit art „projekt“)
  gewichte?: Record<string, number>; // Gewicht je Kriterium in diesem Projekt, fehlt = aus dem Raster
  anteilProdukt?: number; // Anteil Handlungsprodukt in Prozent, Rest Arbeitsweise (E118), fehlt = 50
  zaehltAls: 'sl' | 'mitarbeit'; // Notenbuch: Tests/Sonstiges oder mündliche Leistungen
  gruppen: ProjektGruppe[];
  einzelStufen?: Record<string, Record<string, 1 | 2 | 3 | 4>>; // Schüler → Kriterium der Arbeitsweise → eigene Stufe, fehlt = Stufe der Gruppe
  abweichung?: Record<string, { schritte: number; grund?: string }>; // veraltet (erste Fassung), wird nicht mehr gerechnet
  leistungId?: string; // Notenbuchspalte, entsteht beim ersten Übernehmen
  satzId?: string; // Gruppensatz, über den die Gruppen im Sitzplan erscheinen
  mails?: Record<string, string>; // Schüler → Datum, an dem die Rückmeldung geöffnet wurde
  abgeschlossen?: boolean;
  peer?: PeerRunde; // Selbst- und Partnereinschätzung per Link (E295)
}

/** Eine Runde Selbst- und Partnereinschätzung (E295). Wie bei der Selbsteinschätzung stehen Zuordnung und
 *  Leseschlüssel nur hier; der Server kennt weder Namen noch Antworten. */
export interface PeerRunde {
  id: string;
  frist: string; // JJJJ-MM-TT, letzter Tag zum Abgeben
  basis: string;
  privat: JsonWebKey;
  kriterien: { id: string; name: string }[]; // wie im Bogen
  gruppen: { mitglieder: string[] }[]; // Stand beim Start, Reihenfolge wie im Bogen
  links: Record<string, SelbstLink>; // Schüler-id → Link, eigen = Gruppenschlüssel~Stelle
  antworten: Record<string, PeerAntwort>; // Schüler-id (wer abgegeben hat) → Antwort
  erstellt: string;
  geholt?: string;
  beendet?: string;
}
export interface PeerAntwort { werte: Record<string, Record<string, 1 | 2 | 3 | 4>>; kommentar?: string; zeit: string } // werte: über wen → Kriterium → Stufe

export interface ProjektKarte {
  id: string;
  titel: string;
  status: 'Offen' | 'In Arbeit' | 'Erledigt';
  person: string; // Mitglied oder leer
  termin: string;
  material: string;
  version: string;
}

export interface ProjektGruppe {
  karten?: ProjektKarte[];
  gruppenlink?: { id: string; geheim: string; bis: number; karten: { id: string; version: string }[] };
  id: string;
  name: string; // G1, G2 … oder eigener Name
  thema: string;
  mitglieder: string[];
  stufen: Record<string, 1 | 2 | 3 | 4>; // Kriterium-id → Stufe der Gruppe (Arbeitsweise: Vorgabe für alle Mitglieder)
  notizen: { datum: string; text: string }[]; // Stand der Gruppe, neueste zuerst
}

/** Wie die Klasse mündlich bewertet wird (E110): Smileys, Raster springt ein, wenn zu wenige da sind. */
export interface MuendlichEinstellung {
  rasterId: string;
  mindestSmileys: number; // weniger Smileys im Monat = L.E.O. bietet das Raster an
  zusatz?: string[]; // eingeschaltete optionale Kriterien, z. B. Hausaufgaben (E112)
  gewichte?: Record<string, number>; // Gewicht je Kriterium-id in dieser Klasse (E113), fehlt = aus dem Raster
  selbst?: boolean; // Selbsteinschätzung per Link in dieser Klasse an (FB7b, E116)
}

/** Eine Runde Selbsteinschätzung (FB7b, E116): ein Monat, ein Raster, ein Einmal-Link je Schüler.
 *  Auf dem Server liegen nur Bogen (Kriterien ohne Namen), Hashes der Links und verschlüsselte Antworten.
 *  Wer zu welchem Link gehört und der Schlüssel zum Lesen stehen nur hier. */
/** Kann-Liste (P19, E161): „Ich kann …“-Punkte zu einer Reihe oder Klausur. Schüler schätzen sich ein, nicht benotet. */
export interface KannListe {
  id: string;
  titel: string;
  reiheId?: string; // gehört zu einer Unterrichtsreihe
  leistungId?: string; // oder bereitet eine Klausur vor
  punkte: KannPunkt[];
  fragen: string[]; // Schlussfragen (offen), z. B. „Mein größter Lernerfolg …“
  runde?: KannRunde; // per Link verschickt
  erstellt: string;
  gedruckt?: string; // ISO-Datum, zuletzt gedruckt (Checkliste der Klausur, E212)
}
export interface KannPunkt { id: string; text: string; level: 1 | 2 | 3; bereich: 'fach' | 'ueber'; inhaltId?: string; stationId?: string } // inhaltId: aus dem Klausurstoff (E212), stationId: Station der Lernlandkarte (E278)
/** Lernlandkarte (E278, lib/lernkarte.ts): Etappen mit Stationen, automatisch angeordnet. */
export interface Lernkarte {
  id: string;
  titel: string;
  fach?: string;
  reiheId?: string; // gehört zu einer Unterrichtsreihe der Klasse
  kannId?: string; // Kann-Liste der Klasse mit den „Ich kann“-Punkten
  punkte?: KannPunkt[]; // nur Karten ohne Klasse
  etappen: LernEtappe[];
  erstellt: string;
}
export interface LernEtappe { id: string; titel: string; stationen: LernStation[] }
export interface LernStation {
  id: string;
  titel: string;
  art: 'pflicht' | 'wahl' | 'extra';
  block?: number; // Block der Reihe (ab 1)
  blockBis?: number;
  links?: { titel: string; url: string }[];
  materialIds?: string[]; // Dateiablage der Klasse
  rundeId?: string; // Quiz oder Leserennen aus „Meine Sammlung“
}
/** Runde wie bei der Selbsteinschätzung: Server sieht nur Punkte ohne Namen, Hashes der Links, verschlüsselte Antworten. */
export interface KannRunde {
  id: string;
  frist: string;
  basis: string;
  privat: JsonWebKey;
  links: Record<string, SelbstLink>; // Schüler-id → Link
  antworten: Record<string, KannAntwort>;
  karte?: string; // Lernlandkarte (E279): Antworten sind bis zur Frist änderbar
  erstellt: string;
  geholt?: string;
  beendet?: string;
}
/** 3 = vollständig, 2 = teilweise, 1 = noch nicht. */
export interface KannAntwort { kann: Record<string, 1 | 2 | 3>; fragen: string[]; zeit: string }

export interface SelbstRunde {
  id: string; // Runde auf dem Server (Zufall, verrät nichts über die Klasse)
  monat: string;
  rasterId: string;
  kriterien: string[]; // ids der Kriterien im Bogen
  frist: string; // JJJJ-MM-TT, letzter Tag zum Abgeben
  basis: string; // Adresse, unter der die Schüler den Bogen öffnen, z. B. https://leo.example.de
  privat: JsonWebKey; // privater Schlüssel zum Lesen der Antworten
  links: Record<string, SelbstLink>; // Schüler-id → Link
  antworten: Record<string, SelbstAntwort>; // Schüler-id → entschlüsselte Antwort
  erstellt: string;
  geholt?: string; // letzter Abruf der Antworten
  beendet?: string; // Runde auf dem Server gelöscht, Antworten bleiben hier
}
export interface SelbstLink { token: string; mail?: string; erinnert?: string; eigen?: string } // eigen: Schlüssel für die eigene Kopie (E279), steht nur hinter ~ im Link
export interface SelbstAntwort { stufen: Record<string, 1 | 2 | 3 | 4>; kommentar?: string; zeit: string }

/** Kriterienraster (E110): Bereiche mit Gewicht, Kriterien mit 4 Stufen (Index 0 = Stufe 4 = beste). */
export interface Raster {
  id: string;
  name: string;
  fach: string; // z. B. „Englisch“, leer = fachübergreifend
  bereiche: RasterBereich[];
  vorlage?: true; // eingebaute Vorlage, nicht änderbar (kopieren geht)
  art?: 'projekt'; // Projektraster für die Gruppenarbeit (E118), fehlt = mündliche Leistungen
  herkunft?: 'MEDIAN'; // Vorlage angelehnt an das MEDIAN-Methodenhandbuch (P18, E159), nur Anregung
}

export interface RasterBereich {
  name: string;
  einzeln?: true; // Projektraster (E118): je Person bewertet (Arbeitsweise), sonst einmal für die Gruppe (Handlungsprodukt)
  gewicht: number; // nicht mehr in der Rechnung (E113); es zählt das Gewicht je Kriterium
  kriterien: RasterKriterium[];
}

export interface RasterKriterium {
  id: string;
  name: string;
  stufen: [string, string, string, string]; // Stufe 4, 3, 2, 1: Beschreibung für die Lehrkraft (dritte Person, E127)
  selbst?: [string, string, string, string]; // dieselben Stufen in Ich-Form für die Selbsteinschätzung; fehlt = stufen
  optional?: true; // nur wenn die Klasse es einschaltet (z. B. Hausaufgaben, E112)
  gewicht?: number; // Standardgewicht (E113), fehlt = 1
}

/** Eine Einschätzung mit dem Raster für einen Schüler und einen Monat. */
export interface RasterEinschaetzung {
  rasterId: string;
  stufen: Record<string, 1 | 2 | 3 | 4>; // Kriterium-id → Stufe
  zeit: string; // ISO-Zeitpunkt der letzten Änderung
}

/** Eigener oder geänderter Textbaustein (E110). kriterium = Name eines Rasterkriteriums, z. B. „Beteiligung“. */
export interface Baustein {
  text: string;
  stufe: Stufe;
  kriterium?: string;
}

/** Ein Aufruf aus dem Zufallsgenerator. */
export interface Aufruf {
  schuelerId: string;
  zeit: string; // ISO-Zeitpunkt
}

/** Laufende Runde: wer wie oft dran war. Neue Runde, wenn alle ihre Lose verbraucht haben. */
export interface ZufallStand {
  runde: Record<string, number>; // Schüler → Aufrufe in dieser Runde
  rundeSeit: string; // ISO-Zeitpunkt
  gewichtet: boolean; // schwächere Mitarbeit und „zwischen zwei Noten“ öfter (E109)
  stilleZuerst?: boolean; // wer länger nicht dran war (Aufmerksamkeitsradar, P7), wird zuerst gezogen
  protokoll: Aufruf[]; // neueste zuletzt, höchstens 400
}

export interface GruppenRegeln {
  nicht: [string, string][];
  gern: [string, string][];
}

export interface Gruppensatz {
  id: string;
  name: string;
  datum: string; // ISO-Datum
  gruppen: string[][]; // Schüler-ids je Gruppe
  projektId?: string; // gehört zu einem Projekt (P9) und wird nie automatisch gelöscht
}

/** Sitzplan als Raster (E86): Zellen sind Tisch oder frei, Belegung je Zellennummer. */
export type Kante = 'links' | 'rechts' | 'hinten'; // aus Sicht der Lehrkraft, vorne ist die Tafel
export type KantenArt = 'fenster' | 'tuer';

/** Aufbau eines Raums (Tische, Gänge, Fenster, Tür). Gilt für alle Klassen in diesem Raum (E146). */
export interface RaumLayout {
  spalten: number;
  reihen: number;
  tische: boolean[];
  gangSpalten?: number[]; // Gang zwischen Spalte s und s+1 (Rasterzählung, nicht Lehrersicht)
  gangReihen?: number[]; // Gang zwischen Reihe r und r+1
  kanten?: Partial<Record<Kante, KantenArt>>;
}

export interface Sitzplan extends RaumLayout {
  vorlage: string;
  belegung: Record<number, string>;
  raum?: string; // Raumname wie in WebUntis; fehlt = Standardplan der Klasse ohne Raum
}

/** Gespeicherter Raum (Einstellungen), Name wie in WebUntis */
export interface Raum extends RaumLayout {
  name: string;
}

export interface Verspaetung {
  id: string;
  kursId: string;
  schuelerId: string;
  datum: string;
  ankunft: string; // HH:MM
  minuten: number;
  quelle?: 'untis';
}

export interface MitarbeitEintrag {
  id: string;
  kursId: string;
  schuelerId: string;
  zeit: string; // ISO-Zeitpunkt
  stufe: Stufe;
  bausteine: string[];
  kommentar?: string;
}

export interface Fehlzeit {
  id: string;
  kursId: string;
  schuelerId: string;
  datum: string;
  stunden: number;
  status: 'E' | 'UE' | 'offen'; // offen = in der Stunde erfasst, E/UE kommt später (E84)
  quelle?: 'untis'; // fehlt = in L.E.O. erfasst
  grund?: string; // Kürzel des Abwesenheitsgrunds aus WebUntis, nur für Details
  beginn?: string; // HH:MM der Stunde (WebUntis)
}

/** Nachschreibetermin (F8–F10): Fälle `${kursId}|${leistungId}|${schuelerId}`, auch klassenübergreifend. */
export interface NachTermin {
  id: string;
  datum: string; // ISO-Datum
  beginn: string; // HH:MM
  raum: string;
  faelle: string[];
  vorbereitet: boolean; // Checkliste: Nachschreibeklausur erstellt
  gedruckt: boolean;
  mails: Record<string, string>; // Fall → Datum, an dem die Mail geöffnet wurde (E105)
  notiz?: string;
  hinweis?: string; // Zusatz für alle Mails dieses Termins, Platzhalter {hinweis} (E117)
  entwuerfe?: Record<string, MailEntwurf>; // Fall → angepasste Mail (E117)
}

/** Vor dem Senden angepasste Mail eines Falls (E117). Fehlt betreff/text, gilt die Vorlage. */
export interface MailEntwurf {
  vorlage?: string; // gewählte Vorlage, fehlt = passend zum Status
  betreff?: string;
  text?: string;
  stand?: string; // terminStand beim Anpassen; weicht er ab, wird der Entwurf als veraltet markiert
}

export interface Notiz {
  id: string;
  schuelerId: string;
  datum: string;
  text: string;
}

/** Schnellnotiz im Eingang (D8): noch keinem Schüler und keiner Klasse zugeordnet. */
export interface EingangNotiz {
  id: string;
  datum: string;
  text: string;
}

export interface Stunde {
  kursId: string;
  tag: number; // 1 = Montag … 5 = Freitag
  beginn: string; // HH:MM
  ende: string;
  raum?: string; // Raum laut WebUntis, wählt in der Live-Stunde die passende Sitzordnung (E146)
  quelle?: 'untis';
}

export type KurznameArt = 'vorname' | 'nachname';

export interface SchulLink { id: string; titel: string; url: string }

export interface Einstellungen {
  methodenVorlagen?: MethodenVorlage[];
  letzteMethoden?: string[];
  ablaufVorlagen?: { id: string; name: string; ablauf: string }[]; // eigene Stundenabläufe (T3), Format wie lernstoff.ablauf
  schulLinks?: SchulLink[]; // Schulressourcen (I1): eigene Links
  meineReihen?: GespeicherteReihe[]; // Meine Reihen (Sammlung der Planung, P28/E224)
  mitVorlagen?: MitVorlage[]; // gemerkte Blitzfragen (Interaktiv, E174); seit E229 beim Start zu Fragenfolgen umgezogen
  mitArten?: MitArt[]; // Arten, die die Live-Stunde anbietet (E177); fehlt = alle
  lernkarten?: Lernkarte[]; // Lernlandkarten in „Meine Sammlung“ (E278), ohne Klasse, Punkte in der Karte
  mitRunden?: MitRunde[]; // Meine Sammlung: Quiz-Wettkämpfe und Leserennen (E181)
  geschichten?: import('./geschichte.ts').Geschichte[]; // Entscheidungsgeschichten (P35, E282)
  sprechkarten?: import('./sprechkarten.ts').Sprechsatz[]; // eigene Sprechkarten (E290)
  schreibaufgaben?: import('./schreibaufgabe.ts').Schreibaufgabe[]; // Schreibtrainer (P36, E283)
  schnellstart?: { titel: string; lernstoff: Lernstoff }; // Interaktiv ohne Klasse (B3, E254): ein Raum ohne Klasse, Namen nur solange er läuft
  aufbewahrung?: number; // Löschkonzept (EF13): Schuljahre nach Ende des Schuljahres, in dem ein Eintrag entstand; fehlt = 1
  klausurVorlage?: { aus: string[]; eigene: string[]; hinweis?: boolean }; // Checkliste der Klausur (E212): ausgeblendete Punkte, eigene Punkte für alle Klausuren, Hinweis auf Heute (fehlt = an)
  korrekturTage?: number; // Korrektur-Uhr (D9, E195): Rückgabe so viele Tage nach der Klausur, Standard 14
  mitTop?: number; // Plätze in der Rangliste an der Tafel (3, 5 oder 10), Standard 5
  navigation: 'links' | 'rechts' | 'unten';
  theme: 'system' | 'hell' | 'dunkel';
  stundenendeHinweis: boolean;
  rettungHinweisWeg?: boolean; // Hinweis auf den Wiederherstellungscode auf Heute ausgeblendet (BD2)
  startLaufend?: boolean; // beim Start gleich die laufende Stunde öffnen (Q9), Standard aus
  sichtschutzMehr?: boolean; // Sichtschutz verdeckt auch Fehlzeiten, Verspätungen und Notizen (E218), Standard aus
  kurzname?: KurznameArt; // abgekürzte Namen: „Anna M.“ (vorname, Standard) oder „Muster A.“ (nachname)
  liveAnsicht: 'liste' | 'sitzplan';
  liveAnsichtHandy?: 'liste' | 'sitzplan'; // am Handy eigene Wahl, Standard Liste (E175)
  liveSitzplanStandard?: boolean; // einmalig auf Sitzplan umgestellt (E175)
  sperreMinuten: number;
  passwort?: { salz: string; hash: string };
  untis?: UntisStand;
  untisAuto?: boolean; // WebUntis automatisch abgleichen (WU2), fehlt = an
  tourGesehen?: boolean; // Einführungstour einmal durchlaufen oder beendet (P16, E198)
  klassenbuchErinnerung?: boolean; // Klassenbuch-Erinnerung auf Heute (D11, E197), fehlt = an
  nachschreibMail?: { betreff: string; text: string }; // alte Einzelvorlage (E107), gilt als Überschreibung von „Entschuldigt (E)“
  nachschreibVorlagen?: { id: string; name: string; betreff: string; text: string }[]; // eigene und überschriebene Mailvorlagen (E117)
  selbstMail?: { betreff: string; text: string }; // eigene Vorlage der Einladung zur Selbsteinschätzung (E116)
  selbstErinnerung?: { betreff: string; text: string }; // eigene Vorlage der Erinnerung (E116)
  selbstAdresse?: string; // Adresse für Schüler-Links, fehlt = Adresse dieser App (E116)
  briefkasten?: { adresse: string; code: string }; // Schul-Briefkasten für Mitmachen ohne Konto (B1, E259)
  raeume?: Raum[]; // Raumaufbau je Raum, für alle Klassen (E146)
  eigeneVorlagen?: EigeneVorlage[]; // Sitzplan-Vorlagen der Lehrkraft (E86), für alle Klassen nutzbar
  bausteine?: Baustein[]; // eigene Textbausteine (E110); fehlt = Startsatz aus bausteine.ts
  raster?: Raster[]; // eigene Kriterienraster (E110), Vorlagen liegen in raster.ts
  projektMail?: { betreff: string; text: string }; // eigene Vorlage der Rückmeldung zur Gruppenarbeit (E118)
  peerMail?: { betreff: string; text: string }; // eigene Vorlage der Einladung zur Partnereinschätzung (E295)
  peerErinnerung?: { betreff: string; text: string };
  ferien?: FreieZeit[]; // freie Tage laut WebUntis (getHolidays), ergänzen die Berliner Ferien (E130)
  ferienBerlin?: { liste: FreieZeit[]; von: string; bis: string; abgerufen: string }; // Schulferien Berlin, zuletzt abgerufen (ferien.ts, E130)
  halbjahrGrenze?: string; // erster Tag des 2. Halbjahres, fehlt = 1. Februar
  notenschluss?: string; // Notenschluss der Schule (ISO-Datum), Halbjahresende (E143)
  zeugnisListe?: { reihe: 'nachname' | 'vorname'; spalten: 'alle' | 'noten' }; // zuletzt gewählte Form der Zeugnisliste
  methodenMaterial?: string; // Link zur Methodensammlung der Schule, z. B. TaskCards-Pinnwand (P15, E167)
  klausurHinweise?: string[]; // zuletzt gezeigte Hinweise der Klausur-Uhr in der Tafel-Ansicht (E139)
  klausurAbgabe?: number; // Abgabezeit der laufenden Klausur (ms seit 1970), damit sie nach Schließen der Tafel-Ansicht bleibt (E139)
  klausurUhr?: import('./tafeluhr').KlausurUhr; // Klausur-Uhr in drei Schritten (E183, ersetzt klausurHinweise/klausurAbgabe, die nur noch gelesen werden)
  formate?: Format[]; // wiederkehrende Formate je Fach (E169), legt jede Lehrkraft selbst an
  module?: Partial<Record<string, boolean>>; // eigene Modulauswahl (module.ts, docs/MODULE.md), fehlt = Standard des Moduls
  ersteSchritteWeg?: boolean; // Karte „Erste Schritte“ auf Heute ausgeblendet (UI-Runde 01.12.)
  testStand?: Record<string, { s?: 'ok' | 'fehler' | 'skip'; n?: string; t: string }>; // Testseite (E251): Stand je Prüfpunkt, nur Entwicklungstest
  feedbackDev?: boolean; // Entwickler-Feedback (gemeinsamer Kern, Format feedback/1), Standard aus
  dateiModus?: boolean; // Datei-Modus (E187): nur lokal, Stand per Datei (z. B. USB-Stick) zwischen Schule und zu Hause tragen. Reist mit der Datei mit.
  sicherungsdatei?: string; // wann zuletzt eine Sicherungsdatei heruntergeladen wurde (ISO), für „Erste Schritte“
  eingerichtet?: boolean; // false = Einrichtungsassistent beim ersten Start noch offen; fehlt = ältere Daten, gilt als eingerichtet
  herkunft?: 'papier' | 'idoceo' | 'upz' | 'excel' | 'neu'; // womit die Lehrkraft vorher gearbeitet hat (Einrichtung)
  kalender?: KalenderAbgleich; // Abgleich mit IServ und WebUntis (K3, K10, V17)
  lehrkraft?: string; // eigener Name für Vordrucke (Klausurauswertung, E156)
  ewhAdresse?: string; // Adresse der eigenen EWH-Installation, nur für den Link „in EWH ansehen“ (optional, V16)
  auswertung?: Partial<{ abfallNP: number; abfallNote: number; stillTage: number; fehlzeitenAb: number; grenzeNP: number; grenzeNote: number; schereNP: number; schereNote: number }>; // eigene Hinweisschwellen (auswertung.ts), fehlt = Standard
  leitung?: LeitungStand; // Klassenleitung (E179): Stand der eigenen Klasse(n) aus WebUntis, keine Noten
  leitungZeiten?: Record<string, Klassenzeiten>;
  leitungGespraeche?: Record<string, LeitungGespraech>;
  leitungHand?: string[]; // „Ich bin Klassenleitung“ von Hand: Klassennamen, falls WebUntis keine Klassenleitung nennt
  leitungAus?: Record<string, string[]>; // „gehört nicht zu meiner Klasse“ (E186): je Klasse (klasseNorm) WebUntis-Nummern oder Namen
  leitungNta?: Record<string, string>; // Nachteilsausgleich, von der Klassenleitung eingetragen: Schlüssel `${klasse}|${untisId}`
  wahlen?: Wahl[]; // geheime Wahlen der Klassenleitung (Klassensprecherwahl, E179), neueste zuerst
}

/** Klassenleitung (E179): was L.E.O. aus WebUntis über die eigene Klasse liest. Nur lesen, nie E/UE setzen, keine Noten. */
export interface LeitungStand {
  abgerufen: string; // ISO-Zeitpunkt
  klassenbuchAb?: string; // beim kurzen Abgleich: Fehlzeiten erst ab hier neu, ältere blieben stehen
  klassen: LeitungKlasse[];
}
export interface LeitungGespraech { datum: string; notiz: string; vereinbarung: string; wieder: string }
export type Klassenzeiten = Record<string, { von: string; bis: string }[]>;
export interface LeitungBlock { ende?: string; datum: string; beginn: string; fach: string; stunden: number }
export interface LeitungKlasse {
  // Nur im abgeleiteten Statistikmodell. Die importierte Klasse bleibt unverändert.
  auswertung?: { zeiten: Klassenzeiten; bis: string; soll: Record<string, number>; gesperrt: number[]; hinweise: string[] };
  abruf?: string; // Berliner Stichtag aus dem WebUntis-Abruf (nur zur Laufzeit, nicht gespeichert)
  kommende?: LeitungBlock[]; // Separat, damit zukünftiger Unterricht nie in Fehlquoten einfließt.
  planFehlt?: boolean;
  letzterPlan?: string;
  basis?: LeitungBlock[]; // Unterricht der Klasse bis zum Abruf, ohne Namen und ohne Ausfälle
  teilstand?: boolean; // kurzer Abgleich ohne vollständigen Vorlauf
  klasseId: number; // WebUntis-Nummer, 0 = nur von Hand bekannt und in WebUntis nicht gefunden
  name: string;
  quelle: 'untis' | 'hand'; // Klassenleitung laut WebUntis (teacher1/teacher2) oder von Hand angegeben
  schueler: LeitungSchueler[];
  liste: 'export' | 'klassenbuch'; // Klassenliste aus dem Export (vollständig) oder aus dem Klassenbuch abgeleitet (unvollständig)
  vonHand?: boolean; // Export von Hand eingelesen: bleibt beim Abgleich (E186). Liste aus dem WebUntis-Bericht wird jedes Mal neu geholt.
  gehalten: number; // gehaltene Unterrichtseinheiten der Klasse bis heute (alle Fächer, ohne Ausfall)
  geplant: number; // alle Einheiten im Halbjahr ohne Ausfall
  von: string; bis: string; // Halbjahr laut WebUntis
  fehl: LeitungFehl[];
  versp: LeitungVersp[];
  eintraege?: LeitungEintrag[]; // Klassenbucheinträge; fehlt = nicht abrufbar
}
export interface LeitungSchueler { untisId: number; vorname: string; nachname: string; geschlecht?: 'w' | 'm' | 'd'; nta?: string; geburt?: string }
export interface LeitungFehl { untisId: number; datum: string; beginn: string; stunden: number; status: 'E' | 'UE' | 'offen'; grund?: string; fach?: string }
export interface LeitungVersp { untisId: number; datum: string; beginn: string; minuten: number; fach?: string }
export interface LeitungEintrag { untisId: number; datum: string; fach?: string; art?: string; text: string }

/** Geheime Wahl (Klassensprecherwahl, Stufe 4 von Mitmachen, E179). Die Stimmen kennt nur der Server als Zähler. */
export interface Wahl {
  id: string; // 16 Hex-Zeichen, Raum auf dem Server
  klasse: string;
  amt: string; // „Klassensprecher:in“, „Stellvertretung“ …
  codes: string[]; // Stimmzettel-Codes (nur auf den Geräten der Lehrkraft und auf Papier), je Code eine Stimme je Wahlgang
  basis: string; // Adresse des Servers für Links und QR-Codes
  erstellt: string;
  gaenge: WahlGang[];
  gewaehlt?: string; // Ergebnis, von der Wahlleitung festgestellt
  beendet?: string; // Raum auf dem Server gelöscht
}
export interface WahlGang {
  nr: number;
  kandidaten: string[];
  start: string;
  ende?: string;
  stimmen?: number[]; // je Kandidat, nach dem Schließen
  enthaltung?: number;
  abgegeben?: number;
}

/** Stand des Kalenderabgleichs. Der IServ-Abo-Link selbst liegt verschlüsselt im Tresor (geheim „iserv“), nie hier. */
export interface KalenderAbgleich {
  iservAuto?: boolean; // IServ-Abo automatisch abgleichen, fehlt = an
  iservAbgerufen?: string; // ISO-Zeitpunkt des letzten erfolgreichen Abrufs
  iservAnzahl?: number;
  untisPruefungen?: boolean; // Prüfungen aus WebUntis im Kalender zeigen, fehlt = an
  fremdePruefungen?: boolean; // auch Klausuren anderer Lehrkräfte in den eigenen Klassen zeigen, fehlt = an
  // IServ-Kalender der Schule (E120, schule.ts). Passwort und Feed-Links liegen nur im Tresor des Geräts.
  schule?: string; // Schulprofil, fehlt = osz-lus
  iservBenutzer?: string; // IServ-Benutzername für CalDAV (kann vom WebUntis-Namen abweichen)
  iservAn?: Record<string, boolean>; // je Kalender des Profils an/aus, fehlt = Standard des Profils
  iservStand?: Record<string, { abgerufen?: string; anzahl?: number; fehler?: string }>; // je Kalender
  iservFerien?: FreieZeit[]; // früher Ferien aus dem IServ-Plugin, seit E130 nicht mehr genutzt
}

/** Eigene Tischaufstellung, z. B. „Raum 204“; nur Tische, keine Schüler. */
export interface EigeneVorlage extends RaumLayout {
  id: string;
  name: string;
}

/** Stand der letzten Übernahme aus WebUntis (V11). Zugangsdaten werden hier nie gespeichert. */
export interface UntisStand {
  datencheck?: ReturnType<typeof import('./untisimport/datencheck.ts').datencheck>;
  schule: string;
  benutzer: string;
  kuerzel: string;
  abgerufen: string; // ISO-Zeitpunkt
  halbjahrVon: string; // ISO-Datum
  halbjahrBis: string;
  ausfaelle: string[]; // `${kursId}|${datum}|${beginn}` ausgefallene eigene Stunden
  vollAbgerufen?: string; // ISO-Zeitpunkt des letzten Abgleichs über das ganze Halbjahr (E119); dazwischen nur die letzten Wochen
  // Echte eigene Stunden je Datum (E149), von `tageVon` bis `tageBis`. Heute und Stundenplan nehmen in diesem Zeitraum
  // diese Liste statt des Wochenmusters: So stimmen Vertretungen, Verlegungen und Ausfälle tagesgenau.
  tage?: UntisTag[];
  gegencheck?: { wochen: number; fehler: number; korrigiert: number }; // Wochenansicht der WebUntis-Webseite (E168)
  tageVon?: string;
  tageBis?: string;
}

/**
 * Eine eigene Stunde an einem Tag laut WebUntis (E149, E150).
 * - mit `kursId`: Stunde einer eigenen Klasse, auch zusammengelegt (`zusammen` nennt dann alle Klassen der Stunde)
 * - ohne `kursId`, mit `eigeneKlassen`: eigene Klasse, aber anderes Fach (z. B. Vertretung in Mathe)
 * - ohne beides: Klasse, die keine eigene ist
 */
export interface UntisTag {
  datum: string; // ISO
  beginn: string; // HH:MM
  ende: string;
  kursId?: string;
  titel: string; // „KA25i, KA25m Englisch“
  raum?: string;
  ausfall?: boolean;
  pruefung?: boolean; // laut WebUntis eine Prüfung/Klassenarbeit in dieser Stunde (Hinweis auf Heute und im Stundenplan)
  abgegeben?: boolean; // eine andere Lehrkraft übernimmt die Stunde, man selbst hat frei (Bug 1.12.2026); dann auch ausfall
  vertretung?: boolean;
  zusammen?: string; // Klassen der Stunde, wenn mehrere zusammengelegt sind
  eigeneKlassen?: string[]; // eigene Klassen (Kurs-IDs) dieser Stunde, wenn das Fach ein anderes ist
}

export interface GemerkterZugang { id: string; wert: string } // E214

export interface Daten {
  version: 1;
  schueler: Schueler[];
  kurse: Kurs[];
  mitarbeit: MitarbeitEintrag[];
  fehlzeiten: Fehlzeit[];
  verspaetungen: Verspaetung[];
  notizen: Notiz[];
  eingang?: EingangNotiz[]; // Schnellnotizen ohne Ziel (D8), auf Heute zum späteren Zuordnen
  klassenbuch?: string[]; // Klassenbuch-Erinnerung (D11, E197): „Erledigt“ je `${datum}|${kursId}`, nur heute und gestern
  // Zugangsdaten (E214): WebUntis-Schlüssel, IServ-Passwort, Kalender-Links, WebUntis-Schule/-Benutzer. Nur mit
  // Verschlüsselung belegt, gehören zum Konto und wandern verschlüsselt auf jedes angemeldete Gerät. Nie anzeigen oder drucken.
  zugaenge?: GemerkterZugang[];
  // Sichtbare, wiederherstellbare Konflikte beim Abgleich (verworfene Fassung bleibt erhalten)
  konflikte?: import('./konflikte.ts').Konflikt[];
  nachschreiben: NachTermin[];
  termine: Termin[];
  material: Material[];
  stundenplan: Stunde[];
  einstellungen: Einstellungen;
}
