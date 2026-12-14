// Leserennen im Baukasten bearbeiten (LeseBaukasten.svelte): offener Entwurf, Prüfung, Umwandlung von und zu der Text-Schreibweise.
// Der Datenvertrag bleibt MitRunde.lesetext + LeseAufgabe[] (typen.ts); der Entwurf darf unvollständig sein und geht nie durch den
// Text-Parser, damit nichts abgeschnitten oder normalisiert wird, was die Lehrkraft gerade tippt. Der Parser (rundeAusText) wird nur
// beim Wechsel zum Textmodus benutzt, und zwar als Gegenprobe: was nicht verlustfrei zurückkommt, stoppt den Wechsel mit Fehlerstelle.
import type { LeseAufgabe } from './typen.ts';
import { rundeAusText, rundeAlsText, MAX_AUFGABEN, MAX_LESETEXT, WFN } from './wettkampf.ts';

export const MAX_FRAGE = 300; // Zeichen je Aufgabentext (wettkampf.ts: sauber(…, 300))
export const MAX_OPTION = 120; // Zeichen je Antwort
export const MAX_WORT = 40; // Zeichen je Lösungsvariante
export const MIN_OPTIONEN = 2;
export const MAX_OPTIONEN = 6;
export const MAX_WOERTER = 5;
export { MAX_AUFGABEN, MAX_LESETEXT };

export type LeseArt = LeseAufgabe['art'];
export const ART_NAME: Record<LeseArt, string> = { auswahl: 'Auswahl', wfn: 'Wahr/falsch/nicht im Text', wort: 'Wort im Text' };
export const ARTEN: LeseArt[] = ['auswahl', 'wfn', 'wort'];

/** Offene Aufgabe im Baukasten. Alle Felder bleiben beim Wechsel der Art erhalten, damit keine Eingabe verloren geht. */
export interface LeseEntwurf {
  id: number;
  art: LeseArt;
  text: string;
  optionen: string[];
  richtig: number; // Index der richtigen Antwort (Auswahl) oder von WFN; -1 = noch nicht gewählt
  woerter: string[];
  extra?: Record<string, unknown>; // unbekannte Felder einer alten Aufgabe, bleiben beim Speichern erhalten
}

let zaehler = 0;
const neueId = () => ++zaehler;

export function neueAufgabe(art: LeseArt): LeseEntwurf {
  return { id: neueId(), art, text: '', optionen: ['', '', ''], richtig: -1, woerter: [''] };
}

export function entwurfAusAufgabe(a: LeseAufgabe): LeseEntwurf {
  const { art, text, optionen, richtig, woerter, ...extra } = a as LeseAufgabe & Record<string, unknown>;
  return {
    id: neueId(), art, text: text ?? '', optionen: optionen ? [...optionen] : ['', ''], richtig: richtig ?? -1, woerter: woerter ? [...woerter] : [''],
    ...(Object.keys(extra).length ? { extra: kopie(extra) } : {}),
  };
}

/** Tiefe Kopie, die auch mit Svelte-$state-Proxys umgehen kann (structuredClone kann das nicht). */
const kopie = <T>(x: T): T => JSON.parse(JSON.stringify(x));

/** Wie der Parser: Ränder weg, Leerraum zusammenfassen. Bei Text aus dem Parser ändert das nichts. */
const norm = (t: string) => t.trim().replace(/\s+/g, ' ');

/** Entwurf in eine Aufgabe des Datenvertrags. Nur sinnvoll, wenn prüfeAufgabe keinen Fehler meldet. Arrays sind eigene Kopien. */
export function aufgabeAusEntwurf(e: LeseEntwurf): LeseAufgabe {
  const extra = e.extra ? kopie(e.extra) : {};
  if (e.art === 'auswahl') return { ...extra, art: 'auswahl', text: norm(e.text), optionen: e.optionen.map(norm), richtig: e.richtig };
  if (e.art === 'wfn') return { ...extra, art: 'wfn', text: norm(e.text), richtig: e.richtig };
  return { ...extra, art: 'wort', text: norm(e.text), woerter: e.woerter.map(norm) };
}

