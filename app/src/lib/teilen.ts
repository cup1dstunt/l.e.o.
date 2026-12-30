// Aktivitäten als Datei teilen (E241): Quiz, Leserennen und Fragenfolgen aus „Meine Sammlung“ als versionierte JSON-Datei,
// die eine Kollegin in ihrer eigenen L.E.O.-Sammlung öffnet. Ohne Cloud, ohne Link, ohne laufende Stunde.
//
// Grundsatz: Es gibt EINE Positivliste je Format (Felder je Art). Export und Import laufen durch dieselbe Prüfung. Beim Export
// wird ein neues Objekt nur aus erlaubten Inhaltsfeldern gebaut, beim Import ebenso aus der Datei. Alles andere (auch Felder,
// die jemand in Unterobjekte schmuggelt) kommt nicht in die Ausgabe und wird gemeldet. Matrix und Grenzen: docs/TEILEN.md.
// Reine Funktionen, ohne Browser und ohne Speicher testbar (tests/teilen.test.ts). Es werden keine Ressourcen geladen.
import { graphWerte, ZUFALL, WUERFE } from '../../static/e/mathe.js';
import type { LeseAufgabe, MitArt, MitRunde, MitVorlage } from './typen.ts';
import { MAX_FOLIEN, MAX_AUFGABEN, MAX_LESETEXT } from './wettkampf.ts';
import { MAX_LUECKEN } from './mitmachen.ts';
import { frageGueltig } from './mitvorbereiten.ts';

export const FORMAT = 'leo-aktivitaeten';
export const VERSION = 1;
export const MAX_DATEI_BYTES = 4 * 1024 * 1024; // gesamte Datei
export const MAX_AKTIVITAETEN = 50;
export const MAX_TIEFE = 8; // Verschachtelung der JSON-Struktur (Umschlag → Aktivität → Frage → Liste → Wert = 5, mit Reserve)
export const MAX_KNOTEN = 100000;
export const MAX_BILD = 50000; // Zeichen je eingebettetem JPEG, wie in der Vorbereitung (frageGueltig)

export type Format = 'quiz' | 'lesen' | 'folge';
export interface Aktivitaet {
  id: string; // nur innerhalb der Datei gültig, beim Import werden neue vergeben
  art: Format;
  titel: string;
  fach?: string;
  folien: MitVorlage[];
  lesetext?: string;
  aufgaben?: LeseAufgabe[];
  sek?: number;
  tempo?: boolean;
  knapp?: boolean;
  etappen?: boolean;
  lesezeit?: number;
  team?: number;
  stufen?: { name: string; faktor: number }[];
}
export interface Umschlag { format: typeof FORMAT; version: number; aktivitaeten: Aktivitaet[] }
export interface Auslassung { aktivitaet: string; was: string }

/** Erlaubte Zusatzfelder je Art einer Frage (Text und Art gehören immer dazu). */
const FELDER: Record<string, string[]> = {
  umfrage: ['optionen'], janein: [], skala: [], quiz: ['optionen', 'richtig'], schaetzen: ['richtig'], reihenfolge: ['optionen'],
  zuordnen: ['optionen', 'kategorien', 'loesung'], wortwolke: ['max'], frei: [], fragen: [], galerie: ['abgabe'], ampel: [], linie: [],
  feedback: ['optionen'], themen: ['optionen', 'plaetze'], bildpunkt: ['bild'], mindmap: ['optionen'],
  escape: ['optionen', 'antwortenSoll', 'tipps'], duell: ['optionen', 'antwortenSoll'],
  tps: ['optionen'], interview: ['optionen'], peer: ['optionen'], werkstatt: ['optionen'],
  belege: ['optionen', 'loesung'], fehler: ['optionen', 'korrekturen'], argumente: [], karten: ['optionen', 'kategorien'],
  mehrfach: ['optionen', 'loesung'], budget: ['optionen', 'budget'], luecken: ['luecken'],
  infogap: ['karten', 'aufloesung'], rollen: ['karten', 'aufloesung', 'vorbereitung', 'telefon', 'wendung', 'wendungAn', 'nachfass', 'nachfassSprache'], graph: ['graph'], zufall: ['zufall'], daten: []
};
/** Arten im Quiz-Wettkampf (E219) und die Zusatzfelder, die nur dort gelten. */
const QUIZ_ARTEN = ['quiz', 'schaetzen', 'reihenfolge', 'zuordnen', 'frei'];
const QUIZ_EXTRA = ['sek', 'stufe', 'risiko', 'toleranz', 'muster'];
/** Laufzeit-Felder, die nie zum Inhalt gehören und ohne Meldung wegfallen (werden beim Spiel neu gebildet). */
const LAUFZEIT = ['misch', 'wk'];
/** Inhalt der Sammlungseinträge, der nie mitgeht, und wie er gemeldet wird. */
const NUTZUNG: Record<string, string> = {
  id: '', erstellt: 'Zeitstempel (erstellt, geändert)', geaendert: 'Zeitstempel (erstellt, geändert)',
  gelaufen: 'Einsatzverlauf (Datum, Klasse, Ergebnis)',
  // Persönliche Markierungen der Sammlung (E244): bleiben bei der Lehrkraft, nie in der Datei, nie aus einer Datei
  favorit: 'persönliche Markierung „Favorit“', schlagwoerter: 'persönliche Schlagwörter'
};

