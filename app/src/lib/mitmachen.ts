// Mitmachen (Modul Interaktiv, Stufe 1 „Blitzfragen“, E174): eine Frage, alle antworten am eigenen Handy.
// Ein Raum je Stunde (QR-Code oder sechsstelliger Code), darin beliebig viele Fragen nacheinander.
// Standard „mit Namen“: Schüler tippen ihren Kurznamen aus der Klassenliste an. Die Lehrkraft sieht, wer was geschrieben hat,
// die Tafel zeigt keine Namen. „Anonym“ für ehrliche Rückmeldungen: dann erscheinen freie Texte an der Tafel erst nach Freigabe.
// Antworten werden im Browser verschlüsselt (wie Exit-Ticket, E167), nur das Gerät der Lehrkraft kann sie lesen.
// Nie Noten. Reine Funktionen, getestet in tests/mitmachen.test.ts. Schülerseite: static/m/index.html.
import type { MitAntwort, MitArt, MitFrage, MitRaum, MitVorlage, MitWert } from './typen.ts';
import { aufgabenOeffentlich, ergebnisFuerHandy, fortschrittFuerHandy, leseStand, leseWertSaeubern, standFuerHandy, stufeVon, hatLevel, etappeEnde, etappeFuerHandy, RISIKO_EINSATZ, FREI_MAX } from './wettkampf.ts';
import { galerieFormat, galerieTyp, MAX_GALERIE_BYTES } from '../../static/e/dateipruefung.js';
import { gleicheZahl, zahlWert, graphWerte, zufallWerte, kennzahlen, zahlText, ZUFALL } from '../../static/e/mathe.js';
export { galerieFormat, galerieTyp, MAX_GALERIE_BYTES };

export type MitGruppe = 'abfragen' | 'ueben' | 'sammeln' | 'stimmung' | 'organisieren';
export const MIT_GRUPPEN: { gruppe: MitGruppe; name: string }[] = [
  { gruppe: 'abfragen', name: 'Abfragen' },
  { gruppe: 'ueben', name: 'Üben' },
  { gruppe: 'sammeln', name: 'Sammeln' },
  { gruppe: 'stimmung', name: 'Stimmung' },
  { gruppe: 'organisieren', name: 'Organisieren' }
];
/** Höchstzahl Lücken je Lückentext (Konstantin 18.12.2026: mehr als 8, höchstens 20). Server: abgleich/server.mjs (Lücken + 1). */
export const MAX_LUECKEN = 20;
export const MIT_ARTEN: { art: MitArt; name: string; hilfe: string; gruppe: MitGruppe }[] = [
  { art: 'umfrage', name: 'Umfrage', hilfe: 'Eine Antwort aus bis zu 6 Möglichkeiten', gruppe: 'abfragen' },
  { art: 'janein', name: 'Ja / Nein', hilfe: 'Ja, Nein oder Weiß nicht', gruppe: 'abfragen' },
  { art: 'skala', name: 'Skala 1–5', hilfe: 'Von 1 (gar nicht) bis 5 (voll und ganz)', gruppe: 'abfragen' },
  { art: 'quiz', name: 'Quizfrage', hilfe: 'Eine richtige Antwort, Auflösung an der Tafel', gruppe: 'ueben' },
  { art: 'schaetzen', name: 'Schätzen', hilfe: 'Eine Zahl, danach die richtige zeigen', gruppe: 'ueben' },
  { art: 'reihenfolge', name: 'Reihenfolge', hilfe: 'Schritte in die richtige Reihenfolge tippen (3 bis 8), Auflösung an der Tafel', gruppe: 'ueben' },
  { art: 'zuordnen', name: 'Zuordnen', hilfe: 'Begriffe Kategorien zuordnen (bis 10 Begriffe, 2 bis 5 Kategorien), Auflösung an der Tafel', gruppe: 'ueben' },
  { art: 'graph', name: 'Triff den Graphen', hilfe: 'Alle stellen am Handy Regler so ein, dass ihr Graph zur Vorgabe passt', gruppe: 'ueben' },
  { art: 'zufall', name: 'Zufallsexperiment', hilfe: 'Jedes Handy würfelt oder wirft, die Tafel zählt alle Versuche zusammen', gruppe: 'ueben' },
  { art: 'daten', name: 'Klassendaten', hilfe: 'Jede Person gibt eine Zahl ein: Mittelwert, Median und Boxplot', gruppe: 'sammeln' },
  { art: 'wortwolke', name: 'Wortwolke', hilfe: 'Bis zu 3 Wörter, häufige erscheinen größer', gruppe: 'sammeln' },
  { art: 'frei', name: 'Freie Antwort', hilfe: 'Ein kurzer Text', gruppe: 'sammeln' },
  { art: 'fragen', name: 'Fragenbox', hilfe: 'Alle stellen Fragen, die anderen stimmen hoch. Die wichtigste steht oben', gruppe: 'sammeln' },
  { art: 'galerie', name: 'Galerie', hilfe: 'Gruppen schicken ihr Ergebnis, die Tafel zeigt alle nebeneinander, wenn du es freigibst', gruppe: 'sammeln' },
  { art: 'ampel', name: 'Verständnis-Ampel', hilfe: 'Alles klar, unsicher oder ich hänge. Jederzeit änderbar, ohne Tippen gestartet', gruppe: 'stimmung' },
  { art: 'linie', name: 'Meinungslinie', hilfe: 'Eine These, Zustimmung per Regler. Nach der Diskussion nochmal fragen und vergleichen', gruppe: 'stimmung' },
  { art: 'feedback', name: 'Feedback', hilfe: 'Rückmeldung zu einer Präsentation nach 1 bis 5 Kriterien, ohne Note', gruppe: 'stimmung' },
  { art: 'themen', name: 'Themenvergabe', hilfe: 'Themen oder Referate wählen, wer zuerst kommt, bekommt den Platz', gruppe: 'organisieren' }
];
/** Ohne eigene Auswahl bietet die Live-Stunde diese an, der Rest steht unter „Weitere“ (übersichtlich bleiben, E178). */
export const MIT_STANDARD: MitArt[] = ['umfrage', 'janein', 'skala', 'quiz', 'schaetzen', 'wortwolke', 'frei', 'ampel', 'linie'];
// Nur in der Vorbereitung anbieten. Die Auswahl der spontanen Blitzfragen bleibt unverändert.
export const PLAN_ARTEN: typeof MIT_ARTEN = [...MIT_ARTEN,
  { art: 'bildpunkt', name: 'Bildmarkierung', hilfe: 'Einen Punkt setzen und Markierungen vergleichen', gruppe:'abfragen' },
  { art: 'mindmap', name: 'Gemeinsame Mindmap', hilfe: 'Begriffe an Ästen sammeln und bündeln', gruppe:'sammeln' },
  { art: 'escape', name: 'Escape Room', hilfe: 'Rätsel lösen, Tipps nutzen und Schlösser öffnen', gruppe:'ueben' },
  { art: 'duell', name: 'Vokabelduell', hilfe: 'Zwei Personen, ein Gerät, gleiche Wörter', gruppe:'ueben' },
  { art: 'tps', name: 'Think–Pair–Share', hilfe: 'Erst selbst nachdenken, dann zu zweit austauschen und eine gemeinsame Antwort teilen', gruppe: 'sammeln' },
  { art: 'interview', name: 'Partnerinterview', hilfe: 'Abwechselnd fragen und Antworten festhalten', gruppe: 'sammeln' },
  { art: 'peer', name: 'Peer-Feedback', hilfe: 'Am gemeinsamen Gerät Rückmeldung geben und besprechen', gruppe: 'ueben' },
  { art: 'werkstatt', name: 'Anonyme Schreibwerkstatt', hilfe: 'Entwurf überarbeiten und anonym einreichen', gruppe: 'ueben' },
  { art: 'belege', name: 'Textmarkierung', hilfe: 'Textstellen markieren und Belege vergleichen', gruppe: 'ueben' },
  { art: 'fehler', name: 'Fehlerdetektiv', hilfe: 'Fehler finden und Sätze verbessern', gruppe: 'ueben' },
  { art: 'argumente', name: 'Argumentationswand', hilfe: 'Pro und Contra mit Belegen sammeln', gruppe: 'sammeln' },
  { art: 'karten', name: 'Karten sortieren', hilfe: 'Karten frei gruppieren und Einordnungen vergleichen', gruppe: 'organisieren' },
  { art: 'mehrfach', name: 'Mehrfachauswahl', hilfe: 'Mehrere richtige Antworten mit Teilpunkten', gruppe: 'ueben' },
  { art: 'budget', name: 'Punktebudget', hilfe: 'Prioritäten durch Punktevergabe setzen', gruppe: 'abfragen' },
  { art: 'luecken', name: 'Lückentext', hilfe: 'Fehlende Wörter ergänzen', gruppe: 'ueben' },
  { art: 'infogap', name: 'Info-Gap', hilfe: 'Zwei Handys, zwei Informationen: Die Lösung gibt es nur durchs Reden', gruppe: 'ueben' },
  { art: 'rollen', name: 'Rollenspiel', hilfe: 'Jedes Handy zeigt eine Rolle mit geheimem Ziel, eine Person beobachtet', gruppe: 'ueben' }
];
export const dialogImpulse: Partial<Record<MitArt, string[]>> = {
  tps: ['Was ist deine erste Idee?', 'Vergleicht eure Ideen. Wo seid ihr euch einig?', 'Formuliert eure gemeinsame Antwort.'],
  interview: ['Was hast du erlebt?', 'Was hast du daraus gelernt?'],
  peer: ['Was ist besonders gelungen?', 'Was wäre ein konkreter nächster Schritt?'],
  werkstatt: ['Prüfe, ob deine Kernaussage klar ist.', 'Ergänze einen Beleg und prüfe deine Formulierungen.']
};
export const ohneNamen = (runde: {art: string; folien: MitVorlage[]}) =>
  runde.art === 'folge' && runde.folien.some(f => f.art === 'werkstatt');

