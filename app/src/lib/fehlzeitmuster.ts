import { dabei } from './klassenzeiten.ts';
// Fehlzeitmuster (Berufsschule/FOS, eigenständige Auswertung): isolierte Fehlstunden zwischen besuchten Stunden,
// Häufungen am Tagesanfang und -ende sowie Veränderungen gegenüber dem vorherigen gleich langen Zeitraum.
// Nutzt nur die bereits beschafften Daten einer Klassenleitung (LeitungKlasse, basis/fehl/versp) und ist eine reine
// Funktion ohne UI, Speicherung oder zusätzliche Abfragen. Verspätungen sind keine Fehlzeiten (E95) und bleiben außen vor.
//
// Grundsätze:
// - Zähler und Nenner sind Unterrichtseinheiten (45 Minuten), nicht Blöcke. Doppelstunden zählen mit ihren Einheiten,
//   eine fehlende Doppelstunde ist deshalb nicht „isoliert“.
// - Eine Stunde fehlt höchstens einmal je Person und Zeitpunkt; Dubletten und Statuswechsel werden zusammengefasst.
// - „Besucht“ heißt nur: die vollständige Erfassung liegt vor und für die Stunde ist keine Fehlzeit eingetragen. Bei
//   Teilstand, unklarer Klassenliste, fehlender Basis oder ungeklärten Lücken wird nichts als Anwesenheit unterstellt.
// - Mindestwerte verhindern scheinbar genaue Prozentwerte bei zu kleiner Basis. Unbekannt (null) und echt null sind
//   unterscheidbar. Keine Bewertung, keine Rangliste, keine Namen in der Ausgabe.
// - Kein Virenscanner, keine pädagogische Bewertung und keine Aussage über Ursachen.

import type { LeitungKlasse } from './typen.ts';

export const MINDEST_NENNER = 10; // Unterrichtseinheiten je Zeitraum und Kennzahl
export const MINDEST_TAGE = 4; // tatsächliche Unterrichtstage je Zeitraum und Kennzahl
export const MINDEST_PERSONEN = 5; // Personen für eine Aussage über die Klasse
export const MINDESTWERTE = { nenner: MINDEST_NENNER, schultage: MINDEST_TAGE, personen: MINDEST_PERSONEN } as const;

export type Luecke =
  | 'basis_fehlt'
  | 'basis_ungueltig'
  | 'gehalten_weicht_ab'
  | 'teilstand'
  | 'plan_fehlt'
  | 'klassenliste_leer'
  | 'klassenliste_unklar'
  | 'halbjahr_unbekannt'
  | 'zeitraum_ausserhalb'
  | 'kein_abgeschlossener_tag'
  | 'zeitraum_in_zukunft'
  | 'dublette_stunde'
  | 'fehlzeit_ungueltig'
  | 'fehlzeit_ohne_stunde'
  | 'dublette_konflikt'
  | 'stunden_abweichung'
  | 'fach_abweichung'
  | 'fach_unklar'
  | 'mindestbasis'
  | 'mindesttage'
  | 'mindestpersonen';

/** Verständliche Texte zu den technischen Lücken-Codes, für eine spätere Anzeige. */
export const LUECKE_TEXT: Record<Luecke, string> = {
  basis_fehlt: 'Stundenbasis fehlt',
  basis_ungueltig: 'Stundenbasis enthält ungültige Einträge',
  gehalten_weicht_ab: 'Summe der Stundenbasis weicht von den gehaltenen Stunden ab',
  teilstand: 'Nur Teilstand vorhanden',
  plan_fehlt: 'Stundenplan fehlt',
  klassenliste_leer: 'Klassenliste fehlt',
  klassenliste_unklar: 'Klassenmitgliedschaft unklar',
  halbjahr_unbekannt: 'Zeitraum der Klasse unbekannt',
  zeitraum_ausserhalb: 'Zeitraum liegt außerhalb der erfassten Klasse',
  kein_abgeschlossener_tag: 'Im Zeitraum liegt noch kein vollständig vergangener Tag mit aktuellem Abruf',
  zeitraum_in_zukunft: 'Zeitraum liegt in der Zukunft',
  dublette_stunde: 'Doppelte oder widersprüchliche Stundenbasis',
  fehlzeit_ungueltig: 'Ungültiger Fehlzeiteneintrag',
  fehlzeit_ohne_stunde: 'Fehlzeit ohne passende Unterrichtsstunde',
  dublette_konflikt: 'Widersprüchliche doppelte Fehlzeit',
  stunden_abweichung: 'Stundenanzahl der Fehlzeit weicht von der Stunde ab',
  fach_abweichung: 'Fach der Fehlzeit weicht von der Stunde ab',
  fach_unklar: 'Fachzuordnung nicht eindeutig',
  mindestbasis: 'Zu wenige Unterrichtsstunden für eine Aussage',
  mindesttage: 'Zu wenige Unterrichtstage für eine Aussage',
  mindestpersonen: 'Zu wenige Personen für eine Klassenaussage'
};

