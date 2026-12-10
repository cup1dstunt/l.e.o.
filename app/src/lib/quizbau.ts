import type { MitRunde, MitVorlage } from './typen.ts';
import { MAX_FOLIEN, STUFEN_FAKTOR, stufeVon } from './wettkampf.ts';

export const ARTEN = { quiz: 'Auswahl', wahr: 'Wahr/falsch', schaetzen: 'Schätzen', reihenfolge: 'Reihenfolge', zuordnen: 'Zuordnen', frei: 'Freitext' } as const;
export type QuizArt = keyof typeof ARTEN;
export const arten = Object.keys(ARTEN) as QuizArt[];
export type Level = NonNullable<MitRunde['stufen']>[number];
export const zeiten = [undefined, 0, 10, 20, 30, 45, 60, 90];

export function quizArt(f: MitVorlage): QuizArt {
  if (f.art === 'quiz' && f.optionen?.length === 2 && f.optionen[0] === 'wahr' && f.optionen[1] === 'falsch') return 'wahr';
  return f.art as QuizArt;
}

export function neueFrage(art: QuizArt, stufe?: number): MitVorlage {
  const basis = { text: '', ...(stufe ? { stufe } : {}) };
  switch (art) {
    case 'wahr': return { ...basis, art: 'quiz', optionen: ['wahr', 'falsch'], richtig: 0 };
    case 'quiz': return { ...basis, art, optionen: ['', ''], richtig: 0 };
    case 'schaetzen': return { ...basis, art };
    case 'reihenfolge': return { ...basis, art, optionen: ['', '', ''] };
    case 'zuordnen': return { ...basis, art, optionen: ['', ''], kategorien: ['Kategorie A', 'Kategorie B'], loesung: [0, 1] };
    case 'frei': return { ...basis, art, muster: [''] };
  }
}

export function artWechseln(f: MitVorlage, art: QuizArt): MitVorlage {
  if (quizArt(f) === art) return f;
  const neu = neueFrage(art, f.stufe);
  neu.text = f.text;
  if (f.sek !== undefined) neu.sek = f.sek;
  if (neu.art === 'quiz' && f.risiko) neu.risiko = true;
  const texte = (f.optionen ?? f.muster ?? []).filter(t => t.trim());
  if (art === 'frei' && texte.length) neu.muster = texte.slice(0, 8);
  if (neu.optionen && art !== 'wahr') {
    const min = neu.optionen.length;
    const max = art === 'quiz' ? 6 : art === 'reihenfolge' ? 8 : 10;
    neu.optionen = texte.slice(0, max);
    while (neu.optionen.length < min) neu.optionen.push('');
    if (art === 'quiz') {
      // Das Datenmodell erkennt Wahr/falsch am exakten Antwortpaar.
      if (quizArt(neu) === 'wahr') neu.optionen.push('');
      const loesung = f.art === 'quiz' ? f.optionen?.[f.richtig ?? 0] : undefined;
      neu.richtig = Math.max(0, neu.optionen.indexOf(loesung ?? ''));
    }
    if (art === 'zuordnen') neu.loesung = neu.optionen.map((_, i) => i % 2);
  }
  return neu;
}

export function doppeln(folien: MitVorlage[], i: number): MitVorlage[] {
  if (!folien[i] || folien.length >= MAX_FOLIEN) return folien;
  const f = folien[i];
  const kopie = { ...f, ...(f.optionen && { optionen: [...f.optionen] }), ...(f.muster && { muster: [...f.muster] }),
    ...(f.kategorien && { kategorien: [...f.kategorien] }), ...(f.loesung && { loesung: [...f.loesung] }) };
  return [...folien.slice(0, i + 1), kopie, ...folien.slice(i + 1)];
}

/** Zielindex nach Entnahme. Fehlt er, kommt die Folie ans Ende ihres Ziellevels. */
export function verschieben(folien: MitVorlage[], von: number, level: number, index?: number): MitVorlage[] {
  if (!folien[von] || level < 1 || level > 5) return folien;
  const neu = [...folien];
  const [f] = neu.splice(von, 1);
  const danach = neu.findIndex(x => stufeVon(x) > level);
  neu.splice(index ?? (danach < 0 ? neu.length : danach), 0, f.stufe !== undefined || level !== 1 ? { ...f, stufe: level } : f);
  return neu;
}

export function levelAnlegen(folien: MitVorlage[], stufen: Level[]) {
  if (stufen.length >= 5) return { folien, stufen };
  const n = Math.max(1, stufen.length);
  const alt = stufen.length ? stufen : [{ name: '', faktor: STUFEN_FAKTOR[0] }];
  return { folien: folien.map(f => f.stufe === undefined ? { ...f, stufe: 1 } : f), stufen: [...alt, { name: '', faktor: STUFEN_FAKTOR[n] }] };
}

export function levelLoeschen(folien: MitVorlage[], stufen: Level[], n: number) {
  if (n < 2 || n > stufen.length) return { folien, stufen };
  return { stufen: stufen.filter((_, i) => i !== n - 1), folien: folien.map(f => stufeVon(f) >= n ? { ...f, stufe: stufeVon(f) - 1 } : f) };
}

export function fehlerZuordnen(text: string, fehler: string[]) {
  let index = -1;
  const zeilen = text.split('\n').map(z => {
    if (/^\?/.test(z.trim())) index++;
    return index;
  });
  return fehler.map(meldung => {
    const m = /Zeile (\d+)/.exec(meldung);
    return { meldung, index: m ? zeilen[Number(m[1]) - 1] ?? -1 : -1 };
  });
}