export const artName = (a: MitArt) => (a === 'lesen' ? 'Leserennen' : a === 'einsatz' ? 'Risiko-Einsatz' : PLAN_ARTEN.find((x) => x.art === a)?.name ?? a);
/** Arten, die die Live-Stunde anbietet (Einstellung unter Interaktiv, E177). Ohne Einstellung: MIT_STANDARD. */
export function artenAn(gewaehlt: MitArt[] | undefined) {
  const w = gewaehlt ?? MIT_STANDARD;
  const an = MIT_ARTEN.filter((a) => w.includes(a.art));
  return an.length ? an : MIT_ARTEN.filter((a) => MIT_STANDARD.includes(a.art));
}
/** Die übrigen, für „Weitere“ auf der Karte. */
export const artenAus = (gewaehlt: MitArt[] | undefined) => { const an = new Set(artenAn(gewaehlt).map((a) => a.art)); return MIT_ARTEN.filter((a) => !an.has(a.art)); };
/** Eine Art ein- oder ausschalten. Mindestens eine bleibt an. */
export function artUmschalten(gewaehlt: MitArt[] | undefined, art: MitArt): MitArt[] {
  const jetzt = artenAn(gewaehlt).map((a) => a.art);
  const neu = jetzt.includes(art) ? jetzt.filter((a) => a !== art) : MIT_ARTEN.map((a) => a.art).filter((a) => a === art || jetzt.includes(a));
  return neu.length ? neu : jetzt;
}
export const JANEIN = ['Ja', 'Nein', 'Weiß nicht'];
export const SKALA = ['1', '2', '3', '4', '5'];
export const AMPEL = ['Alles klar', 'Bin unsicher', 'Ich hänge'];
export const AMPEL_TEXT = 'Wie gut kommst du gerade mit?';
export const LINIE_POLE = ['stimme gar nicht zu', 'stimme voll zu'];
export const FRAGEN_TEXT = 'Welche Fragen hast du noch?';
export const FEEDBACK_KRITERIEN = ['Verständlich erklärt', 'Frei gesprochen', 'Material hilfreich', 'Zeit eingehalten'];
export const FEEDBACK_STUFEN = ['trifft nicht zu', 'eher nicht', 'eher ja', 'trifft zu'];
export const MIT_MAX_OPTIONEN = 6;
export const MIT_MAX_STIMMEN = 3; // Fragenbox: so viele Fragen darf jede Person hochstimmen
export const MIT_ABFRAGE_MS = 2000; // so oft holt L.E.O. neue Antworten, solange eine Frage offen ist

/** Link für die Klasse: Token hinter #, damit er nicht in Protokollen landet. Kurzadresse für die Tafel ohne Token. */
export const mitLink = (basis: string, token: string) => `${basis.replace(/\/+$/, '')}/m/#${token}`;
export const mitAdresse = (basis: string) => `${basis.replace(/^https?:\/\//, '').replace(/\/+$/, '')}/m`;
export const codeZeigen = (c: string) => (c.length === 6 ? `${c.slice(0, 3)} ${c.slice(3)}` : c);

/** Antwortmöglichkeiten einer Frage, wie sie das Handy zeigt. */
export function optionen(f: Pick<MitFrage, 'art' | 'optionen'>): string[] {
  if (f.art === 'janein') return JANEIN;
  if (f.art === 'skala') return SKALA;
  if (f.art === 'ampel') return AMPEL;
  if (f.art === 'einsatz') return RISIKO_EINSATZ.map((x) => `${x * 100} %`);
  return f.optionen ?? [];
}

const zeilen = (t: string, n = 120) => [...new Set(t.split('\n').map((x) => x.trim().replace(/\s+/g, ' ').slice(0, n)).filter(Boolean))];
/** Zufällige Reihenfolge fürs Handy, nie die richtige (sonst wäre es geschenkt). */
export function mischen(n: number, zufall: () => number = Math.random): number[] {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let r = 0; r < 20; r++) {
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(zufall() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    if (n < 2 || a.some((x, i) => x !== i)) break;
  }
  if (n >= 2 && a.every((x, i) => x === i)) a.push(a.shift()!);
  return a;
}

/** Eingabe säubern. Gibt einen Fehlertext zurück oder die fertige Vorlage. Möglichkeiten: eine je Zeile.
 *  `max`: Wortwolke Wörter je Person, Themenvergabe Plätze je Thema. */
