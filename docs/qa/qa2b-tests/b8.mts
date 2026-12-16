// QA 2B · B8: Verlauf und Last mit 500 Personen, 100 vollständigen Abläufen und 2.000 Varianten.
import { uhr, uhrEin, uhrAus, erzeugeSchule, HALBJAHRE, standardWelt, machSitzung, leereDaten, schuelerZeilen, eigeneRosterIds, personenInKlasse, erzeugePlan, PRUEF_SEED, type BuchZeile, type Stunde, type Welt } from './welt.mts';
import { FallSammler } from './fall.mts';
import { pruefeReferenz, referenzNoteSetzen } from './referenz.mts';
import { holen } from '../../../app/src/lib/untisimport/abruf.ts';
import { datencheck, geprueftUebernehmen, Pruefstopp } from '../../../app/src/lib/untisimport/datencheck.ts';
import { kleinDaten, kleinSitzung, berichtCsv, SCHUELER, OPT, berichtMitId, berichtMitZeile, berichtZeile, holeUndUebernimm, BUCH_A } from './klein.mts';
import { beispielDaten } from '../../../app/src/lib/beispiel.ts';
import { stammdatenPruefen, stammdatenAnwenden } from '../../../app/src/lib/stammdaten.ts';
import { uebernehmen } from '../../../app/src/lib/untisimport/zusammenfuehren.ts';

const OPTW = { beispielEntfernen: true, benutzer: 'lehrkraft', schule: 'testschule' };
const OPT4 = { beispielEntfernen: false, benutzer: 'lehrkraft', schule: 'testschule' };
const SCHULE = erzeugeSchule(PRUEF_SEED);
const UHREN: string[][] = [
  ['2025-10-27T08:00:00+01:00', '2025-12-03T10:00:00+01:00', '2026-01-30T12:00:00+01:00'],
  ['2026-02-02T08:00:00+01:00', '2026-03-29T03:30:00+02:00', '2026-05-06T10:00:00+02:00'],
  ['2026-08-24T08:00:00+02:00', '2026-10-25T02:30:00+02:00', '2026-10-25T02:30:00+01:00', '2026-11-25T13:00:00+01:00', '2027-01-29T12:00:00+01:00'],
  ['2027-02-01T08:00:00+01:00', '2027-03-29T08:00:00+02:00', '2027-05-05T10:00:00+02:00']
];
const WELTEN = HALBJAHRE.map((hj) => standardWelt(SCHULE, hj.index));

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

function macheBuch(n: number): BuchZeile[] {
  const hj = HALBJAHRE[2];
  const plan = erzeugePlan(SCHULE, hj);
  const out: BuchZeile[] = [];
  const arten: BuchZeile['art'][] = ['offen', 'E', 'UE'];
  const gesehen = new Set<string>();
  let runde = 0;
  while (out.length < n && runde < n * 50) {
    for (let j = 0; j < hj.eigeneKlassen.length && out.length < n; j++) {
      const klasseId = hj.eigeneKlassen[j];
      const stunden = plan.filter((s) => s.klasseId === klasseId && !s.code);
      const rooster = personenInKlasse(SCHULE, klasseId, hj.index);
      if (!stunden.length || !rooster.length) continue;
      const st = stunden[(runde * 5 + j * 3) % stunden.length];
      const p = rooster[(runde * 7 + j) % rooster.length];
      const key = `${p.id}|${st.datum}|${st.beginn}`;
      if (gesehen.has(key)) continue;
      gesehen.add(key);
      out.push({ studentId: p.id, datum: st.datum, beginn: st.beginn, art: arten[(runde + j) % arten.length] });
    }
    runde++;
  }
  return out;
}

function berichtAusSmall(rows: any[], id: number): string {
  const klasse = id === 1 ? 'BFS 25-1' : 'FOS 26-1';
  return ['id\tforeName\tlongName\tklasse.name\tbirthDate\tattribute.Nachteilsausgleich',
    ...rows.filter((x) => x.klasse === klasse).map((x) => berichtZeile(x.id, x.vorname, x.nachname, klasse, x.birthDate))].join('\n');
}

async function importiereWelt(welt: Welt, clock: string, d: any = leereDaten()) {
  uhr(clock);
  const p = await holen(machSitzung(welt).sitzung as any, () => {}, {});
  const e = geprueftUebernehmen(d, p as any, OPTW);
  return { p, e };
}

