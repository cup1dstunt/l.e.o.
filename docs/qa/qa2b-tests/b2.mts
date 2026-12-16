// QA 2B · B2: Klassenleitung ohne eigenen Kurs, kombinierte Kurse, Vertretung,
// mehrere Berichte, gemischte Klassen, Handliste, Fehler erst in Klasse drei.
import { uhr } from './welt.mts';
import { FallSammler } from './fall.mts';
import {
  kleinSitzung, kleinDaten, berichtCsv, stundenplan, SCHUELER, KLASSEN, OPT, BUCH_A,
  berichtZeile, holeUndUebernimm, type KPlanStunde
} from './klein.mts';

const FREMDE = [
  { id: 3001, key: 'L1', vorname: 'Lea', nachname: 'Leitung', gender: 'female', birthDate: '2009-01-01', klasse: 'Leitung 26-1' },
  { id: 3002, key: 'L2', vorname: 'Luis', nachname: 'Leitung', gender: 'male', birthDate: '2009-02-02', klasse: 'Leitung 26-1' },
  { id: 3003, key: 'L3', vorname: 'Mara', nachname: 'Leitung', gender: 'female', birthDate: '2009-03-03', klasse: 'Leitung 26-1' },
  { id: 3004, key: 'Fremd', vorname: 'Fremd', nachname: 'Person', gender: 'male', birthDate: '2008-07-08', klasse: 'Fremdklasse' }
];

function leitungsWelt(): { klassen: any[]; schueler: any[]; plan: KPlanStunde[]; klassenPlan: KPlanStunde[]; bericht: (id: number) => string } {
  const klassen = [...KLASSEN, { id: 3, name: 'Leitung 26-1', teacher1: 77, teacher2: 0 }];
  const schueler = [...SCHUELER, ...FREMDE.map((x) => ({ id: x.id, key: x.key, vorname: x.vorname, nachname: x.nachname, gender: x.gender, birthDate: x.birthDate, klasse: x.klasse }))];
  const klassenPlan: KPlanStunde[] = ['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30'].map((datum) => ({ datum, beginn: 800, ende: 845, klasse: 3, fach: 10 }));
  const plan = stundenplan() as KPlanStunde[];
  const bericht = (id: number) => {
    if (id === 3) return ['id\tforeName\tlongName\tklasse.name\tbirthDate\tattribute.Nachteilsausgleich',
      ...FREMDE.filter((x) => x.klasse === 'Leitung 26-1').map((x) => berichtZeile(x.id, x.vorname, x.nachname, 'Leitung 26-1', x.birthDate))].join('\n');
    return berichtCsv(id === 1 ? 'BFS 25-1' : 'FOS 26-1');
  };
  return { klassen, schueler, plan, klassenPlan, bericht };
}

function leitungsOption(): any { return { leitung: { hand: [], listen: {} } }; }

async function basisLeitung(): Promise<{ d: any; welt: ReturnType<typeof leitungsWelt> }> {
  uhr('2026-11-13T13:00:00+01:00');
  const d = kleinDaten('2026-11-13T13:00:00+01:00');
  const welt = leitungsWelt();
  const sz = kleinSitzung({ plan: welt.plan, klassenPlan: welt.klassenPlan, klassen: welt.klassen, schueler: welt.schueler, bericht: welt.bericht });
  await holeUndUebernimm(sz.sitzung, d, OPT, leitungsOption());
  return { d, welt };
}