export const ARTEN_NAME: Record<Format, string> = { quiz: 'Quiz', lesen: 'Leserennen', folge: 'Fragenfolge' };

// ───────────────────────── Prüfung ─────────────────────────

class Ctx {
  fehler: string[] = [];
  ignoriert: string[] = [];
  melde(wo: string, was: string) { if (this.fehler.length < 30) this.fehler.push(`${wo}: ${was}`); }
}
const steuer = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;
const objekt = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);

function text(c: Ctx, wo: string, name: string, v: unknown, max: number, opt = false): string | undefined {
  if (v === undefined || v === null) { if (!opt) c.melde(wo, `${name} fehlt.`); return undefined; }
  if (typeof v !== 'string') { c.melde(wo, `${name} ist kein Text.`); return undefined; }
  const t = v.trim();
  if (steuer.test(t)) { c.melde(wo, `${name} enthält Steuerzeichen.`); return undefined; }
  if (!t) { if (!opt) c.melde(wo, `${name} ist leer.`); return opt ? undefined : undefined; }
  if (t.length > max) { c.melde(wo, `${name} ist zu lang (höchstens ${max} Zeichen).`); return undefined; }
  return t;
}
function ganz(c: Ctx, wo: string, name: string, v: unknown, min: number, max: number, opt = true): number | undefined {
  if (v === undefined || v === null) { if (!opt) c.melde(wo, `${name} fehlt.`); return undefined; }
  if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) { c.melde(wo, `${name} muss eine ganze Zahl von ${min} bis ${max} sein.`); return undefined; }
  return v;
}
function liste(c: Ctx, wo: string, name: string, v: unknown, min: number, max: number, laenge: number, leerErlaubt = false): string[] | undefined {
  if (!Array.isArray(v)) { c.melde(wo, `${name} fehlt oder ist keine Liste.`); return undefined; }
  if (v.length < min || v.length > max) { c.melde(wo, `${name}: ${min === max ? min : `${min} bis ${max}`} Einträge nötig (jetzt ${v.length}).`); return undefined; }
  const aus: string[] = [];
  for (let i = 0; i < v.length; i++) {
    const x = v[i];
    if (typeof x !== 'string' || steuer.test(x)) { c.melde(wo, `${name} ${i + 1} ist kein gültiger Text.`); return undefined; }
    const t = x.trim();
    if ((!t && !leerErlaubt) || t.length > laenge) { c.melde(wo, `${name} ${i + 1} ist leer oder zu lang (höchstens ${laenge} Zeichen).`); return undefined; }
    aus.push(t);
  }
  return aus;
}
/** Unbekannte Felder melden, nichts davon übernehmen. */
function uebrige(c: Ctx, wo: string, o: Record<string, unknown>, erlaubt: string[], still: string[] = []) {
  for (const k of Object.keys(o)) if (!erlaubt.includes(k) && !still.includes(k)) c.ignoriert.push(`${wo}: Feld „${k.slice(0, 40)}“`);
}
const jpeg = /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/;

