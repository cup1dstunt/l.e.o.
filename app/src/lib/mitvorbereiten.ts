// Mitmach-Elemente vorbereiten, an Stunden hängen, mit einem Tipp starten (P29, E229).
// Ein Element ist eine MitRunde: Quiz, Leserennen oder Fragenfolge (art 'folge': Blitzfragen jeder Art, ohne Punkte).
// Reine Funktionen, ohne Browser testbar (tests/mitvorbereiten.test.ts).
import { graphWerte, ZUFALL, WUERFE } from '../../static/e/mathe.js';
import type { Daten, Einstellungen, Kurs, Lernstoff, MitArt, MitKarte, MitRunde, MitVorlage } from './typen.ts';
import { artName, frageAus, dialogImpulse, MAX_LUECKEN } from './mitmachen.ts';
import { ablaufLesen } from './ablauf.ts';

/** Name der Art eines Elements für Kennzeichen und Listen. Eine Folge mit einer Frage heißt wie ihre Frage („Umfrage“). */
export function elementArt(r: Pick<MitRunde, 'art' | 'folien'>): string {
  if (r.art === 'quiz') return 'Quiz';
  if (r.art === 'lesen') return 'Leserennen';
  return r.folien.length === 1 ? artName(r.folien[0].art) : 'Fragenfolge';
}

/** Feste Id aus dem Inhalt (FNV-1a), damit der Umzug auf zwei Geräten dieselbe Id ergibt und nichts doppelt wird. */
export function inhaltsId(v: MitVorlage): string {
  const t = JSON.stringify([v.art, v.text, v.optionen ?? [], v.kategorien ?? [], v.loesung ?? [], v.richtig ?? null, v.max ?? null, v.plaetze ?? null]);
  let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return 'fv' + h.toString(36);
}

const kurz = (t: string, n = 80) => { const s = t.replace(/\s+/g, ' ').trim(); return s.length <= n ? s : s.slice(0, n - 1).trimEnd() + '…'; };

/** Eine Blitzfrage als eigenes Element (Fragenfolge mit genau dieser Frage). */
export function alsFolge(v: MitVorlage, jetzt: string, id = inhaltsId(v)): MitRunde {
  const { misch: _m, ...f } = structuredClone(v);
  return { id, art: 'folge', titel: kurz(v.text) || artName(v.art), folien: [f], erstellt: jetzt, geaendert: jetzt };
}

/** Umzug der gemerkten Fragen (E229): jede Frage aus mitVorlagen wird einmalig eine Fragenfolge mit einer Frage.
 *  Idempotent: Ist die Id schon da, kommt nichts dazu. Danach ist mitVorlagen leer. Gibt die Zahl der neuen Elemente zurück. */
export function vorlagenUmziehen(e: Pick<Einstellungen, 'mitVorlagen' | 'mitRunden'>, jetzt = new Date().toISOString()): number {
  const alt = e.mitVorlagen ?? [];
  if (!alt.length) { delete e.mitVorlagen; return 0; }
  const runden = e.mitRunden ?? [];
  const da = new Set(runden.map((r) => r.id));
  const neu: MitRunde[] = [];
  for (const v of alt) {
    const r = alsFolge(v, jetzt);
    if (da.has(r.id)) continue;
    da.add(r.id);
    neu.push(r);
  }
  e.mitRunden = [...neu, ...runden];
  delete e.mitVorlagen;
  return neu.length;
}

/** „Für später merken“ in der Live-Stunde (seit E229): legt direkt eine Fragenfolge an, gleiche Frage nicht doppelt. */
export function frageMerken(e: Pick<Einstellungen, 'mitRunden'>, v: MitVorlage, jetzt = new Date().toISOString()): MitRunde {
  const r = alsFolge(v, jetzt);
  const alt = (e.mitRunden ?? []).find((x) => x.id === r.id);
  if (alt) return alt;
  e.mitRunden = [r, ...(e.mitRunden ?? [])];
  return r;
}