export async function laufeB2(s: FallSammler): Promise<void> {
  const { d: dA, welt } = await basisLeitung();

  await s.fallAsync('B2-01', 'Reine Leitung ohne eigenen Kurs liefert Klassenlistendaten ohne eigenen Kurs', async () => {
    const d = structuredClone(dA);
    const vorNoten = JSON.stringify(d.kurse.find((k: any) => k.klasse === 'BFS 25-1' && k.fach === 'Englisch')?.zellen ?? {});
    const buch = [...BUCH_A, { key: 'L1', datum: '2026-11-02', beginn: 800, art: 'E' as const }];
    const sz = kleinSitzung({ plan: welt.plan, klassenPlan: welt.klassenPlan, klassen: welt.klassen, schueler: welt.schueler, bericht: welt.bericht, buch });
    const r = await holeUndUebernimm(sz.sitzung, d, OPT, leitungsOption());
    const l = r.paket?.leitung?.find((x: any) => x.klasseId === 3);
    const eigeneKlassenIds = (r.paket?.kurse ?? []).map((k: any) => k.klasseId);
    const ok = !r.holenFehler && !r.uebernahmeFehler && !!l && !eigeneKlassenIds.includes(3) &&
      l.schueler.map((x: any) => x.untisId).sort((a: number, b: number) => a - b).join(',') === '3001,3002,3003' &&
      (l.fehl ?? []).length >= 1 && JSON.stringify(d.kurse.find((k: any) => k.klasse === 'BFS 25-1' && k.fach === 'Englisch')?.zellen ?? {}) === vorNoten;
    return {
      ok,
      soll: 'Leitungsklasse 3 in leitung mit 3001,3002,3003 und Fehlzeit, kein eigener Kurs, Noten unverändert',
      ist: { holenFehler: r.holenFehler, uebernahmeFehler: r.uebernahmeFehler, leitung: l ? { klasseId: l.klasseId, schueler: l.schueler.map((x: any) => x.untisId), fehl: l.fehl.length, geplant: l.geplant } : null, eigeneKlassenIds }
    };
  });

  await s.fallAsync('B2-02', 'Kombinierter Kurs (zwei Klassen in einer Stunde) bleibt eine Lerngruppe ohne Fremdzugriff', async () => {
    const d = structuredClone(dA);
    const plan = [...welt.plan, ...['2026-11-03', '2026-11-10', '2026-11-17'].map((datum) => ({ datum, beginn: 800, ende: 930, klasse: 1, klassen: [1, 2], fach: 10 } as KPlanStunde))];
    const sz = kleinSitzung({ plan, klassenPlan: welt.klassenPlan, klassen: welt.klassen, schueler: welt.schueler, bericht: (id) => id === 2 ? berichtCsv('FOS 26-1') : welt.bericht(id) });
    const r = await holeUndUebernimm(sz.sitzung, d, OPT, leitungsOption());
    const kombi = r.paket?.kurse?.find((k: any) => Array.isArray(k.klassen) && k.klassen.length === 2);
    const fremd = (r.paket?.schueler ?? []).some((x: any) => x.untisId === 3004);
    return {
      ok: !r.holenFehler && !r.uebernahmeFehler && !!kombi && kombi.schueler.has(1001) && kombi.schueler.has(1002) && !fremd,
      soll: 'kombinierter Kurs enthält 1001 und 1002, Fremdperson 3004 nicht im Paket',
      ist: { holenFehler: r.holenFehler, uebernahmeFehler: r.uebernahmeFehler, kombi: kombi ? { key: `${kombi.klasseId}-${kombi.fachId}`, klassen: kombi.klassen, schueler: [...kombi.schueler] } : null, fremd }
    };
  });

  await s.fallAsync('B2-03', 'Vertretung in der Klassenleitung wird gelesen und zählt nicht als eigener Unterricht', async () => {
    const d = structuredClone(dA);
    const klassenPlan: KPlanStunde[] = [...welt.klassenPlan, { datum: '2026-11-02', beginn: 900, ende: 945, klasse: 3, fach: 11, vertretung: true }];
    const buch = [...BUCH_A, { key: 'L2', datum: '2026-11-02', beginn: 900, art: 'UE' as const, teacherIds: [99] } as any];
    const sz = kleinSitzung({ plan: welt.plan, klassenPlan, klassen: welt.klassen, schueler: welt.schueler, bericht: welt.bericht, buch });
    const r = await holeUndUebernimm(sz.sitzung, d, OPT, leitungsOption());
    const l = r.paket?.leitung?.find((x: any) => x.klasseId === 3);
    const ok = !r.holenFehler && !r.uebernahmeFehler && !!l && l.fehl.some((f: any) => f.untisId === 3002) &&
      !r.paket.kurse.some((k: any) => k.klasseId === 3);
    return { ok, soll: 'Vertretungsstunde der Leitungsklasse zählt in lehrung, kein eigener Kurs', ist: { fehler: r.holenFehler || r.uebernahmeFehler, leitungFehl: l?.fehl?.map((x: any) => [x.untisId, x.datum]), eigeneKlasse3: r.paket?.kurse?.some((k: any) => k.klasseId === 3) } };
  });

  await s.fallAsync('B2-04', 'Handliste und mehrere Berichte gemischter Klassen ohne Teilimport', async () => {
    const d = structuredClone(dA);
    const klassen = [...welt.klassen, { id: 4, name: 'Gemischt 26-1, FOS 26-2', teacher1: 0, teacher2: 0 }];
    const extra = { id: 4001, key: 'G1', vorname: 'Greta', nachname: 'Gemischt', gender: 'female', birthDate: '2009-04-04', klasse: 'Gemischt 26-1' };
    const schueler = [...welt.schueler, extra];
    const klassenPlan = [...welt.klassenPlan, ...['2026-11-03', '2026-11-10', '2026-11-17'].map((datum) => ({ datum, beginn: 1000, ende: 1045, klasse: 4, fach: 10 } as KPlanStunde))];
    const bericht = (id: number) => id === 4
      ? ['id\tforeName\tlongName\tklasse.name\tbirthDate\tattribute.Nachteilsausgleich', berichtZeile(4001, 'Greta', 'Gemischt', 'Gemischt 26-1, FOS 26-2', '2009-04-04')].join('\n')
      : welt.bericht(id);
    const sz = kleinSitzung({ plan: welt.plan, klassenPlan, klassen, schueler, bericht });
    const r = await holeUndUebernimm(sz.sitzung, d, OPT, { leitung: { hand: ['Gemischt 26-1, FOS 26-2'], listen: {} } });
    const l4 = r.paket?.leitung?.find((x: any) => x.klasseId === 4);
    const ok = !r.holenFehler && !r.uebernahmeFehler && !!l4 && l4.schueler.some((x: any) => x.untisId === 4001) && !r.paket.kurse.some((k: any) => k.klasseId === 4);
    return { ok, soll: 'Handliste und gemischter Bericht liefern Leitungsklasse 4 ohne eigenen Kurs', ist: { fehler: r.holenFehler || r.uebernahmeFehler, l4: l4 ? { schueler: l4.schueler.map((x: any) => x.untisId), quelle: l4.quelle } : null, kurse4: r.paket?.kurse?.some((k: any) => k.klasseId === 4) } };
  });

  await s.fallAsync('B2-05', 'Fehler erst in Klasse drei lässt den Bestand unverändert und keinen Teilimport zu', async () => {
    const d = structuredClone(dA);
    const vor = JSON.stringify(d);
    const klassen = [...welt.klassen];
    const bericht = (id: number) => id === 3 ? 'fehler' : welt.bericht(id);
    const sz = kleinSitzung({ plan: welt.plan, klassenPlan: welt.klassenPlan, klassen, schueler: welt.schueler, bericht });
    const r = await holeUndUebernimm(sz.sitzung, d, OPT, leitungsOption());
    const geaendert = JSON.stringify(d) !== vor;
    return {
      ok: !geaendert,
      status: geaendert ? 'Fehler' : undefined,
      soll: 'Fehler in Klasse drei hinterlässt keinen Teilimport, lokaler Bestand unverändert',
      ist: { holenFehler: r.holenFehler, uebernahmeFehler: r.uebernahmeFehler, geaendert, leitungKlassen: r.paket?.leitung?.map((x: any) => [x.klasseId, x.schueler.length]) }
    };
  });

  await s.fallAsync('B2-06', 'Korrigierter Abruf nach Fehler in Klasse drei ergibt genau eine erfolgreiche Übernahme', async () => {
    const d = structuredClone(dA);
    const schlecht = kleinSitzung({ plan: welt.plan, klassenPlan: welt.klassenPlan, klassen: welt.klassen, schueler: welt.schueler, bericht: (id) => id === 3 ? 'fehler' : welt.bericht(id) });
    const erster = await holeUndUebernimm(schlecht.sitzung, d, OPT, leitungsOption());
    const nachErstem = JSON.stringify(d);
    const gut = kleinSitzung({ plan: welt.plan, klassenPlan: welt.klassenPlan, klassen: welt.klassen, schueler: welt.schueler, bericht: welt.bericht });
    const zweiter = await holeUndUebernimm(gut.sitzung, d, OPT, leitungsOption());
    const l3 = d.einstellungen?.leitung?.klassen?.find((x: any) => x.klasseId === 3);
    return {
      ok: !zweiter.holenFehler && !zweiter.uebernahmeFehler && !!l3 && l3.schueler.length === 3,
      soll: 'nach korrigiertem Abruf genau eine vollständige Leitungsklasse 3',
      ist: { erster: { holenFehler: erster.holenFehler, uebernahmeFehler: erster.uebernahmeFehler }, zweiter: { holenFehler: zweiter.holenFehler, uebernahmeFehler: zweiter.uebernahmeFehler }, l3: l3 ? l3.schueler.map((x: any) => x.untisId) : null, nachErstemUnveraendert: nachErstem === JSON.stringify(d) }
    };
  });

  await s.fallAsync('B2-07', 'Fremde Personen und fremde Klassen bleiben außerhalb von Paket und Bestand', async () => {
    const d = structuredClone(dA);
    const sz = kleinSitzung({ plan: welt.plan, klassenPlan: welt.klassenPlan, klassen: welt.klassen, schueler: welt.schueler, bericht: welt.bericht });
    const r = await holeUndUebernimm(sz.sitzung, d, OPT, leitungsOption());
    const fremdImPaket = (r.paket?.schueler ?? []).filter((x: any) => [3004, 4001].includes(x.untisId));
    const fremdImBestand = d.schueler.filter((x: any) => [3004, 4001].includes(x.untisId));
    const ok = !r.holenFehler && !r.uebernahmeFehler && fremdImPaket.length === 0 && fremdImBestand.length === 0;
    return { ok, soll: 'keine fremden Personen im Paket oder Bestand', ist: { fremdImPaket, fremdImBestand } };
  });

  await s.fallAsync('B2-08', 'Noten und Sitzordnung bleiben bei Leitung und kombiniertem Kurs unverändert', async () => {
    const d = structuredClone(dA);
    const kurs = d.kurse.find((k: any) => k.klasse === 'BFS 25-1' && k.fach === 'Englisch');
    kurs.zellen[`${kurs.leistungen[0].id}:${kurs.schueler[0]}`] = { wert: 9 };
    kurs.sitzplan.belegung['1-1'] = kurs.schueler[0];
    const vor = JSON.stringify({ z: kurs.zellen, s: kurs.sitzplan });
    const sz = kleinSitzung({ plan: welt.plan, klassenPlan: welt.klassenPlan, klassen: welt.klassen, schueler: welt.schueler, bericht: welt.bericht });
    const r = await holeUndUebernimm(sz.sitzung, d, OPT, leitungsOption());
    const nach = JSON.stringify({ z: d.kurse.find((k: any) => k.id === kurs.id)?.zellen, s: d.kurse.find((k: any) => k.id === kurs.id)?.sitzplan });
    return { ok: !r.holenFehler && !r.uebernahmeFehler && nach === vor, soll: 'Noten und Sitzplan unverändert', ist: { gleich: nach === vor, fehler: r.holenFehler || r.uebernahmeFehler } };
  });
}