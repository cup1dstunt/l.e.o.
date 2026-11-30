// Vorlagen für Tischaufstellungen (E86). Jede Vorlage ist ein Raster; Tische lassen sich danach einzeln ein- und ausschalten.
import type { Daten, EigeneVorlage, Kante, KantenArt, Kurs, Raum, RaumLayout, Sitzplan } from './typen.ts';

export const VORLAGEN: { id: string; name: string; spalten: number; reihen: number; tisch: (s: number, r: number) => boolean }[] = [
  { id: 'reihen', name: 'Reihen (2er-Tische)', spalten: 8, reihen: 5, tisch: (s) => s !== 2 && s !== 5 },
  { id: 'u', name: 'U-Form', spalten: 9, reihen: 6, tisch: (s, r) => (r >= 1 && (s === 0 || s === 8)) || r === 5 },
  { id: 'gruppen', name: 'Gruppentische (4er)', spalten: 8, reihen: 8, tisch: (s, r) => s % 3 !== 2 && r % 3 !== 2 },
  { id: 'doppel-u', name: 'Doppel-U', spalten: 10, reihen: 7, tisch: (s, r) => ((s === 0 || s === 9) && r >= 1) || r === 6 || ((s === 3 || s === 6) && r >= 2 && r <= 4) || (r === 4 && s >= 3 && s <= 6) },
  { id: 'leer', name: 'Eigene (leer)', spalten: 8, reihen: 6, tisch: () => false }
];

export function ausVorlage(id: string): Sitzplan {
  const v = VORLAGEN.find((x) => x.id === id) ?? VORLAGEN[0];
  const tische: boolean[] = [];
  for (let r = 0; r < v.reihen; r++) for (let s = 0; s < v.spalten; s++) tische.push(v.tisch(s, r));
  return { vorlage: v.id, spalten: v.spalten, reihen: v.reihen, tische, belegung: {} };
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

/** Leeres Feld antippen: wird ein freier Platz. Freien Platz antippen: wieder leer. Besetzte Plätze bleiben. */
export function feldUmschalten(plan: Sitzplan, i: number) {
  if (plan.belegung[i]) return;
  plan.tische[i] = !plan.tische[i];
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

/** Raster vergrößern oder verkleinern (oben und rechts in Rasterzählung). Tische, Gänge und Fenster bleiben, wo sie waren. */
export function groesseAendern(plan: Sitzplan, spalten: number, reihen: number): number {
  const sp = Math.max(2, Math.min(14, spalten)), re = Math.max(2, Math.min(12, reihen));
  const tische: boolean[] = [];
  for (let r = 0; r < re; r++) for (let s = 0; s < sp; s++) tische.push(r < plan.reihen && s < plan.spalten ? plan.tische[r * plan.spalten + s] : false);
  return layoutAnwenden(plan, {
    spalten: sp, reihen: re, tische,
    gangSpalten: (plan.gangSpalten ?? []).filter((g) => g < sp - 1),
    gangReihen: (plan.gangReihen ?? []).filter((g) => g < re - 1),
    kanten: plan.kanten
  });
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

/** Neue Tischaufstellung übernehmen. Wer auf einem Feld sitzt, das auch in der neuen Aufstellung ein Tisch ist,
 *  bleibt sitzen; alle anderen kommen nach „Ohne Platz“. Es wird niemand automatisch verteilt. */
export function aufstellungWechseln(alt: Sitzplan, neu: Sitzplan): Sitzplan {
  const belegung: Record<number, string> = {};
  if (alt.spalten === neu.spalten && alt.reihen === neu.reihen) {
    for (const [i, sid] of Object.entries(alt.belegung)) if (neu.tische[Number(i)]) belegung[Number(i)] = sid;
  }
  return { ...neu, belegung, ...(alt.raum ? { raum: alt.raum } : {}) };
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
