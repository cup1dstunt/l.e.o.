import type { MitRaum, MitRunde, MitWettkampf } from './typen.ts';
import { anteilRichtig, faktorVon, hatLevel, stufeVon, wkFragen } from './wettkampf.ts';

export interface FrageStand {
  pos: number;
  text: string;
  anzahl: number;
  anteil: number | null;
}

// Die tatsächliche Reihenfolge und manuelle Freitextbewertungen zählen zur Auswertung.
// Für das nächste Spiel verwenden wir dagegen die ungemischten Originalfolien.
export function fragenStand(raum: Pick<MitRaum, 'fragen' | 'wettkampf' | 'beendet'>): FrageStand[] {
  const wk = raum.wettkampf;
  if (wk?.art !== 'quiz' || !(wk.ende || raum.beendet)) return [];
  const fragen: FrageStand[] = [];
  for (const f of wkFragen(raum)) {
    if (f.art === 'einsatz' || f.wk === undefined || !wk.folien[f.wk]) continue;
    const anzahl = f.antworten.length;
    const summe = f.antworten.reduce((s, a) => s + anteilRichtig(f, a), 0);
    fragen.push({ pos: f.wk, text: f.text, anzahl, anteil: anzahl ? summe / anzahl : null });
  }
  return fragen.sort((a, b) => (a.anteil ?? 2) - (b.anteil ?? 2) || a.pos - b.pos);
}

export function vorschlag(fragen: FrageStand[], grenze: number) {
  return fragen.filter(f => f.anteil !== null && f.anteil < grenze / 100).map(f => f.pos);
}

export function wiederholungsquiz(wk: MitWettkampf, auswahl: number[], fach: string, id: string, jetzt = new Date().toISOString()): MitRunde {
  const folien = wk.folien.filter((_, i) => auswahl.includes(i)).map(f => structuredClone(f));
  if (wk.art !== 'quiz' || !folien.length) throw new Error('Wähle mindestens eine Quizfrage aus.');
  const r: MitRunde = {
    id, art: 'quiz', titel: ('Wiederholung · ' + wk.titel).slice(0, 120), fach, folien,
    sek: wk.sek, knapp: wk.knapp, tempo: wk.tempo, ...(wk.etappen === false ? { etappen: false } : {}), erstellt: jetzt, geaendert: jetzt
  };
  // Leere Level entfernen und die Faktoren der tatsächlich gewählten Level erhalten.
  if (hatLevel(wk) || folien.some(f => f.stufe !== undefined)) {
    const level = [...new Set(folien.map(stufeVon))];
    r.stufen = level.map(n => ({ name: wk.stufen?.[n - 1]?.name ?? '', faktor: faktorVon(wk.stufen, n) }));
    for (const f of folien) f.stufe = level.indexOf(stufeVon(f)) + 1;
  }
  return r;
}