export interface MusterZeitraum { von: string; bis: string }
export interface MusterKennzahl {
  zaehler: number | null;
  nenner: number | null;
  schultage: number | null;
  quote: number | null; // 0 bis 1, null = unbekannt oder zu kleine Basis
  status: 'gueltig' | 'zu_kleine_basis' | 'unbekannt';
  zeitfenster: MusterZeitraum;
  datenluecken: Luecke[];
}
export interface MusterVergleich {
  jetzt: MusterKennzahl;
  vorher: MusterKennzahl;
  veraenderungProzentpunkte: number | null;
}
export interface MusterPerson {
  untisId: number;
  isoliert: MusterVergleich;
  tagesanfang: MusterVergleich;
  tagesende: MusterVergleich;
  datenluecken: Luecke[];
}
export interface MusterKlasse {
  personen: number;
  isoliert: MusterVergleich;
  tagesanfang: MusterVergleich;
  tagesende: MusterVergleich;
  datenluecken: Luecke[];
}
export interface FehlzeitMuster {
  zeitraum: {
    angefragt: MusterZeitraum;
    heute: string;
    aktuell: MusterZeitraum | null;
    vorher: MusterZeitraum | null;
    fach: string | null;
    zukunftAbgeschnitten: boolean;
  };
  mindestwerte: typeof MINDESTWERTE;
  personen: MusterPerson[];
  klasse: MusterKlasse;
  bereinigt: { dublettenStunden: number; dublettenFehlzeiten: number; statuswechsel: number; zukunftIgnoriert: number };
}
export interface MusterOptionen {
  /** Heutiges lokales Datum. Der laufende Tag zählt noch nicht. */
  heute?: string;
  /** Lokales Datum des letzten WebUntis-Abrufs. Auch dieser Tag kann unvollständig sein. */
  abgerufenAm?: string;
  /** Optionaler Fachfilter, Schreibweise egal. Tagesgrenzen kommen trotzdem aus dem ganzen Schultag. */
  fach?: string;
}

interface BasisBlock { datum: string; beginn: string; fach: string; stunden: number; startMin: number; endMin: number }
interface BasisNorm { blocks: BasisBlock[]; luecken: Set<Luecke>; dubletten: number; zukunftIgnoriert: number }
interface Absenz { stunden: number }
interface PersonRoh {
  isoliert: { zaehler: number | null; nenner: number | null; tage: number | null; block: Set<Luecke> };
  tagesanfang: { zaehler: number | null; nenner: number | null; tage: number | null; block: Set<Luecke> };
  tagesende: { zaehler: number | null; nenner: number | null; tage: number | null; block: Set<Luecke> };
}
interface PeriodeRoh {
  personen: Map<number, PersonRoh>;
  klasse: { personen: number; isoliert: PersonRoh['isoliert']; tagesanfang: PersonRoh['tagesanfang']; tagesende: PersonRoh['tagesende'] };
}
interface Bereinigt { dublettenStunden: number; dublettenFehlzeiten: number; statuswechsel: number; zukunftIgnoriert: number }

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const zwei = (n: number) => String(n).padStart(2, '0');

function tagNr(iso: string): number | null {
  if (!ISO.test(iso)) return null;
  const nr = Date.parse(iso + 'T00:00:00Z') / 86400000;
  if (!Number.isFinite(nr)) return null;
  const d = new Date(nr * 86400000);
  return d.toISOString().slice(0, 10) === iso ? nr : null;
}
const istDatum = (s: unknown): s is string => typeof s === 'string' && tagNr(s) !== null;
const isoTag = (nr: number) => new Date(nr * 86400000).toISOString().slice(0, 10);
const plusTage = (iso: string, tage: number) => isoTag(tagNr(iso)! + tage);
const heuteIso = () => { const d = new Date(); return `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`; };

