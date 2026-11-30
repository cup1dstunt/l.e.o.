// Stundenablauf mit Phasen (E164): ganz optional. Nur wenn in der Planung je Block Schritte mit Minuten stehen,
// zeigt die Live-Stunde eine schmale Leiste. Eingabe als Text, eine Zeile je Schritt: „10 Einstieg“ oder „Einstieg 10“.
// Reine Regeln ohne Speicher und Browser.

export interface Phase { titel: string; min: number }

/** Zeilen → Phasen. Minuten vorne oder hinten (auch „10 min“, „10′“), Zeilen ohne Zahl zählen nicht. */
export function ablaufLesen(text: string | undefined): Phase[] {
  const aus: Phase[] = [];
  for (const roh of (text ?? '').split('\n')) {
    const z = roh.trim();
    if (!z) continue;
    const vorn = /^(\d{1,3})\s*(?:min\.?|minuten|′|')?\s*[:\-–·]?\s*(.*)$/i.exec(z);
    const hinten = /^(.*?)[\s:\-–·]+(\d{1,3})\s*(?:min\.?|minuten|′|')?$/i.exec(z);
    const m = vorn ?? hinten;
    if (!m) continue;
    const min = Number(vorn ? m[1] : m[2]);
    const titel = (vorn ? m[2] : m[1]).trim();
    if (min < 1 || min > 240) continue;
    aus.push({ titel: titel || `Schritt ${aus.length + 1}`, min });
  }
  return aus;
}

export const summe = (p: Phase[]) => p.reduce((s, x) => s + x.min, 0);

/**
 * Wo steht die Stunde? `beginn` = Minute des Tages, an der die Phasen anfangen (Stundenbeginn oder „hier sind wir“),
 * `ab` = Index der Phase, die zu `beginn` startet (davor gelten als erledigt).
 * Ergebnis: aktuelle Phase, Minuten darin, Rest. Vor dem Beginn: Phase `ab` mit 0 min. Nach dem Ende: letzte Phase, Rest 0, `vorbei`.
 */
export function phaseJetzt(p: Phase[], beginn: number, jetzt: number, ab = 0) {
  if (!p.length) return undefined;
  let t = beginn;
  for (let i = ab; i < p.length; i++) {
    const ende = t + p[i].min;
    if (jetzt < ende) return { i, seit: Math.max(0, jetzt - t), rest: Math.min(p[i].min, ende - jetzt), vorbei: false };
    t = ende;
  }
  return { i: p.length - 1, seit: p[p.length - 1].min, rest: 0, vorbei: true };
}
