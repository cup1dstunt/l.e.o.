// Vorlagen für Tischaufstellungen (E86). Seit E162 ist jedes Feld ein freier Platz: Es gibt keinen Zustand „leer“ mehr,
// die Aufstellung entsteht aus Rastergröße und Gängen; Schüler werden nur noch hineingezogen.
import type { Daten, EigeneVorlage, GruppenRegeln, Kante, KantenArt, Kurs, Raum, RaumLayout, Sitzplan } from './typen.ts';

export const VORLAGEN: { id: string; name: string; spalten: number; reihen: number; gangSpalten?: number[]; gangReihen?: number[] }[] = [
  { id: 'reihen', name: 'Reihen (2er-Tische)', spalten: 6, reihen: 5, gangSpalten: [1, 3] },
  { id: 'gruppen', name: 'Gruppentische (4er)', spalten: 6, reihen: 6, gangSpalten: [1, 3], gangReihen: [1, 3] },
  { id: 'leer', name: 'Raster ohne Gänge', spalten: 6, reihen: 5 }
];

export function ausVorlage(id: string): Sitzplan {
  const v = VORLAGEN.find((x) => x.id === id) ?? VORLAGEN[0];
  return {
    vorlage: v.id, spalten: v.spalten, reihen: v.reihen, tische: Array(v.spalten * v.reihen).fill(true), belegung: {},
    ...(v.gangSpalten ? { gangSpalten: [...v.gangSpalten] } : {}),
    ...(v.gangReihen ? { gangReihen: [...v.gangReihen] } : {})
  };
}

/**
 * Raster neu zusammensetzen (E162): `sp` und `re` nennen für jede neue Spalte bzw. Reihe die alte Nummer (-1 = neu).
 * Alle Felder sind danach freie Plätze, die Belegung wandert mit. Ein Gang bleibt zwischen zwei Spalten, wenn vorher
 * zwischen ihnen einer lag; mit `luecke` wird auch eine herausgenommene Spalte oder Reihe zum Gang (Umstellung alter Pläne).
 */
function umbauen<T extends RaumLayout & { belegung?: Record<number, string> }>(p: T, sp: number[], re: number[], luecke = false): T {
  const gaenge = (alt: number[] | undefined, neu: number[]) => {
    const g = new Set(alt ?? []);
    const out: number[] = [];
    for (let k = 0; k < neu.length - 1; k++) {
      const a = neu[k], b = neu[k + 1];
      if (a < 0 || b < 0) continue;
      let an = luecke && b > a + 1;
      for (let x = a; x < b && !an; x++) if (g.has(x)) an = true;
      if (an) out.push(k);
    }
    return out;
  };
  const gs = gaenge(p.gangSpalten, sp), gr = gaenge(p.gangReihen, re);
  if (p.belegung) {
    const belegung: Record<number, string> = {};
    for (const [k, sid] of Object.entries(p.belegung)) {
      const i = Number(k);
      const s = sp.indexOf(i % p.spalten), r = re.indexOf(Math.floor(i / p.spalten));
      if (s >= 0 && r >= 0) belegung[r * sp.length + s] = sid;
    }
    p.belegung = belegung;
  }
  p.spalten = sp.length;
  p.reihen = re.length;
  p.tische = Array(sp.length * re.length).fill(true);
  if (gs.length) p.gangSpalten = gs; else delete p.gangSpalten;
  if (gr.length) p.gangReihen = gr; else delete p.gangReihen;
  return p;
}

const folge = (n: number) => Array.from({ length: n }, (_, i) => i);
const besetzt = (p: RaumLayout & { belegung?: Record<number, string> }, art: 'spalte' | 'reihe', x: number) =>
  Object.keys(p.belegung ?? {}).some((k) => (art === 'spalte' ? Number(k) % p.spalten : Math.floor(Number(k) / p.spalten)) === x);

/**
 * Alte Pläne umstellen (E162): Spalten und Reihen ganz ohne Tisch waren Gänge und werden zu Gängen, alle übrigen
 * Felder freie Plätze. Niemand verliert seinen Platz. Schon umgestellte Pläne bleiben unverändert.
 */