function zeitMin(s: unknown): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(s ?? '').trim());
  if (!m) return null;
  const h = Number(m[1]), min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}
const zeitText = (min: number) => `${zwei(Math.floor(min / 60))}:${zwei(min % 60)}`;
const fachNorm = (s: unknown) => String(s ?? '').trim().toLocaleLowerCase('de');

function leereRoh(block: Set<Luecke>): PersonRoh {
  const f = () => ({ zaehler: null, nenner: null, tage: null, block: new Set(block) });
  return { isoliert: f(), tagesanfang: f(), tagesende: f() };
}

function normalisiereBasis(k: LeitungKlasse, heute: string, bereinigt: Bereinigt): BasisNorm {
  const luecken = new Set<Luecke>();
  if (!Array.isArray(k.basis)) {
    luecken.add('basis_fehlt');
    return { blocks: [], luecken, dubletten: 0, zukunftIgnoriert: 0 };
  }
  const gruppen = new Map<string, BasisBlock[]>();
  for (const roh of k.basis as unknown[]) {
    const b = roh as Partial<{ datum: unknown; beginn: unknown; fach: unknown; stunden: unknown }> | null;
    const datum = typeof b?.datum === 'string' && istDatum(b.datum) ? b.datum : null;
    const start = zeitMin(b?.beginn);
    const stunden = Number(b?.stunden);
    if (!datum || start === null || !Number.isInteger(stunden) || stunden <= 0) { luecken.add('basis_ungueltig'); continue; }
    const beginn = zeitText(start);
    const block: BasisBlock = { datum, beginn, fach: String(b?.fach ?? '').trim(), stunden, startMin: start, endMin: start + stunden * 45 };
    const key = `${datum}|${beginn}`;
    const liste = gruppen.get(key) ?? [];
    liste.push(block);
    gruppen.set(key, liste);
  }
  const blocks: BasisBlock[] = [];
  for (const liste of gruppen.values()) {
    const stundenWerte = new Set(liste.map((b) => b.stunden));
    const fachWerte = new Set(liste.map((b) => fachNorm(b.fach)));
    if (stundenWerte.size > 1 || fachWerte.size > 1) luecken.add('dublette_stunde');
    if (liste.length > 1) bereinigt.dublettenStunden += liste.length - 1;
    const stunden = Math.max(...stundenWerte);
    const fach = fachWerte.size === 1 ? (liste.find((b) => b.fach)?.fach ?? '') : '';
    const erster = liste[0];
    blocks.push({ ...erster, stunden, fach, endMin: erster.startMin + stunden * 45 });
  }
  blocks.sort((a, b) => a.datum.localeCompare(b.datum) || a.startMin - b.startMin || a.fach.localeCompare(b.fach, 'de'));
  bereinigt.zukunftIgnoriert = blocks.filter((b) => b.datum > heute).length;
  const gehaltenBasis = blocks.filter((b) => b.datum <= heute).reduce((n, b) => n + b.stunden, 0);
  if (!Number.isFinite(k.gehalten) || gehaltenBasis !== k.gehalten) luecken.add('gehalten_weicht_ab');
  return { blocks, luecken, dubletten: bereinigt.dublettenStunden, zukunftIgnoriert: bereinigt.zukunftIgnoriert };
}

function kennzahlenBlock(k: LeitungKlasse): { ids: number[]; luecken: Set<Luecke> } {
  const luecken = new Set<Luecke>();
  if (k.teilstand) luecken.add('teilstand');
  if (k.planFehlt) luecken.add('plan_fehlt');
  if (!istDatum(k.von) || !istDatum(k.bis)) luecken.add('halbjahr_unbekannt');
  const ids = new Set<number>();
  let unklar = false;
  for (const s of k.schueler ?? []) {
    const id = Number(s?.untisId);
    if (!Number.isInteger(id) || id <= 0 || ids.has(id)) unklar = true;
    else ids.add(id);
  }
  if (!ids.size) luecken.add('klassenliste_leer');
  if (k.liste !== 'export' || unklar) luecken.add('klassenliste_unklar');
  return { ids: [...ids].sort((a, b) => a - b), luecken };
}

