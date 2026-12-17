import { datencheck, geprueftUebernehmen, Pruefstopp } from '../src/lib/untisimport/datencheck.ts';
// Prüft die Übernahme aus WebUntis ohne Netz, mit erfundenen Daten (V11).
// Aufruf: npm test
import { artAusUntis, istVertretung, ohneMich, wochenZustaende, webZustandFuer, wochenPruefungen, istPruefung, webSchluessel, tagPruefen, tagBericht, isoAusUntis, zeitAusUntis, einheiten, tabelleLesen, datumLesen, stammdatenEinlesen, uebernehmen, profilAus, geschlechtAus, kennungWaehlen, schuelerIndex, holen, untisKey, falscheKlasseEntfernen, bekanntAus, exportVermerken, gehoertInKurs, type Paket } from '../src/lib/untisimport.ts';
import { beispielDaten } from '../src/lib/beispiel.ts';
import { zerlegen } from '../src/lib/ablage.ts';
import { stundenbasis, fehlzeitenVon } from '../src/lib/hilfen.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

// Status (E94, E95)
gleich('entsch.', artAusUntis('entsch.', 'K', 90), 'E');
gleich('entsch. aPP', artAusUntis('entsch. aPP', 'aPP', 90), 'E');
gleich('nicht entsch.', artAusUntis('nicht entsch.', 'UE', 90), 'UE');
gleich('Verspätung', artAusUntis('Verspätung', 'V (z)', 10), 'verspaetung');
gleich('Verspätung ohne Status', artAusUntis('', 'V (nicht z)', 5), 'verspaetung');
gleich('offen', artAusUntis('', 'Abw oM', 90), 'offen');
gleich('anwesend', artAusUntis(null, null, 0), null);

// Vertretung erkennen (Bug 30.11.2026)
gleich('Vertretung irregular', istVertretung({ code: 'irregular', te: [{ id: 77 }] }, 77), true);
gleich('Vertretung über orgid', istVertretung({ te: [{ id: 77, orgid: 12 }] }, 77), true);
gleich('reguläre Stunde', istVertretung({ te: [{ id: 77 }, { id: 13, orgid: 12 }] }, 77), false);
// E151: WebUntis-Texte „zusätzliche Unterrichtsstunde“ / „Zusatzunterricht“
gleich('Zusatzstunde per substText', istVertretung({ substText: 'zusätzliche Unterrichtsstunde', te: [{ id: 77 }] }, 77), true);
gleich('Zusatzunterricht per lstext', istVertretung({ lstext: 'Zusatzunterricht', te: [{ id: 77 }] }, 77), true);
gleich('Bereitschaft', istVertretung({ lstype: 'sb', te: [{ id: 77 }] }, 77), true);
gleich('Prüfung ist keine Vertretung', istVertretung({ lstype: 'ex', te: [{ id: 77 }] }, 77), false);
gleich('beliebiger Stundentext zählt nicht', istVertretung({ lstext: 'Gruppe A', te: [{ id: 77 }] }, 77), false);

// Bug 1.12.2026: andere Lehrkraft übernimmt meine Stunde → ich habe frei
gleich('vertreten durch andere', ohneMich({ te: [{ id: 13, orgid: 77 }] }, 77), true);
gleich('offene Vertretung (id 0)', ohneMich({ te: [{ id: 0, orgid: 77 }] }, 77), true);
gleich('ich selbst', ohneMich({ te: [{ id: 77 }] }, 77), false);
gleich('Doppelsteckung', ohneMich({ te: [{ id: 77 }, { id: 13 }] }, 77), false);
gleich('ich vertrete', ohneMich({ te: [{ id: 77, orgid: 12 }] }, 77), false);
gleich('ohne Lehrkraft-Nummern nichts schließen', ohneMich({ te: [{ name: 'X' }] }, 77), false);
gleich('ohne te nichts schließen', ohneMich({}, 77), false);
gleich('Kollegin übernimmt, ich steckte doppelt', ohneMich({ te: [{ id: 13 }, { id: 14, orgid: 77 }] }, 77), true);

gleich('iso', isoAusUntis(20261118), '2026-11-18');
gleich('zeit', zeitAusUntis(815), '08:15');
gleich('einheiten Doppel', einheiten(800, 930), 2);
gleich('einheiten einzeln', einheiten(1015, 1100), 1);
gleich('profil', [profilAus('2FOS25-1'), profilAus('AM26-BI')], ['FOS', 'OSZ']);
gleich('geschlecht', [geschlechtAus('female'), geschlechtAus('male'), geschlechtAus('')], ['w', 'm', 'd']);

// Export lesen (Spalten wie der WebUntis-Bericht), Adressen werden ignoriert
const tsv = 'name\tlongName\tforeName\tgender\tbirthDate\tklasse.name\tid\taddress.email\tattribute.Nachteilsausgleich\n' +
  'Muster\tMuster\tAnna\tfemale\t05.02.2006\tAM26-BI\t9001\tanna@example.org\tja\n' +
  'Fremd\tFremd\tOtto\tmale\t01.01.2005\tXY\t9999\to@example.org\t\n';
gleich('tabelle', tabelleLesen(tsv).length, 2);
gleich('datum', [datumLesen('05.02.2006'), datumLesen('2006-02-05'), datumLesen('20060205'), datumLesen('x')], ['2006-02-05', '2006-02-05', '2006-02-05', '']);
gleich('csv Semikolon', tabelleLesen('a;b\n"1;2";3\n')[0], { a: '1;2', b: '3' });

// Übernahme mit erfundenem Paket
const d = beispielDaten(new Date('2026-11-18T10:00'));
const paket: Paket = {
  kuerzel: 'Abc', von: '2026-08-24', bis: '2027-01-29',
  kurse: [{ klasseId: 1, fachId: 2, name: 'AM26-BI Englisch', fach: 'Englisch', klasse: 'AM26-BI', raum: '2.14', gehalten: 40, anzahl: 20, schueler: new Set([9001, 9002]) }],
  schueler: [
    { untisId: 9001, vorname: 'Anna', nachname: 'Muster', geschlecht: 'w' },
    { untisId: 9002, vorname: 'Ben', nachname: 'Beispiel', geschlecht: 'm' }
  ],
  stunden: [{ key: '1-2', tag: 3, beginn: '08:00', ende: '09:30' }],
  fehlzeiten: [{ key: '1-2', untisId: 9002, datum: '2026-11-11', beginn: '08:00', stunden: 2, status: 'UE', grund: 'UE' }],
  verspaetungen: [{ key: '1-2', untisId: 9001, datum: '2026-11-04', ankunft: '08:09', minuten: 9 }],
  ausfaelle: [], stammdaten: []
};
// Eigene bzw. importierte Klasse ohne WebUntis (z. B. Testklasse) mit Smiley: darf beim Entfernen der Beispiele nicht verschwinden
d.schueler.push({ id: 'eigen1', vorname: 'Eva', nachname: 'Eigen', geschlecht: 'w', geburt: '', mailDienst: '' });
d.kurse.push({ ...d.kurse[0], id: 'eigene-klasse', name: 'Testklasse', schueler: ['eigen1', 's0'], untis: undefined });
d.mitarbeit.push({ id: 'smiley-eigen', kursId: 'eigene-klasse', schuelerId: 'eigen1', zeit: '2026-11-27T09:00:00.000Z', stufe: 4, bausteine: [] });
d.stundenplan.push({ kursId: 'eigene-klasse', tag: 5, beginn: '10:00', ende: '11:30' } as any);
// QA 2A: Auch ein direkt übergebenes Paket darf vor der ID-Prüfung nichts verändern.
for (const fall of ['fehlend', 'doppelt', 'lokal doppelt', 'lokale ID belegt']) {
  const alt = structuredClone(d);
  const neu = structuredClone(paket);
  if (fall === 'fehlend') Reflect.deleteProperty(neu.schueler[0], 'untisId');
  if (fall === 'doppelt') neu.schueler[1].untisId = neu.schueler[0].untisId;
  if (fall === 'lokal doppelt') for (const id of ['a','b']) alt.schueler.push({ ...alt.schueler[0], id, untisId: 9001 });
  if (fall === 'lokale ID belegt') alt.schueler.push({ ...alt.schueler[0], id: 'u9001', untisId: undefined });
  const vor = JSON.stringify(alt);
  let stopp = false;
  try { geprueftUebernehmen(alt, neu, { beispielEntfernen: true, benutzer: 'x', schule: 'osz-lus' }, () => true); }
  catch (e) { stopp = e instanceof Error && e.message.includes('Schüler-ID'); }
  gleich('Übernahme ' + fall, [stopp, JSON.stringify(alt) === vor], [true, true]);
}
const e = uebernehmen(d, paket, { beispielEntfernen: true, benutzer: 'x', schule: 'osz-lus' });
gleich('eigene Klasse bleibt', d.kurse.some((k) => k.id === 'eigene-klasse'), true);
gleich('Smiley der eigenen Klasse bleibt', d.mitarbeit.some((m) => m.id === 'smiley-eigen'), true);
gleich('Beispiel-Smileys weg', d.mitarbeit.filter((m) => m.kursId === 'k-fos' || m.kursId === 'k-osz').length, 0);
gleich('Schüler der eigenen Klasse bleiben', ['eigen1', 's0'].map((i) => d.schueler.some((s) => s.id === i)), [true, true]);
gleich('eigener Stundenplan bleibt', d.stundenplan.some((s) => s.kursId === 'eigene-klasse'), true);
d.kurse = d.kurse.filter((k) => k.id !== 'eigene-klasse');
d.stundenplan = d.stundenplan.filter((s) => s.kursId !== 'eigene-klasse');
gleich('ergebnis', [e.kurse, e.kurseNeu, e.schueler, e.fehlzeiten, e.verspaetungen], [1, 1, 2, 1, 1]);
gleich('beispiel weg', d.kurse.length, 1);
gleich('stundenplan', d.stundenplan.length, 1);
gleich('niemand automatisch gesetzt', Object.keys(d.kurse[0].sitzplan.belegung).length, 0);
// Note eintragen, erneut abgleichen: Note bleibt, Fehlzeit wird ersetzt, nicht verdoppelt
d.kurse[0].zellen[`${d.kurse[0].leistungen[0].id}:u9001`] = { wert: 12 };
const e2 = uebernehmen(d, paket, { beispielEntfernen: false, benutzer: 'x', schule: 'osz-lus' });
gleich('zweiter Abgleich', [e2.kurseNeu, e2.schuelerNeu, e2.fehlzeiten, d.kurse.length], [0, 0, 1, 1]);
gleich('Note bleibt', d.kurse[0].zellen[`${d.kurse[0].leistungen[0].id}:u9001`]?.wert, 12);
{
  const leer = { ...paket, fehlzeiten: [], verspaetungen: [] };
  const vorher = JSON.stringify(d);
  const opt = { beispielEntfernen: false, benutzer: 'x', schule: 'osz-lus' };
  let stopps = 0;
  for (const fragen of [undefined, () => false]) {
    try { geprueftUebernehmen(d, leer, opt, fragen); }
    catch (e) { if (e instanceof Pruefstopp) stopps++; else throw e; }
  }
  gleich('Automatik und Abbruch behalten alten Stand', [stopps, JSON.stringify(d) === vorher], [2,true]);
  gleich('Kurzfenster ignoriert ältere Zeilen', datencheck(d, { ...leer, klassenbuchAb: '2026-11-12' }).warnungen, []);
  gleich('Statuswechsel ist kein Verlust', datencheck(d, { ...paket, fehlzeiten: [{ ...paket.fehlzeiten[0], status: 'E' }] }).weg, 0);
  const ohneTermin = datencheck(d, { ...paket, termine: [], prueftage: ['2026-11-11', '2026-11-14'] });
  gleich('Kein Termin und eindeutige Prüftage', [ohneTermin.ohneStunde, ohneTermin.prueftage], [1,['2026-11-14','2026-11-11']]);
  const ausfall = datencheck(d, { ...paket, termine: [{...paket.fehlzeiten[0], ende:'09:30'}], ausfaelle: [paket.fehlzeiten[0]] });
  gleich('Fehlzeit trotz Ausfall', ausfall.ohneStunde, 1);
  gleich('Bericht fehlt', datencheck(d,paket).klassen[0].gemeldet, null);
  const kopie = JSON.parse(vorher);
  geprueftUebernehmen(kopie, leer, opt, () => true);
  gleich('Ausdrückliche Freigabe greift', [kopie.fehlzeiten.length, kopie.einstellungen.untis.datencheck.weg], [0,1]);
  gleich('Doppelter Schlüssel nicht geraten', schuelerIndex([{id:1,key:'YY'},{id:2,key:'YY'}],['YY'])('YY'), undefined);
}
// Export: nur bekannte Schüler, keine Mail übernommen
const r = stammdatenEinlesen(d, tsv);
gleich('export', [r.gelesen, r.zugeordnet], [2, 1]);
const anna = d.schueler.find((s) => s.untisId === 9001)!;
gleich('geburt', anna.geburt, '2006-02-05');
gleich('Klassenwechsel im Bericht', datencheck(d, { ...paket, stammdaten: [tsv.replace('AM26-BI','FOS27')] }).wechsel, [{ weg: 'AM26-BI → FOS27', anzahl: 1 }]);
gleich('keine Mail', [anna.mailPrivat, anna.mailDienst], [undefined, '']);
gleich('nta', !!anna.nta, true);
gleich('Kalendertage', ['20070229','31.04.2006','2008-02-29T00:00:00Z'].map(datumLesen), ['', '', '2008-02-29']);
gleich('Falsche ID trotz gleichem Namen', stammdatenEinlesen(d, tsv.replace('9001', '888888')).zugeordnet, 0);
{
  const kopie = { ...d, schueler: [anna, { ...anna, untisId: 9002 }] };
  gleich('Kein Raten bei Namensgleichheit', stammdatenEinlesen(kopie, tsv.replace('9001', '')).zugeordnet, 0);
}

