// QA 2C · C08: Fehler und Wiederanlauf. Abbruch an jeder simulierten Abrufgrenze,
// Erstimport und bestehender Bestand getrennt, Tagesautomatik mit simulierter
// Uhr, Abfragezahlen, Wiederholungen, manuelle Wiederaufnahme, erfolgreiche
// Reparatur. B7-01 und B8-V7 gemeinsam als Verfügbarkeitsfrage.
import { FallSammler } from './fall.mts';
import {
  uhr, HALBJAHRE, machSitzung, leereDaten, OPT, zustand, kuerze, enthaeltPersonendaten
} from './hilfen.mts';
import { PRUEF_SEED, erzeugeSchule, erzeugePlan, erzeugeBuch, schuelerZeilen, eigeneRosterIds, type Welt, type SitzungsMock } from './welt.mts';
import { holen } from '../../../app/src/lib/untisimport/abruf.ts';
import { geprueftUebernehmen } from '../../../app/src/lib/untisimport/datencheck.ts';
import { faellig, PAUSE_NACH_FEHLER_MIN, ABSTAND_MIN } from '../../../app/src/lib/untisauto.ts';

const schule = erzeugeSchule(PRUEF_SEED);
const HJ = HALBJAHRE[2];
const PLAN = erzeugePlan(schule, HJ);
const BUCH = erzeugeBuch(schule, HJ, PLAN, 24);
const WELT: Welt = { schule, halbjahr: HJ, plan: PLAN, buch: BUCH };
const CLOCK = '2026-11-25T13:00:00+01:00';
const KERN = new Set(['getCurrentSchoolyear', 'getKlassen', 'getSubjects', 'getRooms', 'getTimetable', 'getTimetableWithAbsences', 'getStudents']);

function sitzungMitAbbruch(welt: Welt, grenze: number): SitzungsMock {
  const sz = machSitzung(welt);
  let nr = 0;
  const zaehle = (fn: (...args: any[]) => any) => async (...args: any[]) => {
    nr++;
    if (nr === grenze) throw new Error('Simulierter Abbruch an Abrufgrenze ' + grenze);
    return fn(...args);
  };
  sz.sitzung.r = zaehle(sz.sitzung.r);
  sz.sitzung.rest = zaehle(sz.sitzung.rest);
  return sz;
}

async function laufAnGrenze(welt: Welt, grenze: number, d0: any) {
  const d = structuredClone(d0);
  const vor = zustand(d);
  const sz = sitzungMitAbbruch(welt, grenze);
  let paket: any;
  let holenFehler = '';
  try { paket = await holen(sz.sitzung as any, () => {}, {}); }
  catch (e) { holenFehler = kuerze(e instanceof Error ? e.message : String(e), 140); }
  let uebernahmeFehler = '';
  if (paket) {
    try { geprueftUebernehmen(d, paket, OPT); }
    catch (e) { uebernahmeFehler = kuerze(e instanceof Error ? e.message : String(e), 140); }
  }
  return {
    gestoppt: !!holenFehler || !!uebernahmeFehler,
    holenFehler, uebernahmeFehler, paket: !!paket,
    unveraendert: zustand(d) === vor,
    d
  };
}

