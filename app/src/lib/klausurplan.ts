// Planen auf die Klausur hin (P22, P25, E169): Zeitstrahl bis zur nächsten Klausur, Klausur-Assistent und
// Formate-Spur. Baut auf der Semesterplanung auf (semester.ts): Reihen liegen der Reihe nach auf den Blöcken.
// Reine Funktionen, tests/klausurplan.test.ts.
import type { Format, Kurs, Reihe } from './typen.ts';
import type { PlanBlock } from './semester.ts';

export interface Spalte {
  art: 'block' | 'ferien' | 'ausfall' | 'klausur';
  datum: string;
  bisDatum?: string; // bei zusammengefassten Ferien
  nr?: number; // laufende Nummer der Unterrichtsblöcke bis zur Klausur
  schluessel?: string; // Lernstoff-Schlüssel des Blocks (E208), für die Stoff-Spur (E212)
  text?: string;
  heute?: boolean;
}
export interface Zeile { reihe?: Reihe; von: number; bis: number } // Spaltenindex von/bis (einschließlich); ohne Reihe = Puffer
export type Ampel = 'gruen' | 'gelb' | 'rot' | 'leer';

export interface WegZurKlausur {
  klausur: PlanBlock;
  name: string;
  spalten: Spalte[];
  zeilen: Zeile[];
  verfuegbar: number; // Unterrichtsblöcke ab heute bis vor die Klausur
  verplant: number; // davon mit Reihe
  puffer: number; // ohne Reihe
  zuSpaet: Reihe[]; // sollen vor der Klausur fertig sein, sind es aber nicht
  ampel: Ampel;
}

export const klausurName = (b: PlanBlock) => b.leistungen.find((l) => l.art === 'Klausur')?.name ?? b.leistungen[0]?.name ?? 'Prüfung';

/** Weg von heute bis zur nächsten Klausur, oder null, wenn im Halbjahr keine mehr kommt. */
export function wegZurKlausur(bloecke: PlanBlock[], heute: string, klausurDatum?: string): WegZurKlausur | null {
  const kommend = bloecke.filter((b) => b.datum >= heute);
  const klausur = kommend.find((b) => b.zustand === 'unterricht' && b.klausur && (!klausurDatum || b.datum === klausurDatum));
  if (!klausur) return null;
  const bis = kommend.filter((b) => b.datum + b.beginn <= klausur.datum + klausur.beginn);
  const spalten: Spalte[] = [];
  const reiheJe: (Reihe | undefined | null)[] = []; // null = keine Unterrichtsspalte
  let nr = 0;
  for (const b of bis) {
    if (b.zustand === 'frei') {
      const l = spalten[spalten.length - 1];
      if (l?.art === 'ferien' && l.text === b.grund) { l.bisDatum = b.datum; continue; }
      spalten.push({ art: 'ferien', datum: b.datum, text: b.grund ?? 'frei' });
      reiheJe.push(null);
    } else if (b.zustand === 'ausfall') {
      spalten.push({ art: 'ausfall', datum: b.datum, text: b.grund ?? 'fällt aus' });
      reiheJe.push(null);
    } else if (b.klausur) {
      spalten.push({ art: 'klausur', datum: b.datum, text: klausurName(b) });
      reiheJe.push(null);
    } else {
      spalten.push({ art: 'block', datum: b.datum, nr: ++nr, schluessel: b.schluessel });
      reiheJe.push(b.reihe?.puffer ? undefined : b.reihe);
    }
  }
  const erste = spalten.find((s) => s.art === 'block');
  if (erste) erste.heute = erste.datum === heute;
  // Zeilen: je Reihe ein Balken über ihre Spalten (Ferien dazwischen gehören mit dazu), Puffer als eigene Zeile
  const zeilen: Zeile[] = [];
  const offen = new Map<string, Zeile>();
  for (let i = 0; i < reiheJe.length; i++) {
    const r = reiheJe[i];
    if (r === null) continue;
    const key = r?.id ?? '';
    const z = offen.get(key);
    if (z && reiheJe.slice(z.bis + 1, i).every((x) => x === null)) z.bis = i;
    else { const neu: Zeile = { reihe: r, von: i, bis: i }; zeilen.push(neu); offen.set(key, neu); }
  }
  const verfuegbar = nr;
  const puffer = reiheJe.filter((r) => r === undefined).length;
  const zuSpaet = [...new Set(bloecke.filter((b) => b.reihe?.vorKlausur === klausur.datum && b.datum > klausur.datum).map((b) => b.reihe!))];
  const ampel: Ampel = verfuegbar - puffer === 0 ? 'leer' : zuSpaet.length ? 'rot' : puffer === 0 ? 'gelb' : 'gruen';
  return { klausur, name: klausurName(klausur), spalten, zeilen, verfuegbar, verplant: verfuegbar - puffer, puffer, zuSpaet, ampel };
}

export function ampelText(w: WegZurKlausur): string {
  if (w.ampel === 'leer') return 'Noch keine Reihe bis zur Klausur geplant.';
  if (w.ampel === 'rot') return `${w.zuSpaet.map((r) => r.titel || 'Eine Reihe').join(', ')} ${w.zuSpaet.length === 1 ? 'wird' : 'werden'} vor der Klausur nicht fertig.`;
  if (w.ampel === 'gelb') return 'Passt genau, aber ohne Puffer. Ein Ausfall und es wird eng.';
  return `Passt. ${w.puffer} ${w.puffer === 1 ? "Block" : "Blöcke"} Puffer.`;
}