/** Eine Frage. `quiz`: Frage gehört zu einem Quiz-Wettkampf (zusätzlich Zeit, Level, Risiko, Musterlösungen). */
function frage(c: Ctx, roh: unknown, wo: string, quiz: boolean): MitVorlage | undefined {
  if (!objekt(roh)) { c.melde(wo, 'ist keine Frage.'); return undefined; }
  const art = roh.art;
  if (typeof art !== 'string' || !(art in FELDER)) { c.melde(wo, `unbekannte Art „${String(art).slice(0, 30)}“.`); return undefined; }
  if (quiz && !QUIZ_ARTEN.includes(art)) { c.melde(wo, `„${art}“ gibt es im Quiz nicht (nur Auswahl, Wahr/falsch, Schätzen, Reihenfolge, Zuordnen, Freitext).`); return undefined; }
  const erlaubt = ['art', 'text', ...FELDER[art], ...(quiz ? QUIZ_EXTRA : [])];
  uebrige(c, wo, roh, erlaubt, [...LAUFZEIT, ...(art === 'linie' ? ['vorher'] : []), 'teams']);
  if ('vorher' in roh && art === 'linie') c.ignoriert.push(`${wo}: Bezug auf eine Vorher-Frage (nur in einer laufenden Stunde gültig)`);
  if ('teams' in roh) c.ignoriert.push(`${wo}: Teameinteilung (Personen)`);
  const n0 = c.fehler.length;
  const t = text(c, wo, 'Der Fragetext', roh.text, 300);
  const v: MitVorlage = { art: art as MitArt, text: t ?? '' };
  const f = FELDER[art];
  let o: string[] | undefined;
  if (f.includes('optionen')) {
    const grenze = art === 'quiz' ? [2, 6] : art === 'reihenfolge' ? [3, 8] : art === 'zuordnen' ? [2, 10] : art === 'themen' ? [2, 20]
      : art === 'feedback' ? [0, 5] : art === 'mehrfach' ? [3, 6] : art === 'budget' ? [2, 6] : art === 'umfrage' ? [2, 6] : art === 'mindmap' ? [2, 6]
      : art === 'tps' ? [3, 3] : art === 'werkstatt' ? [2, 2] : ['interview', 'peer'].includes(art) ? [1, 4] : [2, 8];
    o = liste(c, wo, 'Antwort', roh.optionen, grenze[0], grenze[1], 120);
    if (o) {
      if (['quiz', 'umfrage', 'reihenfolge', 'zuordnen', 'mehrfach', 'budget', 'themen', 'mindmap'].includes(art) && new Set(o.map((x) => x.toLowerCase())).size !== o.length) c.melde(wo, 'Antworten sind doppelt.');
      v.optionen = o;
    }
  }
  if (f.includes('richtig')) {
    if (art === 'quiz') { const r = ganz(c, wo, 'Die richtige Antwort', roh.richtig, 0, (o?.length ?? 1) - 1, false); if (r !== undefined) v.richtig = r; }
    else if (typeof roh.richtig === 'number' && Number.isFinite(roh.richtig) && Math.abs(roh.richtig) <= 1e15) v.richtig = roh.richtig;
    else c.melde(wo, 'Die gesuchte Zahl fehlt.');
  }
  if (art === 'zufall') {
    const z = objekt(roh.zufall) ? roh.zufall : undefined;
    if (z && typeof z.typ === 'string' && Object.hasOwn(ZUFALL, z.typ) && WUERFE.includes(z.wuerfe as number)) v.zufall = { typ: z.typ as 'muenze' | 'wuerfel' | 'summe', wuerfe: z.wuerfe as number };
    else c.melde(wo, 'Versuch oder Anzahl fehlt.');
  }
  if (art === 'graph') {
    const g = objekt(roh.graph) ? roh.graph : undefined;
    if (g && graphWerte(g.typ, g.ziel) && !(g.typ === 'parabel' && (g.ziel as number[])[0] === 0)) v.graph = { typ: g.typ as 'gerade' | 'parabel', ziel: [...(g.ziel as number[])], ...(g.blind === true ? { blind: true } : {}) };
    else c.melde(wo, 'Der Zielgraph fehlt oder ist ungültig.');
  }
  if (art === 'wortwolke') { const m = ganz(c, wo, 'Wörter je Person', roh.max, 1, 3); if (m !== undefined) v.max = m; }
  if (art === 'themen') { const p = ganz(c, wo, 'Plätze je Thema', roh.plaetze, 1, 5, false); if (p !== undefined) v.plaetze = p; }
  if (art === 'budget') { if (roh.budget === 3 || roh.budget === 5 || roh.budget === 10) v.budget = roh.budget; else c.melde(wo, 'Punktebudget: 3, 5 oder 10.'); }
  if (art === 'galerie' && roh.abgabe !== undefined) { if (roh.abgabe === 'text' || roh.abgabe === 'beides' || roh.abgabe === 'datei') v.abgabe = roh.abgabe; else c.melde(wo, 'Abgabeart: text, beides oder datei.'); }
  if (f.includes('kategorien')) {
    const k = liste(c, wo, 'Kategorie', roh.kategorien, 2, 5, 40);
    if (k) { if (new Set(k.map((x) => x.toLowerCase())).size !== k.length) c.melde(wo, 'Kategorien sind doppelt.'); v.kategorien = k; }
  }
  if (art === 'zuordnen' && o && v.kategorien) {
    const l = roh.loesung;
    if (!Array.isArray(l) || l.length !== o.length || l.some((i) => !Number.isInteger(i) || i < 0 || i >= v.kategorien!.length)) c.melde(wo, 'Die Zuordnung passt nicht zu den Begriffen und Kategorien.');
    else v.loesung = l as number[];
  }
  if ((art === 'belege' || art === 'mehrfach') && o) {
    const l = roh.loesung;
    if (!Array.isArray(l) || new Set(l).size !== l.length || l.some((i) => !Number.isInteger(i) || i < 0 || i >= o!.length)) c.melde(wo, 'Die Lösungsmarkierung passt nicht zu den Antworten.');
    else if (art === 'mehrfach' && (l.length < 2 || l.length >= o.length)) c.melde(wo, 'Mindestens zwei richtige Antworten und mindestens eine falsche.');
    else v.loesung = [...(l as number[])].sort((a, b) => a - b);
  }
  if (art === 'bildpunkt') {
    if (typeof roh.bild !== 'string' || roh.bild.length > MAX_BILD || !jpeg.test(roh.bild)) c.melde(wo, 'Das Bild fehlt oder ist kein eingebettetes JPEG bis 50 000 Zeichen.');
    else v.bild = roh.bild;
  }
  if (art === 'escape' || art === 'duell') {
    const a = liste(c, wo, 'Lösung', roh.antwortenSoll, o?.length ?? 2, o?.length ?? 8, 250);
    if (a && a.some((x) => x.split('|').length > 4 || x.split('|').some((s) => !s.trim() || s.trim().length > 60))) c.melde(wo, 'Lösungen: bis zu vier Varianten mit | und je höchstens 60 Zeichen.');
    else if (a) v.antwortenSoll = a;
  }
  if (art === 'escape') {
    const tp = liste(c, wo, 'Tipp', roh.tipps, o?.length ?? 0, o?.length ?? 8, 120, true);
    if (tp) v.tipps = tp;
  }
  if (art === 'fehler') {
    const k = liste(c, wo, 'Korrektur', roh.korrekturen, o?.length ?? 2, o?.length ?? 8, 120, true);
    if (k && o) { if (!k.some(Boolean)) c.melde(wo, 'Mindestens ein Satz braucht eine Korrektur.'); else v.korrekturen = k; }
  }
  if (art === 'luecken') {
    const n = (v.text.match(/___/g) ?? []).length;
    const l = liste(c, wo, 'Lösung', roh.luecken, n, n, 250);
    if (!n || n > MAX_LUECKEN) c.melde(wo, `Lückentext mit 1 bis ${MAX_LUECKEN} Lücken (___).`);
    else if (l && l.some((x) => x.split('|').some((s) => !s.trim() || s.trim().length > 60))) c.melde(wo, 'Lückenlösungen: Varianten mit | und je höchstens 60 Zeichen.');
    else if (l) v.luecken = l;
  }
  if (art === 'infogap' || art === 'rollen') {
    const k = roh.karten;
    const zeichen = (x: unknown, max: number) => x === undefined || (typeof x === 'string' && x.length <= max);
    if (!Array.isArray(k) || k.length < 2 || k.length > (art === 'rollen' ? 4 : 2) || !k.every((x) => objekt(x) && typeof x.name === 'string' && typeof x.text === 'string' && zeichen(x.ziel, 300) && (x.punkte === undefined || (Array.isArray(x.punkte) && x.punkte.every((p) => typeof p === 'string'))))) c.melde(wo, 'Die Karten sind unvollständig.');
    else if (!zeichen(roh.aufloesung, 600)) c.melde(wo, 'Die Auflösung ist zu lang.');
    else {
      const karten = (k as Record<string, any>[]).map((x) => ({ name: x.name, text: x.text, ...(x.ziel ? { ziel: x.ziel } : {}), ...(typeof x.redemittel === 'string' ? { redemittel: x.redemittel } : {}), ...(x.punkte ? { punkte: x.punkte } : {}), ...(x.beobachter === true ? { beobachter: true } : {}) }));
      const g = frageGueltig({ art, text: v.text, karten, ...(typeof roh.aufloesung === 'string' ? { aufloesung: roh.aufloesung } : {}),
        ...(typeof roh.vorbereitung === 'number' ? { vorbereitung: roh.vorbereitung } : {}), ...(roh.telefon === true ? { telefon: true } : {}),
        ...(typeof roh.nachfass === 'string' ? { nachfass: roh.nachfass } : {}), ...(roh.nachfassSprache === true ? { nachfassSprache: true } : {}),
        ...(typeof roh.wendung === 'string' ? { wendung: roh.wendung } : {}), ...(typeof roh.wendungAn === 'number' ? { wendungAn: roh.wendungAn } : {}) });
      if (typeof g === 'string') c.melde(wo, g);
      else Object.assign(v, g);
    }
  }
  if (quiz) {
    const sek = ganz(c, wo, 'Zeit', roh.sek, 0, 300); if (sek !== undefined) v.sek = sek;
    const st = ganz(c, wo, 'Level', roh.stufe, 1, 5); if (st !== undefined) v.stufe = st;
    if (roh.risiko !== undefined) { if (roh.risiko === true && art === 'quiz') v.risiko = true; else if (roh.risiko !== false) c.melde(wo, 'Risiko gibt es nur bei Auswahl und Wahr/falsch.'); }
    if (roh.toleranz !== undefined) { if (art === 'schaetzen' && typeof roh.toleranz === 'number' && Number.isFinite(roh.toleranz) && roh.toleranz > 0) v.toleranz = roh.toleranz; else c.melde(wo, 'Toleranz gibt es nur beim Schätzen (Zahl über 0).'); }
    if (art === 'frei') {
      const m = liste(c, wo, 'Musterlösung', roh.muster, 1, 8, 200);
      if (m) v.muster = m;
    } else if (roh.muster !== undefined) c.melde(wo, 'Musterlösungen gibt es nur beim Freitext.');
  }
  return c.fehler.length === n0 ? v : undefined;
}

