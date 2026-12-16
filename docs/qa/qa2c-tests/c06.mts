// QA 2C · C06: Stundenplan und Erstsynchronisation. Leere, gekürzte, fehlende
// und abgebrochene Antworten; Ferien, Blockwochen, Ausfall, Vertretung,
// Raumwechsel, Doppelsteckung und Unterricht außerhalb des Abruffensters als
// Gegenproben. Geplante/gehaltene Stunden, Fehlquote, letzter erfolgreicher Abruf.
import { FallSammler } from './fall.mts';
import {
  uhr, HALBJAHRE, machSitzung, leereDaten, OPT, zustand, kuerze, holeUndUebernimm
} from './hilfen.mts';
import {
  FACH_ENGLISCH, FACH_MATHE, PRUEF_SEED, erzeugeSchule, erzeugePlan, personenInKlasse, eigeneRosterIds,
  type Welt, type Stunde, type BuchZeile
} from './welt.mts';
import { holen } from '../../../app/src/lib/untisimport/abruf.ts';
import { datencheck, geprueftUebernehmen, Pruefstopp } from '../../../app/src/lib/untisimport/datencheck.ts';
import { fehlzeitenVon, stundenbasis } from '../../../app/src/lib/hilfen.ts';

const schule = erzeugeSchule(PRUEF_SEED);
const HJ = HALBJAHRE[2];
const PLAN = erzeugePlan(schule, HJ);
const UHR = '2027-01-29T12:00:00+01:00';

function straenge(klasseId: number, fachId: number) {
  return PLAN.filter((s) => s.klasseId === klasseId && s.fachId === fachId).sort((a, b) => a.datum.localeCompare(b.datum));
}

function weltMit(plan: Stunde[], buch: BuchZeile[] = [], extra: Partial<Welt> = {}): Welt {
  return { schule, halbjahr: HJ, plan, buch, ...extra };
}

async function importiere(plan: Stunde[], buch: BuchZeile[] = [], extra: Partial<Welt> = {}, opt: any = OPT) {
  uhr(UHR);
  const d = leereDaten();
  const r = await holeUndUebernimm(weltMit(plan, buch, extra), d, opt);
  return { d, r };
}

async function ladeInBestand(d0: any, plan: Stunde[], buch: BuchZeile[] = [], extra: Partial<Welt> = {}) {
  uhr(UHR);
  const d = structuredClone(d0);
  const vor = zustand(d);
  const p = await holen(machSitzung(weltMit(plan, buch, extra)).sitzung as any, () => {}, {});
  const c = datencheck(d, p as any);
  let stopp = false;
  let fehler = '';
  try { geprueftUebernehmen(d, p as any, OPT); }
  catch (e) { if (e instanceof Pruefstopp) stopp = true; else fehler = kuerze(e instanceof Error ? e.message : String(e), 200); }
  return { p, d, warnings: c.warnungen, stopp, fehler, unveraendert: zustand(d) === vor };
}

function kursVon(d: any, klasseId: number, fachId: number): any {
  const keys = d.kurse.filter((k: any) => k.untis && (k.untis.klassen ?? [k.untis.klasseId]).includes(klasseId));
  return keys.find((k: any) => k.untis.fachId === fachId);
}

function geplantVon(klasseId: number, fachId: number): number {
  return straenge(klasseId, fachId).filter((s) => !s.code).length;
}

