// QA-1 DeepSeek: Halbjahrssimulation mit 23 Kalenderwochen, 25 Personen, zwei Klassen,
// Blockunterricht und wöchentlichem Unterricht. Feste Uhr, lokale Mocks, keine echten Daten.
// Aufruf (aus dem Repo-Wurzelverzeichnis):
//   TZ=Europe/Berlin node --experimental-strip-types docs/qa/deepseek/probe-verlauf.mts
import {
  SCHULJAHR, FERIEN, KLASSEN, LEHRER, PERSONEN, BERICHTSPALTEN,
  basisStundenplan, berichtCsvFuer, sollGehalten, tageVor, untisZahl,
  type FixtureStunde, type FixtureBuch
} from './fixture.ts';
import { machSitzung, schuelerAus, type Welt, type BuchZeile } from './mock.ts';
import { uhr, uhrEin, uhrAus, pruefer } from './qa.ts';
import { beispielDaten } from '../../../app/src/lib/beispiel.ts';
import { bekanntAus, holen, KURZ_TAGE } from '../../../app/src/lib/untisimport.ts';
import { datencheck, geprueftUebernehmen } from '../../../app/src/lib/untisimport/datencheck.ts';
import type { Daten } from '../../../app/src/lib/typen.ts';

const kind = (s: any) => (s.vorname + ' ' + s.nachname).trim();
const kursVon = (d: Daten, klasse: string, fach: string) => {
  const k = d.kurse.find((x) => x.klasse === klasse && x.fach === fach);
  if (!k) throw new Error(`Kurs fehlt: ${klasse} ${fach}`);
  return k;
};
const idsIn = (d: Daten, kurs: any) => kurs.schueler.map((id: string) => d.schueler.find((s) => s.id === id)?.untisId ?? 0).sort((a: number, b: number) => a - b);

// ---------- Pläne ----------
function planA(): FixtureStunde[] {
  const p = basisStundenplan();
  for (const s of p) {
    if (s.klasse === 1 && s.fach === 10 && s.datum === '2026-11-05' && s.beginn === 800) s.code = 'cancelled';
    if (s.klasse === 2 && s.fach === 10 && s.datum === '2026-11-23' && s.beginn === 800) s.code = 'cancelled';
    if (s.klasse === 1 && s.fach === 11 && s.datum === '2026-11-19' && s.beginn === 900) s.raum = 'R102';
  }
  p.push({ datum: '2026-11-24', beginn: 800, ende: 930, klasse: 2, fach: 10, raum: 'R201', code: 'irregular', lstext: 'Verlegung' });
  return p;
}
function planC(): FixtureStunde[] {
  const p = planA();
  for (const s of p) {
    if (s.klasse === 1 && s.datum === '2026-12-02') s.code = 'cancelled';
    if (s.klasse === 2 && s.fach === 11 && s.datum === '2026-12-02' && s.beginn === 1000) s.vertretung = true;
    if (s.klasse === 2 && s.fach === 12 && s.datum === '2026-12-04' && s.beginn === 800) s.code = 'cancelled';
    if (s.klasse === 2 && s.fach === 11 && s.datum === '2026-12-09' && s.beginn === 1000) s.raum = 'R202';
  }
  // Ganzer Blocktag verschoben: Mittwoch 02.12. fällt aus, nachgeholt am Dienstag 08.12.
  for (const [beginn, ende, fach] of [[800, 845, 10], [900, 1030, 11], [1100, 1230, 12]] as const) {
    p.push({ datum: '2026-12-08', beginn, ende, klasse: 1, fach, raum: fach === 12 ? 'R102' : 'R101', code: 'irregular', lstext: 'Verlegung' });
  }
  return p;
}
function planD(): FixtureStunde[] {
  const p = planC();
  for (const s of p) {
    if (s.klasse === 1 && s.fach === 10 && s.datum === '2027-01-14' && s.beginn === 800) s.code = 'cancelled';
    if (s.klasse === 2 && s.fach === 10 && s.datum === '2027-01-18' && s.beginn === 800) s.raum = 'R202';
  }
  return p;
}