export function doppeln(liste: LeseEntwurf[], i: number): LeseEntwurf[] {
  const q = liste[i];
  if (!q || liste.length >= MAX_AUFGABEN) return liste;
  const dup: LeseEntwurf = { ...q, id: neueId(), optionen: [...q.optionen], woerter: [...q.woerter], ...(q.extra ? { extra: kopie(q.extra) } : {}) };
  return [...liste.slice(0, i + 1), dup, ...liste.slice(i + 1)];
}

export function verschieben<T>(liste: T[], von: number, nach: number): T[] {
  if (von === nach || von < 0 || nach < 0 || von >= liste.length || nach >= liste.length) return liste;
  const neu = [...liste];
  const [x] = neu.splice(von, 1);
  neu.splice(nach, 0, x);
  return neu;
}

/** Absätze für die Vorschau: getrennt durch echte Leerzeilen (auch mit Leerzeichen darin). Die Nummern sind nur Darstellung. */
export function absaetze(lesetext: string): string[] {
  return lesetext.replace(/\r/g, '').split(/\n[ \t]*\n/).map((x) => x.trim()).filter(Boolean);
}
export const woerterZahl = (t: string) => t.split(/\s+/).filter(Boolean).length;

const WFN_WOERTER = ['wahr', 'richtig', 'true', 'falsch', 'false', 'nicht im text', 'not given', 'not in the text', 'nicht gegeben'];
const zeileSauber = (z: string) => z.replace(/\*\*/g, '').replace(/^\s*(?:\d+[.)]\s*)?/, '').trim();
const buchstabe = (i: number) => String.fromCharCode(65 + i);
const zahl = (n: number) => n.toLocaleString('de-DE');

export interface AufgabePruefung { fehler: string[]; hinweise: string[] }
/** Fehler: so kann die Aufgabe nicht gespeichert werden. Hinweise: gespeichert wäre sie gültig, aber der Textmodus kann sie nicht darstellen. */
export function pruefeAufgabe(e: LeseEntwurf): AufgabePruefung {
  const fehler: string[] = [];
  const hinweise: string[] = [];
  const text = norm(e.text);
  if (!text) fehler.push('Aufgabentext fehlt.');
  else if (text.length > MAX_FRAGE) fehler.push(`Aufgabentext ist ${text.length} Zeichen lang, höchstens ${MAX_FRAGE}.`);
  if (/^!/.test(text)) hinweise.push('Der Aufgabentext beginnt mit „!“, das liest der Textmodus als Risiko-Frage.');
  const stern = (t: string) => t.includes('**');
  if (stern(e.text)) hinweise.push('„**“ im Aufgabentext entfernt der Textmodus.');
  if (e.art === 'auswahl') {
    const o = e.optionen.map(norm);
    if (o.length < MIN_OPTIONEN) fehler.push(`Mindestens ${MIN_OPTIONEN} Antworten nötig.`);
    if (o.length > MAX_OPTIONEN) fehler.push(`Höchstens ${MAX_OPTIONEN} Antworten (jetzt ${o.length}).`);
    o.forEach((t, i) => {
      if (!t) fehler.push(`Antwort ${buchstabe(i)} fehlt.`);
      else if (t.length > MAX_OPTION) fehler.push(`Antwort ${buchstabe(i)} ist ${t.length} Zeichen lang, höchstens ${MAX_OPTION}.`);
      const frueher = t ? o.indexOf(t) : i;
      if (t && frueher < i) fehler.push(`Antwort ${buchstabe(i)} ist gleich wie Antwort ${buchstabe(frueher)}.`);
      if (stern(e.optionen[i])) hinweise.push(`„**“ in Antwort ${buchstabe(i)} entfernt der Textmodus.`);
    });
    if (!Number.isInteger(e.richtig) || e.richtig < 0 || e.richtig >= o.length) fehler.push('Eine richtige Antwort markieren.');
  } else if (e.art === 'wfn') {
    if (![0, 1, 2].includes(e.richtig)) fehler.push(`Wähle die richtige Lösung: ${WFN.join(', ')}.`);
  } else {
    const w = e.woerter.map(norm);
    if (!w.length) fehler.push('Mindestens ein Lösungswort nötig.');
    if (w.length > MAX_WOERTER) fehler.push(`Höchstens ${MAX_WOERTER} Lösungsvarianten (jetzt ${w.length}).`);
    w.forEach((t, i) => {
      if (!t) fehler.push(`Lösungsvariante ${i + 1} fehlt.`);
      else if (t.length > MAX_WORT) fehler.push(`Lösungsvariante ${i + 1} ist ${t.length} Zeichen lang, höchstens ${MAX_WORT}.`);
      const frueher = t ? w.indexOf(t) : i;
      if (t && frueher < i) fehler.push(`Lösungsvariante ${i + 1} ist gleich wie Variante ${frueher + 1}.`);
      if (t.includes('|')) hinweise.push(`Variante ${i + 1} enthält „|“, im Textmodus trennt das Varianten.`);
      if (stern(e.woerter[i])) hinweise.push(`„**“ in Variante ${i + 1} entfernt der Textmodus.`);
    });
    if (w.length === 1 && WFN_WOERTER.includes(w[0].toLowerCase())) hinweise.push(`Das einzige Lösungswort „${w[0]}“ liest der Textmodus als Wahr/falsch-Aufgabe. Eine zweite Variante löst das.`);
  }
  return { fehler, hinweise };
}

