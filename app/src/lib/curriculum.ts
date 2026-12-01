// Schulinternes Curriculum aus IServ (P23, P26, E169): Lernfeld-Export einlesen, als Reihen in die Planung übernehmen
// und eine gelaufene Planung wieder als Lernfeld im selben Format ausgeben.
// Format des IServ-Exports (Version 1.1.0, Typ „subject“): ZIP mit export.json, version.txt, type.txt und je
// Materialdatei einem Eintrag, der nur die Datei-id als Namen trägt. In export.json: Lernfeld mit Vorlage (phasePreset:
// Feldbeschriftungen je Sequenz und je Phase) und Sequenzen (units) mit Block von/bis (start/finish), Stunden (interval),
// Feldtexten (details), Phasen (phases mit details) und Dateien (files).
// Reine Funktionen, tests/curriculum.test.ts.
import type { KannListe, LernfeldVorlage, Material, Reihe, ReiheHerkunft, VorlagenFeld } from './typen.ts';
import { istZip, zipLesen } from './xlsx.ts';
import { zipSchreiben } from './zip.ts';

export interface SequenzDatei { id: string; name: string; typ: string; groesse: number }
export interface Sequenz {
  nr: string;
  titel: string;
  von: number; // Block laut Curriculum
  bis: number;
  stunden: number;
  bloecke: number;
  uuid?: string;
  felder: { label: string; text: string }[];
  dateien: SequenzDatei[];
}
export interface Lernfeld {
  titel: string;
  kuerzel: string;
  stunden: number;
  uuid?: string;
  vorlage: LernfeldVorlage;
  sequenzen: Sequenz[];
  inhalte: Map<string, Uint8Array>; // Datei-id → Inhalt (nur beim ZIP)
}

/** Vorlage „Fachorientierter Unterricht“ der Schule (aus einem IServ-Export), gilt beim Export ohne importiertes Lernfeld. */
export const STANDARD_VORLAGE: LernfeldVorlage = {
  id: 3,
  titel: 'Fachorientierter Unterricht',
  uuid: 'ee2d2056-f483-4a20-9dd1-5117c95f1c54',
  sequenz: [
    { id: 17, ord: 1, label: 'Thema', hidden: true, uuid: 'ec9814b9-c614-4967-8654-7f7d1c97cea5' },
    { id: 18, ord: 2, label: 'kurze inhaltliche Beschreibung', hidden: false, uuid: '5d7dd59f-9462-4483-aeee-f63f28348da8' },
    { id: 19, ord: 3, label: 'Überfachliche Kompetenzen', hidden: false, uuid: 'fb6fd616-4a46-41bd-ab75-3a68eab9a623' },
    { id: 20, ord: 4, label: 'Verknüpfung zu Fach/LF', hidden: false, uuid: '79dab58e-57a3-47f7-9107-2212b1be9e0f' }
  ],
  phase: [
    { id: 24, ord: 0, label: 'Szenario', hidden: false, uuid: 'eb1cc137-055c-4bb0-aed6-94b9ff97b2f0' },
    { id: 21, ord: 1, label: 'Fachkompetenzen', hidden: false, uuid: 'becbea8c-480c-4104-9f70-28b8439477a1' },
    { id: 22, ord: 2, label: 'organisatorische Hinweise', hidden: false, uuid: '4558330f-bbfc-4c15-98ae-dd271d459e5d' },
    { id: 23, ord: 3, label: 'Dauer in Stunden', hidden: false, uuid: 'aaf8f87e-b52d-4c34-8095-39c62521bddf' }
  ]
};

const zahl = (x: unknown, ersatz = 0) => (typeof x === 'number' && isFinite(x) ? x : Number(x) || ersatz);
const text = (x: unknown) => String(x ?? '').replace(/\r\n?/g, '\n').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').trim();
const felderDer = (l: unknown): VorlagenFeld[] =>
  (Array.isArray(l) ? l : []).map((f: any) => ({ id: zahl(f?.id), ord: zahl(f?.ord), label: text(f?.label), hidden: !!f?.hidden, uuid: f?.uuid })).sort((a, b) => a.ord - b.ord);