function aufgabe(c: Ctx, roh: unknown, wo: string): LeseAufgabe | undefined {
  if (!objekt(roh)) { c.melde(wo, 'ist keine Aufgabe.'); return undefined; }
  const art = roh.art;
  if (art !== 'auswahl' && art !== 'wort' && art !== 'wfn') { c.melde(wo, 'unbekannte Art.'); return undefined; }
  uebrige(c, wo, roh, ['art', 'text', ...(art === 'auswahl' ? ['optionen', 'richtig'] : art === 'wfn' ? ['richtig'] : ['woerter'])]);
  const n0 = c.fehler.length;
  const a: LeseAufgabe = { art, text: text(c, wo, 'Der Aufgabentext', roh.text, 300) ?? '' };
  if (art === 'auswahl') {
    const o = liste(c, wo, 'Antwort', roh.optionen, 2, 6, 120);
    if (o) { a.optionen = o; const r = ganz(c, wo, 'Die richtige Antwort', roh.richtig, 0, o.length - 1, false); if (r !== undefined) a.richtig = r; }
  } else if (art === 'wfn') { const r = ganz(c, wo, 'Die richtige Antwort', roh.richtig, 0, 2, false); if (r !== undefined) a.richtig = r; }
  else { const w = liste(c, wo, 'Lösungswort', roh.woerter, 1, 5, 40); if (w) a.woerter = w; }
  return c.fehler.length === n0 ? a : undefined;
}

