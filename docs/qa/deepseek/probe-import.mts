// QA-1 DeepSeek: Import-Grenzfälle (IDs, Leserechte, leere/kaputte/verspätete Antworten, Abbruch, Wiederanlauf).
// Aufruf: TZ=Europe/Berlin node --experimental-strip-types docs/qa/deepseek/probe-import.mts
import { uhr, uhrEin, uhrAus, pruefer } from './qa.ts';
import { machSitzung, schuelerAus, type Welt } from './mock.ts';
import { planA, buchA } from './szenario.ts';
import { berichtCsvFuer, sollGehalten } from './fixture.ts';
import { beispielDaten } from '../../../app/src/lib/beispiel.ts';
import { bekanntAus, holen, KURZ_TAGE } from '../../../app/src/lib/untisimport.ts';
import { datencheck, geprueftUebernehmen, Pruefstopp } from '../../../app/src/lib/untisimport/datencheck.ts';
import { datumLesen, geburtsdatum } from '../../../app/src/lib/untisimport/geburtsdatum.ts';
import { abgleichArt, tageZurueck } from '../../../app/src/lib/untisauto.ts';
import { stundenbasis } from '../../../app/src/lib/hilfen.ts';
import type { Daten } from '../../../app/src/lib/typen.ts';

const opt = { beispielEntfernen: true, benutzer: 'lehrkraft', schule: 'testschule' };
const kursVon = (d: Daten, klasse: string, fach: string) => d.kurse.find((k) => k.klasse === klasse && k.fach === fach)!;
const idsIn = (d: Daten, k: any) => k.schueler.map((id: string) => d.schueler.find((s) => s.id === id)?.untisId ?? 0).sort((a: number, b: number) => a - b);
const fehlText = (d: Daten, f: Daten['fehlzeiten'][number]) => {
  const s = d.schueler.find((x) => x.id === f.schuelerId);
  const k = d.kurse.find((x) => x.id === f.kursId);
  return `${s?.id}|${s?.untisId}|${k?.klasse}|${f.datum}|${f.status}`;
};

