// Planung aufgewertet (P28, E224): Vorbereitungsstand je Stunde, Woche über alle Klassen, Nachrücken bei Ausfall,
// Soll/Ist am Stundenende, Übernehmen aus einer anderen Klasse oder aus „Meine Reihen“, Kursplan zum Drucken.
// Reine Regeln ohne Speicher und Browser, getestet in tests/planung.test.ts.
import type { Daten, GespeicherteReihe, Kurs, Lernstoff, Material, Reihe } from './typen.ts';
import { semesterPlan, halbjahre, aktuellesHalbjahr, type PlanBlock } from './semester.ts';
import { ablaufLesen } from './ablauf.ts';
import { isoDatum } from './hilfen.ts';

/** Felder, die zur Planung einer Stunde gehören. Stand, Exit-Ticket, Mitmachen und Methodenstand sind Live-Daten und bleiben. */
export const PLAN_FELDER = ['text', 'ziel', 'hausaufgabe', 'ablauf', 'taetigkeiten', 'methoden', 'methodenPlan', 'formate', 'klausurStoff', 'runden', 'fragen', 'tafel', 'vorbereitet'] as const;
type PlanFeld = (typeof PLAN_FELDER)[number];

const voll = (v: unknown) => (Array.isArray(v) ? v.length > 0 : typeof v === 'string' ? v.trim().length > 0 : v !== undefined && v !== null);

/** Steht für diese Stunde irgendetwas geplant? */
export function hatPlan(e: Partial<Lernstoff> | undefined): boolean {
  return !!e && PLAN_FELDER.some((f) => f !== 'vorbereitet' && voll(e[f]));
}

export type Vorbereitung = 'fertig' | 'thema' | 'leer';
/** Eine bewusst abgeschlossene Kurzplanung zählt wie eine Stunde mit Thema und Ablauf. */
export function vorbereitung(e: Partial<Lernstoff> | undefined): Vorbereitung {
  if (!hatPlan(e)) return 'leer';
  return e!.vorbereitet || (e!.text?.trim() && ablaufLesen(e!.ablauf).length) ? 'fertig' : 'thema';
}

/** Kopie der Planungsfelder (ohne leere), z. B. zum Verschieben oder Übernehmen. */
export function planFelder(e: Partial<Lernstoff> | undefined, ohne: PlanFeld[] = []): Partial<Lernstoff> {
  const aus: Partial<Lernstoff> = {};
  if (!e) return aus;
  for (const f of PLAN_FELDER) if (!ohne.includes(f) && voll(e[f])) (aus as Record<string, unknown>)[f] = JSON.parse(JSON.stringify(e[f]));
  if (!hatPlan(aus)) delete aus.vorbereitet;
  return aus;
}

/** Planungsfelder eines Eintrags ersetzen, Live-Daten (Stand, Mitmachen …) bleiben. */
export function planSetzen(kurs: Kurs, schluessel: string, neu: Partial<Lernstoff>) {
  const e = (kurs.lernstoff[schluessel] ??= { text: '', hausaufgabe: '' });
  for (const f of PLAN_FELDER) delete (e as unknown as Record<string, unknown>)[f];
  e.text = '';
  e.hausaufgabe = '';
  Object.assign(e, JSON.parse(JSON.stringify(neu)));
  delete e.ausfallOk;
}

// ---------- Woche über alle Klassen (PL1) ----------

export interface WochenStunde { kurs: Kurs; block: PlanBlock }

/** Montag der Woche eines Tages. */
export function montag(iso: string): string {
  const t = new Date(iso + 'T12:00');
  t.setDate(t.getDate() - ((t.getDay() + 6) % 7));
  return isoDatum(t);
}
export function plusTage(iso: string, n: number): string {
  const t = new Date(iso + 'T12:00');
  t.setDate(t.getDate() + n);
  return isoDatum(t);
}

/** Alle Blöcke der Klassen in der Woche ab `mo` (Ferien ohne), nach Tag und Uhrzeit. */
export function wocheStunden(d: Daten, kurse: Kurs[], mo: string, heute: string): WochenStunde[] {
  const so = plusTage(mo, 6);
  const hjs = halbjahre(d).filter((h) => h.von <= so && h.bis >= mo);
  const aus: WochenStunde[] = [];
  for (const kurs of kurse) {
    for (const hj of hjs) {
      for (const b of semesterPlan(d, kurs, hj, heute).bloecke) {
        if (b.datum >= mo && b.datum <= so && b.zustand !== 'frei') aus.push({ kurs, block: b });
      }
    }
  }
  return aus.sort((a, b) => (a.block.datum + a.block.beginn).localeCompare(b.block.datum + b.block.beginn) || a.kurs.name.localeCompare(b.kurs.name));
}