/** Eine Aktivität aus beliebigem Rohwert (Sammlungseintrag oder Dateiinhalt) in ein neues, bereinigtes Objekt überführen. */
export function aktivitaetAus(roh: unknown, wo: string, c = new Ctx()): { a?: Aktivitaet; fehler: string[]; ignoriert: string[] } {
  const n0 = c.fehler.length;
  const aus = (a?: Aktivitaet) => ({ a: c.fehler.length === n0 ? a : undefined, fehler: c.fehler, ignoriert: c.ignoriert });
  if (!objekt(roh)) { c.melde(wo, 'ist keine Aktivität.'); return aus(); }
  const art = roh.art;
  if (art !== 'quiz' && art !== 'lesen' && art !== 'folge') { c.melde(wo, `unbekanntes Format „${String(art).slice(0, 30)}“.`); return aus(); }
  const quiz = art === 'quiz', lesen = art === 'lesen';
  const eigen = ['art', 'titel', 'fach', 'folien', ...(quiz ? ['sek', 'tempo', 'knapp', 'etappen', 'stufen'] : lesen ? ['lesetext', 'aufgaben', 'lesezeit', 'team'] : [])];
  for (const k of Object.keys(roh)) {
    if (eigen.includes(k)) continue;
    if (k === 'gelaufen') { const n = Array.isArray(roh.gelaufen) ? roh.gelaufen.length : 0; c.ignoriert.push(`${wo}: Einsatzverlauf (${n} Einsatz${n === 1 ? '' : 'e'} mit Datum, Klasse und Ergebnis)`); }
    else if ((k === 'favorit' && roh.favorit !== true) || (k === 'schlagwoerter' && !(Array.isArray(roh.schlagwoerter) && roh.schlagwoerter.length))) continue; // nichts Persönliches gesetzt: keine Meldung
    else if (k in NUTZUNG) { if (NUTZUNG[k] && !c.ignoriert.some((x) => x === `${wo}: ${NUTZUNG[k]}`)) c.ignoriert.push(`${wo}: ${NUTZUNG[k]}`); }
    else c.ignoriert.push(`${wo}: Feld „${k.slice(0, 40)}“`);
  }
  const titel = text(c, wo, 'Der Titel', roh.titel, 120);
  const a: Aktivitaet = { id: typeof roh.id === 'string' ? roh.id : '', art, titel: titel ?? '', folien: [] };
  const fach = text(c, wo, 'Das Fach', roh.fach, 60, true); if (fach) a.fach = fach;
  const fo = roh.folien;
  if (lesen) {
    if (Array.isArray(fo) && fo.length) c.ignoriert.push(`${wo}: Fragen im Leserennen (gehören zu Aufgaben)`);
    const lt = text(c, wo, 'Der Lesetext', roh.lesetext, MAX_LESETEXT);
    if (lt !== undefined) a.lesetext = lt;
    if (!Array.isArray(roh.aufgaben) || !roh.aufgaben.length) c.melde(wo, 'Das Leserennen braucht mindestens eine Aufgabe.');
    else if (roh.aufgaben.length > MAX_AUFGABEN) c.melde(wo, `Höchstens ${MAX_AUFGABEN} Aufgaben.`);
    else {
      const l: LeseAufgabe[] = [];
      roh.aufgaben.forEach((x, i) => { const r = aufgabe(c, x, `${wo}, Aufgabe ${i + 1}`); if (r) l.push(r); });
      a.aufgaben = l;
    }
    const z = ganz(c, wo, 'Lesezeit', roh.lesezeit, 0, 10); if (z) a.lesezeit = z;
    const t = ganz(c, wo, 'Teamgröße', roh.team, 0, 6); if (t) a.team = t;
  } else {
    if (!Array.isArray(fo) || !fo.length) c.melde(wo, quiz ? 'Das Quiz braucht mindestens eine Frage.' : 'Die Fragenfolge braucht mindestens eine Frage.');
    else if (fo.length > MAX_FOLIEN) c.melde(wo, `Höchstens ${MAX_FOLIEN} Fragen.`);
    else fo.forEach((x, i) => { const r = frage(c, x, `${wo}, Frage ${i + 1}`, quiz); if (r) a.folien.push(r); });
    if (quiz) {
      const sek = ganz(c, wo, 'Zeit je Frage', roh.sek, 0, 300); if (sek !== undefined) a.sek = sek;
      if (roh.tempo !== undefined) { if (typeof roh.tempo === 'boolean') { if (roh.tempo) a.tempo = true; } else c.melde(wo, 'Tempo-Bonus: ja oder nein.'); }
      if (roh.knapp !== undefined) { if (typeof roh.knapp === 'boolean') { if (roh.knapp) a.knapp = true; } else c.melde(wo, 'Antworten am Handy: ja oder nein.'); }
      if (roh.etappen !== undefined) { if (typeof roh.etappen === 'boolean') { if (!roh.etappen) a.etappen = false; } else c.melde(wo, 'Etappensieger: ja oder nein.'); } // E243: nur „aus“ wird gespeichert, an ist Standard
      if (roh.stufen !== undefined) {
        if (!Array.isArray(roh.stufen) || roh.stufen.length > 5) c.melde(wo, 'Höchstens 5 Level.');
        else {
          const s: { name: string; faktor: number }[] = [];
          roh.stufen.forEach((x, i) => {
            if (!objekt(x)) { c.melde(wo, `Level ${i + 1} ist ungültig.`); return; }
            uebrige(c, `${wo}, Level ${i + 1}`, x, ['name', 'faktor']);
            const f = x.faktor;
            if (typeof f !== 'number' || !Number.isFinite(f) || f < 0.5 || f > 5) { c.melde(wo, `Level ${i + 1}: Faktor von 0,5 bis 5.`); return; }
            const name = typeof x.name === 'string' ? text(c, `${wo}, Level ${i + 1}`, 'Der Name', x.name, 80, true) ?? '' : '';
            s.push({ name, faktor: f });
          });
          if (s.length) a.stufen = s;
        }
      }
    }
  }
  return aus(a);
}