/** Alte Kopien im Stundenblatt (lernstoff.fragen, E224) als eine Fragenfolge zum Anzeigen und Starten. Nichts wird umgeschrieben. */
export function altFragenAlsFolge(l: Pick<Lernstoff, 'fragen'>, schluessel: string): MitRunde | undefined {
  if (!l.fragen?.length) return undefined;
  const jetzt = '1970-01-01T00:00:00.000Z';
  return { id: 'alt:' + schluessel, art: 'folge', titel: l.fragen.length === 1 ? kurz(l.fragen[0].text) : `${l.fragen.length} Fragen aus der Planung`, folien: structuredClone(l.fragen), erstellt: jetzt, geaendert: jetzt };
}

/** Alles, was an einer Stunde hängt, in Reihenfolge: Elemente aus der Sammlung (per Id), danach alte Kopien. */
export function angehaengt(e: Pick<Einstellungen, 'mitRunden'>, l: Pick<Lernstoff, 'runden' | 'rundenPhase' | 'fragen'> | undefined, schluessel = ''): { r: MitRunde; phase?: string; alt?: boolean }[] {
  if (!l) return [];
  const alle = e.mitRunden ?? [];
  const liste: { r: MitRunde; phase?: string; alt?: boolean }[] = [];
  for (const id of l.runden ?? []) {
    const r = alle.find((x) => x.id === id);
    if (r) liste.push({ r, phase: l.rundenPhase?.[id] });
  }
  const alt = altFragenAlsFolge(l, schluessel);
  if (alt) liste.push({ r: alt, alt: true });
  return liste;
}

export function anhaengen(l: Lernstoff, id: string, phase?: string) {
  l.runden = [...new Set([...(l.runden ?? []), id])];
  if (phase) l.rundenPhase = { ...(l.rundenPhase ?? {}), [id]: phase };
}
export function abhaengen(l: Lernstoff, id: string) {
  l.runden = l.runden?.filter((x) => x !== id);
  if (!l.runden?.length) delete l.runden;
  if (l.rundenPhase) { delete l.rundenPhase[id]; if (!Object.keys(l.rundenPhase).length) delete l.rundenPhase; }
}
export function phaseSetzen(l: Lernstoff, id: string, phase: string) {
  if (phase) l.rundenPhase = { ...(l.rundenPhase ?? {}), [id]: phase };
  else if (l.rundenPhase) { delete l.rundenPhase[id]; if (!Object.keys(l.rundenPhase).length) delete l.rundenPhase; }
}

/** Phasennamen aus dem Ablauf der Stunde (doppelte einmal). */
export const phasenNamen = (l: Pick<Lernstoff, 'ablauf'> | undefined) => [...new Set(ablaufLesen(l?.ablauf).map((p) => p.titel))];

/** Wo ist ein Element geplant? Alle Stunden mit Datum ab `ab`, nach Datum. Schlüssel kann „datum#2“ sein (E208). */
export function geplant(d: Pick<Daten, 'kurse'>, id: string, ab = ''): { kurs: Kurs; schluessel: string; datum: string; phase?: string }[] {
  const t: { kurs: Kurs; schluessel: string; datum: string; phase?: string }[] = [];
  for (const k of d.kurse) {
    if (k.archiviert) continue;
    for (const [s, l] of Object.entries(k.lernstoff ?? {})) {
      const datum = s.slice(0, 10);
      if (datum >= ab && l.runden?.includes(id)) t.push({ kurs: k, schluessel: s, datum, phase: l.rundenPhase?.[id] });
    }
  }
  return t.sort((a, b) => a.schluessel.localeCompare(b.schluessel));
}

export type ElementFilter = { suche?: string; art?: 'quiz' | 'lesen' | 'folge' | ''; fach?: string; ungeplant?: boolean };

/** Elemente filtern: Suche in Titel und Fragetexten, Art, Fach, „noch nicht geplant“ (ab heute nirgends angehängt). Neueste zuerst. */
export function elementeFiltern(d: Pick<Daten, 'kurse'>, runden: MitRunde[], f: ElementFilter, heute = ''): MitRunde[] {
  const q = (f.suche ?? '').trim().toLowerCase();
  return [...runden]
    .filter((r) => !f.art || r.art === f.art)
    .filter((r) => !f.fach || r.fach === f.fach)
    .filter((r) => !q || r.titel.toLowerCase().includes(q) || r.folien.some((x) => x.text.toLowerCase().includes(q)))
    .filter((r) => !f.ungeplant || !geplant(d, r.id, heute).length)
    .sort((a, b) => b.geaendert.localeCompare(a.geaendert));
}