function periodeRoh(
  k: LeitungKlasse,
  basis: BasisBlock[],
  ids: number[],
  von: string,
  bis: string,
  fachFilter: string | null,
  global: Set<Luecke>,
  bereinigt: Bereinigt
): PeriodeRoh {
  const block = new Set<Luecke>(global);
  if (istDatum(k.von) && istDatum(k.bis) && (von < k.von || bis > k.bis)) block.add('zeitraum_ausserhalb');
  const periodenBasis = basis.filter((b) => b.datum >= von && b.datum <= bis);
  if (fachFilter && periodenBasis.some((b) => !b.fach.trim())) block.add('fach_unklar');

  const nachSlot = new Map<string, BasisBlock>();
  for (const b of periodenBasis) nachSlot.set(`${b.datum}|${b.beginn}`, b);
  const idsSet = new Set(ids);
  const fehlGruppen = new Map<string, { untisId: number; datum: string; beginn: string; zeilen: any[] }>();
  const fehlArray = Array.isArray(k.fehl) ? k.fehl : [];
  if (!Array.isArray(k.fehl)) block.add('fehlzeit_ungueltig');
  for (const roh of fehlArray as unknown[]) {
    const f = roh as Partial<{ untisId: unknown; datum: unknown; beginn: unknown; stunden: unknown; status: unknown; fach: unknown }> | null;
    const datum = typeof f?.datum === 'string' && istDatum(f.datum) ? f.datum : null;
    const start = zeitMin(f?.beginn);
    const stunden = Number(f?.stunden);
    const status = String(f?.status ?? '');
    if (!datum || start === null || !Number.isInteger(stunden) || stunden <= 0 || !['E', 'UE', 'offen'].includes(status)) {
      block.add('fehlzeit_ungueltig');
      continue;
    }
    if (datum < von || datum > bis) continue;
    const id = Number(f?.untisId);
    if (!idsSet.has(id)) continue;
    const beginn = zeitText(start);
    const key = `${id}|${datum}|${beginn}`;
    const g = fehlGruppen.get(key) ?? { untisId: id, datum, beginn, zeilen: [] };
    g.zeilen.push(f);
    fehlGruppen.set(key, g);
  }

  const fehlJePerson = new Map<number, Map<string, Absenz>>();
  const personenLuecken = new Map<number, Set<Luecke>>();
  const setzePersonenLuecke = (id: number, l: Luecke) => {
    const s = personenLuecken.get(id) ?? new Set<Luecke>();
    s.add(l);
    personenLuecken.set(id, s);
  };
  for (const g of fehlGruppen.values()) {
    const b = nachSlot.get(`${g.datum}|${g.beginn}`);
    if (!b) { block.add('fehlzeit_ohne_stunde'); continue; }
    const stundenWerte = new Set(g.zeilen.map((z) => Number(z.stunden)));
    const statusWerte = new Set(g.zeilen.map((z) => String(z.status)));
    if (g.zeilen.length > 1) {
      bereinigt.dublettenFehlzeiten += g.zeilen.length - 1;
      if (statusWerte.size > 1) bereinigt.statuswechsel++;
    }
    if (stundenWerte.size > 1) setzePersonenLuecke(g.untisId, 'dublette_konflikt');
    const stunden = Math.max(...stundenWerte);
    if (stunden !== b.stunden) setzePersonenLuecke(g.untisId, 'stunden_abweichung');
    const fachWerte = g.zeilen.map((z) => fachNorm(z.fach)).filter(Boolean);
    if (fachWerte.some((x) => x !== fachNorm(b.fach))) setzePersonenLuecke(g.untisId, 'fach_abweichung');
    const m = fehlJePerson.get(g.untisId) ?? new Map<string, Absenz>();
    m.set(`${g.datum}|${g.beginn}`, { stunden });
    fehlJePerson.set(g.untisId, m);
  }

  const tageMap = new Map<string, BasisBlock[]>();
  for (const b of periodenBasis) {
    const l = tageMap.get(b.datum) ?? [];
    l.push(b);
    tageMap.set(b.datum, l);
  }
  const tage = [...tageMap.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([datum, blocks]) => {
    const sortiert = [...blocks].sort((a, b) => a.startMin - b.startMin);
    const first = sortiert[0];
    const last = sortiert.reduce((best, b) => (b.endMin > best.endMin || (b.endMin === best.endMin && b.startMin > best.startMin) ? b : best), sortiert[0]);
    return { datum, blocks: sortiert, first, last };
  });
  const passt = (b: BasisBlock) => !fachFilter || fachNorm(b.fach) === fachFilter;
  const schultage = {isoliert:new Set<string>(), tagesanfang:new Set<string>(), tagesende:new Set<string>()};
  const personen = new Map<number, PersonRoh>();
  for (const id of ids) {
    const eigene = personenLuecken.get(id);
    const alleBlock = new Set<Luecke>([...block, ...(eigene ?? [])]);
    if (alleBlock.size) {
      personen.set(id, leereRoh(alleBlock));
      continue;
    }
    const abs = fehlJePerson.get(id) ?? new Map<string, Absenz>();
    const fehlt = (b: BasisBlock) => abs.has(`${b.datum}|${b.beginn}`);
    let isoN = 0, isoTage = 0, startN = 0, startTage = 0, endN = 0, endTage = 0;
    let isoZ = 0, startZ = 0, endZ = 0;
    for (const tag of tage) {
      if (!dabei(k,id,tag.datum)) continue;
      const fb = tag.blocks.filter(passt);
      if (fb.length) { isoN += fb.reduce((n,b)=>n+b.stunden,0); isoTage++; schultage.isoliert.add(tag.datum); }
      if (passt(tag.first)) { startN += tag.first.stunden; startTage++; schultage.tagesanfang.add(tag.datum); }
      if (passt(tag.last)) { endN += tag.last.stunden; endTage++; schultage.tagesende.add(tag.datum); }
      if (passt(tag.first) && fehlt(tag.first)) startZ += tag.first.stunden;
      if (passt(tag.last) && fehlt(tag.last)) endZ += tag.last.stunden;
      const blocks = tag.blocks;
      let i = 0;
      while (i < blocks.length) {
        if (!fehlt(blocks[i])) { i++; continue; }
        let j = i, einheiten = 0, gefiltert = false;
        while (j < blocks.length && fehlt(blocks[j])) {
          einheiten += blocks[j].stunden;
          if (passt(blocks[j])) gefiltert = true;
          j++;
        }
        // Nur eine einzelne fehlende Einheit, die von besuchten Stunden umschlossen ist, ist isoliert.
        if (i > 0 && j < blocks.length && einheiten === 1 && gefiltert) isoZ += 1;
        i = j;
      }
    }
    const kein = new Set<Luecke>();
    personen.set(id, {
      isoliert: { zaehler: isoZ, nenner: isoN, tage: isoTage, block: kein },
      tagesanfang: { zaehler: startZ, nenner: startN, tage: startTage, block: kein },
      tagesende: { zaehler: endZ, nenner: endN, tage: endTage, block: kein }
    });
  }

  const klasseBlock = new Set<Luecke>(block);
  for (const l of personenLuecken.values()) for (const x of l) klasseBlock.add(x);
  const summe = (feld: 'isoliert' | 'tagesanfang' | 'tagesende') => {
    if (klasseBlock.size) return { zaehler: null, nenner: null, tage: null, block: new Set(klasseBlock) };
    const sicht = ids.map((id) => personen.get(id)![feld]);
    if (sicht.some((x) => x.zaehler === null || x.nenner === null)) return { zaehler: null, nenner: null, tage: null, block: new Set(klasseBlock) };
    return {
      zaehler: sicht.reduce((n, x) => n + (x.zaehler ?? 0), 0),
      nenner: sicht.reduce((n, x) => n + (x.nenner ?? 0), 0),
      tage: schultage[feld].size,
      block: new Set(klasseBlock)
    };
  };
  return {
    personen,
    klasse: { personen: ids.length, isoliert: summe('isoliert'), tagesanfang: summe('tagesanfang'), tagesende: summe('tagesende') }
  };
}