// Eigene Kennung im Klassenbuch (teacherIds): häufigste in den eigenen Stunden
const kn = new Map([['ABC', new Set(['1', '2', '3', '4'])], ['XYZ', new Set(['1'])], ['QRS', new Set(['2', '3'])]]);
gleich('Kennung: Kürzel passt', kennungWaehlen(kn, 4, ['ABC', '77']), 'ABC');
gleich('Kennung: Kürzel passt nicht, häufigste', kennungWaehlen(kn, 4, ['Müller', '77']), 'ABC');
gleich('Kennung: nichts eindeutig', kennungWaehlen(new Map([['XYZ', new Set(['1'])]]), 4, ['']), '');
gleich('Kennung: keine Stunden', kennungWaehlen(kn, 0, ['ABC']), '');

// Klassenbuch-Nummer (Text) zur Schülerliste
const fi = schuelerIndex([{ id: 5, key: 'S-17', name: 'Muster' }, { id: 6, key: 'S-18', name: 'Beispiel' }]);
gleich('Schüler über id (Text)', fi('5')?.id, 5);
gleich('Schüler über key', fi('S-18')?.id, 6);
gleich('Schüler unbekannt', fi('S-99'), undefined);

// Kurzer Abgleich (E119): ältere WebUntis-Fehlzeiten bleiben, im Fenster wird ersetzt
{
  const dk = beispielDaten(new Date('2026-11-18T10:00'));
  const voll: Paket = { ...paket, fehlzeiten: [
    { key: '1-2', untisId: 9002, datum: '2026-09-10', beginn: '08:00', stunden: 2, status: 'E', grund: 'K' },
    { key: '1-2', untisId: 9002, datum: '2026-11-11', beginn: '08:00', stunden: 2, status: 'offen', grund: '' }
  ], verspaetungen: [] };
  uebernehmen(dk, voll, { beispielEntfernen: true, benutzer: 'x', schule: 'osz-lus' });
  const vollZeit = dk.einstellungen.untis!.vollAbgerufen;
  gleich('voll merkt Zeitpunkt', !!vollZeit, true);
  const kurz: Paket = { ...voll, klassenbuchAb: '2026-10-21', fehlzeiten: [
    { key: '1-2', untisId: 9002, datum: '2026-11-11', beginn: '08:00', stunden: 2, status: 'UE', grund: 'UE' }
  ] };
  uebernehmen(dk, kurz, { beispielEntfernen: false, benutzer: 'x', schule: 'osz-lus' });
  gleich('alt bleibt, neu ersetzt', dk.fehlzeiten.filter((f) => f.quelle === 'untis').map((f) => [f.datum, f.status]).sort(), [['2026-09-10', 'E'], ['2026-11-11', 'UE']]);
  gleich('kurz behält vollen Zeitpunkt', dk.einstellungen.untis!.vollAbgerufen, vollZeit);
}

// Klassenzuordnung (Bug 27.11.): FOS-Schüler landeten in der KA-Klasse
{
  const tag = (n: number) => { const x = new Date(Date.now() - n * 864e5); return x.getFullYear() * 10000 + (x.getMonth() + 1) * 100 + x.getDate(); };
  const [t1, t2, t3, t4] = [8, 7, 6, 5].map(tag);
  const ich = { id: 77, name: 'Abc' };
  const KA = { id: 1, name: 'KA25' }, FOS = { id: 2, name: 'FOS25' };
  const EN = { id: 10, name: 'E', longname: 'Englisch' }, WI = { id: 11, name: 'WI', longname: 'Wirtschaft' };
  const stunde = (date: number, kl: any[], su: any, startTime: number, endTime: number, code?: string) => ({ date, kl, su: [su], te: [ich], ro: [], startTime, endTime, ...(code ? { code } : {}) });
  const plan = [
    // ausgefallene KA-Stunde steht absichtlich vor der Vertretung in FOS zur selben Zeit
    stunde(t4, [KA], EN, 800, 930, 'cancelled'), stunde(t4, [FOS], EN, 800, 930, 'irregular'),
    ...[t1, t2, t3].map((t) => stunde(t, [KA], EN, 800, 930)),
    ...[t1, t2, t3, t4].map((t) => stunde(t, [FOS], EN, 1000, 1130)),
    ...[t1, t2, t3].map((t) => stunde(t, [FOS, KA], WI, 1200, 1330)),
    ...[t1, t2, t3].map((t) => stunde(t, [KA], WI, 1400, 1530))
  ];
  const zeile = (studentId: string, date: number, startTime: number) => ({ studentId, date, startTime, teacherIds: ['Abc'], excuseStatus: 'nicht entsch.', absenceReason: 'UE', absentTime: 90 });
  const buch = [
    zeile('S1', t1, 800), // Anna (KA) in KA Englisch
    zeile('S2', t1, 1000), // Gero (FOS) in FOS Englisch
    zeile('S2', t4, 800), // Gero in der Vertretung, während KA Englisch ausfällt
    zeile('S2', t2, 1200), // Gero in der zusammengelegten Stunde
    zeile('S3', t1, 1200), // Kai (KA) in der zusammengelegten Stunde
    zeile('S3', t2, 1400) // Kai in KA Wirtschaft
  ];
  // Kürzel S2 ist zufällig auch die id-Schreibweise eines anderen Schülers? Hier: key-Feld, ids sind Zahlen
  const schuelerListe = [
    { id: 501, key: 'S1', name: 'Muster', foreName: 'Anna', longName: 'Muster', gender: 'female' },
    { id: 502, key: 'S2', name: 'Nordmann', foreName: 'Gero', longName: 'Nordmann', gender: 'male' },
    { id: 503, key: 'S3', name: 'Kraus', foreName: 'Kai', longName: 'Kraus', gender: 'male' }
  ];
  const sz: any = {
    schule: 'x', benutzer: 'abc', person: { typ: 2, id: 77 }, rechte: 0, abmelden: async () => {},
    rest: async () => { throw new Error('nicht da'); },
    r: async (m: string, p: any) => {
      if (m === 'getCurrentSchoolyear') return { startDate: tag(40), endDate: tag(-60) };
      if (m === 'getKlassen') return [KA, FOS];
      if (m === 'getSubjects') return [EN, WI].map((x) => ({ ...x, longName: x.longname }));
      if (m === 'getRooms' || m === 'getHolidays' || m === 'getExamTypes' || m === 'getExams') return [];
      if (m === 'getTimetable') return plan;
      if (m === 'getTimetableWithAbsences') return buch.filter((z) => z.date >= p.options.startDate && z.date <= p.options.endDate);
      if (m === 'getStudents') return schuelerListe;
      throw new Error(m);
    }
  };
  // Prüfungen vor dem Aufbau von Maps, auch bei gleicher ID als Zahl und Text.
  const mitListe = (rows: unknown[]) => holen({ ...sz, r: async (m: string, p: any) =>
    m === 'getStudents' ? rows : sz.r(m, p) }, () => {});
  for (const id of [undefined, null, 0, -1, 1.5, 2 ** 53, '', '0501', '1e3', true, 502, '502']) {
    let stopp = false;
    try { await mitListe([{ ...schuelerListe[0], id }, ...schuelerListe.slice(1)]); }
    catch (e) { stopp = e instanceof Error && e.message.includes('Schüler-ID') && !e.message.includes('Muster'); }
    gleich('Abruf ungültige oder doppelte ID ' + String(id), stopp, true);
  }
  const alsText = await mitListe(schuelerListe.map(s => ({ ...s, id: String(s.id) })));
  gleich('Dezimale Text-ID wird Zahl', alsText.schueler.map(s => s.untisId), [501,502,503]);
  const pk = await holen(sz, () => {});
  const liste = (key: string) => [...(pk.kurse.find((k) => untisKey(k) === key)?.schueler ?? [])].sort();
  gleich('KA Englisch ohne FOS-Schüler', liste('1-10'), [501]);
  gleich('FOS Englisch mit Vertretung', liste('2-10'), [502]);
  gleich('zusammengelegt eigene Klasse', liste('1+2-11'), [502, 503]);
  gleich('KA Wirtschaft nur KA', liste('1-11'), [503]);
  gleich('Name zusammengelegt', pk.kurse.find((k) => untisKey(k) === '1+2-11')?.klasse, 'FOS25, KA25');
  // Bug 30.11.2026: Eine einzelne Vertretung stand danach jede Woche im Stundenplan
  const wt = (t: number) => new Date(isoAusUntis(t) + 'T12:00').getDay();
  gleich('Vertretung nicht im Wochenmuster', pk.stunden.some((x) => x.key === '2-10' && x.beginn === '08:00'), false);
  gleich('reguläre FOS-Stunde im Wochenmuster', pk.stunden.some((x) => x.key === '2-10' && x.beginn === '10:00' && x.tag === wt(t4)), true);
  gleich('Tagesdaten: Vertretung markiert', (pk.tage ?? []).some((x) => x.key === '2-10' && x.beginn === '08:00' && x.vertretung), true);
  gleich('Tagesdaten: Ausfall markiert', (pk.tage ?? []).some((x) => x.key === '1-10' && x.beginn === '08:00' && x.ausfall), true);
  gleich('Vertretung zählt fürs Klassenbuch', (pk.termine ?? []).some((x) => x.key === '2-10' && x.beginn === '08:00'), true);

  // Alte Fehlzuordnung wird aufgeräumt, sobald die Klasse aus dem Export bekannt ist
  const dd = beispielDaten(new Date('2026-11-18T10:00'));
  uebernehmen(dd, pk, { beispielEntfernen: true, benutzer: 'x', schule: 'x' });
  const kaEn = dd.kurse.find((k) => k.untis && untisKey(k.untis) === '1-10')!;
  kaEn.schueler.push('u502'); // so sah es vorher aus
  kaEn.sitzplan.belegung[39] = 'u502';
  gleich('ohne Export nichts entfernt', falscheKlasseEntfernen(dd), 0);
  const gil = dd.schueler.find((s) => s.id === 'u502')!;
  gil.klasse = 'FOS25'; gil.klasseSicher = true;
  gleich('mit Export entfernt', falscheKlasseEntfernen(dd), 1);
  gleich('KA Englisch danach', kaEn.schueler, ['u501']);
  gleich('Sitzplan frei', kaEn.sitzplan.belegung[39], undefined);
  gleich('zusammengelegt behält ihn', dd.kurse.find((k) => k.untis && untisKey(k.untis) === '1+2-11')!.schueler.includes('u502'), true);
  // Unbekannte Klassenschreibweise im Export: nichts aussortieren
  gil.klasse = 'FOS 2025/1';
  kaEn.schueler.push('u502');
  gleich('fremde Schreibweise bleibt', falscheKlasseEntfernen(dd), 0);

  // Früherer Schlüssel einer zusammengelegten Klasse: Kurs wird weiterverwendet, nicht verdoppelt
  const da = beispielDaten(new Date('2026-11-18T10:00'));
  const alt = { ...pk, kurse: pk.kurse.map((k) => (k.klassen ? { ...k, klassen: undefined, klasseId: k.klasseId } : k)) };
  uebernehmen(da, alt as Paket, { beispielEntfernen: true, benutzer: 'x', schule: 'x' });
  const vorher = da.kurse.length;
  uebernehmen(da, pk, { beispielEntfernen: false, benutzer: 'x', schule: 'x' });
  gleich('kein doppelter Kurs', da.kurse.length, vorher);
}