/** Nummern wie „4.10“ richtig sortieren. */
export function nrVergleich(a: string, b: string): number {
  const x = a.split(/[^\d]+/).filter(Boolean).map(Number), y = b.split(/[^\d]+/).filter(Boolean).map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? -1) !== (y[i] ?? -1)) return (x[i] ?? -1) - (y[i] ?? -1);
  return a.localeCompare(b);
}

/** export.json eines IServ-Lernfelds lesen. Wirft bei falschem Format eine verständliche Meldung. */
export function lernfeldAusJson(j: any, inhalte = new Map<string, Uint8Array>()): Lernfeld {
  if (!j || typeof j !== 'object' || !Array.isArray(j.units)) throw new Error('Das ist kein Lernfeld-Export aus IServ (export.json ohne Sequenzen).');
  const p = j.phasePreset ?? {};
  const vorlage: LernfeldVorlage = { id: p.id, titel: text(p.title) || 'Vorlage', uuid: p.uuid, sequenz: felderDer(p.unitPresetDetails), phase: felderDer(p.phasePresetDetails) };
  const sLabel = new Map(vorlage.sequenz.map((f) => [f.id, f]));
  const pLabel = new Map(vorlage.phase.map((f) => [f.id, f]));
  const sequenzen: Sequenz[] = j.units.map((u: any) => {
    const felder: Sequenz['felder'] = [];
    const sd = (Array.isArray(u.details) ? u.details : []).map((x: any) => ({ f: sLabel.get(zahl(x?.unitPresetDetailId)), t: text(x?.text) }));
    sd.sort((a: any, b: any) => (a.f?.ord ?? 99) - (b.f?.ord ?? 99));
    for (const x of sd) if (x.t) felder.push({ label: x.f?.label || 'Notiz', text: x.t });
    const phasen = (Array.isArray(u.phases) ? [...u.phases] : []).sort((a: any, b: any) => zahl(a?.ord) - zahl(b?.ord));
    for (const ph of phasen) {
      const pd = (Array.isArray(ph?.details) ? ph.details : []).map((x: any) => ({ f: pLabel.get(zahl(x?.phasePresetDetailId)), t: text(x?.text) }));
      pd.sort((a: any, b: any) => (a.f?.ord ?? 99) - (b.f?.ord ?? 99));
      for (const x of pd) if (x.t) felder.push({ label: x.f?.label || 'Notiz', text: x.t });
    }
    for (const n of [u.note, u.setting]) if (text(n)) felder.push({ label: 'Notiz', text: text(n) });
    const dateien: SequenzDatei[] = [u, ...phasen].flatMap((x: any) => (Array.isArray(x?.files) ? x.files : []))
      .map((f: any) => ({ id: String(f.id), name: text(f.name) || `Datei ${f.id}`, typ: f.type || 'application/octet-stream', groesse: zahl(f.size) }));
    const von = Math.max(1, zahl(u.start, 1));
    const bis = Math.max(von, zahl(u.finish, von));
    return { nr: text(u.number), titel: text(u.title) || 'ohne Titel', von, bis, stunden: zahl(u.interval), bloecke: bis - von + 1, uuid: u.uuid, felder, dateien, ord: zahl(u.ord) };
  });
  sequenzen.sort((a: any, b: any) => a.von - b.von || a.ord - b.ord || nrVergleich(a.nr, b.nr));
  for (const s of sequenzen as any[]) delete s.ord;
  return { titel: text(j.title) || 'Lernfeld', kuerzel: text(j.number), stunden: zahl(j.interval), uuid: j.uuid, vorlage, sequenzen, inhalte };
}

