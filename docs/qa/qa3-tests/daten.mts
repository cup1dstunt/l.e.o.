// QA 3: synthetische, reproduzierbare Testdaten. Keine echten Personen oder Schuldaten.
// Zwei feste Seeds erzeugen nachweislich unterschiedliche Datensätze (siehe SOLLTABELLE.md).
// Die Sollwerte werden nicht mit Funktionen der App berechnet.
import { createHash } from 'node:crypto';

export const SEEDS = [20261217, 20261218] as const;
export type QaSeed = (typeof SEEDS)[number];

const iso = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;

function titel(seed: number, marker: string) {
  return `${marker}-${seed}`;
}

/** Ein vollständiger, absichtlich vielfältiger Datenbestand für T1 bis T3. */
export function synthese(seed: QaSeed = 20261217): any {
  const s = String(seed);
  const zeldaA = `qa-a-1`;
  const zeldaB = `qa-b-1`;
  const schueler = [
    {
      id: 'qa-a-1', vorname: 'Zelda', nachname: 'Qwertz', geburt: '2008-03-04', geschlecht: 'w',
      mailDienst: `zelda.qwertz.${s}@qa-a.example`, nta: `NTA-A-${s}`, untisId: 91001, klasse: 'QA-A 26-1', klasseSicher: true,
      lusd: `LUS-A-${s}`
    },
    {
      id: 'qa-a-2', vorname: 'Berta', nachname: 'Beispiel', geburt: '2007-11-21', geschlecht: 'w',
      mailDienst: `berta.beispiel.${s}@qa-a.example`, untisId: 91002, klasse: 'QA-A 26-1', klasseSicher: true
    },
    {
      id: 'qa-a-3', vorname: 'Cem', nachname: 'Probe', geburt: '2008-01-15', geschlecht: 'm',
      mailDienst: `cem.probe.${s}@qa-a.example`, untisId: 91003, klasse: 'QA-A 26-1', klasseSicher: true
    },
    {
      id: 'qa-a-4', vorname: 'Dora', nachname: 'Test', geburt: '2007-07-07', geschlecht: 'd',
      mailDienst: `dora.test.${s}@qa-a.example`, untisId: 91004, klasse: 'QA-A 26-1', klasseSicher: true
    },
    // Gleichnamige Person in der zweiten Klasse, andere ID und andere Testwerte.
    {
      id: 'qa-b-1', vorname: 'Zelda', nachname: 'Qwertz', geburt: '2008-09-12', geschlecht: 'w',
      mailDienst: `zelda.qwertz.${s}@qa-b.example`, nta: `NTA-B-${s}`, untisId: 92001, klasse: 'QA-B 26-1', klasseSicher: true,
      lusd: `LUS-B-${s}`
    },
    {
      id: 'qa-b-2', vorname: 'Emil', nachname: 'Ersatz', geburt: '2007-05-02', geschlecht: 'm',
      mailDienst: `emil.ersatz.${s}@qa-b.example`, untisId: 92002, klasse: 'QA-B 26-1', klasseSicher: true
    },
    {
      id: 'qa-b-3', vorname: 'Frida', nachname: 'Fiktiv', geburt: '2008-02-29', geschlecht: 'w',
      mailDienst: `frida.fiktiv.${s}@qa-b.example`, nta: `NTA-B3-${s}`, untisId: 92003, klasse: 'QA-B 26-1', klasseSicher: true
    },
    {
      id: 'qa-arch-1', vorname: 'Gustav', nachname: 'Archiv', geburt: '2006-06-06', geschlecht: 'm',
      mailDienst: `gustav.archiv.${s}@qa-arch.example`, untisId: 93001, klasse: 'QA-Archiv 25-1', klasseSicher: true
    }
  ];

  const fosZelda = seed === 20261217
    ? { k1: 11, t1: 7, m1: 9, m2: 10 }
    : { k1: 10, t1: 8, m1: 7, m2: 8 };
  const fosBerta = seed === 20261217
    ? { k1: 6, t1: 12, m1: 4, m2: 5 }
    : { k1: 8, t1: 9, m1: 6, m2: 7 };
  const oszZelda = seed === 20261217
    ? { k1: 62, t1: 77, m1: 2 }
    : { k1: 50, t1: 62, m1: 3 };

  const leistungenFos = [
    { id: 'qa-fos-a-k1', name: 'Klausur 1', art: 'Klausur', gruppe: 'klausuren', gewicht: 1, datum: '2026-10-08' },
    { id: 'qa-fos-a-t1', name: 'Test 1', art: 'Test', gruppe: 'sl', gewicht: 1, datum: '2026-09-24' },
    { id: 'qa-fos-a-m1', name: 'Sep', art: 'Monatsnote', gruppe: 'mitarbeit', gewicht: 1, monat: '2026-09' },
    { id: 'qa-fos-a-m2', name: 'Okt', art: 'Monatsnote', gruppe: 'mitarbeit', gewicht: 1, monat: '2026-10' }
  ];
  const zellenFos: Record<string, any> = {
    'qa-fos-a-k1:qa-a-1': { wert: fosZelda.k1, stern: titel(seed, 'STERN') },
    'qa-fos-a-t1:qa-a-1': { wert: fosZelda.t1 },
    'qa-fos-a-m1:qa-a-1': { wert: fosZelda.m1 },
    'qa-fos-a-m2:qa-a-1': { wert: fosZelda.m2 },
    'qa-fos-a-k1:qa-a-2': { wert: fosBerta.k1 },
    'qa-fos-a-t1:qa-a-2': { wert: fosBerta.t1 },
    'qa-fos-a-m1:qa-a-2': { wert: fosBerta.m1 },
    'qa-fos-a-m2:qa-a-2': { wert: fosBerta.m2 },
    'qa-fos-a-k1:qa-a-3': { wert: 0 },
    'qa-fos-a-t1:qa-a-3': { wert: 0 },
    'qa-fos-a-m1:qa-a-3': { wert: 0 },
    'qa-fos-a-m2:qa-a-3': { wert: 0 },
    'qa-fos-a-k1:qa-a-4': { wert: 13 },
    'qa-fos-a-t1:qa-a-4': { status: 'E' },
    'qa-fos-a-m1:qa-a-4': { wert: 12 },
    'qa-fos-a-m2:qa-a-4': { wert: 12 }
  };

  const leistungenOsz = [
    { id: 'qa-osz-b-k1', name: 'Klausur 1', art: 'Klausur', gruppe: 'klausuren', gewicht: 1, datum: '2026-10-09' },
    { id: 'qa-osz-b-t1', name: 'Test 1', art: 'Test', gruppe: 'sl', gewicht: 1, datum: '2026-09-25' },
    { id: 'qa-osz-b-m1', name: 'Sep', art: 'Monatsnote', gruppe: 'mitarbeit', gewicht: 1, monat: '2026-09' }
  ];
  const zellenOsz: Record<string, any> = {
    'qa-osz-b-k1:qa-b-1': { wert: 6 - (seed === 20261217 ? 3 : 4), prozent: oszZelda.k1 },
    'qa-osz-b-t1:qa-b-1': { wert: 6 - (seed === 20261217 ? 2 : 3), prozent: oszZelda.t1 },
    'qa-osz-b-m1:qa-b-1': { wert: oszZelda.m1 },
    'qa-osz-b-k1:qa-b-2': { wert: 5, prozent: 27 },
    'qa-osz-b-t1:qa-b-2': { wert: 4, prozent: 50 },
    'qa-osz-b-m1:qa-b-2': { wert: 4 },
    'qa-osz-b-k1:qa-b-3': { status: 'UE' },
    'qa-osz-b-t1:qa-b-3': { status: 'offen' },
    'qa-osz-b-m1:qa-b-3': { wert: 3, prozent: 62 }
  };

  const archivLeistungen = [
    { id: 'qa-arch-k1', name: 'Klausur 1', art: 'Klausur', gruppe: 'klausuren', gewicht: 1, datum: '2025-10-08' },
    { id: 'qa-arch-t1', name: 'Test 1', art: 'Test', gruppe: 'sl', gewicht: 1, datum: '2025-09-24' }
  ];
  const archivZellen = {
    'qa-arch-k1:qa-arch-1': { wert: 9, prozent: 69 },
    'qa-arch-t1:qa-arch-1': { wert: 3, prozent: 62 }
  };
  const archivGewichte = { klausuren: 0.5, sonstige: 0.5, mitarbeit: 0.6, sl: 0.4 };
  const archivBasis = {
    id: '2025-1', name: '1. Hj. 2025/26', von: '2025-08-01', bis: '2026-01-31', abgeschlossen: '2026-01-31T12:00:00.000Z',
    profil: 'OSZ', gewichte: archivGewichte, schueler: ['qa-arch-1'], leistungen: archivLeistungen,
    zellen: archivZellen, endnoten: { 'qa-arch-1': 4 },
    fehl: { 'qa-arch-1': { stunden: 2, gehalten: 40, quote: 0.05 } }
  };
  const archivBasis2 = {
    ...archivBasis, id: '2025-2', name: '2. Hj. 2025/26', von: '2026-02-01', bis: '2026-07-10',
    abgeschlossen: '2026-07-10T12:00:00.000Z',
    zellen: { 'qa-arch-k1:qa-arch-1': { wert: 8, prozent: 62 }, 'qa-arch-t1:qa-arch-1': { wert: 2, prozent: 77 } },
    endnoten: { 'qa-arch-1': 3 }
  };

  const sitzFos = {
    vorlage: 'leer', spalten: 2, reihen: 2, tische: [true, true, true, true],
    belegung: { 0: 'qa-a-1', 1: 'qa-a-2', 2: 'qa-a-3', 3: 'qa-a-4' }
  };
  const sitzOsz = {
    vorlage: 'leer', spalten: 2, reihen: 2, tische: [true, true, true, true],
    belegung: { 0: 'qa-b-1', 1: 'qa-b-2', 2: 'qa-b-3' }
  };
  const sitzArchiv = {
    vorlage: 'leer', spalten: 2, reihen: 1, tische: [true, true],
    belegung: { 0: 'qa-arch-1' }
  };

  const kurse = [
    {
      id: 'qa-fos-a', name: 'QA-A 26-1 Englisch', fach: 'Englisch', klasse: 'QA-A 26-1', raum: '2.14', profil: 'FOS',
      schueler: ['qa-a-1', 'qa-a-2', 'qa-a-3', 'qa-a-4'], leistungen: leistungenFos, zellen: zellenFos,
      endnoten: { 'qa-a-1': 10 }, gewichte: { klausuren: 0.5, sonstige: 0.5, mitarbeit: 0.6, sl: 0.4 },
      stundenGehalten: 40, lernstoff: { '2026-11-03': { text: titel(seed, 'STOFF'), hausaufgabe: 'QA HA' } },
      sitzplan: sitzFos, uebergang: { text: titel(seed, 'UEBERGANG'), datum: '2026-11-03' },
      halbjahre: [], untisStunden: []
    },
    {
      id: 'qa-osz-b', name: 'QA-B 26-1 Wirtschaft', fach: 'Wirtschaft', klasse: 'QA-B 26-1', raum: '1.07', profil: 'OSZ',
      schueler: ['qa-b-1', 'qa-b-2', 'qa-b-3'], leistungen: leistungenOsz, zellen: zellenOsz,
      endnoten: {}, gewichte: { klausuren: 0.5, sonstige: 0.5, mitarbeit: 0.6, sl: 0.4 },
      stundenGehalten: 40, lernstoff: {}, sitzplan: sitzOsz, uebergang: null, halbjahre: [], untisStunden: []
    },
    {
      id: 'qa-archiv', name: 'QA-Archiv 25-1 Mathematik', fach: 'Mathematik', klasse: 'QA-Archiv 25-1', raum: '0.08', profil: 'OSZ',
      schueler: ['qa-arch-1'], leistungen: archivLeistungen, zellen: archivZellen,
      endnoten: {}, gewichte: archivGewichte, stundenGehalten: 0, lernstoff: {}, sitzplan: sitzArchiv,
      uebergang: null, halbjahre: [archivBasis2, archivBasis], archiviert: '2026-07-10',
      untisStunden: []
    }
  ];

  // Klassenleitung (Klassenplan mit zwei Halbjahresgrenzen) für die Sichtschutz- und Konsistenzprüfung.
  const schulTage = ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-09', '2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13'];
  const basisLeitung = schulTage.map((datum) => ({
    datum, beginn: '08:00', ende: '08:45', fach: 'Englisch', stunden: 1
  }));
  const leitungKlasse = {
    klasseId: 9101, name: 'QA-A 26-1', quelle: 'untis', liste: 'export',
    von: '2026-08-01', bis: '2027-01-31', gehalten: basisLeitung.length, geplant: basisLeitung.length + 2,
    basis: basisLeitung,
    schueler: [
      { untisId: 91001, vorname: 'Zelda', nachname: 'Qwertz', geschlecht: 'w', nta: `NTA-L-${s}`, geburt: '2008-03-04' },
      { untisId: 91002, vorname: 'Berta', nachname: 'Beispiel', geschlecht: 'w', geburt: '2007-11-21' },
      { untisId: 91003, vorname: 'Cem', nachname: 'Probe', geschlecht: 'm', geburt: '2008-01-15' },
      { untisId: 91004, vorname: 'Dora', nachname: 'Test', geschlecht: 'd', geburt: '2007-07-07' }
    ],
    fehl: [
      { untisId: 91001, datum: '2026-11-03', beginn: '08:00', stunden: 1, status: 'E', grund: titel(seed, 'GRUND'), fach: 'Englisch' },
      { untisId: 91001, datum: '2026-11-10', beginn: '08:00', stunden: 1, status: 'UE', fach: 'Englisch' },
      { untisId: 91002, datum: '2026-11-04', beginn: '08:00', stunden: 1, status: 'offen', fach: 'Englisch' }
    ],
    versp: [{ untisId: 91001, datum: '2026-11-05', beginn: '09:00', minuten: 10, fach: 'Englisch' }],
    eintraege: [{ untisId: 91001, datum: '2026-11-06', fach: 'Englisch', art: 'Eintrag', text: titel(seed, 'TEXT') }]
  };
  const zeiten = {
    91001: [{ von: '2026-08-01', bis: '2027-01-31' }],
    91002: [{ von: '2026-08-01', bis: '2027-01-31' }],
    91003: [{ von: '2026-08-01', bis: '2027-01-31' }],
    91004: [{ von: '2026-08-01', bis: '2027-01-31' }]
  };
  const zeitKey = JSON.stringify(['qa-schule', 9101, '2026-08-01', '2027-01-31']);
  const gespraechKey = JSON.stringify(['qa-schule', 9101, '2026-08-01', 91001]);
  const ntaKey = 'qa-a26-1|91001';

  const notizen = [
    { id: 'qa-n-a1', schuelerId: zeldaA, datum: '2026-11-10', text: titel(seed, 'GEHEIMNOTIZ-A') },
    { id: 'qa-n-b1', schuelerId: zeldaB, datum: '2026-11-11', text: titel(seed, 'GEHEIMNOTIZ-B') }
  ];
  const fehlzeiten = [
    { id: 'qa-f-a1-1', kursId: 'qa-fos-a', schuelerId: zeldaA, datum: '2026-11-03', stunden: 1, status: 'E', beginn: '08:00' },
    { id: 'qa-f-a1-2', kursId: 'qa-fos-a', schuelerId: zeldaA, datum: '2026-11-10', stunden: 1, status: 'UE', beginn: '08:00' },
    { id: 'qa-f-b1-1', kursId: 'qa-osz-b', schuelerId: zeldaB, datum: '2026-11-04', stunden: 1, status: 'offen', beginn: '09:00' }
  ];
  const verspaetungen = [
    { id: 'qa-v-a1', kursId: 'qa-fos-a', schuelerId: zeldaA, datum: '2026-11-05', ankunft: '09:10', minuten: 10 }
  ];
  const mitarbeit = [
    { id: 'qa-m-a1', kursId: 'qa-fos-a', schuelerId: zeldaA, zeit: '2026-11-03T08:00:00.000Z', stufe: 2, bausteine: [], kommentar: titel(seed, 'KOMMENTAR') }
  ];
  const material = [
    { id: 'qa-mat-1', kursId: 'qa-fos-a', ort: 'stunde', datum: '2026-11-03', titel: titel(seed, 'MATERIAL-LINK'), art: 'link', url: 'https://qa.example/material', erstellt: '2026-11-01T08:00:00.000Z' },
    { id: 'qa-mat-2', kursId: 'qa-fos-a', ort: 'klasse', titel: titel(seed, 'MATERIAL-DATEI'), art: 'datei', datei: { id: 'qa-datei-1', name: 'qa-anhang.pdf', typ: 'application/pdf', groesse: 12345 }, erstellt: '2026-11-02T08:00:00.000Z' }
  ];
  const termine = [
    { id: 'qa-t-1', datum: '2026-12-01', titel: titel(seed, 'TERMIN'), art: 'ausflug', kursIds: ['qa-fos-a'], unterrichtFrei: true }
  ];
  const stundenplan = [
    { kursId: 'qa-fos-a', tag: 2, beginn: '08:00', ende: '08:45' },
    { kursId: 'qa-osz-b', tag: 3, beginn: '09:00', ende: '09:45' }
  ];
  const nachschreiben = [
    { id: 'qa-nach-1', datum: '2026-12-02', beginn: '14:00', raum: '2.14', faelle: ['qa-fos-a|qa-fos-a-t1|qa-a-4'], vorbereitet: false, gedruckt: false, mails: {}, notiz: titel(seed, 'NACHSCHR') }
  ];

  const einstellungen = {
    navigation: 'links', theme: 'hell', stundenendeHinweis: true, liveAnsicht: 'sitzplan', liveSitzplanStandard: true,
    sperreMinuten: 15, eingerichtet: true, sichtschutzMehr: true,
    halbjahrGrenze: '2027-02-01', notenschluss: '2027-01-29',
    kurzname: 'vorname',
    untis: {
      schule: 'qa-schule', benutzer: 'qa-lehrer', kuerzel: 'QA',
      abgerufen: '2026-11-20T08:00:00.000Z', halbjahrVon: '2026-08-01', halbjahrBis: '2027-07-31',
      ausfaelle: [], vollAbgerufen: '2026-11-20T08:00:00.000Z'
    },
    leitung: { abgerufen: '2026-11-20T08:00:00.000Z', klassen: [leitungKlasse] },
    leitungZeiten: { [zeitKey]: zeiten },
    leitungGespraeche: {
      [gespraechKey]: { datum: '2026-11-02', notiz: titel(seed, 'GESPRAECH'), vereinbarung: titel(seed, 'VEREINBARUNG'), wieder: '2026-12-15' }
    },
    leitungNta: { [ntaKey]: `NTA-EXTRA-${s}` },
    ferien: [], ferienBerlin: { liste: [], von: '2026-08-01', bis: '2027-07-31', abgerufen: '2026-11-20T08:00:00.000Z' },
    module: {
      klassen: true, notenbuch: true, halbjahr: true, stunde: true, stand: true, muendlich: true, radar: true,
      hausaufgaben: true, selbst: false, kannliste: true, sitzplan: true, zufall: true, interaktiv: true, gruppenarbeit: true,
      anwesenheit: true, klassenleitung: true, nachschreiben: true, klausur: true, gespraech: true, stundenplan: true,
      kalender: true, planung: true, ablage: true, statistik: true, ewh: false, import: true
    }
  };

  const daten: any = {
    version: 1, schueler, kurse, mitarbeit, fehlzeiten, verspaetungen, notizen,
    eingang: [{ id: 'qa-eingang-1', datum: '2026-11-20', text: titel(seed, 'EINGANG') }],
    klassenbuch: ['2026-11-20|qa-fos-a'],
    zugaenge: [{ id: 'untis', wert: `QA-ZUGANG-${s}` }],
    nachschreiben, termine, material, stundenplan, einstellungen
  };
  return daten;
}

/** Stabiler SHA-256 über den vollständigen Datenbestand (keine Seed-Metadaten). */
export function pruefsumme(daten: unknown): string {
  return createHash('sha256').update(JSON.stringify(daten)).digest('hex');
}

/** Zwei Beispielzeilen mit nachweislich verschiedenen Inhalten. */
export function beispielZeilen(daten: any) {
  return {
    personA: daten.schueler.find((x: any) => x.id === 'qa-a-1'),
    personB: daten.schueler.find((x: any) => x.id === 'qa-b-1'),
    noteA: daten.kurse.find((k: any) => k.id === 'qa-fos-a').zellen['qa-fos-a-k1:qa-a-1']?.wert,
    noteB: daten.kurse.find((k: any) => k.id === 'qa-osz-b').zellen['qa-osz-b-k1:qa-b-1']?.prozent,
    notizA: daten.notizen.find((n: any) => n.schuelerId === 'qa-a-1')?.text,
    archivKurs: daten.kurse.find((k: any) => k.id === 'qa-archiv')?.archiviert,
    halbjahre: daten.kurse.find((k: any) => k.id === 'qa-archiv')?.halbjahre?.map((h: any) => [h.id, h.von, h.bis])
  };
}
