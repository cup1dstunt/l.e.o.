// QA 2C · C10: Varianten aus C02–C08. 7 Gruppen × 215 Paare (Fehlerfall +
// gültige Gegenprobe) = 3.010 unterschiedliche Parameterkombinationen über drei
// feste Seeds. Je Paar werden Seed, Reihenfolge, Eingabedifferenz und Parameter
// lokal als JSONL protokolliert; im Fallbericht stehen Zähler und minimale Beispiele.
import { appendFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FallSammler } from './fall.mts';
import {
  uhr, leereDaten, OPT, OPT4, beispielBasis, tabellenText, paketAus, machSitzung,
  kleinWelt, kleineSchule, kleineBuch, kleinBericht, lokalSpurSetzen, zustand, kuerze,
  holeUndUebernimm, enthaeltPersonendaten, fehlerArt
} from './hilfen.mts';
import {
  HALBJAHRE, PRUEF_SEED, FACH_ENGLISCH, FACH_MATHE, erzeugeSchule, erzeugePlan,
  personenInKlasse, schuelerZeilen, eigeneRosterIds, type Welt, type Stunde, type BuchZeile
} from './welt.mts';
import { stammdatenPruefen, stammdatenAnwenden } from '../../../app/src/lib/stammdaten.ts';
import { uebernehmen } from '../../../app/src/lib/untisimport/zusammenfuehren.ts';
import { holen } from '../../../app/src/lib/untisimport/abruf.ts';
import { datencheck, geprueftUebernehmen, Pruefstopp } from '../../../app/src/lib/untisimport/datencheck.ts';
import { stundenbasis } from '../../../app/src/lib/hilfen.ts';

const SEEDS = [20261216, 20261217, 20261218];
const PAARE = 215;
const AUSGABE = process.env.QA2C_AUSGABE ?? '/tmp';
const PAAR_DATEI = join(AUSGABE, 'varianten-paare.jsonl');
writeFileSync(PAAR_DATEI, '');