/** ZIP aus IServ (oder nur export.json) lesen. */
export async function lernfeldLesen(b: Uint8Array): Promise<Lernfeld> {
  if (!istZip(b)) {
    try { return lernfeldAusJson(JSON.parse(new TextDecoder().decode(b))); }
    catch (e) { throw e instanceof SyntaxError ? new Error('Die Datei ist weder ein IServ-Export (ZIP) noch eine export.json.') : e; }
  }
  const alle = await zipLesen(b);
  const ex = [...alle.keys()].find((n) => n === 'export.json' || n.endsWith('/export.json'));
  if (!ex) throw new Error('Im ZIP fehlt die export.json. Bitte das Lernfeld in IServ über „Exportieren“ speichern.');
  const typ = new TextDecoder().decode(alle.get('type.txt') ?? new Uint8Array()).trim();
  if (typ && typ !== 'subject') throw new Error(`Das ist ein IServ-Export vom Typ „${typ}“, kein einzelnes Lernfeld.`);
  const inhalte = new Map<string, Uint8Array>();
  for (const [n, x] of alle) if (/^\d+$/.test(n.split('/').pop()!)) inhalte.set(n.split('/').pop()!, x);
  return lernfeldAusJson(JSON.parse(new TextDecoder().decode(alle.get(ex)!)), inhalte);
}

/** Sequenz ist schon in der Klasse (Reihe oder Vorrat), erkannt an der uuid oder an Lernfeld + Nummer. */
export function schonDa(reihen: Reihe[], lf: Pick<Lernfeld, 'titel'>, s: Sequenz): boolean {
  return reihen.some((r) => r.herkunft && ((s.uuid && r.herkunft.uuid === s.uuid) || (r.herkunft.lernfeld === lf.titel && r.herkunft.nr === s.nr)));
}

export function alsReihe(lf: Lernfeld, s: Sequenz, id: string, bloecke = s.bloecke): Reihe {
  const herkunft: ReiheHerkunft = { lernfeld: lf.titel, kuerzel: lf.kuerzel || undefined, nr: s.nr, uuid: s.uuid, stunden: s.stunden, felder: s.felder };
  return { id, titel: s.nr ? `${s.nr} ${s.titel}` : s.titel, bloecke: Math.max(1, bloecke), herkunft };
}

/** Gewählte Sequenzen der Reihe nach auf freie Blöcke (Daten) legen: von/bis je Sequenz, null wenn kein Platz mehr. */
export function termineVerteilen(frei: string[], bloecke: number[]): ({ von: string; bis: string } | null)[] {
  let i = 0;
  return bloecke.map((n) => {
    if (n <= 0) return null;
    const von = frei[i], bis = frei[i + n - 1];
    i += n;
    return von ? { von, bis: bis ?? frei[frei.length - 1] } : null;
  });
}

// ---------- Export: gelaufene Planung als Lernfeld (P26) ----------

export interface ExportBlock { datum: string; bloecke?: number; einheiten: number; thema: string; methoden: string[]; ablauf?: string }
export interface ExportReihe {
  reihe: Reihe;
  bloecke: ExportBlock[]; // gehaltene Tage der Reihe (bloecke = Blöcke an dem Tag); leer = nur geplant
  kann?: KannListe;
  material: Material[]; // mit Datei, kommt ins ZIP
}

const finde = (felder: { label: string; text: string }[] | undefined, label: string) => felder?.find((f) => f.label === label)?.text ?? '';

/** Text eines Felds aus der gelaufenen Planung; leer = Text aus dem Curriculum behalten. */
function feldText(label: string, r: ExportReihe, stunden: number): string {
  const l = label.toLowerCase();
  const themen = [...new Set(r.bloecke.map((b) => b.thema.trim()).filter(Boolean))];
  const kann = (bereich: 'fach' | 'ueber') => (r.kann?.punkte ?? []).filter((p) => p.bereich === bereich).map((p) => `• ${p.text}`).join('\n');
  if (l.includes('dauer')) return String(stunden);
  if (l.includes('überfach') || l.includes('ueberfach')) return kann('ueber');
  if (l.includes('fachkomp')) return kann('fach');
  if (l.includes('beschreib') || l.includes('inhalt')) return themen.join('; ');
  if (l.includes('hinweis') || l.includes('organis')) {
    return r.bloecke.map((b, i) => {
      const teile = [b.thema.trim(), b.methoden.length ? `Methode: ${b.methoden.join(', ')}` : '', b.ablauf?.trim() ? `Ablauf: ${b.ablauf.trim().replace(/\n+/g, ', ')}` : ''].filter(Boolean);
      return teile.length ? `Block ${i + 1} (${b.einheiten} UStd.): ${teile.join(' · ')}` : '';
    }).filter(Boolean).join('\n');
  }
  return '';
}

