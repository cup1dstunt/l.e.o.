// QA 2C · C09: Längsschnitt mit 500 Personen, 30 Klassen, zwei Schuljahren,
// vier Halbjahren, Klassenwechsel, Austritt, Rückkehr, Volljährigkeit und
// beiden Berliner Zeitumstellungen. 160 Verläufe mit Erstimport, Änderung,
// Wiederholung; Referenzvergleich nach jedem Schritt; Zeit und Speicher je Gruppe.
import { FallSammler } from './fall.mts';
import {
  uhr, leereDaten, OPT, machSitzung, lokalSpurSetzen, kuerze, zustand
} from './hilfen.mts';
import {
  HALBJAHRE, PRUEF_SEED, FACH_ENGLISCH, FACH_MATHE, erzeugeSchule, erzeugePlan, erzeugeBuch,
  personenInKlasse, alterAm, KLASSEN_LISTE, type Schule, type Halbjahr, type Stunde, type BuchZeile, type Person
} from './welt.mts';
import { holen } from '../../../app/src/lib/untisimport/abruf.ts';
import { geprueftUebernehmen } from '../../../app/src/lib/untisimport/datencheck.ts';

const UHREN: Record<number, string[]> = {
  0: ['2025-10-26T02:30:00+02:00', '2025-10-26T02:30:00+01:00', '2026-01-30T12:00:00+01:00'],
  1: ['2026-03-29T03:30:00+02:00', '2026-05-06T10:00:00+02:00', '2026-07-03T12:00:00+02:00'],
  2: ['2026-10-25T02:30:00+02:00', '2026-10-25T02:30:00+01:00', '2026-11-25T13:00:00+01:00', '2027-01-29T12:00:00+01:00'],
  3: ['2027-03-28T03:30:00+02:00', '2027-05-05T10:00:00+02:00', '2027-07-02T12:00:00+02:00']
};
const SCHULE = erzeugeSchule(PRUEF_SEED);
const KLASSEN = new Map(SCHULE.klassen.map((k) => [k.id, k.name]));
const PLAN_CACHE = new Map<number, Stunde[]>();
const BUCH_CACHE = new Map<number, BuchZeile[]>();

function planFuer(hjIdx: number): Stunde[] {
  if (!PLAN_CACHE.has(hjIdx)) PLAN_CACHE.set(hjIdx, erzeugePlan(SCHULE, HALBJAHRE[hjIdx]));
  return PLAN_CACHE.get(hjIdx)!;
}
function buchFuer(hjIdx: number): BuchZeile[] {
  if (!BUCH_CACHE.has(hjIdx)) BUCH_CACHE.set(hjIdx, erzeugeBuch(SCHULE, HALBJAHRE[hjIdx], planFuer(hjIdx), 24));
  return BUCH_CACHE.get(hjIdx)!;
}