export function nurFreiePlaetze<T extends RaumLayout & { belegung?: Record<number, string> }>(p: T): T {
  if (p.tische.length === p.spalten * p.reihen && p.tische.every(Boolean)) return p;
  const tisch = (s: number, r: number) => !!p.tische[r * p.spalten + s] || p.belegung?.[r * p.spalten + s] !== undefined;
  const sp = folge(p.spalten).filter((s) => folge(p.reihen).some((r) => tisch(s, r)));
  const re = folge(p.reihen).filter((r) => folge(p.spalten).some((s) => tisch(s, r)));
  if (sp.length < 2 || re.length < 2) return umbauen(p, folge(p.spalten), folge(p.reihen));
  return umbauen(p, sp, re, true);
}

/** Alle Sitzpläne, Räume und eigenen Vorlagen umstellen (beim Laden, E162). */
export function alleUmstellen(d: Pick<Daten, 'einstellungen' | 'kurse'>) {
  for (const k of d.kurse) for (const p of alleSitzplaene(k)) {
    nurFreiePlaetze(p);
    if (p.vorlage === 'u' || p.vorlage === 'doppel-u') p.vorlage = 'leer';
  }
  for (const r of d.einstellungen.raeume ?? []) nurFreiePlaetze(r);
  for (const v of d.einstellungen.eigeneVorlagen ?? []) nurFreiePlaetze(v);
}

/** Nur der Raumaufbau, als Kopie (Tische, Gänge, Fenster, Tür). */
export function layoutVon(p: RaumLayout): RaumLayout {
  return {
    spalten: p.spalten, reihen: p.reihen, tische: [...p.tische],
    ...(p.gangSpalten?.length ? { gangSpalten: [...p.gangSpalten] } : {}),
    ...(p.gangReihen?.length ? { gangReihen: [...p.gangReihen] } : {}),
    ...(p.kanten && Object.keys(p.kanten).length ? { kanten: { ...p.kanten } } : {})
  };
}

/** Sitzplan aus einer eigenen Vorlage; Tische werden kopiert, damit spätere Änderungen die Vorlage nicht verändern. */
export function ausEigener(v: EigeneVorlage): Sitzplan {
  return { vorlage: v.id, ...layoutVon(v), belegung: {} };
}

/** Aktuelle Tischaufstellung als eigene Vorlage (ohne Belegung). */
export function alsVorlage(plan: Sitzplan, id: string, name: string): EigeneVorlage {
  return { id, name, ...layoutVon(plan) };
}

/** Schüler der Reihe nach auf freie Tische setzen (vorne zuerst). */
export function verteilen(plan: Sitzplan, schuelerIds: string[]) {
  plan.belegung = {};
  const frei = plan.tische.map((t, i) => (t ? i : -1)).filter((i) => i >= 0);
  schuelerIds.forEach((id, i) => {
    if (i < frei.length) plan.belegung[frei[i]] = id;
  });
}

/**
 * Schüler auf ein Feld setzen (Ziehen oder Antippen). Ist dort noch kein Tisch, entsteht einer: So lässt sich der
 * Raum auch beim Setzen aufbauen. Sitzt dort schon jemand, wird getauscht (oder er kommt nach „Ohne Platz“).
 */
export function setzen(plan: Sitzplan, sid: string, ziel: number) {
  if (ziel < 0 || ziel >= plan.tische.length) return;
  const alt = Object.entries(plan.belegung).find(([, v]) => v === sid)?.[0];
  if (alt !== undefined && Number(alt) === ziel) return;
  const dort = plan.belegung[ziel];
  if (alt !== undefined) delete plan.belegung[Number(alt)];
  if (dort && alt !== undefined) plan.belegung[Number(alt)] = dort; // tauschen
  plan.tische[ziel] = true;
  plan.belegung[ziel] = sid;
}

/**
 * Raumaufbau auf einen Sitzplan übertragen (andere Größe, andere Tische). Wer auf einem Feld sitzt, das an derselben
 * Stelle (Reihe, Spalte) weiter ein Tisch ist, bleibt sitzen. Gibt zurück, wie viele dadurch keinen Platz mehr haben.
 */