function packe(rows: { id: number; vorname: string; nachname: string; geburt: string; klasse?: string }[]): any {
  const kopf = 'id\tforeName\tlongName\tklasse.name\tbirthDate\tattribute.Nachteilsausgleich';
  return {
    kuerzel: 'Abc', von: '2026-08-24', bis: '2027-01-29', kurse: [],
    schueler: rows.map((r) => ({ untisId: r.id, vorname: r.vorname, nachname: r.nachname, geschlecht: 'w' as const, ...(r.geburt ? { geburt: r.geburt } : {}) })),
    stunden: [], fehlzeiten: [], verspaetungen: [], ausfaelle: [],
    stammdaten: [[kopf, ...rows.map((r) => [r.id, r.vorname, r.nachname, r.klasse ?? '2FOS 25-1', r.geburt, ''].join('\t'))].join('\n')]
  };
}

export async function laufeB8(s: FallSammler): Promise<void> {
  uhrEin();
  try {
    // ---------- 100 vollständige Abläufe mit je Erst- und Wiederholungsimport ----------
    await s.fallAsync('B8-01', '100 vollständige Abläufe gegen das Referenzmodell: Personen, Kurse, Geburtsdaten, Noten, Fehlzeiten, Volljährigkeit', async () => {
      const t0 = performance.now();
      const mem0 = process.memoryUsage().heapUsed;
      let ablaeufe = 0, importVersuche = 0, importErfolge = 0, vollAbweichungen = 0;
      const beispiele: any[] = [];
      const coverage = { halbjahre: new Set<number>(), clock: new Set<string>() };
      for (let i = 0; i < 100; i++) {
        const hjIdx = i % 4;
        const hj = HALBJAHRE[hjIdx];
        const clock = UHREN[hjIdx][Math.floor(i / 4) % UHREN[hjIdx].length];
        coverage.halbjahre.add(hjIdx); coverage.clock.add(clock);
        uhr(clock);
        const welt = WELTEN[hjIdx];
        const d = leereDaten();
        let p: any;
        importVersuche++;
        try { p = await holen(machSitzung(welt).sitzung as any, () => {}, {}); } catch (e) { vollAbweichungen++; if (beispiele.length < 3) beispiele.push({ ablauf: i, phase: 'holen', fehler: String(e) }); continue; }
        try { geprueftUebernehmen(d, p, OPTW); importErfolge++; } catch (e) { vollAbweichungen++; if (beispiele.length < 3) beispiele.push({ ablauf: i, phase: 'uebernehmen', fehler: String(e) }); continue; }
        const a1 = pruefeReferenz(d, SCHULE, hj, welt.plan, welt.buch, clock);
        if (a1.length) { vollAbweichungen += a1.length; if (beispiele.length < 3) beispiele.push({ ablauf: i, phase: 'referenz1', abw: a1.slice(0, 2) }); }
        const lokal = referenzNoteSetzen(d, SCHULE, hj, i);
        importVersuche++;
        let p2: any;
        try { p2 = await holen(machSitzung(welt).sitzung as any, () => {}, {}); } catch (e) { vollAbweichungen++; if (beispiele.length < 3) beispiele.push({ ablauf: i, phase: 'holen2', fehler: String(e) }); continue; }
        try { geprueftUebernehmen(d, p2, OPTW); importErfolge++; } catch (e) { vollAbweichungen++; if (beispiele.length < 3) beispiele.push({ ablauf: i, phase: 'uebernehmen2', fehler: String(e) }); continue; }
        const a2 = pruefeReferenz(d, SCHULE, hj, welt.plan, welt.buch, clock, { lokal });
        if (a2.length) { vollAbweichungen += a2.length; if (beispiele.length < 3) beispiele.push({ ablauf: i, phase: 'referenz2', abw: a2.slice(0, 2) }); }
        ablaeufe++;
      }
      const mem1 = process.memoryUsage().heapUsed;
      const dauer = Math.round(performance.now() - t0);
      return {
        ok: ablaeufe === 100 && vollAbweichungen === 0 && importErfolge === importVersuche,
        soll: '100 Abläufe, je 2 vollständige Importe, 0 Referenzabweichungen',
        ist: { ablaeufe, vollimporte: importVersuche, importErfolge, vollAbweichungen, dauerMs: dauer, speicherHeapMB: +(mem1 / 1048576).toFixed(2), speicherDeltaMB: +((mem1 - mem0) / 1048576).toFixed(2), halbjahre: [...coverage.halbjahre], uhrzeiten: coverage.clock.size, beispiele },
        gegenprobe: 'jeder Ablauf enthält eine gültige Gegenprobe ohne Defekt; lokale Note und Notiz bleiben erhalten'
      };
    });

    await s.fallAsync('B8-02', 'Abdeckung: vier Halbjahre, Halbjahreswechsel und Berliner Zeitumstellungen in den 100 Abläufen', async () => {
      const alle = new Set<string>();
      for (let i = 0; i < 100; i++) { const hjIdx = i % 4; alle.add(UHREN[hjIdx][Math.floor(i / 4) % UHREN[hjIdx].length]); }
      const wechsel = [...alle].filter((x) => ['2026-01-30', '2026-02-02', '2026-08-24', '2027-01-29', '2027-02-01'].includes(x.slice(0, 10)));
      const dst = [...alle].filter((x) => ['2025-10-27', '2026-03-29', '2026-10-25', '2027-03-29'].includes(x.slice(0, 10)));
      return { ok: wechsel.length >= 3 && dst.length >= 3, soll: 'Halbjahreswechsel und Berliner Frühjahrs-/Herbstumstellung kommen vor', ist: { halbjahreswechsel: wechsel, zeitumstellungen: dst } };
    });

    // ---------- V1: Berichts-IDs (kleine Welt) ----------
    await s.fallAsync('B8-V1', '250 Varianten Berichts-IDs: ungültig, doppelt, unbekannt, fremd, mit gültiger Gegenprobe', async () => {
      const rnd = rng(PRUEF_SEED + 1);
      const dK = kleinDaten('2026-11-13T13:00:00+01:00');
      uhr('2026-11-13T13:00:00+01:00');
      await holeUndUebernimm(kleinSitzung().sitzung, dK, OPT);
      const bfs = berichtCsv('BFS 25-1');
      const formen = ['', 'null', '0', '-1', '1.5', '01001', '1001e0', '9007199254740993', '8888', 'doppelt'];
      let defekte = 0, gegen = 0, fehler = 0;
      const minimal: any[] = [];
      for (let k = 0; k < 125; k++) {
        const form = formen[k % formen.length];
        let report: string;
        if (form === 'doppelt') report = berichtMitZeile(bfs, bfs.split('\n')[1], (['start', 'mitte', 'ende'] as const)[k % 3]);
        else report = berichtMitId(bfs, '1001', form);
        // Defektfall
        defekte++;
        const d = structuredClone(dK); const vor = JSON.stringify(d);
        const r = await holeUndUebernimm(kleinSitzung({ bericht: (id) => id === 1 ? report : berichtCsv('FOS 26-1') }).sitzung, d, OPT);
        const text = r.holenFehler || r.uebernahmeFehler;
        const ok = /Schüler-ID/.test(text) && JSON.stringify(d) === vor;
        if (!ok) { fehler++; if (minimal.length < 3) minimal.push({ id: 'defekt', form, text: text.slice(0, 100) }); }
        // gültige Gegenprobe
        gegen++;
        const dG = structuredClone(dK);
        const rG = await holeUndUebernimm(kleinSitzung({ bericht: (id) => id === 1 ? bfs : berichtCsv('FOS 26-1') }).sitzung, dG, OPT);
        const kurs = dG.kurse.find((x: any) => x.klasse === 'BFS 25-1' && x.fach === 'Englisch');
        const idsG = (kurs?.schueler ?? []).map((x: string) => dG.schueler.find((y: any) => y.id === x)?.untisId).sort((a: number, b: number) => a - b);
        const okG = !rG.holenFehler && !rG.uebernahmeFehler && JSON.stringify(idsG) === JSON.stringify([1001, 1003, 1004, 1005]);
        if (!okG) { fehler++; if (minimal.length < 3) minimal.push({ id: 'gegenprobe', form, idsG }); }
      }
      return { ok: fehler === 0, soll: '125 Defektfälle stoppen ohne Zustandsänderung, 125 Gegenproben bestehen', ist: { varianten: 250, defekte, gegenproben: gegen, fehler, minimal } };
    });

    // ---------- V2: Klassenbuchkürzungen (500er Welt) ----------
    await s.fallAsync('B8-V2', '250 Varianten Klassenbuchkürzung: 1 bis 3 Zeilen, 25-Prozent-Grenzen, Gegenprobe Statuskorrektur', async () => {
      const rnd = rng(PRUEF_SEED + 2);
      const hj = HALBJAHRE[2]; const clock = '2027-01-29T12:00:00+01:00';
      const cache = new Map<number, { buch: BuchZeile[]; d: any }>();
      for (const n of [4, 8, 12, 16]) {
        const buch = macheBuch(n);
        const d = leereDaten();
        await importiereWelt({ schule: SCHULE, halbjahr: hj, plan: erzeugePlan(SCHULE, hj), buch }, clock, d);
        cache.set(n, { buch, d });
      }
      let defekte = 0, gegen = 0, fehler = 0; const minimal: any[] = [];
      for (let k = 0; k < 125; k++) {
        const n = [4, 8, 12, 16][Math.floor(rnd() * 4)];
        const basis = cache.get(n)!;
        const weg = 1 + Math.floor(rnd() * Math.min(3, n));
        const pos = ['start', 'mitte', 'ende'][Math.floor(rnd() * 3)] as 'start' | 'mitte' | 'ende';
        const idx = pos === 'start' ? Array.from({ length: weg }, (_, i) => i) : pos === 'mitte' ? Array.from({ length: weg }, (_, i) => Math.floor((n - weg) / 2) + i) : Array.from({ length: weg }, (_, i) => n - weg + i);
        const kurz = basis.buch.filter((_, i) => !idx.includes(i));
        defekte++;
        const d = structuredClone(basis.d); const vor = JSON.stringify(d);
        const p = await holen(machSitzung({ schule: SCHULE, halbjahr: hj, plan: erzeugePlan(SCHULE, hj), buch: kurz }).sitzung as any, () => {}, {});
        const c = datencheck(d, p as any);
        let stopp = false;
        try { geprueftUebernehmen(d, p as any, OPTW); } catch (e) { stopp = e instanceof Pruefstopp; }
        const nach = d.fehlzeiten.filter((f: any) => f.quelle === 'untis').length;
        if (!(c.warnungen.length > 0 || stopp || JSON.stringify(d) === vor || nach === n)) { fehler++; if (minimal.length < 3) minimal.push({ fall: 'defekt', n, weg, pos, nach }); }
        gegen++;
        const ziel = basis.buch.find((z) => z.art !== 'E')!;
        const neu = basis.buch.map((z) => z === ziel ? { ...z, art: 'E' as const } : z);
        const dG = structuredClone(basis.d);
        const pG = await holen(machSitzung({ schule: SCHULE, halbjahr: hj, plan: erzeugePlan(SCHULE, hj), buch: neu }).sitzung as any, () => {}, {});
        const cG = datencheck(dG, pG as any);
        let stoppG = false;
        try { geprueftUebernehmen(dG, pG as any, OPTW); } catch { stoppG = true; }
        const statusG = dG.fehlzeiten.find((f: any) => f.quelle === 'untis' && f.datum === ziel.datum)?.status;
        if (!(cG.warnungen.length === 0 && !stoppG && statusG === 'E')) { fehler++; if (minimal.length < 3) minimal.push({ fall: 'gegenprobe', n, statusG }); }
      }
      return { ok: fehler === 0, soll: 'Defektfälle warnen/stoppen/erhalten, Gegenproben ändern nur den Status', ist: { varianten: 250, defekte, gegenproben: gegen, fehler, minimal } };
    });

    // ---------- V3: Plankürzungen (500er Welt) ----------
    await s.fallAsync('B8-V3', '250 Varianten Plankürzung: 1 bis 3 Zeilen, Anfang/Mitte/Ende/25 Prozent, gültige Gegenprobe', async () => {
      const rnd = rng(PRUEF_SEED + 3);
      const hj = HALBJAHRE[2]; const clock = '2027-01-29T12:00:00+01:00';
      const plan = erzeugePlan(SCHULE, hj);
      const buch = macheBuch(12);
      const basis = leereDaten();
      await importiereWelt({ schule: SCHULE, halbjahr: hj, plan, buch }, clock, basis);
      let defekte = 0, gegen = 0, fehler = 0; const minimal: any[] = [];
      for (let k = 0; k < 125; k++) {
        const anzahl = 1 + Math.floor(rnd() * 3);
        const pos = ['start', 'mitte', 'ende', 'viertel'][Math.floor(rnd() * 4)];
        let kurz = [...plan];
        if (pos === 'start') kurz = kurz.slice(anzahl);
        else if (pos === 'ende') kurz = kurz.slice(0, -anzahl);
        else if (pos === 'mitte') kurz.splice(Math.floor(kurz.length / 2), anzahl);
        else kurz = kurz.slice(0, Math.floor(kurz.length * 0.75));
        defekte++;
        const d = structuredClone(basis); const vorTermine = JSON.stringify(d.kurse.map((x: any) => x.untisStunden ?? []));
        const p = await holen(machSitzung({ schule: SCHULE, halbjahr: hj, plan: kurz, buch }).sitzung as any, () => {}, {});
        const c = datencheck(d, p as any);
        let stopp = false;
        try { geprueftUebernehmen(d, p as any, OPTW); } catch { stopp = true; }
        const nachTermine = JSON.stringify(d.kurse.map((x: any) => x.untisStunden ?? []));
        if (!(c.warnungen.length > 0 || stopp || nachTermine === vorTermine)) { fehler++; if (minimal.length < 3) minimal.push({ fall: 'defekt', anzahl, pos }); }
        gegen++;
        const dG = structuredClone(basis);
        const pG = await holen(machSitzung({ schule: SCHULE, halbjahr: hj, plan, buch }).sitzung as any, () => {}, {});
        const cG = datencheck(dG, pG as any);
        let stoppG = false;
        try { geprueftUebernehmen(dG, pG as any, OPTW); } catch { stoppG = true; }
        if (!(cG.warnungen.length === 0 && !stoppG)) { fehler++; if (minimal.length < 3) minimal.push({ fall: 'gegenprobe', anzahl, pos }); }
      }
      return { ok: fehler === 0, soll: 'Defektfälle warnen/stoppen/erhalten, Gegenproben bestehen', ist: { varianten: 250, defekte, gegenproben: gegen, fehler, minimal } };
    });

    // ---------- V4: Identität (kleine Welt) ----------
    await s.fallAsync('B8-V4', '250 Varianten Identität: Wechsel trotz gleicher ID, neue ID, Namensänderung als Gegenprobe', async () => {
      const rnd = rng(PRUEF_SEED + 4);
      uhr('2026-11-13T13:00:00+01:00');
      const d0 = kleinDaten('2026-11-13T13:00:00+01:00');
      await holeUndUebernimm(kleinSitzung().sitzung, d0, OPT);
      const mitNote = (d: any) => {
        const s = d.schueler.find((x: any) => x.untisId === 1001);
        s.geburt = '2008-01-15';
        const k = d.kurse.find((x: any) => x.klasse === 'BFS 25-1' && x.fach === 'Englisch');
        k.zellen[`${k.leistungen[0].id}:${s.id}`] = { wert: 7 };
        return d;
      };
      const basis = mitNote(structuredClone(d0));
      let defekte = 0, gegen = 0, fehler = 0; const minimal: any[] = [];
      for (let k = 0; k < 125; k++) {
        const art = k % 2 === 0 ? 'swap' : 'newid';
        const rows = structuredClone(SCHUELER);
        if (art === 'swap') rows.splice(0, 1, { ...rows[0], vorname: 'Neue', nachname: 'Person', birthDate: '' });
        else rows.splice(0, 1, { ...rows[0], id: 1501, key: 'B1-neu' });
        defekte++;
        const d = structuredClone(basis);
        const r = await holeUndUebernimm(kleinSitzung({ schueler: rows, bericht: (id) => berichtAusSmall(rows, id) }).sitzung, d, OPT);
        const s1001 = d.schueler.find((x: any) => x.untisId === 1001);
        const kKurs = d.kurse.find((x: any) => x.klasse === 'BFS 25-1' && x.fach === 'Englisch');
        const note = kKurs?.zellen?.[`${kKurs.leistungen[0].id}:${s1001?.id}`]?.wert;
        const doppelt = d.schueler.filter((x: any) => x.untisId !== undefined && x.vorname === 'Alex' && x.nachname === 'Gleich' && x.klasse === 'BFS 25-1').length > 1;
        const okD = art === 'swap'
          ? (!!r.uebernahmeFehler || (s1001?.geburt !== '2008-01-15' && note !== 7) || !s1001)
          : (!!r.uebernahmeFehler || !doppelt);
        if (!okD) { fehler++; if (minimal.length < 3) minimal.push({ fall: 'defekt', art, geburt: s1001?.geburt, note, doppelt }); }
        gegen++;
        const rowsG = structuredClone(SCHUELER).map((x) => x.id === 1001 ? { ...x, nachname: 'Neuname' } : x);
        const dG = structuredClone(basis);
        const rG = await holeUndUebernimm(kleinSitzung({ schueler: rowsG, bericht: (id) => berichtAusSmall(rowsG, id) }).sitzung, dG, OPT);
        const sG = dG.schueler.find((x: any) => x.untisId === 1001);
        const kG = dG.kurse.find((x: any) => x.klasse === 'BFS 25-1' && x.fach === 'Englisch');
        const okG = !rG.holenFehler && !rG.uebernahmeFehler && sG?.nachname === 'Neuname' && sG?.geburt === '2008-01-15' && kG?.zellen?.[`${kG.leistungen[0].id}:${sG?.id}`]?.wert === 7;
        if (!okG) { fehler++; if (minimal.length < 3) minimal.push({ fall: 'gegenprobe', r: rG }); }
      }
      return { ok: fehler === 0, soll: 'Defektfälle übertragen keine Note, Gegenprobe Namensänderung besteht', ist: { varianten: 250, defekte, gegenproben: gegen, fehler, minimal } };
    });

    // ---------- V5: Reihenfolge (kleine Welt) ----------
    await s.fallAsync('B8-V5', '250 Varianten Reihenfolge: verspätetes Paket gegen neuen Stand, Gegenprobe richtige Reihenfolge', async () => {
      const rnd = rng(PRUEF_SEED + 5);
      uhr('2026-11-13T13:00:00+01:00');
      const d0 = kleinDaten('2026-11-13T13:00:00+01:00');
      await holeUndUebernimm(kleinSitzung().sitzung, d0, OPT);
      const buchNeu = BUCH_A.map((z) => z.key === 'B1' && z.datum === '2026-11-03' ? { ...z, art: 'E' as const } : z);
      const pAlt = await holen(kleinSitzung().sitzung as any, () => {}, {});
      const pNeu = await holen(kleinSitzung({ buch: buchNeu }).sitzung as any, () => {}, {});
      const status = (d: any) => d.fehlzeiten.find((x: any) => x.quelle === 'untis' && x.datum === '2026-11-03' && d.schueler.find((s: any) => s.id === x.schuelerId)?.untisId === 1001)?.status;
      let defekte = 0, gegen = 0, fehler = 0; const minimal: any[] = [];
      for (let k = 0; k < 125; k++) {
        defekte++;
        const d = structuredClone(d0);
        try { geprueftUebernehmen(d, structuredClone(pNeu), OPT); geprueftUebernehmen(d, structuredClone(pAlt), OPT); } catch { /* Prüfstopp */ }
        if (status(d) !== 'E') { fehler++; if (minimal.length < 3) minimal.push({ fall: 'defekt', status: status(d) }); }
        gegen++;
        const dG = structuredClone(d0);
        try { geprueftUebernehmen(dG, structuredClone(pAlt), OPT); geprueftUebernehmen(dG, structuredClone(pNeu), OPT); } catch { /* Prüfstopp */ }
        if (status(dG) !== 'E') { fehler++; if (minimal.length < 3) minimal.push({ fall: 'gegenprobe', status: status(dG) }); }
      }
      return { ok: fehler === 0, soll: 'auch bei verspätetem alten Paket bleibt E; Gegenprobe E', ist: { varianten: 250, defekte, gegenproben: gegen, fehler, minimal } };
    });

    // ---------- V6: Schüler-IDs in getStudents (500er Welt) ----------
    await s.fallAsync('B8-V6', '250 Varianten Schüler-IDs: ungültig, doppelt, Zahl/Text, gültige Text-Gegenprobe', async () => {
      const rnd = rng(PRUEF_SEED + 6);
      const hj = HALBJAHRE[2]; const welt = WELTEN[2]; const clock = UHREN[2][3];
      const rows0 = schuelerZeilen(SCHULE);
      const eigene = eigeneRosterIds(SCHULE, hj);
      const ziehl = rows0.map((r, i) => ({ r, i })).filter((x) => eigene.includes(Number(x.r.id)));
      const quell = ziehl.map((x) => x.i);
      const formen = ['fehlt', 'leer', 'null', 'null_nummer', 'negativ', 'kommazahl', 'unsicher', 'boolean', 'text_e1e3', 'duplikat_zahl', 'duplikat_text'];
      let defekte = 0, gegen = 0, fehler = 0; const minimal: any[] = [];
      uhr(clock);
      for (let k = 0; k < 125; k++) {
        const ziel = ziehl[Math.floor(rnd() * ziehl.length)].i;
        const form = formen[k % formen.length];
        const rows = structuredClone(rows0);
        defekte++;
        if (form === 'fehlt') Reflect.deleteProperty(rows[ziel], 'id');
        else if (form === 'leer') rows[ziel].id = '';
        else if (form === 'null') rows[ziel].id = null;
        else if (form === 'null_nummer') rows[ziel].id = 0;
        else if (form === 'negativ') rows[ziel].id = -1;
        else if (form === 'kommazahl') rows[ziel].id = 1.5;
        else if (form === 'unsicher') rows[ziel].id = 2 ** 53;
        else if (form === 'boolean') rows[ziel].id = true;
        else if (form === 'text_e1e3') rows[ziel].id = '1e3';
        else {
          const q = quell.filter((i) => i !== ziel)[Math.floor(rnd() * (quell.length - 1))];
          rows[ziel].id = form === 'duplikat_zahl' ? Number(rows0[q].id) : String(Number(rows0[q].id));
        }
        let text = '';
        try { await holen(machSitzung({ ...welt, schueler: rows }).sitzung as any, () => {}, {}); } catch (e) { text = e instanceof Error ? e.message : String(e); }
        if (!/Schüler-ID/.test(text)) { fehler++; if (minimal.length < 3) minimal.push({ fall: 'defekt', form, text: text.slice(0, 80) }); }
        gegen++;
        const rowsG = structuredClone(rows0);
        rowsG[ziel].id = String(rowsG[ziel].id);
        let okG = false; let textG = '';
        try { const pG = await holen(machSitzung({ ...welt, schueler: rowsG }).sitzung as any, () => {}, {}); okG = JSON.stringify(pG.schueler.map((x: any) => x.untisId).sort((a: number, b: number) => a - b)) === JSON.stringify(eigene); } catch (e) { textG = e instanceof Error ? e.message : String(e); }
        if (!okG) { fehler++; if (minimal.length < 3) minimal.push({ fall: 'gegenprobe', textG: textG.slice(0, 80) }); }
      }
      return { ok: fehler === 0, soll: '125 ungültige/doppelte stoppen, 125 Text-IDs laufen durch', ist: { varianten: 250, defekte, gegenproben: gegen, fehler, minimal } };
    });

    // ---------- V7: fremde Defektzeile (500er Welt) ----------
    await s.fallAsync('B8-V7', '250 Varianten fremde Defektzeile: Verfügbarkeit getrennt von Datenintegrität, gültige Gegenprobe', async () => {
      const rnd = rng(PRUEF_SEED + 7);
      const hj = HALBJAHRE[2]; const welt = WELTEN[2]; const clock = UHREN[2][3];
      const rows0 = schuelerZeilen(SCHULE);
      const eigene = eigeneRosterIds(SCHULE, hj);
      const fremd = rows0.map((r, i) => ({ r, i })).filter((x) => !eigene.includes(Number(x.r.id)));
      uhr(clock);
      let defekte = 0, gegen = 0, fehler = 0; const minimal: any[] = [];
      for (let k = 0; k < 125; k++) {
        const ziel = fremd[Math.floor(rnd() * fremd.length)].i;
        const rows = structuredClone(rows0);
        Reflect.deleteProperty(rows[ziel], 'id');
        defekte++;
        let text = '';
        try { const p = await holen(machSitzung({ ...welt, schueler: rows }).sitzung as any, () => {}, {}); if (!p) text = 'kein Paket'; } catch (e) { text = e instanceof Error ? e.message : String(e); }
        // Erwartung: kein Stopp. Ein Stopp ist ein Verfügbarkeitsfehler, kein Datenverlust.
        if (text) { fehler++; if (minimal.length < 3) minimal.push({ fall: 'defekt', text: text.slice(0, 100) }); }
        gegen++;
        let okG = false;
        try {
          const dG = leereDaten();
          const pG = await holen(machSitzung(welt).sitzung as any, () => {}, {});
          geprueftUebernehmen(dG, pG as any, OPTW);
          okG = JSON.stringify(dG.schueler.filter((s: any) => s.untisId !== undefined).map((s: any) => s.untisId).sort((a: number, b: number) => a - b)) === JSON.stringify(eigene);
        } catch { /* Gegenprobe fehlgeschlagen */ }
        if (!okG) { fehler++; if (minimal.length < 3) minimal.push({ fall: 'gegenprobe' }); }
      }
      return { ok: fehler === 0, soll: 'Defektfälle und Gegenproben laufen durch; fremde Defektzeile verursacht keine Datenänderung', ist: { varianten: 250, defekte, gegenproben: gegen, fehler, minimal } };
    });

    // ---------- V8: Datei/WebUntis-Widerspruch (kleine Datenbasis) ----------
    await s.fallAsync('B8-V8', '250 Varianten Datei/WebUntis: widersprüchliches Geburtsdatum ohne stille Zusammenführung, Gegenprobe gleich', async () => {
      const rnd = rng(PRUEF_SEED + 8);
      uhr('2026-11-13T13:00:00+01:00');
      const basisDaten = beispielDaten(new Date('2026-11-13T13:00:00+01:00'));
      const kopf = 'id\tforeName\tlongName\tklasse.name\tbirthDate\tattribute.Nachteilsausgleich';
      const fileCsv = (id: number, vorname: string, nachname: string, geburt: string) =>
        [kopf, [id, vorname, nachname, '2FOS 25-1', geburt, ''].join('\t')].join('\n');
      let defekte = 0, gegen = 0, fehler = 0; const minimal: any[] = [];
      for (let k = 0; k < 125; k++) {
        const id = 6000 + k;
        const vorname = 'Vorn' + k; const nachname = 'Nam' + k;
        const basis = { id, vorname, nachname, klasse: '2FOS 25-1', geburt: '2008-02-02' };
        // WebUntis zuerst
        const d = structuredClone(basisDaten);
        uebernehmen(d, packe([basis]), OPT4);
        const vorGeburt = d.schueler.find((s: any) => s.untisId === id)?.geburt;
        const v = stammdatenPruefen(d, fileCsv(id, vorname, nachname, '2009-12-12'));
        const matched = v.treffer.length;
        stammdatenAnwenden(d, v);
        const nachGeburt = d.schueler.find((s: any) => s.untisId === id)?.geburt;
        defekte++;
        // Ein Widerspruch darf nicht still das bestätigte Datum überschreiben.
        if (matched > 0 && nachGeburt !== vorGeburt) { fehler++; if (minimal.length < 3) minimal.push({ fall: 'defekt', id, vorGeburt, nachGeburt, matched }); }
        gegen++;
        const dG = structuredClone(basisDaten);
        uebernehmen(dG, packe([{ ...basis, geburt: '2008-02-02' }]), OPT4);
        const vG = stammdatenPruefen(dG, fileCsv(id, vorname, nachname, '2008-02-02'));
        stammdatenAnwenden(dG, vG);
        const sG = dG.schueler.find((s: any) => s.untisId === id);
        if (!(vG.treffer.length === 1 && sG?.geburt === '2008-02-02')) { fehler++; if (minimal.length < 3) minimal.push({ fall: 'gegenprobe', matched: vG.treffer.length, geburt: sG?.geburt }); }
      }
      void rnd;
      return { ok: fehler === 0, soll: 'Widerspruch wird nicht als Treffer übernommen; gleiche Daten werden korrekt zugeordnet', ist: { varianten: 250, defekte, gegenproben: gegen, fehler, minimal } };
    });
  } finally {
    uhrAus();
  }
}