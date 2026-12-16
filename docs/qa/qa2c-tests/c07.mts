// QA 2C · C07: Reihenfolge und überholende Abrufe. Zwei und drei parallele
// Abrufe mit kontrolliert auflösbaren Promises, alle sechs Abschlussreihenfolgen,
// manuell/automatisch, kurz/voll, gleiche Zeitstempel, Uhrabweichung und lokaler
// Eingriff zwischen Abruf und Übernahme. Datenstand, Abrufstart und Abschluss
// werden getrennt ausgewiesen; jeder Rückschritt nennt das betroffene Feld.
import { FallSammler } from './fall.mts';
import {
  uhr, kleinWelt, kleineBuch, leereDaten, OPT, machSitzung, holeUndUebernimm,
  lokalSpurSetzen, zustand, fehlerText, kuerze
} from './hilfen.mts';
import type { Welt, BuchZeile } from './welt.mts';
import { holen } from '../../../app/src/lib/untisimport/abruf.ts';
import { geprueftUebernehmen } from '../../../app/src/lib/untisimport/datencheck.ts';
import { minimalC07 } from './c07-minimal.mts';

type Art = 'offen' | 'E' | 'UE';
const ZIEL_BUCH = kleineBuch(8)[0];
const ZIEL = { datum: ZIEL_BUCH.datum, beginn: `${String(Math.floor(ZIEL_BUCH.beginn / 100)).padStart(2, '0')}:${String(ZIEL_BUCH.beginn % 100).padStart(2, '0')}` };
const BASIS_CLOCK = '2026-11-13T13:00:00+01:00';

function weltMitArt(art: Art): Welt {
  const buch = kleineBuch(8).map((z, i): BuchZeile => i === 0 ? { ...z, art } : z);
  return kleinWelt({ buch });
}

function tor() {
  let resolve: () => void = () => {};
  const promise = new Promise<void>((r) => { resolve = r; });
  return { promise, resolve };
}

function starteHolen(welt: Welt, clock: string, gate: Promise<void>, hOpt: any = {}) {
  uhr(clock);
  const sz = machSitzung(welt);
  const original = sz.sitzung.r;
  sz.sitzung.r = async (m: string, p: any = {}) => {
    const res = await original(m, p);
    if (m === 'getStudents') await gate;
    return res;
  };
  const promise = holen(sz.sitzung as any, () => {}, hOpt);
  return { promise, promiseSafe: promise.catch((e) => { throw e; }) };
}

async function holeEinfach(welt: Welt, clock: string, hOpt: any = {}) {
  uhr(clock);
  return holen(machSitzung(welt).sitzung as any, () => {}, hOpt);
}

function statusZiel(d: any): string | undefined {
  const s = d.schueler.find((x: any) => x.untisId === 1001);
  const f = d.fehlzeiten.find((x: any) => x.quelle === 'untis' && x.schuelerId === s?.id && x.datum === ZIEL.datum && x.beginn === ZIEL.beginn);
  return f?.status;
}

function uebernimm(d: any, paket: any, opt: any = OPT, fragen?: (t: string) => boolean): string {
  try { geprueftUebernehmen(d, structuredClone(paket), opt, fragen); return ''; }
  catch (e) { return fehlerText(e); }
}