export function layoutAnwenden(plan: Sitzplan, l: RaumLayout): number {
  const belegung: Record<number, string> = {};
  let weg = 0;
  for (const [k, sid] of Object.entries(plan.belegung)) {
    const i = Number(k);
    const r = Math.floor(i / plan.spalten), s = i % plan.spalten;
    const neu = r * l.spalten + s;
    if (r < l.reihen && s < l.spalten && l.tische[neu]) belegung[neu] = sid;
    else weg++;
  }
  const { gangSpalten, gangReihen, kanten, ...rest } = layoutVon(l);
  delete plan.gangSpalten; delete plan.gangReihen; delete plan.kanten;
  Object.assign(plan, rest, gangSpalten ? { gangSpalten } : {}, gangReihen ? { gangReihen } : {}, kanten ? { kanten } : {});
  plan.belegung = belegung;
  return weg;
}

export const GRENZE = { spalte: [2, 14], reihe: [2, 12] } as const;

/**
 * Welche Spalte bzw. Reihe beim Verkleinern wegfällt (E162): nur eine, in der in keinem der Pläne jemand sitzt,
 * zuerst hinten bzw. am Rand mit der höchsten Nummer. -1 = keine frei (dann wird nicht verkleinert).
 */
export function wegfallend(plaene: Sitzplan[], art: 'spalte' | 'reihe'): number {
  const p = plaene[0];
  for (let x = (art === 'spalte' ? p.spalten : p.reihen) - 1; x >= 0; x--) if (!plaene.some((q) => besetzt(q, art, x))) return x;
  return -1;
}

/**
 * Raster um eine Spalte oder Reihe größer oder kleiner machen, für alle Pläne mit diesem Aufbau (derselbe Raum).
 * Größer: neue Spalte bzw. Reihe hinten, lauter freie Plätze. Kleiner: nur eine Spalte bzw. Reihe ohne Schüler fällt
 * weg (siehe `wegfallend`); sitzt überall jemand, bleibt alles, wie es ist. Niemand verliert dabei seinen Platz.
 */
export function rasterAendern(plaene: Sitzplan[], art: 'spalte' | 'reihe', schritt: 1 | -1): 'ok' | 'grenze' | 'besetzt' {
  const p = plaene[0];
  const n = art === 'spalte' ? p.spalten : p.reihen;
  const [min, max] = GRENZE[art];
  if (n + schritt < min || n + schritt > max) return 'grenze';
  let neu: number[];
  if (schritt > 0) neu = [...folge(n), -1];
  else {
    const x = wegfallend(plaene, art);
    if (x < 0) return 'besetzt';
    neu = folge(n).filter((i) => i !== x);
  }
  for (const q of plaene) art === 'spalte' ? umbauen(q, neu, folge(q.reihen)) : umbauen(q, folge(q.spalten), neu);
  return 'ok';
}

/** Gang zwischen zwei Spalten oder Reihen an- und ausschalten (ein Tipp, E146). */
export function gangUmschalten(plan: RaumLayout, art: 'spalte' | 'reihe', g: number) {
  const feld = art === 'spalte' ? 'gangSpalten' : 'gangReihen';
  const alt = plan[feld] ?? [];
  const neu = alt.includes(g) ? alt.filter((x) => x !== g) : [...alt, g].sort((a, b) => a - b);
  if (neu.length) plan[feld] = neu;
  else delete plan[feld];
}

/** Raumkante antippen: Wand → Fenster → Tür → Wand (E146). */
export function kanteUmschalten(plan: RaumLayout, k: Kante) {
  const folge: (KantenArt | undefined)[] = [undefined, 'fenster', 'tuer'];
  const jetzt = plan.kanten?.[k];
  const naechste = folge[(folge.indexOf(jetzt) + 1) % folge.length];
  const kanten = { ...(plan.kanten ?? {}) };
  if (naechste) kanten[k] = naechste;
  else delete kanten[k];
  if (Object.keys(kanten).length) plan.kanten = kanten;
  else delete plan.kanten;
}

// ---------- Räume (E146) ----------