export async function laufeC06(s: FallSammler): Promise<void> {
  uhr(UHR);
  const basis = await importiere(PLAN);
  if (basis.r.holenFehler || basis.r.uebernahmeFehler) throw new Error('C06-Baseline: ' + (basis.r.holenFehler || basis.r.uebernahmeFehler));

  // 1. Gültige Gegenprobe: Plan, geplante/gehaltene Stunden, Fehlquote, letzter Abruf
  await s.fallAsync('C06-01', 'Gültiger Plan: geplante/gehaltene Stunden, Fehlquote und Abrufzeitpunkt stimmen', async () => {
    const stunden = straenge(16, FACH_ENGLISCH).filter((x) => !x.code);
    const roaster = personenInKlasse(schule, 16, HJ.index);
    const s0 = roaster[0].id;
    const buch: BuchZeile[] = [
      { studentId: s0, datum: stunden[0].datum, beginn: stunden[0].beginn, art: 'E' },
      { studentId: s0, datum: stunden[1].datum, beginn: stunden[1].beginn, art: 'offen' },
      { studentId: roaster[1].id, datum: stunden[2].datum, beginn: stunden[2].beginn, art: 'UE' },
      { studentId: roaster[2].id, datum: stunden[3].datum, beginn: stunden[3].beginn, art: 'verspaetung', minuten: 6 }
    ];
    const { d, r } = await importiere(PLAN, buch);
    const k = kursVon(d, 16, FACH_ENGLISCH);
    const sid = d.schueler.find((x: any) => x.untisId === s0)?.id;
    const fz = fehlzeitenVon(d, k.id, sid, new Date());
    const basisWert = stundenbasis(d, k, new Date());
    const erwarteteGeplant = geplantVon(16, FACH_ENGLISCH);
    const erwarteteGehalten = straenge(16, FACH_ENGLISCH).filter((x) => !x.code && x.datum <= '2027-01-29').length;
    const jetzt = new Date().toISOString();
    const ok = !r.holenFehler && !r.uebernahmeFehler &&
      basisWert.geplant === erwarteteGeplant && basisWert.gehalten === erwarteteGehalten &&
      fz.stunden === 2 && Math.abs(fz.quote - 2 / erwarteteGehalten) < 1e-9 &&
      d.einstellungen.untis?.abgerufen === jetzt && d.einstellungen.untis?.vollAbgerufen === jetzt &&
      d.verspaetungen.filter((v: any) => v.quelle === 'untis').length === 1;
    return {
      ok,
      soll: 'geplant/gehalten aus nicht ausgefallenen Stunden, Fehlquote 2/gehalten, letzter Erfolg = feste Uhrzeit',
      ist: { basis: basisWert, erwartet: { geplant: erwarteteGeplant, gehalten: erwarteteGehalten }, fz: { stunden: fz.stunden, quote: fz.quote }, abgerufen: d.einstellungen.untis?.abgerufen, vollAbgerufen: d.einstellungen.untis?.vollAbgerufen, jetzt, verspaetungen: d.verspaetungen.filter((v: any) => v.quelle === 'untis').length },
      gegenprobe: 'Standardplan mit Ferienlücken, Ausfall und 45-Minuten-Einheiten'
    };
  });

  // 2. Gekürzte Planantworten (1, 2, 3 Zeilen an Anfang/Mitte/Ende)
  for (const [id, anzahl, pos, titel] of [
    ['C06-02', 1, 'ende', 'Plan um 1 Zeile am Ende gekürzt'],
    ['C06-03', 2, 'start', 'Plan um 2 Zeilen am Anfang gekürzt'],
    ['C06-04', 3, 'mitte', 'Plan um 3 Zeilen aus der Mitte gekürzt']
  ] as [string, number, 'start' | 'mitte' | 'ende', string][]) {
    await s.fallAsync(id, titel + ' wird nicht still übernommen', async () => {
      const basisPlan = straenge(16, FACH_ENGLISCH);
      const indizes = pos === 'start' ? basisPlan.slice(0, anzahl) : pos === 'ende' ? basisPlan.slice(-anzahl) : basisPlan.slice(Math.floor((basisPlan.length - anzahl) / 2), Math.floor((basisPlan.length - anzahl) / 2) + anzahl);
      const ids = new Set(indizes.map((x) => `${x.datum}|${x.beginn}|${x.klasseId}`));
      const kurz = PLAN.filter((x) => !ids.has(`${x.datum}|${x.beginn}|${x.klasseId}`));
      const r = await ladeInBestand(basis.d, kurz);
      const kVor = kursVon(basis.d, 16, FACH_ENGLISCH);
      const kNach = kursVon(r.d, 16, FACH_ENGLISCH);
      const vorPlan = stundenbasis(basis.d, kVor, new Date()).geplant;
      const nachPlan = kNach ? stundenbasis(r.d, kNach, new Date()).geplant : null;
      const ok = r.warnings.length > 0 || r.stopp || nachPlan === vorPlan || r.unveraendert;
      return {
        ok,
        soll: 'Warnung/Stopp oder unveränderter Plan; keine stille Verkürzung',
        ist: { anzahl, pos, warnings: r.warnings, stopp: r.stopp, vorGeplant: vorPlan, nachGeplant: nachPlan, unveraendert: r.unveraendert, andererFehler: r.fehler },
        auswirkung: ok ? undefined : `Plan wird ohne Warnung um ${anzahl} Zeilen gekürzt; geplante Stunden sinken von ${vorPlan} auf ${nachPlan}.`,
        minimal: `${anzahl} Zeile(n) ${pos} entfernt; keine Warnung, geplant ${vorPlan} -> ${nachPlan}`
      };
    });
  }

  // 3. Leere, fehlende und abgebrochene Antworten
  await s.fallAsync('C06-05', 'Leere Planantwort auf bestehendem Bestand stoppt oder erhält den Plan', async () => {
    const r = await ladeInBestand(basis.d, []);
    const kVor = kursVon(basis.d, 16, FACH_ENGLISCH);
    const kNach = kursVon(r.d, 16, FACH_ENGLISCH);
    const vorPlan = stundenbasis(basis.d, kVor, new Date()).geplant;
    const nachPlan = kNach ? stundenbasis(r.d, kNach, new Date()).geplant : null;
    return {
      ok: r.warnings.length > 0 || r.stopp || r.unveraendert,
      soll: 'Warnung/Stopp oder Bestand unverändert bei leerer Planantwort',
      ist: { warnings: r.warnings, stopp: r.stopp, unveraendert: r.unveraendert, vorGeplant: vorPlan, nachGeplant: nachPlan, fehler: r.fehler }
    };
  });

  await s.fallAsync('C06-06', 'Fehlende Planantwort (Ausnahme) bricht ohne Schreibzugriff ab', async () => {
    const vor = zustand(basis.d);
    uhr(UHR);
    const sz = machSitzung(weltMit(PLAN));
    const original = sz.sitzung.r;
    sz.sitzung.r = async (m: string, p: any = {}) => {
      if (m === 'getTimetable' && p?.options?.element?.type === 2) throw new Error('Plan nicht verfügbar');
      return original(m, p);
    };
    let fehler = '';
    let paket: any;
    try { paket = await holen(sz.sitzung as any, () => {}, {}); } catch (e) { fehler = kuerze(e instanceof Error ? e.message : String(e), 160); }
    return {
      ok: !!fehler && !paket && zustand(basis.d) === vor,
      soll: 'Abbruch ohne Paket, Bestand und letzter Erfolg unverändert',
      ist: { fehler, keinPaket: !paket, unveraendert: zustand(basis.d) === vor, abgerufen: basis.d.einstellungen.untis?.abgerufen }
    };
  });

  await s.fallAsync('C06-07', 'Abbruch mitten im Abruf ersetzt keinen gültigen Stand', async () => {
    const vor = zustand(basis.d);
    const r = await holeUndUebernimm(weltMit(PLAN, [], { fehler: { methode: 'getTimetableWithAbsences', ab: 2 } }), basis.d, OPT);
    return {
      ok: !!r.holenFehler && !r.paket && zustand(basis.d) === vor,
      soll: 'technischer Fehlschlag lässt letzten erfolgreichen Stand und Abrufzeitpunkt unverändert',
      ist: { holenFehler: r.holenFehler, paket: !!r.paket, unveraendert: zustand(basis.d) === vor, abgerufen: basis.d.einstellungen.untis?.abgerufen, vollAbgerufen: basis.d.einstellungen.untis?.vollAbgerufen }
    };
  });

  // 4. Erstsynchronisation mit leeren/unvollständigen Daten
  await s.fallAsync('C06-08', 'Erster Abruf mit leerem Plan und leerem Klassenbuch bucht keinen Erfolg', async () => {
    uhr('2026-11-25T12:00:00+01:00');
    const d = leereDaten();
    const vor = zustand(d);
    let text = ''; let paket: any;
    try { paket = await holen(machSitzung(weltMit([], [])).sitzung as any, () => {}, {}); } catch (e) { text = kuerze(e instanceof Error ? e.message : String(e), 160); }
    let uebernahme = '';
    if (paket) { try { geprueftUebernehmen(d, paket, OPT); } catch (e) { uebernahme = kuerze(e instanceof Error ? e.message : String(e), 160); } }
    return {
      ok: !!text || !!uebernahme || !d.einstellungen.untis?.vollAbgerufen,
      soll: 'Abbruch oder kein vollAbgerufen bei leerem Erstimport',
      ist: { holenFehler: text, uebernahmeFehler: uebernahme, kurse: d.kurse.length, schueler: d.schueler.length, vollAbgerufen: !!d.einstellungen.untis?.vollAbgerufen, unveraendert: zustand(d) === vor },
      auswirkung: !!d.einstellungen.untis?.vollAbgerufen ? 'Leerer Erstimport setzt vollAbgerufen und täuscht einen erfolgreichen Abgleich vor.' : undefined,
      minimal: 'Erster Abruf, Plan [], Klassenbuch [], keine Schüler -> Paket wird angenommen, vollAbgerufen gesetzt.'
    };
  });

  await s.fallAsync('C06-09', 'Erste Synchronisation mit gültigem Plan, aber ohne Schüler/Liste bucht keinen Erfolg', async () => {
    uhr('2026-11-25T12:00:00+01:00');
    const d = leereDaten();
    const r = await holeUndUebernimm(weltMit(PLAN, [], { schueler: [], bericht: () => null }), d, OPT);
    return {
      ok: !!r.holenFehler || !!r.uebernahmeFehler || !d.einstellungen.untis?.vollAbgerufen,
      soll: 'Abbruch oder kein vollAbgerufen bei leerer Schülerliste und fehlendem Bericht',
      ist: { holenFehler: r.holenFehler, uebernahmeFehler: r.uebernahmeFehler, kurse: d.kurse.length, schueler: d.schueler.length, vollAbgerufen: !!d.einstellungen.untis?.vollAbgerufen },
      auswirkung: r.uebernahmeFehler || r.holenFehler ? undefined : 'Kurse ohne Schüler werden als erfolgreicher Erstimport gebucht.',
      minimal: 'Plan gültig, getStudents [], Bericht null -> Paket mit 0 Schülern wird angenommen, vollAbgerufen gesetzt.'
    };
  });

  // 5. Gegenproben: Ferien, Blockwoche, Ausfall, Vertretung, Raumwechsel, Doppelsteckung, Abruffenster
  await s.fallAsync('C06-10', 'Ferien erzeugen keine Stunden oder Fehlzeiten', async () => {
    const { d } = await importiere(PLAN, []);
    const imFerien = (datum: string) => ['2026-10-12', '2026-10-13', '2026-10-14', '2026-10-15', '2026-10-16'].includes(datum);
    const stundenInFerien = d.kurse.flatMap((k: any) => k.untisStunden ?? []).filter((z: string) => imFerien(z.slice(0, 10)));
    const fehlInFerien = d.fehlzeiten.filter((f: any) => imFerien(f.datum));
    return {
      ok: stundenInFerien.length === 0 && fehlInFerien.length === 0,
      soll: 'keine WebUntis-Termine und keine Fehlzeiten in den Herbstferien',
      ist: { stundenInFerien: stundenInFerien.length, fehlInFerien: fehlInFerien.length, planInFerien: PLAN.filter((x) => imFerien(x.datum)).length }
    };
  });

  await s.fallAsync('C06-11', 'Blockwoche mit fünf aufeinanderfolgenden Stunden wird vollständig übernommen', async () => {
    const tage = ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06'];
    const plan: Stunde[] = tage.map((datum, i) => ({ datum, beginn: 800, ende: 1200, klasseId: 16, fachId: FACH_ENGLISCH, raum: 'R101' }));
    plan.push({ datum: '2026-11-09', beginn: 800, ende: 1200, klasseId: 16, fachId: FACH_ENGLISCH, raum: 'R101' });
    plan.push({ datum: '2026-11-16', beginn: 800, ende: 1200, klasseId: 16, fachId: FACH_ENGLISCH, raum: 'R101' });
    plan.push({ datum: '2026-11-23', beginn: 800, ende: 1200, klasseId: 16, fachId: FACH_ENGLISCH, raum: 'R101' });
    const { d, r } = await importiere(plan);
    const k = kursVon(d, 16, FACH_ENGLISCH);
    const termine = k?.untisStunden ?? [];
    const geplant = k ? stundenbasis(d, k, new Date()).geplant : null;
    const blockOk = tage.every((t) => termine.some((z: string) => z.startsWith(t)));
    return {
      ok: !r.holenFehler && !r.uebernahmeFehler && blockOk && termine.length === 8 && geplant === 40,
      soll: '8 Blockstunden (4 Zeitstunden = 5 UE je Stunde) vollständig, geplant = 40 Einheiten',
      ist: { fehler: r.holenFehler || r.uebernahmeFehler, termine: termine.length, blockTage: blockOk, geplant, erwarteteTermine: 8, erwarteteEinheiten: 40 }
    };
  });

  await s.fallAsync('C06-12', 'Ausgefallene Stunde zählt nicht als geplant/gehalten und steht in ausfaelle', async () => {
    const { d } = await importiere(PLAN, []);
    const k = kursVon(d, 16, FACH_ENGLISCH);
    const ausfall = PLAN.find((x) => x.klasseId === 16 && x.fachId === FACH_ENGLISCH && x.code === 'cancelled')!;
    const key = `${k.id}|${ausfall.datum}|${String(Math.floor(ausfall.beginn / 100)).padStart(2, '0')}:${String(ausfall.beginn % 100).padStart(2, '0')}`;
    const b = stundenbasis(d, k, new Date());
    const erwartetGeplant = geplantVon(16, FACH_ENGLISCH);
    const ok = (d.einstellungen.untis.ausfaelle as string[]).includes(key) && b.geplant === erwartetGeplant &&
      b.geplant === straenge(16, FACH_ENGLISCH).filter((x) => !x.code).length && k.stundenGehalten !== undefined;
    return {
      ok,
      soll: 'Ausfall in ausfaelle, nicht in geplant/gehalten, geplante Zahl entspricht nicht ausgefallenen Terminen',
      ist: { ausfallKeyVorhanden: (d.einstellungen.untis.ausfaelle as string[]).includes(key), geplant: b.geplant, erwartet: erwartetGeplant, gehalten: b.gehalten, stundenGehalten: k.stundenGehalten, ausfaelle: (d.einstellungen.untis.ausfaelle as string[]).length }
    };
  });

  await s.fallAsync('C06-13', 'Vertretung durch eine andere Lehrkraft ist frei und kein gehaltener Unterricht', async () => {
    const vertretung: Stunde = { datum: '2027-01-25', beginn: 800, ende: 845, klasseId: 16, fachId: FACH_ENGLISCH, raum: 'R101', lehrer: [99], orgLehrer: 77 };
    const plan = [...straenge(16, FACH_ENGLISCH).filter((x) => x.datum !== '2027-01-25'), vertretung];
    const { d, r } = await importiere(plan);
    const k = kursVon(d, 16, FACH_ENGLISCH);
    const key = `${k.id}|2027-01-25|08:00`;
    const tag = (d.einstellungen.untis.tage ?? []).find((t: any) => t.datum === '2027-01-25' && t.beginn === '08:00');
    const b = stundenbasis(d, k, new Date());
    return {
      ok: !r.holenFehler && (d.einstellungen.untis.ausfaelle as string[]).includes(key) && !!tag?.abgegeben && !tag?.vertretung && b.geplant === geplantVon(16, FACH_ENGLISCH) - 1,
      soll: 'Vertretung als Ausfall/abgegeben erkannt, nicht als geplante/gehaltene Stunde gezählt',
      ist: { fehler: r.holenFehler || r.uebernahmeFehler, inAusfaellen: (d.einstellungen.untis.ausfaelle as string[]).includes(key), tag: tag ? { ausfall: !!tag.ausfall, abgegeben: !!tag.abgegeben, vertretung: !!tag.vertretung } : null, geplant: b.geplant, erwartet: geplantVon(16, FACH_ENGLISCH) - 1 }
    };
  });

  await s.fallAsync('C06-14', 'Raumwechsel wird tagesgenau und im Wochenmuster übernommen', async () => {
    const tageRaum = ['2027-01-22', '2027-01-25', '2027-01-26', '2027-01-27', '2027-01-28'];
    const plan: Stunde[] = tageRaum.map((datum, i) => ({ datum, beginn: 800, ende: 845, klasseId: 16, fachId: FACH_ENGLISCH, raum: i < 3 ? 'R101' : 'R202' }));
    const { d, r } = await importiere(plan);
    const k = kursVon(d, 16, FACH_ENGLISCH);
    const raeume = new Set((d.einstellungen.untis.tage ?? []).filter((t: any) => t.kursId === k.id).map((t: any) => t.raum));
    return {
      ok: !r.holenFehler && raeume.has('R101') && raeume.has('R202') && k.raum === 'R101',
      soll: 'tagesgenaue Räume R101 und R202 vorhanden, häufigster Raum R101 im Kurs',
      ist: { fehler: r.holenFehler || r.uebernahmeFehler, raeume: [...raeume], kursRaum: k.raum, termine: k.untisStunden?.length ?? 0 }
    };
  });

  await s.fallAsync('C06-15', 'Doppelsteckung zweier Klassen wird als gemeinsamer Kurs mit beiden Listen geführt', async () => {
    const tage = ['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23'];
    const plan: Stunde[] = tage.map((datum) => ({ datum, beginn: 800, ende: 845, klasseId: 16, klassen: [16, 17], fachId: FACH_ENGLISCH, raum: 'R101' }));
    const { d, r } = await importiere(plan);
    const kombi = d.kurse.find((k: any) => k.untis && (k.untis.klassen?.includes(16) && k.untis.klassen?.includes(17)) && k.untis.fachId === FACH_ENGLISCH);
    const rosterIds = (kombi?.schueler ?? []).map((id: string) => d.schueler.find((x: any) => x.id === id)?.untisId).filter((x: any) => x !== undefined).sort((a: number, b: number) => a - b);
    const erwartet = [...eigeneRosterIds(schule, { ...HJ, eigeneKlassen: [16] }), ...eigeneRosterIds(schule, { ...HJ, eigeneKlassen: [17] })].sort((a, b) => a - b);
    const ok = !r.holenFehler && !!kombi && JSON.stringify(kombi.untis.klassen) === JSON.stringify([16, 17]) && JSON.stringify(rosterIds) === JSON.stringify(erwartet) && (kombi.untisStunden?.length ?? 0) === 4;
    return {
      ok,
      soll: 'gemeinsamer Kurs 16+17-10 mit Schülern beider Klassen und 4 Terminen',
      ist: { fehler: r.holenFehler || r.uebernahmeFehler, kursId: kombi?.id ?? null, klassen: kombi?.untis?.klassen ?? null, roster: rosterIds.length, erwartet: erwartet.length, termine: kombi?.untisStunden?.length ?? 0 }
    };
  });

  await s.fallAsync('C06-16', 'Unterricht außerhalb des Abruffensters bleibt in Terminen und geplanten Stunden', async () => {
    const { d } = await importiere(PLAN, []);
    const k = kursVon(d, 16, FACH_ENGLISCH);
    const tageVon = d.einstellungen.untis?.tageVon;
    const aeltereTage = (k.untisStunden ?? []).filter((z: string) => z.slice(0, 10) < (tageVon ?? ''));
    const b = stundenbasis(d, k, new Date());
    const ok = !!tageVon && tageVon === '2027-01-22' && aeltereTage.length > 0 &&
      (d.einstellungen.untis.tage ?? []).every((t: any) => t.datum >= tageVon!) && b.geplant === geplantVon(16, FACH_ENGLISCH);
    return {
      ok,
      soll: 'Tagesfenster ab 2027-01-22, ältere Termine bleiben in untisStunden und zählen in geplant',
      ist: { tageVon, tageBis: d.einstellungen.untis?.tageBis, aeltereTermine: aeltereTage.length, tagesEintraege: (d.einstellungen.untis.tage ?? []).length, geplant: b.geplant, erwartet: geplantVon(16, FACH_ENGLISCH) }
    };
  });

  // 6. Technischer Fehlschlag ersetzt keinen gültigen Stand
  await s.fallAsync('C06-17', 'Technischer Fehlschlag beim Abruf ersetzt letzten Erfolg nicht', async () => {
    const vor = zustand(basis.d);
    const r = await holeUndUebernimm(weltMit(PLAN, [], { fehler: { methode: 'getStudents', ab: 1 } }), basis.d, OPT);
    const ok = !!r.holenFehler && zustand(basis.d) === vor &&
      basis.d.einstellungen.untis?.abgerufen === new Date().toISOString() &&
      basis.d.einstellungen.untis?.vollAbgerufen === new Date().toISOString();
    return {
      ok,
      soll: 'Fehlschlag lässt Daten, Plan und letzte erfolgreiche Abrufzeit unverändert',
      ist: { holenFehler: r.holenFehler, unveraendert: zustand(basis.d) === vor, abgerufen: basis.d.einstellungen.untis?.abgerufen, vollAbgerufen: basis.d.einstellungen.untis?.vollAbgerufen }
    };
  });
}