/** Klausur oder Test an diesem Block (aus dem Notenbuch), mit Dauer. */
export function pruefungAm(b: PlanBlock): { name: string; art: string; minuten?: number } | undefined {
  const l = b.leistungen.find((x) => x.art === 'Klausur') ?? b.leistungen.find((x) => x.art === 'Test');
  if (l) return { name: l.name, art: l.art, minuten: Number(l.klausur?.dauer) || undefined };
  return b.klausur ? { name: 'Klausur (WebUntis)', art: 'Klausur' } : undefined;
}

export interface WochenZahlen { stunden: number; fertig: number; thema: number; leer: number; ausfall: number; klausur: number; offenBisMorgen: number }
export function wochenZahlen(liste: WochenStunde[], heute: string): WochenZahlen {
  const z: WochenZahlen = { stunden: 0, fertig: 0, thema: 0, leer: 0, ausfall: 0, klausur: 0, offenBisMorgen: 0 };
  const morgen = plusTage(heute, 1);
  for (const { kurs, block: b } of liste) {
    z.stunden++;
    if (b.zustand === 'ausfall') { z.ausfall++; continue; }
    if (pruefungAm(b)) { z.klausur++; continue; }
    const v = vorbereitung(kurs.lernstoff[b.schluessel]);
    z[v]++;
    if (v !== 'fertig' && b.datum >= heute && b.datum <= morgen) z.offenBisMorgen++;
  }
  return z;
}

// ---------- Nachrücken bei Ausfall (PL4) und Soll/Ist (PL5) ----------

/** Ausgefallene Blöcke mit Planung, nach denen L.E.O. fragt (höchstens zwei Wochen zurück). */
export function nachrueckFragen(kurs: Kurs, bloecke: PlanBlock[], heute: string): PlanBlock[] {
  const ab = plusTage(heute, -14);
  return bloecke.filter((b) => b.zustand === 'ausfall' && b.datum >= ab && hatPlan(kurs.lernstoff[b.schluessel]) && !kurs.lernstoff[b.schluessel]?.ausfallOk);
}

const folgeVon = (bloecke: PlanBlock[], von: string) => bloecke.filter((b) => b.zustand === 'unterricht' && !b.klausur && b.schluessel > von);
const stundenMaterial = (material: Material[], kursId: string, s: string) => material.filter((m) => m.kursId === kursId && m.ort === 'stunde' && m.datum === s).length;

/** Zustand vor einer Änderung, um sie zurückzunehmen. */
function merken(kurs: Kurs, material: Material[], schluessel: string[]) {
  const alt = new Map(schluessel.map((s) => [s, kurs.lernstoff[s] ? JSON.parse(JSON.stringify(kurs.lernstoff[s])) as Lernstoff : undefined]));
  const orte = new Map(material.filter((m) => m.kursId === kurs.id && m.ort === 'stunde').map((m) => [m, m.datum]));
  return () => {
    for (const [s, e] of alt) { if (e) kurs.lernstoff[s] = e; else delete kurs.lernstoff[s]; }
    for (const [m, dt] of orte) m.datum = dt;
  };
}

export interface Ergebnis { ok: true; anzahl: number; bis?: string; zurueck: () => void }
export interface Fehler { ok: false; grund: string }

/**
 * Alles ab `von` eine Stunde nachrücken: Planung und Stunden-Material von `von` wandern auf den nächsten
 * Unterrichtsblock, dessen Planung weiter auf den übernächsten … bis zum ersten leeren Block (der nimmt den Rest auf).
 * Klausurblöcke werden übersprungen. `behalten`: `von` behält sein Thema (Stunde fand statt, wurde aber nicht geschafft).
 */
export function nachruecken(kurs: Kurs, bloecke: PlanBlock[], von: string, material: Material[], behalten = false): Ergebnis | Fehler {
  const folge = folgeVon(bloecke, von);
  const kette = [von];
  let frei = false;
  for (const b of folge) {
    kette.push(b.schluessel);
    if (!hatPlan(kurs.lernstoff[b.schluessel]) && !stundenMaterial(material, kurs.id, b.schluessel)) { frei = true; break; }
  }
  if (kette.length < 2) return { ok: false, grund: 'Kein weiterer Unterrichtsblock im Halbjahr.' };
  if (!frei) return { ok: false, grund: 'Bis zum Halbjahresende ist jeder Block verplant. Eine Reihe um einen Block kürzen oder einen Block frei machen.' };
  const zurueck = merken(kurs, material, kette);
  for (let i = kette.length - 1; i >= 1; i--) {
    planSetzen(kurs, kette[i], planFelder(kurs.lernstoff[kette[i - 1]]));
    for (const m of material) if (m.kursId === kurs.id && m.ort === 'stunde' && m.datum === kette[i - 1]) m.datum = kette[i];
  }
  const quelle = kurs.lernstoff[von];
  if (quelle && !behalten) { planSetzen(kurs, von, {}); }
  if (quelle && behalten) quelle.geschafft = 'nein';
  return { ok: true, anzahl: kette.length - 1, bis: kette[kette.length - 1], zurueck };
}