function rng(start: number) {
  let a = start >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface PaarErgebnis {
  defektOk: boolean; gegenOk: boolean;
  parameterDefekt: any; parameterGegen: any;
  reihenfolge: string; eingabeDifferenz: string;
  defektInfo?: any; gegenInfo?: any;
}

// ---------- gemeinsame minimale Daten ----------
const B0RAW = beispielBasis();
const B0 = structuredClone(B0RAW);
B0.schueler = []; B0.mitarbeit = []; B0.fehlzeiten = []; B0.verspaetungen = []; B0.notizen = [];
B0.termine = []; B0.material = []; B0.nachschreiben = [];
const K0 = B0.kurse.find((k: any) => k.id === 'k-fos');
K0.schueler = []; K0.zellen = {}; K0.endnoten = {};
B0.kurse = [K0];

function miniMit(person?: any): any {
  const d = structuredClone(B0);
  if (person) {
    d.schueler.push({ ...person, geschlecht: 'd', mailDienst: '', klasse: '2FOS 25-1', klasseSicher: true });
    d.kurse[0].schueler = [person.id];
  }
  return d;
}
function neueAufnehmen(v: any): any {
  const a: Record<string, number[]> = {};
  for (const g of v.neu) a[g.kursId] = g.zeilen.map((_: any, i: number) => i);
  return a;
}

// ---------- kleine Welt für C02/C07/C08 ----------
const KS = kleineSchule();
const KLEIN_ROWS = schuelerZeilen(KS);
const KLEIN_ZEILEN = (rows: any[]) => [['id', 'foreName', 'longName', 'klasse.name', 'birthDate', 'attribute.Nachteilsausgleich'].join('\t'),
  ...rows.map((r) => [r.id, r.foreName, r.longName, 'KBM 26-1', r.birthDate ?? '', ''].join('\t'))].join('\n');
const KLEIN_D0 = { d: null as any };
async function holeKleinD0(): Promise<any> {
  if (KLEIN_D0.d) return KLEIN_D0.d;
  uhr('2026-11-13T13:00:00+01:00');
  const d = leereDaten();
  const r = await holeUndUebernimm(kleinWelt(), d, OPT);
  if (r.holenFehler || r.uebernahmeFehler) throw new Error('C10 kleine Baseline: ' + (r.holenFehler || r.uebernahmeFehler));
  lokalSpurSetzen(d, 1001, 0);
  KLEIN_D0.d = d;
  return d;
}
function kleinWeltMit(rows: any[]): Welt {
  return kleinWelt({ schueler: rows, bericht: () => KLEIN_ZEILEN(rows) });
}
function kleinTraceOk(d: any): boolean {
  const notiz = d.notizen.find((n: any) => n.id === 'q-0-u1001');
  const note = d.kurse.some((k: any) => Object.entries(k.zellen ?? {}).some(([key, z]: [string, any]) => key.endsWith(':u1001') && z?.wert === 7));
  return !!notiz && notiz.schuelerId === 'u1001' && note;
}

// ---------- Welt 500 für C05/C06/C08 ----------
const SCH500 = erzeugeSchule(PRUEF_SEED);
const HJ2 = HALBJAHRE[2];
const PLAN500 = erzeugePlan(SCH500, HJ2);
const UHR500 = '2027-01-29T12:00:00+01:00';
function straenge500(klasseId: number, fachId = FACH_ENGLISCH) {
  return PLAN500.filter((s) => s.klasseId === klasseId && s.fachId === fachId && !s.code).sort((a, b) => a.datum.localeCompare(b.datum));
}
function welt500(plan: Stunde[], buch: BuchZeile[] = []): Welt {
  return { schule: SCH500, halbjahr: HJ2, plan, buch };
}
const BUCH_CACHE = new Map<string, { buch: BuchZeile[]; d: any }>();
async function basisBuch(n: number, spread: number): Promise<{ buch: BuchZeile[]; d: any }> {
  const key = `${n}|${spread}`;
  if (BUCH_CACHE.has(key)) return BUCH_CACHE.get(key)!;
  const st = straenge500(16).slice(spread % 2, (spread % 2) + n);
  const roaster = personenInKlasse(SCH500, 16, HJ2.index);
  const arten: BuchZeile['art'][] = ['offen', 'E', 'UE'];
  const buch: BuchZeile[] = st.map((s, i) => ({ studentId: roaster[(i + spread) % roaster.length].id, datum: s.datum, beginn: s.beginn, art: arten[(i + spread) % 3] }));
  uhr(UHR500);
  const d = leereDaten();
  const r = await holeUndUebernimm(welt500(PLAN500, buch), d, OPT);
  if (r.holenFehler || r.uebernahmeFehler) throw new Error('C10 C05-Baseline: ' + (r.holenFehler || r.uebernahmeFehler));
  const out = { buch, d };
  BUCH_CACHE.set(key, out);
  return out;
}
const PLAN_D0 = { d: null as any };
async function basisPlan(): Promise<any> {
  if (PLAN_D0.d) return PLAN_D0.d;
  uhr(UHR500);
  const d = leereDaten();
  const r = await holeUndUebernimm(welt500(PLAN500, []), d, OPT);
  if (r.holenFehler || r.uebernahmeFehler) throw new Error('C10 C06-Baseline: ' + (r.holenFehler || r.uebernahmeFehler));
  PLAN_D0.d = d;
  return d;
}

function status1001(d: any): string | undefined {
  const s = d.schueler.find((x: any) => x.untisId === 1001);
  const f = d.fehlzeiten.find((x: any) => x.quelle === 'untis' && x.schuelerId === s?.id && x.datum === ZIEL7.datum && x.beginn === ZIEL7.beginn);
  return f?.status;
}
const ZIEL7_BUCH = kleineBuch(8)[0];
const ZIEL7 = { datum: ZIEL7_BUCH.datum, beginn: `${String(Math.floor(ZIEL7_BUCH.beginn / 100)).padStart(2, '0')}:${String(ZIEL7_BUCH.beginn % 100).padStart(2, '0')}` };
function kleinWeltRow(idx: number, art: BuchZeile['art']): Welt {
  const buch = kleineBuch(8).map((z, i): BuchZeile => i === idx ? { ...z, art } : z);
  return kleinWelt({ buch });
}
const PKG_CACHE = new Map<string, any>();
async function pkgKlein(idx: number, art: BuchZeile['art']): Promise<any> {
  const key = `${idx}|${art}`;
  if (PKG_CACHE.has(key)) return PKG_CACHE.get(key);
  uhr('2026-11-13T12:00:00+01:00');
  const p = await holen(machSitzung(kleinWeltRow(idx, art)).sitzung as any, () => {}, {});
  PKG_CACHE.set(key, p);
  return p;
}
function statusZiel7(d: any, row: BuchZeile): string | undefined {
  const s = d.schueler.find((x: any) => x.untisId === Number(row.studentId));
  const beginn = `${String(Math.floor(row.beginn / 100)).padStart(2, '0')}:${String(row.beginn % 100).padStart(2, '0')}`;
  return d.fehlzeiten.find((x: any) => x.quelle === 'untis' && x.schuelerId === s?.id && x.datum === row.datum && x.beginn === beginn)?.status;
}

function datumsListe(): string[] {
  const out: string[] = [];
  for (let m = 2008; m <= 2010; m++) for (let t = 1; t <= 28; t += 3) out.push(`${m}-0${(t % 9) + 1}-${String(t).padStart(2, '0')}`);
  return out;
}
const DATEN = datumsListe();

// ---------- Generatoren ----------

async function genC02(idx: number, rnd: () => number, seed: number): Promise<PaarErgebnis> {
  const d0 = await holeKleinD0();
  const row1001 = KLEIN_ROWS.find((r) => Number(r.id) === 1001)!;
  const orig = row1001.birthDate;
  const art = (['voll', 'fehlt', 'widerspruch'] as const)[Math.floor(rnd() * 3)];
  const szenarium = ['altFehlt', 'beideIds', 'zweiTreffer', 'lokalBelegt'][idx % 4];
  const newId = 1501 + idx * 3;
  const mitGeb = (row: any, a: string) => ({ ...row, birthDate: a === 'voll' ? orig : a === 'fehlt' ? '' : '2011-12-12' });
  const rows = KLEIN_ROWS.filter((r) => Number(r.id) !== 1001);
  const neu = { ...mitGeb(row1001, art), id: newId, key: 'K' + newId };
  if (szenarium === 'altFehlt' || szenarium === 'lokalBelegt') rows.push(neu);
  else if (szenarium === 'beideIds') { rows.push(row1001); rows.push(neu); }
  else { rows.push(neu); rows.push({ ...neu, id: newId + 1, key: 'K' + (newId + 1) }); }
  const d = structuredClone(d0);
  if (szenarium === 'lokalBelegt') d.schueler.push({ id: 'u' + newId, vorname: 'Lokal', nachname: 'Belegt', geburt: '', geschlecht: 'd', mailDienst: '' });
  const vor = zustand(d);
  const r = await holeUndUebernimm(kleinWeltMit(rows), d, OPT);
  const text = `${r.holenFehler ?? ''} ${r.uebernahmeFehler ?? ''}`.trim();
  const gestoppt = !!text;
  const traceOk = kleinTraceOk(d);
  const namensgleich = d.schueler.filter((s: any) => s.vorname === row1001.foreName && s.nachname === row1001.longName).length;
  const defektOk = gestoppt ? (zustand(d) === vor && traceOk) : (namensgleich <= 1 && traceOk);
  // Gegenprobe: gleiche ID, nur Nachname geändert oder unverändert -> erfolgreich, Spur bleibt
  const dG = structuredClone(d0);
  const rename = idx % 2 === 0 ? 'Neu' + idx : row1001.longName;
  const rowsG = KLEIN_ROWS.map((r2) => Number(r2.id) === 1001 ? { ...r2, longName: rename } : r2);
  const rG = await holeUndUebernimm(kleinWeltMit(rowsG), dG, OPT);
  const textG = `${rG.holenFehler ?? ''} ${rG.uebernahmeFehler ?? ''}`.trim();
  const pG = dG.schueler.find((x: any) => x.untisId === 1001);
  const gegenOk = !textG && kleinTraceOk(dG) && pG?.nachname === rename && dG.schueler.filter((x: any) => x.untisId === 1001).length === 1;
  return {
    defektOk, gegenOk,
    parameterDefekt: { fall: 'C02', idx, szenarium, geburtstag: art, neueId: newId, seed },
    parameterGegen: { fall: 'C02', idx, rename, seed, id: 1001 },
    reihenfolge: szenarium === 'beideIds' ? 'alteId+neueId, dann Uebernahme' : 'neueId ohne alteId, dann Uebernahme',
    eingabeDifferenz: `Geburtstag=${art}, Szenarium=${szenarium}, neueId=${newId}`,
    defektInfo: { gestoppt, text: kuerze(text, 120), namensgleich, unveraendert: zustand(d) === vor },
    gegenInfo: { text: kuerze(textG, 100), nachname: pG?.nachname }
  };
}

async function genC03(idx: number, rnd: () => number, seed: number): Promise<PaarErgebnis> {
  const KONFLIKT = 'Abgleich gestoppt. Widersprüchliche Personendaten zur selben Schüler-ID. Bitte die Zuordnung in WebUntis prüfen.';
  const vornamen = ['Zoë', 'Jürgen', 'Anna', 'Elif', 'Milan', 'Nora'];
  const nachnamen = ['Müller-Lüdenscheidt', 'Öztürk', 'Weiß', 'Şahin', 'Muster', 'Schmidt'];
  const vorname = vornamen[Math.floor(rnd() * vornamen.length)];
  const nachname = nachnamen[Math.floor(rnd() * nachnamen.length)];
  const id = 5000 + idx * 2;
  const birthA = DATEN[(idx * 3) % DATEN.length];
  const birthB = DATEN[(idx * 5 + 7) % DATEN.length] === birthA ? '2011-11-11' : DATEN[(idx * 5 + 7) % DATEN.length];
  const order = idx % 2; // 0 WebUntis zuerst, 1 Datei zuerst
  const fileRow = (birth: string, mitId: boolean) => tabellenText([(mitId
    ? { id: String(id), foreName: vorname, longName: nachname, 'klasse.name': '2FOS 25-1', birthDate: birth }
    : { Nachname: nachname, Vorname: vorname, Klasse: '2FOS 25-1', Geburtsdatum: birth.replace(/^(\d+)-(\d+)-(\d+)$/, '$3.$2.$1') })], mitId ? '\t' : ';');
  const person = (d: any) => d.schueler.filter((s: any) => s.vorname === vorname && s.nachname === nachname);

  /** Ein Lauf mit eigenem Zustand und eigenem try/catch: eine Ausnahme im Konfliktfall darf die Gegenprobe nicht verhindern. */
  function lauf(konflikt: boolean) {
    const d = miniMit();
    const basis = { order: order === 0 ? 'WebUntis dann Datei' : 'Datei dann WebUntis', konflikt };
    try {
      if (order === 0) {
        // WebUntis zuerst: Person mit birthA vorhanden, danach Datei mit birthB (Konflikt) oder birthA (Gegenprobe).
        uebernehmen(d, paketAus([{ id, vorname, nachname, geburt: birthA, klasse: '2FOS 25-1' }]), OPT4);
        const vor = zustand(d);
        const dateiGeburt = konflikt ? birthB : birthA;
        const v: any = stammdatenPruefen(d, fileRow(dateiGeburt, true), undefined, '2026-11-13');
        const angewendet = stammdatenAnwenden(d, v);
        const p = person(d)[0];
        const anzahl = person(d).length;
        const unveraendert = zustand(d) === vor;
        const meldung = v.konflikte === 1 && v.treffer.length === 0 && v.neu.length === 0;
        if (konflikt) {
          return {
            ok: meldung && unveraendert && anzahl === 1 && p?.geburt === birthA && p?.untisId === id && angewendet.geburt === 0,
            info: { ...basis, konflikte: v.konflikte ?? null, treffer: v.treffer.length, neu: v.neu.length, erwarteteMeldung: meldung,
              unveraendert, anzahl, geburt: p?.geburt ?? null, untisId: p?.untisId ?? null, angewendet }
          };
        }
        return {
          ok: (v.konflikte ?? 0) === 0 && v.treffer.length === 1 && anzahl === 1 && p?.geburt === birthA && p?.untisId === id && angewendet.geburt === 0,
          info: { ...basis, konflikte: v.konflikte ?? null, treffer: v.treffer.length, neu: v.neu.length, anzahl, geburt: p?.geburt ?? null, untisId: p?.untisId ?? null, angewendet }
        };
      }
      // Datei zuerst: Dateiperson mit birthA, danach WebUntis mit birthB (Konflikt) oder birthA (Gegenprobe).
      const v0 = stammdatenPruefen(d, fileRow(birthA, false), undefined, '2026-11-13');
      stammdatenAnwenden(d, v0, { aufnehmen: neueAufnehmen(v0) });
      const vor = zustand(d);
      const webGeburt = konflikt ? birthB : birthA;
      let fehler = '';
      let art: string | null = null;
      try {
        uebernehmen(d, paketAus([{ id, vorname, nachname, geburt: webGeburt, klasse: '2FOS 25-1' }]), OPT4);
      } catch (e) {
        fehler = e instanceof Error ? e.message : String(e);
        art = fehlerArt(e);
      }
      const p = person(d)[0];
      const anzahl = person(d).length;
      const unveraendert = zustand(d) === vor;
      if (konflikt) {
        const erwarteteMeldung = art === 'Error' && fehler === KONFLIKT;
        return {
          ok: erwarteteMeldung && unveraendert && anzahl === 1 && p?.geburt === birthA && p?.untisId === undefined,
          info: { ...basis, gestoppt: !!fehler, fehler: kuerze(fehler, 160), fehlerArt: art, erwarteteMeldung,
            unveraendert, anzahl, geburt: p?.geburt ?? null, untisId: p?.untisId ?? null }
        };
      }
      return {
        ok: !fehler && anzahl === 1 && p?.geburt === birthA && p?.untisId === id,
        info: { ...basis, fehler: kuerze(fehler, 160), fehlerArt: art, anzahl, geburt: p?.geburt ?? null, untisId: p?.untisId ?? null }
      };
    } catch (e) {
      // Unerwartete Ausnahmen gelten als Fehler, nicht als bestandener Stopp.
      return { ok: false, info: { ...basis, unerwarteteAusnahme: `${fehlerArt(e)}: ${kuerze(e instanceof Error ? e.message : String(e), 160)}` } };
    }
  }
  const def = lauf(true);
  const geg = lauf(false);
  return {
    defektOk: def.ok, gegenOk: geg.ok,
    parameterDefekt: { fall: 'C03', idx, id, vorname, nachname, birthA, birthB, order, seed },
    parameterGegen: { fall: 'C03', idx, id, vorname, nachname, birthA, birthGleich: birthA, order, seed },
    reihenfolge: order === 0 ? 'WebUntis dann Datei' : 'Datei dann WebUntis',
    eingabeDifferenz: `Geburtsdatum Datei ${birthB} statt ${birthA}, id=${id}`,
    defektInfo: def.info,
    gegenInfo: geg.info
  };
}

async function genC04(idx: number, rnd: () => number, seed: number): Promise<PaarErgebnis> {
  const paare = [
    ['Zoë', 'Müller-Lüdenscheidt', 'Zoe', 'Mueller-Luedenscheidt'],
    ['Jürgen', 'Öztürk', 'Juergen', 'Oeztuerk'],
    ['Anna', 'Weiß', 'Anna', 'Weiss'],
    ['Elif', 'Şahin', 'Elif', 'Sahin'],
    ['Zoë', 'Muster', 'Zoe', 'Muster'],
    ['Anna-Lena', 'Müller-Lüdenscheidt', 'Anna Lena', 'Müller Lüdenscheidt'],
    ['Anna Maria', 'Muster', 'Anna-Maria', 'Muster'],
    ['Zoë', 'Müller', 'Zoe\u0308', 'Mu\u0308ller'],
    ['Zoë', 'Öztürk', 'Zoe', 'Ozturk'],
    ['Max', 'Muster', 'max', 'MUSTER']
  ];
  const sicher = [0, 1, 2, 3, 4, 5, 6, 9];
  const pIdx = idx % paare.length;
  const [altV, altN, varV, varN] = paare[pIdx];
  const birth = DATEN[idx % DATEN.length];
  function lauf(altV2: string, altN2: string, v: string, n: string, birthRow: string) {
    const d = miniMit({ id: 'p1', vorname: altV2, nachname: altN2, geburt: birth, klasse: '2FOS 25-1' });
    const text = tabellenText([{ Nachname: n, Vorname: v, Klasse: '2FOS 25-1', Geburtsdatum: birthRow.replace(/^(\d+)-(\d+)-(\d+)$/, '$3.$2.$1') }], ';');
    const vor = stammdatenPruefen(d, text, undefined, '2026-11-13');
    const a = stammdatenAnwenden(d, vor, { aufnehmen: neueAufnehmen(vor) });
    const anzahl = d.schueler.length;
    return { treffer: vor.treffer.length, neu: vor.neu.reduce((s: number, g: any) => s + g.zeilen.length, 0), anzahl, angewendet: a };
  }
  const def = lauf(altV, altN, varV, varN, birth);
  const defektOk = def.treffer === 1 && def.anzahl === 1 && def.neu === 0;
  const cIdx = sicher[(idx + 1) % sicher.length];
  const [cv, cn] = [paare[cIdx][2], paare[cIdx][3]];
  const geg = lauf(paare[cIdx][0], paare[cIdx][1], cv, cn, birth);
  const gegenOk = geg.treffer === 1 && geg.anzahl === 1 && geg.neu === 0;
  return {
    defektOk, gegenOk,
    parameterDefekt: { fall: 'C04', idx, paar: pIdx, altV, altN, varV, varN, birth, seed },
    parameterGegen: { fall: 'C04', idx, paar: cIdx, cv, cn, birth, seed },
    reihenfolge: 'Dateivorschau dann Anwenden',
    eingabeDifferenz: `Schreibweise ${altN}/${altV} -> ${varN}/${varV}`,
    defektInfo: def,
    gegenInfo: geg
  };
}

async function genC05(idx: number, rnd: () => number, seed: number): Promise<PaarErgebnis> {
  const n = [4, 8, 12, 16][Math.floor(rnd() * 4)];
  const spread = idx % 2;
  const basis = await basisBuch(n, spread);
  const k = 1 + Math.floor(rnd() * Math.min(3, n));
  const pos = ['start', 'mitte', 'ende'][Math.floor(rnd() * 3)] as 'start' | 'mitte' | 'ende';
  const wegListe = pos === 'start' ? basis.buch.slice(0, k) : pos === 'ende' ? basis.buch.slice(-k) : basis.buch.slice(Math.floor((n - k) / 2), Math.floor((n - k) / 2) + k);
  const wegSet = new Set(wegListe.map((z) => `${z.studentId}|${z.datum}|${z.beginn}`));
  const kurz = basis.buch.filter((z) => !wegSet.has(`${z.studentId}|${z.datum}|${z.beginn}`));
  async function lade(buch: BuchZeile[], d0: any) {
    uhr(UHR500);
    const d = structuredClone(d0);
    const vor = zustand(d);
    const p = await holen(machSitzung(welt500(PLAN500, buch)).sitzung as any, () => {}, {});
    const c = datencheck(d, p as any);
    let stopp = false;
    try { geprueftUebernehmen(d, p as any, OPT); }
    catch (e) { if (e instanceof Pruefstopp) stopp = true; }
    return { warnings: c.warnungen, stopp, unveraendert: zustand(d) === vor, d, p };
  }
  const def = await lade(kurz, basis.d);
  const nach = def.d.fehlzeiten.filter((f: any) => f.quelle === 'untis').length;
  const defektOk = def.warnings.length > 0 || def.stopp || def.unveraendert || nach === n;
  // Gegenprobe: Statuskorrektur einer Zeile
  const zielIdx = idx % n;
  const ziel = basis.buch[zielIdx];
  const neuArt: BuchZeile['art'] = ziel.art === 'E' ? 'UE' : 'E';
  const korr = basis.buch.map((z, i) => i === zielIdx ? { ...z, art: neuArt } : z);
  const geg = await lade(korr, basis.d);
  const kKurs = geg.d.kurse.find((k2: any) => k2.untis && k2.untis.klasseId === 16 && k2.untis.fachId === FACH_ENGLISCH);
  const s = geg.d.schueler.find((x: any) => x.untisId === Number(ziel.studentId));
  const beginn = `${String(Math.floor(ziel.beginn / 100)).padStart(2, '0')}:${String(ziel.beginn % 100).padStart(2, '0')}`;
  const f = geg.d.fehlzeiten.find((x: any) => x.quelle === 'untis' && x.kursId === kKurs?.id && x.schuelerId === s?.id && x.datum === ziel.datum && x.beginn === beginn);
  const gegenOk = geg.warnings.length === 0 && !geg.stopp && f?.status === (neuArt === 'E' ? 'E' : 'UE');
  return {
    defektOk, gegenOk,
    parameterDefekt: { fall: 'C05', idx, n, weg: k, pos, spread, seed },
    parameterGegen: { fall: 'C05', idx, n, zielIdx, neuArt, spread, seed },
    reihenfolge: `Basis ${n} Zeilen, danach ${k} entfernt (${pos})`,
    eingabeDifferenz: `${k} von ${n} Zeilen fehlen (${pos}); Gegenprobe Status ${ziel.art}->${neuArt}`,
    defektInfo: { warnings: def.warnings, stopp: def.stopp, vor: n, nach },
    gegenInfo: { warnings: geg.warnings, stopp: geg.stopp, status: f?.status }
  };
}

function zusatzDatum(idx: number): string {
  const d = new Date(Date.UTC(2026, 7, 25 + (idx % 140)));
  return d.toISOString().slice(0, 10);
}

async function genC06(idx: number, rnd: () => number, seed: number): Promise<PaarErgebnis> {
  const d0 = await basisPlan();
  const klasse = [16, 17, 24, 25][idx % 4];
  const fach = [FACH_ENGLISCH, FACH_MATHE][Math.floor(rnd() * 2)];
  const alle = PLAN500.filter((s) => s.klasseId === klasse && s.fachId === fach).sort((a, b) => a.datum.localeCompare(b.datum));
  const n = 1 + Math.floor(rnd() * Math.min(3, alle.length));
  const pos = ['start', 'mitte', 'ende'][Math.floor(rnd() * 3)] as 'start' | 'mitte' | 'ende';
  const weg = pos === 'start' ? alle.slice(0, n) : pos === 'ende' ? alle.slice(-n) : alle.slice(Math.floor((alle.length - n) / 2), Math.floor((alle.length - n) / 2) + n);
  const wegSet = new Set(weg.map((x) => `${x.datum}|${x.beginn}|${x.klasseId}|${x.fachId}`));
  const kurzPlan = PLAN500.filter((x) => !wegSet.has(`${x.datum}|${x.beginn}|${x.klasseId}|${x.fachId}`));
  const kursVor = d0.kurse.find((k: any) => k.untis && k.untis.klasseId === klasse && k.untis.fachId === fach);
  async function lade(plan: Stunde[], d0x: any) {
    uhr(UHR500);
    const d = structuredClone(d0x);
    const vor = zustand(d);
    const p = await holen(machSitzung(welt500(plan, [])).sitzung as any, () => {}, {});
    const c = datencheck(d, p as any);
    let stopp = false;
    try { geprueftUebernehmen(d, p as any, OPT); }
    catch (e) { if (e instanceof Pruefstopp) stopp = true; }
    return { warnings: c.warnungen, stopp, unveraendert: zustand(d) === vor, d, p };
  }
  const vorGeplant = stundenbasis(d0, kursVor, new Date()).geplant;
  const def = await lade(kurzPlan, d0);
  const kNach = def.d.kurse.find((k: any) => k.untis && k.untis.klasseId === klasse && k.untis.fachId === fach);
  const nachGeplant = kNach ? stundenbasis(def.d, kNach, new Date()).geplant : null;
  const defektOk = def.warnings.length > 0 || def.stopp || def.unveraendert || nachGeplant === vorGeplant;
  // Gegenprobe: eine zusätzliche reguläre Stunde an einem freien Tag
  const datum = zusatzDatum(idx);
  const zusatz: Stunde = { datum, beginn: 800, ende: 845, klasseId: klasse, fachId: fach, raum: 'R101' };
  const plusPlan = [...PLAN500, zusatz];
  const geg = await lade(plusPlan, d0);
  const kG = geg.d.kurse.find((k: any) => k.untis && k.untis.klasseId === klasse && k.untis.fachId === fach);
  const gegOk = geg.warnings.length === 0 && !geg.stopp && !!kG && (kG.untisStunden ?? []).some((z: string) => z.startsWith(datum));
  return {
    defektOk, gegenOk: gegOk,
    parameterDefekt: { fall: 'C06', idx, klasse, fach, n, pos, seed },
    parameterGegen: { fall: 'C06', idx, klasse, fach, datum, seed },
    reihenfolge: 'Planänderung, dann Abruf und Übernahme',
    eingabeDifferenz: `Plan ${n} Zeilen ${pos} entfernt; Gegenprobe Zusatzstunde ${datum}`,
    defektInfo: { warnings: def.warnings, stopp: def.stopp, vorGeplant, nachGeplant },
    gegenInfo: { warnings: geg.warnings, stopp: geg.stopp, datum, gefunden: !!kG }
  };
}

async function genC07(idx: number, rnd: () => number, seed: number): Promise<PaarErgebnis> {
  const d0 = await holeKleinD0();
  const rowIdx = idx % 8;
  const buch = kleineBuch(8);
  const row = buch[rowIdx];
  const paare: [BuchZeile['art'], BuchZeile['art']][] = [['offen', 'UE'], ['E', 'UE'], ['offen', 'E'], ['UE', 'E']];
  let [altArt, neuArt] = paare[Math.floor(rnd() * paare.length)];
  let pAlt = await pkgKlein(rowIdx, altArt);
  let pNeu = await pkgKlein(rowIdx, neuArt);
  // Bei vorhandener Sequenznummer die tatsächlich ältere/neuere Rolle bestimmen,
  // weil der Paket-Cache Reihenfolgen über verschiedene Indizes teilt.
  if (pAlt.sequenz !== undefined && pNeu.sequenz !== undefined && pAlt.sequenz > pNeu.sequenz) {
    [pAlt, pNeu] = [pNeu, pAlt];
    [altArt, neuArt] = [neuArt, altArt];
  }
  const dDef = structuredClone(d0);
  let neuFehler = '';
  try { uhr('2026-11-13T13:00:00+01:00'); geprueftUebernehmen(dDef, structuredClone(pNeu), OPT); }
  catch (e) { neuFehler = e instanceof Error ? `${e.constructor.name}: ${e.message}` : String(e); }
  const vorAlt = zustand(dDef);
  let altStopp = false; let altFehler = '';
  try { uhr('2026-11-13T13:01:00+01:00'); geprueftUebernehmen(dDef, structuredClone(pAlt), OPT); }
  catch (e) { altFehler = e instanceof Error ? e.message : String(e); altStopp = e instanceof Pruefstopp; if (!altStopp) neuFehler = neuFehler || altFehler; }
  const defStatus = statusZiel7(dDef, row);
  const erwartet = neuArt === 'offen' ? 'offen' : neuArt;
  const defZustandGleich = zustand(dDef) === vorAlt;
  // Auf dem Abrufbranch muss das ältere Paket als Pruefstopp abgewiesen werden und
  // dennoch der neuere Status samt unverändertem Zustand bestehen. Auf den alten
  // Ständen wird es ohne Stopp übernommen und setzt den Status zurück.
  const defektOk = !neuFehler && defStatus === erwartet && (!altStopp || defZustandGleich);
  const dG = structuredClone(d0);
  uhr('2026-11-13T13:00:00+01:00'); geprueftUebernehmen(dG, structuredClone(pAlt), OPT);
  uhr('2026-11-13T13:01:00+01:00'); geprueftUebernehmen(dG, structuredClone(pNeu), OPT);
  const gegStatus = statusZiel7(dG, row);
  const gegenOk = gegStatus === erwartet;
  return {
    defektOk, gegenOk,
    parameterDefekt: { fall: 'C07', idx, rowIdx, altArt, neuArt, seed, order: 'neu<alt' },
    parameterGegen: { fall: 'C07', idx, rowIdx, altArt, neuArt, seed, order: 'alt<neu' },
    reihenfolge: 'Abruf neu (UE) zuerst, alt (offen/E) danach',
    eingabeDifferenz: `Zielzeile ${rowIdx}, Datenstand ${altArt}->${neuArt}, Abschlussreihenfolge umgekehrt`,
    defektInfo: { status: defStatus, erwartet, feld: 'fehlzeiten.status', altStopp, altFehler: kuerze(altFehler, 140), zustandGleich: defZustandGleich, neuFehler: kuerze(neuFehler, 120) },
    gegenInfo: { status: gegStatus, erwartet }
  };
}

const PROBE_SMALL = { log: [] as string[] };
async function probeKleinLog(): Promise<string[]> {
  if (PROBE_SMALL.log.length) return PROBE_SMALL.log;
  uhr('2026-11-13T13:00:00+01:00');
  const sz = machSitzung(kleinWelt());
  await holen(sz.sitzung as any, () => {}, {});
  PROBE_SMALL.log = sz.log.slice();
  return PROBE_SMALL.log;
}

async function genC08(idx: number, rnd: () => number, seed: number): Promise<PaarErgebnis> {
  const log = await probeKleinLog();
  const kern = new Set(['getCurrentSchoolyear', 'getKlassen', 'getSubjects', 'getRooms', 'getTimetable', 'getTimetableWithAbsences', 'getStudents']);
  const kernIndizes = log.map((m, i) => ({ m, i: i + 1 })).filter((x) => kern.has(x.m));
  const wahl = kernIndizes[idx % kernIndizes.length];
  const erst = idx % 2 === 0;
  const clock = `2026-11-13T${String(8 + (idx % 9)).padStart(2, '0')}:${String(idx % 60).padStart(2, '0')}:00+01:00`;
  const d0 = erst ? leereDaten() : await holeKleinD0();
  const d = structuredClone(d0);
  const vor = zustand(d);
  uhr(clock);
  const sz = machSitzung(kleinWelt());
  let nr = 0;
  const zaehle = (fn: (...args: any[]) => any) => async (...args: any[]) => { nr++; if (nr === wahl.i) throw new Error('Simulierter Abbruch ' + wahl.i); return fn(...args); };
  sz.sitzung.r = zaehle(sz.sitzung.r); sz.sitzung.rest = zaehle(sz.sitzung.rest);
  let text = '', paket: any;
  try { paket = await holen(sz.sitzung as any, () => {}, {}); } catch (e) { text = kuerze(e instanceof Error ? e.message : String(e), 120); }
  const defektOk = !!text && !paket && zustand(d) === vor;
  // Gegenprobe: sauberer Import ohne Fehlschlag
  const dG = leereDaten();
  const rG = await holeUndUebernimm(kleinWelt(), dG, OPT);
  const eigene = 6;
  const gegenOk = !rG.holenFehler && !rG.uebernahmeFehler && dG.schueler.filter((s: any) => s.untisId !== undefined).length === eigene;
  return {
    defektOk, gegenOk,
    parameterDefekt: { fall: 'C08', idx, grenze: wahl.i, methode: wahl.m, erst, clock, seed },
    parameterGegen: { fall: 'C08', idx, clock, seed, sauber: true },
    reihenfolge: erst ? 'Erstimport mit Abbruch' : 'bestehender Bestand mit Abbruch',
    eingabeDifferenz: `Abbruch an Aufruf ${wahl.i} (${wahl.m}), ${erst ? 'Erstimport' : 'Bestand'}`,
    defektInfo: { text, paket: !!paket, unveraendert: zustand(d) === vor },
    gegenInfo: { fehler: rG.holenFehler || rG.uebernahmeFehler, schueler: dG.schueler.filter((s: any) => s.untisId !== undefined).length }
  };
}

const GENERATOREN: Record<string, (idx: number, rnd: () => number, seed: number) => Promise<PaarErgebnis>> = {
  C02: genC02, C03: genC03, C04: genC04, C05: genC05, C06: genC06, C07: genC07, C08: genC08
};

export async function laufeC10(s: FallSammler): Promise<void> {
  const globalCombos = new Set<string>();
  let gesamtPaare = 0;
  let gesamtDefektFehler = 0, gesamtGegenFehler = 0;
  const seedCounts: Record<string, number> = {};
  const gruppen: Record<string, any> = {};
  for (const [gi, gruppe] of Object.keys(GENERATOREN).entries()) {
    const gen = GENERATOREN[gruppe];
    let defektFehler = 0, gegenFehler = 0;
    const minimal: any[] = [];
    const lokaleSeeds: Record<string, number> = {};
    let combos = 0;
    await s.fallAsync(`C10-${gruppe}`, `Varianten ${gruppe}: 215 Paare Fehlerfall/Gegenprobe über drei Seeds`, async () => {
      for (let idx = 0; idx < PAARE; idx++) {
        const seed = SEEDS[(idx + gi) % SEEDS.length];
        lokaleSeeds[seed] = (lokaleSeeds[seed] ?? 0) + 1;
        seedCounts[seed] = (seedCounts[seed] ?? 0) + 1;
        const rnd = rng((seed * 2654435761 + idx * 40503 + gi * 7919) >>> 0);
        let res: PaarErgebnis;
        try {
          res = await gen(idx, rnd, seed);
        } catch (e) {
          res = { defektOk: false, gegenOk: false, parameterDefekt: { fall: gruppe, idx }, parameterGegen: { fall: gruppe, idx }, reihenfolge: '', eingabeDifferenz: '', defektInfo: { ausnahme: kuerze(e instanceof Error ? e.message : String(e), 160) } };
        }
        if (!res.defektOk) defektFehler++;
        if (!res.gegenOk) gegenFehler++;
        globalCombos.add(`${gruppe}-defekt|${JSON.stringify(res.parameterDefekt)}`);
        globalCombos.add(`${gruppe}-gegen|${JSON.stringify(res.parameterGegen)}`);
        combos += 2;
        appendFileSync(PAAR_DATEI, JSON.stringify({
          gruppe, idx, seed, reihenfolge: res.reihenfolge, eingabedifferenz: res.eingabeDifferenz,
          parameterDefekt: res.parameterDefekt, parameterGegen: res.parameterGegen,
          defektOk: res.defektOk, gegenOk: res.gegenOk,
          defektInfo: res.defektInfo, gegenInfo: res.gegenInfo
        }) + '\n');
        if ((!res.defektOk || !res.gegenOk) && minimal.length < 3) {
          minimal.push({ idx, seed, defektOk: res.defektOk, gegenOk: res.gegenOk, eingabeDifferenz: res.eingabeDifferenz, defektInfo: res.defektInfo, gegenInfo: res.gegenInfo });
        }
      }
      return {
        ok: defektFehler === 0 && gegenFehler === 0,
        soll: '215 Fehler/Gegenprobe-Paare je Gruppe; gültige Gegenproben bestehen, Fehlerfälle zeigen die Abweichung',
        ist: { paare: PAARE, kombinationen: combos, seeds: lokaleSeeds, defektFehler, gegenFehler, minimal },
        auswirkung: defektFehler ? `${defektFehler} von ${PAARE} Fehlerfällen weichen vom Soll ab; ${gegenFehler} Gegenproben fehlerhaft.` : undefined,
        minimal: minimal.slice(0, 2)
      };
    });
    gesamtPaare += PAARE;
    gesamtDefektFehler += defektFehler;
    gesamtGegenFehler += gegenFehler;
    gruppen[gruppe] = { paare: PAARE, kombinationen: combos, seeds: lokaleSeeds, defektFehler, gegenFehler };
  }

  await s.fallAsync('C10-01', 'Deckung: mindestens 3.000 unterschiedliche Kombinationen, drei Seeds, mindestens 100 Paare je Gruppe', async () => {
    const gruppenOk = Object.values(gruppen).every((g: any) => g.paare >= 100);
    const seedsOk = Object.keys(seedCounts).length >= 3;
    const ok = globalCombos.size >= 3000 && gesamtPaare >= 700 && gruppenOk && seedsOk;
    return {
      ok,
      soll: 'mindestens 3.000 unterschiedliche Parameterkombinationen aus C02–C08, mindestens 100 Fehler/Gegenprobe-Paare pro Gruppe, mindestens drei feste Seeds; Seed, Reihenfolge und Eingabedifferenz je Paar lokal protokolliert',
      ist: {
        gruppen: gruppen, paareGesamt: gesamtPaare, kombinationenEinzigartig: globalCombos.size,
        seeds: seedCounts, defektFehlerGesamt: gesamtDefektFehler, gegenFehlerGesamt: gesamtGegenFehler,
        protokoll: PAAR_DATEI,
        produktstaende: { basis: 'c101231 (app b9e863ab…)', main: '7331d2a (app b9e863ab…)', hinweis: 'App-Bäume identisch; jeder minimierte Befund gilt für beide Stände. Bei neuem Produktstand Suite erneut ausführen.' }
      },
      gegenprobe: 'Gegenproben je Gruppe bestehen; identische Wiederholungen und alte B8-Varianten werden nicht als neue Fälle gezählt.',
      minimal: Object.entries(gruppen).filter(([, g]: any) => g.defektFehler > 0).map(([g, v]: any) => `${g}: ${v.defektFehler}/${v.paare} Fehlerfälle`)
    };
  });
}