function minuten(hhmm: string) { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; }
function hhmm(min: number) { return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`; }
function zahlZuZeit(n: number) { return `${String(Math.floor(n / 100)).padStart(2, '0')}:${String(n % 100).padStart(2, '0')}`; }
function einheiten(start: number, ende: number) { return Math.max(1, Math.round((Math.floor(ende / 100) * 60 + (ende % 100) - (Math.floor(start / 100) * 60 + start % 100)) / 45)); }

/** Unabhängige Erwartung aus Schule, Plan, Buch und Uhr. */
function pruefeWelt(
  d: any, schule: Schule, hj: Halbjahr, plan: Stunde[], buch: BuchZeile[], clock: string,
  initialOwnIds: number[], spur?: { schuelerId: string; zelle: string; notizId: string; wert: number; untisId: number }
): string[] {
  const abw: string[] = [];
  const datePart = clock.slice(0, 10);
  const ownNames = hj.eigeneKlassen.map((id) => KLASSEN.get(id)!);
  const own = schule.personen.filter((p) => ownNames.includes(p.klasseHj[hj.index]));
  const ownIds = own.map((p) => p.id).sort((a, b) => a - b);
  const selbst = d.schueler.filter((s: any) => s.untisId !== undefined);
  const dIds = selbst.map((s: any) => s.untisId).sort((a, b) => a - b);
  for (const id of ownIds) if (!dIds.includes(id)) abw.push(`person.fehlt: ${id}`);
  const erlaubt = new Set([...ownIds, ...initialOwnIds]);
  for (const id of dIds) if (!erlaubt.has(id)) abw.push(`person.unerwartet: ${id}`);
  if (d.schueler.filter((s: any) => s.untisId !== undefined && s.untisId === 0).length) abw.push('person.nullId');

  // Stammdaten der aktuell eigenen Personen
  for (const p of own) {
    const s = selbst.find((x: any) => x.untisId === p.id);
    if (!s) continue;
    if (s.vorname !== p.vorname || s.nachname !== p.nachname || s.geburt !== p.geburt)
      abw.push(`stammdaten: ${p.id} soll=${p.vorname} ${p.nachname} ${p.geburt} ist=${s.vorname} ${s.nachname} ${s.geburt}`);
    if (s.klasse && s.klasse !== p.klasseHj[hj.index])
      abw.push(`klasse: ${p.id} soll=${p.klasseHj[hj.index]} ist=${s.klasse}`);
  }

  // Kurse und Mitglieder
  const kurse = d.kurse.filter((k: any) => k.untis);
  const erwarteteKeys = hj.eigeneKlassen.flatMap((id) => [`${id}-${FACH_ENGLISCH}`, `${id}-${FACH_MATHE}`]).sort();
  const istKeys = kurse.map((k: any) => `${k.untis.klasseId}-${k.untis.fachId}`).sort();
  if (JSON.stringify(istKeys) !== JSON.stringify(erwarteteKeys)) abw.push(`kurse.keys: soll=${erwarteteKeys.length} ist=${istKeys.length}`);
  for (const k of kurse) {
    const key = `${k.untis.klasseId}-${k.untis.fachId}`;
    const soll = personenInKlasse(schule, k.untis.klasseId, hj.index).map((x) => x.id).sort((a, b) => a - b);
    const ist = k.schueler.map((sid: string) => d.schueler.find((x: any) => x.id === sid)?.untisId).filter((x: any) => x !== undefined).sort((a: number, b: number) => a - b);
    if (JSON.stringify(soll) !== JSON.stringify(ist)) abw.push(`kurs.${key}.mitglieder: soll=${soll.length} ist=${ist.length}`);
    const geplant = plan.filter((s) => s.klasseId === k.untis.klasseId && s.fachId === k.untis.fachId).length;
    const gehalten = plan.filter((s) => s.klasseId === k.untis.klasseId && s.fachId === k.untis.fachId && !s.code && s.datum <= datePart).length;
    const termine = (k.untisStunden ?? []).length;
    if (termine !== geplant) abw.push(`kurs.${key}.termine: soll=${geplant} ist=${termine}`);
    if (k.stundenGehalten !== gehalten) abw.push(`kurs.${key}.gehalten: soll=${gehalten} ist=${k.stundenGehalten}`);
  }

  // Fehlzeiten und Verspätungen aus Buch und Plan
  const sollFehl: string[] = [];
  const sollVersp: string[] = [];
  const personById = new Map(schule.personen.map((p) => [p.id, p]));
  for (const z of buch) {
    if (z.datum > datePart) continue;
    const p = personById.get(Number(z.studentId));
    if (!p) continue;
    const klName = p.klasseHj[hj.index] ?? '';
    const klasseId = hj.eigeneKlassen.find((id) => KLASSEN.get(id) === klName);
    if (!klasseId) continue;
    const st = plan.find((s) => s.klasseId === klasseId && s.datum === z.datum && s.beginn === z.beginn && !s.code);
    if (!st) continue;
    const key = `${klasseId}-${st.fachId}`;
    if (z.art === 'verspaetung') {
      sollVersp.push([p.id, z.datum, hhmm(minuten(zahlZuZeit(st.beginn)) + (z.minuten ?? 0)), z.minuten ?? 0, key].join('|'));
    } else {
      sollFehl.push([p.id, z.datum, zahlZuZeit(st.beginn), einheiten(st.beginn, st.ende), z.art, key].join('|'));
    }
  }
  const istFehl = d.fehlzeiten.filter((f: any) => f.quelle === 'untis').map((f: any) => {
    const s = d.schueler.find((x: any) => x.id === f.schuelerId);
    const k = d.kurse.find((x: any) => x.id === f.kursId);
    return [s?.untisId, f.datum, f.beginn, f.stunden, f.status, k ? `${k.untis?.klasseId}-${k.untis?.fachId}` : ''].join('|');
  }).sort();
  if (JSON.stringify(istFehl) !== JSON.stringify(sollFehl.sort())) abw.push(`fehlzeiten: soll=${sollFehl.length} ist=${istFehl.length}`);
  const istVersp = d.verspaetungen.filter((v: any) => v.quelle === 'untis').map((v: any) => {
    const s = d.schueler.find((x: any) => x.id === v.schuelerId);
    const k = d.kurse.find((x: any) => x.id === v.kursId);
    return [s?.untisId, v.datum, v.ankunft, v.minuten, k ? `${k.untis?.klasseId}-${k.untis?.fachId}` : ''].join('|');
  }).sort();
  if (JSON.stringify(istVersp) !== JSON.stringify(sollVersp.sort())) abw.push(`verspaetungen: soll=${sollVersp.length} ist=${istVersp.length}`);

  // Volljährigkeit
  const sollVoll = own.filter((p) => alterAm(p.geburt, datePart) >= 18).length;
  const istVoll = selbst.filter((s: any) => ownIds.includes(s.untisId) && alterAm(s.geburt, datePart) >= 18).length;
  if (sollVoll !== istVoll) abw.push(`volljaehrigkeit: soll=${sollVoll} ist=${istVoll}`);

  // lokale Spur bleibt bei derselben Person
  if (spur) {
    const notiz = d.notizen.find((n: any) => n.id === spur.notizId);
    if (!notiz || notiz.schuelerId !== spur.schuelerId) abw.push(`spur.notiz: fehlt oder falsche Person`);
    const k = d.kurse.find((x: any) => x.zellen?.[spur.zelle] !== undefined);
    const zelle = d.kurse.some((x: any) => x.zellen?.[spur.zelle]?.wert === spur.wert);
    if (!k || !zelle) abw.push(`spur.note: fehlt oder Wert anders`);
  }
  return abw;
}

interface GruppeStat {
  verläufe: number; ausgeloest: number; abgeschlossen: number; abgebrochen: number;
  abweichungen: number; dauerMs: number; heapDeltaMB: number; szenarien: Record<string, number>; uhren: string[];
}

export async function laufeC09(s: FallSammler): Promise<void> {
  const gesamt: GruppeStat[] = [];
  let abweichungen: any[] = [];
  let fehlversuche = 0;
  const tStart = performance.now();
  for (let hjIdx = 0; hjIdx < 4; hjIdx++) {
    const hj = HALBJAHRE[hjIdx];
    const plan = planFuer(hjIdx);
    const buchBasis = buchFuer(hjIdx);
    const groupStart = performance.now();
    const heapStart = process.memoryUsage().heapUsed;
    const stat: GruppeStat = { verläufe: 0, ausgeloest: 0, abgeschlossen: 0, abgebrochen: 0, abweichungen: 0, dauerMs: 0, heapDeltaMB: 0, szenarien: {}, uhren: [] };
    for (let k = 0; k < 40; k++) {
      const clock = UHREN[hjIdx][k % UHREN[hjIdx].length];
      if (!stat.uhren.includes(clock)) stat.uhren.push(clock);
      const schuleT: Schule = structuredClone(SCHULE);
      const eigeneIds = hj.eigeneKlassen.map((id) => KLASSEN.get(id)!);
      const initial = schuleT.personen.filter((p) => eigeneIds.includes(p.klasseHj[hjIdx]));
      const initialIds = initial.map((p) => p.id).sort((a, b) => a - b);
      const szenario = ['klasse', 'austritt', 'rueckkehr', 'korrektur'][k % 4];
      stat.szenarien[szenario] = (stat.szenarien[szenario] ?? 0) + 1;
      let changedId: number | undefined;
      let buchT: BuchZeile[] = structuredClone(buchBasis);
      if (szenario === 'klasse' || szenario === 'austritt') {
        const kandidat = initial.find((p) => p.id !== initial[0].id) ?? initial[0];
        changedId = kandidat.id;
        if (szenario === 'klasse') {
          const zielName = eigeneIds.find((n) => n !== kandidat.klasseHj[hjIdx]) ?? kandidat.klasseHj[hjIdx];
          kandidat.klasseHj[hjIdx] = zielName;
        } else {
          kandidat.klasseHj[hjIdx] = '';
        }
        buchT = buchT.filter((z) => Number(z.studentId) !== changedId);
      } else if (szenario === 'rueckkehr') {
        const kandidat = schuleT.personen.find((p) => p.klasseHj[hjIdx] === '' && !initialIds.includes(p.id));
        if (kandidat) {
          changedId = kandidat.id;
          kandidat.klasseHj[hjIdx] = eigeneIds[k % eigeneIds.length];
          buchT = buchT.filter((z) => Number(z.studentId) !== changedId);
        } else {
          // fallback: Klassenwechsel
          const k2 = initial.find((p) => p.id !== initial[0].id) ?? initial[0];
          changedId = k2.id;
          k2.klasseHj[hjIdx] = eigeneIds.find((n) => n !== k2.klasseHj[hjIdx]) ?? k2.klasseHj[hjIdx];
          buchT = buchT.filter((z) => Number(z.studentId) !== changedId);
        }
      } else {
        // Korrektur: eine vorhandene Buchzeile vor der Uhr ändern
        const idx = buchT.findIndex((z) => z.datum <= clock.slice(0, 10) && z.art !== 'verspaetung');
        if (idx >= 0) {
          buchT[idx] = { ...buchT[idx], art: buchT[idx].art === 'E' ? 'UE' : 'E' };
        } else {
          // fallback Klassenwechsel
          const k2 = initial.find((p) => p.id !== initial[0].id) ?? initial[0];
          changedId = k2.id;
          k2.klasseHj[hjIdx] = eigeneIds.find((n) => n !== k2.klasseHj[hjIdx]) ?? k2.klasseHj[hjIdx];
          buchT = buchT.filter((z) => Number(z.studentId) !== changedId);
        }
      }
      const d = leereDaten();
      const welt1 = { schule: SCHULE, halbjahr: hj, plan, buch: buchBasis };
      const welt2 = { schule: schuleT, halbjahr: hj, plan, buch: buchT };
      // Schritt 1: Erstimport
      uhr(clock);
      stat.ausgeloest++;
      try {
        const sz = machSitzung(welt1);
        const p = await holen(sz.sitzung as any, () => {}, {});
        geprueftUebernehmen(d, p as any, OPT);
        stat.abgeschlossen++;
      } catch (e) {
        stat.abgebrochen++; fehlversuche++;
        if (abweichungen.length < 8) abweichungen.push({ hj: hjIdx, k, schritt: 1, fehler: kuerze(e instanceof Error ? e.message : String(e), 120) });
        continue;
      }
      // lokale Spur an einer Person, die auch nach der Änderung noch in einer eigenen Klasse ist
      const tracePerson = initial.find((p) => p.id !== changedId && p.klasseHj[hjIdx] !== '') ?? initial[0];
      const spur = lokalSpurSetzen(d, tracePerson.id, 0);
      const spurInfo = { ...spur, untisId: tracePerson.id };
      const a1 = pruefeWelt(d, SCHULE, hj, plan, buchBasis, clock, initialIds, spurInfo);
      if (a1.length) { stat.abweichungen += a1.length; if (abweichungen.length < 8) abweichungen.push({ hj: hjIdx, k, szenario, schritt: 1, abw: a1.slice(0, 3) }); }

      // Schritt 2: Änderung, ggf. mit simuliertem Fehlschlag
      const injiziert = k % 10 === 0;
      if (injiziert) {
        uhr(clock);
        stat.ausgeloest++;
        const vor = zustand(d);
        try {
          const szBad = machSitzung(welt2);
          const orig = szBad.sitzung.r;
          szBad.sitzung.r = async (m: string, pp: any = {}) => {
            if (m === 'getTimetableWithAbsences') throw new Error('Simulierter Abbruch C09');
            return orig(m, pp);
          };
          await holen(szBad.sitzung as any, () => {}, {});
          stat.abgeschlossen++;
        } catch {
          stat.abgebrochen++;
          if (zustand(d) !== vor) { stat.abweichungen++; if (abweichungen.length < 8) abweichungen.push({ hj: hjIdx, k, schritt: 'fehlschlag', abw: ['Bestand verändert'] }); }
        }
      }
      uhr(clock);
      stat.ausgeloest++;
      try {
        const p2 = await holen(machSitzung(welt2).sitzung as any, () => {}, {});
        geprueftUebernehmen(d, p2 as any, OPT);
        stat.abgeschlossen++;
      } catch (e) {
        stat.abgebrochen++; fehlversuche++;
        if (abweichungen.length < 8) abweichungen.push({ hj: hjIdx, k, schritt: 2, fehler: kuerze(e instanceof Error ? e.message : String(e), 120) });
        continue;
      }
      const a2 = pruefeWelt(d, schuleT, hj, plan, buchT, clock, initialIds, spurInfo);
      if (a2.length) { stat.abweichungen += a2.length; if (abweichungen.length < 8) abweichungen.push({ hj: hjIdx, k, szenario, schritt: 2, abw: a2.slice(0, 3) }); }

      // Schritt 3: Wiederholung
      uhr(clock);
      stat.ausgeloest++;
      const vorWdh = { schueler: d.schueler.length, kurse: d.kurse.length, fehl: d.fehlzeiten.length, notiz: d.notizen.length };
      try {
        const p3 = await holen(machSitzung(welt2).sitzung as any, () => {}, {});
        geprueftUebernehmen(d, p3 as any, OPT);
        stat.abgeschlossen++;
      } catch (e) {
        stat.abgebrochen++; fehlversuche++;
        if (abweichungen.length < 8) abweichungen.push({ hj: hjIdx, k, schritt: 3, fehler: kuerze(e instanceof Error ? e.message : String(e), 120) });
        continue;
      }
      const a3 = pruefeWelt(d, schuleT, hj, plan, buchT, clock, initialIds, spurInfo);
      const nachWdh = { schueler: d.schueler.length, kurse: d.kurse.length, fehl: d.fehlzeiten.length, notiz: d.notizen.length };
      if (a3.length) { stat.abweichungen += a3.length; if (abweichungen.length < 8) abweichungen.push({ hj: hjIdx, k, szenario, schritt: 3, abw: a3.slice(0, 3) }); }
      if (JSON.stringify(vorWdh) !== JSON.stringify(nachWdh)) { stat.abweichungen++; if (abweichungen.length < 8) abweichungen.push({ hj: hjIdx, k, szenario, schritt: 3, abw: [`Wiederholung verändert Zähler: vor=${JSON.stringify(vorWdh)} nach=${JSON.stringify(nachWdh)}`] }); }
      stat.verläufe++;
    }
    stat.dauerMs = Math.round(performance.now() - groupStart);
    stat.heapDeltaMB = +((process.memoryUsage().heapUsed - heapStart) / 1048576).toFixed(2);
    gesamt.push(stat);
  }
  const dauerMs = Math.round(performance.now() - tStart);

  await s.fallAsync('C09-01', 'Längsschnitt: 160 Verläufe, jeweils Erstimport, Änderung, Wiederholung gegen Referenz', async () => {
    const sum = gesamt.reduce((a, g) => ({
      verläufe: a.verläufe + g.verläufe, ausgeloest: a.ausgeloest + g.ausgeloest,
      abgeschlossen: a.abgeschlossen + g.abgeschlossen, abgebrochen: a.abgebrochen + g.abgebrochen,
      abweichungen: a.abweichungen + g.abweichungen
    }), { verläufe: 0, ausgeloest: 0, abgeschlossen: 0, abgebrochen: 0, abweichungen: 0 });
    const ok = sum.verläufe >= 150 && sum.abweichungen === 0 && sum.abgebrochen === 16 && sum.abgeschlossen === sum.ausgeloest - sum.abgebrochen;
    return {
      ok,
      soll: 'mindestens 150 unabhängige Verläufe mit je Erstimport, Änderung und Wiederholung; nach jedem Schritt 0 Referenzabweichungen; ausgelöste, abgeschlossene und abgebrochene Vollimporte getrennt gezählt',
      ist: {
        ...sum, fehlversuche, dauerMs,
        gruppen: gesamt.map((g, i) => ({ halbjahr: HALBJAHRE[i].name, ...g })),
        abweichungenBeispiele: abweichungen
      },
      gegenprobe: 'Kontrollverläufe ohne Fehlschlag abschließen; injizierte Fehlschläge lassen den Bestand unverändert und werden danach erfolgreich wiederholt',
      minimal: abweichungen.slice(0, 3)
    };
  });

  await s.fallAsync('C09-02', 'Abdeckung: 500 Personen, 30 Klassen, 2 Schuljahre, 4 Halbjahre, Wechsel/Austritt/Rückkehr/Volljährigkeit/Zeitumstellungen', async () => {
    const personen = SCHULE.personen;
    const klassenNamen = new Set(SCHULE.klassen.map((k) => k.name));
    const schuljahre = new Set(HALBJAHRE.map((h) => h.schuljahr));
    let wechsel = 0, austritt = 0, rueckkehr = 0;
    for (const p of personen) {
      for (let j = 1; j < 4; j++) {
        if (p.klasseHj[j] && p.klasseHj[j - 1] && p.klasseHj[j] !== p.klasseHj[j - 1]) wechsel++;
        if (p.klasseHj[j] === '' && p.klasseHj[j - 1] !== '') austritt++;
        if (p.klasseHj[j] !== '' && p.klasseHj[j - 1] === '') rueckkehr++;
      }
    }
    const volljaehrig = personen.filter((p) => alterAm(p.geburt, '2027-01-29') >= 18).length;
    const uhrenAlle = Object.values(UHREN).flat();
    const dstFruehling = uhrenAlle.filter((u) => u.includes('2026-03-29') || u.includes('2027-03-28'));
    const dstHerbst = uhrenAlle.filter((u) => u.includes('2025-10-26') || u.includes('2026-10-25'));
    const offsets = new Set(Object.values(UHREN).flat().map((u) => new Date(u).toString()));
    const ok = personen.length === 500 && SCHULE.klassen.length === 30 && klassenNamen.size === 30 &&
      HALBJAHRE.length === 4 && schuljahre.size === 2 && wechsel > 0 && austritt > 0 && rueckkehr > 0 &&
      volljaehrig > 0 && dstFruehling.length >= 2 && dstHerbst.length >= 2 && offsets.size > 0;
    return {
      ok,
      soll: 'Welt deckt 500 Personen, 30 Klassen, zwei Schuljahre/vier Halbjahre, Klassenwechsel, Austritt, Rückkehr, Volljährigkeit und beide Berliner Zeitumstellungen ab',
      ist: {
        personen: personen.length, klassen: SCHULE.klassen.length, klassenNamen: klassenNamen.size,
        halbjahre: HALBJAHRE.length, schuljahre: [...schuljahre],
        klassenwechsel: wechsel, austritte: austritt, rueckkehr, volljaehrigAm20270129: volljaehrig,
        fruehjahrsUmstellungen: dstFruehling.length, herbstUmstellungen: dstHerbst.length,
        uhren: uhrenAlle.length, gruppenZeiten: gesamt.map((g, i) => ({ halbjahr: HALBJAHRE[i].name, dauerMs: g.dauerMs, heapDeltaMB: g.heapDeltaMB }))
      },
      gegenprobe: 'C09-01 prüft nach jedem Schritt gegen dieselbe unabhängige Referenz'
    };
  });
}
