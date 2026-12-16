// QA 2F · F3: Datenverlust, Abrufreihenfolge und Kurzabgleich.
// Jede Loeschungsvariante wird auf unabhaengigen Kopien mit Automatik, manuellem
// Nein und manuellem Ja geprueft. Transporttests nutzen eine eigene kleine Sitzung.
import { FallSammler } from './fall.mts';
import {
  basisDaten, kopie, person, personFakten, bestand, zustand, fehlerText, versuch, versuchAsync, uhr,
  WEB_OPT, standardPaket, KURSE, HALBJAHR_VON, HALBJAHR_BIS, machSitzung, miniWelt, standardPlan
} from './hilfen.mts';
import { datencheck, geprueftUebernehmen, Pruefstopp } from '../../../app/src/lib/untisimport/datencheck.ts';
import { uebernehmen, istVeraltet } from '../../../app/src/lib/untisimport/zusammenfuehren.ts';
import { holen } from '../../../app/src/lib/untisimport/abruf.ts';
import { starteUntisAbgleich } from '../../../app/src/lib/untisauto.ts';

const fz = (over: any = {}) => ({ key: '61-10', untisId: 5101, datum: '2026-11-05', beginn: '08:00', stunden: 1, status: 'E', grund: 'K', ...over });
const vp = (over: any = {}) => ({ key: '61-10', untisId: 5101, datum: '2026-11-05', ankunft: '10:05', minuten: 5, ...over });

function weltMit(fehlzeiten: any[], verspaetungen: any[], d0?: any) {
  const d = d0 ? kopie(d0) : basisDaten();
  const p = standardPaket(d, { fehlzeiten, verspaetungen });
  const vor = zustand(d);
  const r = versuch(() => geprueftUebernehmen(d, p, WEB_OPT, () => true));
  if (!r.ok) throw new Error('Setup fehlgeschlagen: ' + r.text);
  return { d, p, vor };
}
function variante(p: any, mod: (q: any) => void) { const q = kopie(p); mod(q); return q; }
function sync(d: any, p: any, fragen?: (t: string) => boolean) {
  return versuch(() => geprueftUebernehmen(d, p, WEB_OPT, fragen));
}
function untisBestand(d: any) {
  return {
    fehl: d.fehlzeiten.filter((f: any) => f.quelle === 'untis').map((f: any) => `${f.id}|${f.status}`).sort(),
    versp: d.verspaetungen.filter((v: any) => v.quelle === 'untis').map((v: any) => `${v.id}|${v.ankunft}|${v.minuten}`).sort(),
    eigenFehl: d.fehlzeiten.filter((f: any) => f.quelle !== 'untis').map((f: any) => f.id).sort(),
    eigenVersp: d.verspaetungen.filter((v: any) => v.quelle !== 'untis').map((v: any) => v.id).sort()
  };
}