const p = pruefer('Import');
uhrEin();
try {
  // ---------- Datumsformate ----------
  p.gleich('datumLesen Formate', [
    datumLesen('2008-01-15'), datumLesen('15.01.2008'), datumLesen('15.1.2008'), datumLesen('20080115'),
    datumLesen('2008-01-15T00:00:00.000Z'), datumLesen('2008-01-15 00:00:00'), datumLesen(20080115),
    datumLesen(' 15.01.2008 ')
  ], ['2008-01-15', '2008-01-15', '2008-01-15', '2008-01-15', '2008-01-15', '2008-01-15', '2008-01-15', '2008-01-15']);
  p.gleich('datumLesen ungültig/leer wird leer', [
    datumLesen('31.02.2008'), datumLesen('0000-00-00'), datumLesen('2008-13-01'), datumLesen('15/01/2008'), datumLesen('01012008'), datumLesen(''), datumLesen(null), datumLesen(undefined)
  ], ['', '', '', '', '', '', '', '']);
  p.gleich('geburtsdatum fällt auf gültiges Feld zurück', [
    geburtsdatum({ birthDate: '0000-00-00', birthday: '15.03.2008' }),
    geburtsdatum({ birthDate: '31.02.2008', birthdate: '2008-04-01' }),
    geburtsdatum({ birthDate: '2008-01-15T23:00:00-05:00' })
  ], ['2008-03-15', '2008-04-01', '2008-01-15']);

  // ---------- Vollabgleich-Takt ----------
  p.gleich('abgleichArt: Voll beim ersten Mal und an jedem neuen Kalendertag', [
    abgleichArt(undefined, new Date('2026-11-25T12:00:00+01:00')),
    abgleichArt('2026-11-25T07:00:00.000Z', new Date('2026-11-25T23:59:00+01:00')),
    abgleichArt('2026-11-25T07:00:00.000Z', new Date('2026-11-26T00:01:00+01:00')),
    abgleichArt('2026-11-25T22:59:00.000Z', new Date('2026-11-25T23:01:00.000Z'))
  ], ['voll', 'kurz', 'voll', 'voll']);
  p.gleich('tageZurueck: 28 Tage über Monats- und Jahreswechsel und Sommerzeit', [
    KURZ_TAGE, tageZurueck(28, new Date('2027-01-04T12:00:00+01:00')), tageZurueck(28, new Date('2027-03-29T12:00:00+02:00'))
  ], [28, '2026-12-07', '2027-03-01']);

  // ---------- Ausgangsdaten: Phase A voll importieren ----------
  uhr('2026-11-25T13:00:00+01:00');
  const wA: Welt = { plan: planA(), buch: buchA(), schueler: schuelerAus() };
  const d0 = beispielDaten(new Date());
  const p0 = await holen(machSitzung(wA).sitzung as any, () => {}, { leitung: { hand: [], listen: {} } });
  const e0 = geprueftUebernehmen(d0, p0, opt);
  const clone = (): Daten => structuredClone(d0);
  p.gleich('Ausgangsstand Phase A', [e0.kurse, e0.schueler, e0.fehlzeiten, e0.verspaetungen], [6, 25, 15, 3]);

  // ---------- Erster Import mit leerem Stundenplan ----------
  const dLeerPlan = beispielDaten(new Date());
  const sLeerPlan = machSitzung({ plan: [], buch: [], schueler: schuelerAus() });
  const pLeerPlan = await holen(sLeerPlan.sitzung as any, () => {}, {});
  const cLeerPlan = datencheck(dLeerPlan, pLeerPlan);
  const eLeerPlan = geprueftUebernehmen(dLeerPlan, pLeerPlan, opt);
  p.gleich('Leerer Stundenplan beim ersten Import wird als erfolgreicher Vollabgleich verbucht', [
    pLeerPlan.kurse.length, eLeerPlan.kurse, cLeerPlan.warnungen.length, !!dLeerPlan.einstellungen.untis?.vollAbgerufen, dLeerPlan.einstellungen.untis?.vollAbgerufen !== undefined
  ], [0, 0, 0, true, true]);
  // Derselbe Fall mit bekanntem Bestand wirft
  const dLeer2 = clone(); const vorLeer2 = JSON.stringify(dLeer2);
  let fehlerLeer2 = '';
  try { await holen(machSitzung({ plan: [], buch: [], schueler: schuelerAus() }).sitzung as any, () => {}, { bekannt: bekanntAus(dLeer2) }); }
  catch (e) { fehlerLeer2 = (e as Error).message; }
  p.gleich('Leerer Stundenplan mit Bestand bricht ab, kein Schreibzugriff', [fehlerLeer2.includes('keinen Stundenplan'), JSON.stringify(dLeer2) === vorLeer2], [true, true]);

  // ---------- Fehlende Schülerliste bei bestehendem Bestand ----------
  const dOhneS = clone(); const vorOhneS = JSON.stringify(dOhneS);
  let fehlerOhneS = '';
  try { await holen(machSitzung({ ...wA, schueler: [] }).sitzung as any, () => {}, { bekannt: bekanntAus(dOhneS) }); }
  catch (e) { fehlerOhneS = (e as Error).message; }
  p.gleich('Leere Schülerliste mit Bestand bricht ab, kein Schreibzugriff', [fehlerOhneS.includes('keine Schülerliste'), JSON.stringify(dOhneS) === vorOhneS], [true, true]);
  // Wiederanlauf nach Fehler
  const pNeu = await holen(machSitzung(wA).sitzung as any, () => {}, { bekannt: bekanntAus(dOhneS), leitung: { hand: [], listen: {} } });
  const eNeu = geprueftUebernehmen(dOhneS, pNeu, opt);
  p.gleich('Wiederanlauf nach Fehler liefert vollständiges Paket', [eNeu.kurse, eNeu.schueler, eNeu.fehlzeiten, eNeu.verspaetungen], [6, 25, 15, 3]);

  // ---------- Bericht fehlt (fehlende Leserechte) ----------
  const dB = clone();
  const wOhneBFS: Welt = { ...wA, bericht: (id) => id === 1 ? null : berichtCsvFuer('FOS 26-1') };
  const pOhneBFS = await holen(machSitzung(wOhneBFS).sitzung as any, () => {}, { bekannt: bekanntAus(dB) });
  const cOhneBFS = datencheck(dB, pOhneBFS);
  const eOhneBFS = geprueftUebernehmen(dB, pOhneBFS, opt);
  p.gleich('Fehlender BFS-Bericht: alte Listen bleiben, ohneBericht gemeldet, keine Warnung', [
    eOhneBFS.ohneBericht, idsIn(dB, kursVon(dB, 'BFS 26-1', 'Englisch')), idsIn(dB, kursVon(dB, 'FOS 26-1', 'Englisch')).length, cOhneBFS.warnungen
  ], [['BFS 26-1'], [1001, 1002, 1003, 1004, 1005, 1006, 1007, 1008, 1009, 1010, 1011, 1012, 1013, 1014, 1015], 10, []]);
  p.gleich('Fehlender Bericht: Geburtsdaten-Zähler sinkt trotz erhaltenem Bestand', [e0.geburtsdaten, eOhneBFS.geburtsdaten], [23, eOhneBFS.geburtsdaten]);
  p.wahr('Fehlender Bericht: Geburtsdaten-Zähler ist kleiner als vorher', eOhneBFS.geburtsdaten < e0.geburtsdaten);
  // Neuer Schüler nur im Klassenbuch, ohne Bericht
  const dNeu = clone();
  const wNeu: Welt = {
    ...wA,
    schueler: schuelerAus({ extra: [{ id: 1100, key: 'B99', foreName: 'Neu', longName: 'Zugang', name: 'Zugang', gender: 'male', birthDate: '2008-01-01' }] }),
    buch: [...buchA(), { studentId: 'B99', datum: '2026-11-17', beginn: 900, art: 'E', roh: { studentId: 'B99', date: 20261117, startTime: 900, teacherIds: [77], excuseStatus: 'entsch.', absenceReason: 'K', absentTime: 90 } }],
    bericht: (id) => id === 1 ? null : berichtCsvFuer('FOS 26-1')
  };
  const pNeuB = await holen(machSitzung(wNeu).sitzung as any, () => {}, { bekannt: bekanntAus(dNeu) });
  const eNeuB = geprueftUebernehmen(dNeu, pNeuB, opt);
  p.gleich('Neuer Schüler ohne Klassenbericht landet in keinem Kurs, wird aber angelegt', [
    dNeu.schueler.some((s) => s.untisId === 1100), idsIn(dNeu, kursVon(dNeu, 'BFS 26-1', 'Mathematik')).includes(1100), eNeuB.ohneBericht
  ], [true, false, ['BFS 26-1']]);

  // ---------- Unvollständige / leere / kaputte Klassenbuchantworten ----------
  const buchTrunc = buchA().filter((r) => !(
    (String(r.studentId) === '1001' && r.datum === '2026-09-15') ||
    ((String(r.studentId) === '1005' || String(r.studentId) === 'B5') && r.datum === '2026-11-17') ||
    (String(r.studentId) === '1012' && r.datum === '2026-11-19')
  ));
  const dTrunc = clone();
  const pTrunc = await holen(machSitzung({ ...wA, buch: buchTrunc }).sitzung as any, () => {}, { bekannt: bekanntAus(dTrunc) });
  const cTrunc = datencheck(dTrunc, pTrunc);
  const eTrunc = geprueftUebernehmen(dTrunc, pTrunc, opt);
  p.gleich('Abgeschnittenes Klassenbuch (3 von 15 fehlen) ersetzt still den Stand', [
    cTrunc.warnungen, pTrunc.fehlzeiten.length, eTrunc.fehlzeiten, dTrunc.fehlzeiten.filter((f) => f.quelle === 'untis' && ['1001|2026-09-15', '1005|2026-11-17', '1012|2026-11-19'].some((k) => { const s = dTrunc.schueler.find((x) => x.id === f.schuelerId); return `${s?.untisId}|${f.datum}` === k; })).length
  ], [[], 12, 12, 0]);
  // Leeres Klassenbuch -> Warnung, Automatik stoppt; Zustimmung wischt
  const dLeerB = clone(); const vorLeerB = JSON.stringify(dLeerB);
  const pLeerB = await holen(machSitzung({ ...wA, buch: [] }).sitzung as any, () => {}, { bekannt: bekanntAus(dLeerB) });
  const cLeerB = datencheck(dLeerB, pLeerB);
  let stoppLeerB: unknown;
  try { geprueftUebernehmen(dLeerB, pLeerB, opt); } catch (e) { stoppLeerB = e; }
  p.gleich('Leeres Klassenbuch: Warnung, Automatik stoppt ohne Schreibzugriff', [
    cLeerB.warnungen.some((w) => w.includes('15 von 15 bisherigen Fehlzeiteinträgen fehlen')), stoppLeerB instanceof Pruefstopp, JSON.stringify(dLeerB) === vorLeerB
  ], [true, true, true]);
  const dLeerJa = clone();
  let gefragt = '';
  const eLeerJa = geprueftUebernehmen(dLeerJa, pLeerB, opt, (t) => { gefragt = t; return true; });
  p.gleich('Leeres Klassenbuch mit Zustimmung: alle 15 Fehlzeiten weg, Warnung gespeichert', [eLeerJa.fehlzeiten, dLeerJa.fehlzeiten.filter((f) => f.quelle === 'untis').length, gefragt.includes('15 von 15'), gefragt.includes('Verspätungen'), dLeerJa.einstellungen.untis?.datencheck?.warnungen.length], [0, 0, true, true, 2]);

  // Kaputtes Format wirft und ändert nichts
  const kaputtAntworten: [string, any][] = [
    ['zwei Listen', { rows: [], meta: [] }],
    ['null', null],
    ['Zeile ohne Datum', [{ studentId: 'B2', startTime: 800 }]],
    ['Zeile ohne studentId', [{ date: 20261103, startTime: 800, teacherIds: [77] }]]
  ];
  for (const [name, antwort] of kaputtAntworten) {
    const dK = clone(); const vorK = JSON.stringify(dK);
    const sz = machSitzung(wA);
    const r0 = sz.sitzung.r;
    const szBad = { ...sz.sitzung, r: async (m: string, pp: any = {}) => m === 'getTimetableWithAbsences' ? antwort : r0(m, pp) };
    let text = '';
    let angewendet = 0;
    try { const pk = await holen(szBad as any, () => {}, { bekannt: bekanntAus(dK) }); geprueftUebernehmen(dK, pk, opt); angewendet++; } catch (e) { text = (e as Error).message; }
    p.gleich('Kaputte Klassenbuchantwort (' + name + ') bricht ab', [angewendet, text.includes('unbekanntes Format'), JSON.stringify(dK) === vorK], [0, true, true]);
  }

  // Verspätete Antwort: holen wartet; zwei Pakete außer Reihenfolge
  const wLangsam: Welt = { ...wA, delay: async (m) => { if (m === 'getTimetableWithAbsences') await new Promise((r) => setTimeout(r, 25)); } };
  const t0 = performance.now();
  const pLangsam = await holen(machSitzung(wLangsam).sitzung as any, () => {}, {});
  const dauer = performance.now() - t0;
  p.gleich('Verspätete Antwort wird abgewartet und vollständig gelesen', [dauer >= 20, pLangsam.fehlzeiten.length, pLangsam.klassenbuchAb], [true, 15, undefined]);
  // Welt alt: Status 2004 2026-11-16 offen; Welt neu: E
  const buchNeu = buchA().map((r) => r.studentId === 2004 && r.datum === '2026-11-16' ? { ...r, art: 'E' as const } : r);
  const pAlt = await holen(machSitzung(wA).sitzung as any, () => {}, { bekannt: bekanntAus(d0) });
  const pNeu2 = await holen(machSitzung({ ...wA, buch: buchNeu }).sitzung as any, () => {}, { bekannt: bekanntAus(d0) });
  const dOut = clone();
  geprueftUebernehmen(dOut, pNeu2, opt);
  const nachNeu = dOut.fehlzeiten.find((f) => f.datum === '2026-11-16' && f.schuelerId === 'u2004')?.status;
  geprueftUebernehmen(dOut, pAlt, opt); // älteres Paket trifft später ein
  const nachAlt = dOut.fehlzeiten.find((f) => f.datum === '2026-11-16' && f.schuelerId === 'u2004')?.status;
  p.gleich('Älteres Paket überschreibt neueren Status (keine Reihenfolgeprüfung)', [nachNeu, nachAlt], ['E', 'E']);

  // ---------- Doppelte IDs in getStudents ----------
  const dDupId = beispielDaten(new Date());
  const sDupId = machSitzung({ ...wA, schueler: schuelerAus({ extra: [{ id: 2002, key: 'F2b', foreName: 'Kopie', longName: 'Zwei', name: 'Zwei', gender: 'male', birthDate: '2009-06-07' }] }) });
  const pDupId = await holen(sDupId.sitzung as any, () => {}, { leitung: { hand: [], listen: {} } });
  const cDupId = datencheck(dDupId, pDupId);
  const eDupId = geprueftUebernehmen(dDupId, pDupId, opt);
  const s2002 = dDupId.schueler.filter((s) => s.untisId === 2002);
  p.gleich('Doppelte WebUntis-ID in getStudents: letzter Eintrag überschreibt Namen, keine Warnung', [
    s2002.length, s2002[0]?.vorname + ' ' + s2002[0]?.nachname, eDupId.schueler, cDupId.warnungen, eDupId.ohneBericht
  ], [1, 'Kopie Zwei', 25, [], []]);

  // ---------- Fehlende ID in getStudents trifft lokale Person ohne untisId ----------
  const dOhneId = beispielDaten(new Date());
  dOhneId.schueler.push({ id: 'lokal1', vorname: 'Eigene', nachname: 'Person', geschlecht: 'w', geburt: '2008-01-01', mailDienst: '' } as any);
  const wOhneId: Welt = {
    ...wA,
    schueler: schuelerAus({ extra: [{ key: 'Z9', foreName: 'Ohne', longName: 'Id', name: 'Id', gender: 'male', birthDate: '2008-01-01' }] }),
    buch: [...buchA(), { studentId: 'Z9', datum: '2026-11-03', beginn: 800, art: 'offen', roh: { studentId: 'Z9', date: 20261103, startTime: 800, teacherIds: [77], excuseStatus: '', absenceReason: 'Abw oM', absentTime: 90 } }]
  };
  const pOhneId = await holen(machSitzung(wOhneId).sitzung as any, () => {}, { leitung: { hand: [], listen: {} } });
  const eOhneId = geprueftUebernehmen(dOhneId, pOhneId, opt);
  const lokal = dOhneId.schueler.find((s) => s.id === 'lokal1')!;
  const fehlLokal = dOhneId.fehlzeiten.filter((f) => f.schuelerId === 'lokal1');
  p.gleich('Person ohne WebUntis-ID überschreibt lokale Person und bekommt deren Fehlzeit', [
    lokal.vorname + ' ' + lokal.nachname, lokal.untisId, fehlLokal.length, idsIn(dOhneId, kursVon(dOhneId, 'BFS 26-1', 'Englisch')).length, eOhneId.schueler
  ], ['Eigene Person', undefined, 0, 15, 26]);

  // ---------- Geänderte WebUntis-ID ----------
  const dWechsel = clone();
  const bfsM = kursVon(dWechsel, 'BFS 26-1', 'Mathematik');
  bfsM.zellen[`${bfsM.leistungen[0].id}:u1005`] = { wert: 7 };
  const wWechsel: Welt = {
    ...wA,
    schueler: schuelerAus().map((s) => s.id === 1005 ? { ...s, id: 1505 } : s),
    bericht: (id) => {
      if (id !== 1) return berichtCsvFuer('FOS 26-1');
      return berichtCsvFuer('BFS 26-1').split('\n').map((z) => z.startsWith('1005\t') ? z.replace(/^1005\t/, '1505\t') : z).join('\n');
    }
  };
  const pWechsel = await holen(machSitzung(wWechsel).sitzung as any, () => {}, { bekannt: bekanntAus(dWechsel), leitung: { hand: [], listen: {} } });
  const cWechsel = datencheck(dWechsel, pWechsel);
  const eWechsel = geprueftUebernehmen(dWechsel, pWechsel, opt);
  const ben = dWechsel.schueler.filter((s) => s.nachname === 'Fokus' && s.vorname === 'Ben');
  p.gleich('Geänderte ID: neue Person, alte bleibt mit lokaler Note, doppelt im Kurs', [
    ben.map((s) => s.id).sort(), ben.map((s) => s.untisId).sort(), cWechsel.warnungen, eWechsel.aufgeraeumt, dWechsel.schueler.filter((s) => s.untisId !== undefined).length,
    idsIn(dWechsel, kursVon(dWechsel, 'BFS 26-1', 'Mathematik')).filter((id) => id === 1005 || id === 1505).length
  ], [['u1005', 'u1505'], [1005, 1505], [], 2, 26, 2]);

  // ---------- Doppelte ID im Klassenbericht ----------
  const dRepDup = clone();
  const wRepDup: Welt = {
    ...wA,
    berichtOpt: { extra: [`2002\tJonas\tKlein\tFOS 26-1\t2008-05-06\t`] }
  };
  const pRepDup = await holen(machSitzung(wRepDup).sitzung as any, () => {}, { bekannt: bekanntAus(dRepDup), leitung: { hand: [], listen: {} } });
  const cRepDup = datencheck(dRepDup, pRepDup);
  const eRepDup = geprueftUebernehmen(dRepDup, pRepDup, opt);
  p.gleich('Doppelte ID im Bericht: ganzer Klassenbericht fällt still weg, alte Liste bleibt', [
    pRepDup.stammdaten.length, eRepDup.ohneBericht, cRepDup.warnungen, idsIn(dRepDup, kursVon(dRepDup, 'FOS 26-1', 'Englisch')).length
  ], [1, ['FOS 26-1'], [], 10]);

  // ---------- Geburtsdatum bleibt erhalten, wenn späteres Feld fehlt ----------
  const dGeb = clone();
  const wGeb: Welt = {
    ...wA,
    schueler: schuelerAus({ birth: { 1003: '' } }),
    berichtOpt: { geburt: { 1003: '' } }
  };
  const pGeb = await holen(machSitzung(wGeb).sitzung as any, () => {}, { bekannt: bekanntAus(dGeb) });
  geprueftUebernehmen(dGeb, pGeb, opt);
  p.gleich('Bestätigter Geburtstag bleibt trotz leerer Felder erhalten', dGeb.schueler.find((s) => s.untisId === 1003)?.geburt, '2008-02-21');


  // ---------- Abgeschnittener Stundenplan (nur bis 30.11.) wird nicht als Verlust erkannt ----------
  const dPlanKurz = clone();
  const planKurz = planA().filter((s) => s.datum <= '2026-11-30');
  const pPlanKurz = await holen(machSitzung({ ...wA, plan: planKurz }).sitzung as any, () => {}, { bekannt: bekanntAus(dPlanKurz) });
  const cPlanKurz = datencheck(dPlanKurz, pPlanKurz);
  const ePlanKurz = geprueftUebernehmen(dPlanKurz, pPlanKurz, opt);
  const vorherPlan = stundenbasis(d0, kursVon(d0, 'BFS 26-1', 'Englisch'), new Date('2026-11-25T13:00:00+01:00'));
  const nachherPlan = stundenbasis(dPlanKurz, kursVon(dPlanKurz, 'BFS 26-1', 'Englisch'), new Date('2026-11-25T13:00:00+01:00'));
  p.gleich('Abgeschnittener Stundenplan ersetzt geplante Stunden ohne Warnung', [
    cPlanKurz.warnungen, ePlanKurz.kurse, ePlanKurz.fehlzeiten, vorherPlan.geplant, nachherPlan.geplant
  ], [[], 6, 15, vorherPlan.geplant, vorherPlan.geplant]);

  // ---------- ID wird für eine andere Person wiederverwendet ----------
  const dReuse = clone();
  const bfsMReuse = kursVon(dReuse, 'BFS 26-1', 'Mathematik');
  bfsMReuse.zellen[`${bfsMReuse.leistungen[0].id}:u1005`] = { wert: 7 };
  const wReuse: Welt = {
    ...wA,
    schueler: schuelerAus().map((s) => s.id === 1005 ? { ...s, foreName: 'Neue', longName: 'Person', name: 'Person', birthDate: '' } : s),
    bericht: (id) => id === 1
      ? berichtCsvFuer('BFS 26-1').split('\n').map((z) => z.startsWith('1005\t') ? '1005\tNeue\tPerson\tBFS 26-1\t\t' : z).join('\n')
      : berichtCsvFuer('FOS 26-1')
  };
  const pReuse = await holen(machSitzung(wReuse).sitzung as any, () => {}, { bekannt: bekanntAus(dReuse) });
  const cReuse = datencheck(dReuse, pReuse);
  geprueftUebernehmen(dReuse, pReuse, opt);
  const sReuse = dReuse.schueler.find((s) => s.untisId === 1005)!;
  p.gleich('Wiederverwendete ID: bestätigter Geburtstag und lokale Note der alten Person bleiben an neuer Person hängen', [
    sReuse.vorname + ' ' + sReuse.nachname, sReuse.geburt, kursVon(dReuse, 'BFS 26-1', 'Mathematik').zellen[`${bfsMReuse.leistungen[0].id}:u1005`]?.wert, cReuse.warnungen
  ], ['Neue Person', '', undefined, []]);

  // ---------- Morgenimport: stundenGehalten zählt heute vorab ----------
  uhr('2026-11-04T07:30:00+01:00');
  const dMorgen = beispielDaten(new Date());
  const pMorgen = await holen(machSitzung(wA).sitzung as any, () => {}, {});
  const eMorgen = geprueftUebernehmen(dMorgen, pMorgen, opt);
  const bfsEnM = kursVon(dMorgen, 'BFS 26-1', 'Englisch');
  const bfsMueM = kursVon(dMorgen, 'BFS 26-1', 'Mathematik');
  const bfsLfM = kursVon(dMorgen, 'BFS 26-1', 'Lernfeld');
  const sollBis3 = sollGehalten(planA(), '2026-11-03');
  p.gleich('Morgenimport 07:30: stundenGehalten enthält die heutigen Stunden schon', [
    [bfsEnM.stundenGehalten, bfsMueM.stundenGehalten, bfsLfM.stundenGehalten].reduce((a, b) => a + b, 0),
    [sollBis3['BFS 26-1|Englisch'], sollBis3['BFS 26-1|Mathematik'], sollBis3['BFS 26-1|Lernfeld']].reduce((a, b) => a + b, 0),
    eMorgen.kurse
  ], [28, 23, 6]);
  const sbMorgen = stundenbasis(dMorgen, bfsEnM, new Date('2026-11-04T07:30:00+01:00'));
  p.gleich('stundenbasis mit Terminen korrigiert den Morgenimport', [sbMorgen.gehalten, bfsEnM.stundenGehalten], [7, 8]);
  const bfsOhneTermine = structuredClone(bfsEnM) as any;
  delete bfsOhneTermine.untisStunden;
  const dFallback: any = { ...dMorgen, kurse: [bfsOhneTermine] };
  p.gleich('Fallback ohne Termine übernimmt den zu hohen Morgenwert', stundenbasis(dFallback, bfsOhneTermine, new Date('2026-11-04T07:30:00+01:00')).gehalten, 8);
} finally {
  uhrAus();
}
p.ende();