/** Nur diese Stunde auf den nächsten Block legen, wenn der noch leer ist. */
export function nurAufNaechste(kurs: Kurs, bloecke: PlanBlock[], von: string, material: Material[]): Ergebnis | Fehler {
  const n = folgeVon(bloecke, von)[0];
  if (!n) return { ok: false, grund: 'Kein weiterer Unterrichtsblock im Halbjahr.' };
  if (hatPlan(kurs.lernstoff[n.schluessel])) return { ok: false, grund: 'Der nächste Block ist schon verplant.' };
  const zurueck = merken(kurs, material, [von, n.schluessel]);
  planSetzen(kurs, n.schluessel, planFelder(kurs.lernstoff[von]));
  for (const m of material) if (m.kursId === kurs.id && m.ort === 'stunde' && m.datum === von) m.datum = n.schluessel;
  planSetzen(kurs, von, {});
  return { ok: true, anzahl: 1, bis: n.schluessel, zurueck };
}

/** Planung bleibt am ausgefallenen Tag, L.E.O. fragt nicht mehr. */
export function ausfallLassen(kurs: Kurs, von: string) {
  const e = kurs.lernstoff[von];
  if (e) e.ausfallOk = true;
}

/** Nächster Unterrichtsblock nach `von` (ohne Klausur). */
export const naechsterNach = (bloecke: PlanBlock[], von: string) => folgeVon(bloecke, von)[0];

/**
 * Teilweise geschafft: die Phasen ab `abPhase` kommen an den Anfang des nächsten Blocks, das Thema mit.
 * Gibt den Vorschlag für „Wo wir stehengeblieben sind“ zurück.
 */
export function restAufNaechste(kurs: Kurs, von: string, nach: string, abPhase: number): { stand: string; zurueck: () => void } | undefined {
  const q = kurs.lernstoff[von];
  const phasen = ablaufLesen(q?.ablauf);
  const rest = phasen.slice(abPhase);
  if (!q || !rest.length || abPhase < 0 || !Number.isInteger(abPhase) || nach <= von) return undefined;
  if (q.phasenstand ? q.phasenstand.ziel : q.geschafft === 'teil' || q.geschafft === 'nein') return undefined;
  const zurueck = merken(kurs, [], [von, nach]);
  const z = (kurs.lernstoff[nach] ??= { text: '', hausaufgabe: '' });
  const zeilen = rest.map((p) => `${p.min} ${p.titel}`);
  z.ablauf = [...zeilen, ...(z.ablauf?.trim() ? [z.ablauf.trim()] : [])].join('\n');
  const thema = q.text.trim();
  if (thema && !z.text.includes(thema)) z.text = z.text.trim() ? `Rest: ${thema} · ${z.text.trim()}` : thema;
  q.phasenstand = { erledigt: phasen.slice(0, abPhase).map(p => p.titel), offen: rest.map(p => p.titel), ziel: nach };
  q.geschafft = 'teil';
  return { stand: `Weiter mit ${rest[0].titel}${thema ? ` (${thema})` : ''}.`, zurueck };
}

// ---------- Übernehmen, Meine Reihen, Parallelklasse (PL6, PL7) ----------

export interface ReiheMitStunden { reihe: Reihe; stunden: Partial<Lernstoff>[]; material: Material[] }

/** Die Reihen einer Klasse mit ihren Stundenblättern (Block 1 … n) und ihrem Material im laufenden Halbjahr. */
export function reihenMitStunden(d: Daten, kurs: Kurs, heute: string): ReiheMitStunden[] {
  const plan = semesterPlan(d, kurs, aktuellesHalbjahr(d, heute), heute);
  return (kurs.reihen ?? []).map((r) => {
    const bl = plan.bloecke.filter((b) => b.reihe?.id === r.id);
    const stunden = Array.from({ length: r.bloecke }, (_, i) => {
      const b = bl.find((x) => x.nr === i + 1);
      return b ? planFelder(kurs.lernstoff[b.schluessel], ['klausurStoff']) : {};
    });
    const material = d.material.filter((m) => m.kursId === kurs.id && ((m.ort === 'reihe' && m.reiheId === r.id) || (m.ort === 'stunde' && bl.some((b) => b.schluessel === m.datum))))
      .map((m) => ({ ...m, ...(m.ort === 'stunde' ? { datum: String((bl.find((b) => b.schluessel === m.datum)?.nr ?? 1)) } : {}) }));
    return { reihe: r, stunden, material };
  });
}