const raumNorm = (r: string | undefined) => (r ?? '').toLowerCase().replace(/\s+/g, '');
export const gleicherRaum = (a: string | undefined, b: string | undefined) => !!raumNorm(a) && raumNorm(a) === raumNorm(b);

/** Alle Sitzordnungen einer Klasse, der Hauptplan zuerst. */
export const alleSitzplaene = (k: Pick<Kurs, 'sitzplan' | 'sitzplaene'>): Sitzplan[] => [k.sitzplan, ...(k.sitzplaene ?? [])];

/** Sitzordnung für einen Raum; gibt es keine eigene, gilt der Hauptplan. */
export function planFuer(k: Pick<Kurs, 'sitzplan' | 'sitzplaene'>, raum: string | undefined): Sitzplan {
  return alleSitzplaene(k).find((p) => gleicherRaum(p.raum, raum)) ?? k.sitzplan;
}

export const raumVon = (d: Pick<Daten, 'einstellungen'>, name: string | undefined): Raum | undefined =>
  (d.einstellungen.raeume ?? []).find((r) => gleicherRaum(r.name, name));

/**
 * Raumaufbau eines Plans für den Raum speichern und auf alle anderen Sitzordnungen in diesem Raum übertragen
 * (alle Klassen). Gibt zurück, wie viele Schüler anderswo dadurch keinen Platz mehr haben.
 */
export function raumSpeichern(d: Pick<Daten, 'einstellungen' | 'kurse'>, quelle: Sitzplan): number {
  if (!quelle.raum) return 0;
  const raum: Raum = { name: raumVon(d, quelle.raum)?.name ?? quelle.raum, ...layoutVon(quelle) };
  d.einstellungen.raeume = [...(d.einstellungen.raeume ?? []).filter((r) => !gleicherRaum(r.name, raum.name)), raum];
  let weg = 0;
  for (const k of d.kurse) for (const p of alleSitzplaene(k)) if (p !== quelle && gleicherRaum(p.raum, raum.name)) weg += layoutAnwenden(p, raum);
  return weg;
}

/**
 * Eine Sitzordnung der Klasse für einen Raum anlegen oder finden. Ist der Hauptplan noch keinem Raum zugeordnet, wird
 * er dieser Raum. Gibt es den Raum schon (andere Klasse), übernimmt der Plan dessen Aufbau; sonst wird der Aufbau
 * des Plans der neue Raum.
 */
export function raumZuordnen(d: Pick<Daten, 'einstellungen' | 'kurse'>, k: Kurs, name: string): Sitzplan {
  const n = name.trim();
  const vorhanden = alleSitzplaene(k).find((p) => gleicherRaum(p.raum, n));
  if (vorhanden) return vorhanden;
  const raum = raumVon(d, n);
  let plan: Sitzplan;
  if (!k.sitzplan.raum) plan = k.sitzplan;
  else {
    plan = ausVorlage('leer');
    k.sitzplaene = [...(k.sitzplaene ?? []), plan];
  }
  plan.raum = raum?.name ?? n;
  if (raum) layoutAnwenden(plan, raum);
  else raumSpeichern(d, plan);
  return plan;
}

/** Sitzordnung eines Raums aus der Klasse nehmen. Der Hauptplan bleibt immer: Er verliert nur den Raum. */
export function raumEntfernen(k: Kurs, plan: Sitzplan) {
  if (plan === k.sitzplan) {
    const naechster = k.sitzplaene?.[0];
    if (naechster) { k.sitzplan = naechster; k.sitzplaene = k.sitzplaene!.slice(1); }
    else delete k.sitzplan.raum;
  } else k.sitzplaene = (k.sitzplaene ?? []).filter((p) => p !== plan);
  if (k.sitzplaene && !k.sitzplaene.length) delete k.sitzplaene;
}

// ---------- Darstellung: Raster mit Gängen in Lehrersicht ----------

export interface Lage { spalten: string; reihen: string; zelle: (i: number) => { spalte: number; reihe: number }; spaltenGaenge: { g: number; spalte: number; an: boolean }[]; reihenGaenge: { g: number; reihe: number; an: boolean }[] }