// 30.11.2026 (E151): FOS zweimal montags vertreten, ohne Kennzeichen; künftig steht dort nichts mehr
{
  const tag = (n: number) => { const x = new Date(Date.now() - n * 864e5); return x.getFullYear() * 10000 + (x.getMonth() + 1) * 100 + x.getDate(); };
  const ich = { id: 77, name: 'Abc' };
  const KA = { id: 1, name: 'KA25' }, FOS = { id: 2, name: 'FOS25-1' }, EN = { id: 10, name: 'E', longname: 'Englisch' };
  const st = (date: number, kl: any, startTime: number) => ({ date, kl: [kl], su: [EN], te: [ich], ro: [], startTime, endTime: startTime + 130 });
  const plan = [
    st(tag(14), FOS, 1145), st(tag(7), FOS, 1145), st(tag(21), FOS, 1145), // dreimal in der Vergangenheit, damit die Klasse entsteht
    ...[14, 7, 0, -7, -14].map((n) => st(tag(n), KA, 800)) // reguläre KA-Stunde, auch künftig
  ];
  const sz: any = {
    schule: 'x', benutzer: 'abc', person: { typ: 2, id: 77 }, rechte: 0, abmelden: async () => {},
    rest: async () => { throw new Error('nicht da'); },
    r: async (m: string) => {
      if (m === 'getCurrentSchoolyear') return { startDate: tag(40), endDate: tag(-60) };
      if (m === 'getKlassen') return [KA, FOS];
      if (m === 'getSubjects') return [{ ...EN, longName: EN.longname }];
      if (m === 'getTimetable') return plan;
      if (m === 'getTimetableWithAbsences' || m === 'getStudents') return [];
      return [];
    }
  };
  const pk = await holen(sz, () => {});
  gleich('E151: vergangene Vertretung nicht im Wochenmuster', pk.stunden.some((x) => x.key === '2-10'), false);
  gleich('E151: reguläre Stunde bleibt', pk.stunden.some((x) => x.key === '1-10'), true);
  gleich('E151: Tagesdaten bis Schuljahresende', pk.tageBis, isoAusUntis(tag(-60)));
}

// 28.11.2026: Klassenleitung trägt ganztägige Abwesenheit ein. Echtes WebUntis: teacherIds leer, nur `user` = wer eingetragen hat.
{
  const tag = (n: number) => { const x = new Date(Date.now() - n * 864e5); return x.getFullYear() * 10000 + (x.getMonth() + 1) * 100 + x.getDate(); };
  const [t1, t2, t3] = [8, 7, 6].map(tag);
  const KA = { id: 1, name: 'KA25-i' }, AM = { id: 3, name: 'AM25-BL' };
  const EN = { id: 10, name: 'E', longname: 'Englisch' };
  const plan = [t1, t2, t3].flatMap((t) => [
    { date: t, kl: [KA], su: [EN], te: [{ id: 77, name: 'Ben' }], ro: [], startTime: 800, endTime: 930 },
    { date: t, kl: [AM], su: [EN], te: [{ id: 77, name: 'Ben' }], ro: [], startTime: 1000, endTime: 1130 }
  ]);
  const z = (studentId: string, date: number, startTime: number) => ({ studentId, date, startTime, teacherIds: [], user: 'Ben', excuseStatus: 'entsch.', absenceReason: 'K', absentTime: 90 });
  const buch = [
    z('S1', t1, 800), // Anna (KA), von mir in KA eingetragen
    z('S5', t2, 1000), // Mia (AM), von mir in AM eingetragen
    // Olaf (FOS, ich bin Klassenleitung): ganzer Tag t2 von mir eingetragen, auch zeitgleich mit KA und AM
    z('S4', t2, 800), z('S4', t2, 1000), z('S4', t2, 1200), z('S4', t2, 1400)
  ];
  const sz: any = {
    schule: 'x', benutzer: 'Ben', person: { typ: 2, id: 77 }, rechte: 0, abmelden: async () => {},
    rest: async () => { throw new Error('nicht da'); },
    r: async (m: string, p: any) => {
      if (m === 'getCurrentSchoolyear') return { startDate: tag(40), endDate: tag(-60) };
      if (m === 'getKlassen') return [KA, AM];
      if (m === 'getSubjects') return [{ ...EN, longName: 'Englisch' }];
      if (m === 'getRooms' || m === 'getHolidays' || m === 'getExamTypes' || m === 'getExams') return [];
      if (m === 'getTimetable') return plan;
      if (m === 'getTimetableWithAbsences') return buch.filter((x) => x.date >= p.options.startDate && x.date <= p.options.endDate);
      if (m === 'getStudents') return [
        { id: 501, key: 'S1', foreName: 'Anna', longName: 'Muster', gender: 'female' },
        { id: 504, key: 'S4', foreName: 'Olaf', longName: 'Berg', gender: 'male' },
        { id: 505, key: 'S5', foreName: 'Mia', longName: 'Beispiel', gender: 'female' }
      ];
      throw new Error(m);
    }
  };
  const pk = await holen(sz, () => {});
  const l = (key: string) => [...(pk.kurse.find((k) => untisKey(k) === key)?.schueler ?? [])].sort();
  gleich('Klassenleitung: KA ohne FOS-Schüler', l('1-10'), [501]);
  gleich('Klassenleitung: AM ohne FOS-Schüler', l('3-10'), [505]);
  // Alte Fehlzuordnung (schon in der Klasse) wird beim vollen Abgleich aufgeräumt, Schüler mit eigenen Einträgen bleiben
  const dk = beispielDaten(new Date('2026-11-18T10:00'));
  uebernehmen(dk, pk, { beispielEntfernen: true, benutzer: 'x', schule: 'x' });
  const ka = dk.kurse.find((k) => k.untis && untisKey(k.untis) === '1-10')!;
  const am = dk.kurse.find((k) => k.untis && untisKey(k.untis) === '3-10')!;
  dk.schueler.push({ id: 'u504', untisId: 504, vorname: 'Olaf', nachname: 'Berg', geschlecht: 'm', geburt: '', mailDienst: '' });
  ka.schueler.push('u504'); am.schueler.push('u504'); ka.sitzplan.belegung[30] = 'u504';
  dk.mitarbeit.push({ id: 'm-orl', kursId: am.id, schuelerId: 'u504', zeit: '2026-11-20T09:00:00.000Z', stufe: 3, bausteine: [] });
  const bek = bekanntAus(dk);
  const pk2 = await holen(sz, () => {}, { bekannt: bek });
  gleich('bekannt hält ihn nicht fest', [...(pk2.kurse.find((k) => untisKey(k) === '1-10')?.schueler ?? [])].sort(), [501]);
  const e = uebernehmen(dk, pk2, { beispielEntfernen: false, benutzer: 'x', schule: 'x' });
  gleich('KA aufgeräumt', ka.schueler, ['u501']);
  gleich('Sitzplan frei', ka.sitzplan.belegung[30], undefined);
  gleich('AM: mit Smiley bleibt er (nichts verschwindet still)', am.schueler.includes('u504'), true);
  gleich('Meldung zählt Aufgeräumte', e.aufgeraeumt, 1);
  // kurzer Abgleich räumt nicht auf
  ka.schueler.push('u504');
  uebernehmen(dk, { ...pk2, klassenbuchAb: '2026-11-01' }, { beispielEntfernen: false, benutzer: 'x', schule: 'x' });
  gleich('kurz: nichts entfernt', ka.schueler.includes('u504'), true);
}

// 28.11.2026: Mit eingelesenem Export ist der Export die vollständige Liste (Mia aus AM25-BL stand in AM26-BL)
{
  const dm = beispielDaten(new Date('2026-11-18T10:00'));
  const am26 = { ...dm.kurse[0], id: 'am26', klasse: 'AM26-BL', untis: { klasseId: 6, fachId: 1 }, schueler: ['s0', 'mia'] } as any;
  const am25 = { ...dm.kurse[1], id: 'am25', klasse: 'AM25-BL', untis: { klasseId: 5, fachId: 1 }, schueler: ['mia'] } as any;
  dm.kurse = [am26, am25];
  dm.schueler.push({ id: 'mia', untisId: 9, vorname: 'Mia Sophie', nachname: 'Beispiel', geschlecht: 'w', geburt: '', mailDienst: '' });
  const s0 = dm.schueler.find((x) => x.id === 's0')!; s0.klasse = 'AM26-BL'; s0.klasseSicher = true;
  gleich('ohne Export bleibt sie (nichts bekannt)', falscheKlasseEntfernen(dm), 0);
  exportVermerken(am26, ['AM26-BL']);
  gleich('Export vermerkt', am26.exportKlassen, ['am26-bl']);
  gleich('nicht im Export: gehört nicht hinein', gehoertInKurs(dm.schueler.find((x) => x.id === 'mia'), am26, new Set(['am26-bl', 'am25-bl'])), false);
  gleich('aus AM26-BL entfernt', falscheKlasseEntfernen(dm), 1);
  gleich('AM26-BL danach', am26.schueler, ['s0']);
  gleich('AM25-BL ohne Export unverändert', am25.schueler, ['mia']);
  // zusammengelegte Klasse: nur streng, wenn der Export aller Teile da ist
  const zus = { klasse: 'KA25-i, KA25-m', exportKlassen: [] as string[] };
  exportVermerken(zus, ['KA25-i']);
  gleich('halber Export nicht streng', gehoertInKurs({ id: 'x' } as any, zus, new Set()), true);
  exportVermerken(zus, ['KA25-m']);
  gleich('ganzer Export streng', gehoertInKurs({ id: 'x' } as any, zus, new Set()), false);
}

// Klassenbuch-Nummer passt zum key-Feld, ist aber zufällig auch die id eines anderen Schülers
{
  const f = schuelerIndex([{ id: 5, key: '7' }, { id: 7, key: '9' }, { id: 8, key: '11' }], ['7', '9', '11']);
  gleich('Feld mit den meisten Treffern zuerst', f('7')?.id, 5);
}