/** Reihe für „Meine Reihen“ sichern (ohne Material, die Dateien gehören zur Klasse). */
export function reiheSichern(d: Daten, kurs: Kurs, reiheId: string, heute: string, id: string, jetzt = new Date()): GespeicherteReihe | undefined {
  const x = reihenMitStunden(d, kurs, heute).find((r) => r.reihe.id === reiheId);
  if (!x) return undefined;
  return { id, titel: x.reihe.titel || 'Reihe', fach: kurs.fach, bloecke: x.reihe.bloecke, ...reihenziele(x.reihe), stunden: x.stunden, herkunft: kurs.name, gespeichert: jetzt.toISOString() };
}

function reihenziele(r: Pick<Reihe, 'faehigkeiten'>) {
  return r.faehigkeiten?.length ? { faehigkeiten: [...r.faehigkeiten] } : {};
}

export const ausGespeichert = (g: GespeicherteReihe): ReiheMitStunden => ({ reihe: { id: g.id, titel: g.titel, bloecke: g.bloecke, ...reihenziele(g) }, stunden: g.stunden, material: [] });

/**
 * Reihen in eine Klasse übernehmen: sie kommen hinten an die Planung, ihre Stundenblätter auf die Blöcke, auf die die
 * Reihen fallen (schon geplante Blöcke bleiben unberührt), Material als Kopie. Noten und Schüler nie.
 */
export function uebernehmen(d: Daten, ziel: Kurs, quellen: ReiheMitStunden[], heute: string, neueId: () => string, jetzt = new Date()) {
  const neu = quellen.map((q) => ({ q, r: { id: neueId(), titel: q.reihe.titel, bloecke: q.reihe.bloecke, ...reihenziele(q.reihe), ...(q.reihe.herkunft ? { herkunft: q.reihe.herkunft } : {}) } as Reihe }));
  ziel.reihen = [...(ziel.reihen ?? []), ...neu.map((x) => x.r)];
  const plan = semesterPlan(d, ziel, aktuellesHalbjahr(d, heute), heute);
  let stunden = 0, material = 0;
  for (const { q, r } of neu) {
    const bl = plan.bloecke.filter((b) => b.reihe?.id === r.id);
    for (const b of bl) {
      const s = q.stunden[(b.nr ?? 1) - 1];
      if (s && hatPlan(s) && !hatPlan(ziel.lernstoff[b.schluessel])) { planSetzen(ziel, b.schluessel, s); stunden++; }
    }
    for (const m of q.material) {
      const ort = m.ort === 'stunde' ? bl.find((b) => String(b.nr) === m.datum)?.schluessel : undefined;
      const { gezeigt: _g, ...rest } = m;
      if (m.ort === 'reihe') d.material.push({ ...rest, id: neueId(), kursId: ziel.id, reiheId: r.id, erstellt: jetzt.toISOString() });
      else if (ort) d.material.push({ ...rest, id: neueId(), kursId: ziel.id, ort: 'stunde', datum: ort, erstellt: jetzt.toISOString() });
      else continue;
      material++;
    }
  }
  const passt = plan.stand.filter((s) => neu.some((x) => x.r === s.reihe));
  return { reihen: neu.length, stunden, material, fehlt: passt.reduce((a, s) => a + s.fehlt, 0), bis: passt.at(-1)?.bis };
}

/** Stundenblatt in die Parallelklasse: gleiche Reihe (Titel) und gleicher Block der Reihe. */
export function inParallel(quelle: Kurs, block: PlanBlock, ziel: Kurs, zielBloecke: PlanBlock[]): { ok: true; schluessel: string; ueberschrieben: boolean } | Fehler {
  if (!block.reihe) return { ok: false, grund: 'Die Stunde liegt in keiner Reihe.' };
  const titel = block.reihe.titel.trim().toLowerCase();
  const r = ziel.reihen?.find((x) => x.titel.trim().toLowerCase() === titel);
  if (!r) return { ok: false, grund: `In ${ziel.name} gibt es keine Reihe „${block.reihe.titel}“.` };
  const z = zielBloecke.find((b) => b.reihe?.id === r.id && b.nr === block.nr);
  if (!z) return { ok: false, grund: `Block ${block.nr} der Reihe passt in ${ziel.name} nicht mehr ins Halbjahr.` };
  const ueberschrieben = hatPlan(ziel.lernstoff[z.schluessel]);
  planSetzen(ziel, z.schluessel, planFelder(quelle.lernstoff[block.schluessel], ['klausurStoff']));
  return { ok: true, schluessel: z.schluessel, ueberschrieben };
}