function macheKennzahl(
  roh: { zaehler: number | null; nenner: number | null; tage: number | null; block: Set<Luecke> },
  von: string,
  bis: string,
  zusatz: Luecke[] = []
): MusterKennzahl {
  const luecken = new Set<Luecke>(roh.block);
  const finale = (status: MusterKennzahl['status'], quote: number | null): MusterKennzahl => ({
    zaehler: roh.block.size ? null : roh.zaehler,
    nenner: roh.block.size ? null : roh.nenner,
    schultage: roh.block.size ? null : roh.tage,
    quote: roh.block.size ? null : quote,
    status,
    zeitfenster: { von, bis },
    datenluecken: [...luecken].sort()
  });
  if (luecken.size) return finale('unbekannt', null);
  for (const z of zusatz) luecken.add(z);
  const n = roh.nenner ?? 0;
  const t = roh.tage ?? 0;
  if (n < MINDEST_NENNER) luecken.add('mindestbasis');
  if (t < MINDEST_TAGE) luecken.add('mindesttage');
  if ([...luecken].some((x) => x === 'mindestbasis' || x === 'mindesttage' || x === 'mindestpersonen')) {
    return finale('zu_kleine_basis', null);
  }
  const z = roh.zaehler ?? 0;
  return finale('gueltig', n > 0 ? z / n : null);
}