// 28.11.2026: Alte Klasse (vor PR #36 mit Namen der zusammengelegten Stunde) bekommt den neuen Schlüssel, die KA-Stunden
// allein eine neue Klasse. Diese durfte nicht dieselbe Kennung bekommen, sonst überschrieb sie beim Speichern die Noten.
{
  const dd = beispielDaten(new Date('2026-11-18T10:00'));
  const b = { kuerzel: 'Abc', von: '2026-08-24', bis: '2027-01-29', stunden: [], fehlzeiten: [], verspaetungen: [], ausfaelle: [], stammdaten: [],
    schueler: [{ untisId: 1, vorname: 'A', nachname: 'A', geschlecht: 'w' }, { untisId: 2, vorname: 'B', nachname: 'B', geschlecht: 'm' }] } as any;
  uebernehmen(dd, { ...b, kurse: [{ klasseId: 5, fachId: 12, name: 'KA, FOS WiSo', fach: 'WiSo', klasse: 'KA 25-1, FOS 26-2', raum: '', gehalten: 1, anzahl: 5, schueler: new Set([1, 2]) }] }, { beispielEntfernen: true, benutzer: 'x', schule: 'x' });
  dd.kurse[0].zellen['k:u1'] = { wert: 3 };
  uebernehmen(dd, { ...b, kurse: [
    { klasseId: 5, klassen: [5, 7], fachId: 12, name: 'KA, FOS WiSo', fach: 'WiSo', klasse: 'KA 25-1, FOS 26-2', raum: '', gehalten: 1, anzahl: 3, schueler: new Set([2]) },
    { klasseId: 5, fachId: 12, name: 'KA WiSo', fach: 'WiSo', klasse: 'KA 25-1', raum: '', gehalten: 1, anzahl: 3, schueler: new Set([1]) }] }, { beispielEntfernen: false, benutzer: 'x', schule: 'x' });
  gleich('keine doppelte Kennung', new Set(dd.kurse.map((k) => k.id)).size, dd.kurse.length);
  const gesp = [...zerlegen(dd).get('kurse')!.values()].map((j) => JSON.parse(j));
  gleich('beide Klassen gespeichert', gesp.length, 2);
  gleich('Note bleibt gespeichert', gesp.find((k) => k.zellen['k:u1'])?.zellen['k:u1']?.wert, 3);
  // dritter Abgleich: nichts Neues, keine weitere Klasse
  const n = dd.kurse.length;
  uebernehmen(dd, { ...b, kurse: [
    { klasseId: 5, klassen: [5, 7], fachId: 12, name: 'KA, FOS WiSo', fach: 'WiSo', klasse: 'KA 25-1, FOS 26-2', raum: '', gehalten: 1, anzahl: 3, schueler: new Set([2]) },
    { klasseId: 5, fachId: 12, name: 'KA WiSo', fach: 'WiSo', klasse: 'KA 25-1', raum: '', gehalten: 1, anzahl: 3, schueler: new Set([1]) }] }, { beispielEntfernen: false, benutzer: 'x', schule: 'x' });
  gleich('stabil beim nächsten Abgleich', dd.kurse.length, n);
}

// R6: Zusammengelegte Stunde wird in WebUntis wieder getrennt. Die alte Klasse (mit Noten) gehört zur ersten Klasse,
// der zweite Teil ist neu. Umgekehrt: Eine einzelne Klasse wird mit einer anderen zusammengelegt.
{
  const dd = beispielDaten(new Date('2026-11-18T10:00'));
  const b = { kuerzel: 'Abc', von: '2026-08-24', bis: '2027-01-29', stunden: [], fehlzeiten: [], verspaetungen: [], ausfaelle: [], stammdaten: [],
    schueler: [{ untisId: 1, vorname: 'A', nachname: 'A', geschlecht: 'w' }, { untisId: 2, vorname: 'B', nachname: 'B', geschlecht: 'm' }] } as any;
  const zus = { klasseId: 5, klassen: [5, 7], fachId: 12, name: 'KA 25-1, FOS 26-2 WiSo', fach: 'WiSo', klasse: 'KA 25-1, FOS 26-2', raum: '', gehalten: 1, anzahl: 5, schueler: new Set([1, 2]) };
  uebernehmen(dd, { ...b, kurse: [zus] }, { beispielEntfernen: true, benutzer: 'x', schule: 'x' });
  const alt = dd.kurse.find((k) => k.untis)!;
  alt.zellen['k:u1'] = { wert: 4 };
  const e = uebernehmen(dd, { ...b, kurse: [
    { klasseId: 7, fachId: 12, name: 'FOS 26-2 WiSo', fach: 'WiSo', klasse: 'FOS 26-2', raum: '', gehalten: 1, anzahl: 3, schueler: new Set([2]) },
    { klasseId: 5, fachId: 12, name: 'KA 25-1 WiSo', fach: 'WiSo', klasse: 'KA 25-1', raum: '', gehalten: 1, anzahl: 3, schueler: new Set([1]) }] }, { beispielEntfernen: false, benutzer: 'x', schule: 'x' });
  gleich('R6 getrennt: alte Klasse weitergeführt', [e.wiedergefunden, e.kurseNeu], [1, 1]);
  gleich('R6 getrennt: Noten in der KA-Klasse', [alt.untis, alt.klasse, alt.name, alt.zellen['k:u1']?.wert], [{ klasseId: 5, fachId: 12 }, 'KA 25-1', 'KA 25-1 WiSo', 4]);
  gleich('R6 getrennt: zwei Klassen', dd.kurse.filter((k) => k.untis).length, 2);
  const e2 = uebernehmen(dd, { ...b, kurse: [
    { klasseId: 7, fachId: 12, name: 'FOS 26-2 WiSo', fach: 'WiSo', klasse: 'FOS 26-2', raum: '', gehalten: 1, anzahl: 3, schueler: new Set([2]) },
    { klasseId: 5, fachId: 12, name: 'KA 25-1 WiSo', fach: 'WiSo', klasse: 'KA 25-1', raum: '', gehalten: 1, anzahl: 3, schueler: new Set([1]) }] }, { beispielEntfernen: false, benutzer: 'x', schule: 'x' });
  gleich('R6 stabil', [e2.wiedergefunden, e2.kurseNeu, dd.kurse.filter((k) => k.untis).length], [0, 0, 2]);
  // Eigener Name bleibt, und ein anderer Teil mit derselben ersten Klasse wird wieder zusammengelegt
  alt.name = 'Meine KA';
  const e3 = uebernehmen(dd, { ...b, kurse: [
    { klasseId: 7, fachId: 12, name: 'FOS 26-2 WiSo', fach: 'WiSo', klasse: 'FOS 26-2', raum: '', gehalten: 1, anzahl: 3, schueler: new Set([2]) },
    { klasseId: 5, klassen: [5, 9], fachId: 12, name: 'KA 25-1, KA 25-2 WiSo', fach: 'WiSo', klasse: 'KA 25-1, KA 25-2', raum: '', gehalten: 1, anzahl: 3, schueler: new Set([1]) }] }, { beispielEntfernen: false, benutzer: 'x', schule: 'x' });
  gleich('R6 zusammengelegt: weitergeführt', [e3.wiedergefunden, e3.kurseNeu, alt.name, alt.untis?.klassen], [1, 0, 'Meine KA', [5, 9]]);
}

// R7: Eigener Stundenplan-Eintrag am selben Platz wie eine WebUntis-Stunde weicht sofort, nicht erst beim nächsten Laden
{
  const dd = beispielDaten(new Date('2026-11-18T10:00'));
  const b = { kuerzel: 'Abc', von: '2026-08-24', bis: '2027-01-29', fehlzeiten: [], verspaetungen: [], ausfaelle: [], stammdaten: [],
    schueler: [{ untisId: 1, vorname: 'A', nachname: 'A', geschlecht: 'w' }],
    kurse: [{ klasseId: 5, fachId: 12, name: 'KA WiSo', fach: 'WiSo', klasse: 'KA 25-1', raum: '', gehalten: 1, anzahl: 3, schueler: new Set([1]) }] } as any;
  uebernehmen(dd, { ...b, stunden: [] }, { beispielEntfernen: true, benutzer: 'x', schule: 'x' });
  const kursId = dd.kurse.find((k) => k.untis)!.id;
  dd.stundenplan.push({ kursId, tag: 2, beginn: '08:00', ende: '09:30' }, { kursId, tag: 3, beginn: '10:00', ende: '11:30' });
  uebernehmen(dd, { ...b, stunden: [{ key: '5-12', tag: 2, beginn: '08:00', ende: '09:30' }, { key: '5-12', tag: 2, beginn: '08:00', ende: '09:30' }] }, { beispielEntfernen: false, benutzer: 'x', schule: 'x' });
  const plan = dd.stundenplan.filter((s) => s.kursId === kursId).map((s) => `${s.tag} ${s.beginn} ${s.quelle ?? 'eigen'}`);
  gleich('R7 ein Eintrag je Platz', plan, ['3 10:00 eigen', '2 08:00 untis']);
  gleich('R7 gespeichert wie angezeigt', zerlegen(dd).get('stundenplan')!.size, dd.stundenplan.length);
}