/**
 * Lage aller Felder im CSS-Raster (Lehrersicht, E91: vorne unten, Spalten gespiegelt). Zwischen je zwei Spalten und
 * Reihen liegt eine eigene Fuge; ist dort ein Gang, wird sie breit. Mit `marken` gibt es oben eine Zeile und links eine
 * Spalte für die Gang-Schalter im Editor.
 * `min` = Mindestbreite einer Tischspalte, `leer` = Breite einer Spalte ganz ohne Tisch.
 */
export function rasterLage(plan: RaumLayout, opt: { min?: number; leer?: string; marken?: boolean } = {}): Lage {
  const { min = 48, leer = 'minmax(8px, 0.35fr)', marken = false } = opt;
  const off = marken ? 1 : 0;
  const gs = new Set(plan.gangSpalten ?? []), gr = new Set(plan.gangReihen ?? []);
  const fuge = (an: boolean) => (an ? 'var(--gang, 28px)' : 'var(--fuge, 6px)');
  const spalten: string[] = marken ? ['24px'] : [];
  const spaltenGaenge: Lage['spaltenGaenge'] = [];
  for (let dc = 0; dc < plan.spalten; dc++) {
    const s = plan.spalten - 1 - dc;
    let tisch = false;
    for (let r = 0; r < plan.reihen; r++) if (plan.tische[r * plan.spalten + s]) tisch = true;
    spalten.push(tisch ? `minmax(${min}px, 1fr)` : leer);
    if (dc < plan.spalten - 1) {
      const g = s - 1; // Fuge zwischen Rasterspalte s-1 und s
      spalten.push(fuge(gs.has(g)));
      spaltenGaenge.push({ g, spalte: off + 2 * dc + 2, an: gs.has(g) });
    }
  }
  const reihen: string[] = marken ? ['24px'] : [];
  const reihenGaenge: Lage['reihenGaenge'] = [];
  for (let dr = 0; dr < plan.reihen; dr++) {
    reihen.push('auto');
    if (dr < plan.reihen - 1) {
      const g = plan.reihen - 2 - dr;
      reihen.push(fuge(gr.has(g)));
      reihenGaenge.push({ g, reihe: off + 2 * dr + 2, an: gr.has(g) });
    }
  }
  return {
    spalten: spalten.join(' '), reihen: reihen.join(' '), spaltenGaenge, reihenGaenge,
    zelle: (i) => {
      const r = Math.floor(i / plan.spalten), s = i % plan.spalten;
      return { spalte: off + 2 * (plan.spalten - 1 - s) + 1, reihe: off + 2 * (plan.reihen - 1 - r) + 1 };
    }
  };
}

/** Neue Tischaufstellung übernehmen. Wer auf einem Feld sitzt, das es an derselben Stelle (Reihe, Spalte) auch in der
 *  neuen Aufstellung gibt, bleibt sitzen; alle anderen kommen nach „Ohne Platz“. Es wird niemand automatisch verteilt. */
export function aufstellungWechseln(alt: Sitzplan, neu: Sitzplan): Sitzplan {
  const plan: Sitzplan = { ...neu, belegung: { ...alt.belegung }, spalten: alt.spalten, reihen: alt.reihen, ...(alt.raum ? { raum: alt.raum } : {}) };
  layoutAnwenden(plan, neu);
  return plan;
}

/** Reihenfolge der Plätze in Lehrersicht (E91): um 180° gedreht, vorne ist unten, links und rechts aus Sicht der Lehrkraft. */
export function lehrersicht(anzahl: number): number[] {
  return Array.from({ length: anzahl }, (_, i) => anzahl - 1 - i);
}

/** Spaltenbreiten fürs Raster (Testrunde B3): Gänge ohne Tisch schmal, Tischspalten mit Mindestbreite,
 *  damit die Namen am Handy lesbar bleiben (lieber waagrecht wischen als „K… Y.“). */
