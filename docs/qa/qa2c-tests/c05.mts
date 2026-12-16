// QA 2C · C05: Klassenbuch und Fehlzeiten. Kürzungen um 1, 2, 3 Zeilen sowie
// knapp unter, genau und knapp über 25 Prozent, Anfang/Mitte/Ende, Kurse und
// Zeitfenster, Status, Minuten, Verspätungen, manuelle Einträge. Entscheidung
// B5-99: echte Löschung und unvollständige Lieferung sind äußerlich identisch.
import { FallSammler } from './fall.mts';
import {
  uhr, HALBJAHRE, machSitzung, leereDaten, OPT, kuerze, zustand
} from './hilfen.mts';
import { FACH_ENGLISCH, PRUEF_SEED, erzeugeSchule, erzeugePlan, personenInKlasse, type BuchZeile, type Welt } from './welt.mts';
import { holen } from '../../../app/src/lib/untisimport/abruf.ts';
import { datencheck, geprueftUebernehmen, Pruefstopp } from '../../../app/src/lib/untisimport/datencheck.ts';

const schule = erzeugeSchule(PRUEF_SEED);
const HJ = HALBJAHRE[2];
const PLAN = erzeugePlan(schule, HJ);
const UHR = '2027-01-29T12:00:00+01:00';
const ARTS: BuchZeile['art'][] = ['offen', 'E', 'UE'];

function planStunden(klasseId: number, fachId = FACH_ENGLISCH) {
  return PLAN.filter((s) => s.klasseId === klasseId && s.fachId === fachId && !s.code).sort((a, b) => a.datum.localeCompare(b.datum));
}

export function buchAus(anzahl: number, klasseId = 16, artStart = 0): BuchZeile[] {
  const stunden = planStunden(klasseId);
  const roaster = personenInKlasse(schule, klasseId, HJ.index);
  return stunden.slice(0, anzahl).map((st, i) => ({
    studentId: roaster[i % roaster.length].id, datum: st.datum, beginn: st.beginn, art: ARTS[(i + artStart) % ARTS.length]
  }));
}

function weltMit(buch: BuchZeile[], plan = PLAN): Welt {
  return { schule, halbjahr: HJ, plan, buch };
}

async function importiere(buch: BuchZeile[], opt: any = OPT, hOpt: any = {}, extra: Partial<Welt> = {}) {
  uhr(UHR);
  const d = leereDaten();
  const p = await holen(machSitzung({ ...weltMit(buch), ...extra }).sitzung as any, () => {}, hOpt);
  const e = geprueftUebernehmen(d, p as any, opt);
  return { d, p, e };
}

interface LadeErgebnis {
  warnings: string[]; stopp: boolean; andererFehler?: string;
  vorCount: number; nachCount: number; unveraendert: boolean;
  fehlzeiten: any[]; ratio: number;
}

async function ladeInBestand(d0: any, buch: BuchZeile[], opt: any = OPT, hOpt: any = {}, extra: Partial<Welt> = {}): Promise<LadeErgebnis> {
  uhr(UHR);
  const d = structuredClone(d0);
  const vor = zustand(d);
  const p = await holen(machSitzung({ ...weltMit(buch), ...extra }).sitzung as any, () => {}, hOpt);
  const c = datencheck(d, p as any);
  let stopp = false;
  let andererFehler: string | undefined;
  try { geprueftUebernehmen(d, p as any, opt); }
  catch (e) {
    if (e instanceof Pruefstopp) stopp = true;
    else andererFehler = e instanceof Error ? e.message : String(e);
  }
  const alt = d0.fehlzeiten.filter((f: any) => f.quelle === 'untis').length;
  const nach = d.fehlzeiten.filter((f: any) => f.quelle === 'untis').length;
  return {
    warnings: c.warnungen, stopp, ...(andererFehler ? { andererFehler } : {}),
    vorCount: alt, nachCount: nach, unveraendert: zustand(d) === vor,
    fehlzeiten: d.fehlzeiten.filter((f: any) => f.quelle === 'untis'), ratio: alt ? (alt - nach) / alt : 0
  };
}