export function frageAus(art: MitArt, text: string, optionenText: string, richtig?: number, max?: number, zuordnung?: { begriffe: string[]; kategorien: string[]; loesung: number[] }): MitVorlage | string {
  const t = text.trim().replace(/\s+/g, ' ').slice(0, 300) || (art === 'ampel' ? AMPEL_TEXT : art === 'fragen' ? FRAGEN_TEXT : '');
  if (!t) return art === 'linie' ? 'Bitte eine These eingeben.' : art === 'feedback' ? 'Bitte eintragen, wer oder was bewertet wird.' : art === 'galerie' || art === 'themen' ? 'Bitte eine Aufgabe oder Überschrift eingeben.' : 'Bitte eine Frage eingeben.';
  const v: MitVorlage = { art, text: t };
  if (art === 'reihenfolge') {
    const o = zeilen(optionenText);
    if (o.length < 3) return 'Bitte mindestens drei Schritte eingeben, eine je Zeile, in der richtigen Reihenfolge.';
    if (o.length > 8) return 'Höchstens 8 Schritte.';
    v.optionen = o;
    v.misch = mischen(o.length);
  }
  if (art === 'zuordnen') {
    if (zuordnung) {
      if (zuordnung.kategorien.some(k => !k.trim()) || new Set(zuordnung.kategorien.map(k => k.trim())).size !== zuordnung.kategorien.length) return 'Jede Kategorie braucht einen eigenen Namen.';
      if (zuordnung.begriffe.some(b => !b.trim())) return 'Bitte alle Begriffe ausfüllen.';
      if (zuordnung.begriffe.some((_,i) => !zuordnung.kategorien[zuordnung.loesung[i]])) return 'Bitte für jeden Begriff eine Kategorie wählen.';
      if (zuordnung.kategorien.some((_,i) => !zuordnung.loesung.includes(i))) return 'Bitte jede Kategorie mindestens einmal zuordnen.';
    }
    const paare = zuordnung ? zuordnung.begriffe.map((b,i) => [b.trim(),zuordnung.kategorien[zuordnung.loesung[i]].trim()]) : optionenText.split('\n').map((x) => x.split(/\s*(?:=|→|->|:)\s*/)).filter((x) => x.length >= 2 && x[0].trim() && x[1].trim())
      .map(([b, k]) => [b.trim().replace(/\s+/g, ' ').slice(0, 80), k.trim().replace(/\s+/g, ' ').slice(0, 40)]);
    const begriffe = [...new Set(paare.map((x) => x[0]))];
    if (begriffe.length < 2 || begriffe.length !== paare.length) return 'Bitte je Zeile „Begriff = Kategorie“ eingeben, jeden Begriff nur einmal.';
    if (begriffe.length > 10) return 'Höchstens 10 Begriffe.';
    const kat = zuordnung ? zuordnung.kategorien.map(k => k.trim()) : [...new Set(paare.map((x) => x[1]))];
    if (kat.length < 2 || kat.length > 5) return 'Bitte 2 bis 5 verschiedene Kategorien verwenden.';
    v.optionen = begriffe;
    v.kategorien = kat;
    v.loesung = paare.map((x) => kat.indexOf(x[1]));
    v.misch = mischen(begriffe.length);
  }
  if (art === 'themen') {
    const o = zeilen(optionenText, 120);
    if (o.length < 2) return 'Bitte mindestens zwei Themen eingeben, eines je Zeile.';
    if (o.length > 20) return 'Höchstens 20 Themen.';
    v.optionen = o;
    v.plaetze = Math.min(5, Math.max(1, max ?? 1));
  }
  if (art === 'feedback') {
    const o = zeilen(optionenText, 80);
    if (o.length > 5) return 'Höchstens 5 Kriterien.';
    v.optionen = o.length ? o : [...FEEDBACK_KRITERIEN];
  }
  if (art === 'umfrage' || art === 'quiz') {
    const o = [...new Set(optionenText.split('\n').map((x) => x.trim().replace(/\s+/g, ' ').slice(0, 120)).filter(Boolean))];
    if (o.length < 2) return 'Bitte mindestens zwei Antworten eingeben, eine je Zeile.';
    if (o.length > MIT_MAX_OPTIONEN) return `Höchstens ${MIT_MAX_OPTIONEN} Antworten.`;
    v.optionen = o;
    if (art === 'quiz') {
      if (richtig === undefined || richtig < 0 || richtig >= o.length) return 'Bitte die richtige Antwort antippen.';
      v.richtig = richtig;
    }
  }
  if (art === 'schaetzen' && richtig !== undefined && Number.isFinite(richtig)) v.richtig = richtig;
  if (art === 'wortwolke') v.max = Math.min(3, Math.max(1, max ?? 3));
  return v;
}

/** Meinungslinie nach der Diskussion: gleiche These, merkt sich die Vorher-Frage. Nur für geschlossene Vorher-Fragen. */
export function nachherVorlage(f: MitFrage): MitVorlage | null {
  if (f.art !== 'linie' || f.vorher !== undefined || !f.ende) return null;
  return { art: 'linie', text: f.text, vorher: f.nr };
}

/** Was der Server und die Handys von einer Frage sehen: nie die richtige Antwort, Reihenfolge und Zuordnen gemischt.
 *  Fragenbox: die sichtbaren Fragen mit Stimmen (ohne Namen). Themenvergabe: wer (Teilnehmer-Nummer, kein Name) welchen Platz hat. */
export function frageOeffentlich(f: MitFrage, raum?: Pick<MitRaum, 'anonym'> & Partial<Pick<MitRaum, 'namen' | 'fragen' | 'wettkampf'>>) {
  const opt = f.misch && f.optionen ? f.misch.map((i) => f.optionen![i]) : f.optionen;
  const o: Record<string, unknown> = { nr: f.nr, art: f.art, text: f.text, ...(opt ? { optionen: opt } : {}), ...(f.max ? { max: f.max } : {}), offen: !f.ende };
  if (f.art === 'bildpunkt') o.bild = f.bild;
  if (f.art === 'escape') o.tipps = f.tipps;
  if (f.art === 'budget') o.budget = f.budget;
  if (f.art === 'graph') o.graph = f.graph;
  if (f.art === 'zufall') o.zufall = f.zufall;
  if (f.art === 'frei' && f.kette) o.kette = f.kette;
  if (o.kette && f.stirn) o.stirn = true;
  if (o.kette && f.nurIch) o.nurIch = true;
  if (f.art === 'frei' && f.tabu) { o.tabu = f.tabu; if (f.regel) o.regel = f.regel; } // der Briefkasten gibt jedem Handy nur einen davon (E294)
  if (f.karten) {
    o.karten = f.karten;
    if (f.verteilt) o.verteilt = true;
    if (f.drehung) o.drehung = f.drehung;
    if (f.telefon) o.telefon = true;
    if (f.vorbereitung && !f.los && !f.aufgeloest) o.vorbereiten = true;
    if (f.nachfass && f.nachgefasst) { o.nachfass = f.nachfass; if (f.nachfassSprache) o.nachfassSprache = true; }
    // Die Wendung verlässt das Lehrgerät erst, wenn sie gesendet wird
    if (f.wendung && f.gewendet) { o.wendung = f.wendung; if (f.wendungAn !== undefined) o.wendungAn = f.wendungAn; }
    if (f.aufgeloest) { o.aufgedeckt = true; if (f.aufloesung) o.aufloesung = f.aufloesung; }
  }
  if (f.art === 'galerie' && f.abgabe) o.abgabe = f.abgabe;
  if (f.kategorien) o.kategorien = f.kategorien;
  if (f.plaetze) o.plaetze = f.plaetze;
  // Quiz-Wettkampf (E181): Folie x von n, Zeit, nur A–D am Handy; nach dem Schließen Punkte und Platz je Teilnehmer-Nummer
  const wk = raum?.wettkampf;
  if (f.wk !== undefined && wk) {
    o.wk = [f.wk + 1, wk.folien.length];
    if (f.sek) o.sek = f.sek;
    if (wk.knapp) o.knapp = true;
    if (wk.av) o.av = wk.av; // E221: Avatar-Saat, das Handy rechnet daraus sein Bild aus
    if (hatLevel(wk)) o.stufe = stufeVon(wk.folien[f.wk] ?? f);
    if (f.risiko || f.art === 'einsatz') o.risiko = true;
    // Einsatz-Phase (E219): Handy braucht die eigenen Punkte; Ergebnis erst nach der Auflösung (Freitext: nach der Prüfung)
    if (f.art === 'einsatz' && raum?.fragen) o.stand = standFuerHandy({ namen: raum.namen ?? [], fragen: raum.fragen, wettkampf: wk }, f.nr);
    if (f.ende && f.aufgeloest && f.art !== 'einsatz' && raum?.fragen) o.erg = ergebnisFuerHandy({ namen: raum.namen ?? [], fragen: raum.fragen, wettkampf: wk }, f);
    if (f.ende && f.aufgeloest && wk.ende && f.wk === wk.folien.length - 1) o.fertig = true;
    // Etappen-Ende (E243): Punkte und Platz der Etappe, nur solange die Tafel den Etappen-Bildschirm zeigt
    if (f.ende && f.aufgeloest && !wk.ende && wk.etappe && f.wk !== undefined && etappeEnde(wk, f.wk) === wk.etappe && raum?.fragen) {
      o.etappe = { n: wk.etappe, name: wk.stufen?.[wk.etappe - 1]?.name ?? '', erg: etappeFuerHandy({ namen: raum.namen ?? [], fragen: raum.fragen, wettkampf: wk }, wk.etappe) };
    }
  }
  // Leserennen (E181): Text und Aufgaben ohne Lösung, Stand je Teilnehmer-Nummer (geprüft auf dem Gerät der Lehrkraft)
  if (f.art === 'lesen') {
    o.lesetext = f.lesetext ?? '';
    o.aufgaben = aufgabenOeffentlich(f.aufgaben ?? []);
    if (f.lesezeit) o.lesezeit = f.lesezeit;
    o.fort = fortschrittFuerHandy({ namen: raum?.namen ?? [] }, f);
    if (f.teams?.length) o.teamzahl = Math.max(...f.teams) + 1;
  }
  if (f.art === 'fragen' && raum) {
    const e = auswerten(raum, f);
    if (e.art === 'fragenbox') o.liste = e.eintraege.slice(0, 40).map((x) => ({ i: x.i, t: x.text, n: x.stimmen }));
  }
  if (f.art === 'themen') {
    const e = auswerten(raum ?? { anonym: true }, f, false);
    if (e.art === 'themen') o.belegt = e.themen.map((x) => x.wer);
  }
  return o;
}