export function spaltenVorlage(plan: Pick<Sitzplan, 'spalten' | 'reihen' | 'tische'>, min = 48, leer = 'minmax(8px, 0.35fr)'): string {
  const spalten: string[] = [];
  for (let sp = 0; sp < plan.spalten; sp++) {
    let tisch = false;
    for (let r = 0; r < plan.reihen; r++) if (plan.tische[r * plan.spalten + sp]) tisch = true;
    spalten.push(tisch ? `minmax(${min}px, 1fr)` : leer);
  }
  return spalten.join(' ');
}

// ---------- Sitzplan-Generator mit Regeln & Klausur-Sitzplan ----------

export interface SitzWunsch {
  vorne?: boolean;
  fest?: boolean;
}

/** Prüft, ob zwei Plätze im Raster direkte Nachbartische sind (ohne Gang dazwischen). */
export function sindNachbarn(plan: Pick<RaumLayout, 'spalten' | 'gangSpalten' | 'gangReihen'>, a: number, b: number): 'seitlich' | 'vorne_hinten' | null {
  const ra = Math.floor(a / plan.spalten), ca = a % plan.spalten;
  const rb = Math.floor(b / plan.spalten), cb = b % plan.spalten;
  if (ra === rb && Math.abs(ca - cb) === 1 && !(plan.gangSpalten ?? []).includes(Math.min(ca, cb))) return 'seitlich';
  if (ca === cb && Math.abs(ra - rb) === 1 && !(plan.gangReihen ?? []).includes(Math.min(ra, rb))) return 'vorne_hinten';
  return null;
}

/** Bewertet eine Sitzordnung anhand von gruppenRegeln (nicht/gern) und Platzwünschen (vorne). */
export function planKosten(
  plan: Pick<RaumLayout, 'spalten' | 'gangSpalten' | 'gangReihen'>,
  belegung: Record<number, string>,
  regeln?: GruppenRegeln,
  wuensche?: Record<string, SitzWunsch>
): number {
  const platzVon = new Map<string, number>();
  for (const [p, sid] of Object.entries(belegung)) platzVon.set(sid, Number(p));

  let k = 0;
  for (const [a, b] of regeln?.nicht ?? []) {
    const pa = platzVon.get(a), pb = platzVon.get(b);
    if (pa === undefined || pb === undefined) continue;
    const art = sindNachbarn(plan, pa, pb);
    if (art === 'seitlich') k += 1000;
    else if (art === 'vorne_hinten') k += 200;
  }
  for (const [a, b] of regeln?.gern ?? []) {
    const pa = platzVon.get(a), pb = platzVon.get(b);
    if (pa === undefined || pb === undefined) continue;
    const art = sindNachbarn(plan, pa, pb);
    if (art !== 'seitlich') k += art === 'vorne_hinten' ? 40 : 100;
  }
  for (const [sid, w] of Object.entries(wuensche ?? {})) {
    if (!w.vorne) continue;
    const p = platzVon.get(sid);
    if (p === undefined) continue;
    const r = Math.floor(p / plan.spalten);
    if (r > 1) k += 300 * (r - 1);
  }
  return k;
}

function mischen<T>(arr: T[], rnd: () => number): T[] {
  const kopie = [...arr];
  for (let i = kopie.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [kopie[i], kopie[j]] = [kopie[j], kopie[i]];
  }
  return kopie;
}

/**
 * Zufällig verteilen mit Berücksichtigung von „nicht zusammen“ / „gern zusammen“ (gruppenRegeln),
 * „vorne sitzen“ (Reihe 0/1) und „fester Platz“ (bleibt stehen).
 */
