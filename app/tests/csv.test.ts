// CSV-Helfer und Klassenlisten nach dem Modulschnitt (E265): leere und vollständige Listen, Trennzeichen,
// Umlaute, doppelte Namen; Kursanlage und Sitzplanvorlage bleiben gleich. Nur erfundene Daten.
// Aufruf: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FELDER, spaltenErkennen, zeileLesen } from '../src/lib/csv.ts';
import { klassenAus, alsText } from '../src/lib/klassenlisten.ts';
import { kursAnlegen } from '../src/lib/kurs.ts';
import { schnellKurs } from '../src/lib/schnellstart.ts';
import { tabelleLesen } from '../src/lib/untisimport/bausteine.ts';
import { kursAnlegen as kursAusImport } from '../src/lib/import.ts';
import { FELDER as felderAusStammdaten, spaltenErkennen as spaltenAusStammdaten, zeileLesen as zeileAusStammdaten } from '../src/lib/stammdaten.ts';

import { blattZeilen, mappeAusDatei } from '../src/lib/xlsx.ts';
import { zipSchreiben } from '../src/lib/zip.ts';

import * as tabellenwerte from '../src/lib/tabellenwerte.ts';
import * as untis from '../src/lib/untisimport.ts';
import { datumLesen } from '../src/lib/untisimport/geburtsdatum.ts';

const kopf = ['Schüler_Nachname', 'Schüler_Vorname', 'Klassen_Klassenbezeichnung', 'Schueler_LokalerCode', 'Schueler_Freigabe_Zum', 'Schueler_Geburtsdatum', 'Schueler_Email', 'Schueler_Geschlecht'];
const zeile = (klasse: string, vor: string, nach: string, code = '', ab = '', geschlecht = '') => ({
  'Klassen_Klassenbezeichnung': klasse, 'Schüler_Vorname': vor, 'Schüler_Nachname': nach,
  Schueler_LokalerCode: code, Schueler_Freigabe_Zum: ab, Schueler_Geburtsdatum: '01.02.2008',
  Schueler_Email: 'geheim@example.org', Schueler_Geschlecht: geschlecht
});

test('Leere Klassenliste meldet die fehlenden Pflichtspalten', () => {
  const soll = { fehler: 'In der Datei fehlen diese Spalten: Klasse, Vorname, Nachname.' };
  assert.deepEqual(klassenAus([], '2026-12-22'), soll);
  assert.deepEqual(klassenAus([{}], '2026-12-22'), soll);
});

test('Vollständige Klassenliste: Umlaute, doppelte Namen, Abgang und Sortierung', () => {
  const voll = [
    zeile('12B', 'Cem', 'Can', '3'),
    zeile('2A', 'Anna Lena', 'von der Heide', '1'),
    zeile('2A', 'Anna Lena', 'von der Heide', '1'), // gleicher Code, doppelt
    zeile('2A', 'Anna Lena', 'von der Heide', '9'), // gleicher Name, anderer Code
    zeile('2A', 'Jörg', 'Müller', '2', '', 'männlich'),
    zeile('2A', 'Jörg', 'Müller', '', '', 'männlich'), // gleicher Name ohne Code
    zeile('2A', 'Jörg', 'Müller', '', '', 'männlich'), // gleicher Name ohne Code, doppelt
    zeile('2A', 'Ömer', 'Şahin', '', '', 'männlich'),
    zeile('2A', 'Weg', 'Gegangen', '4', '31.07.2026'),
    zeile('2A', 'Noch', 'Da', '5', '31.07.2027'),
    zeile('2A', '', '', '6'),
    zeile('', 'Ohne', 'Klasse', '7')
  ];
  const r = klassenAus(voll, '2026-12-22');
  assert.ok(!('fehler' in r));
  assert.deepEqual([r.anzahl, r.abgegangen, r.ohneName, r.ohneKlasse], [7, 1, 1, 1]);
  assert.deepEqual(r.datei.klassen.map((k) => [k.name, k.namen.length]), [['2A', 6], ['12B', 1]]);
  assert.deepEqual(r.datei.klassen[0].namen, [
    ['Noch', 'Da'],
    ['Jörg', 'Müller'],
    ['Jörg', 'Müller'],
    ['Ömer', 'Şahin'],
    ['Anna Lena', 'von der Heide'],
    ['Anna Lena', 'von der Heide']
  ]);
  assert.equal(alsText(r.datei.klassen[0].namen).split('\n').length, 6);
});

test('Trennzeichen: Komma, Semikolon und Tabulator ergeben dieselbe Zuordnung', () => {
  const csv = (t: string) => [
    kopf.join(t),
    zeile('12B', 'Cem', 'Can', '3'),
    zeile('2A', 'Jörg', 'Müller', '2', '', 'männlich'),
    zeile('2A', 'Anna', 'Weiß', '', '', 'weiblich')
  ].map((z) => (typeof z === 'string' ? z : kopf.map((k) => (z as Record<string, string>)[k] ?? '').join(t))).join('\n');
  const erwartet = klassenAus(tabelleLesen(csv(';')), '2026-12-22');
  assert.deepEqual(erwartet, {
    datei: { v: 1, stand: '2026-12-22', klassen: [
      { name: '2A', namen: [['Jörg', 'Müller'], ['Anna', 'Weiß']] },
      { name: '12B', namen: [['Cem', 'Can']] }
    ] },
    anzahl: 3, ohneName: 0, ohneKlasse: 0, abgegangen: 0
  });
  for (const t of [',', ';', '\t']) assert.deepEqual(klassenAus(tabelleLesen(csv(t)), '2026-12-22'), erwartet);
});

