// QA 2C · C14: Abrufreihenfolge und Sequenzschutz der Nachprüfung.
// Prüft gleiche Zeitstempel und rückwärts laufende Uhr, alle sechs
// Abschlussreihenfolgen, Kurz-/Vollabgleich, unabhängige Datenbestände,
// fehlgeschlagenen neueren Abruf und direkte/geprüfte Übernahme.
// Ausschließlich synthetische Daten, lokale Sitzungssimulation.
import { FallSammler } from './fall.mts';
import {
  uhr, kleinWelt, kleineBuch, leereDaten, OPT, machSitzung, holeUndUebernimm,
  zustand, kuerze, fehlerText, fehlerArt
} from './hilfen.mts';
import type { Welt, BuchZeile } from './welt.mts';
import { holen } from '../../../app/src/lib/untisimport/abruf.ts';
import { geprueftUebernehmen, Pruefstopp } from '../../../app/src/lib/untisimport/datencheck.ts';
import { uebernehmen } from '../../../app/src/lib/untisimport/zusammenfuehren.ts';

const VERALTET = 'Ein neuerer WebUntis-Abgleich wurde bereits übernommen. Der bisherige Stand bleibt erhalten.';
const BASIS_CLOCK = '2026-11-13T13:00:00+01:00';
const ZIEL_BUCH = kleineBuch(8)[0];
const ZIEL = {
  datum: ZIEL_BUCH.datum,
  beginn: `${String(Math.floor(ZIEL_BUCH.beginn / 100)).padStart(2, '0')}:${String(ZIEL_BUCH.beginn % 100).padStart(2, '0')}`
};

function weltMitArt(art: BuchZeile['art']): Welt {
  const buch = kleineBuch(8).map((z, i): BuchZeile => i === 0 ? { ...z, art } : z);
  return kleinWelt({ buch });
}
function statusZiel(d: any): string | undefined {
  const s = d.schueler.find((x: any) => x.untisId === 1001);
  const f = d.fehlzeiten.find((x: any) => x.quelle === 'untis' && x.schuelerId === s?.id && x.datum === ZIEL.datum && x.beginn === ZIEL.beginn);
  return f?.status;
}
async function paket(welt: Welt, clock: string, hOpt: any = {}): Promise<any> {
  uhr(clock);
  return holen(machSitzung(welt).sitzung as any, () => {}, hOpt);
}
async function basisStand(): Promise<any> {
  uhr(BASIS_CLOCK);
  const d = leereDaten();
  const r = await holeUndUebernimm(kleinWelt(), d, OPT);
  if (r.holenFehler || r.uebernahmeFehler) throw new Error('C14-Baseline: ' + (r.holenFehler || r.uebernahmeFehler));
  return d;
}
function versuch(d: any, p: any, opt: any = OPT, fragen?: (t: string) => boolean): { stopp: boolean; art: string; text: string; unerwartet: string } {
  const vor = zustand(d);
  try {
    geprueftUebernehmen(d, structuredClone(p), opt, fragen);
    return { stopp: false, art: '', text: '', unerwartet: '' };
  } catch (e) {
    const text = fehlerText(e);
    const art = fehlerArt(e);
    const stopp = e instanceof Pruefstopp && text === VERALTET && zustand(d) === vor;
    return { stopp, art, text, unerwartet: stopp ? '' : (e instanceof Pruefstopp ? '' : art + ': ' + text) };
  }
}

