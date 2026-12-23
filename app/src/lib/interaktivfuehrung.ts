// Interaktiver Unterricht geführt (P30): Stand der vier Schritte (Vorbereiten, Anhängen, Starten, Ausprobieren) und die
// kommenden Stunden mit oder ohne Mitmach-Element. Reine Regeln ohne Speicher und Browser, getestet in tests/interaktivfuehrung.test.ts.
import type { Daten, Einstellungen, Kurs, MitRunde } from './typen.ts';
import { angehaengt } from './mitvorbereiten.ts';
import { wocheStunden, montag, plusTage } from './planung.ts';

/** Eine Stunde, wie sie die Planung liefert (WochenStunde), auf das Nötige verschlankt. */
export interface StundeIn { kurs: Pick<Kurs, 'id' | 'klasse' | 'name' | 'lernstoff'>; block: { datum: string; beginn: string; schluessel: string; zustand: string } }

export interface StundeMit {
  kursId: string;
  klasse: string;
  datum: string;
  beginn: string;
  schluessel: string;
  thema: string;
  elemente: { id: string; titel: string; art: MitRunde['art']; phase?: string }[];
}

/** Kommende Unterrichtsstunden ab `heute` (heute nur, wenn sie noch nicht vorbei ist), je mit angehängten Elementen. */
export function kommendeMit(e: Pick<Einstellungen, 'mitRunden'>, stunden: StundeIn[], heute: string, jetztUhr = '00:00', anzahl = 8): StundeMit[] {
  return stunden
    .filter((x) => x.block.zustand === 'unterricht' && (x.block.datum > heute || (x.block.datum === heute && x.block.beginn >= jetztUhr)))
    .slice(0, anzahl)
    .map((x) => {
      const l = x.kurs.lernstoff?.[x.block.schluessel];
      return {
        kursId: x.kurs.id, klasse: x.kurs.klasse, datum: x.block.datum, beginn: x.block.beginn, schluessel: x.block.schluessel,
        thema: l?.text ?? '',
        elemente: angehaengt(e, l, x.block.schluessel).map((a) => ({ id: a.r.id, titel: a.r.titel, art: a.r.art, phase: a.phase }))
      };
    });
}

export type Schritt = 1 | 2 | 3 | 4;
export interface Fuehrung {
  sammlung: number; // Elemente in der Sammlung
  stunden: number; // kommende Stunden (Zählgrundlage)
  mit: number; // davon mit mindestens einem Element
  ohne: number; // davon ohne
  naechsteOhne?: StundeMit;
  heuteBereit?: StundeMit; // erste noch nicht vorbeigegangene Stunde von heute mit Element
  schritt: Schritt; // der Schritt, der als Nächstes dran ist
}

/** Stand der vier Schritte. Schritt 1: noch nichts vorbereitet; 2: eine kommende Stunde hat noch nichts; 3: heute ist etwas bereit;
 *  sonst 4 (alles angehängt, Ausprobieren bleibt als ruhiger Vorschlag). */
export function fuehrung(e: Pick<Einstellungen, 'mitRunden'>, kommende: StundeMit[], heute: string): Fuehrung {
  const sammlung = (e.mitRunden ?? []).length;
  const mit = kommende.filter((s) => s.elemente.length).length;
  const ohne = kommende.length - mit;
  const heuteBereit = kommende.find((s) => s.datum === heute && s.elemente.length);
  const naechsteOhne = kommende.find((s) => !s.elemente.length);
  const schritt: Schritt = !sammlung ? 1 : heuteBereit ? 3 : naechsteOhne ? 2 : 4;
  return { sammlung, stunden: kommende.length, mit, ohne, naechsteOhne, heuteBereit, schritt };
}

/** Unterrichtsstunden dieser und der nächsten Woche (Grundlage für „Kommende Stunden“ und den Hinweis am Reiter).
 *  Liegt darin nach heute kein Unterricht mehr (Ferien, E273), kommt die nächste Woche mit Unterricht dazu. */
export function stundenZweiWochen(d: Daten, kurse: Kurs[], heute: string): StundeIn[] {
  const mo = montag(heute);
  const zwei = [...wocheStunden(d, kurse, mo, heute), ...wocheStunden(d, kurse, plusTage(mo, 7), heute)];
  if (zwei.some((x) => x.block.zustand === 'unterricht' && x.block.datum > heute)) return zwei;
  for (let w = 2; w <= 10; w++) { // 10 Wochen reichen auch über die Sommerferien
    const woche = wocheStunden(d, kurse, plusTage(mo, 7 * w), heute);
    if (woche.some((x) => x.block.zustand === 'unterricht')) return [...zwei, ...woche];
  }
  return zwei;
}