export async function laufeC07(s: FallSammler): Promise<void> {
  uhr(BASIS_CLOCK);
  const basisD = leereDaten();
  const r0 = await holeUndUebernimm(kleinWelt(), basisD, OPT);
  if (r0.holenFehler || r0.uebernahmeFehler) throw new Error('C07-Baseline: ' + (r0.holenFehler || r0.uebernahmeFehler));
  const basisStatus = statusZiel(basisD);

  // 1. Zwei parallele Abrufe in umgekehrter Abschlussreihenfolge
  await s.fallAsync('C07-01', 'Zwei parallele Abrufe: neuerer Datenstand geht bei umgekehrtem Abschluss verloren', async () => {
    const tA = tor(); const tB = tor();
    const a = starteHolen(weltMitArt('offen'), '2026-11-13T12:00:00+01:00', tA.promise);
    const b = starteHolen(weltMitArt('UE'), '2026-11-13T12:10:00+01:00', tB.promise);
    // Abschluss: neu (B) zuerst, alt (A) danach
    tB.resolve(); const pNeu = await b.promise;
    tA.resolve(); const pAlt = await a.promise;
    const meta = [
      { id: 'alt', datenstand: 'offen', abrufStart: '12:00', abschluss: 2 },
      { id: 'neu', datenstand: 'UE', abrufStart: '12:10', abschluss: 1 }
    ];
    const dFalsch = structuredClone(basisD);
    uhr('2026-11-13T13:00:00+01:00'); uebernimm(dFalsch, pNeu);
    uhr('2026-11-13T13:01:00+01:00'); uebernimm(dFalsch, pAlt);
    const statusFalsch = statusZiel(dFalsch);
    const dRichtig = structuredClone(basisD);
    uhr('2026-11-13T13:00:00+01:00'); uebernimm(dRichtig, pAlt);
    uhr('2026-11-13T13:01:00+01:00'); uebernimm(dRichtig, pNeu);
    const statusRichtig = statusZiel(dRichtig);
    const ok = statusFalsch === 'UE' && statusRichtig === 'UE';
    return {
      ok,
      soll: 'Der fachlich neuere Datenstand (UE) bleibt auch bei umgekehrter Abschlussreihenfolge erhalten; Gegenprobe richtige Reihenfolge bleibt UE',
      ist: { basisStatus, meta, statusNachUmgekehrterReihenfolge: statusFalsch, statusNachRichtigerReihenfolge: statusRichtig, betroffenesFeld: 'fehlzeiten[schueler 1001, ' + ZIEL.datum + ' ' + ZIEL.beginn + '].status' },
      auswirkung: ok ? undefined : 'Ein verspätet eintreffendes älteres Paket überschreibt den neueren Fehlzeitenstatus; Paket trägt keinen Datenstand und keinen Zeitstempel.',
      minimal: `alt(offen, Start 12:00) nach neu(UE, Start 12:10) angewendet -> Status ${statusFalsch} statt UE`
    };
  });

  // 2. Drei parallele Abrufe, alle sechs Abschlussreihenfolgen
  await s.fallAsync('C07-02', 'Drei parallele Abrufe: alle sechs Abschlussreihenfolgen', async () => {
    const perms = [
      ['alt', 'mid', 'neu'], ['alt', 'neu', 'mid'], ['mid', 'alt', 'neu'],
      ['mid', 'neu', 'alt'], ['neu', 'alt', 'mid'], ['neu', 'mid', 'alt']
    ] as const;
    const ergebnisse: any[] = [];
    for (const perm of perms) {
      const welten: Record<string, Welt> = { alt: weltMitArt('offen'), mid: weltMitArt('E'), neu: weltMitArt('UE') };
      const startZeit: Record<string, string> = { alt: '2026-11-13T12:00:00+01:00', mid: '2026-11-13T12:05:00+01:00', neu: '2026-11-13T12:10:00+01:00' };
      const tore: Record<string, ReturnType<typeof tor>> = { alt: tor(), mid: tor(), neu: tor() };
      const laeufe: Record<string, ReturnType<typeof starteHolen>> = {
        alt: starteHolen(welten.alt, startZeit.alt, tore.alt.promise),
        mid: starteHolen(welten.mid, startZeit.mid, tore.mid.promise),
        neu: starteHolen(welten.neu, startZeit.neu, tore.neu.promise)
      };
      const pakete: Record<string, any> = {};
      for (const id of perm) {
        tore[id].resolve();
        pakete[id] = await laeufe[id].promise;
      }
      const d = structuredClone(basisD);
      let minute = 0;
      const meta: any[] = [];
      for (const id of perm) {
        uhr(`2026-11-13T13:${String(minute).padStart(2, '0')}:00+01:00`);
        const f = uebernimm(d, pakete[id]);
        meta.push({ id, datenstand: id === 'alt' ? 'offen' : id === 'mid' ? 'E' : 'UE', abrufStart: startZeit[id].slice(11, 16), abschlussReihenfolge: minute + 1, abschlussZeit: '13:' + String(minute).padStart(2, '0'), fehler: kuerze(f, 80) });
        minute++;
      }
      ergebnisse.push({ reihenfolge: perm.join(' > '), meta, status: statusZiel(d) });
    }
    const fehler = ergebnisse.filter((e) => e.status !== 'UE');
    return {
      ok: fehler.length === 0,
      soll: 'In allen sechs Abschlussreihenfolgen bleibt der fachlich neueste Datenstand (UE) erhalten',
      ist: {
        reihenfolgen: ergebnisse.length, korrekt: ergebnisse.length - fehler.length, fehlerhaft: fehler.length,
        betroffen: ergebnisse.filter((e) => e.status !== 'UE').map((e) => ({ reihenfolge: e.reihenfolge, status: e.status, meta: e.meta })),
        feld: 'fehlzeiten[1001,' + ZIEL.datum + '].status'
      },
      auswirkung: 'Der zuletzt abgeschlossene Abruf gewinnt unabhängig vom Datenstand; 4 von 6 Reihenfolgen setzen einen neueren Status zurück.',
      minimal: ergebnisse.filter((e) => e.status !== 'UE').slice(0, 1).map((e) => `${e.reihenfolge}: ${e.status} statt UE`)
    };
  });

  // 3. Manuell und automatisch
  await s.fallAsync('C07-03', 'Manuell und automatisch: gleicher Rückschritt bei verspätetem Paket', async () => {
    const pAlt = await holeEinfach(weltMitArt('offen'), '2026-11-13T12:00:00+01:00');
    const pNeu = await holeEinfach(weltMitArt('UE'), '2026-11-13T12:10:00+01:00');
    const dAuto = structuredClone(basisD);
    uhr(BASIS_CLOCK); uebernimm(dAuto, pNeu);
    uebernimm(dAuto, pAlt);
    const dManuell = structuredClone(basisD);
    uhr(BASIS_CLOCK); uebernimm(dManuell, pNeu);
    const fehlerManuell = uebernimm(dManuell, pAlt, OPT, () => true);
    const ok = statusZiel(dAuto) === 'UE' && statusZiel(dManuell) === 'UE';
    return {
      ok,
      soll: 'Beide Wege (automatisch und manuell bestätigt) behalten den neueren Stand',
      ist: { automatisch: statusZiel(dAuto), manuellBestaetigt: statusZiel(dManuell), manuellFehler: kuerze(fehlerManuell, 100), feld: 'fehlzeiten[1001,' + ZIEL.datum + '].status' },
      auswirkung: ok ? undefined : 'Auch der manuelle Weg bestätigt kein Warnsignal; beide Wege übernehmen das ältere Paket still.'
    };
  });

  // 4. Kurz und voll in beiden Reihenfolgen
  await s.fallAsync('C07-04', 'Kurz- und Vollabgleich: veralteter Vollabgleich überschreibt neuere Korrektur im Kurzfenster', async () => {
    const pVollAlt = await holeEinfach(weltMitArt('offen'), '2026-11-13T12:00:00+01:00');
    const pKurzNeu = await holeEinfach(weltMitArt('UE'), '2026-11-13T12:10:00+01:00', { ab: '2026-09-01' });
    const d = structuredClone(basisD);
    uhr('2026-11-13T13:00:00+01:00');
    uebernimm(d, pKurzNeu);
    const zwischen = { status: statusZiel(d), kurzFlag: pKurzNeu.klassenbuchAb ?? null };
    uhr('2026-11-13T13:01:00+01:00');
    uebernimm(d, pVollAlt);
    const nach = { status: statusZiel(d), kurzFlagImStand: d.einstellungen.untis?.klassenbuchAb ?? null };
    const d2 = structuredClone(basisD);
    uhr('2026-11-13T13:00:00+01:00'); uebernimm(d2, pVollAlt);
    uhr('2026-11-13T13:01:00+01:00'); uebernimm(d2, pKurzNeu);
    const ok = nach.status === 'UE' && statusZiel(d2) === 'UE';
    return {
      ok,
      soll: 'Der ältere Vollabgleich überschreibt die neuere Korrektur im Kurzfenster nicht; Gegenprobe Voll alt -> Kurz neu bleibt UE',
      ist: { zwischen, nach, gegenprobeStatus: statusZiel(d2), kurzFlagVoll: pVollAlt.klassenbuchAb ?? null, kurzFlagKurz: pKurzNeu.klassenbuchAb ?? null, feld: 'fehlzeiten[1001,' + ZIEL.datum + '].status' },
      auswirkung: ok ? undefined : 'Ein veralteter Vollabgleich setzt den im Kurzabgleich korrigierten Status (UE) auf offen zurück.',
      minimal: 'Kurz neu (UE) anwenden, danach Voll alt (offen, ohne klassenbuchAb) -> Status offen.'
    };
  });

  // 5. Gleiche Zeitstempel
  await s.fallAsync('C07-05', 'Gleiche Zeitstempel: verspätetes Paket mit gleichem Startzeitpunkt setzt Status zurück', async () => {
    const pAlt = await holeEinfach(weltMitArt('offen'), '2026-11-13T12:00:00+01:00');
    const pNeu = await holeEinfach(weltMitArt('UE'), '2026-11-13T12:00:00+01:00');
    const d = structuredClone(basisD);
    uhr(BASIS_CLOCK); uebernimm(d, pNeu);
    uebernimm(d, pAlt);
    return {
      ok: statusZiel(d) === 'UE',
      soll: 'Auch bei gleichem Startzeitpunkt bleibt der fachlich neuere Stand erhalten oder es wird gestoppt',
      ist: { status: statusZiel(d), startAlt: '12:00', startNeu: '12:00', feld: 'fehlzeiten[1001,' + ZIEL.datum + '].status' },
      auswirkung: 'Gleiche Zeitstempel werden nicht als Konflikt erkannt; der zuletzt übernommene ältere Stand gewinnt.',
      minimal: 'Beide Pakete Start 12:00; neu (UE) dann alt (offen) angewendet -> offen.'
    };
  });

  // 6. Uhrabweichung
  await s.fallAsync('C07-06', 'Uhrabweichung: letzter Erfolg und Status gehen zeitlich zurück', async () => {
    const pAlt = await holeEinfach(weltMitArt('offen'), '2026-11-13T12:00:00+01:00');
    const pNeu = await holeEinfach(weltMitArt('UE'), '2026-11-13T13:00:00+01:00');
    const d = structuredClone(basisD);
    uhr('2026-11-13T13:00:00+01:00');
    uebernimm(d, pNeu);
    const vorAbgerufen = d.einstellungen.untis?.abgerufen;
    uhr('2026-11-13T12:00:00+01:00');
    uebernimm(d, pAlt);
    const nachAbgerufen = d.einstellungen.untis?.abgerufen;
    const rueckwaerts = Date.parse(nachAbgerufen) < Date.parse(vorAbgerufen);
    return {
      ok: statusZiel(d) === 'UE' && !rueckwaerts,
      soll: 'Status bleibt UE; abgerufen geht bei einer Uhr zurück nicht rückwärts',
      ist: { status: statusZiel(d), vorAbgerufen, nachAbgerufen, zeitRueckwaerts: rueckwaerts, feld: 'einstellungen.untis.abgerufen' },
      auswirkung: 'Eine rückwärts laufende oder versetzte Uhr lässt den Zeitstempel des letzten Erfolgs zurückgehen und öffnet alte Pakete.',
      minimal: 'Neu um 13:00 anwenden, alt um 12:00 anwenden -> abgerufen 12:00, Status offen.'
    };
  });

  // 7. Lokaler Eingriff zwischen Abruf und Übernahme
  await s.fallAsync('C07-07', 'Lokaler Eingriff zwischen Abruf und Übernahme bleibt erhalten', async () => {
    const d = structuredClone(basisD);
    const pNeu = await holeEinfach(weltMitArt('UE'), '2026-11-13T12:30:00+01:00');
    const spur = lokalSpurSetzen(d, 1001, 1);
    d.fehlzeiten.push({ id: 'lokal-zwischen', kursId: spur.kursId, schuelerId: spur.schuelerId, datum: '2026-12-01', stunden: 2, status: 'E' });
    uhr('2026-11-13T13:00:00+01:00');
    const fehler = uebernimm(d, pNeu);
    const notizDa = d.notizen.some((n: any) => n.id === spur.notizId && n.schuelerId === spur.schuelerId);
    const noteDa = d.kurse.some((k: any) => k.zellen?.[spur.zelle]?.wert === spur.wert);
    const manuellDa = d.fehlzeiten.some((f: any) => f.id === 'lokal-zwischen');
    return {
      ok: !fehler && statusZiel(d) === 'UE' && notizDa && noteDa && manuellDa && spur.notizId.length > 0,
      soll: 'Neuerer WebUntis-Status UE kommt an; lokale Note, Notiz und manuelle Fehlzeit dazwischen bleiben erhalten',
      ist: { fehler: kuerze(fehler, 120), status: statusZiel(d), notizDa, noteDa, manuellDa },
      gegenprobe: 'C05-19 manuelle Einträge bleiben bei normaler Übernahme erhalten'
    };
  });

  // 8. Zulässige neuere Korrekturen in beide Richtungen
  await s.fallAsync('C07-08', 'Zulässige neuere Korrekturen in beide Richtungen (E->UE und UE->E)', async () => {
    const pE = await holeEinfach(weltMitArt('E'), '2026-11-13T12:00:00+01:00');
    const pUE = await holeEinfach(weltMitArt('UE'), '2026-11-13T12:10:00+01:00');
    const d1 = structuredClone(basisD);
    uhr(BASIS_CLOCK); uebernimm(d1, pE);
    const vor1 = statusZiel(d1);
    uebernimm(d1, pUE);
    const nach1 = statusZiel(d1);
    const d2 = structuredClone(basisD);
    uhr(BASIS_CLOCK); uebernimm(d2, pUE);
    const vor2 = statusZiel(d2);
    uebernimm(d2, pE);
    const nach2 = statusZiel(d2);
    return {
      ok: vor1 === 'E' && nach1 === 'UE' && vor2 === 'UE' && nach2 === 'E',
      soll: 'Beide Korrekturrichtungen werden in richtiger Reihenfolge übernommen',
      ist: { verlauf1: `${vor1} -> ${nach1}`, verlauf2: `${vor2} -> ${nach2}` },
      gegenprobe: 'umgekehrte Reihenfolge wird in C07-01 bis C07-06 geprüft'
    };
  });

  // 9. Reproduzierbarer minimaler Test für die nächste Korrektur (eigene Datei c07-minimal.mts)
  await s.fallAsync('C07-09', 'Minimaler Regressionstest für die nächste Korrektur (c07-minimal.mts)', async () => {
    const r = await minimalC07();
    return {
      ok: r.ok,
      soll: r.soll,
      ist: r.ist,
      auswirkung: r.ok ? undefined : 'Älteres Paket setzt neueren Fehlzeitenstatus zurück; der minimale Test ist einzeln reproduzierbar und bleibt bis zur Korrektur rot.',
      minimal: r.minimal
    };
  });

  // 10. Welche Zeit-/Versionsinformation trägt das Paket? (Entscheidungsgrundlage fehlt)
  await s.fallAsync('C07-10', 'Paket trägt keine Zeit- oder Versionsinformation für die Reihenfolgeentscheidung', async () => {
    const p: any = await holeEinfach(weltMitArt('UE'), '2026-11-13T12:10:00+01:00');
    const felder = Object.keys(p).sort();
    const kandidaten = ['abrufStart', 'abrufEnde', 'abgerufen', 'zeitstempel', 'erstellt', 'datenstand', 'version', 'revision', 'stand', 'sequenz', 'paketId', 'requestId', 'startTime', 'endTime'];
    const gefunden = kandidaten.filter((k) => k in p);
    return {
      ok: gefunden.length > 0,
      soll: 'Das Paket enthält mindestens eine belastbare Zeit- oder Versionsangabe (Abrufstart/-ende, Datenstand, Sequenz/Paket-ID), damit eine Übernahme älterer Pakete entschieden werden kann',
      ist: {
        gefunden,
        fehlend: kandidaten.filter((k) => !(k in p)),
        vorhandeneFelder: felder,
        vorhandenAberKeinEntscheidungswert: {
          von: p.von ?? null, bis: p.bis ?? null, klassenbuchAb: p.klassenbuchAb ?? null,
          tageVon: p.tageVon ?? null, tageBis: p.tageBis ?? null, kuerzel: p.kuerzel ?? null,
          prueftage: p.prueftage ?? null
        },
        lokalerZeitpunkt: 'd.einstellungen.untis.abgerufen wird erst bei der Übernahme auf die lokale Uhrzeit gesetzt, nicht beim Abruf erfasst.'
      },
      auswirkung: 'Ohne Abrufzeitpunkt, Paket-ID oder Datenstand kann die Übernahme nicht erkennen, welches von zwei Paketen fachlich neuer ist; die lokale Übernahmezeit ist dafür nicht geeignet.',
      minimal: 'Paketfelder: ' + felder.join(', ')
    };
  });
}