export const normAntwort = (s:string) => s.normalize('NFC').trim().toLowerCase().replace(/\s+/g,' ');
export const passt = (s:string, soll:string) => soll.split('|').some(x=>normAntwort(x)===normAntwort(s) || gleicheZahl(s,x));

// Selbstkontrolle für Übungen. Kurze Lösungen bleiben erratbar, daher auf dem Lehrgerät nachprüfen.
export async function frageZumSenden(f:MitFrage, raum:Parameters<typeof frageOeffentlich>[1]) {
  const o = frageOeffentlich(f,raum);
  if (f.art==='escape' || f.art==='duell') {
    o.checks = await Promise.all((f.antwortenSoll ?? []).map((s,i)=>Promise.all(s.split('|').map(async x=>{
      const bytes = new TextEncoder().encode([f.nr,i,normAntwort(x)].join('/'));
      const hash = await crypto.subtle.digest('SHA-256',bytes);
      return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
    }))));
  }
  return o;
}

/** Fragenbox: neue Fragen hinten an die Liste (Nummern bleiben fest, damit Stimmen gültig bleiben). Gibt zurück, ob neu. */
export function fragenListe(f: MitFrage): boolean {
  if (f.art !== 'fragen') return false;
  const l = (f.liste ??= []);
  let neu = false;
  for (const a of f.antworten) {
    const t = (a.wert as { f?: string }).f;
    if (t && !l.some((x) => x.toLowerCase() === t.toLowerCase())) { l.push(t); neu = true; }
  }
  return neu;
}

/** Kurznamen der Anwesenden in Sitzreihenfolge egal, alphabetisch. Gleiche Kurznamen sind schon eindeutig (kurznameIn). */
export function namensliste(eintraege: { sid: string; name: string }[]): { sid: string; name: string }[] {
  return [...eintraege].sort((a, b) => a.name.localeCompare(b.name, 'de')).slice(0, 60);
}