// Bug 1.12.2026: Di 3. Block Englisch 2Fos25-1 übernimmt eine andere Lehrkraft, WebUntis setzt keinen code
{
  const tag = (n: number) => { const x = new Date(Date.now() - n * 864e5); return x.getFullYear() * 10000 + (x.getMonth() + 1) * 100 + x.getDate(); };
  const heute = tag(0);
  const ich = { id: 77, name: 'Abc' };
  const FOS = { id: 2, name: '2Fos25-1' }, EN = { id: 10, name: 'E', longname: 'Englisch' };
  const plan = [
    ...[7, 14].map((n) => ({ date: tag(n), kl: [FOS], su: [EN], te: [ich], ro: [], startTime: 1200, endTime: 1330 })),
    { date: heute, kl: [FOS], su: [EN], te: [{ id: 13, name: 'Xyz', orgid: 77, orgname: 'Abc' }], ro: [], startTime: 1200, endTime: 1330 },
    { date: heute, kl: [FOS], su: [EN], te: [ich], ro: [], startTime: 800, endTime: 930 }
  ];
  const sz: any = {
    schule: 'x', benutzer: 'abc', person: { typ: 2, id: 77 }, rechte: 0, abmelden: async () => {},
    rest: async () => { throw new Error('nicht da'); },
    r: async (m: string, p: any) => {
      if (m === 'getCurrentSchoolyear') return { startDate: tag(40), endDate: tag(-60) };
      if (m === 'getKlassen') return [FOS];
      if (m === 'getSubjects') return [{ ...EN, longName: EN.longname }];
      if (m === 'getRooms' || m === 'getHolidays' || m === 'getExamTypes' || m === 'getExams' || m === 'getTimetableWithAbsences' || m === 'getStudents') return [];
      if (m === 'getTimetable') return plan.filter((x) => x.date >= p.options.startDate && x.date <= p.options.endDate);
      throw new Error(m);
    }
  };
  const pk = await holen(sz, () => {});
  const iso = isoAusUntis(heute);
  const block3 = (pk.tage ?? []).find((t) => t.datum === iso && t.beginn === '12:00');
  gleich('3. Block heute frei', [block3?.ausfall, block3?.abgegeben, block3?.vertretung], [true, true, undefined]);
  gleich('1. Block heute regulär', (pk.tage ?? []).find((t) => t.datum === iso && t.beginn === '08:00')?.ausfall, undefined);
  gleich('als Ausfall vermerkt', pk.ausfaelle.some((a) => a.datum === iso && a.beginn === '12:00'), true);
  const d = beispielDaten(new Date());
  // Bestehender WebUntis-Stand: Hier wird nur die Tagesansicht aus dem gefilterten Plan geprüft,
  // nicht der erste Vollabruf (D3).
  d.einstellungen.untis = { schule: 'x', benutzer: 'x', kuerzel: 'Abc', abgerufen: '2026-01-01T00:00:00.000Z', vollAbgerufen: '2026-01-01T00:00:00.000Z', halbjahrVon: '2026-01-01', halbjahrBis: '2026-12-31', ausfaelle: [] };
  uebernehmen(d, pk, { beispielEntfernen: true, benutzer: 'x', schule: 'x' });
  const { tagesplan } = await import('../src/lib/hilfen.ts');
  const st = tagesplan(d, iso).filter((s) => s.beginn === '12:00');
  gleich('Heute: 3. Block nur als frei', st.map((s) => [s.ausfall, !!s.abgegeben]), [[true, true]]);
  // Tagesprüfung
  const z = await tagPruefen(sz, iso);
  gleich('Tagesprüfung', z.map((x) => [x.zeit, x.leo, x.ich]), [['08:00–09:30', 'Unterricht', 'ich'], ['12:00–13:30', 'frei (vertreten)', 'andere statt mir']]);
  gleich('Bericht ohne Kürzel', /Xyz|Abc/.test(tagBericht(iso, z)), false);
}
// E168: Gegencheck mit der Wochenansicht (Format wie SchoolUtils/WebUntis getTimetableForWeek)
{
  const per = (startTime: number, el: any[], mehr: any = {}) => ({ date: 20261201, startTime, endTime: startTime + 130, elements: el, cellState: 'STANDARD', is: { standard: true }, ...mehr });
  const ich = (state = 'REGULAR') => ({ type: 2, id: 77, orgId: 0, state });
  const antwort = { data: { result: { data: { elementPeriods: { 77: [
    per(800, [{ type: 1, id: 2 }, ich()]),
    per(1000, [{ type: 1, id: 2 }, ich()], { cellState: 'CANCEL', is: { cancelled: true } }),
    per(1200, [{ type: 1, id: 2 }, { type: 2, id: 13, orgId: 77, state: 'SUBSTITUTED' }], { cellState: 'SUBSTITUTION' }),
    per(1400, [{ type: 1, id: 3 }, { type: 2, id: 77, orgId: 12, state: 'SUBSTITUTED' }], { cellState: 'SUBSTITUTION' }),
    per(1545, [{ type: 1, id: 2 }, ich('ABSENT'), { type: 2, id: 0, orgId: 77, missing: true }])
  ] } } } } };
  const z = wochenZustaende(antwort, 77);
  gleich('Web regulär', webZustandFuer(z, 20261201, 800, [2]), 'regulaer');
  gleich('Web entfällt', webZustandFuer(z, 20261201, 1000, [2]), 'ausfall');
  gleich('Web vertreten durch andere', webZustandFuer(z, 20261201, 1200, [2]), 'vertreten');
  gleich('Web ich vertrete', webZustandFuer(z, 20261201, 1400, [3]), 'regulaer');
  gleich('Web ich abwesend, offen', webZustandFuer(z, 20261201, 1545, [2]), 'vertreten');
  gleich('Web unbekannte Stunde', webZustandFuer(z, 20261201, 900, [2]), undefined);
  gleich('Web kaputte Antwort', wochenZustaende('<html>', 77).size, 0);

  // Ganzer Abgleich: JSON-RPC zeigt Unterricht ohne Kennzeichen, die Wochenansicht sagt „entfällt“ → frei
  const tag = (n: number) => { const x = new Date(Date.now() - n * 864e5); return x.getFullYear() * 10000 + (x.getMonth() + 1) * 100 + x.getDate(); };
  const heute = tag(0);
  const FOS = { id: 2, name: '2Fos25-1' }, EN = { id: 10, name: 'E', longname: 'Englisch' };
  const plan = [{ date: heute, kl: [FOS], su: [EN], te: [{ id: 77, name: 'Abc' }], ro: [], startTime: 1200, endTime: 1330 },
    { date: heute, kl: [FOS], su: [EN], te: [{ id: 77, name: 'Abc' }], ro: [], startTime: 800, endTime: 930 }];
  const webAntwort = { data: { result: { data: { elementPeriods: { 77: [
    { date: heute, startTime: 1200, endTime: 1330, elements: [{ type: 1, id: 2 }, { type: 2, id: 77, state: 'REGULAR' }], cellState: 'CANCEL', is: { cancelled: true } },
    { date: heute, startTime: 800, endTime: 930, elements: [{ type: 1, id: 2 }, { type: 2, id: 77, state: 'REGULAR' }], cellState: 'STANDARD', is: { standard: true } }
  ] } } } } };
  let webAufrufe = 0;
  const sz: any = {
    schule: 'x', benutzer: 'abc', person: { typ: 2, id: 77 }, rechte: 0, abmelden: async () => {},
    rest: async (pfad: string) => { if (pfad.startsWith('api/public/timetable/weekly/data')) { webAufrufe++; return webAntwort; } throw new Error('nicht da'); },
    r: async (m: string, p: any) => {
      if (m === 'getCurrentSchoolyear') return { startDate: tag(40), endDate: tag(-60) };
      if (m === 'getKlassen') return [FOS];
      if (m === 'getSubjects') return [{ ...EN, longName: EN.longname }];
      if (m === 'getTimetable') return plan.filter((x) => x.date >= p.options.startDate && x.date <= p.options.endDate);
      if (['getRooms', 'getHolidays', 'getExamTypes', 'getExams', 'getTimetableWithAbsences', 'getStudents'].includes(m)) return [];
      throw new Error(m);
    }
  };
  const pk = await holen(sz, () => {});
  const iso = isoAusUntis(heute);
  gleich('Gegencheck macht 3. Block frei', (pk.tage ?? []).find((t) => t.datum === iso && t.beginn === '12:00')?.ausfall, true);
  gleich('Gegencheck lässt 1. Block', (pk.tage ?? []).find((t) => t.datum === iso && t.beginn === '08:00')?.ausfall, undefined);
  gleich('Gegencheck gezählt', [pk.gegencheck?.wochen, pk.gegencheck?.korrigiert], [4, 1]);
  gleich('vier Wochen abgefragt', webAufrufe, 4);
  const zeilen = await tagPruefen(sz, iso);
  gleich('Tagesprüfung mit Webansicht', zeilen.map((x) => [x.zeit, x.leo, x.web]), [['08:00–09:30', 'Unterricht', 'regulär'], ['12:00–13:30', 'Ausfall', 'entfällt']]);
}

// 3.12.2026: Klassenarbeit am 4.12. steht in WebUntis als Prüfung, nicht als Entfall → L.E.O. zeigt „Prüfung“
{
  gleich('Prüfung per lstype', istPruefung({ lstype: 'ex' }), true);
  gleich('Prüfung per Text', istPruefung({ info: 'KA 2. Eng Klassenarbeit' }), true);
  gleich('keine Prüfung', istPruefung({ lstext: 'Gruppe A' }), false);
  const antwort = { data: { result: { data: { elementPeriods: { 77: [
    { date: 20261204, startTime: 800, endTime: 930, cellState: 'EXAM', is: { exam: true }, exam: { name: '2. Eng Klassenarbeit' }, elements: [{ type: 1, id: 5 }, { type: 1, id: 7 }, { type: 2, id: 77, state: 'REGULAR' }] },
    { date: 20261204, startTime: 1000, endTime: 1130, cellState: 'STANDARD', is: { standard: true }, elements: [{ type: 1, id: 5 }, { type: 2, id: 77 }] }
  ] } } } } };
  const p = wochenPruefungen(antwort, 77);
  gleich('Webansicht Prüfung', [...p], [webSchluessel(20261204, 800, [7, 5])]);
  gleich('Prüfung bleibt Unterricht', webZustandFuer(wochenZustaende(antwort, 77), 20261204, 800, [5, 7]), 'regulaer');
}

