import { fehltermine, prueftage } from '../src/lib/fehltermine.ts';
import type { Kurs, Termin } from '../src/lib/typen.ts';
import { klassenvergleich } from '../src/lib/klassenvergleich.ts';
import { klassenstand } from '../src/lib/klassenzeiten.ts';
import { fehlprofil, fehlmuster, zahlen } from '../src/lib/klassenleitung.ts';
import { druckblatt, bericht, gespraechId } from '../src/lib/gespraechsbericht.ts';
import { fachliste, fehlzeitenansicht } from '../src/lib/fehlzeitenansicht.ts';
// Prüft fehlzeitmuster.ts mit handgerechneten Beispieldaten (erfundene Personen, keine echten Schuldaten).
// Aufruf: npm test
import { fehlzeitmuster, MINDESTWERTE, MINDEST_NENNER, MINDEST_TAGE, MINDEST_PERSONEN } from '../src/lib/fehlzeitmuster.ts';
import type { LeitungBlock, LeitungFehl, LeitungKlasse, LeitungSchueler, LeitungVersp } from '../src/lib/typen.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}
function nahe(name: string, ist: number | null | undefined, soll: number | null | undefined) {
  if (ist === null || ist === undefined || soll === null || soll === undefined) {
    if (ist === soll) ok++; else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
    return;
  }
  if (Math.abs(ist - soll) < 1e-9) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${ist}, soll ${soll}`); }
}

const prevTage = ['2026-10-26', '2026-10-27', '2026-10-28', '2026-10-29', '2026-10-30'];
const curTage = ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06'];
const tagBloecke = (datum: string): LeitungBlock[] => [
  { datum, beginn: '08:00', fach: 'Englisch', stunden: 2 },
  { datum, beginn: '10:00', fach: 'Mathematik', stunden: 1 },
  { datum, beginn: '11:00', fach: 'Englisch', stunden: 2 }
];
const basis: LeitungBlock[] = [...prevTage, ...curTage].flatMap(tagBloecke);
const schueler: LeitungSchueler[] = [101, 102, 103, 104, 105].map((untisId) => ({ untisId, vorname: 'Test', nachname: 'Person' + untisId }));
const fehl: LeitungFehl[] = [
  // Aktuelle Woche (2. bis 8.11.): Montag isolierte Mathestunde, Dienstag fehlende Doppelstunde am Anfang,
  // Mittwoch Mathe + Englisch am Ende zusammen, Freitag Englisch am Ende.
  { untisId: 101, datum: '2026-11-02', beginn: '10:00', stunden: 1, status: 'E', fach: 'Mathematik' },
  { untisId: 101, datum: '2026-11-03', beginn: '08:00', stunden: 2, status: 'UE', fach: 'Englisch' },
  { untisId: 101, datum: '2026-11-04', beginn: '10:00', stunden: 1, status: 'offen', fach: 'Mathematik' },
  { untisId: 101, datum: '2026-11-04', beginn: '11:00', stunden: 2, status: 'E', fach: 'Englisch' },
  { untisId: 101, datum: '2026-11-06', beginn: '11:00', stunden: 2, status: 'UE', fach: 'Englisch' },
  // Vorwoche (26.10. bis 1.11.): Anfang, isolierte Mathe, Ende.
  { untisId: 101, datum: '2026-10-26', beginn: '08:00', stunden: 2, status: 'E', fach: 'Englisch' },
  { untisId: 101, datum: '2026-10-27', beginn: '10:00', stunden: 1, status: 'offen', fach: 'Mathematik' },
  { untisId: 101, datum: '2026-10-29', beginn: '11:00', stunden: 2, status: 'UE', fach: 'Englisch' }
];
const versp: LeitungVersp[] = [
  { untisId: 101, datum: '2026-11-03', beginn: '10:00', minuten: 12, fach: 'Mathematik' },
  { untisId: 102, datum: '2026-10-27', beginn: '08:00', minuten: 5, fach: 'Englisch' }
];
const klasse = (): LeitungKlasse => ({
  klasseId: 7, name: 'Testklasse', quelle: 'untis', liste: 'export',
  von: '2026-10-01', bis: '2027-01-31', gehalten: 50, geplant: 50,
  basis, schueler, fehl, versp, eintraege: []
});
const raum = { von: '2026-11-02', bis: '2026-11-08' };
const heute = '2026-11-09';

// ---------- Grundfall: handgerechnet ----------
const m = fehlzeitmuster(klasse(), raum, { heute })!;
gleich('Ergebnis vorhanden', !!m, true);
gleich('Mindestwerte exportiert', MINDESTWERTE, { nenner: MINDEST_NENNER, schultage: MINDEST_TAGE, personen: MINDEST_PERSONEN });
gleich('Zeitraum aktuell und vorher', [m.zeitraum.aktuell, m.zeitraum.vorher], [{ von: '2026-11-02', bis: '2026-11-08' }, { von: '2026-10-26', bis: '2026-11-01' }]);
gleich('Keine Zukunft abgeschnitten', m.zeitraum.zukunftAbgeschnitten, false);
const a = m.personen.find((p) => p.untisId === 101)!;
gleich('A aktuell isoliert: 1 von 25', [a.isoliert.jetzt.zaehler, a.isoliert.jetzt.nenner, a.isoliert.jetzt.schultage, a.isoliert.jetzt.status], [1, 25, 5, 'gueltig']);
nahe('A aktuell isoliert Quote 0,04', a.isoliert.jetzt.quote, 1 / 25);
gleich('A aktuell Anfang: 2 von 10', [a.tagesanfang.jetzt.zaehler, a.tagesanfang.jetzt.nenner, a.tagesanfang.jetzt.status], [2, 10, 'gueltig']);
nahe('A aktuell Anfang Quote 0,2', a.tagesanfang.jetzt.quote, 2 / 10);
gleich('A aktuell Ende: 4 von 10', [a.tagesende.jetzt.zaehler, a.tagesende.jetzt.nenner, a.tagesende.jetzt.status], [4, 10, 'gueltig']);
nahe('A aktuell Ende Quote 0,4', a.tagesende.jetzt.quote, 4 / 10);
gleich('A vorher isoliert: 1 von 25', [a.isoliert.vorher.zaehler, a.isoliert.vorher.nenner], [1, 25]);
gleich('A vorher Anfang: 2 von 10', [a.tagesanfang.vorher.zaehler, a.tagesanfang.vorher.nenner], [2, 10]);
gleich('A vorher Ende: 2 von 10', [a.tagesende.vorher.zaehler, a.tagesende.vorher.nenner], [2, 10]);
gleich('Veränderung Prozentpunkte A', [a.isoliert.veraenderungProzentpunkte, a.tagesanfang.veraenderungProzentpunkte, a.tagesende.veraenderungProzentpunkte], [0, 0, 20]);
gleich('A keine Lücken', a.datenluecken, []);
gleich('A Zeitfenster je Kennzahl', [a.isoliert.jetzt.zeitfenster, a.isoliert.vorher.zeitfenster], [raum, { von: '2026-10-26', bis: '2026-11-01' }]);

const b = m.personen.find((p) => p.untisId === 102)!;
gleich('B anwesend: echte Null, nicht unbekannt', [b.isoliert.jetzt.zaehler, b.isoliert.jetzt.nenner, b.isoliert.jetzt.quote, b.isoliert.jetzt.status], [0, 25, 0, 'gueltig']);
gleich('B alle Kennzahlen null, aber gültig', [b.tagesanfang.jetzt.quote, b.tagesende.jetzt.quote], [0, 0]);

gleich('Klasse aktuell', [m.klasse.personen, m.klasse.isoliert.jetzt.zaehler, m.klasse.isoliert.jetzt.nenner, m.klasse.tagesanfang.jetzt.zaehler, m.klasse.tagesanfang.jetzt.nenner, m.klasse.tagesende.jetzt.zaehler, m.klasse.tagesende.jetzt.nenner],
  [5, 1, 125, 2, 50, 4, 50]);
nahe('Klasse aktuell Quoten', m.klasse.isoliert.jetzt.quote, 1 / 125);
nahe('Klasse aktuell Anfang Quote', m.klasse.tagesanfang.jetzt.quote, 4 / 100);
nahe('Klasse aktuell Ende Quote', m.klasse.tagesende.jetzt.quote, 8 / 100);
gleich('Klasse vorher', [m.klasse.isoliert.vorher.zaehler, m.klasse.isoliert.vorher.nenner, m.klasse.tagesende.vorher.zaehler, m.klasse.tagesende.vorher.nenner], [1, 125, 2, 50]);
gleich('Klasse Veränderung Ende +4 Pp', m.klasse.tagesende.veraenderungProzentpunkte, 4);

// ---------- Verspätungen zählen nicht mit ----------
const ohneVersp = { ...klasse(), versp: [] };
gleich('Verspätungen ändern nichts', JSON.stringify(fehlzeitmuster(ohneVersp, raum, { heute })), JSON.stringify(m));

// ---------- Unsortierte Eingaben, keine Mutation, keine Namen ----------
{
  const k = klasse();
  const vorher = JSON.stringify(k);
  const verdreht: LeitungKlasse = {
    ...k, basis: [...basis].reverse(), fehl: [...fehl].reverse(), schueler: [...schueler].reverse(),
    versp: [...versp].reverse()
  };
  const r = fehlzeitmuster(verdreht, raum, { heute })!;
  gleich('Unsortiert gleiches Ergebnis', JSON.stringify(r), JSON.stringify(m));
  gleich('Eingabe unverändert', JSON.stringify(k), vorher);
  gleich('Keine Namen in der Ausgabe', /Test|Person101/.test(JSON.stringify(r)), false);
}

// ---------- Doppelstunde in der Mitte ist nicht isoliert ----------
{
  const tage = ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05'];
  const b2: LeitungBlock[] = tage.flatMap((datum) => [
    { datum, beginn: '08:00', fach: 'Englisch', stunden: 1 },
    { datum, beginn: '09:00', fach: 'Mathematik', stunden: 2 },
    { datum, beginn: '11:00', fach: 'Englisch', stunden: 1 }
  ]);
  const k: LeitungKlasse = {
    klasseId: 8, name: 'Doppel', quelle: 'untis', liste: 'export', von: '2026-10-01', bis: '2027-01-31',
    gehalten: 16, geplant: 16, basis: b2, schueler: schueler.slice(), versp: [], eintraege: [],
    fehl: [{ untisId: 101, datum: '2026-11-03', beginn: '09:00', stunden: 2, status: 'E', fach: 'Mathematik' }]
  };
  const r = fehlzeitmuster(k, { von: '2026-11-02', bis: '2026-11-05' }, { heute: '2026-11-06' })!;
  const p = r.personen.find((x) => x.untisId === 101)!;
  gleich('Doppelstunde Mitte nicht isoliert, echte Null', [p.isoliert.jetzt.zaehler, p.isoliert.jetzt.nenner, p.isoliert.jetzt.quote, p.isoliert.jetzt.status], [0, 16, 0, 'gueltig']);
}

// ---------- Dubletten und Statuswechsel ----------
{
  const k1 = klasse();
  k1.fehl = [...k1.fehl, { ...k1.fehl[0] }, { ...k1.fehl[0], status: 'UE' }];
  const r1 = fehlzeitmuster(k1, raum, { heute })!;
  const p1 = r1.personen.find((x) => x.untisId === 101)!;
  gleich('Dubletten zählen nur einmal', [p1.isoliert.jetzt.zaehler, p1.isoliert.jetzt.nenner, p1.isoliert.jetzt.quote], [1, 25, 1 / 25]);
  gleich('Dubletten und Statuswechsel gezählt', [r1.bereinigt.dublettenFehlzeiten, r1.bereinigt.statuswechsel], [2, 1]);

  const k2 = klasse();
  k2.basis = [...(k2.basis ?? []), { ...basis[0] }];
  const r2 = fehlzeitmuster(k2, raum, { heute })!;
  gleich('Doppelte Stundenbasis entfernt', [r2.personen.find((x) => x.untisId === 101)!.isoliert.jetzt.zaehler, r2.bereinigt.dublettenStunden, r2.personen[0].datenluecken], [1, 1, []]);

  const k3 = klasse();
  k3.basis = [...(k3.basis ?? []), { ...basis[0], stunden: 1 }];
  const r3 = fehlzeitmuster(k3, raum, { heute })!;
  gleich('Widersprüchliche Stundenbasis blockiert', [r3.personen.find((x) => x.untisId === 101)!.isoliert.jetzt.status, r3.personen.find((x) => x.untisId === 101)!.isoliert.jetzt.quote], ['unbekannt', null]);
  gleich('Lücke dublette_stunde sichtbar', r3.personen[0].datenluecken.includes('dublette_stunde'), true);

  const k4 = klasse();
  k4.fehl = [...k4.fehl, { untisId: 101, datum: '2026-11-02', beginn: '10:00', stunden: 2, status: 'E', fach: 'Mathematik' }];
  const r4 = fehlzeitmuster(k4, raum, { heute })!;
  const p4 = r4.personen.find((x) => x.untisId === 101)!;
  const q4 = r4.personen.find((x) => x.untisId === 102)!;
  gleich('Widersprüchliche Fehlzeit nur bei Person A unbekannt', [p4.isoliert.jetzt.status, p4.isoliert.jetzt.quote, p4.datenluecken.includes('dublette_konflikt')], ['unbekannt', null, true]);
  gleich('Person B bleibt gültig', [q4.isoliert.jetzt.status, q4.isoliert.jetzt.quote], ['gueltig', 0]);
  gleich('Klasse mit widersprüchlicher Person unbekannt', [r4.klasse.isoliert.jetzt.status, r4.klasse.isoliert.jetzt.zaehler, r4.klasse.isoliert.jetzt.quote], ['unbekannt', null, null]);
}

// ---------- Fachfilter, Tagesgrenzen aus dem ganzen Tag ----------
{
  const en = fehlzeitmuster(klasse(), raum, { heute, fach: 'englisch' })!;
  const a = en.personen.find((x) => x.untisId === 101)!;
  gleich('Fachfilter Englisch: Mathe nicht isoliert', [a.isoliert.jetzt.zaehler, a.isoliert.jetzt.nenner, a.isoliert.jetzt.quote], [0, 20, 0]);
  gleich('Fachfilter Englisch: Anfang und Ende', [a.tagesanfang.jetzt.zaehler, a.tagesanfang.jetzt.nenner, a.tagesende.jetzt.zaehler, a.tagesende.jetzt.nenner], [2, 10, 4, 10]);
  const ma = fehlzeitmuster(klasse(), raum, { heute, fach: 'Mathematik' })!;
  const am = ma.personen.find((x) => x.untisId === 101)!;
  gleich('Fachfilter Mathe: Tagesanfang/-ende keine Gelegenheit', [am.tagesanfang.jetzt.zaehler, am.tagesanfang.jetzt.nenner, am.tagesanfang.jetzt.quote, am.tagesanfang.jetzt.status, am.tagesende.jetzt.status], [0, 0, null, 'zu_kleine_basis', 'zu_kleine_basis']);
  gleich('Fachfilter Mathe: Einzelbasis zu klein', [am.isoliert.jetzt.zaehler, am.isoliert.jetzt.nenner, am.isoliert.jetzt.quote, am.isoliert.jetzt.status], [1, 5, null, 'zu_kleine_basis']);
  gleich('Fachfilter Mathe: nur Mindestbasis fehlt', [am.isoliert.jetzt.datenluecken.includes('mindestbasis'), am.isoliert.jetzt.datenluecken.includes('mindesttage')], [true, false]);
  gleich('Fachfilter Mathe: Klasse isoliert gültig', [ma.klasse.isoliert.jetzt.zaehler, ma.klasse.isoliert.jetzt.nenner, ma.klasse.isoliert.jetzt.quote], [1, 25, 0.04]);
}

// ---------- Mindestwerte ----------
{
  const einTag = klasse();
  const tag = '2026-11-02';
  einTag.basis = tagBloecke(tag);
  einTag.gehalten = 5;
  einTag.fehl = einTag.fehl.filter((f) => f.datum === tag);
  const r = fehlzeitmuster(einTag, { von: tag, bis: tag }, { heute: '2026-11-03' })!;
  const p = r.personen.find((x) => x.untisId === 101)!;
  gleich('Zu kleine Basis: Zähler und Nenner bleiben sichtbar', [p.isoliert.jetzt.zaehler, p.isoliert.jetzt.nenner, p.isoliert.jetzt.schultage, p.isoliert.jetzt.quote, p.isoliert.jetzt.status], [1, 5, 1, null, 'zu_kleine_basis']);
  gleich('Mindestwerte als Lücken', [p.isoliert.jetzt.datenluecken.includes('mindestbasis'), p.isoliert.jetzt.datenluecken.includes('mindesttage')], [true, true]);

  const vier = klasse();
  vier.schueler = vier.schueler.slice(0, 4);
  const r4 = fehlzeitmuster(vier, raum, { heute })!;
  gleich('Klasse unter Mindestpersonen unbekannt', [r4.klasse.personen, r4.klasse.isoliert.jetzt.status, r4.klasse.isoliert.jetzt.quote, r4.klasse.isoliert.jetzt.zaehler, r4.klasse.isoliert.jetzt.datenluecken.includes('mindestpersonen')], [4, 'zu_kleine_basis', null, 1, true]);
  gleich('Einzelperson bleibt bei vier Personen gültig', [r4.personen.find((x) => x.untisId === 101)!.isoliert.jetzt.status], ['gueltig']);
}

// ---------- Unvollständige Erfassung: niemals Anwesenheit unterstellen ----------
{
  const ohneBasis = klasse();
  delete (ohneBasis as Partial<LeitungKlasse>).basis;
  const r = fehlzeitmuster(ohneBasis, raum, { heute })!;
  const p = r.personen[0];
  gleich('Ohne Basis alles unbekannt', [p.isoliert.jetzt.status, p.isoliert.jetzt.zaehler, p.isoliert.jetzt.nenner, p.isoliert.jetzt.quote, p.isoliert.jetzt.datenluecken.includes('basis_fehlt')], ['unbekannt', null, null, null, true]);

  for (const [name, aendere, luecke] of [
    ['Teilstand', (k: LeitungKlasse) => { k.teilstand = true; }, 'teilstand'],
    ['Plan fehlt', (k: LeitungKlasse) => { k.planFehlt = true; }, 'plan_fehlt'],
    ['Klassenliste aus Klassenbuch', (k: LeitungKlasse) => { k.liste = 'klassenbuch'; }, 'klassenliste_unklar'],
    ['Gehalten weicht ab', (k: LeitungKlasse) => { k.gehalten = 49; }, 'gehalten_weicht_ab']
  ] as [string, (k: LeitungKlasse) => void, string][]) {
    const k = klasse(); aendere(k);
    const r = fehlzeitmuster(k, raum, { heute })!;
    const p = r.personen.find((x) => x.untisId === 101)!;
    gleich(name + ': unbekannt trotz Daten', [p.isoliert.jetzt.status, p.isoliert.jetzt.quote, p.isoliert.jetzt.zaehler, p.isoliert.jetzt.datenluecken.includes(luecke as any)], ['unbekannt', null, null, true]);
    gleich(name + ': Klasse ebenfalls unbekannt', [r.klasse.isoliert.jetzt.status, r.klasse.isoliert.jetzt.quote], ['unbekannt', null]);
  }

  const uhrzeit = klasse();
  uhrzeit.fehl = [...uhrzeit.fehl, { untisId: 101, datum: '2026-11-02', beginn: '12:00', stunden: 1, status: 'E' }];
  const rU = fehlzeitmuster(uhrzeit, raum, { heute })!;
  gleich('Fehlzeit ohne Stunde blockiert', [rU.personen[0].isoliert.jetzt.status, rU.personen[0].isoliert.jetzt.datenluecken.includes('fehlzeit_ohne_stunde')], ['unbekannt', true]);

  const stunden = klasse();
  stunden.fehl = [...stunden.fehl, { untisId: 101, datum: '2026-11-02', beginn: '10:00', stunden: 2, status: 'E' }];
  const rS = fehlzeitmuster(stunden, raum, { heute })!;
  gleich('Stundenabweichung nur Person A', [rS.personen.find((x) => x.untisId === 101)!.isoliert.jetzt.status, rS.personen.find((x) => x.untisId === 101)!.datenluecken.includes('stunden_abweichung'), rS.personen.find((x) => x.untisId === 102)!.isoliert.jetzt.status], ['unbekannt', true, 'gueltig']);

  const fach = klasse();
  fach.fehl = [...fach.fehl, { untisId: 101, datum: '2026-11-02', beginn: '10:00', stunden: 1, status: 'E', fach: 'Geschichte' }];
  const rF = fehlzeitmuster(fach, raum, { heute })!;
  // gleiche Dublette mit anderem Fach: die alte Zeile bleibt als Dublette, das Fach wird als Abweichung erkannt
  gleich('Fachabweichung bei Person A', [rF.personen.find((x) => x.untisId === 101)!.datenluecken.includes('fach_abweichung'), rF.personen.find((x) => x.untisId === 102)!.isoliert.jetzt.status], [true, 'gueltig']);
}

// ---------- Feiertag/Ausfall: Tag ohne Basis zählt nicht als Anwesenheit ----------
{
  const k = klasse();
  k.basis = [...prevTage.slice(0, 4), ...curTage.slice(0, 4)].flatMap(tagBloecke);
  k.gehalten = 40;
  k.fehl = k.fehl.filter((f) => f.datum !== '2026-11-06' && f.datum !== '2026-10-30');
  const r = fehlzeitmuster(k, raum, { heute })!;
  const a = r.personen.find((x) => x.untisId === 101)!;
  gleich('Tag ohne Unterricht: kleinerer Nenner, keine Fehlstunde', [a.isoliert.jetzt.nenner, a.isoliert.jetzt.zaehler, a.tagesende.jetzt.zaehler], [20, 1, 2]);
}

// ---------- Zeiträume: Zukunft abschneiden, außerhalb der Klasse, ungültig ----------
{
  const k = klasse();
  k.basis = [...(k.basis ?? []), { datum: '2026-11-10', beginn: '08:00', fach: 'Englisch', stunden: 2 }];
  const r = fehlzeitmuster(k, { von: '2026-11-02', bis: '2026-11-15' }, { heute })!;
  const a = r.personen.find((x) => x.untisId === 101)!;
  gleich('Zukunft abgeschnitten', [r.zeitraum.zukunftAbgeschnitten, r.zeitraum.aktuell, r.bereinigt.zukunftIgnoriert], [true, { von: '2026-11-02', bis: '2026-11-08' }, 1]);
  gleich('Keine künftige Stunde im Nenner', [a.isoliert.jetzt.nenner, a.tagesanfang.jetzt.nenner, a.tagesende.jetzt.nenner], [25, 10, 10]);

  const zukunft = fehlzeitmuster(klasse(), { von: '2026-11-10', bis: '2026-11-15' }, { heute })!;
  gleich('Reine Zukunftsanfrage unbekannt', [zukunft.zeitraum.aktuell, zukunft.zeitraum.vorher, zukunft.personen[0].isoliert.jetzt.status, zukunft.personen[0].isoliert.jetzt.quote, zukunft.personen[0].isoliert.jetzt.datenluecken.includes('zeitraum_in_zukunft')], [null, null, 'unbekannt', null, true]);

  const ausserhalb = fehlzeitmuster(klasse(), { von: '2026-09-01', bis: '2026-09-07' }, { heute })!;
  gleich('Außerhalb der Klasse unbekannt', [ausserhalb.personen[0].isoliert.jetzt.status, ausserhalb.personen[0].isoliert.jetzt.datenluecken.includes('zeitraum_ausserhalb')], ['unbekannt', true]);

  gleich('Ungültiger Zeitraum', fehlzeitmuster(klasse(), { von: '2026-13-01', bis: '2026-11-08' }, { heute }), null);
  gleich('Zeitraum verkehrt', fehlzeitmuster(klasse(), { von: '2026-11-08', bis: '2026-11-02' }, { heute }), null);
  gleich('Ungültiger Stichtag', fehlzeitmuster(klasse(), raum, { heute: '2026-02-30' }), null);
}

// ---------- Vergleichszeitraum: gleich lang und tageweise davor ----------
{
  const r = fehlzeitmuster(klasse(), { von: '2026-11-05', bis: '2026-11-08' }, { heute })!;
  gleich('Gleich langer Vorherzeitraum (4 Tage)', r.zeitraum.vorher, { von: '2026-11-01', bis: '2026-11-04' });
  gleich('Kurzer Zeitraum wird zu kleine Basis', [r.personen.find((x) => x.untisId === 101)!.isoliert.jetzt.status, r.personen.find((x) => x.untisId === 101)!.isoliert.vorher.status], ['zu_kleine_basis', 'zu_kleine_basis']);
}

{
  const k = klasse();
  const freitag = '2026-11-06';
  k.fehl = [{ untisId: 101, datum: freitag, beginn: '10:00', stunden: 1, status: 'offen' }];
  const tag = { von: freitag, bis: freitag };
  const laufend = fehlzeitmuster(k, tag, { heute: freitag })!;
  gleich('Heute allein bleibt unbekannt', [laufend.zeitraum.aktuell, laufend.klasse.isoliert.jetzt.zaehler, laufend.personen[0].isoliert.jetzt.status], [null, null, 'unbekannt']);
  const bisGestern = fehlzeitmuster(k, raum, { heute: freitag })!;
  gleich('Kein laufender Tag im Zähler oder Nenner', [bisGestern.personen[0].isoliert.jetzt.zaehler, bisGestern.personen[0].isoliert.jetzt.nenner, bisGestern.klasse.tagesende.jetzt.nenner], [0,20,40]);
  gleich('Vergleich bleibt gleich lang', bisGestern.zeitraum.vorher, { von:'2026-10-29', bis:'2026-11-01' });
  gleich('Veralteter Abruf bleibt abgeschnitten', fehlzeitmuster(k, raum, { heute, abgerufenAm: freitag })!.zeitraum.aktuell, bisGestern.zeitraum.aktuell);
  gleich('Erst am Folgetag isoliert', fehlzeitmuster(k, raum, { heute:'2026-11-07' })!.personen[0].isoliert.jetzt.zaehler, 1);
  gleich('Ungültiger Abruf', fehlzeitmuster(k, raum, { heute, abgerufenAm:'2026-02-31' }), null);
}

{
  const k = klasse();
  const jetzt = new Date('2026-12-01T10:00:00Z');
  const stand = '2026-11-08T23:15:00Z';
  const plan = {...k,geplant:52,kommende:[{...basis[0],datum:'2026-11-10'}]};
  const protokoll = {datum:'2026-11-10', notiz:'vertraulich', vereinbarung:'<img src=x>', wieder:''};
  gleich('Notiz standardmäßig privat',druckblatt(plan,101,stand,protokoll,false).includes('vertraulich'),false);
  gleich('Notiz freigegeben',druckblatt(plan,101,stand,protokoll,true).includes('vertraulich'),true);
  gleich('Kein HTML aus Eingaben',druckblatt(plan,101,stand,protokoll,true).includes('<img'),false);
  const r = bericht(plan,101,stand)!;
  nahe('Bericht bisher',r.gesamt?.quote,13/50);
  nahe('Bericht restliche Stunden anwesend',r.szenario,13/52);
  gleich('Kein Fremdname',JSON.stringify(r).includes('Person102'),false);
  gleich('Fremde Person',bericht(plan,900,stand),null);
  gleich('Doppelte ID',bericht({...plan,schueler:[...schueler,schueler[0]]},101,stand),null);
  gleich('Unvollständiger Plan',bericht({...plan,geplant:55},101,stand)?.szenario,null);
  gleich('Keine Quoten bei Teilstand',bericht({...plan,teilstand:true},101,stand)?.gesamt,null);
  gleich('Kein alter Plan',bericht({...plan,planFehlt:true},101,stand)?.gesamt,null);
  gleich('Getrennte Halbjahre',gespraechId('a',k,101)===gespraechId('a',{...k,von:'2027-02-01'},101),false);
  gleich('Getrennte Schulen',gespraechId('a',k,101)===gespraechId('b',k,101),false);
  const a = fehlzeitenansicht(k,stand,101,4,'',jetzt)!;
  gleich('Berliner Abruf und 4 Wochen', [a.von,a.bis,a.verlauf.length], ['2026-10-12','2026-11-08',4]);
  gleich('Wochen mit und ohne Unterricht', a.verlauf.map(w=>[w.fehl,w.soll]), [[0,0],[0,0],[5,25],[8,25]]);
  gleich('Isolierte Stunde in Personenansicht', a.karten[1].wert.jetzt.zaehler, 2);
  const b = fehlzeitenansicht(k,stand,undefined,4,'Mathematik',jetzt)!;
  gleich('Fach und Klasse in Personenstunden', b.verlauf.slice(-2).map(w=>[w.fehl,w.soll]), [[1,25],[2,25]]);
  gleich('Fachfilter lässt Tagesgrenzen bestehen', b.karten.map(x=>x.wert.jetzt.nenner), [0,50,0]);
  gleich('Raster zeigt nur Mathe', b.raster?.zeilen.map(z=>z.beginn), ['10:00']);
  gleich('Fächer sortiert',fachliste(k),['Englisch','Mathematik']);
  gleich('Kein Abruf, keine Vermutung',fehlzeitenansicht(k,'',101,4),null);
  gleich('Keine Daten für Fremde',fehlzeitenansicht(k,stand,999,4,'',jetzt),null);
  gleich('Keine Matrix bei Teilstand',fehlzeitenansicht({...k,teilstand:true},stand,101,4,'',jetzt)?.raster,null);
  gleich('Abruf am Freitag ohne Freitag',fehlzeitenansicht(k,'2026-11-06T09:00:00Z',101,4,'',jetzt)?.bis,'2026-11-05');
  gleich('Halbjahr beginnt mit Klasse',fehlzeitenansicht(k,stand,101,0,'',jetzt)?.von,k.von);
}
{
  const k = {...klasse(),basis:basis.map(b=>({...b,ende:b.beginn==='08:00'?'09:30':b.beginn==='10:00'?'10:45':'12:30'}))};
  const vorher = JSON.stringify(k);
  const stand = '2026-11-09T12:00:00Z';
  const zeit = Object.fromEntries(schueler.map(s=>[s.untisId,[{von:k.von,bis:k.bis}]]));
  zeit[102] = [{von:'2026-10-27',bis:'2026-10-27'},{von:'2026-11-03',bis:'2026-11-06'}];
  zeit[101] = [{von:'2026-10-26',bis:'2026-10-29'},{von:'2026-11-02',bis:k.bis}];
  const a = klassenstand(k,zeit,stand);
  gleich('Zeiträume gültig',a.auswertung?.hinweise,[]);
  gleich('Eintritt und Wiedereintritt',a.auswertung?.soll[102],25);
  nahe('Tabellenquote',zahlen(a)[0].quote,13/45);
  nahe('Klassenquote gewichtet',fehlprofil(a).gesamt.quote,13/220);
  nahe('Gesprächsbericht',bericht(a,101,stand)?.gesamt?.quote,13/45);
  const zukunft = {...k,geplant:54,kommende:['2026-11-10','2026-11-12'].map(datum=>({...k.basis[0],datum}))};
  const abgang = klassenstand(zukunft,{...zeit,101:[{von:k.von,bis:'2026-11-11'}]},stand);
  nahe('Prognose berücksichtigt Abgang',bericht(abgang,101,stand)?.szenario,13/52);
  gleich('Kein Restunterricht nach Austritt',bericht(abgang,102,stand)?.szenario,null);
  gleich('Fach nach Wiedereintritt',fehlprofil(a,102).faecher.find(x=>x.name==='Mathematik')?.soll,5);
  gleich('Raster gewichtet',fehlmuster(a,stand)?.zeilen.flatMap(z=>z.felder).reduce((n,f)=>n+(f?.soll??0),0),220);
  gleich('Tagesmuster individuell',fehlzeitenansicht(a,stand,101,4,'',new Date(stand))?.karten[1].wert.jetzt.nenner,45);
  gleich('Unveränderte Eingabe',JSON.stringify(k),vorher);
  gleich('Ohne Bestätigung unverändert',klassenstand(k,undefined,stand)===k,true);
  gleich('Teilstand sperrt',klassenstand({...k,teilstand:true},zeit,stand).teilstand,true);
  gleich('Altbestand ohne Ende',klassenstand(klasse(),zeit,stand).teilstand,true);
  gleich('Neue Person verlangt Prüfung',klassenstand({...k,schueler:schueler.slice(1)},zeit,stand).teilstand,true);
  const ohnePerson = {...k,fehl:[...k.fehl,{...fehl[0],untisId:777}]};
  gleich('Fremde ID erfordert Prüfung',klassenstand(ohnePerson,zeit,stand).teilstand,true);
  gleich('Ausgeblendete Person bleibt außen vor',klassenstand(ohnePerson,zeit,stand,[...k.schueler,{...k.schueler[0],untisId:777}]).auswertung?.hinweise,[]);
  gleich('Abrufstag ausgeschlossen',klassenstand(k,zeit,'2026-11-06T09:00:00Z').gehalten,45);
  const konflikt = klassenstand(k,{...zeit,101:[{von:'2026-11-01',bis:k.bis}]},stand);
  gleich('Fehlzeit vor Eintritt',fehlprofil(konflikt,101).gesamt.quote,null);
  gleich('Unbeteiligte bleiben auswertbar',fehlprofil(konflikt,102).gesamt.quote,0);
}
{
  // 8 abgeschlossene Unterrichtswochen, eine freie Woche und ein angefangener Montag.
  const bloecke = Array.from({length:64},(_,i)=>new Date(Date.UTC(2026,8,7+i)))
    .filter((d,i)=>d.getUTCDay()%6!==0 && (i<28 || i>=35))
    .map(d=>({datum:d.toISOString().slice(0,10),beginn:'08:00',ende:'08:45',stunden:1,fach:'E'}));
  const fehlt = (untisId:number,von:number,n:number) => bloecke.slice(von,von+n).map(b=>({...b,untisId,status:'E' as const}));
  const k:LeitungKlasse = {...klasse(),von:'2026-09-01',basis:bloecke.slice(0,40),gehalten:40,geplant:41,versp:[],
    fehl:[...fehlt(101,20,4),...fehlt(102,0,8),...fehlt(103,0,6),...fehlt(103,20,6),...fehlt(104,0,1)]};
  const stand = '2026-11-08T23:15:00Z';
  const a = klassenvergleich(k,stand)!;
  gleich('Grenzen bei 10, 20 und 30 Prozent',a.anteile.map(g=>g.ids.size),[2,1,1,1]);
  gleich('Anstieg, gleich, Rückgang',a.verlauf.map(g=>[...g.ids]),[[101],[103,105],[102,104]]);
  gleich('Prozentpunkte',a.werte.get(101)?.punkte,20);
  gleich('Freie Woche übersprungen',[a.fenster?.davor.von,a.fenster?.zuletzt.von],['2026-09-07','2026-10-12']);
  gleich('Laufende Woche ignoriert',klassenvergleich({...k,basis:bloecke,gehalten:41,fehl:[...k.fehl,...fehlt(105,40,1)]},stand)?.werte.get(105)?.punkte,0);
  gleich('Keine acht Wochen',klassenvergleich({...k,basis:k.basis!.slice(0,35),gehalten:35},stand)?.werte.size,0);
  gleich('Kein Plan',klassenvergleich({...k,planFehlt:true},stand),null);
  gleich('Teilstand',klassenvergleich({...k,teilstand:true},stand),null);
  gleich('Fehlender Abruf',klassenvergleich(k,'')?.werte.size,0);
  const zeiten = Object.fromEntries(schueler.map(s=>[s.untisId,[{von:k.von,bis:k.bis}]]));
  zeiten[105]=[{von:'2026-12-01',bis:k.bis}];
  zeiten[101]=[{von:'2026-09-22',bis:k.bis}];
  const b = klassenvergleich(klassenstand(k,zeiten,stand),stand)!;
  gleich('Ohne Unterricht keine Nullquote',b.anzahl,4);
  gleich('Neun Stunden reichen nicht',b.werte.has(101),false);
  zeiten[101]=[{von:'2026-09-21',bis:k.bis}];
  const c = klassenvergleich(klassenstand(k,zeiten,stand),stand)!;
  gleich('Zehn Stunden reichen',c.werte.get(101)?.davor.soll,10);
  gleich('Gleiche Wochen trotz späterem Eintritt',c.werte.get(101)?.zuletzt.soll,20);
}
{
  const tage = ['2026-10-08','2026-10-09','2026-10-12','2026-10-13','2026-10-14','2026-10-15','2026-10-16','2026-11-02','2026-11-03'];
  const plan = tage.flatMap(tagBloecke);
  const fehl = (i:number) => tagBloecke(tage[i]).map(b=>({...b,untisId:101,status:'E' as const}));
  const k = {...klasse(),basis:plan,gehalten:45,geplant:45,versp:[],
    fehl:[...fehl(1),...fehl(2),fehl(3)[0],...fehl(6),...fehl(7),...fehl(8)]};
  const stand='2026-11-03T10:00:00Z';
  const frei=[{name:'Herbstferien',von:'2026-10-19',bis:'2026-10-31'}];
  const kurs = {id:'A',klasse:k.name,leistungen:[{gruppe:'klausuren',datum:tage[3]},{gruppe:'sl',datum:tage[1]}]} as Kurs;
  const termine = {art:'pruefung',datum:tage[3],kursIds:['A']} as Termin;
  const pruef = prueftage(k,[kurs,{...kurs,id:'B',untis:{klasseId:99,fachId:1},leistungen:[{...kurs.leistungen[0],datum:tage[4]}]}],
    [termine,{...termine,datum:tage[5],ausgeblendet:true},{...termine,datum:tage[1],kursIds:['B']},{...termine,datum:tage[4],kursIds:[]}]);
  gleich('Nur zugeordnete Termine, Dubletten entfernt',[...pruef],[tage[3]]);
  const r = fehltermine(k,stand,frei,pruef,101)!;
  const [serie,ferien,am,um] = r.gruppen;
  gleich('Wochenende verbindet, Teiltag und Ferien trennen',serie.ereignisse.get(101)?.map(e=>[e.von,e.bis,e.fehl]),[[tage[1],tage[2],10]]);
  gleich('Ferienränder',ferien.ereignisse.get(101)?.map(e=>e.von),[tage[6],tage[7]]);
  gleich('Teilweises Fehlen am Prüfungstag',[am.fehl,am.soll],[2,5]);
  gleich('Vor und nach getrennt vom Prüfungstag',[um.gelegenheiten,um.fehl,um.soll],[2,5,10]);
  gleich('Abrufstag ausgeschlossen',r.bis,tage[7]);
  gleich('Klasse zählt Personenstunden',fehltermine(k,stand,frei,pruef)?.gruppen[2].soll,25);
  gleich('Fehlender Plan',fehltermine({...k,planFehlt:true},stand,frei,pruef),null);
  gleich('Teilstand unvollständig',fehltermine({...k,teilstand:true},stand,frei,pruef),null);
  gleich('Kein Zeitstempel',fehltermine(k,'',frei,pruef),null);
  gleich('Zwei Prüfungen mit gleichem Nachbartag',fehltermine(k,stand,frei,new Set([tage[2],tage[4]]),101)?.gruppen[3].ereignisse.get(101)?.find(e=>e.von===tage[3])?.bezug.length,2);
  const konflikt=fehltermine(k,stand,[{...frei[0],von:tage[6]}],pruef)!;
  gleich('Unterricht in den Ferien',[konflikt.widerspruch,konflikt.gruppen[1].gelegenheiten],[true,0]);
  const zeiten = Object.fromEntries(schueler.map(s=>[s.untisId,[{von:k.von,bis:k.bis}]]));
  zeiten[101]=[{von:k.von,bis:tage[1]},{von:tage[2],bis:k.bis}];
  zeiten[102]=[{von:tage[4],bis:k.bis}];
  const a=klassenstand({...k,basis:plan.map(b=>({...b,ende:b.beginn==='08:00'?'09:30':b.beginn==='10:00'?'10:45':'12:30'}))},zeiten,stand);
  gleich('Wiedereintritt trennt die Serie',fehltermine(a,stand,frei,pruef,101)?.gruppen[0].ereignisse.size,0);
  gleich('Prüfung vor Eintritt',fehltermine(a,stand,frei,pruef,102)?.gruppen[3].gelegenheiten,0);
}
console.log(`fehlzeitmuster: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