function vergleich(jetzt: MusterKennzahl, vorher: MusterKennzahl): MusterVergleich {
  const pp = jetzt.quote !== null && vorher.quote !== null ? (jetzt.quote - vorher.quote) * 100 : null;
  return {
    jetzt,
    vorher,
    veraenderungProzentpunkte: pp === null ? null : Math.round(pp * 1e6) / 1e6
  };
}

function leerePeriode(ids: number[], gap: Luecke): PeriodeRoh {
  const personen = new Map<number, PersonRoh>();
  for (const id of ids) personen.set(id, leereRoh(new Set([gap])));
  const leer = { zaehler: null, nenner: null, tage: null, block: new Set<Luecke>([gap]) };
  return {
    personen,
    klasse: { personen: ids.length, isoliert: { ...leer, block: new Set([gap]) }, tagesanfang: { ...leer, block: new Set([gap]) }, tagesende: { ...leer, block: new Set([gap]) } }
  };
}

/**
 * Berechnet Fehlzeitmuster je Person und Klasse für einen Zeitraum. `null` nur bei ungültigem Zeitraum oder Stichtag;
 * fehlende Daten ergeben ein Ergebnis mit Status „unbekannt“ und Datenlücken statt stiller Annahmen.
 *
 * Beispiel:
 *   const m = fehlzeitmuster(klasse, { von: '2026-11-02', bis: '2026-11-15' }, { heute: '2026-12-15', fach: 'Englisch' });
 */