/** Vorschlag im Stundenblatt: zuerst passendes Fach, dann zuletzt bearbeitet. */
export function vorschlagen(runden: MitRunde[], fach: string, suche = ''): MitRunde[] {
  const q = suche.trim().toLowerCase();
  return [...runden]
    .filter((r) => !q || r.titel.toLowerCase().includes(q) || r.folien.some((x) => x.text.toLowerCase().includes(q)))
    .sort((a, b) => Number(b.fach === fach) - Number(a.fach === fach) || b.geaendert.localeCompare(a.geaendert));
}

/** Neue Fragenfolge mit einer leeren Frage der gewählten Art. */
export function neueFolge(art: MitArt, id: string, jetzt = new Date().toISOString(), fach?: string): MitRunde {
  return { id, art: 'folge', titel: '', folien: [leereFrage(art)], erstellt: jetzt, geaendert: jetzt, ...(fach ? { fach } : {}) };
}

export function leereFrage(art: MitArt): MitVorlage {
  const impulse = dialogImpulse[art];
  if (impulse) return { art, text: '', optionen: [...impulse] };
  switch (art) {
    case 'mindmap': return {art,text:'',optionen:['','','']};
    case 'zufall': return { art, text: '', zufall: { typ: 'wuerfel', wuerfe: 10 } };
    case 'graph': return { art, text: '', graph: { typ: 'parabel', ziel: [1, 2, -3] } };
    case 'infogap': return { art, text: '', karten: [{ name: 'Partner A', text: '' }, { name: 'Partner B', text: '' }] };
    case 'rollen': return { art, text: '', karten: [{ name: 'Rolle 1', text: '', ziel: '' }, { name: 'Rolle 2', text: '', ziel: '' }, { name: 'Beobachtung', text: '', beobachter: true, punkte: ['', ''] }] };
    case 'duell': case 'escape': return {art,text:'',optionen:['',''],antwortenSoll:['',''],tipps:['','']};
    case 'belege': return { art, text: '', optionen: ['', ''], loesung: [] };
    case 'fehler': return { art, text: '', optionen: ['', ''], korrekturen: ['', ''] };
    case 'karten': return { art, text: '', optionen: ['', ''], kategorien: ['', ''] };
    case 'mehrfach': return { art, text: '', optionen: ['', '', ''], loesung: [] };
    case 'budget': return { art, text: '', optionen: ['', ''], budget: 5 };
    case 'luecken': return { art, text: '', luecken: [] };
    case 'umfrage': return { art, text: '', optionen: ['', ''] };
    case 'quiz': return { art, text: '', optionen: ['', ''], richtig: 0 };
    case 'reihenfolge': return { art, text: '', optionen: ['', '', ''] };
    case 'zuordnen': return { art, text: '', optionen: ['', ''], kategorien: ['Kategorie A', 'Kategorie B'], loesung: [0, 1] };
    case 'themen': return { art, text: '', optionen: ['', ''], plaetze: 1 };
    case 'feedback': return { art, text: '', optionen: [] };
    case 'wortwolke': return { art, text: '', max: 3 };
    default: return { art, text: '' };
  }
}

