// Lernlandkarte (E278): der Weg durch eine Reihe als Etappen mit Stationen (Pflicht, Wahl, Extra). L.E.O. ordnet selbst an,
// die Lehrkraft bestimmt nur die Reihenfolge. „Ich kann …“-Punkte gibt es nur einmal: Karten einer Klasse halten sie in der
// verknüpften Kann-Liste, Karten der Sammlung in sich selbst, in beiden Fällen mit `stationId`. Keine Note.
// Reine Funktionen, tests/lernkarte.test.ts.
import type { KannListe, KannPunkt, Kurs, LernEtappe, Lernkarte, LernStation } from './typen.ts';
import { neueKannListe } from './kannliste.ts';

export const MAX_ETAPPEN = 12;
export const MAX_STATIONEN = 40; // je Karte
export const ART_NAME = { pflicht: 'Pflicht', wahl: 'Wahl', extra: 'Extra' } as const;
export type NeueId = () => string;

export function neueStation(id: string, titel = ''): LernStation {
  return { id, titel, art: 'pflicht' };
}

export function neueKarte(neueId: NeueId, titel: string, jetzt = new Date()): Lernkarte {
  return {
    id: neueId(), titel, erstellt: jetzt.toISOString(),
    etappen: [{ id: neueId(), titel: 'Los geht’s', stationen: [] }, { id: neueId(), titel: 'Ziel', stationen: [] }]
  };
}

export const stationen = (k: Pick<Lernkarte, 'etappen'>) => k.etappen.flatMap((e) => e.stationen);
export const blockText = (s: Pick<LernStation, 'block' | 'blockBis'>) =>
  !s.block ? '' : s.blockBis && s.blockBis > s.block ? `Block ${s.block}–${s.blockBis}` : `Block ${s.block}`;
export const hier = (s: Pick<LernStation, 'block' | 'blockBis'>, nr: number | undefined) => !!s.block && !!nr && nr >= s.block && nr <= (s.blockBis ?? s.block);

/** Aufeinanderfolgende Wahl-Stationen stehen nebeneinander, alles andere untereinander. */
export function reihenweise(liste: LernStation[]): LernStation[][] {
  const raus: LernStation[][] = [];
  for (const s of liste) {
    const davor = raus[raus.length - 1];
    if (s.art === 'wahl' && davor?.[0].art === 'wahl' && davor.length < 3) davor.push(s);
    else raus.push([s]);
  }
  return raus;
}

// ---------- „Ich kann“-Punkte ----------
/** Die Liste, in der die Punkte dieser Karte liegen (nur lesen). */
export function punkteVon(k: Lernkarte, kurs?: Pick<Kurs, 'kannListen'>): KannPunkt[] {
  if (!kurs) return k.punkte ?? [];
  return kurs.kannListen?.find((l) => l.id === k.kannId)?.punkte ?? [];
}

/** Zum Ändern: legt die Liste an, falls es sie noch nicht gibt. */
export function punkteZumAendern(k: Lernkarte, kurs: Kurs | undefined, neueId: NeueId): KannPunkt[] {
  if (!kurs) return (k.punkte ??= []);
  let l = kurs.kannListen?.find((x) => x.id === k.kannId);
  if (!l) {
    const neu: KannListe = neueKannListe(neueId(), k.titel || 'Lernlandkarte', k.reiheId ? { reiheId: k.reiheId } : {});
    kurs.kannListen = [neu, ...(kurs.kannListen ?? [])];
    k.kannId = neu.id;
    l = kurs.kannListen[0];
  }
  return l.punkte;
}

/** Punkte je Station; `ohne` sind Punkte ohne (vorhandene) Station. */
export function punkteJeStation(k: Lernkarte, punkte: KannPunkt[]) {
  const je = new Map<string, KannPunkt[]>(stationen(k).map((s) => [s.id, []]));
  const ohne: KannPunkt[] = [];
  for (const p of punkte) ((p.stationId && je.get(p.stationId)) || ohne).push(p);
  return { je, ohne };
}

// ---------- Reihenfolge ----------
export function finde(k: Lernkarte, id: string): { e: LernEtappe; i: number; s: LernStation } | undefined {
  for (const e of k.etappen) {
    const i = e.stationen.findIndex((s) => s.id === id);
    if (i >= 0) return { e, i, s: e.stationen[i] };
  }
}

/** Eine Station einen Platz nach oben oder unten, über Etappengrenzen hinweg. */
export function schieben(k: Lernkarte, id: string, um: -1 | 1) {
  const x = finde(k, id);
  if (!x) return;
  const j = x.i + um;
  if (j >= 0 && j < x.e.stationen.length) {
    x.e.stationen.splice(x.i, 1);
    x.e.stationen.splice(j, 0, x.s);
    return;
  }
  const ziel = k.etappen[k.etappen.indexOf(x.e) + um];
  if (!ziel) return;
  x.e.stationen.splice(x.i, 1);
  if (um < 0) ziel.stationen.push(x.s);
  else ziel.stationen.unshift(x.s);
}

/** Ziehen: Station vor eine andere oder ans Ende einer Etappe legen. */
export function verschieben(k: Lernkarte, id: string, etappeId: string, vorId?: string) {
  const x = finde(k, id);
  const ziel = k.etappen.find((e) => e.id === etappeId);
  if (!x || !ziel || id === vorId) return;
  x.e.stationen.splice(x.i, 1);
  const i = vorId ? ziel.stationen.findIndex((s) => s.id === vorId) : -1;
  ziel.stationen.splice(i < 0 ? ziel.stationen.length : i, 0, x.s);
}