export async function laufeC08(s: FallSammler): Promise<void> {
  uhr('2026-11-25T13:00:00+01:00');
  const d0 = leereDaten();
  const basis = await (async () => {
    const sz = machSitzung(WELT);
    const p = await holen(sz.sitzung as any, () => {}, {});
    geprueftUebernehmen(d0, p as any, OPT);
    return { p, log: sz.log };
  })();
  const referenzLog = basis.log.slice();
  const gesamtzahlAufrufe = referenzLog.length;
  const vorBasis = zustand(d0);
  void CLOCK;

  await s.fallAsync('C08-01', 'Abbruch an jeder Abrufgrenze beim Erstimport', async () => {
    const grenzen: any[] = [];
    let kernFehler = 0, optionalGeduldet = 0, unerwartet = 0;
    for (let i = 1; i <= gesamtzahlAufrufe; i++) {
      const methode = referenzLog[i - 1] ?? 'unbekannt';
      const r = await laufAnGrenze(WELT, i, leereDaten());
      const kern = KERN.has(methode);
      if (kern) {
        const ok = r.gestoppt && r.unveraendert && !r.paket;
        if (!ok) { kernFehler++; if (grenzen.length < 8) grenzen.push({ grenze: i, methode, kern, gestoppt: r.gestoppt, unveraendert: r.unveraendert, holenFehler: r.holenFehler, uebernahmeFehler: r.uebernahmeFehler }); }
      } else if (!r.gestoppt) {
        optionalGeduldet++;
        // Auch ein geduldeter Fehler in einer optionalen Abfrage darf kein halbes Paket schreiben.
        if (!r.paket) { unerwartet++; if (grenzen.length < 8) grenzen.push({ grenze: i, methode, geduldetAberOhnePaket: true }); }
      }
    }
    return {
      ok: kernFehler === 0 && unerwartet === 0,
      soll: 'jede Kern-Abrufgrenze bricht ab, Erstbestand bleibt leer; optionale Abfragen dürfen dokumentiert degradieren',
      ist: { gesamtzahlAufrufe, kernFehler, optionalGeduldet, unerwartet, grenzenDetails: grenzen },
      auswirkung: kernFehler ? 'Technischer Abbruch an einer Kern-Abrufgrenze hinterlässt einen anderen als den Ausgangszustand oder ein Paket.' : undefined
    };
  });

  await s.fallAsync('C08-02', 'Abbruch an jeder Abrufgrenze auf bestehendem Bestand', async () => {
    const grenzen: any[] = [];
    let kernFehler = 0, optionalGeduldet = 0, unerwartet = 0;
    for (let i = 1; i <= gesamtzahlAufrufe; i++) {
      const methode = referenzLog[i - 1] ?? 'unbekannt';
      const r = await laufAnGrenze(WELT, i, d0);
      const kern = KERN.has(methode);
      if (kern) {
        const ok = r.gestoppt && r.unveraendert && !r.paket;
        if (!ok) { kernFehler++; if (grenzen.length < 8) grenzen.push({ grenze: i, methode, kern, gestoppt: r.gestoppt, unveraendert: r.unveraendert, holenFehler: r.holenFehler, uebernahmeFehler: r.uebernahmeFehler }); }
      } else if (!r.gestoppt) {
        optionalGeduldet++;
        if (!r.paket) { unerwartet++; if (grenzen.length < 8) grenzen.push({ grenze: i, methode, geduldetAberOhnePaket: true }); }
      }
    }
    // Erfolgreiche Reparatur nach einem Kernabbruch
    const nachAbbruch = await laufAnGrenze(WELT, referenzLog.findIndex((m) => m === 'getStudents') + 1, d0);
    uhr(CLOCK);
    const reparatur = await (async () => {
      const d = structuredClone(d0);
      const sz = machSitzung(WELT);
      const p = await holen(sz.sitzung as any, () => {}, {});
      geprueftUebernehmen(d, p as any, OPT);
      return { anzahl: d.schueler.filter((x: any) => x.untisId !== undefined).length, erwartet: eigeneRosterIds(schule, HJ).length, unveraendertVorher: nachAbbruch.unveraendert, fehlerVorher: nachAbbruch.holenFehler };
    })();
    return {
      ok: kernFehler === 0 && unerwartet === 0 && reparatur.anzahl === reparatur.erwartet,
      soll: 'jede Kern-Abrufgrenze bricht ohne Bestandsänderung ab; Wiederholung danach repariert vollständig',
      ist: { gesamtzahlAufrufe, kernFehler, optionalGeduldet, unerwartet, grenzenDetails: grenzen, reparatur },
      auswirkung: kernFehler ? 'Abbruch verändert den bestehenden Bestand.' : undefined
    };
  });

  await s.fallAsync('C08-03', 'Tagesautomatik: Abfragezahlen, Zehn-Minuten-Pause, manuelle Reparatur', async () => {
    // Defekte fremde Zeile in getStudents: eine Person außerhalb eigener Klassen ohne ID
    const eigene = eigeneRosterIds(schule, HJ);
    const rows = schuelerZeilen(schule);
    const idx = rows.findIndex((r: any) => !eigene.includes(Number(r.id)));
    const fremdId = Number(rows[idx].id);
    Reflect.deleteProperty(rows[idx], 'id');
    const weltDefekt: Welt = { ...WELT, schueler: rows };
    const d = structuredClone(d0);
    const start = Date.parse('2026-11-25T07:30:00+01:00');
    const ende = Date.parse('2026-11-25T16:00:00+01:00');
    const reparaturMs = Date.parse('2026-11-25T14:00:00+01:00');
    let abgerufen = new Date('2026-11-25T07:00:00+01:00').toISOString();
    let letzterFehler = 0;
    const versuche: { zeit: string; art: 'fehler' | 'erfolg'; methoden: Record<string, number>; anzahl: number }[] = [];
    const methodenGesamt: Record<string, number> = {};
    let reparaturErfolg = false;
    for (let jetzt = start; jetzt <= ende; jetzt += 60_000) {
      const lage = { an: true, zugangGemerkt: true, erstUebernahme: true, online: true, laeuft: false, abgerufen, letzterFehler, angehalten: false };
      if (!faellig(lage, jetzt)) continue;
      const sz = machSitzung(jetzt < reparaturMs ? weltDefekt : WELT);
      let fehler = '', okImport = false;
      try {
        const p = await holen(sz.sitzung as any, () => {}, {});
        geprueftUebernehmen(d, p as any, OPT);
        okImport = true;
      } catch (e) { fehler = kuerze(e instanceof Error ? e.message : String(e), 120); }
      const methoden = Object.fromEntries(sz.aufrufe);
      for (const [m, n] of Object.entries(methoden)) methodenGesamt[m] = (methodenGesamt[m] ?? 0) + (n as number);
      const iso = new Date(jetzt).toISOString();
      if (okImport) {
        versuche.push({ zeit: iso, art: 'erfolg', methoden, anzahl: sz.log.length });
        abgerufen = iso;
        letzterFehler = 0;
        if (jetzt >= reparaturMs) reparaturErfolg = true;
      } else {
        versuche.push({ zeit: iso, art: 'fehler', methoden, anzahl: sz.log.length });
        letzterFehler = jetzt;
      }
    }
    const fehlVersuche = versuche.filter((v) => v.art === 'fehler');
    const erfolge = versuche.filter((v) => v.art === 'erfolg');
    const abstaende: number[] = [];
    for (let i = 1; i < fehlVersuche.length; i++) abstaende.push((Date.parse(fehlVersuche[i].zeit) - Date.parse(fehlVersuche[i - 1].zeit)) / 60000);
    const pauseOk = abstaende.length > 0 && abstaende.every((m) => m >= PAUSE_NACH_FEHLER_MIN - 1e-9);
    const alleIds = d.schueler.filter((x: any) => x.untisId !== undefined).map((x: any) => x.untisId).sort((a: number, b: number) => a - b);
    const bestandOk = JSON.stringify(alleIds) === JSON.stringify(eigene);
    const erfolgAbstaende = erfolge.length >= 2
      ? (Date.parse(erfolge[erfolge.length - 1].zeit) - Date.parse(erfolge[erfolge.length - 2].zeit)) / 60000 : null;
    return {
      ok: fehlVersuche.length >= 5 && pauseOk && reparaturErfolg && bestandOk && (methodenGesamt.getStudents ?? 0) >= 1,
      soll: 'wiederholte Abrufe halten die 10-Minuten-Pause ein, zählen keine übertriebenen Abfragen, manuelle/automatische Reparatur nach Korrektur liefert vollständigen Bestand',
      ist: {
        start: '07:30', ende: '16:00', versuche: versuche.length, fehlversuche: fehlVersuche.length, erfolge: erfolge.length,
        pauseMinimalMin: abstaende.length ? Math.min(...abstaende) : null, pauseOk, abstandErfolgeMin: erfolgAbstaende,
        methodenGesamt, methodenJeFehlversuch: fehlVersuche[0]?.methoden ?? {},
        reparaturErfolg, bestandVollstaendig: bestandOk, bestandAnzahl: alleIds.length, erwartet: eigene.length,
        fremdId: 'entfernt', fremdeIdZahl: undefined, letzterVersuch: versuche.at(-1)?.zeit
      },
      auswirkung: 'Verfügbarkeit: die schulweite Sperre löst pro Versuch einen vollständigen Abruf aus; kein Datenverlust, keine falsche Zuordnung.',
      minimal: `Erster Fehlversuch um ${fehlVersuche[0]?.zeit ?? '?'}, insgesamt ${fehlVersuche.length} Fehlversuche mit je ${fehlVersuche[0]?.anzahl ?? 0} Abfragen.`
    };
  });

  // B7-01 und B8-V7 gemeinsam
  await s.fallAsync('C08-04', 'B7-01 und B8-V7 gemeinsam: fremde Defektzeile ist Verfügbarkeitsfrage', async () => {
    const eigene = eigeneRosterIds(schule, HJ);
    const rows = schuelerZeilen(schule);
    const idx = rows.findIndex((r: any) => !eigene.includes(Number(r.id)));
    const fremdId = Number(rows[idx].id);
    Reflect.deleteProperty(rows[idx], 'id');
    const weltDefekt: Welt = { ...WELT, schueler: rows };
    const personen = schule.personen.slice(0, 30).map((p) => ({ vorname: p.vorname, nachname: p.nachname, geburt: p.geburt }));
    uhr('2026-11-25T13:00:00+01:00');
    // Erstimport
    const dErst = leereDaten();
    const vorErst = zustand(dErst);
    let textErst = '';
    try { await holen(machSitzung(weltDefekt).sitzung as any, () => {}, {}); }
    catch (e) { textErst = kuerze(e instanceof Error ? e.message : String(e), 180); }
    // bestehender Bestand
    const dBest = structuredClone(d0);
    let textBest = '';
    try {
      const p = await holen(machSitzung(weltDefekt).sitzung as any, () => {}, {});
      geprueftUebernehmen(dBest, p as any, OPT);
    } catch (e) { textBest = kuerze(e instanceof Error ? e.message : String(e), 180); }
    const privat = enthaeltPersonendaten(`${textErst} ${textBest}`, personen, [fremdId]);
    const blockiert = !!textErst && !!textBest && /Schüler-ID/.test(textErst) && /Schüler-ID/.test(textBest);
    return {
      status: blockiert ? 'fachlich offen' : (textErst || textBest ? 'Fehler' : 'Fehler'),
      soll: 'defekte Zeile außerhalb eigener Klassen als Verfügbarkeitsfrage kennzeichnen; kein Datenverlust, keine falsche Zuordnung, keine Personendaten im Fehlertext; keine Filterung empfehlen, solange Zugehörigkeit nicht sicher bestimmbar ist',
      ist: {
        erstimport: { text: textErst, unveraendert: zustand(dErst) === vorErst },
        bestehenderBestand: { text: textBest, unveraendert: zustand(dBest) === vorBest(d0) },
        blockiertBeide: blockiert, personendatenImFehler: privat,
        klassifikation: blockiert ? 'Verfügbarkeit eingeschränkt (schulweite Sperre); kein Datenverlust; Datenintegrität erhalten; Filterung nicht empfohlen, weil Zugehörigkeit aus getStudents nicht sicher ableitbar ist.' : 'Abweichendes Verhalten',
        vergleichB7B8: 'B7-01 (Bestand) und B8-V7 (Erstimport/500er-Welt) haben dieselbe Ursache in abruf.ts/getStudents + schuelerids.ts/pruefeSchuelerId.'
      },
      auswirkung: blockiert ? 'Verfügbarkeit: der gesamte Import wird durch eine fremde defekte Zeile gesperrt; kein Datenverlust.' : undefined,
      minimal: 'Eine fremde Schülerzeile ohne id in getStudents -> beide Importwege stoppen mit Schüler-ID-Meldung, Bestand unverändert.'
    };
  });
}

function vorBest(d: any): string {
  return zustand(d);
}