// ---------- QA 2D D1: Fehlzeiten und Verspätungen ohne stillen Verlust ----------
{
  const O = { beispielEntfernen: false, benutzer: 'lehrkraft', schule: 'testschule' };
  const tage = (i: number) => new Date(Date.UTC(2026, 8, 1 + i)).toISOString().slice(0, 10);
  const basisD1 = () => {
    const d = beispielDaten(new Date('2026-11-18T10:00')) as any;
    d.mitarbeit = []; d.fehlzeiten = []; d.verspaetungen = []; d.notizen = [];
    d.schueler[0].untisId = 101; d.schueler[1].untisId = 102;
    d.kurse = [d.kurse[0], d.kurse[1]];
    d.kurse[0].untis = { klasseId: 1, fachId: 10 }; d.kurse[0].schueler = ['s0', 's1'];
    d.kurse[1].untis = { klasseId: 2, fachId: 10 }; d.kurse[1].schueler = ['s0'];
    d.einstellungen.untis = {
      schule: 'testschule', benutzer: 'lehrkraft', kuerzel: 'L', abgerufen: '2026-11-18T09:00:00.000Z',
      vollAbgerufen: '2026-11-18T09:00:00.000Z', halbjahrVon: '2026-08-24', halbjahrBis: '2027-01-29', ausfaelle: []
    };
    return d;
  };
  const paketD1 = (d: any, over: any = {}) => ({
    kuerzel: 'L', von: '2026-08-24', bis: '2027-01-29',
    kurse: [
      { klasseId: 1, fachId: 10, name: d.kurse[0].name, fach: d.kurse[0].fach, klasse: d.kurse[0].klasse, raum: '', gehalten: 10, anzahl: 10, schueler: new Set([101, 102]) },
      { klasseId: 2, fachId: 10, name: d.kurse[1].name, fach: d.kurse[1].fach, klasse: d.kurse[1].klasse, raum: '', gehalten: 10, anzahl: 10, schueler: new Set([101]) }
    ],
    schueler: [
      { untisId: 101, vorname: d.schueler[0].vorname, nachname: d.schueler[0].nachname, geschlecht: d.schueler[0].geschlecht },
      { untisId: 102, vorname: d.schueler[1].vorname, nachname: d.schueler[1].nachname, geschlecht: d.schueler[1].geschlecht }
    ],
    stunden: [], fehlzeiten: [], verspaetungen: [], ausfaelle: [], stammdaten: [], ...over
  } as Paket);
  const fz = (sid: string, datum: string, key = '1-10', extra: any = {}) => ({
    id: `uf-${sid}-${datum}`, kursId: 'k-fos', schuelerId: sid, datum, stunden: 1, status: 'E' as const, quelle: 'untis' as const, grund: '', beginn: '08:00', ...extra
  });
  const pFz = (key: string, untisId: number, datum: string, extra: any = {}) => ({
    key, untisId, datum, beginn: '08:00', stunden: 1, status: 'E' as const, grund: '', ...extra
  });
  const pruefeD1 = (d: any, p: any) => {
    const auto = structuredClone(d); const vor = JSON.stringify(auto);
    let automatik: any = null;
    try { geprueftUebernehmen(auto, p, O); } catch (e) { automatik = e; }
    const nein = structuredClone(d); let frageNein = '';
    let neinStopp: any = null;
    try { geprueftUebernehmen(nein, p, O, (t) => { frageNein = t; return false; }); } catch (e) { neinStopp = e; }
    const ja = structuredClone(d); let frageJa = '';
    let jaErgebnis: any; let jaFehler: any = null;
    try { jaErgebnis = geprueftUebernehmen(ja, p, O, (t) => { frageJa = t; return true; }); } catch (e) { jaFehler = e; }
    return {
      auto, vor, automatik, nein, neinStopp, ja, jaErgebnis, jaFehler,
      autoUnveraendert: JSON.stringify(auto) === vor,
      neinUnveraendert: JSON.stringify(nein) === vor,
      autoStopp: automatik instanceof Pruefstopp,
      neinStoppOk: neinStopp instanceof Pruefstopp,
      frageNein, frageJa
    };
  };

  // Grenzfälle: 1 von 16, 2 von 8, 3 von 16, genau 25 Prozent, kompletter Leerabruf
  for (const [n, weg, pos] of [[16, 1, 'start'], [8, 2, 'mitte'], [16, 3, 'ende'], [12, 3, 'mitte'], [4, 1, 'start']] as [number, number, string][]) {
    const d = basisD1();
    const alt = Array.from({ length: n }, (_, i) => fz(i % 2 ? 's1' : 's0', tage(i)));
    d.fehlzeiten = alt;
    const wegSet = new Set((pos === 'start' ? alt.slice(0, weg) : pos === 'ende' ? alt.slice(-weg) : alt.slice(Math.floor((n - weg) / 2), Math.floor((n - weg) / 2) + weg)).map((x: any) => x.id));
    const p = paketD1(d, { fehlzeiten: alt.filter((x: any) => !wegSet.has(x.id)).map((x: any) => pFz('1-10', Number((x.schuelerId === 's0' ? 101 : 102)), x.datum)) });
    const c = datencheck(d, p);
    gleich(`D1 ${n} mit ${weg} fehlend (${pos}): Warnung und Zahl`, [c.warnungen.some((w: string) => w.includes('bisherigen Fehlzeiteinträgen fehlen')), c.weg, c.warnungen.some((w: string) => w.includes('2FOS 25-1 Englisch'))], [true, weg, true]);
  }
  {
    const d = basisD1();
    d.fehlzeiten = Array.from({ length: 16 }, (_, i) => fz(i % 2 ? 's1' : 's0', tage(i)));
    const p = paketD1(d, { fehlzeiten: [] });
    const r = pruefeD1(d, p);
    gleich('D1 Leerantwort: Automatik stoppt ohne Schreibzugriff', [r.autoStopp, r.autoUnveraendert], [true, true]);
    gleich('D1 Leerantwort: Nein bewahrt Stand, Ja übernimmt', [r.neinStoppOk, r.neinUnveraendert, r.jaFehler === null, r.ja.fehlzeiten.filter((f: any) => f.quelle === 'untis').length], [true, true, true, 0]);
    gleich('D1 Leerantwort: Zustimmung fragt und speichert Warnung', [r.frageNein.includes('16 von 16 bisherigen Fehlzeiteinträgen fehlen'), r.frageJa.includes('16 von 16 bisherigen Fehlzeiteinträgen fehlen'), r.ja.einstellungen.untis.datencheck.warnungen.some((w: string) => w.includes('bisherigen Fehlzeiteinträgen fehlen'))], [true, true, true]);
  }
  {
    const d = basisD1();
    const alt = Array.from({ length: 16 }, (_, i) => fz(i % 2 ? 's1' : 's0', tage(i)));
    d.fehlzeiten = alt;
    const p = paketD1(d, { fehlzeiten: alt.slice(1).map((x: any) => pFz('1-10', x.schuelerId === 's0' ? 101 : 102, x.datum)) });
    const ja = structuredClone(d);
    geprueftUebernehmen(ja, p, O, () => true);
    const vor = ja.fehlzeiten.filter((f: any) => f.quelle === 'untis').length;
    geprueftUebernehmen(ja, p, O, () => true);
    const nach = ja.fehlzeiten.filter((f: any) => f.quelle === 'untis');
    gleich('D1 nach Erfolg erneut abrufen: keine Duplikate', [vor, nach.length, new Set(nach.map((f: any) => f.id)).size], [15, 15, 15]);
  }

  // Gleiche Gesamtzahl: Verlust in Kurs A, Zugang in Kurs B
  {
    const d = basisD1();
    d.fehlzeiten = [
      ...Array.from({ length: 8 }, (_, i) => fz(i % 2 ? 's1' : 's0', tage(i), '1-10')),
      ...Array.from({ length: 8 }, (_, i) => ({ ...fz('s0', tage(10 + i), '2-10'), id: `uf-k2-${i}`, kursId: 'k-osz' }))
    ];
    const p = paketD1(d, { fehlzeiten: [
      ...Array.from({ length: 6 }, (_, i) => pFz('1-10', i % 2 ? 102 : 101, tage(i + 2))),
      ...Array.from({ length: 8 }, (_, i) => pFz('2-10', 101, tage(10 + i))),
      pFz('2-10', 101, '2026-11-01'), pFz('2-10', 102, '2026-11-02')
    ] });
    const c = datencheck(d, p);
    gleich('D1 gleiche Gesamtzahl: Verlust in Kurs A nicht durch Zugang verdeckt', [c.vorher, c.weg, c.warnungen.some((w: string) => w.includes('bisherigen Fehlzeiteinträgen fehlen'))], [16, 2, true]);
  }

  // Kurzabgleich: Fenstergrenzen, ältere Zeilen und manuelle Einträge bleiben
  {
    const d = basisD1();
    d.fehlzeiten = [
      fz('s0', '2026-11-09'), fz('s1', '2026-11-10'), fz('s0', '2026-11-11'), fz('s1', '2027-01-29'),
      { id: 'manuell-1', kursId: 'manuell', schuelerId: 's0', datum: '2026-11-10', stunden: 2, status: 'E' as const }
    ];
    const p = paketD1(d, { klassenbuchAb: '2026-11-10', fehlzeiten: [pFz('1-10', 101, '2026-11-11')] });
    const c = datencheck(d, p);
    gleich('D1 Kurzfenster: Grenzen beidseitig, älter und manuell außen vor', [c.vorher, c.weg, c.warnungen.some((w: string) => w.includes('bisherigen Fehlzeiteinträgen fehlen'))], [3, 2, true]);
    const r = pruefeD1(d, p);
    gleich('D1 Kurzfenster: Automatik stoppt, Zustimmung erhält alte und manuelle Zeile', [r.autoStopp, r.autoUnveraendert, r.ja.fehlzeiten.some((f: any) => f.datum === '2026-11-09' && f.quelle === 'untis'), r.ja.fehlzeiten.some((f: any) => f.id === 'manuell-1'), r.ja.fehlzeiten.some((f: any) => f.datum === '2026-11-11' && f.quelle === 'untis')], [true, true, true, true, true]);
  }

  // Halbjahreswechsel: keine Verlustwarnung gegen den alten Zeitraum
  {
    const d = basisD1();
    d.fehlzeiten = [fz('s0', '2026-11-03')];
    const p = paketD1(d, { von: '2027-02-01', bis: '2027-07-02', fehlzeiten: [] });
    gleich('D1 Halbjahreswechsel: keine Fehlzeit-Verlustwarnung', datencheck(d, p).warnungen.some((w: string) => w.includes('bisherigen Fehlzeiteinträgen fehlen')), false);
  }

  // Archivierte Kurse werden vor dem Schreiben erkannt
  {
    const d = basisD1();
    d.kurse.push({ ...d.kurse[0], id: 'k-alt', name: 'Alte Klasse Englisch', klasse: 'ALT', archiviert: '2026-07-31', untis: { klasseId: 9, fachId: 10 }, schueler: ['s0'] });
    d.fehlzeiten = [fz('s0', tage(0), '1-10'), { ...fz('s0', '2026-11-02', '9-10'), id: 'uf-alt', kursId: 'k-alt' }];
    const p = paketD1(d, { fehlzeiten: [pFz('1-10', 101, tage(0))] });
    const c = datencheck(d, p);
    gleich('D1 archivierter Kurs: fehlender Eintrag zählt und wird genannt', [c.weg, c.warnungen.some((w: string) => w.includes('Alte Klasse Englisch'))], [1, true]);
    const r = pruefeD1(d, p);
    gleich('D1 archivierter Kurs: Stopp bewahrt ihn', [r.autoStopp, r.autoUnveraendert, r.auto.fehlzeiten.some((f: any) => f.id === 'uf-alt')], [true, true, true]);
  }

  // Klassenwechsel: Wer den Kurs verlassen hat, zählt nicht als Verlust; verbliebene Einträge schon
  {
    const d = basisD1();
    d.fehlzeiten = [fz('s0', tage(0)), fz('s1', tage(1))];
    const bericht = ['id\tklasse.name', '101\t2FOS 25-1'].join('\n');
    const pOk = paketD1(d, { fehlzeiten: [pFz('1-10', 101, tage(0))], stammdaten: [bericht] });
    pOk.kurse[0].schueler = new Set([101]);
    const cOk = datencheck(d, pOk);
    gleich('D1 Klassenwechsel: ausgetretene Person ohne Verlustwarnung', [cOk.vorher, cOk.weg, cOk.warnungen], [1, 0, []]);
    const pWeg = paketD1(d, { fehlzeiten: [], stammdaten: [bericht] });
    pWeg.kurse[0].schueler = new Set([101]);
    const cWeg = datencheck(d, pWeg);
    gleich('D1 Klassenwechsel: Verlust der verbliebenen Person zählt', [cWeg.vorher, cWeg.weg, cWeg.warnungen.some((w: string) => w.includes('1 von 1 bisherigen Fehlzeiteinträgen fehlen'))], [1, 1, true]);
  }

  // Gegenproben: Reihenfolge, Statuswechsel, korrigierte Minuten und Summen je Person
  {
    const d = basisD1();
    d.fehlzeiten = [fz('s0', tage(0), '1-10', { status: 'E' }), fz('s1', tage(1), '1-10', { status: 'offen' }), fz('s0', tage(2), '1-10', { status: 'UE' })];
    d.verspaetungen = [
      { id: 'v1', kursId: 'k-fos', schuelerId: 's0', datum: tage(3), ankunft: '08:10', minuten: 10, quelle: 'untis' as const },
      { id: 'v2', kursId: 'k-osz', schuelerId: 's0', datum: tage(4), ankunft: '08:05', minuten: 5, quelle: 'untis' as const }
    ];
    const p = paketD1(d, {
      fehlzeiten: [
        pFz('1-10', 101, tage(2), { status: 'E' }),
        pFz('1-10', 102, tage(1), { status: 'UE' }),
        pFz('1-10', 101, tage(0), { status: 'UE' })
      ],
      verspaetungen: [
        { key: '2-10', untisId: 101, datum: tage(4), ankunft: '08:07', minuten: 7 },
        { key: '1-10', untisId: 101, datum: tage(3), ankunft: '08:12', minuten: 12 }
      ]
    });
    const c = datencheck(d, p);
    gleich('D1 Gegenproben: Reihenfolge, Status und Minuten lösen keine Warnung aus', c.warnungen, []);
    const r = pruefeD1(d, p);
    const summe = (dd: any, sid: string) => dd.fehlzeiten.filter((f: any) => f.schuelerId === sid).reduce((a: number, f: any) => a + f.stunden, 0);
    gleich('D1 Gegenproben: Status und Minuten übernommen, Summen je Person gleich', [
      r.jaFehler === null,
      r.ja.fehlzeiten.find((f: any) => f.schuelerId === 's1' && f.datum === tage(1))?.status,
      r.ja.verspaetungen.find((v: any) => v.kursId === 'k-fos' && v.datum === tage(3))?.minuten,
      summe(r.ja, 's0'), summe(r.ja, 's1'), summe(d, 's0'), summe(d, 's1')
    ], [true, 'UE', 12, 2, 1, 2, 1]);
  }

  // Umbuchungen nur am selben Unterrichtstermin; bestehende Einträge verdecken keinen Verlust
  {
    const tag0 = tage(0);
    const v = (datum: string, ankunft: string, minuten: number) => ({ key: '1-10', untisId: 101, datum, ankunft, minuten });

    const dFehlt = basisD1();
    dFehlt.fehlzeiten = [fz('s0', tag0, '1-10', { beginn: '08:00' })];
    dFehlt.verspaetungen = [{ id: 'v-10', kursId: 'k-fos', schuelerId: 's0', datum: tag0, ankunft: '10:05', minuten: 5, quelle: 'untis' as const }];
    const pMitVersp = paketD1(dFehlt, { verspaetungen: [v(tag0, '10:05', 5)] });
    const cFehlt = datencheck(dFehlt, pMitVersp);
    gleich('D1 bestehende Verspätung verdeckt fehlende Fehlzeit am selben Tag nicht', [cFehlt.warnungen.some((w: string) => w.includes('1 von 1 bisherigen Fehlzeiteinträgen fehlen')), cFehlt.warnungen.some((w: string) => w.includes('Verspätungen fehlen'))], [true, false]);
    const rFehlt = pruefeD1(dFehlt, pMitVersp);
    gleich('D1 bestehende Verspätung: Automatik stoppt unverändert', [rFehlt.autoStopp, rFehlt.autoUnveraendert], [true, true]);

    const dFalscheStunde = basisD1();
    dFalscheStunde.fehlzeiten = [fz('s0', tag0, '1-10', { beginn: '08:00' })];
    const cFalscheStunde = datencheck(dFalscheStunde, paketD1(dFalscheStunde, { verspaetungen: [v(tag0, '10:10', 10)] }));
    gleich('D1 Fehlzeit-Umbuchung auf einen anderen Termin zählt nicht als Umbuchung', cFalscheStunde.warnungen.some((w: string) => w.includes('Fehlzeiteinträgen fehlen')), true);

    const dVersp = basisD1();
    dVersp.fehlzeiten = [fz('s0', tag0, '1-10', { beginn: '10:00' })];
    dVersp.verspaetungen = [{ id: 'v-08', kursId: 'k-fos', schuelerId: 's0', datum: tag0, ankunft: '08:05', minuten: 5, quelle: 'untis' as const }];
    const pMitFehl = paketD1(dVersp, { fehlzeiten: [pFz('1-10', 101, tag0, { beginn: '10:00' })] });
    const cVersp = datencheck(dVersp, pMitFehl);
    gleich('D1 bestehende Fehlzeit verdeckt fehlende Verspätung am selben Tag nicht', [cVersp.warnungen.some((w: string) => w.includes('1 von 1 bisherigen Verspätungen fehlen')), cVersp.warnungen.some((w: string) => w.includes('Fehlzeiteinträgen fehlen'))], [true, false]);

    const dVerspAndere = basisD1();
    dVerspAndere.verspaetungen = [{ id: 'v-08', kursId: 'k-fos', schuelerId: 's0', datum: tag0, ankunft: '08:05', minuten: 5, quelle: 'untis' as const }];
    gleich('D1 Verspätung am anderen Termin desselben Tages zählt als Verlust', datencheck(dVerspAndere, paketD1(dVerspAndere, { verspaetungen: [v(tag0, '10:05', 5)] })).warnungen.some((w: string) => w.includes('Verspätungen fehlen')), true);

    // Bereits vorhandene Einträge dürfen keine Umbuchung vortäuschen (gleicher Tag und gleicher Termin)
    const dBeideF = basisD1();
    dBeideF.fehlzeiten = [fz('s0', tag0, '1-10', { beginn: '08:00' })];
    dBeideF.verspaetungen = [{ id: 'v-08', kursId: 'k-fos', schuelerId: 's0', datum: tag0, ankunft: '08:05', minuten: 5, quelle: 'untis' as const }];
    const cBeideF = datencheck(dBeideF, paketD1(dBeideF, { verspaetungen: [v(tag0, '08:05', 5)] }));
    gleich('D1 vorhandene Verspätung täuscht keine Fehlzeit-Umbuchung vor', [cBeideF.warnungen.some((w: string) => w.includes('1 von 1 bisherigen Fehlzeiteinträgen fehlen')), cBeideF.warnungen.some((w: string) => w.includes('Verspätungen fehlen'))], [true, false]);

    const dBeideV = basisD1();
    dBeideV.fehlzeiten = [fz('s0', tag0, '1-10', { beginn: '08:00' })];
    dBeideV.verspaetungen = [{ id: 'v-08', kursId: 'k-fos', schuelerId: 's0', datum: tag0, ankunft: '08:05', minuten: 5, quelle: 'untis' as const }];
    const cBeideV = datencheck(dBeideV, paketD1(dBeideV, { fehlzeiten: [pFz('1-10', 101, tag0, { beginn: '08:00' })] }));
    gleich('D1 vorhandene Fehlzeit täuscht keine Verspätungs-Umbuchung vor', [cBeideV.warnungen.some((w: string) => w.includes('1 von 1 bisherigen Verspätungen fehlen')), cBeideV.warnungen.some((w: string) => w.includes('Fehlzeiteinträgen fehlen'))], [true, false]);

    // Echte Umbuchungen am selben Termin
    const dFzuV = basisD1();
    dFzuV.fehlzeiten = [fz('s0', tag0, '1-10', { beginn: '08:00' })];
    const pFzuV = paketD1(dFzuV, { verspaetungen: [v(tag0, '08:10', 10)] });
    const cFzuV = datencheck(dFzuV, pFzuV);
    const rFzuV = pruefeD1(dFzuV, pFzuV);
    gleich('D1 echte Umbuchung Fehlzeit zu Verspätung am selben Termin', [cFzuV.warnungen, rFzuV.jaFehler === null, rFzuV.ja.fehlzeiten.filter((f: any) => f.quelle === 'untis').length, rFzuV.ja.verspaetungen.filter((x: any) => x.quelle === 'untis').length], [[], true, 0, 1]);

    const dVzuF = basisD1();
    dVzuF.verspaetungen = [{ id: 'v-08', kursId: 'k-fos', schuelerId: 's0', datum: tag0, ankunft: '08:10', minuten: 10, quelle: 'untis' as const }];
    const pVzuF = paketD1(dVzuF, { fehlzeiten: [pFz('1-10', 101, tag0, { beginn: '08:00' })] });
    const cVzuF = datencheck(dVzuF, pVzuF);
    const rVzuF = pruefeD1(dVzuF, pVzuF);
    gleich('D1 echte Umbuchung Verspätung zu Fehlzeit am selben Termin', [cVzuF.warnungen, rVzuF.jaFehler === null, rVzuF.ja.fehlzeiten.filter((f: any) => f.quelle === 'untis').length, rVzuF.ja.verspaetungen.filter((x: any) => x.quelle === 'untis').length], [[], true, 1, 0]);

    // Mehrfacheinträge und mehrere Termine am selben Tag
    const dMehr = basisD1();
    dMehr.fehlzeiten = [fz('s0', tag0, '1-10', { beginn: '08:00' }), fz('s0', tag0, '1-10', { beginn: '10:00' })];
    const cMehr = datencheck(dMehr, paketD1(dMehr, { fehlzeiten: [pFz('1-10', 101, tag0, { beginn: '08:00' })] }));
    gleich('D1 mehrere Termine am selben Tag: nur der fehlende zählt', [cMehr.warnungen.some((w: string) => w.includes('1 von 2 bisherigen Fehlzeiteinträgen fehlen')), cMehr.warnungen.some((w: string) => w.includes('10:00'))], [true, true]);

    const dDup = basisD1();
    dDup.fehlzeiten = [fz('s0', tag0, '1-10', { beginn: '08:00' }), { ...fz('s0', tag0, '1-10', { beginn: '08:00' }), id: 'uf-doppelt' }];
    const cDup = datencheck(dDup, paketD1(dDup, { fehlzeiten: [pFz('1-10', 101, tag0, { beginn: '08:00' })] }));
    gleich('D1 Mehrfacheintrag am selben Termin: eine fehlende Zeile zählt', cDup.warnungen.some((w: string) => w.includes('1 von 2 bisherigen Fehlzeiteinträgen fehlen')), true);

    const dZweiV = basisD1();
    dZweiV.verspaetungen = [
      { id: 'v-08', kursId: 'k-fos', schuelerId: 's0', datum: tag0, ankunft: '08:05', minuten: 5, quelle: 'untis' as const },
      { id: 'v-10', kursId: 'k-fos', schuelerId: 's0', datum: tag0, ankunft: '10:05', minuten: 5, quelle: 'untis' as const }
    ];
    const cZweiV = datencheck(dZweiV, paketD1(dZweiV, { verspaetungen: [v(tag0, '08:05', 5)] }));
    gleich('D1 zwei Verspätungen am selben Tag: die fehlende am anderen Termin zählt', [cZweiV.warnungen.some((w: string) => w.includes('1 von 2 bisherigen Verspätungen fehlen')), cZweiV.warnungen.some((w: string) => w.includes('10:00'))], [true, true]);

    const dLangeVersp = basisD1();
    dLangeVersp.fehlzeiten = [fz('s0', tag0, '1-10', { beginn: '08:00' })];
    gleich('D1 echte Umbuchung mit langer Verspätung über die Stundengrenze', datencheck(dLangeVersp, paketD1(dLangeVersp, { verspaetungen: [v(tag0, '09:30', 90)] })).warnungen, []);
  }

  // Verspätungen: jeder fehlende Eintrag zählt, Mehrfacheinträge werden gezählt
  {
    const d = basisD1();
    d.verspaetungen = Array.from({ length: 8 }, (_, i) => ({
      id: `v-${i}`, kursId: 'k-fos', schuelerId: i % 2 ? 's1' : 's0', datum: tage(i), ankunft: '08:05', minuten: 5, quelle: 'untis' as const
    }));
    d.verspaetungen.push({ ...d.verspaetungen[0], id: 'v-doppelt' });
    const p = paketD1(d, { verspaetungen: [
      ...Array.from({ length: 7 }, (_, i) => ({ key: '1-10', untisId: i % 2 ? 102 : 101, datum: tage(i), ankunft: '08:05', minuten: 5 })),
      { key: '1-10', untisId: 101, datum: '2026-11-20', ankunft: '09:05', minuten: 5 }
    ] });
    const c = datencheck(d, p);
    gleich('D1 Verspätungen: 1 fehlende und 1 Mehrfachzeile zählen, Zugang verdeckt nicht', [c.warnungen.some((w: string) => w.includes('Verspätungen fehlen')), c.warnungen.some((w: string) => w.includes('2 von 9'))], [true, true]);
    const r = pruefeD1(d, p);
    gleich('D1 Verspätungen: Automatik stoppt, Nein und Ja getrennt', [r.autoStopp, r.autoUnveraendert, r.neinStoppOk, r.neinUnveraendert, r.jaFehler === null, r.ja.verspaetungen.filter((v: any) => v.quelle === 'untis').length], [true, true, true, true, true, 8]);
  }

  // Klassenleitung: Fehlzeiten, Verspätungen und Klassenbucheinträge getrennt prüfen
  {
    const d = basisD1();
    const basisBlock = [{ datum: '2026-08-24', beginn: '08:00', ende: '08:45', fach: 'Englisch', stunden: 1 }];
    d.einstellungen.leitung = { abgerufen: '2026-11-18T09:00:00.000Z', klassen: [{
      klasseId: 51, name: 'KBM 26-1', quelle: 'untis', schueler: [], liste: 'export', gehalten: 10, geplant: 10,
      von: '2026-08-24', bis: '2027-01-29', basis: basisBlock,
      fehl: [{ untisId: 101, datum: '2026-11-03', beginn: '08:00', stunden: 1, status: 'E' }, { untisId: 101, datum: '2026-11-04', beginn: '08:00', stunden: 1, status: 'UE' }],
      versp: [{ untisId: 101, datum: '2026-11-05', beginn: '08:00', minuten: 5 }],
      eintraege: [{ untisId: 101, datum: '2026-11-03', text: 'Störung im Unterricht' }]
    }] };
    const leitung = (over: any = {}) => ({
      klasseId: 51, name: 'KBM 26-1', quelle: 'untis' as const, schueler: [], liste: 'export' as const, gehalten: 10, geplant: 10,
      von: '2026-08-24', bis: '2027-01-29', basis: basisBlock,
      fehl: [{ untisId: 101, datum: '2026-11-03', beginn: '08:00', stunden: 1, status: 'E' as const }, { untisId: 101, datum: '2026-11-04', beginn: '08:00', stunden: 1, status: 'UE' as const }],
      versp: [{ untisId: 101, datum: '2026-11-05', beginn: '08:00', minuten: 5 }],
      eintraege: [{ untisId: 101, datum: '2026-11-03', text: 'Störung im Unterricht' }],
      ...over
    });
    const pOk = paketD1(d, { leitung: [leitung()] });
    gleich('D1 Leitung Gegenprobe: gleiche Daten ohne Warnung', datencheck(d, pOk).warnungen, []);
    gleich('D1 Leitung Statuswechsel ist kein Verlust', datencheck(d, paketD1(d, { leitung: [leitung({ fehl: [{ untisId: 101, datum: '2026-11-03', beginn: '08:00', stunden: 1, status: 'UE' }, { untisId: 101, datum: '2026-11-04', beginn: '08:00', stunden: 1, status: 'E' }] })] })).warnungen, []);
    const fehlt = datencheck(d, paketD1(d, { leitung: [leitung({ fehl: [{ untisId: 101, datum: '2026-11-03', beginn: '08:00', stunden: 1, status: 'E' }] })] })).warnungen;
    gleich('D1 Leitung: eine fehlende Fehlzeit wird gemeldet', [fehlt.some((w: string) => w.includes('Klassenleitung KBM 26-1 · 1 von 2 Fehlzeiteinträgen fehlen')), fehlt.some((w: string) => w.includes('Verspätungen'))], [true, false]);
    const versp = datencheck(d, paketD1(d, { leitung: [leitung({ versp: [] })] })).warnungen;
    gleich('D1 Leitung: fehlende Verspätung wird getrennt gemeldet', [versp.some((w: string) => w.includes('Klassenleitung KBM 26-1 · 1 von 1 Verspätungen fehlen')), versp.some((w: string) => w.includes('Fehlzeiteinträgen'))], [true, false]);
    const eintrag = datencheck(d, paketD1(d, { leitung: [leitung({ eintraege: [] })] })).warnungen;
    gleich('D1 Leitung: fehlender Klassenbucheintrag wird gemeldet', [eintrag.some((w: string) => w.includes('Klassenbucheinträgen fehlen')), eintrag.some((w: string) => w.includes('Fehlzeiteinträgen'))], [true, false]);
    const kurz = datencheck(d, paketD1(d, { klassenbuchAb: '2026-11-04', leitung: [leitung({ fehl: [{ untisId: 101, datum: '2026-11-04', beginn: '08:00', stunden: 1, status: 'UE' }], versp: [] })] })).warnungen;
    gleich('D1 Leitung Kurzfenster: ältere Einträge außerhalb bleiben außen vor', [kurz.some((w: string) => w.includes('Fehlzeiteinträgen')), kurz.some((w: string) => w.includes('Verspätungen fehlen'))], [false, true]);
  }
}

