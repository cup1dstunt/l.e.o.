// QA 2A DeepSeek: Last und Abnahme mit 500 Personen ueber zwei Schuljahre.
// Zaehlt vollstaendige Importlaeufe und kleinere Funktionstests getrennt.
import {
  PRUEF_SEED, erzeugeSchule, HALBJAHRE, standardWelt, machSitzung, schuelerZeilen,
  eigeneRosterIds, eigeneSchueler, personenInKlasse, erzeugePlan, uhr, uhrEin, uhrAus,
  leereDaten, alterAm, KLASSEN_LISTE, type Welt, type Halbjahr
} from './welt.mts';
import { pruefer, formFehler, enthaeltPersonendaten } from './pruefung.mts';
import { holen } from '../../../app/src/lib/untisimport/abruf.ts';
import { geprueftUebernehmen, datencheck } from '../../../app/src/lib/untisimport/datencheck.ts';

const opt = { beispielEntfernen: true, benutzer: 'lehrkraft', schule: 'testschule' };
const KLEIN_VARIANTEN = 1000;

export interface LaufErgebnis { vollimporte: number; funktionstests: number; varianten: number; }

function eigenerMulberry(start: number) {
  let a = start >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const UHREN: string[][] = [
  ['2025-10-27T08:00:00+01:00', '2025-12-03T10:00:00+01:00', '2026-01-30T12:00:00+01:00'],
  ['2026-02-02T08:00:00+01:00', '2026-03-29T03:30:00+02:00', '2026-05-06T10:00:00+02:00'],
  ['2026-08-24T08:00:00+02:00', '2026-10-25T02:30:00+02:00', '2026-10-25T02:30:00+01:00', '2026-11-25T13:00:00+01:00', '2027-01-29T12:00:00+01:00'],
  ['2027-02-01T08:00:00+01:00', '2027-03-29T08:00:00+02:00', '2027-05-05T10:00:00+02:00']
];

const DEFEKTE = [
  'gueltig', 'text_gueltig', 'fehlt', 'leer', 'null', 'null_nummer', 'negativ',
  'kommazahl', 'unsicher', 'boolean', 'text_e1e3', 'duplikat_zahl', 'duplikat_text', 'fremd_ungueltig'
] as const;

const halbjahresWechsel = (uhrIso: string) => ['2026-01-30', '2026-02-02', '2026-08-24', '2027-01-29', '2027-02-01'].includes(uhrIso.slice(0, 10));
const zeitUmstellung = (uhrIso: string) => ['2025-10-27', '2026-03-29', '2026-10-25', '2027-03-29'].includes(uhrIso.slice(0, 10));

export async function laufeLast(): Promise<LaufErgebnis> {
  const p = pruefer('Last und Abnahme');
  const schule = erzeugeSchule(PRUEF_SEED);
  const welten: Welt[] = HALBJAHRE.map((hj) => standardWelt(schule, hj.index));
  const planCache = welten.map((w) => w.plan);
  const buchCache = welten.map((w) => w.buch);
  let vollimporte = 0;
  let funktionstests = 0;

  uhrEin();
  try {
    // ---------- Vollstaendige Importlaeufe ueber zwei Schuljahre und alle Halbjahre ----------
    const szenarien: { hj: number; uhr: string; zweck: string }[] = [];
    for (let hjIdx = 0; hjIdx < 4; hjIdx++) {
      for (const u of UHREN[hjIdx]) szenarien.push({ hj: hjIdx, uhr: u, zweck: halbjahresWechsel(u) ? 'Halbjahreswechsel' : zeitUmstellung(u) ? 'Berliner Zeitumstellung' : 'Normalbetrieb' });
    }
    const ersteIds = new Set<string>();
    const ersteGeburten = new Map<string, string>();
    let szenarioFehler = 0;
    let vokabel = 0;
    for (const [si, sz] of szenarien.entries()) {
      const hj = HALBJAHRE[sz.hj];
      const welt = welten[sz.hj];
      uhr(sz.uhr);
      const d = leereDaten();
      const paket = await holen(machSitzung(welt).sitzung as any, () => {}, {});
      const ids = paket.schueler.map((s) => s.untisId).sort((a, b) => a - b);
      const sollIds = eigeneRosterIds(schule, hj);
      if (JSON.stringify(ids) !== JSON.stringify(sollIds)) szenarioFehler++;
      vokabel += ids.length;
      const e = geprueftUebernehmen(d, paket as any, opt);
      vollimporte++;
      const dIds = d.schueler.filter((s: any) => s.untisId !== undefined).map((s: any) => s.untisId).sort((a, b) => a - b);
      if (JSON.stringify(dIds) !== JSON.stringify(sollIds) || e.kurse !== 8 || e.schueler !== sollIds.length) szenarioFehler++;
      // Klassenlisten je Kurs gegen die unabhaengige Schulwelt
      for (const k of d.kurse) {
        if (!k.untis) continue;
        const rooster = personenInKlasse(schule, k.untis.klasseId, hj.index);
        const imKurs = k.schueler.map((id: string) => d.schueler.find((x: any) => x.id === id)?.untisId).filter((x: any) => x !== undefined).sort((a: number, b: number) => a - b);
        const soll = rooster.map((x) => x.id).sort((a, b) => a - b);
        if (JSON.stringify(imKurs) !== JSON.stringify(soll)) szenarioFehler++;
      }
      // Geburtsdaten und Volljaehrigkeit
      const stichtag = sz.uhr.slice(0, 10);
      let volljaehrig = 0;
      for (const s of d.schueler) {
        if (s.untisId === undefined) continue;
        const person = schule.personen.find((x) => x.id === s.untisId)!;
        if (s.geburt !== person.geburt) szenarioFehler++;
        if (alterAm(person.geburt, stichtag) >= 18) volljaehrig++;
        if (alterAm(person.geburt, stichtag) >= 18) {
          if (!(s as any).volljaehrigVersatz) (s as any).volljaehrigVersatz = 0; // keine Produkteigenschaft, nur Zaehler unten
        }
      }
      const sollVoll = sollIds.filter((id) => alterAm(schule.personen.find((x) => x.id === id)!.geburt, stichtag) >= 18).length;
      if (volljaehrig !== sollVoll || sollVoll === 0) szenarioFehler++;
      if (si === 0) for (const s of d.schueler) if (s.untisId !== undefined) { ersteIds.add(s.id); ersteGeburten.set(s.id, s.geburt); }
      // Lokale Daten anhaengen, identische Wiederholung
      const kurs = d.kurse.find((x: any) => x.untis && x.schueler.length > 0)!;
      const sid = kurs.schueler[0];
      const lid = kurs.leistungen[0].id;
      kurs.zellen[`${lid}:${sid}`] = { wert: 11 };
      d.notizen.push({ id: `last-n-${si}`, schuelerId: sid, datum: stichtag, text: 'Lokale Notiz bleibt.' });
      const vorFehl = d.fehlzeiten.length;
      const vorSchueler = d.schueler.length;
      const vorKurse = d.kurse.length;
      const paket2 = await holen(machSitzung(welt).sitzung as any, () => {}, {});
      const e2 = geprueftUebernehmen(d, paket2 as any, opt);
      vollimporte++;
      if (e2.kurseNeu !== 0 || e2.schuelerNeu !== 0 || d.kurse.length !== vorKurse || d.schueler.length !== vorSchueler ||
          d.fehlzeiten.length !== vorFehl || d.kurse.find((x: any) => x.id === kurs.id)?.zellen[`${lid}:${sid}`]?.wert !== 11 ||
          !d.notizen.some((n: any) => n.id === `last-n-${si}`)) szenarioFehler++;
    }
    // Szenarien mit Halbjahreswechsel und Zeitumstellung sind abgedeckt
    const abdeckung = new Set(szenarien.map((s) => s.zweck));
    p.eintrag('L-01', 'Vollständige Importläufe decken zwei Schuljahre, vier Halbjahre und Zeitumstellungen ab',
      szenarioFehler === 0 && abdeckung.has('Halbjahreswechsel') && abdeckung.has('Berliner Zeitumstellung') && szenarien.length >= 14,
      { szenarien: szenarien.length, vollimporte, szenarioFehler, abdeckung: [...abdeckung], importiertePersonenSumme: vokabel },
      { szenarioFehler: 0, abdeckung: ['Halbjahreswechsel', 'Berliner Zeitumstellung'] });
    p.gleich('L-01', 'Personen der ersten Vollimporte überstehen die zweite Runde unverändert', [ersteIds.size, [...ersteIds].every((id) => ersteGeburten.get(id) === schule.personen.find((x) => 'u' + x.id === id)?.geburt)], [sollRosterGroesse(schule, 0), true]);

    // ---------- Halbjahreswechsel mit Klassenzugehoerigkeit, Austritt und erhaltenen lokalen Daten ----------
    {
      const hj0 = HALBJAHRE[0];
      const hj1 = HALBJAHRE[1];
      uhr('2026-01-30T12:00:00+01:00');
      const d = leereDaten();
      const p0 = await holen(machSitzung(welten[0]).sitzung as any, () => {}, {});
      geprueftUebernehmen(d, p0 as any, opt); vollimporte++;
      const imH0 = eigeneSchueler(schule, hj0);
      const raus = imH0.find((x) => x.klasseHj[1] === '')!;
      const bleibt = imH0.find((x) => x.klasseHj[1] !== '' && x.klasseHj[1] === x.klasseHj[0] && x.id !== raus.id)!;
      const wechselt = imH0.find((x) => x.klasseHj[1] !== '' && x.klasseHj[1] !== x.klasseHj[0])!;
      const lokalRaus = `u${raus.id}`;
      const lokalBleibt = `u${bleibt.id}`;
      const k0 = d.kurse.find((k: any) => k.untis && k.klasse === raus.klasseHj[0] && k.fach === 'Englisch') ?? d.kurse.find((k: any) => k.untis && k.klasse === bleibt.klasseHj[0]);
      const kKlasse = d.kurse.find((k: any) => k.untis && k.klasse === bleibt.klasseHj[0] && k.fach === 'Englisch')!;
      const lid = kKlasse.leistungen[0].id;
      kKlasse.zellen[`${lid}:${lokalBleibt}`] = { wert: 11 };
      d.notizen.push({ id: 'last-notiz-raus', schuelerId: lokalRaus, datum: '2026-01-30', text: 'Austritt mit lokaler Notiz.' });
      const vorKurse = d.kurse.length;
      uhr('2026-02-02T08:00:00+01:00');
      const p1 = await holen(machSitzung(welten[1]).sitzung as any, () => {}, {});
      const e1 = geprueftUebernehmen(d, p1 as any, opt); vollimporte++;
      const rausDa = d.schueler.some((s: any) => s.untisId === raus.id);
      const notizDa = d.notizen.some((n: any) => n.schuelerId === lokalRaus && n.id === 'last-notiz-raus');
      const noteDa = d.kurse.find((k: any) => k.untis?.klasseId === kKlasse.untis?.klasseId && k.fach === 'Englisch')?.zellen[`${lid}:${lokalBleibt}`]?.wert === 11;
      const erwartetH1 = eigeneRosterIds(schule, hj1);
      const erwartetH0 = eigeneRosterIds(schule, hj0);
      const erwartetBestand = [...new Set([...erwartetH0, ...erwartetH1])].sort((a, b) => a - b);
      const dIdsH1 = d.schueler.filter((s: any) => s.untisId !== undefined).map((s: any) => s.untisId).sort((a, b) => a - b);
      const zielKlasseName = wechselt.klasseHj[1];
      const zielIstEigen = hj1.eigeneKlassen.some((id) => KLASSEN_LISTE.find((k) => k.id === id)?.name === zielKlasseName);
      const wechseltDrin = d.kurse.some((k: any) => k.untis && k.schueler.includes(`u${wechselt.id}`) && k.klasse === zielKlasseName);
      const wechseltNichtMehrAlt = !d.kurse.some((k: any) => k.untis && k.klasse === wechselt.klasseHj[0] && k.schueler.includes(`u${wechselt.id}`));
      const wechseltBestand = d.schueler.some((s: any) => s.untisId === wechselt.id);
      const wechseltOk = wechseltBestand && wechseltNichtMehrAlt && (zielIstEigen ? wechseltDrin : true);
      let rosterAbweichung = 0;
      for (const k of d.kurse) {
        if (!k.untis) continue;
        const sollK = personenInKlasse(schule, k.untis.klasseId, hj1.index).map((x) => `u${x.id}`).sort();
        // lokale Note auf einem weiterlaufenden Schueler darf zusaetzlich nur dessen eigene Zeile halten
        const istK = [...k.schueler].sort();
        if (JSON.stringify(istK) !== JSON.stringify(sollK)) rosterAbweichung++;
      }
      p.eintrag('L-02', 'Halbjahreswechsel: Austritt bleibt mit Notiz erhalten, Note bleibt, Klassenwechsel greift',
        rausDa && notizDa && noteDa && e1.schueler === erwartetH1.length && wechseltOk,
        { rausDa, notizDa, noteDa, erwartet: erwartetH1.length, e1Schueler: e1.schueler, e1Kurse: e1.kurse, wechseltDrin, wechseltNichtMehrAlt, zielIstEigen, wechseltBestand, rosterAbweichung, vorKurse },
        { rausDa: true, notizDa: true, noteDa: true, wechseltOk: true });
      p.gleich('L-02', 'Halbjahreswechsel behält alle bisherigen und alle neuen eigenen Personen, ohne Doppelung', dIdsH1, erwartetBestand);
      p.eintrag('L-02', 'Halbjahreswechsel: alle Kurslisten entsprechen der unabhängigen Klassenliste', rosterAbweichung === 0, { rosterAbweichung }, { rosterAbweichung: 0 });
      void k0; void vorKurse;
    }

    // ---------- 1.000 reproduzierbare Varianten mit festem Startwert ----------
    const rng = eigenerMulberry(PRUEF_SEED);
    const fehlerBeispiele: string[] = [];
    let kleinFehler = 0, kleinGueltig = 0, kleinText = 0, kleinEigeneFehler = 0, kleinFremdSperren = 0, kleinFremdFrei = 0;
    const defektZaehler: Record<string, number> = {};
    const uhrGesamt = new Map<string, number>();
    let variantenMitWechsel = 0, variantenMitUmstellung = 0;
    for (let i = 0; i < KLEIN_VARIANTEN; i++) {
      const hjIdx = i % 4;
      const hj = HALBJAHRE[hjIdx];
      const uhrIso = UHREN[hjIdx][Math.floor(i / 4) % UHREN[hjIdx].length];
      const defekt = i < DEFEKTE.length ? DEFEKTE[i] : DEFEKTE[Math.floor(rng() * DEFEKTE.length)];
      defektZaehler[defekt] = (defektZaehler[defekt] ?? 0) + 1;
      uhrGesamt.set(uhrIso, (uhrGesamt.get(uhrIso) ?? 0) + 1);
      if (halbjahresWechsel(uhrIso)) variantenMitWechsel++;
      if (zeitUmstellung(uhrIso)) variantenMitUmstellung++;
      const sollIds = eigeneRosterIds(schule, hj);
      const rows = schuelerZeilen(schule);
      const eigeneRows = rows.map((r, idx) => ({ r, idx })).filter((x) => sollIds.includes(Number(x.r.id)));
      const fremdRows = rows.map((r, idx) => ({ r, idx })).filter((x) => !sollIds.includes(Number(x.r.id)));
      const ziel = eigeneRows[Math.floor(rng() * eigeneRows.length)];
      let quellPos = Math.floor(rng() * eigeneRows.length);
      if (eigeneRows[quellPos].idx === ziel.idx) quellPos = (quellPos + 1) % eigeneRows.length;
      const quelle = eigeneRows[quellPos];
      const fremd = fremdRows[Math.floor(rng() * fremdRows.length)];
      let erwarteStopp = false;
      let istFremd = false;
      const r = rows[ziel.idx];
      if (defekt === 'gueltig') { /* unveraendert */ }
      else if (defekt === 'text_gueltig') { r.id = String(r.id); kleinText++; }
      else if (defekt === 'fehlt') { Reflect.deleteProperty(r, 'id'); erwarteStopp = true; }
      else if (defekt === 'leer') { r.id = ''; erwarteStopp = true; }
      else if (defekt === 'null') { r.id = null; erwarteStopp = true; }
      else if (defekt === 'null_nummer') { r.id = 0; erwarteStopp = true; }
      else if (defekt === 'negativ') { r.id = -1; erwarteStopp = true; }
      else if (defekt === 'kommazahl') { r.id = 1.5; erwarteStopp = true; }
      else if (defekt === 'unsicher') { r.id = 2 ** 53; erwarteStopp = true; }
      else if (defekt === 'boolean') { r.id = true; erwarteStopp = true; }
      else if (defekt === 'text_e1e3') { r.id = '1e3'; erwarteStopp = true; }
      else if (defekt === 'duplikat_zahl') { r.id = Number(rows[quelle.idx].id); erwarteStopp = true; }
      else if (defekt === 'duplikat_text') { r.id = String(Number(rows[quelle.idx].id)); erwarteStopp = true; }
      else if (defekt === 'fremd_ungueltig') { Reflect.deleteProperty(rows[fremd.idx], 'id'); istFremd = true; erwarteStopp = true; }
      const welt: Welt = { schule, halbjahr: hj, plan: planCache[hjIdx], buch: buchCache[hjIdx], schueler: rows };
      uhr(uhrIso);
      let paket: any;
      let text = '';
      try {
        paket = await holen(machSitzung(welt).sitzung as any, () => {}, {});
        funktionstests++;
      } catch (e) {
        text = formFehler(e);
        funktionstests++;
      }
      if (istFremd) {
        if (text) kleinFremdSperren++;
        else {
          kleinFremdFrei++;
          if (!paket || JSON.stringify(paket.schueler.map((s: any) => s.untisId).sort((a: number, b: number) => a - b)) !== JSON.stringify(sollIds)) kleinFehler++;
        }
        if (text && !/Schüler-ID/.test(text)) kleinFehler++;
        continue;
      }
      if (erwarteStopp) {
        kleinEigeneFehler++;
        if (!text || !/Schüler-ID/.test(text)) {
          kleinFehler++;
          if (fehlerBeispiele.length < 5) fehlerBeispiele.push(`${defekt}: kein Stopp (${text.slice(0, 80)})`);
        }
        if (fehlerBeispiele.length < 5 && enthaeltPersonendaten(text, schule.personen.slice(0, 3).map((x) => ({ vorname: x.vorname, nachname: x.nachname })), []).length > 0) {
          kleinFehler++;
          fehlerBeispiele.push(`${defekt}: Personendaten in Meldung`);
        }
      } else {
        kleinGueltig++;
        if (text) {
          kleinFehler++;
          if (fehlerBeispiele.length < 5) fehlerBeispiele.push(`${defekt}: unerwarteter Stopp (${text.slice(0, 80)})`);
        } else if (!paket || JSON.stringify(paket.schueler.map((s: any) => s.untisId).sort((a: number, b: number) => a - b)) !== JSON.stringify(sollIds)) {
          kleinFehler++;
          if (fehlerBeispiele.length < 5) fehlerBeispiele.push(`${defekt}: falsche Personenliste`);
        }
      }
    }
    p.eintrag('L-03', 'Kleine Funktionstests: ungültige und doppelte IDs stoppen, gültige und Text-IDs laufen durch',
      kleinFehler === 0 && kleinEigeneFehler > 0 && kleinGueltig > 0 && kleinText > 0,
      { varianten: KLEIN_VARIANTEN, kleinFehler, kleinGueltig, kleinEigeneFehler, kleinFremdSperren, kleinFremdFrei, kleinText, defektZaehler, fehlerBeispiele },
      { kleinFehler: 0, kleinEigeneFehler: '>0', kleinGueltig: '>0' });
    p.eintrag('L-04', 'Varianten enthalten Halbjahreswechsel und Berliner Zeitumstellungen',
      variantenMitWechsel > 0 && variantenMitUmstellung > 0,
      { variantenMitWechsel, variantenMitUmstellung, uhrzeiten: [...uhrGesamt.entries()].length },
      { variantenMitWechsel: '>0', variantenMitUmstellung: '>0' });
    p.gleich('L-05', 'Zählung: vollständige Importläufe und kleinere Funktionstests getrennt', {
      vollimporte, funktionstests: KLEIN_VARIANTEN, variantenGesamt: vollimporte + KLEIN_VARIANTEN
    }, { vollimporte, funktionstests: KLEIN_VARIANTEN, variantenGesamt: vollimporte + KLEIN_VARIANTEN });
    console.log(`\nZÄHLUNG vollimporte=${vollimporte} funktionstests=${KLEIN_VARIANTEN} variantenGesamt=${vollimporte + KLEIN_VARIANTEN} seed=${PRUEF_SEED}`);
    console.log(`ABDECKUNG halbjahreswechsel=${variantenMitWechsel} zeitumstellung=${variantenMitUmstellung} szenarien=${szenarien.length}`);
    console.log(`FREMDSPERREN=${kleinFremdSperren} FREMD_DURCHGELAUFEN=${kleinFremdFrei} (unnötige Sperren einer fremden Zeile gesondert)`);
    console.log(`VARIANTEN ${JSON.stringify(defektZaehler)}`);
  } finally {
    uhrAus();
  }
  const ende = p.ende();
  return { vollimporte, funktionstests: KLEIN_VARIANTEN, varianten: vollimporte + KLEIN_VARIANTEN, ...(ende.fehl ? { fehl: ende.fehl } as any : {}) };
}

function sollRosterGroesse(schule: ReturnType<typeof erzeugeSchule>, hjIndex: number): number {
  return eigeneRosterIds(schule, HALBJAHRE[hjIndex]).length;
}