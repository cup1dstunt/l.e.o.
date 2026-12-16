// QA-1 DeepSeek: Kleine Import-Bausteine, Gegencheck und Zuordnung (ohne Netz).
// Aufruf: TZ=Europe/Berlin node --experimental-strip-types docs/qa/deepseek/probe-bausteine.mts
import { uhrEin, uhrAus, pruefer } from './qa.ts';
import {
  isoAusUntis, zeitAusUntis, minutenVon, einheiten, untisDatumAus, artAusUntis, geschlechtAus, tabelleLesen, profilAus
} from '../../../app/src/lib/untisimport/bausteine.ts';
import {
  wochenZustaende, webZustandFuer, wochenPruefungen, istPruefung, ohneMich, webSchluessel,
  schuelerIndex, kennungWaehlen, stundenWaehlen, zeitAusMinuten
} from '../../../app/src/lib/untisimport/gegencheck.ts';
import {
  pruefungenZuordnen, untisKey, tageZuordnen, KURZ_TAGE, istVertretung
} from '../../../app/src/lib/untisimport/abruf.ts';
import { auswerten } from '../../../app/src/lib/klassenleitung.ts';
import type { KlStunde } from '../../../app/src/lib/klassenleitung.ts';

const p = pruefer('Bausteine');
uhrEin();
try {
  // ---------- Umrechner ----------
  p.gleich('iso/zeit/minuten/einheiten', [isoAusUntis(20261118), zeitAusUntis(815), zeitAusUntis(45), minutenVon(930), einheiten(800, 845), einheiten(800, 930), einheiten(800, 910), einheiten(800, 900), untisDatumAus(new Date(2026, 10, 18, 12))], ['2026-11-18', '08:15', '00:45', 570, 1, 2, 2, 1, 20261118]);
  p.gleich('artAusUntis: Statusabbildung', [
    artAusUntis('entsch.', 'K', 90), artAusUntis('nicht entsch.', 'UE', 90), artAusUntis('', 'Abw oM', 90),
    artAusUntis('Verspätung', 'V (z)', 12), artAusUntis('', 'V (z)', 5), artAusUntis('', '', 0), artAusUntis(null, null, null)
  ], ['E', 'UE', 'offen', 'verspaetung', 'verspaetung', null, null]);
  p.gleich('artAusUntis: nur absentTime ohne Status wird offen, nicht verspätet', artAusUntis('', '', 15), 'offen');
  p.gleich('artAusUntis: Verspätung mit 0 Minuten bleibt verspätung', artAusUntis('Verspätung', '', 0), 'verspaetung');
  p.gleich('geschlechtAus', [geschlechtAus('f'), geschlechtAus('w'), geschlechtAus('m'), geschlechtAus('male'), geschlechtAus('divers'), geschlechtAus('')], ['w', 'w', 'm', 'm', 'd', 'd']);
  p.gleich('profilAus (FOS/OSZ/KA)', [profilAus('FOS 26-1', 'Englisch'), profilAus('BFS 26-1', 'Mathematik'), profilAus('KA 26-1', 'Mathematik'), profilAus('KA 26-1', 'Lernfeld')], ['FOS', 'OSZ', 'FOS', 'OSZ']);
  const csv = 'Name\tKlasse\tGeburt\n"a\tb"\tBFS 26-1\t15.01.2008\n"Mia ""M""\tOhne"\tFOS 26-1\t';
  p.gleich('tabelleLesen: Tabulator, Anführungszeichen, BOM', tabelleLesen('\uFEFF' + csv), [
    { Name: 'a\tb', Klasse: 'BFS 26-1', Geburt: '15.01.2008' }, { Name: 'Mia "M"\tOhne', Klasse: 'FOS 26-1', Geburt: '' }
  ]);
  p.gleich('tabelleLesen: Semikolon mit Komma im Kopf', tabelleLesen('a;b,c;d\n1;2;3'), [{ a: '1', 'b,c': '2', d: '3' }]);

  // ---------- Gegencheck Wochenansicht ----------
  const woche = {
    data: { result: { data: { elementPeriods: { 77: [
      { date: 20261102, startTime: 800, cellState: 'CANCEL', elements: [{ type: 1, id: 1 }] },
      { date: 20261102, startTime: 900, cellState: 'REGULAR', is: { free: true }, elements: [{ type: 1, id: 1 }] },
      { date: 20261103, startTime: 800, cellState: 'REGULAR', elements: [{ type: 1, id: 1 }, { type: 2, id: 99, state: 'ABSENT' }] },
      { date: 20261104, startTime: 800, cellState: 'REGULAR', elements: [{ type: 1, id: 1 }, { type: 2, id: 77, state: 'PRESENT' }, { type: 2, id: 99 }] },
      { date: 20261105, startTime: 800, cellState: 'EXAM', elements: [{ type: 1, id: 2 }] },
      { date: 20261106, startTime: 800, cellState: 'REGULAR', elements: [{ type: 1, id: 1 }] },
      { date: 20261106, startTime: 800, cellState: 'CANCEL', elements: [{ type: 1, id: 1 }] }
    ] } } } }
  };
  const wz = wochenZustaende(woche, 77);
  p.gleich('wochenZustaende: Ausfall, frei, vertreten, regulär, Unterricht gewinnt', [
    wz.get('20261102|800|1'), wz.get('20261102|900|1'), wz.get('20261103|800|1'), wz.get('20261104|800|1'), wz.get('20261105|800|2'), wz.get('20261106|800|1')
  ], ['ausfall', 'ausfall', 'vertreten', 'regulaer', 'regulaer', 'regulaer']);
  p.gleich('webZustandFuer: Schlüssel mit/ohne Klassen', [webZustandFuer(wz, 20261102, 800, [1]), webZustandFuer(wz, 20261102, 800, [1, 2]), webZustandFuer(wz, 20261105, 800, [2])], ['ausfall', undefined, 'regulaer']);
  p.gleich('wochenPruefungen und istPruefung', [wochenPruefungen(woche, 77).has(webSchluessel(20261105, 800, [2])), istPruefung({ lstype: 'ex' }), istPruefung({ lstext: 'Klassenarbeit' }), istPruefung({ lstext: 'normal' })], [true, true, true, false]);
  p.gleich('ohneMich: andere Lehrkraft, fehlende IDs, eigene ID', [
    ohneMich({ te: [{ id: 99, orgid: 77 }] }, 77), ohneMich({ te: [{ id: 77 }] }, 77), ohneMich({ te: [{ name: 'Abc' }] }, 77), ohneMich({ te: [] }, 77)
  ], [true, false, false, false]);
  p.gleich('istVertretung: code, Texte, lstype, orgid', [
    istVertretung({ code: 'irregular' }, 77), istVertretung({ lstext: 'Verlegung' }, 77), istVertretung({ substText: 'Vertretung' }, 77),
    istVertretung({ lstype: 'oh' }, 77), istVertretung({ te: [{ id: 99, orgid: 77 }] }, 77), istVertretung({ te: [{ id: 99 }] }, 77)
  ], [true, true, true, true, false, false]);
  p.gleich('zeitAusMinuten', [zeitAusMinuten(8 * 60 + 12), zeitAusMinuten(0)], ['08:12', '00:00']);
  const sp = [
    { key: 'a', start: 800, ende: 845, te: new Set(['77']) },
    { key: 'b', start: 800, ende: 930, te: new Set(['99']) }
  ];
  p.gleich('stundenWaehlen: Beginn in der Stunde, Lehrerpräferenz', [
    stundenWaehlen(sp as any, { startTime: 800, teacherIds: [99] }).map((x) => x.key),
    stundenWaehlen(sp as any, { startTime: 800, teacherIds: [77] }).map((x) => x.key),
    stundenWaehlen(sp as any, { startTime: 845, teacherIds: [] }).map((x) => x.key),
    stundenWaehlen(sp as any, { startTime: 930, teacherIds: [] }).length
  ], [['b'], ['a'], ['b'], 0]);
  const kenn = new Map<string, Set<string>>([['77', new Set(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'])], ['Abc', new Set(['1', '2'])] ]);
  p.gleich('kennungWaehlen: 30 %-Schwelle der Vorschläge, sonst 50 % bester', [kennungWaehlen(kenn, 10, ['Abc', '77']), kennungWaehlen(kenn, 10, ['Abc']), kennungWaehlen(new Map(), 0, ['x'])], ['77', '77', '']);
  const liste = [
    { id: 1, key: 'A', name: 'Anna', externKey: 'x1' },
    { id: 2, key: 'B', name: 'Anna', externKey: 'x2' },
    { id: 3, key: 'C', name: 'Bea', externKey: 'x3' }
  ];
  const finde = schuelerIndex(liste, ['A', 'B', 'C', 'C']);
  p.gleich('schuelerIndex: eindeutige Felder, doppelte Namen nicht raten', [
    finde('A')?.id, finde('x1')?.id, finde('Anna'), finde('C')?.id, finde('Z') ?? null
  ], [1, 1, undefined, 3, null]);

  // ---------- Prüfungen und Tage zuordnen ----------
  const kurseRef = [
    { key: '1-10', klasseId: 1, fachId: 10, klasse: 'BFS 26-1', fach: 'Englisch', fachKurz: 'E' },
    { key: '2-11', klasseId: 2, fachId: 11, klasse: 'FOS 26-1', fach: 'Mathematik', fachKurz: 'M' }
  ];
  const klassenNamen = new Map([[1, 'BFS 26-1'], [2, 'FOS 26-1']]);
  const faecher = new Map([[10, 'Englisch'], [11, 'Mathematik']]);
  const pruef = pruefungenZuordnen([
    { id: 1, examDate: 20261110, classes: [1], subject: 10, examType: 'Klausur', name: 'Klausur 1' },
    { id: 2, examDate: 20261111, classes: ['FOS 26-1'], subject: 'Mathematik', examType: 'Test' },
    { id: 3, examDate: 20261112, classes: [2], subject: 10, examType: 'Klausur' },
    { id: 4, examDate: 20261113, classes: [99], subject: 10, examType: 'Klausur' },
    { id: 1, examDate: 20261110, classes: [1], subject: 10, examType: 'Klausur', name: 'Doppelt' }
  ], kurseRef, klassenNamen, faecher);
  p.gleich('pruefungenZuordnen: eigene, fremde, unbekannte, Dublette', pruef.map((x) => [x.id, x.fremd, x.datum, x.keys]), [
    ['1', false, '2026-11-10', ['1-10']], ['2', false, '2026-11-11', ['2-11']], ['3', true, '2026-11-12', ['2-11']]
  ]);
  const tage = [
    { key: '1-10', datum: '2026-11-03', beginn: '08:00', ende: '08:45', titel: 'BFS 26-1 Englisch', klassen: [1], fachId: 10, klasse: 'BFS 26-1' },
    { key: '2-10', datum: '2026-11-03', beginn: '08:00', ende: '09:30', titel: 'zusammen', klassen: [1, 2], fachId: 10, klasse: 'BFS 26-1, FOS 26-1' }
  ];
  const dTage = { kurse: [{ id: 'uk1-10', untis: { klasseId: 1, fachId: 10 } }, { id: 'uk2-10', untis: { klasseId: 2, fachId: 10 } }] };
  const zu = tageZuordnen(dTage as any, tage as any, new Map([['1-10', 'uk1-10']]));
  p.gleich('tageZuordnen: direkt, zusammengelegt, fremde Klasse', zu.map((x) => [x.kursId ?? null, x.zusammen ?? '', (x as any).eigeneKlassen?.join(',') ?? '']), [
    ['uk1-10', '', ''], ['uk1-10', 'BFS 26-1, FOS 26-1', ''], ['uk2-10', 'BFS 26-1, FOS 26-1', '']
  ]);
  p.gleich('untisKey: zusammengelegte Klassen sortiert', [untisKey({ klasseId: 2, fachId: 10 }), untisKey({ klasseId: 2, fachId: 10, klassen: [3, 1] })], ['2-10', '1+3-10']);
  p.gleich('KURZ_TAGE', KURZ_TAGE, 28);

  // ---------- auswerten ohne Export: 2 Tage und 2 Fächer, Mehrheit ----------
  const stunde = (datum: number, start: number, ende: number, fach: string): KlStunde => ({ datum, start, ende, fach, lehrer: new Set(['77']), mehrere: false, ausfall: false });
  const zeilen = (sid: string, datum: number, start: number, fach: string) => {
    const s = stunde(datum, start, start + 45, fach);
    const st = { id: Number(sid.slice(1)), foreName: 'V', longName: 'N', name: 'N', gender: '' };
    return { z: { studentId: sid, date: datum, startTime: start, excuseStatus: '', absenceReason: 'Abw oM', absentTime: 45 }, s, lehrer: true, st } as any;
  };
  const roh = [
    zeilen('s1', 20261103, 800, 'Englisch'), zeilen('s1', 20261104, 800, 'Mathematik'),
    zeilen('s2', 20261103, 800, 'Englisch'), zeilen('s2', 20261104, 800, 'Englisch'),
    zeilen('s3', 20261103, 800, 'Englisch'), zeilen('s3', 20261103, 900, 'Mathematik'),
    zeilen('s4', 20261103, 800, 'Englisch'), zeilen('s4', 20261104, 800, 'Mathematik')
  ];
  const findeSt = (nr: unknown) => roh.find((x) => x.z.studentId === nr)?.st;
  const gesamt = new Map<string, number>([['s1', 2], ['s2', 2], ['s3', 2], ['s4', 10]]);
  const aw = auswerten(roh, findeSt, () => 'E', undefined, undefined, gesamt);
  p.gleich('auswerten ohne Export: mindestens 2 Tage, 2 Fächer, Mehrheit', [aw.liste, aw.schueler.map((s) => s.untisId), aw.fehl.length], ['klassenbuch', [1], 2]);
  p.ende();
} finally {
  uhrAus();
}
