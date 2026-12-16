// QA-1 DeepSeek: Fehlzeitenberechnung, Personenstunden, Quoten, Fristen, Berliner Stichtag und Sommerzeit.
// Aufruf: TZ=Europe/Berlin node --experimental-strip-types docs/qa/deepseek/probe-berechnung.mts
import { uhr, uhrEin, uhrAus, pruefer } from './qa.ts';
import { fehlzeitenVon, stundenbasis, basisText, spielraumKurz, FEHL_GRENZE } from '../../../app/src/lib/hilfen.ts';
import { zahlen, fehlprofil, fehlmuster, quoteStufe, offeneTage, fristTage } from '../../../app/src/lib/klassenleitung.ts';
import { klassenstand, voraussetzung } from '../../../app/src/lib/klassenzeiten.ts';
import { quotenStufe, fristAbgelaufen, FRIST_TAGE } from '../../../app/src/lib/nachschreiben.ts';
import { prozent as kvProzent } from '../../../app/src/lib/klassenvergleich.ts';
import type { Daten, Fehlzeit, Kurs, LeitungKlasse } from '../../../app/src/lib/typen.ts';

const p = pruefer('Berechnung');
uhrEin();
try {
  const stunden = (...x: [string, string, string][]) => x.map(([d, b, e]) => `${d}|${b}|${e}`);

  // ---------- stundenbasis: heute zählt erst nach Stundenende (E129), Block und Ferien ----------
  const kursK: any = {
    id: 'k', profil: 'FOS', klasse: 'FOS 26-1', fach: 'Englisch', schueler: ['s1'], leistungen: [], zellen: {}, endnoten: {},
    gewichte: { klausuren: 0.5, sonstige: 0.5, mitarbeit: 0.6, sl: 0.4 }, stundenGehalten: 0, lernstoff: {}, uebergang: null,
    // Ein Blocktag mit Einzel- und Doppelstunde
    untisStunden: stunden(['2026-11-04', '08:00', '08:45'], ['2026-11-04', '09:00', '10:30'], ['2026-11-04', '11:00', '12:30'])
  };
  const dK: any = {
    schueler: [{ id: 's1', vorname: 'A', nachname: 'A', geburt: '' }],
    kurse: [kursK], fehlzeiten: [], verspaetungen: [], mitarbeit: [], notizen: [],
    einstellungen: { untis: { halbjahrVon: '2026-08-24', halbjahrBis: '2027-01-29', ausfaelle: [] }, halbjahrGrenze: '2027-02-01' }
  } as unknown as Daten;

  p.gleich('stundenbasis 07:30 vor Unterricht', stundenbasis(dK, kursK, new Date('2026-11-04T07:30:00+01:00')), { gehalten: 0, geplant: 5, von: '2026-11-04', bis: '2026-11-04', beendet: false, quelle: 'untis' });
  p.gleich('stundenbasis 09:30: nur die beendete erste Stunde', stundenbasis(dK, kursK, new Date('2026-11-04T09:30:00+01:00')), { gehalten: 1, geplant: 5, von: '2026-11-04', bis: '2026-11-04', beendet: false, quelle: 'untis' });
  p.gleich('stundenbasis 10:30: Doppelstunde zählt danach', stundenbasis(dK, kursK, new Date('2026-11-04T10:30:00+01:00')), { gehalten: 3, geplant: 5, von: '2026-11-04', bis: '2026-11-04', beendet: false, quelle: 'untis' });
  p.gleich('stundenbasis 12:30: alles vorbei', stundenbasis(dK, kursK, new Date('2026-11-04T12:30:00+01:00')).gehalten, 5);
  // Ausfall zählt nicht
  const dAus: any = structuredClone(dK); dAus.einstellungen.untis.ausfaelle = ['k|2026-11-04|09:00'];
  p.gleich('stundenbasis Ausfall 09:00 fällt weg', [stundenbasis(dAus, kursK, new Date('2026-11-04T12:30:00+01:00')).gehalten, stundenbasis(dAus, kursK, new Date('2026-11-04T12:30:00+01:00')).geplant], [3, 3]);
  // Ferien / außerhalb Halbjahr
  const kursF: any = { ...kursK, id: 'kf', von: undefined, untisStunden: stunden(['2026-10-14', '08:00', '09:30'], ['2026-09-14', '08:00', '09:30']) };
  const dF: any = structuredClone(dK); dF.kurse = [kursF]; dF.einstellungen.ferien = [{ von: '2026-10-12', bis: '2026-10-23' }];
  p.gleich('stundenbasis zählt Ferienzeiten nicht automatisch heraus (nur Ausfälle)', stundenbasis(dF, kursF, new Date('2026-11-04T12:00:00+01:00')).geplant, 4);

  // ---------- fehlzeitenVon: heute und Spätstunden ----------
  // 09:30: E (1 Einheit) ist vorbei, M (2) läuft noch. Fehlzeit für M heute ist schon gespeichert.
  const fzHeute = structuredClone(dK) as any;
  fzHeute.fehlzeiten = [{ id: 'f1', kursId: 'k', schuelerId: 's1', datum: '2026-11-04', stunden: 2, status: 'offen', beginn: '09:00' }];
  const fz0930 = fehlzeitenVon(fzHeute, 'k', 's1', new Date('2026-11-04T09:30:00+01:00'));
  const fz1030 = fehlzeitenVon(fzHeute, 'k', 's1', new Date('2026-11-04T10:30:00+01:00'));
  p.gleich('fehlzeitenVon 09:30: laufende Stunde hält, ihre Fehlzeit darf noch nicht zählen', [fz0930.basis.gehalten, fz0930.stunden, Math.round(fz0930.quote * 100) / 100], [1, 0, 0]);
  p.gleich('fehlzeitenVon 10:30: Doppelstunde gehalten', [fz1030.basis.gehalten, fz1030.stunden, Math.round(fz1030.quote * 100) / 100], [3, 2, 0.67]);
  // 07:30 vor Unterricht, Fehlzeit heute: Zähler 2, Nenner 0 -> 0 %
  const fz0730 = fehlzeitenVon(fzHeute, 'k', 's1', new Date('2026-11-04T07:30:00+01:00'));
  p.gleich('fehlzeitenVon 07:30: keine gehaltene Stunde, Quote 0', [fz0730.basis.gehalten, fz0730.quote], [0, 0]);
  // Fällige/erlaubte Fehlstunden
  const zehnTage: [string, string, string][] = [];
  for (let i = 1; i <= 10; i++) zehnTage.push(['2026-09-' + String(i).padStart(2, '0'), '08:00', '08:45']);
  const basis10: any = { ...dK, kurse: [{ ...kursK, untisStunden: stunden(...zehnTage) }] };
  const fz10 = structuredClone(basis10) as any;
  fz10.fehlzeiten = [{ id: 'f', kursId: 'k', schuelerId: 's1', datum: '2026-09-01', stunden: 3, status: 'E' }];
  const q10 = fehlzeitenVon(fz10, 'k', 's1', new Date('2026-10-01T12:00:00+02:00'));
  p.gleich('30 %-Grenze: 3 von 10 = genau 30 %, erlaubt 3', [q10.basis.gehalten, q10.basis.geplant, q10.stunden, q10.quote, q10.spielraum], [10, 10, 3, 0.3, 0]);
  p.gleich('30 %-Regel strikt: negativer Spielraum erst bei 4 von 10', fehlzeitenVon({ ...fz10, fehlzeiten: [{ ...fz10.fehlzeiten[0], stunden: 4 }] }, 'k', 's1', new Date('2026-10-01T12:00:00+02:00')).spielraum, -1);

  // ---------- fallback ohne Termine: stundenGehalten zählt ganze heutige Tage ----------
  const kursOhneTermine: any = { ...kursK, untisStunden: undefined, stundenGehalten: 5 };
  const dFallback: any = structuredClone(dK); dFallback.kurse = [kursOhneTermine];
  p.gleich('Ohne Termine gilt stundenGehalten (Fallback)', [stundenbasis(dFallback, kursOhneTermine, new Date('2026-11-04T07:30:00+01:00')).gehalten, stundenbasis(dFallback, kursOhneTermine, new Date('2026-11-04T07:30:00+01:00')).quelle], [5, 'abgleich']);

  // ---------- leere Basis: Null vs. leer ----------
  const kursLeer: any = { ...kursK, untisStunden: stunden(['2027-01-11', '08:00', '08:45']) };
  const dLeer: any = structuredClone(dK); dLeer.kurse = [kursLeer];
  const fzLeer = fehlzeitenVon(dLeer, 'k', 's1', new Date('2026-09-01T12:00:00+02:00'));
  p.gleich('Vor der ersten Stunde: gehalten 0, Quote 0 (kein leer/unklar)', [fzLeer.basis.gehalten, fzLeer.basis.geplant, fzLeer.quote], [0, 1, 0]);

  // ---------- eigene Fehlzeit und WebUntis am selben Tag ----------
  const kurs2: any = {
    ...kursK, untisStunden: stunden(['2026-11-04', '08:00', '08:45'], ['2026-11-04', '09:00', '10:30'])
  };
  const dMisch: any = structuredClone(dK); dMisch.kurse = [kurs2];
  dMisch.fehlzeiten = [
    { id: 'u1', kursId: 'k', schuelerId: 's1', datum: '2026-11-04', stunden: 1, status: 'E', quelle: 'untis', beginn: '08:00' },
    { id: 'e1', kursId: 'k', schuelerId: 's1', datum: '2026-11-04', stunden: 2, status: 'E', beginn: '09:00' } // eigene Erfassung für die Doppelstunde
  ];
  const fzm = fehlzeitenVon(dMisch, 'k', 's1', new Date('2026-11-05T12:00:00+01:00'));
  p.gleich('Eigene Fehlzeit einer anderen Stunde am selben Tag wird verdrängt', [fzm.liste.map((f) => f.id), fzm.stunden], [['u1'], 1]);
  // zwei eigene Einträge zum selben Zeitfenster
  const dDopp: any = structuredClone(dMisch);
  dDopp.fehlzeiten = [
    { id: 'e1', kursId: 'k', schuelerId: 's1', datum: '2026-11-04', stunden: 2, status: 'E', beginn: '09:00' },
    { id: 'e2', kursId: 'k', schuelerId: 's1', datum: '2026-11-04', stunden: 2, status: 'E', beginn: '09:00' }
  ];
  const fzd = fehlzeitenVon(dDopp, 'k', 's1', new Date('2026-11-05T12:00:00+01:00'));
  p.gleich('Zwei eigene Einträge zum selben Zeitfenster: doppelt gezählt, Quote gekappt', [fzd.liste.length, fzd.stunden, fzd.quote], [2, 4, 1]);

  // ---------- Verspätungen zählen nicht zu Fehlzeiten (E95) ----------
  const dVersp: any = structuredClone(dK);
  dVersp.verspaetungen = [{ id: 'v1', kursId: 'k', schuelerId: 's1', datum: '2026-11-04', ankunft: '08:10', minuten: 10 }];
  p.gleich('Verspätung ändert Fehlzeitenquote nicht', [fehlzeitenVon(dVersp, 'k', 's1', new Date('2026-11-05T12:00:00+01:00')).stunden, fehlzeitenVon(dVersp, 'k', 's1', new Date('2026-11-05T12:00:00+01:00')).quote], [0, 0]);

  // ---------- Leitungsklasse: zahlen, fehlprofil, Verspätungen, Fristen ----------
  const basisBlk = [
    { datum: '2026-11-02', beginn: '08:00', ende: '09:30', fach: 'Englisch', stunden: 2 },
    { datum: '2026-11-03', beginn: '08:00', ende: '09:30', fach: 'Mathematik', stunden: 2 },
    { datum: '2026-11-04', beginn: '08:00', ende: '09:30', fach: 'Englisch', stunden: 2 },
    { datum: '2026-11-05', beginn: '08:00', ende: '09:30', fach: 'Mathematik', stunden: 2 }
  ];
  const lk: LeitungKlasse = {
    klasseId: 1, name: 'FOS 26-1', quelle: 'untis', liste: 'export', von: '2026-08-24', bis: '2027-01-29',
    schueler: [{ untisId: 1001, vorname: 'A', nachname: 'A' }, { untisId: 1002, vorname: 'B', nachname: 'B' }],
    fehl: [
      { untisId: 1001, datum: '2026-11-02', beginn: '08:00', stunden: 2, status: 'E', fach: 'Englisch' },
      { untisId: 1001, datum: '2026-11-02', beginn: '08:00', stunden: 2, status: 'E', fach: 'Englisch' }, // Dublette
      { untisId: 1001, datum: '2026-11-03', beginn: '08:00', stunden: 2, status: 'offen', fach: 'Mathematik' },
      { untisId: 1002, datum: '2026-11-04', beginn: '08:00', stunden: 2, status: 'UE', fach: 'Englisch' }
    ],
    versp: [{ untisId: 1001, datum: '2026-11-03', beginn: '08:05', minuten: 5, fach: 'Mathematik' }],
    gehalten: 8, geplant: 8, basis: basisBlk
  };
  p.gleich('zahlen: rohe Dublette in Leitung wird doppelt gezählt', [zahlen(lk)[0].fehl, zahlen(lk)[0].e, zahlen(lk)[0].offen, zahlen(lk)[0].quote, zahlen(lk)[0].versp, zahlen(lk)[0].minuten], [6, 4, 2, 0.75, 1, 5]);
  p.gleich('zahlen: UE getrennt, Verspätung getrennt', [zahlen(lk)[1].fehl, zahlen(lk)[1].ue, zahlen(lk)[1].versp], [2, 2, 0]);
  const prof = fehlprofil(lk);
  p.gleich('fehlprofil: Fächer und Tage', [prof.faecher.map((x) => [x.name, x.fehl, x.soll, x.quote]), prof.gesamt?.soll, prof.gesamt?.fehl, prof.gesamt?.quote, prof.fehltage, prof.ganz, prof.unsicher], [
    [['Englisch', 6, 8, null], ['Mathematik', 2, 8, null]].sort(), 16, 8, null, 3, 0, true
  ]);
  // Dublette entfernen -> klare Werte
  const lkSauber = { ...lk, fehl: lk.fehl.filter((_, i) => i !== 1) };
  const prof2 = fehlprofil(lkSauber);
  p.gleich('fehlprofil sauber: Englisch 2/4, Mathe 2/4, gesamt 4/8', [prof2.gesamt?.soll, prof2.gesamt?.fehl, prof2.gesamt?.quote, prof2.faecher.find((x) => x.name === 'Englisch')?.quote, prof2.faecher.find((x) => x.name === 'Mathematik')?.quote], [16, 6, 0.375, 0.5, 0.25]);
  // offene Tage mit Frist
  const off = offeneTage({ ...lk, fehl: [{ untisId: 1001, datum: '2026-11-03', beginn: '08:00', stunden: 2, status: 'offen' }, { untisId: 1001, datum: '2026-11-03', beginn: '10:00', stunden: 2, status: 'offen' }] }, '2026-11-07');
  p.gleich('offeneTage FOS: Summe je Tag, Frist 3 Tage', [fristTage('FOS 26-1'), fristTage('BFS 26-1'), fristTage('KA 26-1'), off.map((o) => [o.datum, o.stunden, o.frist, o.abgelaufen])], [3, 14, 14, [['2026-11-03', 4, '2026-11-06', true]]]);
  p.gleich('offeneTage FOS: genau am Fristtag nicht abgelaufen', offeneTage({ ...lk, fehl: [{ untisId: 1001, datum: '2026-11-03', beginn: '08:00', stunden: 2, status: 'offen' }] }, '2026-11-06')[0].abgelaufen, false);
  p.gleich('offeneTage über Sommerzeit (Frist 14 Tage)', (() => { const k = { ...lk, name: 'BFS 26-1', fehl: [{ untisId: 1001, datum: '2027-03-26', beginn: '08:00', stunden: 2, status: 'offen' as const }] }; return offeneTage(k, '2027-04-09')[0].frist; })(), '2027-04-09');
  // fehlmuster: Berlingrenze und Wochen
  const lkMehr = {
    ...lkSauber,
    basis: [
      ...basisBlk,
      { datum: '2026-11-09', beginn: '08:00', ende: '09:30', fach: 'Englisch', stunden: 2 },
      { datum: '2026-11-10', beginn: '08:00', ende: '09:30', fach: 'Mathematik', stunden: 2 }
    ],
    gehalten: 12, geplant: 12
  } as LeitungKlasse;
  // abgerufen 2026-11-10 23:30 UTC = 2026-11-11 00:30 Berlin -> Stichtag 11.11.
  const muster = fehlmuster({ ...lkMehr, fehl: [] }, '2026-11-10T23:30:00Z');
  p.gleich('fehlmuster: Berliner Stichtag 11.11.2026, laufende Woche zählt nicht', [muster?.wochen, muster?.vergleich, muster?.zeilen.length], [1, null, 1]);
  // Vergleichszeitraum: 8 volle Wochen vor der Stichtagswoche -> hier nur 1 Woche, also kein Vergleich
  // quoteStufe und quotenStufe an den Grenzen
  const grenzen = [0.0999, 0.1, 0.1499, 0.15, 0.1999, 0.2, 0.2999, 0.3, 0.3001];
  p.gleich('quoteStufe an 10/15/20/30 %', grenzen.map((q) => quoteStufe(q)), ['ok', 'ok', 'ok', 'achtung', 'achtung', 'hoch', 'hoch', 'n', 'n']);
  p.gleich('quotenStufe an 20/30 %', grenzen.map((q) => quotenStufe(q)), ['', '', '', '', '', 'mittel', 'mittel', 'mittel', 'hoch']);
  p.gleich('30 % genau: Klassenleitung zeigt n, E62/Anwesenheit nicht', [quoteStufe(FEHL_GRENZE), quotenStufe(FEHL_GRENZE), FEHL_GRENZE > FEHL_GRENZE + 1e-9], ['n', 'mittel', false]);
  p.gleich('Anzeige rundet 29,96 % auf 30 %', kvProzent(0.2996), '30 %');

  // ---------- klassenstand: Eintritt, Abgang, Wiedereintritt, Berliner Stichtag, Sperren ----------
  const zeiten = {
    1001: [{ von: '2026-11-02', bis: '2026-11-30' }],
    1002: [{ von: '2026-11-02', bis: '2026-11-03' }, { von: '2026-11-05', bis: '2026-11-30' }]
  };
  const lkStand: LeitungKlasse = {
    ...lk, schueler: [{ untisId: 1001, vorname: 'Alex', nachname: 'A' }, { untisId: 1002, vorname: 'Bea', nachname: 'B' }],
    fehl: [
      { untisId: 1001, datum: '2026-11-02', beginn: '08:00', stunden: 2, status: 'E', fach: 'Englisch' },
      { untisId: 1002, datum: '2026-11-02', beginn: '08:00', stunden: 2, status: 'offen', fach: 'Englisch' },
      { untisId: 1002, datum: '2026-11-04', beginn: '08:00', stunden: 2, status: 'E', fach: 'Englisch' } // in der Lücke (Abgang/Wiedereintritt)
    ],
    versp: [{ untisId: 1001, datum: '2026-11-03', beginn: '08:05', minuten: 5, fach: 'Mathematik' }]
  };
  p.gleich('voraussetzung leer', voraussetzung(lkStand), '');
  const stand = klassenstand(lkStand, zeiten as any, '2026-11-05T12:00:00+01:00', lkStand.schueler);
  p.gleich('klassenstand: Personenstunden Eintritt/Lücke/Wiedereintritt', [stand.auswertung?.soll, stand.auswertung?.bis, stand.auswertung?.gesperrt, stand.gehalten, stand.kommende?.map((b) => b.datum)], [
    { 1001: 6, 1002: 4 }, '2026-11-04', [1002], 6, ['2026-11-05']
  ]);
  p.gleich('klassenstand: Hinweis zu Fehlzeit in der Lücke', [stand.auswertung?.hinweise.length, stand.auswertung?.hinweise[0]?.includes('Bea B'), stand.auswertung?.hinweise[0]?.includes('04.11.2026')], [1, true, true]);
  const standZahlen = zahlen(stand);
  p.gleich('zahlen nach klassenstand: 1001 Quote 1/3, 1002 gesperrt 0', [standZahlen[0].fehl, standZahlen[0].quote, standZahlen[1].fehl, standZahlen[1].quote], [2, 2 / 6, 4, 0]);
  // Berliner Stichtag 23:30 UTC
  const standBerlin = klassenstand(lkStand, zeiten as any, '2026-11-04T23:30:00Z', lkStand.schueler);
  p.gleich('klassenstand: Berliner Tageswechsel 23:30 UTC = 00:30 Berlin', standBerlin.auswertung?.bis, '2026-11-04');
  // Sommerzeitwechsel: 27.03.2027 23:30 UTC = 28.03.2027 00:30 Berlin (CEST)
  const standDst = klassenstand({ ...lkStand, von: '2027-03-01', bis: '2027-04-30', basis: [{ datum: '2027-03-25', beginn: '08:00', ende: '09:30', fach: 'Englisch', stunden: 2 }, { datum: '2027-03-26', beginn: '08:00', ende: '09:30', fach: 'Englisch', stunden: 2 }], gehalten: 4, fehl: [] }, { 1001: [{ von: '2027-03-01', bis: '2027-04-30' }], 1002: [{ von: '2027-03-01', bis: '2027-04-30' }] } as any, '2027-03-27T23:30:00Z', lkStand.schueler);
  p.gleich('klassenstand: Berliner Stichtag über Sommerzeit', [standDst.auswertung?.bis, standDst.auswertung?.soll], ['2027-03-27', { 1001: 4, 1002: 4 }]);
  // Sperrfälle
  const falschZeit = klassenstand(lkStand, { 1001: [{ von: '2026-11-02', bis: '2026-11-30' }] } as any, '2026-11-05T12:00:00+01:00', lkStand.schueler);
  p.gleich('klassenstand sperrt bei fehlender Klasse in Zeiten', [falschZeit.teilstand, falschZeit.auswertung?.bis, falschZeit.auswertung?.hinweise[0]], [true, '', 'Die Klassenliste hat sich geändert. Bitte die Zeiträume erneut prüfen.']);
  const ohneBasis = klassenstand({ ...lkStand, basis: undefined }, zeiten as any, '2026-11-05T12:00:00+01:00', lkStand.schueler);
  p.gleich('klassenstand sperrt ohne Basis', [ohneBasis.teilstand, ohneBasis.auswertung?.gesperrt.length], [true, 2]);
} finally {
  uhrAus();
}
p.ende();