export async function laufeC05(s: FallSammler): Promise<void> {
  const verlustFaelle: { id: string; n: number; weg: number; pos: 'start' | 'mitte' | 'ende'; titel: string }[] = [
    { id: 'C05-01', n: 16, weg: 1, pos: 'start', titel: '16 Zeilen, 1 fehlt am Anfang (6,25 %)' },
    { id: 'C05-02', n: 16, weg: 2, pos: 'mitte', titel: '16 Zeilen, 2 fehlen in der Mitte (12,5 %)' },
    { id: 'C05-03', n: 16, weg: 3, pos: 'ende', titel: '16 Zeilen, 3 fehlen am Ende (18,75 %)' },
    { id: 'C05-04', n: 16, weg: 4, pos: 'start', titel: '16 Zeilen, 4 fehlen (genau 25 %)' },
    { id: 'C05-05', n: 16, weg: 5, pos: 'mitte', titel: '16 Zeilen, 5 fehlen (über 25 %)' },
    { id: 'C05-06', n: 12, weg: 1, pos: 'start', titel: '12 Zeilen, 1 fehlt am Anfang (8,3 %)' },
    { id: 'C05-07', n: 12, weg: 2, pos: 'mitte', titel: '12 Zeilen, 2 fehlen in der Mitte (16,7 %)' },
    { id: 'C05-08', n: 12, weg: 3, pos: 'ende', titel: '12 Zeilen, 3 fehlen am Ende (genau 25 %)' },
    { id: 'C05-09', n: 12, weg: 4, pos: 'mitte', titel: '12 Zeilen, 4 fehlen in der Mitte (über 25 %)' },
    { id: 'C05-10', n: 8, weg: 1, pos: 'start', titel: '8 Zeilen, 1 fehlt am Anfang (12,5 %)' },
    { id: 'C05-11', n: 8, weg: 2, pos: 'mitte', titel: '8 Zeilen, 2 fehlen in der Mitte (genau 25 %, unter 3 Zeilen)' },
    { id: 'C05-12', n: 8, weg: 3, pos: 'ende', titel: '8 Zeilen, 3 fehlen am Ende (über 25 %)' },
    { id: 'C05-13', n: 4, weg: 1, pos: 'start', titel: '4 Zeilen, 1 fehlt am Anfang (genau 25 %, unter 3 Zeilen)' },
    { id: 'C05-14', n: 4, weg: 2, pos: 'mitte', titel: '4 Zeilen, 2 fehlen in der Mitte (über 25 %)' },
    { id: 'C05-15', n: 4, weg: 3, pos: 'ende', titel: '4 Zeilen, 3 fehlen am Ende (alle, unter 25 % Rest)' }
  ];

  for (const f of verlustFaelle) {
    await s.fallAsync(f.id, `Klassenbuchkürzung: ${f.titel}`, async () => {
      const buch = buchAus(f.n);
      const basis = await importiere(buch);
      const wegSet = new Set((f.pos === 'start' ? buch.slice(0, f.weg) : f.pos === 'ende' ? buch.slice(-f.weg) : buch.slice(Math.floor((f.n - f.weg) / 2), Math.floor((f.n - f.weg) / 2) + f.weg))
        .map((z) => `${z.studentId}|${z.datum}|${z.beginn}`));
      const kurz = buch.filter((z) => !wegSet.has(`${z.studentId}|${z.datum}|${z.beginn}`));
      const r = await ladeInBestand(basis.d, kurz);
      const ok = r.warnings.length > 0 || r.stopp || r.nachCount === r.vorCount || r.unveraendert;
      return {
        ok,
        soll: 'Warnung/Stopp oder alter Bestand bleibt erhalten; kein stiller Verlust',
        ist: { n: f.n, weg: f.weg, pos: f.pos, vorCount: r.vorCount, nachCount: r.nachCount, warnings: r.warnings, stopp: r.stopp, ratio: +r.ratio.toFixed(3), unveraendert: r.unveraendert, andererFehler: r.andererFehler },
        auswirkung: ok ? undefined : `Stiller Verlust von ${f.weg} von ${f.n} Fehlzeiten (${Math.round(100 * f.weg / f.n)} %); keine Warnung und kein Stopp.`,
        minimal: ok ? undefined : `${f.n} Zeilen, ${f.weg} fehlen (${f.pos}); danach ${r.nachCount} statt ${r.vorCount}`
      };
    });
  }

  // Gleiche Gesamtzahl: Verlust in einem Kurs, Zugang in einem anderen
  await s.fallAsync('C05-16', 'Gleiche Gesamtzahl: Verlust in Kurs A, Zugang in Kurs B', async () => {
    const buchA = buchAus(8, 16);
    const buchB = buchAus(8, 17);
    const basis = await importiere([...buchA, ...buchB]);
    const weg = new Set(buchA.slice(0, 2).map((z) => `${z.studentId}|${z.datum}|${z.beginn}`));
    const planB = planStunden(17).slice(8, 10);
    const roasterB = personenInKlasse(schule, 17, HJ.index);
    const neueB = planB.map((st, i) => ({ studentId: roasterB[(i + 2) % roasterB.length].id, datum: st.datum, beginn: st.beginn, art: 'E' as const }));
    const kurz = [...buchA.filter((z) => !weg.has(`${z.studentId}|${z.datum}|${z.beginn}`)), ...buchB, ...neueB];
    const r = await ladeInBestand(basis.d, kurz);
    const altZeilen = basis.d.fehlzeiten.filter((f: any) => f.quelle === 'untis');
    const alteSchluessel = new Set(altZeilen.map((f: any) => `${f.schuelerId}|${f.datum}|${f.beginn}`));
    const neueSchluessel = new Set(r.fehlzeiten.map((f: any) => `${f.schuelerId}|${f.datum}|${f.beginn}`));
    const fehlend = [...alteSchluessel].filter((k) => !neueSchluessel.has(k));
    const ok = r.warnings.length > 0 || r.stopp || fehlend.length === 0;
    return {
      ok,
      soll: 'Warnung/Stopp oder Erhalt trotz gleicher Gesamtzahl; der Verlust im einen Kurs darf nicht durch Zugang im anderen ausgeglichen werden',
      ist: { vorCount: r.vorCount, nachCount: r.nachCount, wegInKursA: 2, zugangInKursB: neueB.length, warnings: r.warnings, stopp: r.stopp, verloreneAlteZeilen: fehlend.length, fehlendBeispiel: fehlend.slice(0, 2) },
      auswirkung: ok ? undefined : '2 von 8 Zeilen verschwinden still in Kurs A; 2 neue in Kurs B verdecken den Verlust über die gleiche Gesamtzahl.',
      minimal: 'Kurs A (Klasse 16): 8 Zeilen, 2 weg; Kurs B (Klasse 17): 8 + 2 neue; Gesamt bleibt 16, alte Zeilen 14/16 erhalten.'
    };
  });

  // Echte Entschuldigung/Korrektur als Gegenprobe
  await s.fallAsync('C05-17', 'Erlaubte Statuskorrekturen (E und UE) werden ohne falsche Sperre übernommen', async () => {
    const buch = buchAus(12);
    const basis = await importiere(buch);
    const ziel1 = buch.find((z) => z.art === 'offen')!;
    const ziel2 = buch.find((z) => z.art === 'E')!;
    const neu = buch.map((z) => z === ziel1 ? { ...z, art: 'E' as const } : z === ziel2 ? { ...z, art: 'UE' as const } : z);
    const r = await ladeInBestand(basis.d, neu);
    const statusVon = (d: any, ziel: BuchZeile) => {
      const f = d.fehlzeiten.find((x: any) => x.quelle === 'untis' && x.datum === ziel.datum && x.beginn === `${String(Math.floor(ziel.beginn / 100)).padStart(2, '0')}:${String(ziel.beginn % 100).padStart(2, '0')}`);
      return f?.status;
    };
    const dNach = structuredClone(basis.d);
    // Nachzustand direkt über die Anwendung herstellen
    try { geprueftUebernehmen(dNach, (await holen(machSitzung(weltMit(neu)).sitzung as any, () => {}, {})), OPT); } catch { /* Prüfstopp */ }
    const ok = r.warnings.length === 0 && !r.stopp && statusVon(dNach, ziel1) === 'E' && statusVon(dNach, ziel2) === 'UE' && dNach.fehlzeiten.filter((f: any) => f.quelle === 'untis').length === 12;
    return {
      ok,
      soll: 'Keine Warnung; offen->E und E->UE werden fachlich korrekt übernommen',
      ist: { warnings: r.warnings, stopp: r.stopp, statusZiel1: statusVon(dNach, ziel1), statusZiel2: statusVon(dNach, ziel2), anzahl: dNach.fehlzeiten.filter((f: any) => f.quelle === 'untis').length },
      gegenprobe: 'C05-01 bis C05-15 Kürzungen'
    };
  });

  // Minuten, Verspätungen, Status und manuelle Einträge pro Person
  await s.fallAsync('C05-19', 'Minuten, Verspätungen, Status und manuelle Einträge je Person korrekt', async () => {
    const stunden = planStunden(16, FACH_ENGLISCH);
    const roaster = personenInKlasse(schule, 16, HJ.index);
    const buch: BuchZeile[] = [
      { studentId: roaster[0].id, datum: stunden[0].datum, beginn: stunden[0].beginn, art: 'verspaetung', minuten: 7 },
      { studentId: roaster[1].id, datum: stunden[1].datum, beginn: stunden[1].beginn, art: 'E' },
      { studentId: roaster[2].id, datum: stunden[2].datum, beginn: stunden[2].beginn, art: 'UE' },
      { studentId: roaster[3].id, datum: stunden[3].datum, beginn: stunden[3].beginn, art: 'offen' },
      { studentId: roaster[0].id, datum: stunden[4].datum, beginn: stunden[4].beginn, art: 'E' }
    ];
    const basis = await importiere(buch);
    const d = structuredClone(basis.d);
    d.fehlzeiten.push({ id: 'manuell-1', kursId: 'manuell-kurs', schuelerId: `u${roaster[0].id}`, datum: stunden[5].datum, stunden: 2, status: 'E', quelle: undefined });
    d.verspaetungen.push({ id: 'manuell-v1', kursId: 'manuell-kurs', schuelerId: `u${roaster[1].id}`, datum: stunden[5].datum, ankunft: '08:10', minuten: 10, quelle: undefined });
    const r = await ladeInBestand(d, buch);
    const nach = structuredClone(d);
    try { geprueftUebernehmen(nach, await holen(machSitzung(weltMit(buch)).sitzung as any, () => {}, {}), OPT); } catch { /* */ }
    const versp = nach.verspaetungen.find((v: any) => v.quelle === 'untis');
    const fehl = (sid: number) => nach.fehlzeiten.find((f: any) => f.quelle === 'untis' && nach.schueler.find((x: any) => x.id === f.schuelerId)?.untisId === sid);
    const manuellFehl = nach.fehlzeiten.find((f: any) => f.id === 'manuell-1');
    const manuellVersp = nach.verspaetungen.find((v: any) => v.id === 'manuell-v1');
    const erwarteteAnkunft = `${String(Math.floor(stunden[0].beginn / 100)).padStart(2, '0')}:${String((stunden[0].beginn % 100) + 7).padStart(2, '0')}`;
    const ok = r.warnings.length === 0 && !r.stopp && versp?.minuten === 7 && versp?.ankunft === erwarteteAnkunft &&
      fehl(roaster[1].id)?.status === 'E' && fehl(roaster[2].id)?.status === 'UE' && fehl(roaster[3].id)?.status === 'offen' &&
      !!manuellFehl && !!manuellVersp && nach.verspaetungen.filter((v: any) => v.quelle === 'untis').length === 1;
    return {
      ok,
      soll: 'Verspätung 7 Minuten mit richtiger Ankunft, Status E/UE/offen korrekt je Person, manuelle Fehlzeit und Verspätung bleiben erhalten',
      ist: {
        warnings: r.warnings, stopp: r.stopp, versp: versp ? { minuten: versp.minuten, ankunft: versp.ankunft, erwartet: erwarteteAnkunft } : null,
        status: { e: fehl(roaster[1].id)?.status, ue: fehl(roaster[2].id)?.status, offen: fehl(roaster[3].id)?.status },
        manuellFehlzeit: !!manuellFehl, manuellVerspaetung: !!manuellVersp
      }
    };
  });

  // Leere/fehlende Antwort auf bestehendem Bestand
  await s.fallAsync('C05-20', 'Leere Klassenbuchantwort auf bestehendem Bestand stoppt ohne Verlust', async () => {
    const buch = buchAus(12);
    const basis = await importiere(buch);
    const r = await ladeInBestand(basis.d, buch, OPT, {}, { extraMethoden: { getTimetableWithAbsences: () => [] } });
    return {
      ok: r.warnings.length > 0 || r.stopp || r.nachCount === r.vorCount,
      soll: 'Warnung/Stopp oder Bestand erhalten bei leerer Antwort',
      ist: { warnings: r.warnings, stopp: r.stopp, vorCount: r.vorCount, nachCount: r.nachCount, andererFehler: r.andererFehler }
    };
  });

  // Kurzabgleich-Zeitfenster: Verlust im kurzen Fenster
  await s.fallAsync('C05-21', 'Kurzabgleich: 2 von 8 Zeilen im Zeitfenster fehlen, ältere bleiben unberührt', async () => {
    const buch = buchAus(12);
    const basis = await importiere(buch);
    const ab = buch[4].datum;
    const imFenster = buch.slice(4);
    const entfernt = new Set(imFenster.slice(1, 3).map((z) => `${z.studentId}|${z.datum}|${z.beginn}`));
    const kurz = buch.filter((z) => !entfernt.has(`${z.studentId}|${z.datum}|${z.beginn}`));
    const r = await ladeInBestand(basis.d, kurz, OPT, { ab });
    const altVor = basis.d.fehlzeiten.filter((f: any) => f.quelle === 'untis').length;
    return {
      ok: r.warnings.length > 0 || r.stopp || r.nachCount === r.vorCount,
      soll: 'Warnung/Stopp oder Bestand erhalten; ältere Einträge vor dem Fenster bleiben',
      ist: { ab, imFenster: imFenster.length, entfernt: 2, warnings: r.warnings, stopp: r.stopp, vorCount: r.vorCount, nachCount: r.nachCount, altVor },
      auswirkung: r.warnings.length || r.stopp || r.nachCount === r.vorCount ? undefined : 'Im kurzen Zeitfenster verschwinden 2 von 8 Zeilen ohne Hinweis; ältere Einträge bleiben nur scheinbar erhalten.',
      minimal: 'Kurzabgleich ab 2026-11-01, 8 Zeilen im Fenster, 2 entfernt (<3 und <25%).'
    };
  });

  // Entscheidungsvorlage B5-99: identische Außenantwort, verschiedene Ursache
  await s.fallAsync('C05-99', 'Entscheidungsvorlage B5-99: echte Löschung vs. gekürzte Antwort nicht unterscheidbar', async () => {
    const buch = buchAus(16);
    const basis = await importiere(buch);
    const kurz = buch.slice(0, 15); // äußerlich identisch: eine Zeile weniger
    const antwort = await ladeInBestand(basis.d, kurz);
    // Zwei Welten mit exakt derselben Antwort: einmal echte Löschung, einmal Datenverlust
    const weltLoeschung = weltMit(kurz);
    const weltVerlust = weltMit(kurz);
    const p1 = await holen(machSitzung(weltLoeschung).sitzung as any, () => {}, {});
    const p2 = await holen(machSitzung(weltVerlust).sitzung as any, () => {}, {});
    const gleich = JSON.stringify(p1.fehlzeiten) === JSON.stringify(p2.fehlzeiten);
    const c = datencheck(basis.d, p1 as any);
    return {
      status: 'fachlich offen',
      soll: 'Ohne Vollständigkeitsmerkmal (Zeilenanzahl, Version, Prüfsumme, Abrufzeitraum) sind berechtigte Löschung und Datenverlust äußerlich identisch; die Entscheidung ist nicht aus den Daten ableitbar',
      ist: {
        beideAntwortenIdentisch: gleich, warnungen: c.warnungen,
        appErgebnisOhneRueckfrage: { stopp: antwort.stopp, nachCount: antwort.nachCount, vorCount: antwort.vorCount },
        fehlendeInformation: ['Zeilenanzahl', 'Version/Stand der Quelle', 'Prüfsumme', 'Vollständigkeitskennzeichen', 'Abrufzeitraum-Abdeckung'],
        vergleich: {
          beibehalten: 'Sicher gegen Datenverlust, verhindert aber berechtigte Löschung bis zur manuellen Nachpflege',
          rueckfrage: 'Verlangt sichtbare Bestätigung mit Zeitraum und Anzahl; ohne Merkmal bleibt Ursache unklar',
          erneuterAbruf: 'Kann Netzfehler beheben, unterscheidet aber echte Löschung nicht von wiederholter Kürzung'
        }
      },
      auswirkung: 'Fachlich offen: Die sichere Reaktion kann nur warnen, fragen oder den alten Stand halten; die Daten allein entscheiden den Fall nicht.',
      minimal: '16 Zeilen importiert, neue Antwort enthält 15 identische Zeilen; Löschung und Verlust erzeugen dieselben Bytes.'
    };
  });
}

function d_sid(d: any, f: any): number | undefined {
  return d.schueler.find((s: any) => s.id === f.schuelerId)?.untisId;
}