// ---------- Klassenbuch ----------
const rohX999 = {
  studentId: 'X999', date: 20261103, startTime: 800, teacherIds: [LEHRER.id],
  excuseStatus: '', absenceReason: 'Abw oM', absentTime: 90
};
function buchA(): BuchZeile[] {
  const z = (studentId: number | string, datum: string, beginn: number, art: FixtureBuch['art'], extra: Partial<FixtureBuch> = {}): BuchZeile =>
    ({ studentId, datum, beginn, art, ...extra });
  return [
    z(1001, '2026-09-15', 800, 'offen'),
    z(1001, '2026-09-15', 800, 'offen'), // exakte Dublette
    z('B2', '2026-11-03', 800, 'E'),
    z(1002, '2026-11-03', 900, 'E'),
    z(1003, '2026-11-04', 800, 'UE'),
    z(1004, '2026-11-04', 900, 'offen'),
    z('B5', '2026-11-17', 900, 'E'),
    z(1006, '2026-11-18', 1100, 'E'),
    z(1007, '2026-11-18', 800, 'verspaetung', { minuten: 12 }),
    z(1010 + 2, '2026-11-19', 800, 'E'), // 1012
    z(1008, '2026-11-20', 900, 'UE'),
    z(1009, '2026-10-28', 800, 'offen'), // kein BFS-Unterricht an diesem Tag
    z(2001, '2026-11-02', 800, 'offen'),
    z(2002, '2026-11-04', 1000, 'E'),
    z(2003, '2026-11-09', 800, 'UE'),
    z(2003, '2026-11-09', 800, 'UE'), // Dublette
    z(2001, '2026-11-11', 1000, 'verspaetung', { minuten: 8 }),
    z(2004, '2026-11-16', 800, 'offen'),
    z(2005, '2026-11-18', 1000, 'E'),
    z(2006, '2026-11-25', 1000, 'verspaetung', { minuten: 5 }),
    z(2007, '2026-11-24', 800, 'offen'), // verschobene Stunde am 24.11.
    z(2008, '2026-10-14', 800, 'offen'), // in den Ferien
    { studentId: 'X999', datum: '2026-11-03', beginn: 800, art: 'offen', roh: rohX999 }
  ];
}
function treffe(rows: BuchZeile[], id: number | string, datum: string, beginn: number) {
  return rows.filter((r) => String(r.studentId) === String(id) && r.datum === datum && r.beginn === beginn);
}
function setzeArt(rows: BuchZeile[], id: number | string, datum: string, beginn: number, art: FixtureBuch['art']) {
  const t = treffe(rows, id, datum, beginn);
  if (!t.length) throw new Error(`Buch-Zeile fehlt: ${id} ${datum} ${beginn}`);
  for (const r of t) r.art = art;
}
function entferne(rows: BuchZeile[], id: number | string, datum: string, beginn: number) {
  const weg = new Set(treffe(rows, id, datum, beginn));
  if (!weg.size) throw new Error(`Buch-Zeile fehlt: ${id} ${datum} ${beginn}`);
  return rows.filter((r) => !weg.has(r));
}
function buchC(): BuchZeile[] {
  let r = buchA().map((x) => ({ ...x }));
  setzeArt(r, 1001, '2026-09-15', 800, 'UE'); // außerhalb des Kurzfensters
  setzeArt(r, 2001, '2026-11-02', 800, 'E'); // außerhalb
  setzeArt(r, 1004, '2026-11-04', 900, 'E'); // außerhalb
  setzeArt(r, 2004, '2026-11-16', 800, 'E'); // innerhalb
  setzeArt(r, 2007, '2026-11-24', 800, 'E'); // innerhalb
  r = entferne(r, 2005, '2026-11-18', 1000); // innerhalb gelöscht
  r.push({ studentId: 2009, datum: '2026-12-07', beginn: 800, art: 'E' });
  r.push({ studentId: 1010, datum: '2026-12-08', beginn: 800, art: 'offen' });
  r.push({ studentId: 2003, datum: '2026-12-02', beginn: 1000, art: 'E', teacherIds: [99] }); // Zeile der Vertretungskraft
  return r;
}
function buchC2(): BuchZeile[] {
  const r = buchC().map((x) => ({ ...x }));
  setzeArt(r, 2007, '2026-11-24', 800, 'UE');
  setzeArt(r, 1010, '2026-12-08', 800, 'E');
  return r;
}
function buchD(): BuchZeile[] {
  let r = buchC2().map((x) => ({ ...x }));
  setzeArt(r, 1003, '2026-11-04', 800, 'E'); // sehr späte Rückmeldung
  r = entferne(r, 1008, '2026-11-20', 900); // Korrektur außerhalb des Kurzfensters
  r.push({ studentId: 2002, datum: '2026-12-16', beginn: 1000, art: 'offen' });
  r.push({ studentId: 1011, datum: '2027-01-12', beginn: 900, art: 'E' });
  r.push({ studentId: 1014, datum: '2027-01-13', beginn: 800, art: 'offen' });
  r.push({ studentId: 1015, datum: '2027-01-18', beginn: 800, art: 'offen' });
  return r;
}

const buchTexte = (d: Daten, f: Daten['fehlzeiten'][number]) => {
  const s = d.schueler.find((x) => x.id === f.schuelerId)!;
  const k = d.kurse.find((x) => x.id === f.kursId)!;
  return `${s.untisId}|${k.klasse}|${k.fach}|${f.datum}|${f.beginn ?? ''}|${f.stunden}|${f.status}`;
};
const verspTexte = (d: Daten, v: Daten['verspaetungen'][number]) => {
  const s = d.schueler.find((x) => x.id === v.schuelerId)!;
  const k = d.kurse.find((x) => x.id === v.kursId)!;
  return `${s.untisId}|${k.klasse}|${k.fach}|${v.datum}|${v.ankunft}|${v.minuten}`;
};
const untisFehl = (d: Daten) => d.fehlzeiten.filter((f) => f.quelle === 'untis').map((f) => buchTexte(d, f)).sort();
const untisVersp = (d: Daten) => d.verspaetungen.filter((v) => v.quelle === 'untis').map((v) => verspTexte(d, v)).sort();
const kursStand = (d: Daten) => d.kurse.filter((k) => k.untis).map((k) => ({
  klasse: k.klasse, fach: k.fach, schueler: idsIn(d, k), gehalten: k.stundenGehalten,
  untisStunden: (k.untisStunden ?? []).length, wochenplan: d.stundenplan.filter((s) => s.kursId === k.id && s.quelle === 'untis').length
})).sort((a, b) => (a.klasse + a.fach).localeCompare(b.klasse + b.fach));
const leitungStand = (d: Daten) => (d.einstellungen.leitung?.klassen ?? []).map((k) => ({
  name: k.name, liste: k.liste, schueler: k.schueler.map((s) => s.untisId).sort((a, b) => a - b),
  fehl: k.fehl.map((f) => `${f.untisId}|${f.datum}|${f.beginn}|${f.stunden}|${f.status}|${f.fach ?? ''}`).sort(),
  versp: k.versp.map((v) => `${v.untisId}|${v.datum}|${v.minuten}`).sort(),
  gehalten: k.gehalten, geplant: k.geplant, planFehlt: !!k.planFehlt, teilstand: !!k.teilstand,
  basisSumme: (k.basis ?? []).reduce((n, b) => n + b.stunden, 0), basisAnzahl: (k.basis ?? []).length
}));