export async function laufeF3(s: FallSammler): Promise<void> {
  await s.fallAsync('F3-01', 'funktion', 'Gleicher Kurs/Person/Tag: Fehlzeit 08:00 und Verspaetung 10:00 bleiben nebeneinander erhalten', async () => {
    const { d } = weltMit([fz()], [vp()]);
    const b1 = untisBestand(d);
    const p = standardPaket(d, { fehlzeiten: [fz()], verspaetungen: [vp()] });
    const c = datencheck(d, p);
    const r = sync(d, p);
    const b2 = untisBestand(d);
    const ok = b1.fehl.length === 1 && b1.versp.length === 1 && c.warnungen.length === 0 && r.ok && zustand(b1) === zustand(b2) && d.fehlzeiten.length === 3 && d.verspaetungen.length === 3;
    return { ok, soll: 'Fehlzeit um 08:00 und Verspaetung um 10:05 am selben Tag/Kurs/Person bleiben beide gespeichert; erneuter Abgleich ohne Warnung aendert nichts und erzeugt keine Duplikate', ist: { bestand: b1, warnungen: c.warnungen, erneut: r.ok ? 'ok' : r.text, danach: b2 } };
  });

  await s.fallAsync('F3-02', 'funktion', 'Fehlzeit entfernt, Verspaetung bleibt: Warnung, Automatik/Nein behalten, Ja entfernt nur die Fehlzeit', async () => {
    const { d } = weltMit([fz()], [vp()]);
    const pOhne = standardPaket(d, { fehlzeiten: [], verspaetungen: [vp()] });
    const c = datencheck(d, pOhne);
    const dAuto = kopie(d), dNein = kopie(d), dJa = kopie(d);
    const vor = zustand(d);
    const rAuto = sync(dAuto, kopie(pOhne));
    const rNein = sync(dNein, kopie(pOhne), () => false);
    const rJa = sync(dJa, kopie(pOhne), () => true);
    const b = untisBestand(dJa);
    const ok = c.warnungen.some((w: string) => /Fehlzeiteinträgen fehlen/.test(w) && /08:00/.test(w)) && !rAuto.ok && rAuto.art === 'Pruefstopp' && zustand(dAuto) === vor &&
      !rNein.ok && rNein.art === 'Pruefstopp' && zustand(dNein) === vor && rJa.ok && b.fehl.length === 0 && b.versp.length === 1 && b.versp[0].startsWith('uv5101-2026-11-05-10:05');
    return { ok, soll: 'Fehlt die bisherige Fehlzeit im Abruf: Warnung mit Datum; Automatik und manuelles Nein lassen alles unveraendert; manuelles Ja entfernt genau die Fehlzeit und laesst die Verspaetung stehen', ist: { warnungen: c.warnungen, auto: { ok: rAuto.ok, art: rAuto.art, text: rAuto.text.slice(0, 80) }, nein: { ok: rNein.ok, art: rNein.art, unveraendert: zustand(dNein) === vor }, ja: { ok: rJa.ok, bestand: b } }, minimal: 'Bestand: Fehlzeit 08:00 + Verspaetung 10:05; Abruf entfernt Fehlzeit.' };
  });

  await s.fallAsync('F3-03', 'funktion', 'Verspaetung entfernt, Fehlzeit bleibt: Warnung, Automatik/Nein behalten, Ja entfernt nur die Verspaetung', async () => {
    const { d } = weltMit([fz()], [vp()]);
    const pOhne = standardPaket(d, { fehlzeiten: [fz()], verspaetungen: [] });
    const c = datencheck(d, pOhne);
    const dAuto = kopie(d), dNein = kopie(d), dJa = kopie(d);
    const vor = zustand(d);
    const rAuto = sync(dAuto, kopie(pOhne));
    const rNein = sync(dNein, kopie(pOhne), () => false);
    const rJa = sync(dJa, kopie(pOhne), () => true);
    const b = untisBestand(dJa);
    const ok = c.warnungen.some((w: string) => /Verspätungen fehlen/.test(w)) && !rAuto.ok && zustand(dAuto) === vor && !rNein.ok && zustand(dNein) === vor && rJa.ok && b.fehl.length === 1 && b.versp.length === 0;
    return { ok, soll: 'Fehlt die bisherige Verspaetung im Abruf: Warnung; Automatik/Nein behalten Bestand; Ja entfernt nur die Verspaetung', ist: { warnungen: c.warnungen, auto: { ok: rAuto.ok, art: rAuto.art }, nein: zustand(dNein) === vor, ja: b } };
  });

  await s.fallAsync('F3-04', 'funktion', 'Beide Eintraege entfernt: Warnung fuer beide Arten, Automatik/Nein behalten, Ja entfernt beide', async () => {
    const { d } = weltMit([fz()], [vp()]);
    const pOhne = standardPaket(d, { fehlzeiten: [], verspaetungen: [] });
    const c = datencheck(d, pOhne);
    const dAuto = kopie(d), dNein = kopie(d), dJa = kopie(d);
    const vor = zustand(d);
    const rAuto = sync(dAuto, kopie(pOhne));
    const rNein = sync(dNein, kopie(pOhne), () => false);
    const rJa = sync(dJa, kopie(pOhne), () => true);
    const b = untisBestand(dJa);
    const ok = c.warnungen.filter((w: string) => /fehlen im Abruf/.test(w)).length === 2 && !rAuto.ok && zustand(dAuto) === vor && !rNein.ok && zustand(dNein) === vor && rJa.ok && b.fehl.length === 0 && b.versp.length === 0;
    return { ok, soll: 'Sind Fehlzeit und Verspaetung verschwunden, nennt die Warnung beide Verluste; Automatik und Nein behalten alles, Ja entfernt beide WebUntis-Eintraege', ist: { warnungen: c.warnungen, auto: rAuto.ok, nein: zustand(dNein) === vor, ja: b } };
  });

  await s.fallAsync('F3-05', 'funktion', 'Mehrfachzeilen: zwei entfernte Eintraege derselben Person werden einzeln gezaehlt und nur mit Ja entfernt', async () => {
    const d0 = basisDaten();
    // Plan hat zwei Stunden am selben Tag, damit die Eintraege gueltige Schluessel haben.
    const pStart = standardPaket(d0, { fehlzeiten: [fz({ beginn: '10:00', status: 'UE' })], verspaetungen: [vp({ ankunft: '10:08', minuten: 8 })] });
    geprueftUebernehmen(d0, standardPaket(d0, { fehlzeiten: [fz({ untisId: 5102 }), fz({ beginn: '10:00', status: 'UE' })], verspaetungen: [] }), WEB_OPT, () => true);
    // Zusaetzlich zwei Lara-Eintraege aufbauen (10:00 Fehlzeit + Verspaetung 10:05) und Lina 08:00 behalten.
    const d = kopie(d0);
    d.fehlzeiten = d.fehlzeiten.filter((f: any) => f.quelle !== 'untis' || f.untisId === undefined);
    // Neuen Bestand sauber ueber ein Paket setzen: Lina 08:00, Lara 10:00, Lara Verspaetung 10:05.
    const start = basisDaten();
    const pAlt = standardPaket(start, {
      fehlzeiten: [fz({ untisId: 5102 }), fz({ untisId: 5101, beginn: '10:00', status: 'UE' })],
      verspaetungen: [vp({ ankunft: '10:08', minuten: 8 })]
    });
    const rSetup = versuch(() => geprueftUebernehmen(start, pAlt, WEB_OPT, () => true));
    if (!rSetup.ok) throw new Error('Setup: ' + rSetup.text);
    const pNeu = standardPaket(start, { fehlzeiten: [fz({ untisId: 5102 })], verspaetungen: [] });
    const c = datencheck(start, pNeu);
    const dAuto = kopie(start), dNein = kopie(start), dJa = kopie(start);
    const vor = zustand(start);
    const rAuto = sync(dAuto, kopie(pNeu));
    const rNein = sync(dNein, kopie(pNeu), () => false);
    const rJa = sync(dJa, kopie(pNeu), () => true);
    const b = untisBestand(dJa);
    const ok = c.warnungen.some((w: string) => /1 von 2 bisherigen Fehlzeiteinträgen fehlen/.test(w)) && c.warnungen.some((w: string) => /1 von 1 bisherigen Verspätungen fehlen/.test(w)) &&
      !rAuto.ok && zustand(dAuto) === vor && !rNein.ok && zustand(dNein) === vor && rJa.ok && b.fehl.length === 1 && b.fehl[0].startsWith('uf5102-') && b.versp.length === 0;
    return { ok, soll: 'Bestand: Lina-Fehlzeit 08:00, Lara-Fehlzeit 10:00, Lara-Verspaetung 10:05. Abruf enthaelt nur Lina 08:00: Warnung zaehlt je Art genau einen fehlenden Eintrag; Automatik/Nein behalten alle drei; Ja laesst nur Lina 08:00 uebrig', ist: { warnungen: c.warnungen, auto: { ok: rAuto.ok, art: rAuto.art }, nein: zustand(dNein) === vor, ja: b } };
  });

  await s.fallAsync('F3-06', 'funktion', 'Echte Umbuchung am selben Termin: Fehlzeit 08:00 wird zu Verspaetung 08:05 ohne Warnung; anderer Termin warnt', async () => {
    const { d } = weltMit([fz()], []);
    const pUmb = standardPaket(d, { fehlzeiten: [], verspaetungen: [vp({ ankunft: '08:05', minuten: 5 })] });
    const cUmb = datencheck(d, pUmb);
    const rUmb = sync(d, pUmb);
    const b = untisBestand(d);
    const { d: dAndere } = weltMit([fz()], []);
    const pAndere = standardPaket(dAndere, { fehlzeiten: [], verspaetungen: [vp({ ankunft: '10:05', minuten: 5 })] });
    const cAndere = datencheck(dAndere, pAndere);
    const dVorher = kopie(dAndere);
    const rAndere = sync(dAndere, pAndere);
    const ok = cUmb.warnungen.length === 0 && rUmb.ok && b.fehl.length === 0 && b.versp.length === 1 && b.versp[0].startsWith('uv5101-2026-11-05-08:05') &&
      cAndere.warnungen.some((w: string) => /Fehlzeiteinträgen fehlen/.test(w)) && !rAndere.ok && zustand(dAndere) === zustand(dVorher);
    return { ok, soll: 'Fehlzeit 08:00 -> Verspaetung 08:05 am selben Termin gilt als Umbuchung (keine Warnung, Eintrag ersetzt); Verspaetung 10:05 (anderer Beginn) ist keine Umbuchung und warnt, Automatik stoppt', ist: { umbuchung: { warnungen: cUmb.warnungen, bestand: b }, andererTermin: { warnungen: cAndere.warnungen, auto: { ok: rAndere.ok, art: rAndere.art } } } };
  });

  await s.fallAsync('F3-07', 'funktion', 'Statuskorrektur E->UE und UE->E am selben Termin: keine Warnung, Status wird uebernommen', async () => {
    const { d } = weltMit([fz({ status: 'E' })], []);
    const d1 = kopie(d);
    const p1 = standardPaket(d1, { fehlzeiten: [fz({ status: 'UE' })], verspaetungen: [] });
    const c1 = datencheck(d1, p1); const r1 = sync(d1, p1); const b1 = untisBestand(d1);
    const d2 = kopie(d);
    const p2 = standardPaket(d2, { fehlzeiten: [fz({ status: 'E' })], verspaetungen: [] });
    // d2 startet mit E; erst UE setzen, dann E zurueck
    const p2a = standardPaket(d2, { fehlzeiten: [fz({ status: 'UE' })], verspaetungen: [] });
    geprueftUebernehmen(d2, p2a, WEB_OPT);
    const c2 = datencheck(d2, p2); const r2 = sync(d2, p2); const b2 = untisBestand(d2);
    const ok = c1.warnungen.length === 0 && r1.ok && b1.fehl.length === 1 && b1.fehl[0] === 'uf5101-2026-11-05-08:00|UE' &&
      c2.warnungen.length === 0 && r2.ok && b2.fehl.length === 1 && b2.fehl[0] === 'uf5101-2026-11-05-08:00|E';
    return { ok, soll: 'Statuswechsel E nach UE und UE nach E am selben Termin werden ohne Warnung und ohne Duplikat uebernommen', ist: { eNachUe: { warnungen: c1.warnungen, bestand: b1 }, ueNachE: { warnungen: c2.warnungen, bestand: b2 } } };
  });

  await s.fallAsync('F3-08', 'funktion', 'Minutenkorrektur der Verspaetung am selben Termin: keine Warnung, Ankunft und Minuten aktualisiert, kein Duplikat', async () => {
    const { d } = weltMit([], [vp({ ankunft: '10:05', minuten: 5 })]);
    const p = standardPaket(d, { fehlzeiten: [], verspaetungen: [vp({ ankunft: '10:12', minuten: 12 })] });
    const c = datencheck(d, p);
    const r = sync(d, p);
    const b = untisBestand(d);
    const ok = c.warnungen.length === 0 && r.ok && d.verspaetungen.filter((v: any) => v.quelle === 'untis').length === 1 && b.versp[0] === 'uv5101-2026-11-05-10:12|10:12|12' && d.verspaetungen.find((v: any) => v.quelle === 'untis').minuten === 12;
    return { ok, soll: 'Verspaetung 5 -> 12 Minuten am selben Termin: keine Warnung, genau ein Eintrag mit Ankunft 10:12 und 12 Minuten', ist: { warnungen: c.warnungen, ergebnis: r.ok ? 'ok' : r.text, bestand: b } };
  });

  await s.fallAsync('F3-09', 'funktion', 'Ersatz durch Zugang in einem anderen Kurs: Warnung, Automatik/Nein behalten, Ja verschiebt den Eintrag', async () => {
    const { d } = weltMit([fz({ key: '61-10' })], []);
    const vor = zustand(d);
    const p = standardPaket(d, { fehlzeiten: [fz({ key: '61-11' })], verspaetungen: [] });
    const c = datencheck(d, p);
    const dAuto = kopie(d), dNein = kopie(d), dJa = kopie(d);
    const rAuto = sync(dAuto, p); const rNein = sync(dNein, p, () => false); const rJa = sync(dJa, p, () => true);
    const ja = dJa.fehlzeiten.filter((f: any) => f.quelle === 'untis');
    const ok = c.warnungen.some((w: string) => /Fehlzeiteinträgen fehlen/.test(w)) && !rAuto.ok && zustand(dAuto) === vor && !rNein.ok && zustand(dNein) === vor && rJa.ok &&
      ja.length === 1 && ja[0].kursId === 'k-mat' && ja[0].schuelerId === 'p-lara' && ja[0].datum === '2026-11-05' && ja[0].beginn === '08:00';
    return { ok, soll: 'Ein Zugang im anderen Kurs (Mathematik statt Englisch) ersetzt den fehlenden Eintrag nicht still: Warnung, Automatik/Nein behalten; Ja entfernt Englisch und setzt Mathematik', ist: { warnungen: c.warnungen, auto: { ok: rAuto.ok, art: rAuto.art }, nein: zustand(dNein) === vor, ja: ja.map((f: any) => ({ kursId: f.kursId, datum: f.datum, beginn: f.beginn })) } };
  });

  await s.fallAsync('F3-10', 'funktion', 'Plan um eine Zeile gekuerzt: Warnung je Kurs, Automatik/Nein behalten, Ja kuerzt nur den betroffenen Kurs', async () => {
    const d = basisDaten();
    const kEng = d.kurse.find((k: any) => k.id === KURSE.eng), kMat = d.kurse.find((k: any) => k.id === KURSE.mat);
    kEng.untisStunden = ['2026-11-05|08:00|08:45', '2026-11-06|08:00|08:45'];
    kMat.untisStunden = ['2026-11-05|08:00|08:45'];
    const p = standardPaket(d, { termine: [{ key: '61-10', datum: '2026-11-05', beginn: '08:00', ende: '08:45' }, { key: '61-11', datum: '2026-11-05', beginn: '08:00', ende: '08:45' }] });
    const c = datencheck(d, p);
    const dAuto = kopie(d), dNein = kopie(d), dJa = kopie(d);
    const vor = zustand(d);
    const rAuto = sync(dAuto, p); const rNein = sync(dNein, p, () => false); const rJa = sync(dJa, p, () => true);
    const ja = dJa.kurse.find((k: any) => k.id === KURSE.eng).untisStunden;
    const jaMat = dJa.kurse.find((k: any) => k.id === KURSE.mat).untisStunden;
    const ok = c.warnungen.some((w: string) => /Kurs KBM 26-1 Englisch: 1 von 2 bisherigen Unterrichtsterminen fehlen/.test(w)) && c.warnungen.length === 1 &&
      !rAuto.ok && zustand(dAuto) === vor && !rNein.ok && zustand(dNein) === vor && rJa.ok && JSON.stringify(ja) === JSON.stringify(['2026-11-05|08:00|08:45']) && JSON.stringify(jaMat) === JSON.stringify(['2026-11-05|08:00|08:45']);
    return { ok, soll: 'Plan von Englisch um eine Zeile gekuerzt: Warnung nennt Kurs und Zeitraum; Automatik/Nein behalten den alten Plan; Ja setzt nur den betroffenen Kurs auf die neue Terminliste, Mathematik bleibt unveraendert', ist: { warnungen: c.warnungen, auto: { ok: rAuto.ok, art: rAuto.art }, nein: zustand(dNein) === vor, ja: { eng: ja, mat: jaMat } } };
  });

  await s.fallAsync('F3-11', 'funktion', 'Klassenbuch um eine Zeile gekuerzt: Warnung, Automatik/Nein behalten, Ja entfernt genau die fehlende Zeile', async () => {
    const d = basisDaten();
    const alt = [fz({ untisId: 5102, datum: '2026-11-03' }), fz({ untisId: 5101, datum: '2026-11-04' }), fz({ untisId: 5102, datum: '2026-11-05' }), fz({ untisId: 5101, datum: '2026-11-06' })];
    const start = basisDaten();
    const rSetup = versuch(() => geprueftUebernehmen(start, standardPaket(start, { fehlzeiten: alt, verspaetungen: [] }), WEB_OPT, () => true));
    if (!rSetup.ok) throw new Error(rSetup.text);
    const neu = alt.filter((x) => x.datum !== '2026-11-04');
    const p = standardPaket(start, { fehlzeiten: neu, verspaetungen: [] });
    const c = datencheck(start, p);
    const dAuto = kopie(start), dNein = kopie(start), dJa = kopie(start);
    const vor = zustand(start);
    const rAuto = sync(dAuto, p); const rNein = sync(dNein, p, () => false); const rJa = sync(dJa, p, () => true);
    const ja = dJa.fehlzeiten.filter((f: any) => f.quelle === 'untis').map((f: any) => f.datum).sort();
    const ok = c.warnungen.some((w: string) => /1 von 4 bisherigen Fehlzeiteinträgen fehlen/.test(w) && /2026-11-04/.test(w)) &&
      !rAuto.ok && zustand(dAuto) === vor && !rNein.ok && zustand(dNein) === vor && rJa.ok && JSON.stringify(ja) === JSON.stringify(['2026-11-03', '2026-11-05', '2026-11-06']);
    return { ok, soll: 'Vier Fehlzeiten, eine Zeile (04.11.) fehlt: Warnung nennt Anzahl und Datum; Automatik/Nein behalten alle vier; Ja entfernt genau diese eine Zeile', ist: { warnungen: c.warnungen, auto: { ok: rAuto.ok, art: rAuto.art }, nein: zustand(dNein) === vor, ja } };
  });

  await s.fallAsync('F3-12', 'transport', 'Leere Erstsynchronisation trotz vorhandener Schueler-ID: holen bricht ab, anschliessender gueltiger Abruf funktioniert', async () => {
    const bekannt = new Map<string, Set<number>>([['61-10', new Set([5101])]]);
    const leer = miniWelt({ plan: [] });
    const rLeer = await versuchAsync(() => holen(machSitzung(leer).sitzung as any, () => {}, { bekannt }));
    const gueltig = miniWelt({ plan: standardPlan() });
    const rGut = await versuchAsync(() => holen(machSitzung(gueltig).sitzung as any, () => {}, { bekannt }));
    const d = basisDaten(); const vor = zustand(d);
    const uebernahme = rGut.ok ? versuch(() => geprueftUebernehmen(d, rGut.wert, WEB_OPT, () => true)) : { ok: false, text: 'kein Paket' };
    const ok = !rLeer.ok && /keinen Stundenplan|keine Klassen/.test(rLeer.text) && rGut.ok && rGut.wert.kurse.length >= 3 && rGut.wert.schueler.length >= 3 && rGut.wert.sequenz >= 1 &&
      uebernahme.ok && d.schueler.length >= 6 && personFakten(d, 'p-lara').notizen.join() === 'n-lara';
    return { ok, soll: 'Bei vorhandener Schueler-ID (bekannt) bricht ein leerer Erstimport in holen ab und aendert nichts; der anschliessende gueltige Abruf liefert Paket mit Kursen/Schuelern und laesst sich uebernehmen, ohne Bestand zu verlieren', ist: { leer: { ok: rLeer.ok, text: rLeer.text.slice(0, 180) }, gueltig: rGut.ok ? { kurse: rGut.wert.kurse.length, schueler: rGut.wert.schueler.length, sequenz: rGut.wert.sequenz } : { text: rGut.text.slice(0, 160) }, uebernahme: { ok: uebernahme.ok, text: uebernahme.text.slice(0, 160) }, startUnveraendertVorErfolg: vor.length > 0 } };
  });

  await s.fallAsync('F3-13', 'transport', 'Abgebrochene Erstsynchronisation trotz Schueler-ID: Abbruch beim Klassenbuch bricht ab, spaeterer gueltiger Abruf laeuft durch', async () => {
    const bekannt = new Map<string, Set<number>>([['61-10', new Set([5101])]]);
    const kaputt = miniWelt({ plan: standardPlan(), fehler: { methode: 'getTimetableWithAbsences', ab: 1 } });
    const rKaputt = await versuchAsync(() => holen(machSitzung(kaputt).sitzung as any, () => {}, { bekannt }));
    const gueltig = miniWelt({ plan: standardPlan() });
    const rGut = await versuchAsync(() => holen(machSitzung(gueltig).sitzung as any, () => {}, { bekannt }));
    const d = basisDaten();
    const rUebernahme = rGut.ok ? versuch(() => geprueftUebernehmen(d, rGut.wert, WEB_OPT, () => true)) : { ok: false, text: 'kein Paket' };
    const ok = !rKaputt.ok && /Simulierter Abbruch/.test(rKaputt.text) && rGut.ok && rUebernahme.ok && rGut.wert.sequenz > 0 && d.schueler.length >= 6;
    return { ok, soll: 'Ein Abbruch mitten im Abruf (getTimetableWithAbsences) wirft, ohne ein Paket zu liefern; der naechste vollstaendige Abruf liefert ein gueltiges Paket mit fortlaufender Sequenz und laesst sich uebernehmen', ist: { abbruch: { ok: rKaputt.ok, text: rKaputt.text.slice(0, 160) }, danach: rGut.ok ? { sequenz: rGut.wert.sequenz, kurse: rGut.wert.kurse.length, schueler: rGut.wert.schueler.length } : { text: rGut.text.slice(0, 160) }, uebernahme: rUebernahme.ok ? 'ok' : rUebernahme.text.slice(0, 120) } };
  });

  await s.fallAsync('F3-14', 'transport', 'Leere Schuelerliste bei vorhandener Schueler-ID: holen bricht ab, keine stille Entfernung', async () => {
    const bekannt = new Map<string, Set<number>>([['61-10', new Set([5101])]]);
    const welt = miniWelt({ plan: standardPlan(), leer: { methode: 'getStudents' } });
    const r = await versuchAsync(() => holen(machSitzung(welt).sitzung as any, () => {}, { bekannt }));
    const gueltig = miniWelt({ plan: standardPlan() });
    const rGut = await versuchAsync(() => holen(machSitzung(gueltig).sitzung as any, () => {}, { bekannt }));
    const ok = !r.ok && /keine Schülerliste/.test(r.text) && rGut.ok;
    return { ok, soll: 'Leere Schuelerliste bei bekanntem Bestand bricht holen mit Meldung ab; ein folgender gueltiger Abruf liefert wieder ein Paket', ist: { leer: { ok: r.ok, text: r.text.slice(0, 160) }, danach: rGut.ok ? 'ok' : rGut.text.slice(0, 120) } };
  });

  await s.fallAsync('F3-15', 'transport', 'Kurzabgleich-Zeitgrenzen im Abruf: ab gleich Halbjahresbeginn ist voll, ab danach ist kurz', async () => {
    const buch = [{ studentId: 5101, datum: '2026-11-02', beginn: 800, art: 'E' as const }];
    const welt1 = miniWelt({ plan: standardPlan(), buch });
    const pVoll = await versuchAsync(() => holen(machSitzung(welt1).sitzung as any, () => {}, { ab: HALBJAHR_VON, bekannt: new Map() }));
    const welt2 = miniWelt({ plan: standardPlan(), buch });
    const pKurz = await versuchAsync(() => holen(machSitzung(welt2).sitzung as any, () => {}, { ab: '2026-08-25', bekannt: new Map() }));
    const ok = pVoll.ok && pVoll.wert.klassenbuchAb === undefined && pKurz.ok && pKurz.wert.klassenbuchAb === '2026-08-25' && pKurz.wert.fehlzeiten.length === 1 && pVoll.wert.fehlzeiten.length === 1;
    return { ok, soll: 'Ein Kurzabgleich genau am Halbjahresbeginn wird als voller Abgleich behandelt (kein klassenbuchAb); einen Tag spaeter traegt das Paket klassenbuchAb und liefert Eintraege ab diesem Tag', ist: { voll: pVoll.ok ? { klassenbuchAb: pVoll.wert.klassenbuchAb ?? null, fehl: pVoll.wert.fehlzeiten.length } : { text: pVoll.text.slice(0, 120) }, kurz: pKurz.ok ? { klassenbuchAb: pKurz.wert.klassenbuchAb ?? null, fehl: pKurz.wert.fehlzeiten.length } : { text: pKurz.text.slice(0, 120) } } };
  });

  await s.fallAsync('F3-16', 'funktion', 'Kurzabgleich an der Tagesgrenze: Eintraege davor bleiben, ab Grenze werden sie ersetzt; manuelle Eintraege unberuehrt', async () => {
    const start = basisDaten();
    const alt = [fz({ datum: '2026-11-04', status: 'E' }), fz({ datum: '2026-11-05', status: 'E' })];
    const rSetup = versuch(() => geprueftUebernehmen(start, standardPaket(start, { fehlzeiten: alt, verspaetungen: [] }), WEB_OPT, () => true));
    if (!rSetup.ok) throw new Error(rSetup.text);
    const d = kopie(start);
    const p = standardPaket(d, { klassenbuchAb: '2026-11-05', fehlzeiten: [fz({ datum: '2026-11-05', status: 'UE' })], verspaetungen: [] });
    const c = datencheck(d, p);
    const r = sync(d, p);
    const zeilen = d.fehlzeiten.filter((f: any) => f.quelle === 'untis').map((f: any) => `${f.datum}:${f.status}:${f.id}`).sort();
    const eigen = untisBestand(d).eigenFehl;
    const ok = c.warnungen.length === 0 && r.ok && JSON.stringify(zeilen) === JSON.stringify(['2026-11-04:E:uf5101-2026-11-04-08:00', '2026-11-05:UE:uf5101-2026-11-05-08:00']) &&
      eigen.includes('f-eigen-lara') && eigen.includes('f-eigen-lina') && d.einstellungen.untis.vollAbgerufen === start.einstellungen.untis.vollAbgerufen;
    return { ok, soll: 'Kurzabgleich ab 05.11.: Eintrag vom 04.11. bleibt erhalten, Eintrag vom 05.11. wird durch die neue Fassung (UE) ersetzt, keine Warnung, manuelle Eintraege und vollAbgerufen bleiben', ist: { warnungen: c.warnungen, ergebnis: r.ok ? 'ok' : r.text.slice(0, 140), zeilen, eigen, vollAbgerufenGleich: d.einstellungen.untis.vollAbgerufen === start.einstellungen.untis.vollAbgerufen } };
  });

  await s.fallAsync('F3-17', 'funktion', 'Manuelle Fehlzeit und Verspaetung ueberstehen Voll- und Kurzabgleich, auch im selben Zeitfenster', async () => {
    const { d } = weltMit([fz({ datum: '2026-11-10' })], [vp({ datum: '2026-11-11', ankunft: '08:05', minuten: 5 })]);
    // Zusaetzlicher manueller Eintrag im selben Slot wie ein WebUntis-Eintrag.
    d.fehlzeiten.push({ id: 'f-manuell-slot', kursId: KURSE.eng, schuelerId: 'p-lara', datum: '2026-11-10', beginn: '08:00', stunden: 1, status: 'E', grund: 'manuell' });
    const pVoll = standardPaket(d, { fehlzeiten: [fz({ datum: '2026-11-10' })], verspaetungen: [vp({ datum: '2026-11-11', ankunft: '08:05', minuten: 5 })] });
    const rVoll = sync(d, pVoll);
    const bVoll = untisBestand(d);
    const pKurz = standardPaket(d, { klassenbuchAb: '2026-11-10', fehlzeiten: [fz({ datum: '2026-11-10' })], verspaetungen: [] });
    const rKurz = sync(d, pKurz, () => true);
    const bKurz = untisBestand(d);
    const ok = rVoll.ok && rKurz.ok && bKurz.eigenFehl.includes('f-manuell-slot') && bKurz.eigenFehl.includes('f-eigen-lara') && bKurz.eigenFehl.includes('f-eigen-lina') && bKurz.eigenVersp.includes('v-eigen-lara') && bKurz.eigenVersp.includes('v-eigen-lina') &&
      d.fehlzeiten.filter((f: any) => f.id === 'f-manuell-slot').length === 1 && bVoll.eigenFehl.length === 3 && bKurz.eigenFehl.length === 3;
    return { ok, soll: 'Manuelle Fehlzeiten (auch im selben Slot wie WebUntis) und manuelle Verspaetungen bleiben bei Voll- und Kurzabgleich unveraendert erhalten, keine Duplikate', ist: { voll: { ok: rVoll.ok, eigFehl: bVoll.eigenFehl.length, eigVersp: bVoll.eigenVersp.length }, kurz: { ok: rKurz.ok, eigFehl: bKurz.eigenFehl.length, eigVersp: bKurz.eigenVersp.length }, manuellSlotAnzahl: d.fehlzeiten.filter((f: any) => f.id === 'f-manuell-slot').length } };
  });

  await s.fallAsync('F3-18', 'funktion', 'Archivierter Kurs: fehlender WebUntis-Eintrag wird gewarnt, Automatik/Nein behalten den Eintrag', async () => {
    const d = basisDaten();
    d.fehlzeiten.push({ id: 'uf-alt', kursId: KURSE.archiv, schuelerId: 'p-alt', datum: '2026-11-04', beginn: '08:00', stunden: 1, status: 'E', ausfall: undefined, quelle: 'untis', grund: 'K' });
    const p = standardPaket(d, { fehlzeiten: [], verspaetungen: [] });
    const c = datencheck(d, p);
    const vor = zustand(d);
    const rAuto = sync(kopie(d), p);
    const dNein = kopie(d); const rNein = sync(dNein, p, () => false);
    const ok = c.warnungen.some((w: string) => /Alte Klasse Englisch|KBM 25-1 Englisch/.test(w) && /fehlen/.test(w)) && !rAuto.ok && !rNein.ok && zustand(dNein) === vor && d.fehlzeiten.some((f: any) => f.id === 'uf-alt');
    return { ok, soll: 'Ein alter WebUntis-Eintrag in einem archivierten Kurs gilt nicht als still verschwunden: Warnung nennt den Kurs; Automatik und Nein behalten den Eintrag', ist: { warnungen: c.warnungen, auto: { ok: rAuto.ok, art: rAuto.art, text: rAuto.text.slice(0, 120) }, neinUnveraendert: zustand(dNein) === vor } };
  });

  await s.fallAsync('F3-19', 'funktion', 'Klassenleitung fehlt im Abruf: Warnung und Automatikstopp', async () => {
    const d = basisDaten();
    d.einstellungen.leitung = { abgerufen: '2026-11-10T09:00:00.000Z', klassen: [{ klasseId: 61, name: 'KBM 26-1', quelle: 'untis', schueler: [{ untisId: 5101, vorname: 'Lara', nachname: 'Probe' }], liste: 'export', gehalten: 2, geplant: 2, von: HALBJAHR_VON, bis: HALBJAHR_BIS, fehl: [], versp: [] }] } as any;
    const p = standardPaket(d, { fehlzeiten: [], verspaetungen: [] });
    p.leitung = [];
    const c = datencheck(d, p);
    const vor = zustand(d);
    const rAuto = sync(d, p);
    const ok = c.warnungen.some((w: string) => /Klassenleitung KBM 26-1 fehlt im Abruf/.test(w)) && !rAuto.ok && zustand(d) === vor;
    return { ok, soll: 'Ist der Abruf ausdruecklich ohne Klassenleitungsdaten (leitung leer) und war vorher eine Klasse gefuehrt, warnt datencheck und die Automatik stoppt ohne Aenderung', ist: { warnungen: c.warnungen, auto: { ok: rAuto.ok, art: rAuto.art, text: rAuto.text.slice(0, 140) }, unveraendert: zustand(d) === vor } };
  });

  await s.fallAsync('F3-20', 'funktion', 'Ausfall als gemeldete Abweichung kein Verlust; Ferien werden uebernommen', async () => {
    const d = basisDaten();
    d.kurse.find((k: any) => k.id === KURSE.eng).untisStunden = ['2026-11-10|08:00|08:45', '2026-11-12|08:00|08:45'];
    const p = standardPaket(d, {
      termine: [{ key: '61-10', datum: '2026-11-12', beginn: '08:00', ende: '08:45' }],
      ausfaelle: [{ key: '61-10', datum: '2026-11-10', beginn: '08:00' }],
      fehlzeiten: [], verspaetungen: []
    });
    p.ferien = [{ name: 'Herbstferien', von: '2026-10-12', bis: '2026-10-23' }];
    const c = datencheck(d, p);
    const vor = zustand(d);
    const rAuto = sync(kopie(d), p);
    const rJa = sync(d, p, () => true);
    const ok = c.warnungen.every((w: string) => !/Unterrichtstermine fehlen/.test(w)) && rJa.ok && JSON.stringify(d.kurse.find((k: any) => k.id === KURSE.eng).untisStunden) === JSON.stringify(['2026-11-12|08:00|08:45']) &&
      d.einstellungen.ferien?.[0]?.name === 'Herbstferien' && rAuto.ok;
    return { ok, soll: 'Ein als Ausfall gemeldeter Termin ist keine stille Kuerzung: keine Terminverlust-Warnung, der Plan wird mit Zustimmung auf den verbleibenden Termin gesetzt; Ferien aus dem Abruf werden gespeichert', ist: { warnungen: c.warnungen, autoOk: rAuto.ok, jaOk: rJa.ok, plan: d.kurse.find((k: any) => k.id === KURSE.eng).untisStunden, ferien: d.einstellungen.ferien } };
  });

  await s.fallAsync('F3-21', 'funktion', 'Loeschung auf drei unabhaengigen Kopien: Automatik und Nein unveraendert, Ja genau definiert', async () => {
    const { d } = weltMit([fz({ datum: '2026-11-04' }), fz({ datum: '2026-11-05' })], []);
    const p = standardPaket(d, { fehlzeiten: [fz({ datum: '2026-11-05' })], verspaetungen: [] });
    const vor = zustand(d);
    const dA = kopie(d), dN = kopie(d), dJ = kopie(d);
    const rA = sync(dA, p), rN = sync(dN, p, () => false), rJ = sync(dJ, p, () => true);
    const ja = untisBestand(dJ);
    const ok = !rA.ok && rA.art === 'Pruefstopp' && zustand(dA) === vor && !rN.ok && rN.art === 'Pruefstopp' && zustand(dN) === vor && rJ.ok && JSON.stringify(ja.fehl) === JSON.stringify(['uf5101-2026-11-05-08:00|E']) && dA !== dN && dN !== dJ;
    return { ok, soll: 'Drei unabhaengige Kopien fuer Automatik, manuelles Nein und manuelles Ja: erste zwei vollstaendig unveraendert, Ja uebernimmt nur die neue Liste (05.11.)', ist: { auto: { ok: rA.ok, art: rA.art, unveraendert: zustand(dA) === vor }, nein: { ok: rN.ok, art: rN.art, unveraendert: zustand(dN) === vor }, ja: { ok: rJ.ok, bestand: ja } } };
  });

  await s.fallAsync('F3-22', 'funktion', 'Pauschale Zustimmung beseitigt keinen Identitaetskonflikt (WebUntis)', async () => {
    const d = basisDaten();
    const p = standardPaket(d, { fehlzeiten: [fz()], verspaetungen: [] });
    p.schueler = p.schueler.map((u: any) => u.untisId === 5101 ? { ...u, vorname: 'Larissa', geburt: '2008-05-06' } : u);
    p.stammdaten = p.stammdaten.map((t: string) => t.replace(/5101\tLara\tProbe\tKBM 26-1\t2008-03-04/, '5101\tLarissa\tProbe\tKBM 26-1\t2008-05-06'));
    const vor = zustand(d); let gefragt = 0;
    const r = versuch(() => geprueftUebernehmen(d, p, WEB_OPT, () => { gefragt++; return true; }));
    const ok = !r.ok && gefragt === 0 && zustand(d) === vor && person(d, 'p-lara').vorname === 'Lara' && person(d, 'p-lara').geburt === '2008-03-04';
    return { ok, soll: 'Bei widerspruechlicher Identitaet stoppt der Abgleich vor der Datencheck-Rueckfrage; eine pauschale Zustimmung (immer true) kann den Identitaetskonflikt nicht beseitigen, Zustand unveraendert', ist: { gestoppt: !r.ok, text: r.text.slice(0, 160), gefragt, unveraendert: zustand(d) === vor } };
  });

  await s.fallAsync('F3-23', 'funktion', 'Zwei konkurrierende Abrufe: neueres Paket gewinnt, altes Paket danach als Pruefstopp abgewiesen', async () => {
    const d = basisDaten();
    const p1 = standardPaket(d, { fehlzeiten: [fz({ status: 'E' })], verspaetungen: [] }); p1.sequenz = 1;
    const p2 = standardPaket(d, { fehlzeiten: [fz({ status: 'UE' })], verspaetungen: [] }); p2.sequenz = 2;
    const r1 = sync(d, kopie(p1), () => true);
    const r2 = sync(d, kopie(p2), () => true);
    const nach2 = zustand(d);
    const rAlt = sync(d, kopie(p1), () => true);
    const ok = r1.ok && r2.ok && !rAlt.ok && rAlt.art === 'Pruefstopp' && /neuerer WebUntis-Abgleich/.test(rAlt.text) && zustand(d) === nach2 && untisBestand(d).fehl[0].endsWith('|UE');
    return { ok, soll: 'Erst Paket 1 (E), dann Paket 2 (UE) mit hoeherer Sequenz: UE gilt; erneutes Einspielen des alten Pakets 1 wird als Pruefstopp abgewiesen, Zustand und Status bleiben UE', ist: { paket1: r1.ok, paket2: r2.ok, altesPaket: { ok: rAlt.ok, art: rAlt.art, text: rAlt.text.slice(0, 140) }, bestand: untisBestand(d) } };
  });

  await s.fallAsync('F3-24', 'funktion', 'Rueckwaerts laufende Uhr: neueres Paket mit hoeherer Sequenz setzt Datenstand, altes Paket stoppt', async () => {
    const d = basisDaten();
    const p1 = standardPaket(d, { fehlzeiten: [fz({ status: 'E' })], verspaetungen: [] }); p1.sequenz = 1;
    const p2 = standardPaket(d, { fehlzeiten: [fz({ status: 'UE' })], verspaetungen: [] }); p2.sequenz = 2;
    uhr('2026-11-13T13:00:00+01:00'); const r1 = sync(d, kopie(p1), () => true);
    const ab1 = d.einstellungen.untis.abgerufen;
    uhr('2026-11-13T12:58:00+01:00'); const r2 = sync(d, kopie(p2), () => true);
    const ab2 = d.einstellungen.untis.abgerufen;
    const rAlt = sync(d, kopie(p1), () => true);
    const ok = r1.ok && r2.ok && !rAlt.ok && rAlt.art === 'Pruefstopp' && untisBestand(d).fehl[0].endsWith('|UE') && Date.parse(ab2) < Date.parse(ab1);
    return { ok, soll: 'Trotz rueckwaerts laufender Geraeteuhr darf das aeltere Paket den neueren Datenstand (UE) nicht ueberschreiben; der Zeitstempel rueckwaerts wird getrennt als offener Punkt gefuehrt', ist: { paket1: r1.ok, paket2: r2.ok, abgerufenVor: ab1, abgerufenNach: ab2, zeitstempelRueckwaerts: Date.parse(ab2) < Date.parse(ab1), altesPaket: { ok: rAlt.ok, art: rAlt.art }, bestand: untisBestand(d) }, gegenprobe: 'F3-25 Zeitstempel' };
  });

  await s.fallAsync('F3-25', 'funktion', 'Zeitstempel abgerufen springt bei rueckwaerts laufender Uhr zurueck (offener Punkt)', async () => {
    const d = basisDaten();
    const p1 = standardPaket(d, { fehlzeiten: [fz({ status: 'E' })], verspaetungen: [] }); p1.sequenz = 1;
    const p2 = standardPaket(d, { fehlzeiten: [fz({ status: 'UE' })], verspaetungen: [] }); p2.sequenz = 2;
    uhr('2026-11-13T13:00:00+01:00'); sync(d, kopie(p1), () => true);
    const ab1 = d.einstellungen.untis.abgerufen;
    uhr('2026-11-13T12:58:00+01:00'); sync(d, kopie(p2), () => true);
    const ab2 = d.einstellungen.untis.abgerufen;
    const rueck = Date.parse(ab2) < Date.parse(ab1);
    return { status: rueck ? 'fachlich offen' : 'bestanden', soll: 'Der Zeitstempel des letzten erfolgreichen Abrufs soll auch bei rueckwaerts laufender Uhr nicht zurueckgehen', ist: { abgerufenVor: ab1, abgerufenNach: ab2, rueckwaerts: rueck, datenstand: untisBestand(d) }, auswirkung: rueck ? 'Bekannter offener Punkt: abgerufen kommt aus der lokalen Uhr und springt zurueck; der Datenstand bleibt durch die Sequenz geschuetzt (F3-24).' : undefined };
  });

  await s.fallAsync('F3-26', 'funktion', 'Kuenstlich vertauschtes altes Paket nach Klon/Neuladen: Schutz greift nicht (nicht ueber Ein-Fenster-UI erreichbar)', async () => {
    const d = basisDaten();
    const p1 = standardPaket(d, { fehlzeiten: [fz({ status: 'E' })], verspaetungen: [] }); p1.sequenz = 1;
    const p2 = standardPaket(d, { fehlzeiten: [fz({ status: 'UE' })], verspaetungen: [] }); p2.sequenz = 2;
    sync(d, kopie(p1), () => true); sync(d, kopie(p2), () => true);
    const nach2 = zustand(d);
    const geladen = JSON.parse(zustand(d));
    const rAlt = sync(geladen, kopie(p1), () => true);
    return { status: 'fachlich offen', soll: 'Nach echtem Neuladen/Oeffnen darf ein altes Paket den neueren Stand nicht ueberschreiben; der WeakMap-Schutz ist an das Datenobjekt gebunden und ueberlebt einen Klon nicht. Ueber die Ein-Fenster-UI ist kein altes Paket mehr vorhanden (siehe F3-27).', ist: { nachPaket2: untisBestand(d), geklontUndAltesPaket: { ok: rAlt.ok, bestandDanach: untisBestand(geladen) }, zustandNach2Unveraendert: zustand(d) === nach2, uiErreichbar: false }, auswirkung: 'Nur kuenstlich (Klon mit altem Paket) reproduzierbar; kein aktueller Speicherweg fuer Pakete. Kein UI-Weg im selben Tab.' };
  });

  await s.fallAsync('F3-27', 'funktion', 'Tatsaechlich erreichbare Wege: parallele Abrufe im Tab gesperrt, altes Paket nach Neuladen nicht vorhanden', async () => {
    const d = basisDaten();
    let freigeben!: () => void;
    const warte = new Promise<void>((res) => (freigeben = res));
    const erster = starteUntisAbgleich(d, () => warte.then(() => 'fertig'));
    const zweiter = starteUntisAbgleich(d, async () => 'darf nicht laufen');
    freigeben();
    const eins = await erster;
    const danach = starteUntisAbgleich(d, async () => 'jetzt erlaubt');
    const ok = !!erster && zweiter === undefined && eins === 'fertig' && (await danach) === 'jetzt erlaubt';
    return { ok, soll: 'Ein zweiter paralleler Abgleich im selben Tab wird abgewiesen (undefined), bis der erste fertig ist; danach ist ein neuer Abgleich moeglich. Nach echtem Neuladen ist kein altes Paket im Speicher (nur F3-26 kuenstlich).', ist: { ersterGestartet: !!erster, zweiterAbgewiesen: zweiter === undefined, ergebnisErster: eins, danach: await danach } };
  });

  await s.fallAsync('F3-28', 'funktion', 'Kurzabgleich mit Fenster nach Halbjahresende: kein Verlust, aber abgerufen wird aktualisiert', async () => {
    const { d } = weltMit([fz({ datum: '2026-11-04' })], []);
    const p = standardPaket(d, { klassenbuchAb: '2027-03-01', fehlzeiten: [], verspaetungen: [] });
    const c = datencheck(d, p);
    const vollVor = d.einstellungen.untis.vollAbgerufen;
    const abVor = d.einstellungen.untis.abgerufen;
    uhr('2026-11-14T09:00:00+01:00');
    const r = sync(d, p, () => true);
    const b = untisBestand(d);
    const ok = c.warnungen.length === 0 && r.ok && b.fehl.length === 1 && b.fehl[0].startsWith('uf5101-2026-11-04-08:00') && d.einstellungen.untis.vollAbgerufen === vollVor && d.einstellungen.untis.abgerufen !== abVor;
    return { ok, soll: 'Ein Kurzfenster, das nach dem Halbjahresende beginnt, entfernt keine alten Eintraege und setzt vollAbgerufen nicht zurueck; der Abrufzeitpunkt wird aktualisiert (Beobachtung, kein Datenverlust)', ist: { warnungen: c.warnungen, ergebnis: r.ok ? 'ok' : r.text.slice(0, 120), bestand: b, vollAbgerufenGleich: d.einstellungen.untis.vollAbgerufen === vollVor, abgerufenGeaendert: d.einstellungen.untis.abgerufen !== abVor } };
  });
}