export async function laufeC14(s: FallSammler): Promise<void> {
  uhr(BASIS_CLOCK);
  const basis = await basisStand();

  // 1. Drei Pakete mit gleichem Abruf-Zeitstempel, rückwärts laufender Uhr,
  //    alle sechs Abschlussreihenfolgen.
  await s.fallAsync('C14-01', 'Gleicher Zeitstempel und rückwärts laufende Uhr: alle sechs Abschlussreihenfolgen für drei Pakete', async () => {
    const clock = '2026-11-13T12:00:00+01:00';
    const pOffen = await paket(weltMitArt('offen'), clock);
    const pE = await paket(weltMitArt('E'), clock);
    const pUE = await paket(weltMitArt('UE'), clock);
    const pakete: Record<string, any> = { offen: pOffen, E: pE, UE: pUE };
    const seq: Record<string, number | null> = { offen: pOffen.sequenz ?? null, E: pE.sequenz ?? null, UE: pUE.sequenz ?? null };
    const perms = [
      ['offen', 'E', 'UE'], ['offen', 'UE', 'E'], ['E', 'offen', 'UE'],
      ['E', 'UE', 'offen'], ['UE', 'offen', 'E'], ['UE', 'E', 'offen']
    ] as const;
    const ergebnisse: any[] = [];
    let alleKorrekt = true;
    for (const perm of perms) {
      const d = structuredClone(basis);
      let maxSeq = -Infinity;
      let minute = 0;
      const schritte: any[] = [];
      for (const id of perm) {
        uhr(`2026-11-13T13:${String(minute).padStart(2, '0')}:00+01:00`);
        const vor = zustand(d);
        const abgerufenVor = d.einstellungen.untis?.abgerufen ?? null;
        const seqP = pakete[id].sequenz;
        const mussAbgewiesen = seqP !== undefined && seqP < maxSeq;
        let stopp = false; let text = ''; let art = '';
        try { geprueftUebernehmen(d, structuredClone(pakete[id]), OPT); }
        catch (e) { stopp = e instanceof Pruefstopp; text = fehlerText(e); art = fehlerArt(e); }
        const unveraendert = zustand(d) === vor;
        const abgerufenNach = d.einstellungen.untis?.abgerufen ?? null;
        schritte.push({
          id, sequenz: seqP ?? null, abgewiesenErwartet: mussAbgewiesen, stopp, fehler: kuerze(text, 120), fehlerArt: art || null,
          zustandGleich: unveraendert, abgerufenVor, abgerufenNach, zeitRueckwaerts: Date.parse(abgerufenNach ?? '') < Date.parse(abgerufenVor ?? '')
        });
        if (stopp) {
          if (!(text === VERALTET && unveraendert)) alleKorrekt = false;
        } else {
          if (mussAbgewiesen) alleKorrekt = false;
          if (seqP !== undefined) maxSeq = Math.max(maxSeq, seqP);
        }
        minute += 2;
      }
      const finalStatus = statusZiel(d) ?? null;
      const finalOk = finalStatus === 'UE';
      if (!finalOk) alleKorrekt = false;
      ergebnisse.push({ reihenfolge: perm.join(' > '), finalStatus, finalOk, schritte });
    }
    const mitSequenz = pUE.sequenz !== undefined;
    return {
      ok: alleKorrekt,
      soll: 'Drei Pakete mit gleichem Abruf-Zeitstempel und rückwärts laufender Uhr: In allen sechs Abschlussreihenfolgen wird ein älteres Paket nach einem neueren als Pruefstopp abgewiesen (Zustand gleich), und der neueste Status UE bleibt erhalten.',
      ist: {
        mitSequenz,
        sequenzen: seq,
        reihenfolgen: ergebnisse.map((e) => ({ reihenfolge: e.reihenfolge, finalStatus: e.finalStatus, finalOk: e.finalOk,
          schritte: e.schritte.map((x: any) => ({ id: x.id, seq: x.sequenz, abgewiesenErwartet: x.abgewiesenErwartet, stopp: x.stopp, zustandGleich: x.zustandGleich, zeitRueckwaerts: x.zeitRueckwaerts })) }))
      },
      auswirkung: alleKorrekt ? undefined : (mitSequenz
        ? 'Mindestens eine Abschlussreihenfolge setzt den neueren Status zurück oder ein älteres Paket wird nicht sauber abgewiesen.'
        : 'Ohne Sequenznummer gewinnt in mehreren Abschlussreihenfolgen das zuletzt übernommene ältere Paket; der neueste Status UE bleibt nicht in allen sechs Reihenfolgen erhalten.'),
      minimal: ergebnisse.filter((e) => !e.finalOk).slice(0, 2).map((e) => `${e.reihenfolge}: ${e.finalStatus}`)
    };
  });

  // 2. `abgerufen`-Zeitstempel bei rückwärts laufender Uhr (getrennt ausgewiesen).
  await s.fallAsync('C14-02', 'Rückwärts laufende Uhr: abgerufen-Zeitstempel geht bei angenommenen neuen Paketen zurück', async () => {
    const pE = await paket(weltMitArt('E'), '2026-11-13T12:00:00+01:00');
    const pUE = await paket(weltMitArt('UE'), '2026-11-13T12:00:00+01:00');
    const d = structuredClone(basis);
    const verlauf: any[] = [];
    const werte = [
      { p: pE, clock: '2026-11-13T13:00:00+01:00' },
      { p: pUE, clock: '2026-11-13T12:58:00+01:00' }
    ];
    for (const x of werte) {
      const vor = d.einstellungen.untis?.abgerufen ?? null;
      uhr(x.clock);
      let stopp = false; let text = '';
      try { geprueftUebernehmen(d, structuredClone(x.p), OPT); }
      catch (e) { stopp = true; text = fehlerText(e); }
      const nach = d.einstellungen.untis?.abgerufen ?? null;
      verlauf.push({ vor, nach, stopp, fehler: kuerze(text, 100), rueckwaerts: Date.parse(nach ?? '') < Date.parse(vor ?? '') });
    }
    const rueckwaerts = verlauf.some((x) => x.rueckwaerts);
    return {
      status: rueckwaerts ? 'fachlich offen' : 'bestanden',
      soll: 'Auch bei rückwärts laufender Geräteuhr darf der Zeitstempel des letzten erfolgreichen Abrufs (einstellungen.untis.abgerufen) bei angenommenen neueren Paketen nicht rückwärts springen.',
      ist: { verlauf, status: statusZiel(d) ?? null, rueckwaerts },
      auswirkung: rueckwaerts ? 'Offenes Risiko: Die Sequenz schützt den Datenstand, aber abgerufen wird weiterhin aus der lokalen Uhr gesetzt und kann bei Uhr-Rücklauf rückwärts gehen; C07-06 prüft nur den abgewiesenen alten Fall.' : undefined,
      minimal: 'Paket E bei 13:00 übernehmen, Paket UE bei 12:58 übernehmen: abgerufen 12:00Z -> 11:58Z.'
    };
  });

  // 3. Kurz- und Vollabgleich: verworfenes älteres Vollpaket blockiert keine spätere vollständige Aktualisierung.
  await s.fallAsync('C14-03', 'Kurz- und Vollabgleich: verworfenes älteres Vollpaket verhindert keine spätere vollständige Aktualisierung', async () => {
    const pVollAlt = await paket(weltMitArt('offen'), '2026-11-13T12:00:00+01:00');
    const pKurzNeu = await paket(weltMitArt('UE'), '2026-11-13T12:10:00+01:00', { ab: '2026-09-01' });
    const d = structuredClone(basis);
    uhr('2026-11-13T13:00:00+01:00');
    const kurzRes = versuch(d, pKurzNeu);
    const nachKurz = { status: statusZiel(d) ?? null, vollAbgerufen: d.einstellungen.untis?.vollAbgerufen ?? null, abgerufen: d.einstellungen.untis?.abgerufen ?? null };
    uhr('2026-11-13T13:01:00+01:00');
    const vollAltRes = versuch(d, pVollAlt);
    const nachAbgewiesen = { status: statusZiel(d) ?? null, vollAbgerufen: d.einstellungen.untis?.vollAbgerufen ?? null, abgerufen: d.einstellungen.untis?.abgerufen ?? null };
    // Spätere vollständige Aktualisierung: neues Vollpaket mit höherer Sequenz und neuerem Status E.
    const pVollNeu = await paket(weltMitArt('E'), '2026-11-13T13:10:00+01:00');
    uhr('2026-11-13T13:11:00+01:00');
    const vollNeuRes = versuch(d, pVollNeu);
    const nachVollNeu = { status: statusZiel(d) ?? null, vollAbgerufen: d.einstellungen.untis?.vollAbgerufen ?? null, abgerufen: d.einstellungen.untis?.abgerufen ?? null };
    const ok = kurzRes.stopp === false && statusZiel(d) !== undefined && nachKurz.status === 'UE' &&
      vollAltRes.stopp && nachAbgewiesen.status === 'UE' && nachAbgewiesen.vollAbgerufen === nachKurz.vollAbgerufen &&
      vollNeuRes.stopp === false && nachVollNeu.status === 'E' && nachVollNeu.vollAbgerufen !== nachKurz.vollAbgerufen;
    return {
      ok,
      soll: 'Ein Kurzabgleich wird angenommen; ein danach eintreffendes älteres Vollpaket wird als Pruefstopp abgewiesen und ändert vollAbgerufen nicht. Ein späteres neues Vollpaket wird angenommen und aktualisiert den vollständigen Stand; das verworfene Vollpaket blockiert die spätere vollständige Aktualisierung nicht.',
      ist: {
        kurz: { stopp: kurzRes.stopp, fehler: kuerze(kurzRes.text, 120), fehlerArt: kurzRes.art || null, nachKurz },
        vollAlt: { stopp: vollAltRes.stopp, fehler: kuerze(vollAltRes.text, 160), fehlerArt: vollAltRes.art || null, nachAbgewiesen },
        vollNeu: { stopp: vollNeuRes.stopp, fehler: kuerze(vollNeuRes.text, 140), fehlerArt: vollNeuRes.art || null, nachVollNeu }
      },
      auswirkung: ok ? undefined : 'Entweder wird das ältere Vollpaket nicht abgewiesen oder ein verworfenes Vollpaket verhindert bzw. verfälscht die spätere vollständige Aktualisierung.',
      minimal: 'Kurz(UE) anwenden, altes Voll(offen) versuchen, neues Voll(E) anwenden.'
    };
  });

  // 4. Unabhängige Datenbestände: Erfolg in d1 sperrt älteres Paket in d2 nicht.
  await s.fallAsync('C14-04', 'Unabhängige Datenbestände: Sequenzschwelle gilt je Datenbestand, nicht global', async () => {
    const pAlt = await paket(weltMitArt('E'), '2026-11-13T12:00:00+01:00');
    const pNeu = await paket(weltMitArt('UE'), '2026-11-13T12:10:00+01:00');
    const d1 = structuredClone(basis);
    const d2 = structuredClone(basis);
    uhr('2026-11-13T13:00:00+01:00');
    versuch(d1, pNeu);
    const altInD1 = versuch(d1, pAlt);
    uhr('2026-11-13T13:01:00+01:00');
    const altInD2 = versuch(d2, pAlt);
    const ok = altInD1.stopp && statusZiel(d1) === 'UE' && !altInD2.stopp && statusZiel(d2) === 'E';
    return {
      ok,
      soll: 'Nach Übernahme des neueren Pakets in Datenbestand d1 wird das ältere Paket in d1 abgewiesen; in einem unabhängigen Datenbestand d2 ist dasselbe ältere Paket zulässig (eigene Schwelle je Datenbestand).',
      ist: {
        d1: { neuerStatus: 'UE', alterVersuchStopp: altInD1.stopp, fehler: kuerze(altInD1.text, 140), statusNachher: statusZiel(d1) ?? null },
        d2: { alterVersuchStopp: altInD2.stopp, fehler: kuerze(altInD2.text, 140), statusNachher: statusZiel(d2) ?? null }
      },
      auswirkung: ok ? undefined : 'Der Sequenzschutz wirkt entweder nicht in d1 oder fälschlich global über unabhängige Datenbestände.',
      minimal: 'd1: neu(UE), dann alt(E); d2: alt(E) muss unabhängig angenommen werden.'
    };
  });

  // 5. Fehlgeschlagener neuerer Abruf blockiert älteres Paket nicht.
  await s.fallAsync('C14-05', 'Fehlgeschlagener neuerer Abruf blockiert älteres Paket nicht', async () => {
    const pAlt = await paket(weltMitArt('E'), '2026-11-13T12:00:00+01:00');
    const pNeu = await paket(weltMitArt('UE'), '2026-11-13T12:10:00+01:00');
    // Neueres Paket: abgelehnte Rückfrage (Schule geändert) -> Pruefstopp, kein Erfolg.
    const d1 = structuredClone(basis);
    const vor1 = zustand(d1);
    uhr('2026-11-13T13:00:00+01:00');
    let rueckfrageStopp = false; let rueckfrageText = '';
    try { geprueftUebernehmen(d1, structuredClone(pNeu), { ...OPT, schule: 'andere-schule' }, () => false); }
    catch (e) { rueckfrageStopp = e instanceof Pruefstopp; rueckfrageText = fehlerText(e); }
    const nachAbgelehnt = zustand(d1) === vor1;
    let altNachAblehnung: any = { stopp: false, text: '' };
    try { altNachAblehnung = versuch(d1, pAlt); } catch (e) { altNachAblehnung = { stopp: false, text: fehlerText(e), unerwartet: fehlerArt(e) }; }
    // Neueres Paket: ungültiges Paket (doppelte Schüler-ID) -> direkter Fehler, kein Erfolg.
    const d2 = structuredClone(basis);
    const kaputtNeu = structuredClone(pNeu);
    kaputtNeu.schueler.push(structuredClone(kaputtNeu.schueler[0]));
    let kaputtStopp = false; let kaputtText = '';
    try { uebernehmen(d2, kaputtNeu, OPT); }
    catch (e) { kaputtStopp = true; kaputtText = fehlerText(e); }
    const altNachKaputt = versuch(d2, pAlt);
    const ok = rueckfrageStopp && nachAbgelehnt && !altNachAblehnung.stopp && statusZiel(d1) === 'E' &&
      kaputtStopp && !altNachKaputt.stopp && statusZiel(d2) === 'E';
    return {
      ok,
      soll: 'Ein neuerer Abruf, der nicht erfolgreich übernommen wurde (abgelehnte Rückfrage oder ungültiges Paket), darf ein älteres Paket nicht blockieren; nur erfolgreiche Übernahmen setzen die Sequenzschwelle.',
      ist: {
        abgelehnteRueckfrage: { gestoppt: rueckfrageStopp, fehler: kuerze(rueckfrageText, 140), zustandGleich: nachAbgelehnt, danachAltesPaket: { stopp: altNachAblehnung.stopp, fehler: kuerze(altNachAblehnung.text, 140), status: statusZiel(d1) ?? null } },
        kaputtesNeuesPaket: { gestoppt: kaputtStopp, fehler: kuerze(kaputtText, 140), danachAltesPaket: { stopp: altNachKaputt.stopp, fehler: kuerze(altNachKaputt.text, 140), status: statusZiel(d2) ?? null } }
      },
      auswirkung: ok ? undefined : 'Ein nicht erfolgreicher neuerer Abruf setzt die Schwelle zu früh oder blockiert das ältere Paket.',
      minimal: 'Neueres Paket scheitert (Rückfrage abgelehnt bzw. doppelte ID), danach altes Paket anwenden.'
    };
  });

  // 6. Direkte und geprüfte Übernahme sowie Paket ohne Sequenz (Abgrenzung).
  await s.fallAsync('C14-06', 'Direkte und geprüfte Übernahme weisen altes Paket ab; Paket ohne Sequenz bleibt kompatibel', async () => {
    const pAlt = await paket(weltMitArt('E'), '2026-11-13T12:00:00+01:00');
    const pNeu = await paket(weltMitArt('UE'), '2026-11-13T12:10:00+01:00');
    const d = structuredClone(basis);
    uhr('2026-11-13T13:00:00+01:00');
    versuch(d, pNeu);
    const vor = zustand(d);
    let direktFehler = ''; let direktArt = '';
    try { uebernehmen(d, structuredClone(pAlt), OPT); }
    catch (e) { direktFehler = fehlerText(e); direktArt = fehlerArt(e); }
    const direktGleich = zustand(d) === vor;
    const d2 = structuredClone(basis);
    uhr('2026-11-13T13:00:00+01:00');
    versuch(d2, pNeu);
    const vor2 = zustand(d2);
    const geprueft = versuch(d2, pAlt);
    const ohneSequenz: any = structuredClone(pAlt);
    delete ohneSequenz.sequenz;
    const d3 = structuredClone(basis);
    uhr('2026-11-13T13:00:00+01:00');
    versuch(d3, pNeu);
    uhr('2026-11-13T13:02:00+01:00');
    let kompatibelFehler = '';
    try { geprueftUebernehmen(d3, ohneSequenz, OPT); }
    catch (e) { kompatibelFehler = fehlerText(e); }
    const ok = direktFehler === VERALTET && direktArt === 'Error' && direktGleich &&
      geprueft.stopp && geprueft.text === VERALTET && !geprueft.unerwartet &&
      !kompatibelFehler && statusZiel(d3) === 'E';
    return {
      ok,
      soll: 'Direkte Übernahme weist das ältere Paket mit Error und Meldung ab, geprüfte Übernahme mit Pruefstopp und gleicher Meldung, Zustand jeweils gleich. Ein Paket ohne Sequenz (manuell gebaut) bleibt kompatibel und wird übernommen.',
      ist: {
        direkt: { fehler: kuerze(direktFehler, 180), fehlerArt: direktArt || null, zustandGleich: direktGleich },
        geprueft: { stopp: geprueft.stopp, fehler: kuerze(geprueft.text, 180), fehlerArt: geprueft.art || null, unerwartet: geprueft.unerwartet, zustandGleich: zustand(d2) === vor2 },
        ohneSequenz: { fehler: kuerze(kompatibelFehler, 140), statusNachher: statusZiel(d3) ?? null }
      },
      gegenprobe: 'Paket ohne Sequenz wird nicht abgewiesen; Paket mit älterer Sequenz schon.'
    };
  });
}