/** Entschlüsselte Antwort prüfen. Gibt den sauberen Wert zurück oder null. */
export function wertSaeubern(f: Pick<MitFrage, 'art' | 'optionen' | 'max' | 'kategorien' | 'aufgaben' | 'abgabe' | 'budget' | 'luecken' | 'antwortenSoll' | 'graph' | 'zufall'> & Partial<Pick<MitFrage, 'wk'>>, roh: unknown): MitWert | null {
  switch (f.art) {
    case 'graph': return graphWerte(f.graph?.typ, roh) ? (roh as number[]) : null;
    case 'zufall': return zufallWerte(f.zufall, roh) ? (roh as number[]) : null;
    case 'infogap': {
      const t = typeof roh === 'string' ? roh.trim().slice(0, 300) : '';
      return t || null;
    }
    case 'rollen': {
      const r = roh as { p?: unknown; t?: unknown; z?: unknown; m?: unknown } | null;
      // Spielende Rollen melden nur, ob sie ihr geheimes Ziel erreicht haben: 0 nein, 1 teilweise, 2 ja
      // Beides kommt in einer Antwort, weil je Person nur die letzte zählt
      if (r && !r.p && (r.z !== undefined || r.m !== undefined)) {
        const z = r.z === 0 || r.z === 1 || r.z === 2 ? r.z : undefined;
        const mail = typeof r.m === 'string' ? r.m.trim().slice(0, 600) : '';
        if (r.z !== undefined && z === undefined) return null;
        return z !== undefined || mail ? { ...(z !== undefined ? { z } : {}), ...(mail ? { m: mail } : {}) } : null;
      }
      if (!r || !Array.isArray(r.p) || r.p.length > 8 || !r.p.every((x) => Number.isInteger(x) && x >= 0 && x < 8)) return null;
      const t = typeof r.t === 'string' ? r.t.trim().slice(0, 280) : '';
      return r.p.length || t ? { p: [...new Set(r.p as number[])], ...(t ? { t } : {}) } : null;
    }
    case 'bildpunkt':
      return Array.isArray(roh) && roh.length===2 && [roh[0],roh[1]].every(x=>Number.isInteger(x) && x>=0 && x<=1000) ? [roh[0],roh[1]] : null;
    case 'mindmap': case 'escape': case 'duell': {
      const n = f.optionen?.length ?? 0;
      if (!n || !Array.isArray(roh) || roh.length!==n*(f.art==='duell'?2:1)) return null;
      const werte:string[] = [];
      for (const x of roh) {
        if (typeof x!=='string' || x.length>60 || (f.art!=='mindmap' && !x.trim())) return null;
        werte.push(x.trim());
      }
      if (!werte.some(Boolean)) return null;
      if (f.art==='escape' && !werte.every((x,i)=>passt(x,f.antwortenSoll?.[i] ?? ''))) return null;
      return werte;
    }
    case 'tps': case 'werkstatt': {
      const t = typeof roh === 'string' ? roh.trim() : '';
      return t && t.length <= (f.art === 'tps' ? 400 : 800) ? t : null;
    }
    case 'interview': case 'peer': {
      const n = (f.optionen?.length ?? 0) * (f.art === 'interview' ? 2 : 1);
      if (!n || !Array.isArray(roh) || roh.length !== n || !roh.every(x => typeof x === 'string' && x.trim() && x.length <= 120)) return null;
      return roh.map(x => x.trim());
    }
    case 'argumente':
      if (!Array.isArray(roh) || roh.length !== 3 || !['Pro', 'Contra'].includes(roh[0]) ||
          !roh.every(x => typeof x === 'string' && x.length <= 240) || !roh[1].trim()) return null;
      return roh.map(x => x.trim());
    case 'fehler':
      if (!Array.isArray(roh) || roh.length !== f.optionen?.length || !roh.every(x => typeof x === 'string' && x.length <= 120) ||
          !roh.some(x => x.trim())) return null;
      return roh.map(x => x.trim());
    case 'belege':
    case 'mehrfach': {
      const n = f.optionen?.length ?? 0;
      if (!Array.isArray(roh) || !roh.length || roh.length > n || new Set(roh).size !== roh.length) return null;
      return roh.every(i => Number.isInteger(i) && i >= 0 && i < n) ? roh : null;
    }
    case 'budget':
      if (!Array.isArray(roh) || roh.length !== f.optionen?.length || !roh.every(x => Number.isInteger(x) && x >= 0 && x <= 10)) return null;
      return roh.reduce((n, x) => n + x, 0) === f.budget ? roh : null;
    case 'luecken':
      if (!Array.isArray(roh) || !roh.length || roh.length !== f.luecken?.length || !roh.every(x => typeof x === 'string' && x.trim() && x.length <= 60)) return null;
      return roh.map(x => x.trim());
    case 'einsatz': return Number.isInteger(roh) && (roh as number) >= 0 && (roh as number) < RISIKO_EINSATZ.length ? (roh as number) : null;
    case 'themen': case 'umfrage': case 'quiz': case 'janein': case 'skala': case 'ampel': {
      const n = optionen(f).length;
      return Number.isInteger(roh) && (roh as number) >= 0 && (roh as number) < n ? (roh as number) : null;
    }
    case 'daten':
    case 'schaetzen': {
      const z = typeof roh === 'number' ? roh : typeof roh === 'string' ? (zahlWert(roh)?.wert ?? Number(roh.replace(',', '.'))) : NaN;
      return Number.isFinite(z) && Math.abs(z) < 1e12 ? z : null;
    }
    case 'wortwolke': {
      if (!Array.isArray(roh)) return null;
      const w = [...new Set(roh.filter((x) => typeof x === 'string').map((x: string) => x.trim().replace(/\s+/g, ' ').slice(0, 30)).filter(Boolean))].slice(0, f.max ?? 3);
      return w.length ? w : null;
    }
    case 'fragen': {
      if (!roh || typeof roh !== 'object') return null;
      const r = roh as { f?: unknown; s?: unknown };
      const ft = typeof r.f === 'string' ? r.f.trim().replace(/\s+/g, ' ').slice(0, 200) : '';
      const st = Array.isArray(r.s) ? [...new Set(r.s.filter((x) => Number.isInteger(x) && x >= 0 && x < 500))].slice(0, MIT_MAX_STIMMEN) as number[] : [];
      return ft || st.length ? { ...(ft ? { f: ft } : {}), s: st } : null;
    }
    case 'feedback': {
      const r = roh as { k?: unknown; t?: unknown } | null;
      const n = (f.optionen ?? FEEDBACK_KRITERIEN).length;
      if (!r || !Array.isArray(r.k) || r.k.length !== n || !r.k.every((x) => Number.isInteger(x) && x >= 0 && x <= 3)) return null;
      const t = typeof r.t === 'string' ? r.t.trim().slice(0, 280) : '';
      return { k: r.k as number[], ...(t ? { t } : {}) };
    }
    case 'karten': case 'reihenfolge': case 'zuordnen': {
      const n = f.optionen?.length ?? 0;
      if (!Array.isArray(roh) || roh.length !== n || !roh.every((x) => Number.isInteger(x) && x >= 0)) return null;
      if (f.art === 'reihenfolge') return new Set(roh).size === n && roh.every((x) => x < n) ? (roh as number[]) : null;
      return roh.every((x) => x < (f.kategorien?.length ?? 0)) ? (roh as number[]) : null;
    }
    case 'galerie': {
      const r = roh as { g?: unknown; t?: unknown; datei?: Partial<import('./typen').GalerieDatei> } | null;
      const t = typeof r?.t === 'string' ? r.t.trim().slice(0, 600) : '';
      const g = typeof r?.g === 'string' ? r.g.trim().replace(/\s+/g, ' ').slice(0, 40) : '';
      const gruppe = g ? { g } : {};
      if (!r?.datei) return t && f.abgabe !== 'datei' ? { ...gruppe, t } : null;
      const { typ, key, iv } = r.datei;
      if ((f.abgabe !== 'datei' && f.abgabe !== 'beides') || (typ !== 'pdf' && typ !== 'pptx' && typ !== 'odp' && typ !== 'docx' && typ !== 'jpg' && typ !== 'png') ||
          typeof key !== 'string' || !/^[A-Za-z0-9+/]{43}=$/.test(key) ||
          typeof iv !== 'string' || !/^[A-Za-z0-9+/]{16}$/.test(iv)) return null;
      const beschriftung = typ === 'pdf' ? 'PDF abgegeben' : typ === 'pptx' || typ === 'odp' ? 'Präsentation abgegeben' : typ === 'docx' ? 'Dokument abgegeben' : 'Bild abgegeben';
      return { ...gruppe, t: t || beschriftung, datei: { typ, key, iv } };
    }
    case 'lesen': return leseWertSaeubern(f.aufgaben?.length ?? 0, roh);
    case 'linie': {
      const z = typeof roh === 'number' ? Math.round(roh) : NaN;
      return z >= 0 && z <= 100 ? z : null;
    }
    case 'frei': {
      const t = typeof roh === 'string' ? (f.wk !== undefined ? roh.trim().replace(/\s+/g, ' ').slice(0, FREI_MAX) : roh.trim().slice(0, 280)) : '';
      return t || null;
    }
  }
  return null;
}

/** Neue Antworten einsortieren: je Teilnehmer und Frage zählt die letzte. Schon bekannte (gleiche Zeit) bleiben mit
 *  ihren Schaltern (ausgeblendet, freigegeben) stehen. Gibt zurück, ob sich etwas geändert hat. */
export function antwortEinsortieren(f: MitFrage, a: MitAntwort): boolean {
  const i = f.antworten.findIndex((x) => x.wer === a.wer);
  if (i < 0) { f.antworten.push(a); return true; }
  if (f.antworten[i].zeit >= a.zeit) return false;
  f.antworten[i] = a;
  return true;
}

// Grobe Wörter: erscheinen nicht von selbst an der Tafel, die Lehrkraft sieht sie mit Namen und entscheidet.
// Bewusst kurz und nur eindeutig Beleidigendes (deutsch/englisch); Teilwörter zählen, Groß-/Kleinschreibung egal.
const GROB = ['fick', 'fuck', 'arsch', 'hure', 'nutte', 'wichs', 'fotze', 'schlampe', 'spast', 'behindert', 'missgeburt', 'hurensohn', 'bitch', 'shit', 'scheiß', 'scheiss', 'kanake', 'schwuchtel', 'penis', 'cunt', 'whore', 'slut', 'nigg', 'mongo', 'idiot', 'wixx'];
export function grob(t: string): boolean {
  const x = t.toLowerCase().replace(/[0@]/g, 'o').replace(/[1!]/g, 'i').replace(/3/g, 'e').replace(/\$/g, 's').replace(/[^a-zäöüß ]/g, '');
  return GROB.some((g) => x.includes(g));
}

/** Die freien Texte einer Antwort (für den Filter grober Wörter und die Liste der Lehrkraft). */
export function texteVon(f: Pick<MitFrage, 'art'>, a: Pick<MitAntwort, 'wert'>): string[] {
  const w = a.wert as any;
  if (f.art === 'mindmap') return Array.isArray(w) ? w.filter(Boolean) : [];
  if (dialogImpulse[f.art]) return Array.isArray(w) ? w : [String(w)];
  if (f.art === 'argumente') return Array.isArray(w) ? w.slice(1) : [];
  if (f.art === 'wortwolke') return Array.isArray(w) ? w : [];
  if (f.art === 'frei' || f.art === 'infogap') return [String(w)];
  if (f.art === 'rollen') return [w?.t, w?.m].filter((x): x is string => !!x);
  if (f.art === 'fragen') return w?.f ? [w.f] : [];
  if (f.art === 'feedback') return w?.t ? [w.t] : [];
  if (f.art === 'galerie') return [w?.g, w?.t].filter(Boolean);
  return [];
}