// ---------- Kursplan für Schüler (PL8) ----------

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const kw = (iso: string) => {
  const t = new Date(iso + 'T12:00');
  t.setDate(t.getDate() + 3 - ((t.getDay() + 6) % 7));
  const j = new Date(t.getFullYear(), 0, 4);
  return 1 + Math.round(((t.getTime() - j.getTime()) / 864e5 - 3 + ((j.getDay() + 6) % 7)) / 7);
};
const wt = (iso: string) => ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][new Date(iso + 'T12:00').getDay()];
const dk = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.`;

/** Halbjahr als Blatt für die Klasse: Wochen, Themen, Klausuren genau markiert. Ohne Noten, ohne Namen. */
export function kursplanHtml(kurs: Kurs, bloecke: PlanBlock[], titel: string, ab = ''): string {
  const zeilen = bloecke.filter((b) => b.datum >= ab).map((b) => {
    const p = pruefungAm(b);
    const e = kurs.lernstoff[b.schluessel];
    const thema = b.zustand === 'frei' ? b.grund ?? 'Ferien' : b.zustand === 'ausfall' ? `fällt aus${b.grund ? ` (${b.grund})` : ''}` : p ? `${p.name}${p.minuten ? `, ${p.minuten} Minuten` : ''}` : e?.text?.trim() || b.reihe?.titel || '';
    return { b, p, thema, reihe: b.zustand === 'unterricht' && !p ? b.reihe?.titel ?? '' : '' };
  });
  // Ferien zusammenfassen
  const aus: typeof zeilen = [];
  for (const z of zeilen) { const l = aus.at(-1); if (z.b.zustand === 'frei' && l?.b.zustand === 'frei' && l.thema === z.thema) continue; aus.push(z); }
  let woche = -1;
  const tr = aus.map((z) => {
    const k = kw(z.b.datum);
    const neu = k !== woche; woche = k;
    return `<tr class="${z.p ? 'ka' : z.b.zustand}${neu ? ' neu' : ''}"><td>${neu ? `KW ${k}` : ''}</td><td>${wt(z.b.datum)} ${dk(z.b.datum)}</td><td>${z.b.zustand === 'frei' ? '' : `${z.b.beginn}–${z.b.ende}`}</td><td>${esc(z.reihe)}</td><td>${z.p ? '<b>' : ''}${esc(z.thema)}${z.p ? '</b>' : ''}</td></tr>`;
  }).join('');
  const ka = aus.filter((z) => z.p).map((z) => `<li><b>${wt(z.b.datum)} ${dk(z.b.datum)}, ${z.b.beginn} Uhr</b>: ${esc(z.p!.name)}${z.p!.minuten ? ` (${z.p!.minuten} Minuten)` : ''}</li>`).join('');
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>${esc(titel)}</title><style>
body{font:12px/1.4 Inter,Segoe UI,system-ui,sans-serif;color:#1d2125;margin:18mm}h1{font-size:18px;margin:0 0 2px}p{margin:0 0 10px;color:#5f6468}
table{width:100%;border-collapse:collapse}td,th{text-align:left;padding:5px 6px;border-bottom:1px solid #ece9e2;vertical-align:top}th{font-size:11px;color:#5f6468}
tr.neu td{border-top:1.5px solid #c9c4b8}tr.ka td{background:#e3eeee}tr.ka td:nth-child(5){color:#2f5d62}tr.frei td,tr.ausfall td{color:#868889}
ul{margin:0 0 14px;padding-left:18px}@page{size:A4;margin:0}</style></head><body>
<h1>${esc(titel)}</h1><p>Stand ${dk(isoDatum(new Date()))} · Änderungen vorbehalten</p>
${ka ? `<p><b style="color:#1d2125">Klausuren und Tests</b></p><ul>${ka}</ul>` : ''}
<table><thead><tr><th>Woche</th><th>Tag</th><th>Zeit</th><th>Reihe</th><th>Thema</th></tr></thead><tbody>${tr}</tbody></table></body></html>`;
}