export function zufallMitRegeln(
  plan: Sitzplan,
  schuelerIds: string[],
  opt?: { regeln?: GruppenRegeln; wuensche?: Record<string, SitzWunsch>; rnd?: () => number }
): { gesetzt: number; kosten: number } {
  const rnd = opt?.rnd ?? Math.random;
  const wuensche = opt?.wuensche ?? {};
  const gueltig = new Set(schuelerIds);
  const neu: Record<number, string> = {};
  const festIds = new Set<string>();

  for (const [k, sid] of Object.entries(plan.belegung)) {
    const i = Number(k);
    if (gueltig.has(sid) && wuensche[sid]?.fest && plan.tische[i]) {
      neu[i] = sid;
      festIds.add(sid);
    }
  }

  const freiePlaetze = plan.tische.map((t, i) => (t && !neu[i] ? i : -1)).filter((i) => i >= 0);
  const restGemischt = mischen(schuelerIds.filter((id) => !festIds.has(id)), rnd);
  // Vorne-Wünsche zuerst in die vorderen Plätze setzen als gute Startlösung
  const rest = [
    ...restGemischt.filter((id) => wuensche[id]?.vorne),
    ...restGemischt.filter((id) => !wuensche[id]?.vorne)
  ];

  rest.forEach((id, idx) => {
    if (idx < freiePlaetze.length) neu[freiePlaetze[idx]] = id;
  });

  let k = planKosten(plan, neu, opt?.regeln, wuensche);
  if (freiePlaetze.length >= 2 && rest.length >= 1) {
    for (let t = 0; t < 2500 && k > 0; t++) {
      const a = Math.floor(rnd() * freiePlaetze.length);
      let b = Math.floor(rnd() * (freiePlaetze.length - 1));
      if (b >= a) b++;
      const pa = freiePlaetze[a], pb = freiePlaetze[b];
      if (!neu[pa] && !neu[pb]) continue;
      const sa = neu[pa], sb = neu[pb];
      if (sb !== undefined) neu[pa] = sb; else delete neu[pa];
      if (sa !== undefined) neu[pb] = sa; else delete neu[pb];
      const nk = planKosten(plan, neu, opt?.regeln, wuensche);
      if (nk <= k) k = nk;
      else {
        if (sa !== undefined) neu[pa] = sa; else delete neu[pa];
        if (sb !== undefined) neu[pb] = sb; else delete neu[pb];
      }
    }
  }

  plan.belegung = neu;
  return { gesetzt: Object.keys(neu).length, kosten: k };
}

/**
 * Ein-Klick-Klausur-Sitzplan: verteilt Schüler mit möglichst großem Abstand (Schachbrett / Einzelplätze).
 */
export function klausurSitzplan(
  plan: Sitzplan,
  schuelerIds: string[],
  opt?: { rnd?: () => number }
): { gesetzt: number; ohnePlatz: number } {
  const rnd = opt?.rnd ?? Math.random;
  const freie = plan.tische.map((t, i) => (t ? i : -1)).filter((i) => i >= 0);
  const gerade: number[] = [];
  const ungerade: number[] = [];
  for (const i of freie) {
    const r = Math.floor(i / plan.spalten), c = i % plan.spalten;
    if ((r + c) % 2 === 0) gerade.push(i);
    else ungerade.push(i);
  }
  const primaer = gerade.length >= ungerade.length ? gerade : ungerade;
  const sekundaer = gerade.length >= ungerade.length ? ungerade : gerade;

  const belegt = new Set<number>();
  const gewaehlt: number[] = [];
  for (const p of primaer) {
    if (gewaehlt.length >= schuelerIds.length) break;
    gewaehlt.push(p);
    belegt.add(p);
  }

  // Falls mehr Schüler als Schachbrett-Plätze: restliche Plätze nach geringster Nachbardichte wählen
  if (gewaehlt.length < schuelerIds.length) {
    const nachbarZahl = (p: number) => {
      let n = 0;
      for (const b of belegt) if (sindNachbarn(plan, p, b)) n++;
      return n;
    };
    const restSortiert = [...sekundaer];
    while (gewaehlt.length < schuelerIds.length && restSortiert.length) {
      restSortiert.sort((a, b) => nachbarZahl(a) - nachbarZahl(b) || a - b);
      const naechster = restSortiert.shift()!;
      gewaehlt.push(naechster);
      belegt.add(naechster);
    }
  }

  const gemischt = mischen(schuelerIds, rnd);
  plan.belegung = {};
  gewaehlt.forEach((p, idx) => {
    if (idx < gemischt.length) plan.belegung[p] = gemischt[idx];
  });

  return {
    gesetzt: Object.keys(plan.belegung).length,
    ohnePlatz: Math.max(0, schuelerIds.length - freie.length)
  };
}