/** Eine Frage der Folge mit der Prüfung der Live-Stunde (frageAus) prüfen. Gibt die fertige Vorlage oder die Meldung zurück. */
export function frageGueltig(v: MitVorlage): MitVorlage | string {
  const o = v.optionen ?? [];
  if (v.art === 'infogap' || v.art === 'rollen') return kartenGueltig(v);
  if (v.art === 'zufall') {
    const text = v.text.trim(), z = v.zufall;
    if (!text || text.length > 300) return 'Bitte einen Auftrag eintragen (bis 300 Zeichen).';
    if (!z || !ZUFALL[z.typ] || !WUERFE.includes(z.wuerfe)) return 'Bitte Versuch und Anzahl wählen.';
    return { art: 'zufall', text, zufall: { typ: z.typ, wuerfe: z.wuerfe } };
  }
  if (v.art === 'graph') {
    const text = v.text.trim();
    if (!text || text.length > 300) return 'Bitte einen Auftrag eintragen (bis 300 Zeichen).';
    const g = v.graph;
    if (!g || !graphWerte(g.typ, g.ziel)) return 'Bitte den Zielgraphen mit den Reglern einstellen.';
    if (g.typ === 'parabel' && g.ziel[0] === 0) return 'Bei der Parabel darf a nicht 0 sein.';
    return { art: 'graph', text, graph: { typ: g.typ, ziel: [...g.ziel], ...(g.blind ? { blind: true } : {}) } };
  }
  if (['bildpunkt','mindmap','duell','escape'].includes(v.art)) {
    const text = v.text.trim();
    if (!text || text.length>300) return 'Bitte einen Auftrag oder ein Thema eintragen.';
    const art = v.art;
    if (art==='bildpunkt') {
      if (typeof v.bild!=='string' || v.bild.length>50000 || !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(v.bild)) return 'Bitte ein Bild auswählen.';
      return {art,text,bild:v.bild};
    }
    if (!Array.isArray(o) || o.length<2 || o.length>(art==='mindmap'?6:8) || o.some(x=>typeof x!=='string'||!x.trim()||x.length>120)) return 'Bitte alle Zeilen ausfüllen oder überzählige entfernen.';
    const optionen = o.map(x=>x.trim());
    if (new Set(optionen.map(x=>x.toLowerCase())).size!==o.length) return 'Bitte unterschiedliche Einträge verwenden.';
    if (art==='mindmap') return {art,text,optionen};
    const a=v.antwortenSoll;
    if (!Array.isArray(a) || a.length!==o.length || a.some(x=>typeof x!=='string' || x.split('|').length>4 || x.split('|').some(s=>!s.trim()||s.length>60)))
      return 'Pro Zeile eine Lösung eintragen. Bis zu vier Varianten mit | trennen, jeweils maximal 60 Zeichen.';
    const antwortenSoll = a.map(x=>x.trim());
    if (art==='duell') return {art,text,optionen,antwortenSoll};
    const tipps = o.map((_,i)=>v.tipps?.[i] ?? '');
    if (tipps.some(x=>typeof x!=='string'||x.length>120)) return 'Hinweise auf 120 Zeichen kürzen.';
    return {art,text,optionen,antwortenSoll,tipps};
  }
  if (dialogImpulse[v.art]) {
    const text = v.text.trim();
    if (!text || text.length > 300) return 'Bitte einen Arbeitsauftrag eingeben.';
    const optionen = o.map(x => x.trim());
    const n = optionen.length;
    const passend = v.art === 'tps' ? n === 3 : v.art === 'werkstatt' ? n === 2 : n >= 1 && n <= 4;
    if (!passend || optionen.some(x => !x || x.length > 120)) return 'Bitte die Impulse ausfüllen oder überzählige Zeilen entfernen.';
    return { art:v.art, text, optionen };
  }
  if (['belege','fehler','argumente','karten'].includes(v.art)) {
    const text = v.text.trim();
    const art = v.art;
    if (!text || text.length > 300) return 'Bitte einen Auftrag oder eine These eingeben.';
    if (art === 'argumente') return { art, text };
    const optionen = o.map(x => x.trim());
    if (o.length < 2 || o.length > 8 || optionen.some(x => !x || x.length > 120)) return 'Bitte 2 bis 8 Zeilen mit jeweils bis zu 120 Zeichen ausfüllen.';
    if (art === 'belege') {
      const loesung = [...new Set(v.loesung ?? [])];
      if (loesung.some(i => !Number.isInteger(i) || i < 0 || i >= o.length)) return 'Bitte die Belege neu markieren.';
      return { art, text, optionen, loesung };
    }
    if (art === 'fehler') {
      const korrekturen = optionen.map((_, i) => v.korrekturen?.[i]?.trim() ?? '');
      if (!korrekturen.some(Boolean) || korrekturen.some((x,i) => x.length > 120 || x === optionen[i])) return 'Bitte mindestens einen Satz korrigieren. Richtige Sätze bleiben ohne Korrektur.';
      return { art, text, optionen, korrekturen };
    }
    const kategorien = (v.kategorien ?? []).map(x => x.trim());
    if (kategorien.length < 2 || kategorien.length > 5 || kategorien.some(x => !x || x.length > 40) ||
      new Set(kategorien.map(x => x.toLowerCase())).size !== kategorien.length) return 'Bitte 2 bis 5 unterschiedliche Kategorien benennen.';
    return { art, text, optionen, kategorien };
  }
  if (v.art === 'luecken' || v.art === 'mehrfach' || v.art === 'budget') {
    const text = v.text.trim();
    if (!text || text.length > 300) return 'Bitte einen Text mit bis zu 300 Zeichen eingeben.';
    if (v.art === 'luecken') {
      const n = text.split('___').length - 1;
      if (!n || n > MAX_LUECKEN || /_{4}/.test(text)) return `Bitte 1 bis ${MAX_LUECKEN} Lücken mit je drei Unterstrichen markieren.`;
      const luecken = Array.from({ length: n }, (_, i) => v.luecken?.[i]?.trim() ?? '');
      if (luecken.some(x => x.length > 120 || x.split('|').some(y => !y.trim() || y.trim().length > 60))) return 'Für jede Lücke eine Lösung mit bis zu 60 Zeichen eintragen.';
      return { art: v.art, text, luecken };
    }
    const optionen = o.map(x => x.trim());
    if (optionen.length < (v.art === 'mehrfach' ? 3 : 2) || optionen.length > 6 ||
        optionen.some(x => !x || x.length > 80) || new Set(optionen.map(x => x.toLowerCase())).size !== optionen.length)
      return 'Bitte alle Antworten unterschiedlich ausfüllen oder leere Zeilen entfernen.';
    if (v.art === 'budget') {
      if (![3, 5, 10].includes(v.budget ?? 0)) return 'Bitte ein Punktebudget wählen.';
      return { art: v.art, text, optionen, budget: v.budget };
    }
    const loesung = [...new Set(v.loesung ?? [])];
    if (loesung.length < 2 || loesung.length >= o.length || loesung.some(i => !Number.isInteger(i) || i < 0 || i >= o.length))
      return 'Mindestens zwei richtige Antworten markieren und eine falsche stehen lassen.';
    return { art: v.art, text, optionen, loesung };
  }
  if (v.art === 'zuordnen') return frageAus('zuordnen', v.text, '', undefined, undefined, { begriffe: o, kategorien: v.kategorien ?? [], loesung: v.loesung ?? [] });
  const fertig = frageAus(v.art, v.text, o.join('\n'), v.art === 'schaetzen' ? v.richtig : v.richtig, v.art === 'themen' ? v.plaetze : v.max);
  if (typeof fertig !== 'string' && v.art === 'galerie' && (v.abgabe === 'beides' || v.abgabe === 'datei')) fertig.abgabe = v.abgabe;
  return fertig;
}