test('Spalten erkennen: leere Liste, Umlaute, Lange LUSD-Namen und doppelte Köpfe', () => {
  assert.deepEqual(spaltenErkennen([]), {});
  assert.deepEqual(spaltenErkennen(kopf), {
    nachname: 'Schüler_Nachname', vorname: 'Schüler_Vorname', geburt: 'Schueler_Geburtsdatum',
    klasse: 'Klassen_Klassenbezeichnung', geschlecht: 'Schueler_Geschlecht', mail: 'Schueler_Email',
    lusd: 'Schueler_LokalerCode', abgang: 'Schueler_Freigabe_Zum'
  });
  assert.deepEqual(spaltenErkennen(['Name', 'Nachname', 'Vorname', 'E-Mail', 'E-Mail']), {
    nachname: 'Nachname', vorname: 'Vorname', mail: 'E-Mail'
  });
  assert.deepEqual(FELDER.filter((f) => f.noetig).map((f) => f.feld), ['nachname', 'vorname']);
});

test('Zeile lesen: leer und vollständig mit Umlauten, Schulmail und Abgang', () => {
  const z = spaltenErkennen(kopf);
  assert.deepEqual(zeileLesen({}, z), { vorname: '', nachname: '', geburt: '', geschlecht: undefined, klasse: '', mail: '', nta: '', untisId: undefined });
  assert.deepEqual(zeileLesen({
    'Schüler_Nachname': ' Müller ', 'Schüler_Vorname': ' Jörg ', 'Klassen_Klassenbezeichnung': '2A',
    Schueler_LokalerCode: '2', Schueler_Freigabe_Zum: '31.07.2026', Schueler_Geburtsdatum: '01.02.2008',
    Schueler_Email: 'J.Mueller@OSZ-LUS.DE', Schueler_Geschlecht: 'männlich'
  }, z), {
    vorname: 'Jörg', nachname: 'Müller', geburt: '2008-02-01', geschlecht: 'm', klasse: '2A',
    mail: 'j.mueller@osz-lus.de', nta: '', lusd: '2', abgang: '2026-07-31', untisId: undefined
  });
});

test('Kursanlage und Schnellstart behalten Sitzplanvorlage und Standardgewichte', () => {
  const k = kursAnlegen('k1', { name: 'KA 22-m Englisch', fach: 'Englisch', klasse: 'KA 22-m', profil: 'OSZ' });
  assert.deepEqual(k.gewichte, { klausuren: 0.5, sonstige: 0.5, mitarbeit: 0.6, sl: 0.4 });
  assert.equal(k.sitzplan.vorlage, 'reihen');
  assert.equal(k.sitzplan.tische.length, 30);
  assert.equal(schnellKurs('').fach, 'Interaktiv');
  assert.equal(kursAusImport, kursAnlegen);
});

test('Re-Exporte aus stammdaten bleiben dieselben Funktionen und Werte', () => {
  assert.equal(felderAusStammdaten, FELDER);
  assert.equal(spaltenAusStammdaten, spaltenErkennen);
  assert.equal(zeileAusStammdaten, zeileLesen);
});

test('Klassenliste aus CSV und XLSX bleibt bei Wiederholung und ungültigen Zeilen gleich', async () => {
  const rows = [kopf, ...['A', 'B', 'B'].map(code => kopf.map(k => zeile('2A', 'Jörg', 'Müller;Test', code)[k as keyof ReturnType<typeof zeile>])),
    kopf.map(() => '')];
  const csv = rows.map(r => r.map(v => '"' + v + '"').join(';')).join('\n');
  const xml = rows.map((r, i) => '<row r="' + (i+1) + '">' + r.map((v, j) =>
    '<c r="' + String.fromCharCode(65+j) + (i+1) + '" t="inlineStr"><is><t>' + v + '</t></is></c>').join('') + '</row>').join('');
  const bytes = (s: string) => new TextEncoder().encode(s);
  const xlsx = zipSchreiben([
    ['xl/workbook.xml', bytes('<workbook><sheets><sheet name="Test" r:id="r1"/></sheets></workbook>')],
    ['xl/_rels/workbook.xml.rels', bytes('<Relationships><Relationship Id="r1" Target="worksheets/sheet1.xml"/></Relationships>')],
    ['xl/worksheets/sheet1.xml', bytes('<worksheet><sheetData>' + xml + '</sheetData></worksheet>')]
  ]);
  const mappe = await mappeAusDatei(xlsx, 'Test.xlsx');
  if ('fehler' in mappe) assert.fail(mappe.fehler);
  for (const daten of [tabelleLesen(csv), blattZeilen(mappe.blaetter[0])]) {
    const vorher = structuredClone(daten);
    for (let i = 0; i < 2; i++) {
      const r = klassenAus(daten, '2026-12-22');
      if ('fehler' in r) assert.fail(r.fehler);
      assert.deepEqual(r.datei.klassen, [{ name: '2A', namen: [['Jörg', 'Müller Test'], ['Jörg', 'Müller Test']] }]);
    }
    assert.deepEqual(daten, vorher);
  }
  assert.ok('fehler' in await mappeAusDatei(bytes('keine Tabelle'), 'kaputt.xlsx'));
});

test('WebUntis und CSV nutzen dieselben Datums-, Geschlechts- und Tabellenfunktionen', () => {
  assert.equal(untis.datumLesen, tabellenwerte.datumLesen);
  assert.equal(datumLesen, tabellenwerte.datumLesen);
  assert.equal(untis.geschlechtAus, tabellenwerte.geschlechtAus);
  assert.equal(untis.tabelleLesen, tabellenwerte.tabelleLesen);
  assert.equal(datumLesen('29.02.2025'), '');
  assert.equal(datumLesen(20240229), '2024-02-29');
});