uhrEin();
const p = pruefer('Verlauf');

try {
  // ================= Phase A: erster Vollabgleich 25.11.2026 13:00 =================
  const T0 = '2026-11-25T13:00:00+01:00';
  uhr(T0);
  const basisDatum = new Date(T0);
  const d = beispielDaten(basisDatum);
  const wA: Welt = { plan: planA(), buch: buchA(), schueler: schuelerAus() };
  const sA = machSitzung(wA);
  const pA = await holen(sA.sitzung as any, () => {}, { leitung: { hand: [], listen: {} } });
  const eA = geprueftUebernehmen(d, pA, { beispielEntfernen: true, benutzer: 'lehrkraft', schule: 'testschule' });

  p.gleich('A: erster Vollimport Kennzahlen', [eA.kurseNeu, eA.schuelerNeu, eA.kurse, eA.schueler], [6, 25, 6, 25]);
  p.gleich('A: Personen mit WebUntis-Nummer', d.schueler.filter((s) => s.untisId !== undefined).length, 25);
  p.gleich('A: Geburtsdaten normalisiert', [1012, 1005, 1006, 1007, 2003, 2004, 2006].map((id) => d.schueler.find((s) => s.untisId === id)?.geburt), ['', '2008-05-06', '2008-06-07', '2008-07-08', '2009-06-07', '', '2008-08-15']);
  p.gleich('A: bestätigter Geburtstag aus Bericht (1003)', d.schueler.find((s) => s.untisId === 1003)?.geburt, '2008-02-21');
  p.gleich('A: gleichnamige Personen getrennt (Alex/Jonas)', [
    d.schueler.filter((s) => s.vorname === 'Alex' && s.nachname === 'Gleich').map((s) => s.untisId).sort(),
    d.schueler.filter((s) => s.vorname === 'Jonas' && s.nachname === 'Klein').map((s) => s.untisId).sort()
  ], [[1001, 2001], [2002, 2003]]);
  p.gleich('A: gehaltene Einheiten je Kurs (Nov 25)', Object.fromEntries(kursStand(d).map((k) => [`${k.klasse}|${k.fach}`, k.gehalten])), Object.fromEntries(Object.entries(sollGehalten(planA(), '2026-11-25')).sort()));
  p.gleich('A: gehaltene Einheiten handgerechnet', Object.fromEntries(kursStand(d).map((k) => [`${k.klasse}|${k.fach}`, k.gehalten])), {
    'BFS 26-1|Englisch': 14, 'BFS 26-1|Lernfeld': 6, 'BFS 26-1|Mathematik': 30,
    'FOS 26-1|Englisch': 24, 'FOS 26-1|Lernfeld': 11, 'FOS 26-1|Mathematik': 24
  });
  p.gleich('A: Klassenlisten', [
    idsIn(d, kursVon(d, 'BFS 26-1', 'Englisch')),
    idsIn(d, kursVon(d, 'FOS 26-1', 'Englisch'))
  ], [
    [1001, 1002, 1003, 1004, 1005, 1006, 1007, 1008, 1009, 1010, 1011, 1012, 1013, 1014, 1015],
    [2001, 2002, 2003, 2004, 2005, 2006, 2007, 2008, 2009, 2010]
  ]);
  p.gleich('A: Fehlzeiten Anzahl und Status', [eA.fehlzeiten, eA.offen, eA.verspaetungen], [15, 5, 3]);
  p.gleich('A: Fehlzeiten Liste', untisFehl(d), [
    '1001|BFS 26-1|Englisch|2026-09-15|08:00|1|offen',
    '1002|BFS 26-1|Englisch|2026-11-03|08:00|1|E',
    '1002|BFS 26-1|Mathematik|2026-11-03|09:00|2|E',
    '1003|BFS 26-1|Englisch|2026-11-04|08:00|1|UE',
    '1004|BFS 26-1|Mathematik|2026-11-04|09:00|2|offen',
    '1005|BFS 26-1|Mathematik|2026-11-17|09:00|2|E',
    '1006|BFS 26-1|Lernfeld|2026-11-18|11:00|2|E',
    '1012|BFS 26-1|Englisch|2026-11-19|08:00|1|E',
    '1008|BFS 26-1|Mathematik|2026-11-20|09:00|2|UE',
    '2001|FOS 26-1|Englisch|2026-11-02|08:00|2|offen',
    '2002|FOS 26-1|Mathematik|2026-11-04|10:00|2|E',
    '2003|FOS 26-1|Englisch|2026-11-09|08:00|2|UE',
    '2004|FOS 26-1|Englisch|2026-11-16|08:00|2|offen',
    '2005|FOS 26-1|Mathematik|2026-11-18|10:00|2|E',
    '2007|FOS 26-1|Englisch|2026-11-24|08:00|2|offen'
  ].sort());
  p.gleich('A: Verspätungen', untisVersp(d), [
    '1007|BFS 26-1|Englisch|2026-11-18|08:12|12',
    '2001|FOS 26-1|Mathematik|2026-11-11|10:08|8',
    '2006|FOS 26-1|Mathematik|2026-11-25|10:05|5'
  ]);
  p.gleich('A: Dubletten im Klassenbuch zusammengeführt', [untisFehl(d).filter((x) => x.startsWith('1001|')).length, untisFehl(d).filter((x) => x.startsWith('2003|')).length], [1, 1]);
  p.gleich('A: unklare Zeile und Zeilen ohne eigenen Plan', [pA.unklar, pA.ohnePlan], [1, 2]);
  p.gleich('A: Ausfälle gespeichert', [...(d.einstellungen.untis?.ausfaelle ?? [])].sort(), ['uk1-10|2026-11-05|08:00', 'uk2-10|2026-11-23|08:00']);
  p.gleich('A: Wochenplan enthält die verschobene Einzelstunde nicht', (pA.stunden ?? []).filter((s) => s.key === 'uk2-10' && s.tag === 2).length, 0);
  p.gleich('A: Raumwechsel im Tagesplan', pA.tage?.find((t) => t.datum === '2026-11-19' && t.beginn === '09:00' && t.key === '1-11')?.raum, 'R102');
  p.gleich('A: verschobene Stunde im Tagesplan', [
    pA.tage?.some((t) => t.datum === '2026-11-23' && t.ausfall),
    pA.tage?.find((t) => t.datum === '2026-11-24' && t.beginn === '08:00')?.vertretung
  ], [true, true]);
  p.gleich('A: Ferien übernommen', d.einstellungen.ferien?.map((f) => [f.name, f.von, f.bis]), FERIEN.map((f) => [f.name, f.von, f.bis]));
  p.gleich('A: Geburtsdaten-Zähler', eA.geburtsdaten, 23);
  p.gleich('A: Klassenleitung BFS', leitungStand(d), [{
    name: 'BFS 26-1', liste: 'export',
    schueler: [1001, 1002, 1003, 1004, 1005, 1006, 1007, 1008, 1009, 1010, 1011, 1012, 1013, 1014, 1015],
    fehl: [
      '1001|2026-09-15|08:00|1|offen|Englisch',
      '1002|2026-11-03|08:00|1|E|Englisch',
      '1002|2026-11-03|09:00|2|E|Mathematik',
      '1003|2026-11-04|08:00|1|UE|Englisch',
      '1004|2026-11-04|09:00|2|offen|Mathematik',
      '1005|2026-11-17|09:00|2|E|Mathematik',
      '1006|2026-11-18|11:00|2|E|Lernfeld',
      '1008|2026-11-20|09:00|2|UE|Mathematik',
      '1012|2026-11-19|08:00|1|E|Englisch'
    ].sort(),
    versp: ['1007|2026-11-18|12'],
    gehalten: 50, geplant: 84, planFehlt: false, teilstand: false, basisSumme: 50, basisAnzahl: 32
  }]);

  // Lokale Bearbeitungen
  const fosEn = kursVon(d, 'FOS 26-1', 'Englisch');
  fosEn.zellen[`${fosEn.leistungen[0].id}:u2001`] = { wert: 11, stern: 'lokal' };
  fosEn.sitzplan!.belegung[3] = 'u2001';
  fosEn.lernstoff['2026-11-02'] = { text: 'Lokaler Lernstoff', datum: '2026-11-02' } as any;
  fosEn.uebergang = { text: 'Lokaler Übergang', datum: '2026-11-10' } as any;
  d.mitarbeit.push({ id: 'm1', kursId: fosEn.id, schuelerId: 'u2001', zeit: '2026-11-10T08:00', stufe: 2, notiz: 'lokal' } as any);
  d.notizen.push({ id: 'n1', schuelerId: 'u2001', text: 'Lokale Notiz', zeit: '2026-11-10T08:00' } as any);
  d.fehlzeiten.push({ id: 'eigen-1', kursId: fosEn.id, schuelerId: 'u2009', datum: '2026-11-10', stunden: 2, status: 'E', grund: 'eigene Erfassung', beginn: '08:00' } as any);
  d.verspaetungen.push({ id: 'eigen-v1', kursId: fosEn.id, schuelerId: 'u2010', datum: '2026-11-10', ankunft: '08:05', minuten: 5 } as any);
  const bfsEn = kursVon(d, 'BFS 26-1', 'Englisch');
  bfsEn.zellen[`${bfsEn.leistungen[0].id}:u1015`] = { wert: 9 }; // lokale Note der später wechselnden Person
  const notenVorher = JSON.stringify(fosEn.zellen);
  const sitzVorher = JSON.stringify(fosEn.sitzplan);
  const lokalStand = JSON.stringify({ mitarbeit: d.mitarbeit.length, notizen: d.notizen.length, eigeneFehl: d.fehlzeiten.filter((f) => f.id === 'eigen-1').length, eigeneVersp: d.verspaetungen.filter((v) => v.id === 'eigen-v1').length });
  const dA = structuredClone(d);

  // ================= Phase B: identischer zweiter Vollabgleich 25.11.2026 15:00 =================
  uhr('2026-11-25T15:00:00+01:00');
  const sB = machSitzung(wA);
  const pB = await holen(sB.sitzung as any, () => {}, { bekannt: bekanntAus(d), leitung: { hand: [], listen: {} } });
  const cB = datencheck(d, pB);
  const eB = geprueftUebernehmen(d, pB, { beispielEntfernen: true, benutzer: 'lehrkraft', schule: 'testschule' });
  p.gleich('B: zweiter Import ohne Neuheiten', [eB.kurseNeu, eB.schuelerNeu, eB.kurse, eB.schueler, cB.warnungen], [0, 0, 6, 25, []]);
  p.gleich('B: keine Dubletten, gleiche Listen', [untisFehl(d).length, untisVersp(d).length, JSON.stringify(kursStand(d)) === JSON.stringify(kursStand(dA))], [15, 3, true]);
  p.gleich('B: lokale Bearbeitungen erhalten', [JSON.stringify(kursVon(d, 'FOS 26-1', 'Englisch').zellen) === notenVorher, JSON.stringify(kursVon(d, 'FOS 26-1', 'Englisch').sitzplan) === sitzVorher, JSON.stringify({ mitarbeit: d.mitarbeit.length, notizen: d.notizen.length, eigeneFehl: d.fehlzeiten.filter((f) => f.id === 'eigen-1').length, eigeneVersp: d.verspaetungen.filter((v) => v.id === 'eigen-v1').length }) === lokalStand], [true, true, true]);
  p.gleich('B: Lernstoff und Übergang erhalten', [kurseVon(d, fosEn.id).lernstoff['2026-11-02']?.text, kurseVon(d, fosEn.id).uebergang?.text], ['Lokaler Lernstoff', 'Lokaler Übergang']);

  // ================= Phase C: Kurzabgleich 09.12.2026 13:00 =================
  uhr('2026-12-09T13:00:00+01:00');
  const abC = tageVor('2026-12-09', KURZ_TAGE);
  const wC: Welt = {
    plan: planC(), buch: buchC(), schueler: schuelerAus(),
    berichtOpt: { geburt: { 1003: '21.02.2008' } }
  };
  const sC = machSitzung(wC);
  const pC = await holen(sC.sitzung as any, () => {}, { bekannt: bekanntAus(d), leitung: { hand: [], listen: {} }, ab: abC });
  const cC = datencheck(d, pC);
  const eC = geprueftUebernehmen(d, pC, { beispielEntfernen: true, benutzer: 'lehrkraft', schule: 'testschule' });
  p.gleich('C: Kurzfenster', [abC, pC.klassenbuchAb, cC.kurz, cC.warnungen], ['2026-11-11', '2026-11-11', true, []]);
  p.gleich('C: Kurzabruf enthält alte Zeile nicht', pC.fehlzeiten.some((f) => f.datum === '2026-09-15' || f.datum === '2026-11-02' || f.datum === '2026-11-04'), false);
  p.gleich('C: gehaltene Einheiten nach Kurzabgleich (handgerechnet)', Object.fromEntries(kursStand(d).map((k) => [`${k.klasse}|${k.fach}`, k.gehalten])), {
    'BFS 26-1|Englisch': 19, 'BFS 26-1|Lernfeld': 8, 'BFS 26-1|Mathematik': 40,
    'FOS 26-1|Englisch': 28, 'FOS 26-1|Lernfeld': 12, 'FOS 26-1|Mathematik': 26
  });
  p.gleich('C: gehaltene Einheiten gegen unabhängige Sollrechnung', Object.fromEntries(kursStand(d).map((k) => [`${k.klasse}|${k.fach}`, k.gehalten])), Object.fromEntries(Object.entries(sollGehalten(planC(), '2026-12-09')).sort()));
  p.gleich('C: Fehlzeiten nach Kurzabgleich (alte bleiben, neue drin, gelöschte weg)', untisFehl(d), [
    '1001|BFS 26-1|Englisch|2026-09-15|08:00|1|offen',
    '1002|BFS 26-1|Englisch|2026-11-03|08:00|1|E',
    '1002|BFS 26-1|Mathematik|2026-11-03|09:00|2|E',
    '1003|BFS 26-1|Englisch|2026-11-04|08:00|1|UE',
    '1004|BFS 26-1|Mathematik|2026-11-04|09:00|2|offen',
    '1005|BFS 26-1|Mathematik|2026-11-17|09:00|2|E',
    '1006|BFS 26-1|Lernfeld|2026-11-18|11:00|2|E',
    '1012|BFS 26-1|Englisch|2026-11-19|08:00|1|E',
    '1008|BFS 26-1|Mathematik|2026-11-20|09:00|2|UE',
    '1010|BFS 26-1|Englisch|2026-12-08|08:00|1|offen',
    '2001|FOS 26-1|Englisch|2026-11-02|08:00|2|offen',
    '2002|FOS 26-1|Mathematik|2026-11-04|10:00|2|E',
    '2003|FOS 26-1|Englisch|2026-11-09|08:00|2|UE',
    '2004|FOS 26-1|Englisch|2026-11-16|08:00|2|E',
    '2007|FOS 26-1|Englisch|2026-11-24|08:00|2|E',
    '2009|FOS 26-1|Englisch|2026-12-07|08:00|2|E'
  ].sort());
  p.gleich('C: Ausfall/Vertretung/Verschiebung im Kurzabgleich', [
    pC.ausfaelle.some((a) => a.datum === '2026-12-02' && a.key === '1-10'),
    pC.ausfaelle.some((a) => a.datum === '2026-12-02' && a.key === '2-11'),
    pC.tage?.find((t) => t.datum === '2026-12-02' && t.key === '2-11')?.abgegeben,
    pC.tage?.some((t) => t.datum === '2026-12-08' && t.beginn === '08:00' && t.key === '1-10' && t.vertretung),
    pC.tage?.find((t) => t.datum === '2026-12-09' && t.key === '2-11' && t.beginn === '10:00')?.raum
  ], [true, true, true, true, 'R202']);
  p.gleich('C: Zeile der Vertretungskraft wird nicht übernommen', pC.fehlzeiten.some((f) => f.datum === '2026-12-02' && f.untisId === 2003), false);
  p.gleich('C: Verspätungen erhalten', untisVersp(d), [
    '1007|BFS 26-1|Englisch|2026-11-18|08:12|12',
    '2001|FOS 26-1|Mathematik|2026-11-11|10:08|8',
    '2006|FOS 26-1|Mathematik|2026-11-25|10:05|5'
  ]);
  p.gleich('C: Klassenleitung gemischt (alte Zeilen bis 11.11. bleiben, neue ab 11.11.)', (() => { const k = d.einstellungen.leitung?.klassen[0]; return [k?.fehl.length, k?.fehl.filter((f) => f.datum < '2026-11-11').length, k?.fehl.some((f) => f.datum === '2026-12-08'), k?.fehl.some((f) => f.datum === '2026-11-18' && f.untisId === 2005)]; })(), [10, 5, true, false]);
  p.gleich('C: lokale Bearbeitungen erhalten', [JSON.stringify(kursVon(d, 'FOS 26-1', 'Englisch').zellen) === notenVorher, JSON.stringify({ mitarbeit: d.mitarbeit.length, notizen: d.notizen.length, eigeneFehl: d.fehlzeiten.filter((f) => f.id === 'eigen-1').length, eigeneVersp: d.verspaetungen.filter((v) => v.id === 'eigen-v1').length }) === lokalStand], [true, true]);
  p.gleich('C: Ergebniszähler', [eC.fehlzeiten, eC.offen, eC.verspaetungen], [16, 4, 3]);

  // ================= Phase C2: zweiter Kurzabgleich 09.12.2026 16:00 =================
  uhr('2026-12-09T16:00:00+01:00');
  const wC2: Welt = { ...wC, buch: buchC2() };
  const sC2 = machSitzung(wC2);
  const pC2 = await holen(sC2.sitzung as any, () => {}, { bekannt: bekanntAus(d), leitung: { hand: [], listen: {} }, ab: abC });
  const cC2 = datencheck(d, pC2);
  const eC2 = geprueftUebernehmen(d, pC2, { beispielEntfernen: true, benutzer: 'lehrkraft', schule: 'testschule' });
  p.gleich('C2: zweiter Kurzabgleich aktualisiert Status', [cC2.warnungen, untisFehl(d).find((x) => x.startsWith('2007|')), untisFehl(d).find((x) => x.startsWith('1010|')), eC2.fehlzeiten, eC2.offen], [[], '2007|FOS 26-1|Englisch|2026-11-24|08:00|2|UE', '1010|BFS 26-1|Englisch|2026-12-08|08:00|1|E', 16, 3]);

  // ================= Phase D: letzter Vollabgleich 20.01.2027 13:00 =================
  uhr('2027-01-20T13:00:00+01:00');
  const wD: Welt = {
    plan: planD(),
    buch: buchD(),
    bericht: (id) => {
      if (id === 1) return berichtCsvFuer('BFS 26-1', { ohne: [1015], name: { 1009: { vorname: 'Finn', nachname: 'Mohr-Neu' } }, geburt: { 1003: '' } });
      if (id === 2) return berichtCsvFuer('FOS 26-1', { klasse: { 1015: 'FOS 26-1' }, name: { 1009: { vorname: 'Finn', nachname: 'Mohr-Neu' } } });
      return null;
    },
    schueler: schuelerAus({
      name: { 1009: { vorname: 'Finn', nachname: 'Mohr-Neu' } },
      birth: { 1003: '' }
    })
  };
  const sD = machSitzung(wD);
  const pD = await holen(sD.sitzung as any, () => {}, { bekannt: bekanntAus(d), leitung: { hand: [], listen: {} } });
  const cD = datencheck(d, pD);
  const eD = geprueftUebernehmen(d, pD, { beispielEntfernen: true, benutzer: 'lehrkraft', schule: 'testschule' });
  p.gleich('D: Vollabgleich Kennzahlen', [eD.kurseNeu, eD.schuelerNeu, eD.kurse, eD.schueler, eD.aufgeraeumt, eD.umgezogen], [0, 0, 6, 25, 2, 1]);
  p.gleich('D: Warnungen', cD.warnungen, []);
  p.gleich('D: gehaltene Einheiten handgerechnet', Object.fromEntries(kursStand(d).map((k) => [`${k.klasse}|${k.fach}`, k.gehalten])), {
    'BFS 26-1|Englisch': 23, 'BFS 26-1|Lernfeld': 10, 'BFS 26-1|Mathematik': 50,
    'FOS 26-1|Englisch': 36, 'FOS 26-1|Lernfeld': 16, 'FOS 26-1|Mathematik': 34
  });
  p.gleich('D: gehaltene Einheiten gegen unabhängige Sollrechnung', Object.fromEntries(kursStand(d).map((k) => [`${k.klasse}|${k.fach}`, k.gehalten])), Object.fromEntries(Object.entries(sollGehalten(planD(), '2027-01-20')).sort()));
  p.gleich('D: Fehlzeiten final', untisFehl(d), [
    '1001|BFS 26-1|Englisch|2026-09-15|08:00|1|UE',
    '1002|BFS 26-1|Englisch|2026-11-03|08:00|1|E',
    '1002|BFS 26-1|Mathematik|2026-11-03|09:00|2|E',
    '1003|BFS 26-1|Englisch|2026-11-04|08:00|1|E',
    '1004|BFS 26-1|Mathematik|2026-11-04|09:00|2|E',
    '1005|BFS 26-1|Mathematik|2026-11-17|09:00|2|E',
    '1006|BFS 26-1|Lernfeld|2026-11-18|11:00|2|E',
    '1010|BFS 26-1|Englisch|2026-12-08|08:00|1|E',
    '1011|BFS 26-1|Mathematik|2027-01-12|09:00|2|E',
    '1012|BFS 26-1|Englisch|2026-11-19|08:00|1|E',
    '1014|BFS 26-1|Englisch|2027-01-13|08:00|1|offen',
    '2001|FOS 26-1|Englisch|2026-11-02|08:00|2|E',
    '2002|FOS 26-1|Mathematik|2026-11-04|10:00|2|E',
    '2002|FOS 26-1|Mathematik|2026-12-16|10:00|2|offen',
    '2003|FOS 26-1|Englisch|2026-11-09|08:00|2|UE',
    '2004|FOS 26-1|Englisch|2026-11-16|08:00|2|E',
    '2007|FOS 26-1|Englisch|2026-11-24|08:00|2|UE',
    '2009|FOS 26-1|Englisch|2026-12-07|08:00|2|E',
    '1015|FOS 26-1|Englisch|2027-01-18|08:00|2|offen'
  ].sort());
  p.gleich('D: Verspätungen final', untisVersp(d), [
    '1007|BFS 26-1|Englisch|2026-11-18|08:12|12',
    '2001|FOS 26-1|Mathematik|2026-11-11|10:08|8',
    '2006|FOS 26-1|Mathematik|2026-11-25|10:05|5'
  ]);
  p.gleich('D: Klassenzugehörigkeit nach Wechsel', [idsIn(d, kursVon(d, 'BFS 26-1', 'Englisch')).includes(1015), idsIn(d, kursVon(d, 'FOS 26-1', 'Englisch')).includes(1015)], [false, true]);
  p.gleich('D: Namensänderung ohne Dublette', [d.schueler.filter((s) => s.untisId === 1009).map((s) => kind(s)), d.schueler.filter((s) => s.vorname === 'Finn').length], [['Finn Mohr-Neu'], 1]);
  p.gleich('D: Geburtstag 1003 trotz leerem Bericht erhalten', d.schueler.find((s) => s.untisId === 1003)?.geburt, '2008-02-21');
  p.gleich('D: lokale Noten und Sitzplan erhalten (auch die der gewechselten Person)', [
    JSON.stringify(kursVon(d, 'FOS 26-1', 'Englisch').zellen) === notenVorher,
    JSON.stringify(kursVon(d, 'FOS 26-1', 'Englisch').sitzplan) === sitzVorher,
    kursVon(d, 'BFS 26-1', 'Englisch').zellen[`${kursVon(d, 'BFS 26-1', 'Englisch').leistungen[0].id}:u1015`]?.wert,
    d.fehlzeiten.some((f) => f.id === 'eigen-1'),
    d.verspaetungen.some((v) => v.id === 'eigen-v1')
  ], [true, true, 9, true, true]);
  p.gleich('D: Eintrittsdatum für gewechselte Person', kursVon(d, 'FOS 26-1', 'Englisch').eintritt?.u1015, '2027-01-20');
  p.gleich('D: Klassenleitung final', (() => { const k = d.einstellungen.leitung?.klassen[0]; return [k?.schueler.map((s) => s.untisId).sort((a, b) => a - b), k?.fehl.length, k?.fehl.some((f) => f.untisId === 1015), k?.fehl.some((f) => f.untisId === 1008)]; })(), [[1001, 1002, 1003, 1004, 1005, 1006, 1007, 1008, 1009, 1010, 1011, 1012, 1013, 1014], 11, false, false]);
  p.gleich('D: Zähler final', [eD.fehlzeiten, eD.offen, eD.verspaetungen, eD.geburtsdaten], [19, 3, 3, 23]);

  // ================= Frische Übernahme desselben Endstands =================
  const frisch = beispielDaten(new Date('2027-01-20T13:00:00+01:00'));
  const sF = machSitzung(wD);
  const pF = await holen(sF.sitzung as any, () => {}, { leitung: { hand: [], listen: {} } });
  const eF = geprueftUebernehmen(frisch, pF, { beispielEntfernen: true, benutzer: 'lehrkraft', schule: 'testschule' });
  const vergleich = (d: Daten) => ({
    kurse: d.kurse.filter((k) => k.untis).length,
    schueler: d.schueler.filter((s) => s.untisId !== undefined).length,
    kursStand: d.kurse.filter((k) => k.untis).map((k) => ({ klasse: k.klasse, fach: k.fach, schueler: idsIn(d, k), gehalten: k.stundenGehalten, untisStunden: (k.untisStunden ?? []).length, wochenplan: d.stundenplan.filter((s) => s.kursId === k.id && s.quelle === 'untis').length })).sort((a, b) => (a.klasse + a.fach).localeCompare(b.klasse + b.fach)),
    fehl: untisFehl(d), versp: untisVersp(d),
    ferien: d.einstellungen.ferien,
    ausfaelle: [...(d.einstellungen.untis?.ausfaelle ?? [])].sort(),
    leitung: leitungStand(d).map((k) => ({ ...k, schueler: k.schueler, fehl: k.fehl, versp: k.versp })),
    geburten: d.schueler.filter((s) => s.untisId !== undefined).map((s) => `${s.untisId}|${s.geburt}`).sort(),
    halbjahr: [d.einstellungen.untis?.halbjahrVon, d.einstellungen.untis?.halbjahrBis]
  });
  const ohneGeburten = (x: ReturnType<typeof vergleich>) => ({ ...x, geburten: x.geburten.map((g) => g.split('|')[0]) });
  const vD = vergleich(d), vF = vergleich(frisch);
  p.gleich('Frisch vs. inkrementell: fachlicher Bestand gleich (ohne Geburtsdatum-Historie)', ohneGeburten(vF), ohneGeburten(vD));
  p.gleich('Frisch vs. inkrementell: Geburtsdatum 1003 nur im inkrementellen Stand erhalten', [vD.geburten.find((g) => g.startsWith('1003|')), vF.geburten.find((g) => g.startsWith('1003|'))], ['1003|2008-02-21', '1003|']);
  p.gleich('Frisch: Kennzahlen', [eF.kurseNeu, eF.schuelerNeu, eF.kurse, eF.schueler, eF.fehlzeiten, eF.verspaetungen, eF.aufgeraeumt, eF.umgezogen], [6, 25, 6, 25, 19, 3, 0, 0]);

  // Abgleichmatrix als JSON (für den Bericht)
  const matrix = [
    { schritt: 'A Vollimport 25.11.2026 13:00', quelle: 'WebUntis-Mock A', personen: dA.schueler.filter((s) => s.untisId !== undefined).length, kurse: 6, fehlzeiten: 15, verspaetungen: 3, hinweis: 'Ausgangsstand' },
    { schritt: 'B Vollimport identisch 25.11.2026 15:00', quelle: 'WebUntis-Mock A', personen: eB.schueler, kurse: eB.kurse, fehlzeiten: eB.fehlzeiten, verspaetungen: eB.verspaetungen, hinweis: 'keine Dubletten, lokale Bearbeitungen erhalten' },
    { schritt: 'C Kurzabgleich 09.12.2026 13:00 (ab 11.11.)', quelle: 'WebUntis-Mock C, nur 28 Tage', personen: eC.schueler, kurse: eC.kurse, fehlzeiten: eC.fehlzeiten, verspaetungen: eC.verspaetungen, hinweis: 'alte Zeilen vor 11.11. behalten; gelöschte innerhalb entfernt' },
    { schritt: 'C2 Kurzabgleich 09.12.2026 16:00', quelle: 'WebUntis-Mock C2, nur 28 Tage', personen: eC2.schueler, kurse: eC2.kurse, fehlzeiten: eC2.fehlzeiten, verspaetungen: eC2.verspaetungen, hinweis: 'Statuswechsel innerhalb aktualisiert' },
    { schritt: 'D Vollimport 20.01.2027 13:00', quelle: 'WebUntis-Mock D (Klassenwechsel, Namensänderung)', personen: eD.schueler, kurse: eD.kurse, fehlzeiten: eD.fehlzeiten, verspaetungen: eD.verspaetungen, hinweis: 'alte Stände außerhalb Kurzfenster korrigiert' },
    { schritt: 'Frische Übernahme Endstand D', quelle: 'WebUntis-Mock D in leere Daten', personen: eF.schueler, kurse: eF.kurse, fehlzeiten: eF.fehlzeiten, verspaetungen: eF.verspaetungen, hinweis: 'fachlicher Bestand gleich dem inkrementellen Stand' }
  ];
  console.log('MATRIX ' + JSON.stringify(matrix));
  console.log('VERGLEICH_D_FRISCH ' + JSON.stringify({ gleichFachlich: JSON.stringify(ohneGeburten(vD)) === JSON.stringify(ohneGeburten(vF)), historieGeburt1003: [vD.geburten.find((g) => g.startsWith('1003|')), vF.geburten.find((g) => g.startsWith('1003|'))], eD: { aufgeraeumt: eD.aufgeraeumt, umgezogen: eD.umgezogen }, eF: { aufgeraeumt: eF.aufgeraeumt, umgezogen: eF.umgezogen } }));
} finally {
  uhrAus();
}
p.ende();
function kurseVon(d: Daten, id: string) { return d.kurse.find((k) => k.id === id)!; }
