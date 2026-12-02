// Mitmachen (Modul Interaktiv, Stufe 1 „Blitzfragen“, E174): eine Frage, alle antworten am eigenen Handy.
// Ein Raum je Stunde (QR-Code oder sechsstelliger Code), darin beliebig viele Fragen nacheinander.
// Standard „mit Namen“: Schüler tippen ihren Kurznamen aus der Klassenliste an. Die Lehrkraft sieht, wer was geschrieben hat,
// die Tafel zeigt keine Namen. „Anonym“ für ehrliche Rückmeldungen: dann erscheinen freie Texte an der Tafel erst nach Freigabe.
// Antworten werden im Browser verschlüsselt (wie Exit-Ticket, E167), nur das Gerät der Lehrkraft kann sie lesen.
// Nie Noten. Reine Funktionen, getestet in tests/mitmachen.test.ts. Schülerseite: static/m/index.html.
import type { MitAntwort, MitArt, MitFrage, MitRaum, MitVorlage } from './typen.ts';

export type MitGruppe = 'abfragen' | 'sammeln' | 'stimmung';
export const MIT_GRUPPEN: { gruppe: MitGruppe; name: string }[] = [
  { gruppe: 'abfragen', name: 'Abfragen' },
  { gruppe: 'sammeln', name: 'Sammeln' },
  { gruppe: 'stimmung', name: 'Stimmung' }
];
export const MIT_ARTEN: { art: MitArt; name: string; hilfe: string; gruppe: MitGruppe }[] = [
  { art: 'umfrage', name: 'Umfrage', hilfe: 'Eine Antwort aus bis zu 6 Möglichkeiten', gruppe: 'abfragen' },
  { art: 'janein', name: 'Ja / Nein', hilfe: 'Ja, Nein oder Weiß nicht', gruppe: 'abfragen' },
  { art: 'skala', name: 'Skala 1–5', hilfe: 'Von 1 (gar nicht) bis 5 (voll und ganz)', gruppe: 'abfragen' },
  { art: 'quiz', name: 'Quizfrage', hilfe: 'Eine richtige Antwort, Auflösung an der Tafel', gruppe: 'abfragen' },
  { art: 'schaetzen', name: 'Schätzen', hilfe: 'Eine Zahl, danach die richtige zeigen', gruppe: 'abfragen' },
  { art: 'wortwolke', name: 'Wortwolke', hilfe: 'Bis zu 3 Wörter, häufige erscheinen größer', gruppe: 'sammeln' },
  { art: 'frei', name: 'Freie Antwort', hilfe: 'Ein kurzer Text', gruppe: 'sammeln' },
  { art: 'ampel', name: 'Verständnis-Ampel', hilfe: 'Alles klar, unsicher oder ich hänge. Jederzeit änderbar, ohne Tippen gestartet', gruppe: 'stimmung' },
  { art: 'linie', name: 'Meinungslinie', hilfe: 'Eine These, Zustimmung per Regler. Nach der Diskussion nochmal fragen und vergleichen', gruppe: 'stimmung' }
];
export const artName = (a: MitArt) => MIT_ARTEN.find((x) => x.art === a)?.name ?? a;
/** Arten, die die Live-Stunde anbietet (Einstellung unter Interaktiv, E177). Ohne Einstellung: alle. */
export function artenAn(gewaehlt: MitArt[] | undefined) {
  const an = MIT_ARTEN.filter((a) => !gewaehlt || gewaehlt.includes(a.art));
  return an.length ? an : MIT_ARTEN;
}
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
export const MIT_MAX_OPTIONEN = 6;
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
  return f.optionen ?? [];
}