// ---------- Klausur-Assistent ----------

export interface Thema { id: string; titel: string; bloecke: number; an: boolean; herkunft: 'reihe' | 'vorrat' | 'neu' | 'wiederholung'; reihe?: Reihe }

/** Empfehlung: ein Puffer je sechs Blöcke, mindestens einer. */
export const pufferEmpfehlung = (verfuegbar: number) => (verfuegbar <= 2 ? 0 : Math.max(1, Math.floor(verfuegbar / 6)));

export function rechnung(themen: Thema[], verfuegbar: number): { gewaehlt: number; puffer: number; ampel: Ampel } {
  const gewaehlt = themen.filter((t) => t.an).reduce((a, t) => a + Math.max(0, t.bloecke), 0);
  const puffer = verfuegbar - gewaehlt;
  return { gewaehlt, puffer, ampel: gewaehlt === 0 ? 'leer' : puffer < 0 ? 'rot' : puffer < pufferEmpfehlung(verfuegbar) ? 'gelb' : 'gruen' };
}

/**
 * Neue Reihenfolge nach dem Assistenten: begonnene Reihen bleiben vorn, dann die gewählten Themen (markiert „vor der
 * Klausur“), dahinter die übrigen alten Reihen. Gewählte alte Reihen behalten ihre id (Material, Kann-Liste).
 */
export function reihenNachAssistent(alt: Reihe[], begonnen: Set<string>, themen: Thema[], klausurDatum: string, neueId: (i: number) => string, puffer = 0): Reihe[] {
  alt = alt.filter((r) => !(r.puffer && r.vorKlausur === klausurDatum)); // alter Puffer dieser Klausur wird neu gesetzt
  const vorn = alt.filter((r) => begonnen.has(r.id));
  const gewaehlt: Reihe[] = themen.filter((t) => t.an && t.bloecke > 0 && !(t.reihe && begonnen.has(t.reihe.id))).map((t, i) => {
    const r: Reihe = t.reihe ? { ...t.reihe } : { id: neueId(i), titel: t.titel.trim() || 'Thema', bloecke: 1 };
    r.titel = t.titel.trim() || r.titel;
    r.bloecke = t.bloecke;
    r.vorKlausur = klausurDatum;
    return r;
  });
  const genommen = new Set(gewaehlt.map((r) => r.id));
  const rest = alt.filter((r) => !begonnen.has(r.id) && !genommen.has(r.id));
  // Puffer vor der letzten gewählten Reihe (meist die Wiederholung), damit die Wiederholung direkt vor der Klausur liegt
  if (puffer > 0) {
    const p: Reihe = { id: neueId(999), titel: 'Puffer', bloecke: puffer, puffer: true, vorKlausur: klausurDatum };
    const wdh = gewaehlt.findIndex((r) => /wiederholung/i.test(r.titel));
    if (wdh >= 0) gewaehlt.splice(wdh, 0, p); else gewaehlt.push(p);
  }
  return [...vorn, ...gewaehlt, ...rest];
}

// ---------- Formate-Spur ----------

/** Vorschläge zum Anlegen, nur als Startpunkt (Lehrkraft legt die Formate ihres Fachs selbst an). */
export const FORMAT_BEISPIELE: Record<string, string[]> = {
  englisch: ['Mediation', 'Formal letter', 'Describing a chart', 'Comment', 'Summary', 'Discussion (speaking)']
};

const fachKey = (f: string) => f.trim().toLowerCase();
export const formateFuer = (alle: Format[] | undefined, fach: string) => (alle ?? []).filter((f) => fachKey(f.fach) === fachKey(fach));
export const beispieleFuer = (fach: string, schon: Format[]) => (FORMAT_BEISPIELE[fachKey(fach)] ?? []).filter((n) => !schon.some((f) => f.name.toLowerCase() === n.toLowerCase()));

export interface FormatStand { format: Format; eingefuehrt?: string; geuebt: number; zuletzt?: string; geprueft?: string; geplant?: string }

/** Je Format: erster Block (eingeführt), wie oft geübt (bis heute), letzter Block, geprüft, nächster geplanter Block. */
export function formatStaende(formate: Format[], kurs: Pick<Kurs, 'lernstoff' | 'formatGeprueft'>, heute: string): FormatStand[] {
  const tage = Object.keys(kurs.lernstoff).sort();
  return formate.map((f) => {
    const mit = tage.filter((t) => kurs.lernstoff[t]?.formate?.includes(f.id));
    const vorbei = mit.filter((t) => t.slice(0, 10) <= heute); // Schlüssel je Stunde: `datum#2` (E208)
    return { format: f, eingefuehrt: vorbei[0]?.slice(0, 10), geuebt: vorbei.length, zuletzt: vorbei[vorbei.length - 1]?.slice(0, 10), geprueft: kurs.formatGeprueft?.[f.id], geplant: mit.find((t) => t.slice(0, 10) > heute)?.slice(0, 10) };
  });
}

export function formatHinweis(s: FormatStand): string {
  if (!s.eingefuehrt) return s.geplant ? 'eingeplant' : 'noch nicht eingeführt';
  if (s.geprueft) return 'geprüft';
  return s.geuebt === 1 ? 'eingeführt, noch nicht geübt' : `${s.geuebt}-mal geübt`;
}