/** Ist diese Antwort an der Tafel zu sehen? Ausgeblendet, grob oder (anonym und frei) noch nicht freigegeben → nein.
 *  Galerie: erst, wenn die Lehrkraft sie zeigt. Fragenbox: die Frage ist verdeckt, die Stimmen zählen trotzdem. */
export function sichtbar(raum: Pick<MitRaum, 'anonym'>, f: Pick<MitFrage, 'art' | 'freigegeben'>, a: MitAntwort): boolean {
  if (a.aus || ((f.art === 'mindmap' || f.art === 'argumente' || dialogImpulse[f.art]) && !a.ok)) return false;
  const texte = texteVon(f, a);
  if (texte.length && texte.some(grob) && !a.ok) return false;
  if (raum.anonym && f.art === 'frei' && !f.freigegeben && !a.ok) return false;
  if (f.art === 'galerie' && !f.freigegeben && !a.ok) return false;
  return true;
}

export interface Balken { text: string; zahl: number; anteil: number; richtig?: boolean }
export interface Wort { wort: string; zahl: number; groesse: number; wer: number[] }

/** Auswertung für Tafel und Karte. Nur sichtbare Antworten zählen an der Tafel (`nurSichtbar`). */
export function auswerten(raum: Pick<MitRaum, 'anonym'> & Partial<Pick<MitRaum, 'fragen' | 'namen'>>, f: MitFrage, nurSichtbar = true) {
  const liste = f.antworten.filter((a) => !nurSichtbar || sichtbar(raum, f, a));
  const anzahl = f.antworten.length;
  if (f.art === 'graph' && f.graph) {
    const kurven = liste.map((a) => a.wert as number[]);
    const ziel = f.graph.ziel;
    return { art: 'graph' as const, anzahl, typ: f.graph.typ, ziel, kurven, getroffen: kurven.filter((k) => k.every((x, i) => x === ziel[i])).length };
  }
  if (f.art === 'zufall' && f.zufall) {
    const summen: number[] = ZUFALL[f.zufall.typ].felder.map(() => 0);
    for (const a of liste) (a.wert as number[]).forEach((x, i) => (summen[i] += x));
    return { art: 'zufall' as const, anzahl, typ: f.zufall.typ, summen, versuche: summen.reduce((s, x) => s + x, 0) };
  }
  if (f.art === 'daten') {
    const werte = liste.map((a) => a.wert as number);
    return { art: 'daten' as const, anzahl, werte, kennzahlen: kennzahlen(werte) };
  }
  if (f.art === 'infogap') return { art: 'partner' as const, anzahl, loesungen: liste.filter((a) => !texteVon(f, a).some(grob) || a.ok).map((a) => ({ wer: a.wer, text: String(a.wert) })) };
  if (f.art === 'rollen') {
    const beob = liste.filter((a) => !!(a.wert as { p?: number[] }).p);
    const spiel = liste.filter((a) => !(a.wert as { p?: number[] }).p).map((a) => ({ wer: a.wer, ...(a.wert as { z?: number; m?: string }), ok: a.ok }));
    const ziele = spiel.flatMap((a) => (a.z === undefined ? [] : [{ wer: a.wer, z: a.z }]));
    const mails = spiel.flatMap((a) => (a.m && (a.ok || !grob(a.m)) ? [{ wer: a.wer, text: a.m }] : []));
    const werte = beob.map((a) => a.wert as { p: number[]; t?: string });
    const punkte = (f.karten?.find((k) => k.beobachter)?.punkte ?? []).map((text, i) => ({ text, zahl: werte.filter((w) => w.p.includes(i)).length }));
    return { art: 'partner' as const, anzahl: beob.length, ziele, mails, punkte, kommentare: beob.map((a) => ({ wer: a.wer, text: (a.wert as { t?: string }).t ?? '' })).filter((x) => x.text && !grob(x.text)) };
  }
  if (f.art==='bildpunkt') return { art:'bildpunkt' as const, anzahl, punkte:liste.map(a=>a.wert as number[]) };
  if (f.art==='mindmap') {
    const aeste = (f.optionen ?? []).map((titel,i)=>{
      const map = new Map<string,{text:string;zahl:number}>();
      for (const a of liste) {
        const text = (a.wert as string[])[i];
        if (!text) continue;
        const key = normAntwort(text);
        const knoten = map.get(key) ?? {text,zahl:0};
        knoten.zahl++;
        map.set(key,knoten);
      }
      return {titel,knoten:[...map.values()].sort((a,b)=>b.zahl-a.zahl)};
    });
    return { art:'mindmap' as const, anzahl, aeste };
  }
  if (f.art==='escape') return {art:'escape' as const, anzahl};
  if (f.art==='duell') {
    const paare = liste.map(a=>{
      const w = a.wert as string[];
      const soll = f.antwortenSoll ?? [];
      return [0,1].map(j=>soll.map((s,i)=>passt(w[j*soll.length+i],s)));
    });
    const treffer = (f.optionen ?? []).map((_,i)=>paare.reduce((n,p)=>n+Number(p[0][i])+Number(p[1][i]),0));
    const punkte = paare.map(p=>p.map(x=>x.filter(Boolean).length));
    return {art:'duell' as const, anzahl, treffer, punkte};
  }
  if (dialogImpulse[f.art]) {
    const fragen = f.optionen ?? [];
    const beitraege = liste.map(a => ({
      antwort: a,
      zeilen: (typeof a.wert === 'string' ? [a.wert] : a.wert as string[]).map((text,i) => ({
        text, titel: f.art === 'interview' ? (i < fragen.length ? 'A · ' : 'B · ') + fragen[i % fragen.length]
          : f.art === 'peer' ? fragen[i] : ''
      }))
    }));
    return { art: 'dialog' as const, anzahl, beitraege };
  }
  if (f.art === 'argumente') {
    const spalten = ['Pro', 'Contra'].map(seite => ({
      seite, karten: liste.filter(a => (a.wert as string[])[0] === seite).map(a => ({
        argument: (a.wert as string[])[1], beleg: (a.wert as string[])[2], antwort: a
      }))
    }));
    return { art: 'argumente' as const, anzahl, spalten };
  }
  if (f.art === 'karten') {
    const karten = (f.optionen ?? []).map((text, i) => ({
      text, gruppen: (f.kategorien ?? []).map((name, j) => ({ name, n: liste.filter(a => (a.wert as number[])[i] === j).length }))
    }));
    return { art: 'karten' as const, anzahl, karten };
  }
  if (f.art === 'fehler' || f.art === 'belege') {
    const fehler = f.art === 'fehler';
    const stellen = (f.optionen ?? []).map((text,i) => {
      const korrektur = f.korrekturen?.[i] ?? '';
      const muster = fehler ? !!korrektur : !!f.loesung?.includes(i);
      const markiert = liste.filter(a => fehler ? !!(a.wert as string[])[i] : (a.wert as number[]).includes(i)).length;
      return { text, korrektur, muster, markiert };
    });
    return { art: 'vergleich' as const, anzahl, stellen, fehler };
  }
  if (f.art === 'budget') {
    const werte = (f.optionen ?? []).map((text, i) => ({
      text, punkte: liste.reduce((n, a) => n + (a.wert as number[])[i], 0)
    })).sort((a, b) => b.punkte - a.punkte);
    return { art: 'budget' as const, anzahl, werte, gesamt: liste.length * (f.budget ?? 0) };
  }
  if (f.art === 'mehrfach' || f.art === 'luecken') {
    const mehrfach = f.art === 'mehrfach';
    const ziele = f.loesung ?? [];
    const zeilen = (mehrfach ? f.optionen ?? [] : f.luecken ?? []).map((text, i) => {
      const richtig = !mehrfach || ziele.includes(i);
      const getroffen = liste.map(a => mehrfach ? (a.wert as number[]).includes(i)
        : passt((a.wert as string[])[i] ?? '', text));
      return { text, richtig, getroffen, zahl: getroffen.filter(Boolean).length };
    });
    const maximum = mehrfach ? ziele.length : zeilen.length;
    const punkte = liste.map((a, j) => ({ wer: a.wer, punkte: Math.max(0,
      zeilen.reduce((n, z) => n + (z.getroffen[j] ? z.richtig ? 1 : -1 : 0), 0)) }));
    const mittel = punkte.length ? punkte.reduce((n, x) => n + x.punkte, 0) / punkte.length : 0;
    return { art: 'teilpunkte' as const, anzahl, zeilen, maximum, mittel, punkte };
  }
  if (f.art === 'lesen') return { art: 'lesen' as const, anzahl, ...leseStand({ namen: raum.namen ?? [] }, f) };
  if (f.art === 'linie') {
    const werte = (x: MitFrage) => x.antworten.map((a) => a.wert).filter((w): w is number => typeof w === 'number');
    const schnitt = (w: number[]) => (w.length ? w.reduce((s, x) => s + x, 0) / w.length : undefined);
    const jetzt = werte(f);
    const vf = f.vorher !== undefined ? raum.fragen?.find((x) => x.nr === f.vorher) : undefined;
    const vorher = vf ? werte(vf) : undefined;
    const mitte = schnitt(jetzt);
    const vMitte = vorher ? schnitt(vorher) : undefined;
    // deutlich umentschieden: dieselbe Person (gleicher Platz in der Runde) liegt mindestens 20 Punkte anders
    let geaendert: number | undefined;
    if (vf) {
      geaendert = 0;
      for (const a of f.antworten) {
        const b = vf.antworten.find((x) => x.wer === a.wer);
        if (b && typeof a.wert === 'number' && typeof b.wert === 'number' && Math.abs(a.wert - b.wert) >= 20) geaendert++;
      }
    }
    const verschiebung = mitte !== undefined && vMitte !== undefined ? mitte - vMitte : undefined;
    return { art: 'linie' as const, anzahl, werte: jetzt, mitte, vorher, vMitte, verschiebung, geaendert };
  }
  if (f.art === 'fragen') {
    // Stimmen zählen von allen (auch von Personen, deren eigene Frage verdeckt ist); gezeigt werden nur sichtbare Fragen
    const l = f.liste ?? [];
    const stimmen = l.map(() => 0);
    for (const a of f.antworten) for (const i of (a.wert as { s?: number[] }).s ?? []) if (stimmen[i] !== undefined) stimmen[i]++;
    const eintraege = l.map((text, i) => {
      const von = f.antworten.filter((a) => (a.wert as { f?: string }).f?.toLowerCase() === text.toLowerCase());
      return { i, text, stimmen: stimmen[i], wer: von.map((a) => a.wer), zu: von.some((a) => sichtbar(raum, f, a)) };
    }).filter((x) => x.wer.length && (!nurSichtbar || x.zu)).sort((a, b) => b.stimmen - a.stimmen || a.i - b.i);
    return { art: 'fragenbox' as const, anzahl, eintraege };
  }
  if (f.art === 'feedback') {
    const k = f.optionen ?? FEEDBACK_KRITERIEN;
    const kriterien = k.map((text, i) => {
      const v = [0, 0, 0, 0];
      for (const a of f.antworten) { const x = (a.wert as { k?: number[] }).k?.[i]; if (x !== undefined) v[x]++; }
      const n = v.reduce((s, x) => s + x, 0);
      return { text, verteilung: v, schnitt: n ? v.reduce((s, x, j) => s + x * (j + 1), 0) / n : undefined };
    });
    const texte = liste.filter((a) => (a.wert as { t?: string }).t).map((a) => ({ text: (a.wert as { t: string }).t, wer: a.wer }));
    return { art: 'feedback' as const, anzahl, kriterien, texte };
  }
  if (f.art === 'reihenfolge' || f.art === 'zuordnen') {
    const o = f.optionen ?? [];
    const m = f.misch ?? o.map((_, i) => i);
    const treffer = o.map(() => 0);
    let ganz = 0;
    const punkte = new Map<number, number>();
    for (const a of f.antworten) {
      const w = a.wert as number[];
      let p = 0;
      if (f.art === 'reihenfolge') w.forEach((j, pos) => { if (m[j] === pos) { treffer[pos]++; p++; } });
      else w.forEach((kat, j) => { if (kat === f.loesung?.[m[j]]) { treffer[m[j]]++; p++; } });
      if (p === o.length) ganz++;
      punkte.set(a.wer, p);
    }
    const posten = o.map((text, i) => ({ text, kategorie: f.kategorien?.[f.loesung?.[i] ?? -1], anteil: anzahl ? treffer[i] / anzahl : 0 }));
    return { art: 'ordnen' as const, anzahl, posten, ganzRichtig: anzahl ? ganz / anzahl : undefined, punkte, handy: m.map((i) => o[i]) };
  }
  if (f.art === 'themen') {
    // wer zuerst kommt: nach Zeit der (letzten) Wahl, je Thema höchstens `plaetze`, der Rest wartet
    const o = f.optionen ?? [];
    const p = f.plaetze ?? 1;
    const themen = o.map((text) => ({ text, plaetze: p, wer: [] as number[], warte: [] as number[] }));
    for (const a of [...f.antworten].sort((x, y) => x.zeit.localeCompare(y.zeit) || x.wer - y.wer)) {
      const t = themen[a.wert as number];
      if (!t) continue;
      (t.wer.length < p ? t.wer : t.warte).push(a.wer);
    }
    return { art: 'themen' as const, anzahl, themen, frei: themen.reduce((s, t) => s + p - t.wer.length, 0) };
  }
  if (f.art === 'galerie') {
    return { art: 'galerie' as const, anzahl, karten: liste.map((a) => ({ g: (a.wert as { g?: string }).g, t: (a.wert as { t: string }).t, wer: a.wer })) };
  }
  if (f.art === 'umfrage' || f.art === 'quiz' || f.art === 'janein' || f.art === 'skala' || f.art === 'ampel') {
    const o = optionen(f);
    const z = o.map(() => 0);
    for (const a of liste) if (typeof a.wert === 'number' && z[a.wert] !== undefined) z[a.wert]++;
    const summe = z.reduce((x, y) => x + y, 0);
    const balken: Balken[] = o.map((text, i) => ({ text, zahl: z[i], anteil: summe ? z[i] / summe : 0, ...(f.art === 'quiz' ? { richtig: i === f.richtig } : {}) }));
    const schnitt = f.art === 'skala' && summe ? z.reduce((s, n, i) => s + n * (i + 1), 0) / summe : undefined;
    const richtigAnteil = f.art === 'quiz' && summe && f.richtig !== undefined ? z[f.richtig] / summe : undefined;
    return { art: 'balken' as const, anzahl, balken, schnitt, richtigAnteil };
  }
  if (f.art === 'wortwolke') {
    const m = new Map<string, { wort: string; zahl: number; wer: number[] }>();
    for (const a of liste) for (const w of (Array.isArray(a.wert) ? a.wert : []) as string[]) {
      const k = w.toLowerCase();
      const e = m.get(k) ?? { wort: w, zahl: 0, wer: [] };
      e.zahl++;
      e.wer.push(a.wer);
      m.set(k, e);
    }
    const alle = [...m.values()].sort((a, b) => b.zahl - a.zahl || a.wort.localeCompare(b.wort, 'de')).slice(0, 60);
    const max = alle[0]?.zahl ?? 1;
    // Größe 1–5 nach Häufigkeit, damit die Tafel feste Schriftgrößen nutzen kann
    const woerter: Wort[] = alle.map((w) => ({ ...w, groesse: max === 1 ? 2 : 1 + Math.round((4 * (w.zahl - 1)) / (max - 1)) }));
    return { art: 'woerter' as const, anzahl, woerter };
  }
  if (f.art === 'schaetzen') {
    const z = liste.map((a) => a.wert).filter((x): x is number => typeof x === 'number').sort((a, b) => a - b);
    const mitte = z.length ? (z.length % 2 ? z[(z.length - 1) / 2] : (z[z.length / 2 - 1] + z[z.length / 2]) / 2) : undefined;
    const naechste = f.richtig !== undefined && z.length ? Math.min(...z.map((x) => Math.abs(x - f.richtig!))) : undefined;
    return { art: 'zahlen' as const, anzahl, zahlen: z, min: z[0], max: z[z.length - 1], mitte, naechste };
  }
  return { art: 'texte' as const, anzahl, texte: liste.map((a) => ({ text: String(a.wert), wer: a.wer })) };
}