// ---------- Entwurf aus der Reihenplanung ----------
/** Je Thema eine Station; gleiche Themen in aufeinanderfolgenden Blöcken werden eine. `themen[i]` gehört zu Block i+1. */
export function entwurfAusReihe(neueId: NeueId, titel: string, reiheId: string, themen: string[], klausur: boolean): Lernkarte {
  const liste: LernStation[] = [];
  themen.forEach((t, i) => {
    const x = t.trim();
    const davor = liste[liste.length - 1];
    if (!x) return;
    if (davor && davor.titel === x && (davor.blockBis ?? davor.block) === i) davor.blockBis = i + 1;
    else liste.push({ ...neueStation(neueId(), x), block: i + 1 });
  });
  const k = neueKarte(neueId, titel || 'Lernlandkarte');
  k.reiheId = reiheId;
  k.etappen[0].stationen = liste.slice(0, MAX_STATIONEN);
  if (klausur) k.etappen[1].stationen = [neueStation(neueId(), 'Klausur')];
  return k;
}

// ---------- Kopieren (Sammlung ↔ Klasse) ----------
/**
 * Unabhängige Kopie mit neuen Kennungen. Punkte liegen danach in `punkte`; Block, Reihe und Material der Klasse
 * gehören zur alten Planung und gehen nicht mit.
 */
export function kopie(k: Lernkarte, punkte: KannPunkt[], neueId: NeueId, jetzt = new Date()): Lernkarte {
  const ids = new Map<string, string>();
  const etappen = k.etappen.map((e) => ({
    id: neueId(), titel: e.titel,
    stationen: e.stationen.map((s) => {
      const id = neueId();
      ids.set(s.id, id);
      return { id, titel: s.titel, art: s.art, ...(s.links?.length ? { links: s.links.map((l) => ({ ...l })) } : {}), ...(s.rundeId ? { rundeId: s.rundeId } : {}) };
    })
  }));
  return {
    id: neueId(), titel: k.titel, ...(k.fach ? { fach: k.fach } : {}), erstellt: jetzt.toISOString(), etappen,
    punkte: punkte.map((p) => ({ id: neueId(), text: p.text, level: p.level, bereich: p.bereich, ...(p.stationId && ids.has(p.stationId) ? { stationId: ids.get(p.stationId) } : {}) }))
  };
}

/** Kopie in eine Klasse legen: die Punkte wandern in eine neue Kann-Liste der Klasse. */
export function inKlasse(vorlage: Lernkarte, kurs: Kurs, neueId: NeueId): Lernkarte {
  const k = kopie(vorlage, vorlage.punkte ?? [], neueId);
  const punkte = k.punkte!;
  delete k.punkte;
  if (punkte.length) punkteZumAendern(k, kurs, neueId).push(...punkte);
  kurs.lernkarten = [...(kurs.lernkarten ?? []), k];
  return k;
}

// ---------- Als Datei teilen ----------
export const DATEI_FORMAT = 'leo-lernlandkarte';
export const MAX_DATEI = 500_000;
export const linkOk = (u: string) => /^https?:\/\/\S+$/i.test(u) && u.length <= 500;

export function alsDatei(k: Lernkarte, punkte: KannPunkt[]): string {
  const c = kopie(k, punkte, zaehler());
  for (const s of stationen(c)) delete s.rundeId; // Quizze liegen nur in der eigenen Sammlung
  const { id: _i, erstellt: _e, ...karte } = c;
  return JSON.stringify({ format: DATEI_FORMAT, version: 1, karte });
}
const zaehler = (): NeueId => { let n = 0; return () => 'i' + ++n; };

/** Datei lesen: nur bekannte Felder mit Grenzen, alle Kennungen neu. Wirft mit verständlichem Text. */
export function ausDatei(inhalt: string, neueId: NeueId): Lernkarte {
  const falsch = () => new Error('Das ist keine Lernlandkarte aus L.E.O.');
  if (inhalt.length > MAX_DATEI) throw new Error('Die Datei ist zu groß.');
  let j: any;
  try { j = JSON.parse(inhalt); } catch { throw falsch(); }
  if (j?.format !== DATEI_FORMAT || j.version !== 1 || !Array.isArray(j.karte?.etappen)) throw falsch();
  const t = (x: unknown, max: number) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, max) : '');
  let n = 0;
  const etappen: LernEtappe[] = j.karte.etappen.slice(0, MAX_ETAPPEN).map((e: any) => ({
    id: t(e?.id, 40), titel: t(e?.titel, 80),
    stationen: (Array.isArray(e?.stationen) ? e.stationen : []).filter(() => n++ < MAX_STATIONEN).map((s: any) => {
      const links = (Array.isArray(s?.links) ? s.links : []).slice(0, 5)
        .map((l: any) => ({ titel: t(l?.titel, 80), url: t(l?.url, 500) })).filter((l: { url: string }) => linkOk(l.url));
      return { id: t(s?.id, 40), titel: t(s?.titel, 120), art: s?.art === 'wahl' || s?.art === 'extra' ? s.art : 'pflicht', ...(links.length ? { links } : {}) };
    })
  }));
  const punkte: KannPunkt[] = (Array.isArray(j.karte.punkte) ? j.karte.punkte : []).slice(0, 60).map((p: any) => ({
    id: '', text: t(p?.text, 240), level: p?.level === 2 || p?.level === 3 ? p.level : 1,
    bereich: p?.bereich === 'ueber' ? 'ueber' : 'fach', ...(t(p?.stationId, 40) ? { stationId: t(p.stationId, 40) } : {})
  })).filter((p: KannPunkt) => p.text);
  if (!etappen.length) throw falsch();
  return kopie({ id: '', erstellt: '', titel: t(j.karte.titel, 120) || 'Lernlandkarte', ...(t(j.karte.fach, 60) ? { fach: t(j.karte.fach, 60) } : {}), etappen }, punkte, neueId);
}