/** Info-Gap und Rollenspiel (E281): leere Zeilen der Checkliste fallen weg, alles andere muss ausgefüllt sein. */
function kartenGueltig(v: MitVorlage): MitVorlage | string {
  const rollen = v.art === 'rollen';
  const text = v.text.trim();
  if (!text || text.length > 300) return rollen ? 'Bitte die Situation beschreiben (bis 300 Zeichen).' : 'Bitte den gemeinsamen Auftrag eintragen (bis 300 Zeichen).';
  const k = v.karten ?? [];
  if (k.length < 2 || k.length > (rollen ? 4 : 2)) return rollen ? 'Ein Rollenspiel braucht 2 bis 4 Rollen.' : 'Ein Info-Gap hat genau zwei Karten.';
  if (k.filter((x) => !x.beobachter).length < 2 || k.filter((x) => x.beobachter).length > (rollen ? 1 : 0)) return 'Bitte mindestens zwei spielende Rollen und höchstens eine Beobachtung.';
  const karten: MitKarte[] = [];
  for (const x of k) {
    const name = x.name.trim();
    const inhalt = x.text.trim();
    if (!name || name.length > 40) return 'Jede Karte braucht einen Namen (bis 40 Zeichen).';
    if (x.beobachter) {
      const punkte = (x.punkte ?? []).map((p) => p.trim()).filter(Boolean);
      if (!punkte.length || punkte.length > 8 || punkte.some((p) => p.length > 120)) return 'Für die Beobachtung 1 bis 8 Punkte der Checkliste eintragen.';
      if (inhalt.length > 800) return 'Den Text einer Karte auf 800 Zeichen kürzen.';
      karten.push({ name, text: inhalt, beobachter: true, punkte });
      continue;
    }
    if (!inhalt || inhalt.length > 800) return `Bitte die Karte „${name}“ ausfüllen (bis 800 Zeichen).`;
    const ziel = x.ziel?.trim() ?? '';
    if (ziel.length > 300) return 'Geheime Ziele auf 300 Zeichen kürzen.';
    const redemittel = x.redemittel?.trim() ?? '';
    if (redemittel.length > 600) return 'Die Redemittel einer Karte auf 600 Zeichen kürzen.';
    karten.push({ name, text: inhalt, ...(rollen && ziel ? { ziel } : {}), ...(rollen && redemittel ? { redemittel } : {}) });
  }
  if (new Set(karten.map((x) => x.name.toLowerCase())).size !== karten.length) return 'Die Karten brauchen verschiedene Namen.';
  const aufloesung = v.aufloesung?.trim() ?? '';
  if (aufloesung.length > 600) return 'Die Auflösung auf 600 Zeichen kürzen.';
  const wendung = rollen ? v.wendung?.trim() ?? '' : '';
  if (wendung.length > 300) return 'Die Wendung auf 300 Zeichen kürzen.';
  const nachfass = rollen ? v.nachfass?.trim() ?? '' : '';
  if (nachfass.length > 300) return 'Den Auftrag der zweiten Runde auf 300 Zeichen kürzen.';
  const an = v.wendungAn;
  const vorbereitung = rollen && Number.isInteger(v.vorbereitung) && v.vorbereitung! >= 1 && v.vorbereitung! <= 10 ? v.vorbereitung : undefined;
  return { art: v.art, text, karten, ...(aufloesung ? { aufloesung } : {}), ...(vorbereitung ? { vorbereitung } : {}), ...(rollen && v.telefon ? { telefon: true } : {}), ...(nachfass ? { nachfass, ...(v.nachfassSprache ? { nachfassSprache: true } : {}) } : {}),
    ...(wendung ? { wendung, ...(an !== undefined && karten[an] ? { wendungAn: an } : {}) } : {}) };
}

/** Alle Fragen einer Folge prüfen: Fehler je Frage (Index → Meldung) und die bereinigten Fragen. */
export function folgePruefen(r: Pick<MitRunde, 'folien'>): { fehler: Record<number, string>; fragen: MitVorlage[] } {
  const fehler: Record<number, string> = {};
  const fragen: MitVorlage[] = [];
  r.folien.forEach((v, i) => {
    const g = frageGueltig(v);
    if (typeof g === 'string') fehler[i] = g; else fragen.push(g);
  });
  if (!r.folien.length) fehler[-1] = 'Noch keine Frage.';
  return { fehler, fragen };
}

/** Kennzeichen für Wochenansicht und Heute: wie viele Mitmach-Elemente hängen an der Stunde? */
export const anzahlAngehaengt = (l: Pick<Lernstoff, 'runden' | 'fragen'> | undefined) => (l?.runden?.length ?? 0) + (l?.fragen?.length ? 1 : 0);

/** Läuft gerade die Phase eines Elements? (Phasenname gleich der aktuellen Phase der Stunde.) */
export const phaseJetztPasst = (phase: string | undefined, aktuell: string | undefined) => !!phase && !!aktuell && phase === aktuell;