/**
 * Planung als export.json im Format von IServ. Felder werden über ihre Beschriftung gefüllt: Beschreibung = Themen der
 * gehaltenen Blöcke, Kompetenzen = Kann-Liste der Reihe, Hinweise = Ablauf und Methoden je Block, Dauer = gehaltene
 * Stunden. Was die Planung nicht hergibt, bleibt wie im Curriculum (Herkunft der Reihe). Dateien bekommen neue ids.
 */
export function lernfeldExport(opt: { titel: string; kuerzel: string; vorlage?: LernfeldVorlage; reihen: ExportReihe[]; uuid: () => string; farbe?: string }) {
  const v = opt.vorlage ?? STANDARD_VORLAGE;
  let block = 1, nid = 1, dateiNr = 1, summe = 0;
  const dateien: { id: number; material: Material }[] = [];
  const units = opt.reihen.map((r, i) => {
    const n = r.bloecke.reduce((a, b) => a + (b.bloecke ?? 1), 0) || r.reihe.bloecke;
    const stunden = r.bloecke.length ? r.bloecke.reduce((a, b) => a + b.einheiten, 0) : r.reihe.herkunft?.stunden || r.reihe.bloecke * 2;
    summe += stunden;
    const start = block, finish = block + n - 1;
    block += n;
    const wert = (f: VorlagenFeld) => feldText(f.label, r, stunden) || finde(r.reihe.herkunft?.felder, f.label);
    const files = r.material.filter((m) => m.datei).map((m) => {
      const id = dateiNr++;
      dateien.push({ id, material: m });
      return { id, name: m.datei!.name, category: null, hash: null, size: m.datei!.groesse, type: m.datei!.typ, uuid: opt.uuid() };
    });
    const nr = r.reihe.herkunft?.nr ?? String(i + 1);
    const titel = r.reihe.herkunft && r.reihe.titel.startsWith(nr + ' ') ? r.reihe.titel.slice(nr.length + 1) : r.reihe.titel;
    return {
      id: nid++, title: titel || 'ohne Titel', start, finish, interval: stunden, ord: i + 1, number: nr, note: null, setting: null,
      uuid: r.reihe.herkunft?.uuid ?? opt.uuid(), files,
      phases: [{ id: nid++, ord: 0, uuid: opt.uuid(), files: [], details: v.phase.map((f) => ({ id: nid++, phasePresetDetailId: f.id, text: wert(f), uuid: opt.uuid() })) }],
      details: v.sequenz.map((f) => ({ id: nid++, unitPresetDetailId: f.id, text: wert(f), uuid: opt.uuid() }))
    };
  });
  const json = {
    id: 1, title: opt.titel, start: 1, finish: Math.max(1, block - 1), interval: summe, ord: 1, number: opt.kuerzel, color: opt.farbe ?? '2f5d62',
    phasePreset: {
      id: v.id ?? 1, title: v.titel, uuid: v.uuid ?? opt.uuid(),
      phasePresetDetails: v.phase.map((f) => ({ id: f.id, ord: f.ord, label: f.label, hidden: !!f.hidden, uuid: f.uuid ?? opt.uuid() })),
      unitPresetDetails: v.sequenz.map((f) => ({ id: f.id, ord: f.ord, label: f.label, hidden: !!f.hidden, uuid: f.uuid ?? opt.uuid() }))
    },
    uuid: opt.uuid(), files: [], units
  };
  return { json, dateien };
}

/** ZIP wie aus IServ: export.json, version.txt, type.txt, Dateien unter ihrer id. */
export function exportZip(json: unknown, inhalte: [number, Uint8Array][]): Uint8Array {
  const enc = new TextEncoder();
  return zipSchreiben([
    ['version.txt', enc.encode('1.1.0')],
    ['type.txt', enc.encode('subject')],
    ['export.json', enc.encode(JSON.stringify(json))],
    ...inhalte.map(([id, b]) => [String(id), b] as [string, Uint8Array])
  ]);
}