/** Eine Zeile für „Heute schon gefragt“ und den Verlauf. */
export function kurzErgebnis(raum: Pick<MitRaum, 'anonym'> & Partial<Pick<MitRaum, 'fragen' | 'namen'>>, f: MitFrage): string {
  const e = auswerten(raum, f, false);
  const n = `${e.anzahl} Antwort${e.anzahl === 1 ? '' : 'en'}`;
  if (e.art === 'lesen') {
    const alle = e.aufgaben.length * e.personen.length;
    return `${e.personen.length} dabei · ${e.fertig} fertig${alle ? ` · ${Math.round((100 * e.personen.reduce((s, p) => s + p.richtig, 0)) / alle)} % gelöst` : ''}`;
  }
  if (e.art === 'graph') return `${n} · ${e.getroffen} getroffen`;
  if (e.art === 'zufall') return `${n} · ${e.versuche} Versuche`;
  if (e.art === 'daten') return e.kennzahlen ? `${n} · Median ${zahlText(e.kennzahlen.median)}` : n;
  if (e.art === 'linie') {
    if (e.mitte === undefined) return n;
    const v = e.vMitte !== undefined ? ` (vorher ${Math.round(e.vMitte)} %)` : '';
    return `${n} · Zustimmung ${Math.round(e.mitte)} %${v}`;
  }
  if (e.art === 'fragenbox') return e.eintraege.length ? `${e.eintraege.length} Frage${e.eintraege.length === 1 ? '' : 'n'} · oben „${e.eintraege[0].text.slice(0, 40)}“` : n;
  if (e.art === 'feedback') return `${n} · ${e.kriterien.map((k) => (k.schnitt === undefined ? '–' : zahl(Math.round(k.schnitt * 10) / 10))).join(' / ')} von 4`;
  if (e.art === 'budget') return n + ' · ' + e.gesamt + ' Punkte';
  if (e.art === 'teilpunkte') return e.anzahl && f.aufgeloest ? n + ' · Ø ' + zahl(e.mittel) + ' / ' + e.maximum : n;
  if (e.art === 'ordnen') return e.ganzRichtig === undefined ? n : `${n} · ${Math.round(e.ganzRichtig * 100)} % ganz richtig`;
  if (e.art === 'themen') return `${n} · ${e.themen.filter((t) => t.wer.length).length} von ${e.themen.length} Themen vergeben`;
  if (e.art === 'galerie') return `${n} Ergebnis${e.anzahl === 1 ? '' : 'se'}`;
  if (e.art === 'balken' && f.art === 'ampel') return `${n} · ${e.balken.map((b) => `${b.zahl} ${b.text.toLowerCase()}`).join(', ')}`;
  if (e.art === 'balken') {
    if (e.schnitt !== undefined) return `${n} · Ø ${e.schnitt.toFixed(1).replace('.', ',')}`;
    if (e.richtigAnteil !== undefined) return `${n} · ${Math.round(e.richtigAnteil * 100)} % richtig`;
    const top = [...e.balken].sort((a, b) => b.zahl - a.zahl)[0];
    return top && top.zahl ? `${n} · meist „${top.text}“ (${top.zahl})` : n;
  }
  if (e.art === 'woerter') return e.woerter.length ? `${n} · ${e.woerter.slice(0, 3).map((w) => w.wort).join(', ')}` : n;
  if (e.art === 'zahlen') return e.mitte !== undefined ? `${n} · Mitte ${zahl(e.mitte)}` : n;
  return n;
}
export const zahl = (x: number) => x.toLocaleString('de-DE', { maximumFractionDigits: 2 });

