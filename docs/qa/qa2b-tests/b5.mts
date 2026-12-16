// QA 2B · B5: DS-02/06/07, gekürzte Klassenbücher und Pläne, Grenzen, Korrekturen, Ferien.
import { uhr } from './welt.mts';
import { FallSammler } from './fall.mts';
import {
  erzeugeSchule, HALBJAHRE, erzeugePlan, machSitzung, leereDaten, personenInKlasse,
  type BuchZeile, type Stunde, type Halbjahr, type Welt
} from './welt.mts';
import { holen } from '../../../app/src/lib/untisimport/abruf.ts';
import { datencheck, geprueftUebernehmen, Pruefstopp } from '../../../app/src/lib/untisimport/datencheck.ts';

const OPT = { beispielEntfernen: true, benutzer: 'lehrkraft', schule: 'testschule' };
const HJ = HALBJAHRE[2];
const UHR_ENDE = '2027-01-29T12:00:00+01:00';
const SCHULE = erzeugeSchule();
const PLAN = erzeugePlan(SCHULE, HJ);

function macheBuch(anzahl: number): BuchZeile[] {
  const out: BuchZeile[] = [];
  const arten: BuchZeile['art'][] = ['offen', 'E', 'UE'];
  const gesehen = new Set<string>();
  let runde = 0;
  while (out.length < anzahl && runde < anzahl * 40) {
    for (let j = 0; j < HJ.eigeneKlassen.length && out.length < anzahl; j++) {
      const klasseId = HJ.eigeneKlassen[j];
      const stunden = PLAN.filter((s) => s.klasseId === klasseId && !s.code);
      const rooster = personenInKlasse(SCHULE, klasseId, HJ.index);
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

function weltMit(buch: BuchZeile[], plan: Stunde[] = PLAN): Welt {
  return { schule: SCHULE, halbjahr: HJ, plan, buch };
}

async function importiere(buch: BuchZeile[], plan: Stunde[] = PLAN) {
  uhr(UHR_ENDE);
  const d = leereDaten();
  const sz = machSitzung(weltMit(buch, plan));
  const p = await holen(sz.sitzung as any, () => {}, {});
  const c = datencheck(d, p as any);
  let stopp = false;
  try { geprueftUebernehmen(d, p as any, OPT); } catch (e) { stopp = e instanceof Pruefstopp; }
  return { d, p, c, stopp };
}

async function pruefeTeilverlust(anzahl: number, weg: number, entfernen: number[] | 'ende' = 'ende') {
  uhr(UHR_ENDE);
  const buch = macheBuch(anzahl);
  const d0 = leereDaten();
  const p0 = await holen(machSitzung(weltMit(buch)).sitzung as any, () => {}, {});
  geprueftUebernehmen(d0, p0 as any, OPT);
  const vor = JSON.stringify(d0);
  const wegSet = entfernen === 'ende' ? new Set(buch.slice(-weg).map((z) => `${z.studentId}|${z.datum}|${z.beginn}`)) : new Set(entfernen.map((i) => `${buch[i].studentId}|${buch[i].datum}|${buch[i].beginn}`));
  const kurz = buch.filter((z) => !wegSet.has(`${z.studentId}|${z.datum}|${z.beginn}`));
  const d = structuredClone(d0);
  const p = await holen(machSitzung(weltMit(kurz)).sitzung as any, () => {}, {});
  const c = datencheck(d, p as any);
  let stopp = false;
  try { geprueftUebernehmen(d, p as any, OPT); } catch (e) { stopp = e instanceof Pruefstopp; }
  const nach = d.fehlzeiten.filter((f: any) => f.quelle === 'untis').length;
  return { anzahl, weg, alt: d0.fehlzeiten.filter((f: any) => f.quelle === 'untis').length, nach, warnings: c.warnungen, stopp, unveraendert: JSON.stringify(d) === vor };
}

export async function laufeB5(s: FallSammler): Promise<void> {
  // Klassenbuch: 1, 2, 3 Zeilen von 16 und Grenzen 25 Prozent
  const faelle: [string, number, number, number[] | 'ende', string][] = [
    ['B5-01', 16, 1, 'ende', '1 von 16 fehlt (knapp unter 25 Prozent)'],
    ['B5-02', 16, 2, 'ende', '2 von 16 fehlen (knapp unter 25 Prozent)'],
    ['B5-03', 16, 3, 'ende', '3 von 16 fehlen (unter 25 Prozent)'],
    ['B5-04', 16, 4, 'ende', '4 von 16 fehlen (genau 25 Prozent)'],
    ['B5-05', 16, 5, 'ende', '5 von 16 fehlen (über 25 Prozent)'],
    ['B5-06', 12, 2, 'ende', '2 von 12 unter 25 Prozent'],
    ['B5-07', 12, 3, 'ende', '3 von 12 genau 25 Prozent'],
    ['B5-08', 8, 1, 'ende', '1 von 8 unter 25 Prozent'],
    ['B5-09', 8, 2, 'ende', '2 von 8 genau 25 Prozent, unter 3 Zeilen'],
    ['B5-10', 4, 1, 'ende', '1 von 4 genau 25 Prozent, unter 3 Zeilen'],
    ['B5-11', 3, 3, 'ende', '3 von 3 alle fehlen'],
    ['B5-12', 12, 3, [0, 1, 2], '3 von 12 am Anfang'],
    ['B5-13', 12, 3, [4, 5, 6], '3 von 12 in der Mitte'],
    ['B5-14', 12, 3, [9, 10, 11], '3 von 12 am Ende']
  ];
  for (const [id, anzahl, weg, entfernen, titel] of faelle) {
    await s.fallAsync(id, 'Klassenbuch ' + titel, async () => {
      const r = await pruefeTeilverlust(anzahl, weg, entfernen);
      // Jede fehlende Zeile muss warnen/stoppen oder erhalten bleiben; echte Löschung ist nicht unterscheidbar.
      const ok = r.warnings.length > 0 || r.stopp || r.nach === r.alt;
      return {
        ok,
        status: ok ? undefined : 'Fehler',
        soll: 'Warnung, Stopp oder alter Bestand bleibt erhalten',
        ist: r,
        auswirkung: 'Fehlzeiten verschwinden still, wenn weniger als 3 Zeilen oder unter 25 Prozent fehlen.',
        gegenprobe: 'gleiche Anzahl mit einer Statuskorrektur ohne Verlust'
      };
    });
  }

  await s.fallAsync('B5-15', 'Klassenbuch mit leerem Zeitfenster stoppt oder erhält den Bestand', async () => {
    const r = await pruefeTeilverlust(12, 12, 'ende');
    return { ok: r.warnings.length > 0 || r.stopp || r.nach === r.alt, soll: 'Warnung oder Erhalt bei leerer Antwort', ist: r };
  });

  // Plan um 1, 2, 3 Zeilen an Anfang, Mitte, Ende kürzen
  const planFaelle: [string, string, (p: Stunde[]) => Stunde[]][] = [
    ['B5-16', '1 Zeile am Ende', (p) => p.slice(0, -1)],
    ['B5-17', '2 Zeilen am Ende', (p) => p.slice(0, -2)],
    ['B5-18', '3 Zeilen am Ende', (p) => p.slice(0, -3)],
    ['B5-19', '3 Zeilen am Anfang', (p) => p.slice(3)],
    ['B5-20', '3 Zeilen aus der Mitte', (p) => { const q = [...p]; q.splice(Math.floor(q.length / 2), 3); return q; }],
    ['B5-21', '25 Prozent am Ende', (p) => p.slice(0, Math.floor(p.length * 0.75))]
  ];
  for (const [id, titel, schneiden] of planFaelle) {
    await s.fallAsync(id, 'Plan ' + titel + ' wird nicht still ersetzt', async () => {
      const buch: BuchZeile[] = [];
      const r0 = await importiere(buch);
      const d = structuredClone(r0.d);
      const vorTermine = JSON.stringify(d.kurse.map((k: any) => [k.id, (k.untisStunden ?? []).length]));
      const planKurz = schneiden(PLAN);
      const p = await holen(machSitzung(weltMit(buch, planKurz)).sitzung as any, () => {}, {});
      const c = datencheck(d, p as any);
      let stopp = false;
      try { geprueftUebernehmen(d, p as any, OPT); } catch (e) { stopp = e instanceof Pruefstopp; }
      const nachTermine = JSON.stringify(d.kurse.map((k: any) => [k.id, (k.untisStunden ?? []).length]));
      const ok = c.warnungen.length > 0 || stopp || nachTermine === vorTermine;
      return {
        ok,
        soll: 'Warnung, Stopp oder alter Stundenplan bleibt erhalten',
        ist: { warnings: c.warnungen, stopp, vorTermine, nachTermine },
        auswirkung: 'Gekürzter Plan verkürzt geplante Stunden und Spielraum ohne Hinweis.'
      };
    });
  }

  // Plan knapp unter, auf und über 25 Prozent, gleichmäßig über die Kurse verteilt
  for (const [id, anteil, name] of [
    ['B5-27', 0.24, 'knapp unter 25 Prozent'],
    ['B5-28', 0.25, 'genau 25 Prozent'],
    ['B5-29', 0.26, 'über 25 Prozent']
  ] as [string, number, string][]) {
    await s.fallAsync(id, 'Plan ' + name + ' wird nicht still ersetzt', async () => {
      const buch: BuchZeile[] = [];
      const r0 = await importiere(buch);
      const d = structuredClone(r0.d);
      const vorTermine = JSON.stringify(d.kurse.map((k: any) => [k.id, (k.untisStunden ?? []).length]));
      const anzahl = Math.round(PLAN.length * anteil);
      const planKurz = PLAN.filter((_, i) => i % Math.max(2, Math.round(1 / anteil)) !== 0).slice(0, PLAN.length - anzahl);
      const p = await holen(machSitzung(weltMit(buch, planKurz)).sitzung as any, () => {}, {});
      const c = datencheck(d, p as any);
      let stopp = false;
      try { geprueftUebernehmen(d, p as any, OPT); } catch { stopp = true; }
      const nachTermine = JSON.stringify(d.kurse.map((k: any) => [k.id, (k.untisStunden ?? []).length]));
      const ok = c.warnungen.length > 0 || stopp || nachTermine === vorTermine;
      return { ok, soll: 'Warnung, Stopp oder alter Stundenplan bleibt erhalten', ist: { anteil, warnings: c.warnungen, stopp, vorTermine, nachTermine } };
    });
  }

  // Fehlende/kaputte Antworten, Korrektur, Ferien und leerer Erstimport
  await s.fallAsync('B5-22', 'Fehlende oder kaputte Klassenbuchantwort bricht ohne Schreibzugriff ab', async () => {
    const r0 = await importiere(macheBuch(12));
    const d = structuredClone(r0.d);
    const vor = JSON.stringify(d);
    const faelle = [
      ['null', null],
      ['zweiListen', { rows: [], meta: [] }],
      ['ohneDatum', [{ studentId: 'B1', startTime: 800 }]]
    ] as [string, any][];
    const ergebnisse: any[] = [];
    for (const [name, antwort] of faelle) {
      const dK = structuredClone(d);
      const sz = machSitzung(weltMit(macheBuch(12)));
      const r0s = sz.sitzung.r;
      const rBad = async (m: string, p: any = {}) => m === 'getTimetableWithAbsences' ? antwort : r0s(m, p);
      let text = '';
      try {
        const p = await holen({ ...sz.sitzung, r: rBad } as any, () => {}, {});
        geprueftUebernehmen(dK, p as any, OPT);
      } catch (e) { text = e instanceof Error ? e.message : String(e); }
      ergebnisse.push({ name, gestoppt: !!text, text: text.slice(0, 120), unveraendert: JSON.stringify(dK) === vor });
    }
    return { ok: ergebnisse.every((x) => x.gestoppt && x.unveraendert), soll: 'jede kaputte Antwort stoppt ohne Schreibzugriff', ist: ergebnisse };
  });

  await s.fallAsync('B5-23', 'Erlaubte Statuskorrektur einer Zeile wird ohne falsche Sperre übernommen', async () => {
    const buch = macheBuch(12);
    const r0 = await importiere(buch);
    const d = structuredClone(r0.d);
    const ziel = buch.find((z) => z.art !== 'E')!;
    const neu = buch.map((z) => z === ziel ? { ...z, art: 'E' as const } : z);
    const p = await holen(machSitzung(weltMit(neu)).sitzung as any, () => {}, {});
    const c = datencheck(d, p as any);
    let stopp = false;
    try { geprueftUebernehmen(d, p as any, OPT); } catch (e) { stopp = e instanceof Pruefstopp; }
    const status = d.fehlzeiten.find((f: any) => f.quelle === 'untis' && f.datum === ziel.datum && f.beginn === `${String(Math.floor(ziel.beginn / 100)).padStart(2, '0')}:${String(ziel.beginn % 100).padStart(2, '0')}`)?.status;
    return { ok: c.warnungen.length === 0 && !stopp && status === 'E', soll: 'keine Warnung, Status E', ist: { warnings: c.warnungen, stopp, status } };
  });

  await s.fallAsync('B5-24', 'Ferienlagen erzeugen keine erfundenen Fehlzeiten', async () => {
    const r = await importiere(macheBuch(12));
    const fehlAufFerien = r.d.fehlzeiten.filter((f: any) => f.quelle === 'untis' && ['2026-10-12', '2026-10-13', '2026-10-14', '2026-10-15', '2026-10-16'].includes(f.datum));
    const planAufFerien = PLAN.filter((x) => ['2026-10-12', '2026-10-13', '2026-10-14', '2026-10-15', '2026-10-16'].includes(x.datum));
    return { ok: fehlAufFerien.length === 0 && planAufFerien.length === 0, soll: 'keine Fehlzeiten oder Stunden in den Herbstferien', ist: { fehlAufFerien: fehlAufFerien.length, planAufFerien: planAufFerien.length } };
  });

  await s.fallAsync('B5-25', 'Erster Abruf ohne Daten (leerer Plan) bucht keinen Erfolg', async () => {
    uhr('2026-11-25T12:00:00+01:00');
    const d = leereDaten();
    const vor = JSON.stringify(d);
    const welt: Welt = { schule: SCHULE, halbjahr: HJ, plan: [], buch: [] };
    let text = '';
    let paket: any;
    try { paket = await holen(machSitzung(welt).sitzung as any, () => {}, {}); } catch (e) { text = e instanceof Error ? e.message : String(e); }
    let uebernahme = '';
    if (paket) { try { geprueftUebernehmen(d, paket, OPT); } catch (e) { uebernahme = e instanceof Error ? e.message : String(e); } }
    return {
      ok: !!text || !!uebernahme,
      soll: 'Abbruch und kein vollAbgerufen',
      ist: { holenFehler: text, uebernahmeFehler: uebernahme, kurse: d.kurse.length, vollAbgerufen: !!d.einstellungen?.untis?.vollAbgerufen, unveraendert: JSON.stringify(d) === vor }
    };
  });

  await s.fallAsync('B5-26', 'Leere Erstsynchronisation mit gültigem Plan, aber ohne Schüler bucht keinen Erfolg', async () => {
    uhr('2026-11-25T12:00:00+01:00');
    const d = leereDaten();
    const welt: Welt = { ...weltMit(macheBuch(12)), schueler: [], buch: [], bericht: () => null };
    const p = await holen(machSitzung(welt).sitzung as any, () => {}, {});
    let fehler = '';
    try { geprueftUebernehmen(d, p as any, OPT); } catch (e) { fehler = e instanceof Error ? e.message : String(e); }
    return {
      ok: !!fehler,
      soll: 'Abbruch bei leerer Schülerliste und leerem Bericht',
      ist: { fehler, kurse: d.kurse.length, schueler: d.schueler.length, vollAbgerufen: !!d.einstellungen?.untis?.vollAbgerufen }
    };
  });

  await s.fallAsync('B5-99', 'Ununterscheidbare echte Löschung ist fachlich offen', async () => {
    const r = await pruefeTeilverlust(16, 1, 'ende');
    return {
      status: 'fachlich offen',
      soll: 'Eine echte Löschung einer Zeile ist ohne Vollständigkeitsmerkmal nicht von einer Kürzung zu unterscheiden',
      ist: r,
      auswirkung: 'Die sichere Reaktion kann nur warnen oder den alten Stand halten; die Daten allein entscheiden den Fall nicht.'
    };
  });
}