export interface LesePruefung {
  lesetext: string[]; // Fehler im Lesetext (blockieren Speichern)
  lesetextHinweise: string[]; // nur Textmodus
  aufgaben: AufgabePruefung[];
  gesamt: string[]; // Fehler der Runde
  gueltig: boolean; // Speichern möglich
  textfaehig: boolean; // gültig und im Textmodus darstellbar
}
export function pruefeEntwurf(lesetext: string, aufgaben: LeseEntwurf[]): LesePruefung {
  const lt: string[] = [];
  const hinweise: string[] = [];
  const roh = lesetext.replace(/\r/g, '');
  if (!roh.trim()) lt.push('Lesetext fehlt.');
  else if (roh.length > MAX_LESETEXT) lt.push(`Der Lesetext ist ${zahl(roh.length)} Zeichen lang, höchstens ${zahl(MAX_LESETEXT)}.`);
  roh.split('\n').forEach((zeile, i) => {
    if (/^```/.test(zeile.trim())) hinweise.push(`Zeile ${i + 1} beginnt mit drei Backticks, solche Zeilen überspringt der Textmodus.`);
    else if (zeileSauber(zeile).startsWith('?')) hinweise.push(`Zeile ${i + 1} beginnt mit „?“, der Textmodus liest sie als Beginn einer Aufgabe. Ein Wort davor löst das.`);
  });
  const gesamt: string[] = [];
  if (!aufgaben.length) gesamt.push('Noch keine Aufgabe.');
  if (aufgaben.length > MAX_AUFGABEN) gesamt.push(`Höchstens ${MAX_AUFGABEN} Aufgaben (jetzt ${aufgaben.length}).`);
  const pa = aufgaben.map(pruefeAufgabe);
  const gueltig = !lt.length && !gesamt.length && pa.every((p) => !p.fehler.length);
  return { lesetext: lt, lesetextHinweise: hinweise, aufgaben: pa, gesamt, gueltig, textfaehig: gueltig && !hinweise.length && pa.every((p) => !p.hinweise.length) };
}

/** Wortlaut des Lesetexts, wie ihn der Textmodus kennt (ohne \r, Ränder weg, höchstens eine Leerzeile). */
const lesetextNormal = (t: string) => t.replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();
const sortiert = (x: unknown): unknown => Array.isArray(x) ? x.map(sortiert) : x && typeof x === 'object'
  ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, sortiert(v)])) : x;
const gleich = (a: unknown, b: unknown) => JSON.stringify(sortiert(a)) === JSON.stringify(sortiert(b));

/** Meldungen mit Fehlerstelle, wenn der Entwurf nicht gespeichert oder nicht als Text gezeigt werden kann. */
function meldungen(p: LesePruefung, nurText: boolean): string[] {
  const m = [...p.lesetext.map((x) => `Lesetext: ${x}`), ...p.gesamt];
  p.aufgaben.forEach((a, i) => m.push(...a.fehler.map((x) => `Aufgabe ${i + 1}: ${x}`)));
  if (nurText) {
    m.push(...p.lesetextHinweise.map((x) => `Lesetext: ${x}`));
    p.aufgaben.forEach((a, i) => m.push(...a.hinweise.map((x) => `Aufgabe ${i + 1}: ${x}`)));
  }
  return m;
}

/** Entwurf als Text für den Textmodus. Stoppt mit Fehlerstellen, wenn etwas fehlt oder im Text nicht darstellbar ist.
 *  Gegenprobe: Der erzeugte Text wird mit dem echten Parser gelesen und muss dasselbe ergeben wie der Entwurf. */
export function entwurfAlsText(titel: string, lesetext: string, aufgaben: LeseEntwurf[]): { text: string; fehler: string[] } {
  if (!lesetext.trim() && !aufgaben.length) return { text: '', fehler: [] }; // leerer Entwurf: nichts zu verlieren, Textmodus von Anfang an
  const p = pruefeEntwurf(lesetext, aufgaben);
  const vorab = meldungen(p, true);
  if (vorab.length) return { text: '', fehler: vorab };
  const auf = aufgaben.map(aufgabeAusEntwurf);
  let text = rundeAlsText({ art: 'lesen', folien: [], lesetext, aufgaben: auf });
  // Eine Zeile „# …“ im Lesetext hielte der Parser für den Titel. Eine eigene Titelzeile davor schützt sie.
  if (lesetext.replace(/\r/g, '').split('\n').some((z) => /^#\s+/.test(z.trim()))) text = `# ${norm(titel) || 'Leserennen'}\n${text}`;
  const e = rundeAusText(text, 'lesen');
  const fehler: string[] = [];
  if (e.fehler.length) fehler.push(...e.fehler);
  if (lesetextNormal(e.lesetext ?? '') !== lesetextNormal(lesetext)) fehler.push('Lesetext: Der Textmodus würde ihn verändern.');
  if (e.aufgaben.length !== auf.length) fehler.push(`Der Textmodus liest ${e.aufgaben.length} statt ${auf.length} Aufgaben.`);
  else auf.forEach((a, i) => { if (!gleich(a, { ...(aufgaben[i].extra ?? {}), ...e.aufgaben[i] })) fehler.push(`Aufgabe ${i + 1}: Der Textmodus würde sie verändern.`); });
  return fehler.length ? { text: '', fehler: fehler.map((x) => `${x} Der Wechsel wurde gestoppt, nichts geht verloren.`) } : { text, fehler: [] };
}

/** Grenzen, die der Parser still durch Abschneiden löst. Im Text sind sie ein Fehler mit Zeilennummer. */
export function textGrenzen(text: string): string[] {
  const f: string[] = [];
  const zeilen = text.replace(/\r/g, '').split('\n');
  const vor: string[] = [];
  let block: { zeile: number; laenge: number; woerter: Set<string> } | undefined;
  const abschluss = () => {
    if (block && block.laenge > MAX_FRAGE) f.push(`Zeile ${block.zeile}: Der Aufgabentext ist ${block.laenge} Zeichen lang, höchstens ${MAX_FRAGE}.`);
    if (block && block.woerter.size > MAX_WOERTER) f.push(`Zeile ${block.zeile}: Höchstens ${MAX_WOERTER} Lösungsvarianten (jetzt ${block.woerter.size}).`);
  };
  const laenge = (t: string) => norm(t).length;
  zeilen.forEach((roh, i) => {
    if (/^```/.test(roh.trim())) return;
    const z = zeileSauber(roh);
    if (z.startsWith('?')) { abschluss(); block = { zeile: i + 1, laenge: laenge(z.slice(/^\?!/.test(z) ? 2 : 1)), woerter: new Set() }; return; }
    if (!block) { if (!/^#\s+/.test(roh.trim())) vor.push(roh); return; }
    if (/^[+✓-]|^[–•✗]/.test(z)) { if (laenge(z.slice(1)) > MAX_OPTION) f.push(`Zeile ${i + 1}: Die Antwort ist ${laenge(z.slice(1))} Zeichen lang, höchstens ${MAX_OPTION}.`); }
    else if (z.startsWith('=')) {
      for (const w of z.slice(1).split('|').map(norm).filter(Boolean)) {
        if (w.length > MAX_WORT) f.push(`Zeile ${i + 1}: Die Lösungsvariante „${w.slice(0, 20)}…“ ist ${w.length} Zeichen lang, höchstens ${MAX_WORT}.`);
        block.woerter.add(w);
      }
    } else if (z) block.laenge += 1 + laenge(z);
  });
  abschluss();
  const l = vor.join('\n').trim().length;
  if (l > MAX_LESETEXT) f.unshift(`Der Lesetext ist ${zahl(l)} Zeichen lang, höchstens ${zahl(MAX_LESETEXT)}.`);
  return f;
}

/** Text aus dem Textmodus in einen Entwurf. Bei Fehlern kommt nichts zurück, die Fehlerstellen stehen in `fehler`. */
export function entwurfAusText(text: string): { lesetext: string; aufgaben: LeseEntwurf[]; fehler: string[] } {
  const e = rundeAusText(text, 'lesen');
  const fehler = [...e.fehler, ...textGrenzen(text)];
  if (fehler.length) return { lesetext: '', aufgaben: [], fehler };
  return { lesetext: e.lesetext ?? '', aufgaben: e.aufgaben.map(entwurfAusAufgabe), fehler };
}

/** Kann dieses Leserennen im Baukasten geöffnet werden? Sonst bleibt es im Textmodus (verlustfrei, wie bisher). */
export function baukastenGeeignet(lesetext: string | undefined, aufgaben: LeseAufgabe[] | undefined): boolean {
  if (!lesetext?.trim() || !aufgaben?.length) return false;
  return pruefeEntwurf(lesetext, aufgaben.map(entwurfAusAufgabe)).gueltig;
}

export const BEISPIEL_TEXT = `Last summer, Mia did a three-week work placement at a small bike shop in Leeds.

On her first day, the owner showed her around the workshop and explained the safety rules. Mia expected to watch, but she soon repaired her first flat tyre.

The hardest part was talking to customers. At first she spoke too fast, so a regular customer asked her to repeat everything. By the end of the second week she felt much more confident.

After the placement, Mia wrote a short report for school. She learned that good teamwork and clear communication are as important as technical skills.`;
export const BEISPIEL_AUFGABEN: LeseAufgabe[] = [
  { art: 'auswahl', text: 'Where did Mia do her work placement?', optionen: ['at a bike shop in Leeds', 'at a hotel in London', 'at a school in Leeds'], richtig: 0 },
  { art: 'wfn', text: 'The shop owner paid Mia a high salary.', richtig: 2 },
  { art: 'wort', text: 'Find a word in the text that means "sure of yourself".', woerter: ['confident'] },
];