// ───────────────────────── Export ─────────────────────────

const loeschzeichen: Record<string, string> = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss', Ä: 'ae', Ö: 'oe', Ü: 'ue' };
/** Dateiname ohne Sonderzeichen. */
export function dateiname(titel: string[]): string {
  const slug = (titel[0] ?? '').replace(/[äöüßÄÖÜ]/g, (m) => loeschzeichen[m]).normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  return titel.length === 1 ? `leo-aktivitaet${slug ? '-' + slug : ''}.json` : `leo-aktivitaeten-${titel.length}.json`;
}

export interface Umfang { aktivitaeten: number; einheiten: number; bilder: number; loesungen: boolean; bytes: number }
export type ExportErgebnis =
  | { ok: true; umschlag: Umschlag; text: string; name: string; ausgelassen: Auslassung[]; umfang: Umfang }
  | { ok: false; fehler: string[] };

function hatLoesung(a: Aktivitaet): boolean {
  if (a.art === 'lesen') return true;
  // Bei Reihenfolge ist die Lösungsreihenfolge direkt in den Optionen enthalten.
  return a.folien.some((f) => f.art === 'reihenfolge' || f.richtig !== undefined || f.loesung || f.muster || f.antwortenSoll || f.korrekturen || f.luecken || f.karten);
}
const einheiten = (a: Aktivitaet) => (a.art === 'lesen' ? a.aufgaben?.length ?? 0 : a.folien.length);