/** Nach „Beenden“: Namen weg, außer bei Antworten, die die Lehrkraft ausgeblendet hat (zum Nachvollziehen). */
export function namenEntfernen(raum: MitRaum, nameVon: (platz: number) => string | undefined) {
  for (const f of raum.fragen) for (const a of f.antworten) {
    if (typeof a.wert === 'object' && 'datei' in a.wert) delete a.wert.datei;
    if (a.aus && a.platz >= 0) a.name = nameVon(a.platz);
    a.platz = -1;
  }
  raum.namen = [];
}

/** Gemerkte Fragen: gleiche Frage nicht doppelt, neueste vorn, höchstens 100. */
export function vorlageMerken(liste: MitVorlage[] | undefined, v: MitVorlage): MitVorlage[] {
  const gleich = (a: MitVorlage) => a.art === v.art && a.text === v.text && JSON.stringify(a.optionen ?? []) === JSON.stringify(v.optionen ?? []);
  return [v, ...(liste ?? []).filter((a) => !gleich(a))].slice(0, 100);
}

// Die Formatkontrolle steht in static/e/dateipruefung.js, damit Schülerseite und Lehrkraft-App dieselbe Logik nutzen.
// Grenzen: nur äußere Struktur (Signatur, Rahmen, Längen, Abschluss), kein Virenscanner, keine Bilddekodierung.

/** E272: Kategorien der Formate, gemeinsam für die Galerie und die Liste im Editor (CL-15). */
export const FORMAT_BEREICHE: { titel: string; farbe: string; arten: string[] }[] = [
  { titel: 'Meinungen & Stimmungsbilder', farbe: '#20776e', arten: ['umfrage','janein','skala','ampel','linie','budget'] },
  { titel: 'Wissen testen & spielerisch üben', farbe: '#425eae', arten: ['wettkampf','quiz','mehrfach','schaetzen','graph','zufall','duell','escape'] },
  { titel: 'Lesen & Schreiben', farbe: '#875993', arten: ['lesen','belege','luecken','fehler','werkstatt'] },
  { titel: 'Ordnen & Strukturieren', farbe: '#956223', arten: ['reihenfolge','zuordnen','karten','bildpunkt','mindmap'] },
  { titel: 'Ideen sammeln & diskutieren', farbe: '#a44d53', arten: ['wortwolke','daten','frei','fragen','argumente','tps','interview','infogap','rollen'] },
  { titel: 'Zusammenarbeit & Feedback', farbe: '#477443', arten: ['galerie','themen','peer','feedback'] }
];