// ---------- QA 2D D2: fehlende Unterrichtstermine und gemeldete Änderungen ----------
{
  const O = { beispielEntfernen: false, benutzer: 'lehrkraft', schule: 'testschule' };
  const basisD2 = () => {
    const d = beispielDaten(new Date('2026-11-18T10:00')) as any;
    d.mitarbeit = []; d.fehlzeiten = []; d.verspaetungen = []; d.notizen = [];
    d.schueler[0].untisId = 101; d.schueler[1].untisId = 102;
    d.kurse = [d.kurse[0], d.kurse[1]];
    d.kurse[0].untis = { klasseId: 1, fachId: 10 }; d.kurse[0].schueler = ['s0', 's1'];
    d.kurse[1].untis = { klasseId: 2, fachId: 10 }; d.kurse[1].schueler = ['s0'];
    d.einstellungen.untis = {
      schule: 'testschule', benutzer: 'lehrkraft', kuerzel: 'L', abgerufen: '2026-11-18T09:00:00.000Z',
      vollAbgerufen: '2026-11-18T09:00:00.000Z', halbjahrVon: '2026-08-24', halbjahrBis: '2027-01-29', ausfaelle: []
    };
    return d;
  };
  const term = (key: string, datum: string, beginn = '08:00', ende = '08:45') => ({ key, datum, beginn, ende });
  const planStrings = (terme: { datum: string; beginn: string; ende: string }[]) => terme.map((t) => `${t.datum}|${t.beginn}|${t.ende}`).sort();
  const paketD2 = (d: any, termine: any[], over: any = {}) => ({
    kuerzel: 'L', von: '2026-08-24', bis: '2027-01-29',
    kurse: d.kurse.map((k: any) => ({
      klasseId: k.untis.klasseId, ...(k.untis.klassen ? { klassen: k.untis.klassen } : {}), fachId: k.untis.fachId,
      name: k.name, fach: k.fach, klasse: k.klasse, raum: '', gehalten: 10, anzahl: 10,
      schueler: new Set(k.schueler.map((id: string) => id === 's0' ? 101 : 102))
    })),
    schueler: [
      { untisId: 101, vorname: d.schueler[0].vorname, nachname: d.schueler[0].nachname, geschlecht: d.schueler[0].geschlecht },
      { untisId: 102, vorname: d.schueler[1].vorname, nachname: d.schueler[1].nachname, geschlecht: d.schueler[1].geschlecht }
    ],
    stunden: [], fehlzeiten: [], verspaetungen: [], ausfaelle: [], stammdaten: [], termine, ...over
  } as Paket);
  const pruefeD2 = (d: any, p: any) => {
    const auto = structuredClone(d); const vor = JSON.stringify(auto);
    let automatik: any = null;
    try { geprueftUebernehmen(auto, p, O); } catch (e) { automatik = e; }
    const nein = structuredClone(d); let neinStopp: any = null; let frage = '';
    try { geprueftUebernehmen(nein, p, O, (t) => { frage = t; return false; }); } catch (e) { neinStopp = e; }
    const ja = structuredClone(d); let jaFehler: any = null;
    try { geprueftUebernehmen(ja, p, O, () => true); } catch (e) { jaFehler = e; }
    return {
      auto, vor, nein, ja, automatik, neinStopp, jaFehler, frage,
      autoStopp: automatik instanceof Pruefstopp,
      neinStoppOk: neinStopp instanceof Pruefstopp,
      autoUnveraendert: JSON.stringify(auto) === vor,
      neinUnveraendert: JSON.stringify(nein) === vor
    };
  };
  const daten = ['2026-09-07', '2026-09-14', '2026-09-21', '2026-09-28', '2026-10-05'];

  for (const [name, weg] of [['Anfang', [0]], ['Mitte', [2]], ['Ende', [4]], ['mehrere', [1, 3]]] as [string, number[]][]) {
    const d = basisD2();
    const alteTerme = daten.map((x) => term('1-10', x));
    d.kurse[0].untisStunden = planStrings(alteTerme);
    const neueTerme = daten.filter((_, i) => !weg.includes(i)).map((x) => term('1-10', x));
    const p = paketD2(d, neueTerme);
    const c = datencheck(d, p);
    gleich(`D2 Kürzung ${name}: Warnung nennt Kurs und Zeitraum`, [c.warnungen.some((w: string) => w.includes('Unterrichtsterminen fehlen')), c.warnungen.some((w: string) => w.includes(d.kurse[0].name)), c.warnungen.some((w: string) => w.includes('2026-'))], [true, true, true]);
    const r = pruefeD2(d, p);
    gleich(`D2 Kürzung ${name}: Automatik und Nein bewahren den Stand`, [r.autoStopp, r.autoUnveraendert, r.neinStoppOk, r.neinUnveraendert, r.frage.includes('Unterrichtsterminen fehlen')], [true, true, true, true, true]);
    gleich(`D2 Kürzung ${name}: Ja übernimmt den verkürzten Plan`, [r.jaFehler === null, JSON.stringify(r.ja.kurse[0].untisStunden)], [true, JSON.stringify(planStrings(neueTerme))]);
  }

  // Gleiche Gesamtzahl: Termin in Kurs A fehlt, Zugang in Kurs B oder am anderen Tag
  {
    const d = basisD2();
    d.kurse[0].untisStunden = planStrings(daten.slice(0, 3).map((x) => term('1-10', x)));
    const p = paketD2(d, [...daten.slice(0, 1).concat(daten.slice(2, 3)).map((x) => term('1-10', x)), term('2-10', '2026-10-12')]);
    const c = datencheck(d, p);
    gleich('D2 gleiche Gesamtzahl: fehlender Termin nicht durch Zugang verdeckt', [c.warnungen.some((w: string) => w.includes('1 von 3 bisherigen Unterrichtsterminen fehlen')), c.warnungen.some((w: string) => w.includes(d.kurse[0].name))], [true, true]);
    const d2 = basisD2();
    d2.kurse[0].untisStunden = planStrings(daten.slice(0, 3).map((x) => term('1-10', x)));
    const p2 = paketD2(d2, [term('1-10', daten[0]), term('1-10', daten[2]), term('1-10', '2026-10-12')]);
    gleich('D2 gleiche Gesamtzahl im selben Kurs: fehlender Termin nicht verdeckt', datencheck(d2, p2).warnungen.some((w: string) => w.includes('1 von 3 bisherigen Unterrichtsterminen fehlen')), true);
  }

  // Leerer Plan auf bestehendem Bestand
  {
    const d = basisD2();
    d.kurse[0].untisStunden = planStrings(daten.map((x) => term('1-10', x)));
    const p = paketD2(d, []);
    gleich('D2 leerer Plan: Warnung für alle Termine', datencheck(d, p).warnungen.some((w: string) => w.includes('5 von 5 bisherigen Unterrichtsterminen fehlen')), true);
    const r = pruefeD2(d, p);
    gleich('D2 leerer Plan: Automatik und Nein bewahren, Ja leert den Plan', [r.autoStopp, r.autoUnveraendert, r.neinStoppOk, r.neinUnveraendert, r.jaFehler === null, JSON.stringify(r.ja.kurse[0].untisStunden)], [true, true, true, true, true, JSON.stringify([])]);
    const kurzPlan = daten.slice(0, 4).map((x) => term('1-10', x));
    const pKurz = paketD2(d, kurzPlan);
    const ja = structuredClone(d);
    geprueftUebernehmen(ja, pKurz, O, () => true);
    geprueftUebernehmen(ja, pKurz, O, () => true);
    gleich('D2 nach Zustimmung erneut abrufen: Plan ohne Duplikate', [ja.kurse[0].untisStunden.length, new Set(ja.kurse[0].untisStunden).size], [4, 4]);
  }

  // Gemeldete Änderungen: Ausfall, Vertretung, Raumwechsel, Ferien, Blockstunde, Doppelsteckung
  {
    const d = basisD2();
    d.kurse[0].untisStunden = planStrings(daten.map((x) => term('1-10', x)));
    const alle = daten.map((x) => term('1-10', x));
    const ohneMitte = alle.filter((_, i) => i !== 2);
    const ausfall = { key: '1-10', datum: daten[2], beginn: '08:00' };
    gleich('D2 gemeldeter Ausfall ist keine stille Loss-Warnung', datencheck(d, paketD2(d, ohneMitte, { ausfaelle: [ausfall] })).warnungen, []);
    gleich('D2 Vertretung ist gültige Gegenprobe', datencheck(d, paketD2(d, alle, { ausfaelle: [ausfall], tage: [{ key: '1-10', datum: daten[2], beginn: '08:00', ende: '08:45', titel: '2FOS 25-1 Englisch', abgegeben: true }] })).warnungen, []);
    gleich('D2 Raumwechsel ist gültige Gegenprobe', datencheck(d, paketD2(d, alle, { tage: [{ key: '1-10', datum: daten[0], beginn: '08:00', ende: '08:45', titel: '2FOS 25-1 Englisch', raum: 'R202' }] })).warnungen, []);
    gleich('D2 Ferien sind gültige Gegenprobe', datencheck(d, paketD2(d, alle, { ferien: [{ name: 'Herbstferien', von: '2026-10-12', bis: '2026-10-23' }] })).warnungen, []);
    const blockD = basisD2();
    blockD.kurse[0].untisStunden = ['2026-11-02|08:00|12:00'];
    gleich('D2 Blockstunde ist gültige Gegenprobe', datencheck(blockD, paketD2(blockD, [term('1-10', '2026-11-02', '08:00', '12:00')])).warnungen, []);
    const doppelD = basisD2();
    doppelD.kurse[0].untis = { klasseId: 16, klassen: [16, 17], fachId: 10 };
    doppelD.kurse[0].untisStunden = planStrings(daten.slice(0, 2).map((x) => term('16+17-10', x)));
    gleich('D2 Doppelsteckung ist gültige Gegenprobe', datencheck(doppelD, paketD2(doppelD, daten.slice(0, 2).map((x) => term('16+17-10', x)))).warnungen, []);
  }

  // Termine, geplante und gehaltene Stunden sowie Fehlquoten bleiben beim Stopp gleich
  {
    const d = basisD2();
    d.kurse[0].untisStunden = planStrings(daten.slice(0, 3).map((x) => term('1-10', x)));
    d.fehlzeiten = [{ id: 'f1', kursId: 'k-fos', schuelerId: 's0', datum: daten[1], stunden: 1, status: 'E' as const, quelle: 'untis' as const, grund: '', beginn: '08:00' }];
    const raum = { id: '2026-1', nr: 1 as const, name: '1. Hj. 2026/27', von: '2026-08-24', bis: '2027-01-31' };
    const jetzt = new Date('2026-09-22T12:00:00');
    const vorBasis = stundenbasis(d, d.kurse[0], jetzt, raum);
    const vorFz = fehlzeitenVon(d, 'k-fos', 's0', jetzt, raum);
    const p = paketD2(d, daten.slice(0, 3).map((x) => term('1-10', x)), {
      fehlzeiten: [{ key: '1-10', untisId: 101, datum: daten[1], beginn: '08:00', stunden: 1, status: 'E', grund: '' }]
    });
    gleich('D2 gültige Wiederholung: keine Warnung, Quote bleibt', [datencheck(d, p).warnungen, vorBasis.geplant, vorBasis.gehalten, vorFz.stunden, Math.round(vorFz.quote! * 1e6) / 1e6], [[], 3, 3, 1, Math.round((1 / 3) * 1e6) / 1e6]);
    const kurz = paketD2(d, daten.slice(0, 2).map((x) => term('1-10', x)), {
      fehlzeiten: [{ key: '1-10', untisId: 101, datum: daten[1], beginn: '08:00', stunden: 1, status: 'E', grund: '' }]
    });
    const r = pruefeD2(d, kurz);
    gleich('D2 Stopp lässt Termine, Stundenbasis und Fehlquote unverändert', [r.autoStopp, r.autoUnveraendert, r.autoUnveraendert ? stundenbasis(r.auto, r.auto.kurse[0], jetzt, raum).geplant === vorBasis.geplant : null, stundenbasis(r.ja, r.ja.kurse[0], jetzt, raum).geplant], [true, true, true, 2]);
  }
}

console.log(`${ok} Übernahme-Prüfungen bestanden, ${fehler} fehlgeschlagen`);
if (fehler) process.exit(1);