/** Die gewählten Sammlungseinträge als Datei. Bricht ohne Datei ab, wenn ein Eintrag nicht teilbar ist (mit Grund je Eintrag). */
export function exportieren(runden: MitRunde[]): ExportErgebnis {
  if (!runden.length) return { ok: false, fehler: ['Es ist nichts ausgewählt.'] };
  if (runden.length > MAX_AKTIVITAETEN) return { ok: false, fehler: [`Höchstens ${MAX_AKTIVITAETEN} Aktivitäten in einer Datei.`] };
  const c = new Ctx();
  const alle: Aktivitaet[] = [];
  const ausgelassen: Auslassung[] = [];
  runden.forEach((r, i) => {
    const wo = `„${(r?.titel ?? '').slice(0, 40) || `Aktivität ${i + 1}`}“`;
    const e = aktivitaetAus(r, wo, new Ctx());
    if (!e.a) { e.fehler.forEach((x) => c.fehler.push(x)); return; }
    alle.push({ ...e.a, id: `a${alle.length + 1}` });
    const gesehen = new Set<string>();
    for (const x of e.ignoriert) {
      const was = x.slice(wo.length + 2);
      if (!gesehen.has(was)) { gesehen.add(was); ausgelassen.push({ aktivitaet: r.titel, was }); }
    }
  });
  if (c.fehler.length || !alle.length) return { ok: false, fehler: c.fehler };
  const umschlag: Umschlag = { format: FORMAT, version: VERSION, aktivitaeten: alle };
  const text = JSON.stringify(umschlag, null, 2) + '\n';
  const bytes = new TextEncoder().encode(text).length;
  if (bytes > MAX_DATEI_BYTES) return { ok: false, fehler: [`Die Datei würde ${(bytes / 1048576).toFixed(1).replace('.', ',')} MB groß (höchstens ${MAX_DATEI_BYTES / 1048576} MB). Teile weniger Aktivitäten auf einmal.`] };
  return {
    ok: true, umschlag, text, name: dateiname(alle.map((a) => a.titel)), ausgelassen,
    umfang: { aktivitaeten: alle.length, einheiten: alle.reduce((s, a) => s + einheiten(a), 0), bilder: alle.reduce((s, a) => s + a.folien.filter((f) => f.bild).length, 0), loesungen: alle.some(hatLoesung), bytes }
  };
}

// ───────────────────────── Import ─────────────────────────

export interface Vorschau {
  nr: number; titel: string; art: Format; formatName: string; anzahl: string; fach?: string;
  konflikt?: 'titel' | 'gleich'; ignoriert: string[]; loesungen: boolean; bilder: number;
}
export type LeseErgebnis =
  | { ok: true; aktivitaeten: Aktivitaet[]; vorschau: Vorschau[]; ignoriert: string[] }
  | { ok: false; fehler: string[] };

/** Tiefe und Größe der geparsten Struktur begrenzen (ohne Rekursion). */
export function umfangOk(wurzel: unknown): string | undefined {
  const stapel: [unknown, number][] = [[wurzel, 1]];
  let knoten = 0;
  while (stapel.length) {
    const [x, t] = stapel.pop()!;
    if (++knoten > MAX_KNOTEN) return 'Die Datei enthält zu viele Einträge.';
    if (t > MAX_TIEFE) return 'Die Datei ist zu tief verschachtelt.';
    if (Array.isArray(x)) for (const y of x) { if (y && typeof y === 'object') stapel.push([y, t + 1]); else knoten++; }
    else if (objekt(x)) for (const y of Object.values(x)) { if (y && typeof y === 'object') stapel.push([y, t + 1]); else knoten++; }
  }
  return undefined;
}