/** Eingabe säubern. Gibt einen Fehlertext zurück oder die fertige Vorlage. Möglichkeiten: eine je Zeile. */
export function frageAus(art: MitArt, text: string, optionenText: string, richtig?: number, max?: number): MitVorlage | string {
  const t = text.trim().replace(/\s+/g, ' ').slice(0, 300) || (art === 'ampel' ? AMPEL_TEXT : '');
  if (!t) return art === 'linie' ? 'Bitte eine These eingeben.' : 'Bitte eine Frage eingeben.';
  const v: MitVorlage = { art, text: t };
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

/** Was der Server und die Handys von einer Frage sehen: nie die richtige Antwort. */
export function frageOeffentlich(f: MitFrage) {
  return { nr: f.nr, art: f.art, text: f.text, ...(f.optionen ? { optionen: f.optionen } : {}), ...(f.max ? { max: f.max } : {}), offen: !f.ende };
}

/** Kurznamen der Anwesenden in Sitzreihenfolge egal, alphabetisch. Gleiche Kurznamen sind schon eindeutig (kurznameIn). */
export function namensliste(eintraege: { sid: string; name: string }[]): { sid: string; name: string }[] {
  return [...eintraege].sort((a, b) => a.name.localeCompare(b.name, 'de')).slice(0, 60);
}

/** Entschlüsselte Antwort prüfen. Gibt den sauberen Wert zurück oder null. */
export function wertSaeubern(f: Pick<MitFrage, 'art' | 'optionen' | 'max'>, roh: unknown): MitAntwort['wert'] | null {
  switch (f.art) {
    case 'umfrage': case 'quiz': case 'janein': case 'skala': case 'ampel': {
      const n = optionen(f).length;
      return Number.isInteger(roh) && (roh as number) >= 0 && (roh as number) < n ? (roh as number) : null;
    }
    case 'schaetzen': {
      const z = typeof roh === 'number' ? roh : typeof roh === 'string' ? Number(roh.replace(',', '.')) : NaN;
      return Number.isFinite(z) && Math.abs(z) < 1e12 ? z : null;
    }
    case 'wortwolke': {
      if (!Array.isArray(roh)) return null;
      const w = [...new Set(roh.filter((x) => typeof x === 'string').map((x: string) => x.trim().replace(/\s+/g, ' ').slice(0, 30)).filter(Boolean))].slice(0, f.max ?? 3);
      return w.length ? w : null;
    }
    case 'linie': {
      const z = typeof roh === 'number' ? Math.round(roh) : NaN;
      return z >= 0 && z <= 100 ? z : null;
    }
    case 'frei': {
      const t = typeof roh === 'string' ? roh.trim().slice(0, 280) : '';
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

/** Ist diese Antwort an der Tafel zu sehen? Ausgeblendet, grob oder (anonym und frei) noch nicht freigegeben → nein. */
export function sichtbar(raum: Pick<MitRaum, 'anonym'>, f: Pick<MitFrage, 'art' | 'freigegeben'>, a: MitAntwort): boolean {
  if (a.aus) return false;
  if (f.art === 'frei' || f.art === 'wortwolke') {
    const texte = Array.isArray(a.wert) ? a.wert : [String(a.wert)];
    if (texte.some(grob) && !a.ok) return false;
    if (raum.anonym && f.art === 'frei' && !f.freigegeben && !a.ok) return false;
  }
  return true;
}

export interface Balken { text: string; zahl: number; anteil: number; richtig?: boolean }
export interface Wort { wort: string; zahl: number; groesse: number; wer: number[] }

/** Auswertung für Tafel und Karte. Nur sichtbare Antworten zählen an der Tafel (`nurSichtbar`). */
export function auswerten(raum: Pick<MitRaum, 'anonym'> & Partial<Pick<MitRaum, 'fragen'>>, f: MitFrage, nurSichtbar = true) {
  const liste = f.antworten.filter((a) => !nurSichtbar || sichtbar(raum, f, a));
  const anzahl = f.antworten.length;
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
    for (const a of liste) for (const w of Array.isArray(a.wert) ? a.wert : []) {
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
export function kurzErgebnis(raum: Pick<MitRaum, 'anonym'> & Partial<Pick<MitRaum, 'fragen'>>, f: MitFrage): string {
  const e = auswerten(raum, f, false);
  const n = `${e.anzahl} Antwort${e.anzahl === 1 ? '' : 'en'}`;
  if (e.art === 'linie') {
    if (e.mitte === undefined) return n;
    const v = e.vMitte !== undefined ? ` (vorher ${Math.round(e.vMitte)} %)` : '';
    return `${n} · Zustimmung ${Math.round(e.mitte)} %${v}`;
  }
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