export function fehlzeitmuster(k: LeitungKlasse, raum: MusterZeitraum, optionen: MusterOptionen = {}): FehlzeitMuster | null {
  if (!k || !raum) return null;
  const vonAngefragt = String(raum.von ?? ''), bisAngefragt = String(raum.bis ?? '');
  if (!istDatum(vonAngefragt) || !istDatum(bisAngefragt) || vonAngefragt > bisAngefragt) return null;
  const heute = optionen.heute ?? heuteIso();
  const abruf = optionen.abgerufenAm ?? heute;
  if (!istDatum(heute) || !istDatum(abruf)) return null;
  const stichtag = abruf < heute ? abruf : heute;
  const fach = String(optionen.fach ?? '').trim();
  const fachFilter = fach ? fachNorm(fach) : null;

  const bereinigt: Bereinigt = { dublettenStunden: 0, dublettenFehlzeiten: 0, statuswechsel: 0, zukunftIgnoriert: 0 };
  const basisNorm = normalisiereBasis(k, stichtag, bereinigt);
  const { ids, luecken: listenLuecken } = kennzahlenBlock(k);
  const global = new Set<Luecke>([...basisNorm.luecken, ...listenLuecken]);
  // gehalten enthält auch die Pläne des Abrufstags. Nur die Auswertungsfenster kürzen.
  const bisAktuell = bisAngefragt < stichtag ? bisAngefragt : plusTage(stichtag, -1);
  const zukunftAbgeschnitten = bisAktuell < bisAngefragt;

  let aktuellFenster: MusterZeitraum | null = null;
  let vorherFenster: MusterZeitraum | null = null;
  let aktuellRoh: PeriodeRoh;
  let vorherRoh: PeriodeRoh;
  if (bisAktuell < vonAngefragt) {
    const grund = vonAngefragt > heute ? 'zeitraum_in_zukunft' : 'kein_abgeschlossener_tag';
    aktuellRoh = leerePeriode(ids, grund);
    vorherRoh = leerePeriode(ids, grund);
  } else {
    aktuellFenster = { von: vonAngefragt, bis: bisAktuell };
    const laenge = tagNr(bisAktuell)! - tagNr(vonAngefragt)! + 1;
    const vorherVon = plusTage(vonAngefragt, -laenge);
    const vorherBis = plusTage(vonAngefragt, -1);
    vorherFenster = { von: vorherVon, bis: vorherBis };
    aktuellRoh = periodeRoh(k, basisNorm.blocks, ids, aktuellFenster.von, aktuellFenster.bis, fachFilter, global, bereinigt);
    vorherRoh = periodeRoh(k, basisNorm.blocks, ids, vorherFenster.von, vorherFenster.bis, fachFilter, global, bereinigt);
  }

  const fenster = (f: MusterZeitraum | null): MusterZeitraum => f ?? { von: vonAngefragt, bis: bisAngefragt };
  const personen: MusterPerson[] = ids.map((id) => {
    const a = aktuellRoh.personen.get(id) ?? leereRoh(new Set(['klassenliste_leer']));
    const p = vorherRoh.personen.get(id) ?? leereRoh(new Set(['klassenliste_leer']));
    const mk = (feld: 'isoliert' | 'tagesanfang' | 'tagesende', f: MusterZeitraum | null) =>
      macheKennzahl(a[feld], fenster(f).von, fenster(f).bis);
    const mv = (feld: 'isoliert' | 'tagesanfang' | 'tagesende', f: MusterZeitraum | null) =>
      macheKennzahl(p[feld], fenster(f).von, fenster(f).bis);
    const iso = vergleich(mk('isoliert', aktuellFenster), mv('isoliert', vorherFenster));
    const anf = vergleich(mk('tagesanfang', aktuellFenster), mv('tagesanfang', vorherFenster));
    const ende = vergleich(mk('tagesende', aktuellFenster), mv('tagesende', vorherFenster));
    const luecken = [...new Set([...iso.jetzt.datenluecken, ...iso.vorher.datenluecken, ...anf.jetzt.datenluecken, ...anf.vorher.datenluecken, ...ende.jetzt.datenluecken, ...ende.vorher.datenluecken])].sort();
    return { untisId: id, isoliert: iso, tagesanfang: anf, tagesende: ende, datenluecken: luecken };
  });

  const klasseMache = (feld: 'isoliert' | 'tagesanfang' | 'tagesende'): MusterVergleich => {
    const a = aktuellRoh.klasse[feld];
    const p = vorherRoh.klasse[feld];
    const minimum = (periode: PeriodeRoh): Luecke[] => {
      const anzahl = k.auswertung ? [...periode.personen.values()].filter(p=>(p[feld].nenner ?? 0)>0).length : ids.length;
      return anzahl < MINDEST_PERSONEN ? ['mindestpersonen'] : [];
    };
    const ja = macheKennzahl(a, fenster(aktuellFenster).von, fenster(aktuellFenster).bis, minimum(aktuellRoh));
    const jp = macheKennzahl(p, fenster(vorherFenster).von, fenster(vorherFenster).bis, minimum(vorherRoh));
    return vergleich(ja, jp);
  };
  const klasse = {
    personen: ids.length,
    isoliert: klasseMache('isoliert'),
    tagesanfang: klasseMache('tagesanfang'),
    tagesende: klasseMache('tagesende'),
    datenluecken: [] as Luecke[]
  };
  klasse.datenluecken = [...new Set([
    ...klasse.isoliert.jetzt.datenluecken, ...klasse.isoliert.vorher.datenluecken,
    ...klasse.tagesanfang.jetzt.datenluecken, ...klasse.tagesanfang.vorher.datenluecken,
    ...klasse.tagesende.jetzt.datenluecken, ...klasse.tagesende.vorher.datenluecken
  ])].sort();

  return {
    zeitraum: {
      angefragt: { von: vonAngefragt, bis: bisAngefragt },
      heute,
      aktuell: aktuellFenster,
      vorher: vorherFenster,
      fach: fach || null,
      zukunftAbgeschnitten
    },
    mindestwerte: MINDESTWERTE,
    personen,
    klasse,
    bereinigt
  };
}