const schluessel = (a: Aktivitaet) => JSON.stringify({ ...a, id: undefined });
const gleichTitel = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Dateiinhalt prüfen. Nichts wird gespeichert. Bei jedem Fehler kommt kein Teilergebnis zurück. */
export function lesen(inhalt: string, vorhanden: MitRunde[] = []): LeseErgebnis {
  if (typeof inhalt !== 'string' || !inhalt.trim()) return { ok: false, fehler: ['Die Datei ist leer.'] };
  if (inhalt.length > MAX_DATEI_BYTES || new TextEncoder().encode(inhalt).length > MAX_DATEI_BYTES) return { ok: false, fehler: [`Die Datei ist zu groß (höchstens ${MAX_DATEI_BYTES / 1048576} MB).`] };
  let roh: unknown;
  try { roh = JSON.parse(inhalt.replace(/^﻿/, '')); } catch { return { ok: false, fehler: ['Das ist keine gültige L.E.O.-Datei (der Inhalt lässt sich nicht lesen).'] }; }
  if (!objekt(roh) || roh.format !== FORMAT) return { ok: false, fehler: ['Das ist keine Aktivitätsdatei von L.E.O. (Format nicht erkannt).'] };
  if (typeof roh.version !== 'number' || !Number.isInteger(roh.version) || roh.version < 1) return { ok: false, fehler: ['Die Version der Datei fehlt oder ist ungültig.'] };
  if (roh.version > VERSION) return { ok: false, fehler: [`Die Datei hat Version ${roh.version}, diese L.E.O.-Version kennt nur Version ${VERSION}. Aktualisiere L.E.O. oder bitte um eine neu exportierte Datei.`] };
  const u = umfangOk(roh);
  if (u) return { ok: false, fehler: [u] };
  if (!Array.isArray(roh.aktivitaeten) || !roh.aktivitaeten.length) return { ok: false, fehler: ['Die Datei enthält keine Aktivität.'] };
  if (roh.aktivitaeten.length > MAX_AKTIVITAETEN) return { ok: false, fehler: [`Die Datei enthält zu viele Aktivitäten (höchstens ${MAX_AKTIVITAETEN}).`] };
  uebrigeUmschlag(roh);
  const c = new Ctx();
  const aktivitaeten: Aktivitaet[] = [];
  const ids = new Set<string>();
  const proA: string[][] = [];
  roh.aktivitaeten.forEach((x, i) => {
    const wo = `Aktivität ${i + 1}`;
    const id = objekt(x) ? x.id : undefined;
    if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,40}$/.test(id)) c.melde(wo, 'Die Kennung fehlt oder ist ungültig.');
    else if (ids.has(id)) c.melde(wo, `Die Kennung „${id}“ kommt doppelt vor.`);
    else ids.add(id);
    const vorher = c.ignoriert.length;
    const e = aktivitaetAus(x, wo, c);
    proA.push(c.ignoriert.slice(vorher));
    if (e.a) aktivitaeten.push({ ...e.a, id: typeof id === 'string' ? id : '' });
  });
  if (c.fehler.length) return { ok: false, fehler: c.fehler };
  const bekannt = vorhanden.flatMap((r) => { const e = aktivitaetAus(r, 'x'); return e.a ? [e.a] : []; });
  const vorschau: Vorschau[] = aktivitaeten.map((a, i) => ({
    nr: i + 1, titel: a.titel, art: a.art, formatName: ARTEN_NAME[a.art] === 'Fragenfolge' && a.folien.length === 1 ? 'Einzelne Aktivität' : ARTEN_NAME[a.art],
    anzahl: a.art === 'lesen' ? `${a.aufgaben?.length ?? 0} Aufgabe${a.aufgaben?.length === 1 ? '' : 'n'}, ${(a.lesetext ?? '').split(/\s+/).filter(Boolean).length} Wörter` : `${a.folien.length} Frage${a.folien.length === 1 ? '' : 'n'}`,
    ...(a.fach ? { fach: a.fach } : {}),
    ...(bekannt.some((b) => schluessel(b) === schluessel(a)) ? { konflikt: 'gleich' as const } : vorhanden.some((r) => gleichTitel(r.titel, a.titel)) || aktivitaeten.some((b, j) => j < i && gleichTitel(b.titel, a.titel)) ? { konflikt: 'titel' as const } : {}),
    ignoriert: proA[i], loesungen: hatLoesung(a), bilder: a.folien.filter((f) => f.bild).length
  }));
  return { ok: true, aktivitaeten, vorschau, ignoriert: proA.flat() };
}
function uebrigeUmschlag(_roh: Record<string, unknown>) { /* weitere Felder am Umschlag werden nie gelesen */ }

/** Gewählte Aktivitäten als neue Sammlungseinträge. Neue Kennungen, Titel ohne Dopplung, keine Verbindung zu Vorhandenem.
 *  Gibt die neuen Einträge (neueste zuerst einzufügen) und die Zuordnung Datei-Kennung → neue Kennung zurück. */
export function uebernehmen(vorhanden: MitRunde[], aktivitaeten: Aktivitaet[], auswahl: number[], jetzt: string, neueId: () => string): { neu: MitRunde[]; idKarte: Record<string, string> } {
  const belegt = new Set(vorhanden.map((r) => r.id));
  const titel = vorhanden.map((r) => r.titel.trim().toLowerCase());
  const idKarte: Record<string, string> = {};
  const neu: MitRunde[] = [];
  for (const i of [...new Set(auswahl)].sort((a, b) => a - b)) {
    const a = aktivitaeten[i];
    if (!a) continue;
    let id = neueId();
    while (belegt.has(id) || id === '') id = neueId();
    belegt.add(id);
    idKarte[a.id] = id;
    let t = a.titel;
    for (let n = 2; titel.includes(t.trim().toLowerCase()); n++) t = `${a.titel.slice(0, 120 - String(n).length - 3)} (${n})`;
    titel.push(t.trim().toLowerCase());
    const { id: _alt, titel: _t, ...rest } = structuredClone(a);
    neu.push({ ...rest, id, titel: t, erstellt: jetzt, geaendert: jetzt } as MitRunde);
  }
  return { neu: neu.reverse(), idKarte };
}
