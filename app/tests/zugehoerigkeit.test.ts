// Handgerechnete Tests für die zeitliche Klassenzugehörigkeit (erfundene Daten, keine UI, kein Netzwerk).
// Jeder Fall prüft zusätzlich, dass die Eingabe unverändert bleibt und friert sie dafür tief ein.
import { berechneZugehoerigkeit, type ZugehoerigkeitEingabe } from '../src/lib/zugehoerigkeit.ts';

let ok = 0;
let fehler = 0;

function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}
function nahe(name: string, ist: number | null, soll: number | null) {
  const gut = ist === null || soll === null ? ist === soll : Math.abs(ist - soll) < 1e-12;
  if (gut) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${ist}, soll ${soll}`); }
}
function hatCode(name: string, probleme: { code: string }[], code: string, anzahl = 1) {
  const n = probleme.filter((p) => p.code === code).length;
  if (n === anzahl) ok++;
  else { fehler++; console.log(`FEHLER ${name}: Code ${code} ${n}-mal, erwartet ${anzahl}; vorhanden: ${probleme.map((p) => p.code).join(', ')}`); }
}
function tiefFrieren<T>(wert: T): T {
  if (wert && typeof wert === 'object' && !Object.isFrozen(wert)) {
    Object.freeze(wert);
    for (const v of Object.values(wert as Record<string, unknown>)) tiefFrieren(v);
  }
  return wert;
}
function rechne(eingabe: ZugehoerigkeitEingabe) {
  const vorher = JSON.stringify(eingabe);
  tiefFrieren(eingabe);
  const ergebnis = berechneZugehoerigkeit(eingabe);
  if (JSON.stringify(eingabe) === vorher) ok++;
  else { fehler++; console.log('FEHLER Eingabe wurde verändert'); }
  return ergebnis;
}
const person = (id: string, untisId?: number) => ({ id, ...(untisId !== undefined ? { untisId } : {}) });
const zeitPlus = (beginn: string, stunden: number) => {
  const [h, m] = beginn.split(':').map(Number);
  const gesamt = h * 60 + m + stunden * 45;
  return `${String(Math.floor(gesamt / 60) % 24).padStart(2, '0')}:${String(gesamt % 60).padStart(2, '0')}`;
};
const block = (datum: string, beginn: string, stunden: number, fach = 'Englisch', extra: Record<string, unknown> = {}) => ({
  datum, beginn, ende: zeitPlus(beginn, stunden), stunden, fach, teilnehmer: undefined as unknown as string[], ...extra
});
const fenster = (von: string, bis: string, fach?: string) => ({ von, bis, ...(fach ? { fach } : {}) });
const basis = (over: Partial<ZugehoerigkeitEingabe> = {}): ZugehoerigkeitEingabe => {
  const roh = {
    klasse: { id: 'K1', name: 'Testklasse 1' },
    personen: [person('A', 101), person('B', 102)],
    intervalle: [
      { personId: 'A', von: '2026-11-02', bis: '2026-11-13' },
      { personId: 'B', von: '2026-11-02', bis: '2026-11-13' }
    ],
    bloecke: [],
    fehlzeiten: [],
    verspaetungen: [],
    fenster: fenster('2026-11-02', '2026-11-13'),
    heute: '2026-11-14',
    erfassung: 'vollstaendig',
    blockbasis: 'vollstaendig',
    ...over
  } as ZugehoerigkeitEingabe;
  const personIds = Array.isArray(roh.personen)
    ? roh.personen.map((p) => p?.id).filter((id): id is string => typeof id === 'string' && id.length > 0)
    : [];
  if (Array.isArray(roh.bloecke)) {
    roh.bloecke = roh.bloecke.map((b) => ({
      ...b,
      teilnehmer: Array.isArray(b?.teilnehmer) ? b.teilnehmer : personIds
    }));
  }
  return roh;
};
const fehl = (personId: string, datum: string, beginn: string, stunden: number, status: 'E' | 'UE' | 'offen', fach = 'Englisch', extra: Record<string, unknown> = {}) => ({
  personId, datum, beginn, stunden, status, fach, ...extra
});

// 1. Grundfall: Doppelstunde, Status E/UE/offen, Verspätung getrennt, Dubletten ohne Doppelzählung.
{
  const e = basis({
    bloecke: [
      block('2026-11-02', '08:00', 2),
      block('2026-11-02', '08:00', 2), // identische Dublette
      block('2026-11-03', '08:00', 2),
      block('2026-11-04', '08:00', 2)
    ],
    fehlzeiten: [
      fehl('A', '2026-11-02', '08:00', 2, 'E'),
      fehl('A', '2026-11-02', '08:00', 2, 'E'), // identische Dublette
      fehl('A', '2026-11-03', '08:00', 2, 'offen'),
      fehl('B', '2026-11-04', '08:00', 2, 'UE')
    ],
    verspaetungen: [
      { personId: 'A', datum: '2026-11-04', beginn: '08:00', minuten: 7, fach: 'Englisch' },
      { personId: 'B', datum: '2026-11-02', beginn: '08:00', minuten: 3, fach: 'Englisch' }
    ]
  });
  const r = rechne(e);
  const a = r.personen.find((p) => p.personId === 'A')!;
  const b = r.personen.find((p) => p.personId === 'B')!;
  gleich('Grundfall: Klassensummen und gewichtete Quote', [r.klasse.personenstunden, r.klasse.fehlstunden, r.klasse.eStunden, r.klasse.ueStunden, r.klasse.offenStunden, r.klasse.status], [12, 6, 2, 2, 2, 'gueltig']);
  nahe('Grundfall: Klassenquote 6/12', r.klasse.quote, 0.5);
  gleich('Grundfall: Person A Doppelstunde zählt zwei', [a.personenstunden, a.fehlstunden, a.status], [6, 4, 'gueltig']);
  nahe('Grundfall: Person A Quote 4/6', a.quote, 4 / 6);
  gleich('Grundfall: Person B getrennte Status', [b.personenstunden, b.fehlstunden, b.ueStunden], [6, 2, 2]);
  nahe('Grundfall: Person B Quote 2/6', b.quote, 2 / 6);
  gleich('Grundfall: Verspätungen zählen separat', [a.verspaetungen, b.verspaetungen, r.klasse.verspaetungen], [{ anzahl: 1, minuten: 7 }, { anzahl: 1, minuten: 3 }, { anzahl: 2, minuten: 10 }]);
  gleich('Grundfall: Dubletten bereinigt', [r.bereinigt.dublettenBloecke, r.bereinigt.dublettenFehlzeiten, r.datenprobleme], [1, 1, []]);
}

// 2. Eintritt und gewichtete Klassenquote bei unterschiedlich langer Zugehörigkeit.
{
  const tage = ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-09', '2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13'];
  const e = basis({
    personen: [person('A'), person('B')],
    intervalle: [
      { personId: 'A', von: '2026-11-02', bis: '2026-11-13' },
      { personId: 'B', von: '2026-11-09', bis: '2026-11-13' } // Eintritt in Woche 2
    ],
    bloecke: tage.map((datum) => block(datum, '08:00', 1, 'Mathematik')),
    fehlzeiten: [
      fehl('A', '2026-11-02', '08:00', 1, 'E', 'Mathematik'),
      fehl('A', '2026-11-03', '08:00', 1, 'offen', 'Mathematik'),
      fehl('B', '2026-11-09', '08:00', 1, 'E', 'Mathematik'),
      fehl('B', '2026-11-10', '08:00', 1, 'UE', 'Mathematik')
    ],
    fenster: fenster('2026-11-02', '2026-11-13', 'Mathematik'),
    heute: '2026-11-14'
  });
  const r = rechne(e);
  const a = r.personen.find((p) => p.personId === 'A')!;
  const b = r.personen.find((p) => p.personId === 'B')!;
  gleich('Eintritt: B zählt erst ab 09.11.', [a.personenstunden, b.personenstunden, b.intervalle], [10, 5, [{ von: '2026-11-09', bis: '2026-11-13' }]]);
  nahe('Eintritt: A Quote 2/10', a.quote, 0.2);
  nahe('Eintritt: B Quote 2/5', b.quote, 0.4);
  gleich('Eintritt: Klassensumme 15 Personenstunden, 4 Fehlstunden', [r.klasse.personenstunden, r.klasse.fehlstunden, r.klasse.status], [15, 4, 'gueltig']);
  nahe('Eintritt: gewichtete Klassenquote 4/15 statt Mittel 0,3', r.klasse.quote, 4 / 15);
  gleich('Eintritt: keine Datenprobleme', r.datenprobleme, []);
}

// 3. Wechsel/Abgang: Zugehörigkeit endet mitten im Fenster.
{
  const tage = ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-09', '2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13'];
  const e = basis({
    personen: [person('A'), person('B')],
    intervalle: [
      { personId: 'A', von: '2026-11-02', bis: '2026-11-13' },
      { personId: 'B', von: '2026-11-02', bis: '2026-11-06' } // Wechsel nach Freitag
    ],
    bloecke: tage.map((datum) => block(datum, '08:00', 1, 'Englisch')),
    fehlzeiten: [
      fehl('A', '2026-11-04', '08:00', 1, 'E'),
      fehl('A', '2026-11-05', '08:00', 1, 'offen'),
      fehl('B', '2026-11-03', '08:00', 1, 'E')
    ],
    heute: '2026-11-14'
  });
  const r = rechne(e);
  const a = r.personen.find((p) => p.personId === 'A')!;
  const b = r.personen.find((p) => p.personId === 'B')!;
  gleich('Wechsel: B nur bis 06.11. gezählt', [b.personenstunden, b.fehlstunden, b.intervalle], [5, 1, [{ von: '2026-11-02', bis: '2026-11-06' }]]);
  nahe('Wechsel: B Quote 1/5', b.quote, 0.2);
  nahe('Wechsel: A Quote 2/10', a.quote, 0.2);
  nahe('Wechsel: Klassenquote 3/15', r.klasse.quote, 0.2);
  gleich('Wechsel: keine Probleme', [r.klasse.status, r.datenprobleme], ['gueltig', []]);
}

// 4. Wiedereintritt, überlappende Intervalle und unbestätigte Lücke.
{
  const tage = ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-09', '2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13'];
  const e = basis({
    personen: [person('A'), person('B')],
    intervalle: [
      { personId: 'A', von: '2026-11-02', bis: '2026-11-04' },
      { personId: 'A', von: '2026-11-03', bis: '2026-11-05' }, // Überlappung, darf nicht doppelt zählen
      { personId: 'B', von: '2026-11-02', bis: '2026-11-04' },
      { personId: 'B', von: '2026-11-09', bis: '2026-11-11' } // Wiedereintritt nach Lücke
    ],
    bloecke: tage.map((datum) => block(datum, '08:00', 1)),
    fehlzeiten: [
      fehl('A', '2026-11-05', '08:00', 1, 'E'),
      fehl('B', '2026-11-03', '08:00', 1, 'E'),
      fehl('B', '2026-11-10', '08:00', 1, 'offen')
    ],
    heute: '2026-11-14'
  });
  const r = rechne(e);
  const a = r.personen.find((p) => p.personId === 'A')!;
  const b = r.personen.find((p) => p.personId === 'B')!;
  gleich('Wiedereintritt: überlappende Intervalle A zusammengeführt', [a.intervalle, a.personenstunden, a.fehlstunden, r.bereinigt.intervalleZusammengefuehrt], [[{ von: '2026-11-02', bis: '2026-11-05' }], 4, 1, 1]);
  nahe('Wiedereintritt: A Quote 1/4', a.quote, 0.25);
  gleich('Wiedereintritt: B zwei Abschnitte, Lücke zählt nicht', [b.intervalle, b.personenstunden, b.fehlstunden], [[{ von: '2026-11-02', bis: '2026-11-04' }, { von: '2026-11-09', bis: '2026-11-11' }], 6, 2]);
  nahe('Wiedereintritt: B Quote 2/6', b.quote, 2 / 6);
  gleich('Wiedereintritt: keine Datenprobleme', r.datenprobleme, []);
  nahe('Wiedereintritt: Klassenquote 3/10', r.klasse.quote, 0.3);
}

// 5. Feiertag, Ausfall und laufender Tag bleiben außen vor.
{
  const e = basis({
    personen: [person('A')],
    intervalle: [{ personId: 'A', von: '2026-11-02', bis: '2026-11-06' }],
    bloecke: [
      block('2026-11-02', '08:00', 1),
      block('2026-11-03', '08:00', 1, 'Englisch', { ausfall: true }),
      block('2026-11-04', '08:00', 1),
      block('2026-11-05', '08:00', 1),
      block('2026-11-06', '08:00', 0) // heute, laufender Tag; ungültige Stundenzahl außerhalb des Fensters wird ignoriert
    ],
    fenster: fenster('2026-11-02', '2026-11-06'),
    heute: '2026-11-06',
    feiertage: ['2026-11-04'],
    verspaetungen: [
      { personId: 'A', datum: '2026-11-04', beginn: '08:00', minuten: 5, fach: 'Englisch' },
      { personId: 'A', datum: '2026-11-05', beginn: '08:00', minuten: 3, fach: 'Englisch' }
    ]
  });
  const r = rechne(e);
  const a = r.personen[0];
  gleich('Feiertag/Ausfall/laufend: wirksames Fenster endet am Vortag', r.fenster.wirksam, { von: '2026-11-02', bis: '2026-11-05' });
  gleich('Feiertag/Ausfall/laufend: nur 02.11. und 05.11. zählen', [a.personenstunden, a.fehlstunden, a.status, r.klasse.status], [2, 0, 'gueltig', 'gueltig']);
  nahe('Feiertag/Ausfall/laufend: Quote 0 bei vollständiger Erfassung', r.klasse.quote, 0);
  gleich('Feiertag/Ausfall/laufend: Verspätung am Feiertag zählt nicht', [a.verspaetungen, r.klasse.verspaetungen, r.bereinigt.verspaetungenAnFeiertagIgnoriert], [{ anzahl: 1, minuten: 3 }, { anzahl: 1, minuten: 3 }, 1]);
  gleich('Feiertag/Ausfall/laufend: bereinigte Zähler', [r.bereinigt.feiertageIgnoriert, r.bereinigt.ausfaelleIgnoriert, r.bereinigt.bloeckeAusserhalbFenster], [1, 1, 1]);
  gleich('Feiertag/Ausfall/laufend: keine Probleme', r.datenprobleme, []);
}

// 6. Fachfilter und Fachabweichungen.
{
  const e = basis({
    personen: [person('A')],
    intervalle: [{ personId: 'A', von: '2026-11-02', bis: '2026-11-06' }],
    bloecke: [
      block('2026-11-02', '08:00', 2, 'Englisch'),
      block('2026-11-03', '08:00', 2, 'Mathematik'),
      block('2026-11-04', '08:00', 1, 'Englisch')
    ],
    fehlzeiten: [
      fehl('A', '2026-11-02', '08:00', 2, 'E', 'Englisch'),
      fehl('A', '2026-11-03', '08:00', 2, 'E', 'Mathematik'),
      fehl('A', '2026-11-04', '08:00', 1, 'offen', 'Englisch')
    ],
    fenster: fenster('2026-11-02', '2026-11-06', 'englisch'),
    heute: '2026-11-07'
  });
  const r = rechne(e);
  const a = r.personen[0];
  gleich('Fachfilter: nur Englisch zählt', [r.fenster.fach, a.personenstunden, a.fehlstunden, a.eStunden, a.offenStunden, r.datenprobleme], ['englisch', 3, 3, 2, 1, []]);
  nahe('Fachfilter: Quote 3/3', a.quote, 1);
  const ohne = rechne(basis({
    personen: [person('A')],
    intervalle: [{ personId: 'A', von: '2026-11-02', bis: '2026-11-06' }],
    bloecke: [block('2026-11-02', '08:00', 2, 'Englisch'), block('2026-11-03', '08:00', 2, 'Mathematik'), block('2026-11-04', '08:00', 1, 'Englisch')],
    fehlzeiten: [fehl('A', '2026-11-02', '08:00', 2, 'E', 'Englisch'), fehl('A', '2026-11-03', '08:00', 2, 'E', 'Mathematik'), fehl('A', '2026-11-04', '08:00', 1, 'offen', 'Englisch')],
    heute: '2026-11-07'
  }));
  gleich('Fachfilter: ohne Filter alle Fächer', [ohne.personen[0].personenstunden, ohne.personen[0].fehlstunden], [5, 5]);
  nahe('Fachfilter: ohne Filter Quote 5/5', ohne.personen[0].quote, 1);
  const fachKonflikt = rechne(basis({
    personen: [person('A')],
    intervalle: [{ personId: 'A', von: '2026-11-02', bis: '2026-11-02' }],
    bloecke: [block('2026-11-02', '08:00', 2, 'Englisch')],
    fehlzeiten: [fehl('A', '2026-11-02', '08:00', 2, 'E', 'Mathematik')],
    fenster: fenster('2026-11-02', '2026-11-02', 'Englisch'),
    heute: '2026-11-03'
  }));
  hatCode('Fachfilter: widersprüchliche Fachangabe am passenden Block', fachKonflikt.datenprobleme, 'fehlzeit_fach_abweichung');
  gleich('Fachfilter: Widerspruch ergibt keine gültige 0-Prozent-Quote', [fachKonflikt.personen[0].status, fachKonflikt.personen[0].quote, fachKonflikt.klasse.status, fachKonflikt.klasse.quote], ['unklar', null, 'unklar', null]);
}

// 7. Teilstand: Zähler und Nenner sichtbar, aber keine präzise Quote.
{
  const e = basis({
    personen: [person('A')],
    intervalle: [{ personId: 'A', von: '2026-11-02', bis: '2026-11-02' }],
    bloecke: [block('2026-11-02', '08:00', 2)],
    fehlzeiten: [fehl('A', '2026-11-02', '08:00', 2, 'E')],
    heute: '2026-11-03',
    erfassung: 'teilstand'
  });
  const r = rechne(e);
  gleich('Teilstand: Kennzahlen bleiben sichtbar', [r.personen[0].personenstunden, r.personen[0].fehlstunden, r.klasse.personenstunden, r.klasse.fehlstunden], [2, 2, 2, 2]);
  gleich('Teilstand: keine Quote', [r.personen[0].quote, r.klasse.quote, r.personen[0].status, r.klasse.status], [null, null, 'unklar', 'unklar']);
  hatCode('Teilstand: Datenproblem', r.datenprobleme, 'teilstand', 1);
  hatCode('Teilstand: auch beim Personenproblem', r.personen[0].datenprobleme, 'teilstand', 1);
}

// 8. Leere Basis und Ausfall ohne Ersatz.
{
  const e = basis({
    personen: [person('A')],
    intervalle: [{ personId: 'A', von: '2026-11-02', bis: '2026-11-02' }],
    bloecke: [block('2026-11-02', '08:00', 2, 'Englisch', { ausfall: true })],
    heute: '2026-11-03'
  });
  const r = rechne(e);
  gleich('Leere Basis: Status leer, Quote null', [r.personen[0].personenstunden, r.klasse.personenstunden, r.personen[0].quote, r.personen[0].status, r.klasse.quote, r.klasse.status], [0, 0, null, 'leer', null, 'leer']);
  gleich('Leere Basis: kein Datenproblem, Ausfall ignoriert', [r.datenprobleme, r.bereinigt.ausfaelleIgnoriert], [[], 1]);
}

// 9. Monatswechsel und inklusive Grenzen.
{
  const e = basis({
    personen: [person('A')],
    intervalle: [{ personId: 'A', von: '2026-10-31', bis: '2026-11-01' }],
    bloecke: [
      block('2026-10-30', '08:00', 1),
      block('2026-10-31', '08:00', 1),
      block('2026-11-01', '08:00', 1),
      block('2026-11-02', '08:00', 1)
    ],
    fehlzeiten: [fehl('A', '2026-10-31', '08:00', 1, 'E')],
    fenster: fenster('2026-10-30', '2026-11-02'),
    heute: '2026-11-03'
  });
  const r = rechne(e);
  const a = r.personen[0];
  gleich('Monatswechsel: inklusive Grenzen 31.10. und 01.11.', [a.intervalle, a.personenstunden, a.fehlstunden], [[{ von: '2026-10-31', bis: '2026-11-01' }], 2, 1]);
  nahe('Monatswechsel: Quote 1/2', a.quote, 0.5);
  gleich('Monatswechsel: keine Probleme', r.datenprobleme, []);
}

// 10. Schaltjahr und ungültiger 29. Februar in einem Nicht-Schaltjahr.
{
  const e = basis({
    personen: [person('A')],
    intervalle: [{ personId: 'A', von: '2028-02-28', bis: '2028-03-01' }],
    bloecke: [block('2028-02-28', '08:00', 1), block('2028-02-29', '08:00', 1), block('2028-03-01', '08:00', 1)],
    fehlzeiten: [fehl('A', '2028-02-29', '08:00', 1, 'E')],
    fenster: fenster('2028-02-28', '2028-03-01'),
    heute: '2028-03-02'
  });
  const r = rechne(e);
  gleich('Schaltjahr: 29.02.2028 zählt mit', [r.personen[0].personenstunden, r.personen[0].fehlstunden, r.datenprobleme], [3, 1, []]);
  nahe('Schaltjahr: Quote 1/3', r.personen[0].quote, 1 / 3);
  const falsch = rechne(basis({
    personen: [person('A')],
    intervalle: [{ personId: 'A', von: '2027-02-28', bis: '2027-03-01' }],
    bloecke: [block('2027-02-29', '08:00', 1)],
    fenster: fenster('2027-02-28', '2027-03-01'),
    heute: '2027-03-02'
  }));
  gleich('Schaltjahr: 29.02.2027 ist ungültig', [falsch.personen[0].personenstunden, falsch.klasse.status, falsch.klasse.quote], [0, 'unklar', null]);
  hatCode('Schaltjahr: ungültiger Block gemeldet', falsch.datenprobleme, 'block_ungueltig');
}

// 11. Sommerzeit: Kalendertage 29.03.2026 und 25.10.2026 zählen unabhängig von der Uhrzeit.
{
  const frueh = rechne(basis({
    personen: [person('A')],
    intervalle: [{ personId: 'A', von: '2026-03-28', bis: '2026-03-30' }],
    bloecke: [block('2026-03-28', '08:00', 1), block('2026-03-29', '08:00', 1), block('2026-03-30', '08:00', 1)],
    fehlzeiten: [fehl('A', '2026-03-29', '08:00', 1, 'E')],
    fenster: fenster('2026-03-28', '2026-03-30'),
    heute: '2026-03-31'
  }));
  gleich('Sommerzeit Frühjahr: drei Kalendertage', [frueh.personen[0].personenstunden, frueh.personen[0].fehlstunden, frueh.datenprobleme], [3, 1, []]);
  nahe('Sommerzeit Frühjahr: Quote 1/3', frueh.personen[0].quote, 1 / 3);
  const spaet = rechne(basis({
    personen: [person('A')],
    intervalle: [{ personId: 'A', von: '2026-10-24', bis: '2026-10-26' }],
    bloecke: [block('2026-10-24', '08:00', 1), block('2026-10-25', '08:00', 1), block('2026-10-26', '08:00', 1)],
    fehlzeiten: [fehl('A', '2026-10-25', '08:00', 1, 'E')],
    fenster: fenster('2026-10-24', '2026-10-26'),
    heute: '2026-10-27'
  }));
  gleich('Sommerzeit Herbst: drei Kalendertage', [spaet.personen[0].personenstunden, spaet.personen[0].fehlstunden, spaet.datenprobleme], [3, 1, []]);
}

// 12. Fehlzeit außerhalb bestätigter Intervalle, unklare IDs und Widersprüche.
{
  const e = basis({
    personen: [person('A', 101)],
    intervalle: [{ personId: 'A', von: '2026-11-03', bis: '2026-11-04' }],
    bloecke: [block('2026-11-02', '08:00', 1), block('2026-11-03', '08:00', 1)],
    fehlzeiten: [fehl('A', '2026-11-02', '08:00', 1, 'E'), fehl('A', '2026-11-03', '08:00', 1, 'E')],
    heute: '2026-11-05'
  });
  const r = rechne(e);
  const a = r.personen[0];
  gleich('Außerhalb Intervall: nur 03.11. im Nenner und Zähler', [a.personenstunden, a.fehlstunden, a.status, r.klasse.status, r.klasse.quote], [1, 1, 'unklar', 'unklar', null]);
  hatCode('Außerhalb Intervall: Fehlzeit gemeldet', r.datenprobleme, 'fehlzeit_ausserhalb_intervall', 1);

  const luecke = rechne(basis({
    personen: [person('A')],
    intervalle: [],
    bloecke: [block('2026-11-02', '08:00', 1)],
    heute: '2026-11-05'
  }));
  gleich('Ungeklärte Lücke: Person ohne Intervall', [luecke.personen[0].status, luecke.personen[0].quote, luecke.klasse.quote], ['unklar', null, null]);
  hatCode('Ungeklärte Lücke: gemeldet', luecke.datenprobleme, 'zugehoerigkeit_luecke', 1);

  const ids = rechne(basis({
    personen: [person('A', 101), person('A', 101), person('B', 101), person('C')],
    intervalle: [{ personId: 'C', von: '2026-11-02', bis: '2026-11-03' }, { personId: 'X', von: '2026-11-02', bis: '2026-11-03' }],
    bloecke: [block('2026-11-02', '08:00', 1)],
    fehlzeiten: [{ personId: 'A', untisId: 999, datum: '2026-11-02', beginn: '08:00', stunden: 1, status: 'E', fach: 'Englisch' }],
    heute: '2026-11-05'
  }));
  hatCode('Unklare IDs: doppelte Personen-ID', ids.datenprobleme, 'person_id_doppelt', 1);
  hatCode('Unklare IDs: doppelte WebUntis-Nummer', ids.datenprobleme, 'person_untis_id_doppelt', 1);
  hatCode('Unklare IDs: widersprüchliche Personennummer', ids.datenprobleme, 'person_id_widerspruch', 1);
  hatCode('Unklare IDs: unbekanntes Intervall', ids.datenprobleme, 'intervall_person_unbekannt', 1);
  gleich('Unklare IDs: keine Quote', [ids.klasse.status, ids.klasse.quote], ['unklar', null]);

  const idsZwei = rechne(basis({
    personen: [person('A', 101), person('B', 102)],
    intervalle: [
      { personId: 'A', von: '2026-11-02', bis: '2026-11-02' },
      { personId: 'B', von: '2026-11-02', bis: '2026-11-02' }
    ],
    bloecke: [block('2026-11-02', '08:00', 1)],
    fehlzeiten: [{ personId: 'A', untisId: 102, datum: '2026-11-02', beginn: '08:00', stunden: 1, status: 'E', fach: 'Englisch' }],
    heute: '2026-11-03'
  }));
  hatCode('Unklare IDs: Widerspruch zwischen Personen-ID und WebUntis-Nummer der anderen Person', idsZwei.datenprobleme, 'person_id_widerspruch');
  gleich('Unklare IDs: beide betroffenen Personen bleiben ohne Quote', idsZwei.personen.map((p) => [p.personId, p.status, p.quote]), [['A', 'unklar', null], ['B', 'unklar', null]]);
  gleich('Unklare IDs: auch die zweite Person sieht den Widerspruch', idsZwei.personen.find((p) => p.personId === 'B')?.datenprobleme.filter((p) => p.code === 'person_id_widerspruch').length, 1);
  gleich('Unklare IDs: auch Klassenquote unklar', [idsZwei.klasse.status, idsZwei.klasse.quote], ['unklar', null]);

  const ausfall = rechne(basis({
    personen: [person('A')],
    intervalle: [{ personId: 'A', von: '2026-11-02', bis: '2026-11-02' }],
    bloecke: [block('2026-11-02', '08:00', 1, 'Englisch', { ausfall: true })],
    fehlzeiten: [fehl('A', '2026-11-02', '08:00', 1, 'E')],
    heute: '2026-11-03'
  }));
  hatCode('Ausfall: Fehlzeit auf Ausfall gemeldet', ausfall.datenprobleme, 'fehlzeit_auf_ausfall');
  gleich('Ausfall: keine Quote', [ausfall.klasse.status, ausfall.klasse.quote], ['unklar', null]);

  const widerspruch = rechne(basis({
    personen: [person('A')],
    intervalle: [{ personId: 'A', von: '2026-11-02', bis: '2026-11-02' }],
    bloecke: [block('2026-11-02', '08:00', 2), block('2026-11-02', '08:00', 1)],
    fehlzeiten: [],
    heute: '2026-11-03'
  }));
  hatCode('Widerspruch: Blöcke am selben Termin', widerspruch.datenprobleme, 'block_widerspruch');
  gleich('Widerspruch: Blockkonflikt ohne Quote', [widerspruch.klasse.status, widerspruch.klasse.quote], ['unklar', null]);

  const gehaltenAusfall = rechne(basis({
    personen: [person('A')],
    intervalle: [{ personId: 'A', von: '2026-11-02', bis: '2026-11-02' }],
    bloecke: [block('2026-11-02', '08:00', 2), block('2026-11-02', '08:00', 2, 'Englisch', { ausfall: true })],
    fehlzeiten: [],
    heute: '2026-11-03'
  }));
  hatCode('Widerspruch: gleichzeitig gehalten und ausgefallen', gehaltenAusfall.datenprobleme, 'block_widerspruch');
  gleich('Widerspruch: gehalten und ausgefallen ergibt keine Quote', [gehaltenAusfall.klasse.status, gehaltenAusfall.klasse.quote, gehaltenAusfall.bereinigt.ausfaelleIgnoriert], ['unklar', null, 0]);

  const statusWiderspruch = rechne(basis({
    personen: [person('A')],
    intervalle: [{ personId: 'A', von: '2026-11-02', bis: '2026-11-02' }],
    bloecke: [block('2026-11-02', '08:00', 2)],
    fehlzeiten: [fehl('A', '2026-11-02', '08:00', 2, 'E'), fehl('A', '2026-11-02', '08:00', 2, 'UE')],
    heute: '2026-11-03'
  }));
  hatCode('Widerspruch: Fehlzeitenstatus doppelt', statusWiderspruch.datenprobleme, 'fehlzeit_widerspruch');
  gleich('Widerspruch: Fehlzeit nicht doppelt gezählt', [statusWiderspruch.personen[0].fehlstunden, statusWiderspruch.personen[0].status, statusWiderspruch.klasse.quote], [0, 'unklar', null]);

  const stundenAbw = rechne(basis({
    personen: [person('A')],
    intervalle: [{ personId: 'A', von: '2026-11-02', bis: '2026-11-02' }],
    bloecke: [block('2026-11-02', '08:00', 2)],
    fehlzeiten: [fehl('A', '2026-11-02', '08:00', 1, 'E')],
    heute: '2026-11-03'
  }));
  hatCode('Widerspruch: Stundenabweichung', stundenAbw.datenprobleme, 'fehlzeit_stunden_abweichung');
  gleich('Widerspruch: Stundenabweichung ohne Quote', [stundenAbw.klasse.status, stundenAbw.klasse.quote], ['unklar', null]);

  const fachAbw = rechne(basis({
    personen: [person('A')],
    intervalle: [{ personId: 'A', von: '2026-11-02', bis: '2026-11-02' }],
    bloecke: [block('2026-11-02', '08:00', 2, 'Englisch')],
    fehlzeiten: [fehl('A', '2026-11-02', '08:00', 2, 'E', 'Mathematik')],
    heute: '2026-11-03'
  }));
  hatCode('Widerspruch: Fachabweichung', fachAbw.datenprobleme, 'fehlzeit_fach_abweichung');
  gleich('Widerspruch: Fachabweichung ohne Quote', [fachAbw.klasse.status, fachAbw.klasse.quote], ['unklar', null]);

  const fachUnklar = rechne(basis({
    personen: [person('A')],
    intervalle: [{ personId: 'A', von: '2026-11-02', bis: '2026-11-02' }],
    bloecke: [block('2026-11-02', '08:00', 1, '')],
    fenster: fenster('2026-11-02', '2026-11-02', 'Englisch'),
    heute: '2026-11-03'
  }));
  hatCode('Fach unklar: leeres Blockfach beim Fachfilter', fachUnklar.datenprobleme, 'fach_unklar');
  gleich('Fach unklar: keine Quote', [fachUnklar.klasse.status, fachUnklar.klasse.quote], ['unklar', null]);
}

// 13. Review-Fälle: Blockbasis, Listenform, Fachreihenfolge, widersprüchliche Personen-Termine, Scope.
{
  const blockTeil = rechne(basis({
    personen: [person('A')],
    intervalle: [{ personId: 'A', von: '2026-11-02', bis: '2026-11-02' }],
    bloecke: [block('2026-11-02', '08:00', 1)],
    fehlzeiten: [fehl('A', '2026-11-02', '08:00', 1, 'E')],
    heute: '2026-11-03',
    blockbasis: 'teilstand'
  }));
  hatCode('Blockbasis: Teilstand gemeldet', blockTeil.datenprobleme, 'blockbasis_teilstand');
  gleich('Blockbasis: Teilstand ergibt keine Quote', [blockTeil.personen[0].status, blockTeil.personen[0].quote, blockTeil.klasse.status, blockTeil.klasse.quote], ['unklar', null, 'unklar', null]);

  const blockUngueltig = rechne(basis({
    personen: [person('A')],
    intervalle: [{ personId: 'A', von: '2026-11-02', bis: '2026-11-02' }],
    bloecke: [block('2026-11-02', '08:00', 1)],
    heute: '2026-11-03',
    blockbasis: 'kaputt' as 'vollstaendig'
  }));
  hatCode('Blockbasis: ungültiger Wert gemeldet', blockUngueltig.datenprobleme, 'blockbasis_ungueltig');
  gleich('Blockbasis: ungültiger Wert ergibt keine Quote', [blockUngueltig.klasse.status, blockUngueltig.klasse.quote], ['unklar', null]);

  const listenKaputt = rechne(basis({
    personen: null as unknown as ZugehoerigkeitEingabe['personen'],
    intervalle: null as unknown as ZugehoerigkeitEingabe['intervalle'],
    bloecke: undefined as unknown as ZugehoerigkeitEingabe['bloecke'],
    fehlzeiten: null as unknown as ZugehoerigkeitEingabe['fehlzeiten'],
    feiertage: '2026-11-02' as unknown as string[],
    verspaetungen: {} as unknown as ZugehoerigkeitEingabe['verspaetungen']
  }));
  for (const code of ['personenliste_ungueltig', 'intervallliste_ungueltig', 'blockliste_ungueltig', 'fehlzeitenliste_ungueltig', 'feiertagsliste_ungueltig', 'verspaetungsliste_ungueltig']) {
    hatCode('Listenform: ' + code, listenKaputt.datenprobleme, code, 1);
  }
  gleich('Listenform: ungültige Listen ergeben keine Quote', [listenKaputt.klasse.status, listenKaputt.klasse.quote], ['unklar', null]);

  const fachKonfliktZwei = rechne(basis({
    personen: [person('A')],
    intervalle: [{ personId: 'A', von: '2026-11-02', bis: '2026-11-02' }],
    bloecke: [block('2026-11-02', '08:00', 1, 'Englisch'), block('2026-11-02', '08:00', 1, 'Mathematik')],
    fenster: fenster('2026-11-02', '2026-11-02', 'Englisch'),
    heute: '2026-11-03'
  }));
  hatCode('Fachfilter: Englisch/Mathematik-Konflikt wird vor dem Filter erkannt', fachKonfliktZwei.datenprobleme, 'block_widerspruch', 1);
  gleich('Fachfilter: Fachkonflikt ergibt keine Quote', [fachKonfliktZwei.klasse.status, fachKonfliktZwei.klasse.quote], ['unklar', null]);

  const fachlos = rechne(basis({
    personen: [person('A')],
    intervalle: [{ personId: 'A', von: '2026-11-02', bis: '2026-11-03' }],
    bloecke: [block('2026-11-02', '08:00', 1, 'Mathematik'), block('2026-11-03', '08:00', 1, 'Englisch')],
    fehlzeiten: [{ personId: 'A', datum: '2026-11-02', beginn: '08:00', stunden: 1, status: 'E' }],
    fenster: fenster('2026-11-02', '2026-11-03', 'Englisch'),
    heute: '2026-11-04'
  }));
  gleich('Fachfilter: fachlose Fehlzeit wird erst dem Mathematikblock zugeordnet und dann gefiltert', [fachlos.datenprobleme, fachlos.personen[0].personenstunden, fachlos.personen[0].fehlstunden, fachlos.personen[0].status, fachlos.personen[0].quote], [[], 1, 0, 'gueltig', 0]);

  const entgegengesetzt = (umgekehrt: boolean) => rechne(basis({
    personen: [person('A')],
    intervalle: [{ personId: 'A', von: '2026-11-02', bis: '2026-11-02' }],
    bloecke: [block('2026-11-02', '08:00', 2)],
    fehlzeiten: umgekehrt
      ? [fehl('A', '2026-11-02', '08:00', 1, 'UE'), fehl('A', '2026-11-02', '08:00', 2, 'E')]
      : [fehl('A', '2026-11-02', '08:00', 2, 'E'), fehl('A', '2026-11-02', '08:00', 1, 'UE')],
    heute: '2026-11-03'
  }));
  for (const [name, r] of [['Reihenfolge E2/UE1', entgegengesetzt(false)], ['Reihenfolge UE1/E2', entgegengesetzt(true)]] as const) {
    hatCode(name + ': Stundenabweichung', r.datenprobleme, 'fehlzeit_stunden_abweichung', 1);
    hatCode(name + ': Statuswiderspruch', r.datenprobleme, 'fehlzeit_widerspruch', 1);
    gleich(name + ': gesamter Personen-Termin unklar, keine 2 E-Stunden', [r.personen[0].fehlstunden, r.personen[0].eStunden, r.personen[0].status, r.personen[0].quote, r.klasse.quote], [0, 0, 'unklar', null, null]);
  }

  const fehlDatum = rechne(basis({
    personen: [person('A'), person('B')],
    intervalle: [
      { personId: 'A', von: '2026-11-02', bis: '2026-11-02' },
      { personId: 'B', von: '2026-11-02', bis: '2026-11-02' }
    ],
    bloecke: [block('2026-11-02', '08:00', 1)],
    fehlzeiten: [fehl('A', '2026-11-31', '08:00', 1, 'E')],
    heute: '2026-11-03'
  }));
  gleich('Ungültiges Fehlzeitdatum: nur A unklar, B bleibt gültig', fehlDatum.personen.map((p) => [p.personId, p.status, p.quote]), [['A', 'unklar', null], ['B', 'gueltig', 0]]);
  gleich('Ungültiges Fehlzeitdatum: Klassenquote bleibt unklar', [fehlDatum.klasse.status, fehlDatum.klasse.quote], ['unklar', null]);
  gleich('Ungültiges Fehlzeitdatum: Problem nur bei A', fehlDatum.datenprobleme.filter((p) => p.code === 'fehlzeit_ungueltig').map((p) => [p.personId, p.klassenweit ?? false]), [['A', false]]);

  const spaetDatum = rechne(basis({
    personen: [person('A'), person('B')],
    intervalle: [
      { personId: 'A', von: '2026-11-02', bis: '2026-11-02' },
      { personId: 'B', von: '2026-11-02', bis: '2026-11-02' }
    ],
    bloecke: [block('2026-11-02', '08:00', 1)],
    verspaetungen: [{ personId: 'A', datum: '2026-11-31', minuten: 5, fach: 'Englisch' }],
    heute: '2026-11-03'
  }));
  gleich('Ungültiges Verspätungsdatum: nur A unklar, B bleibt gültig', spaetDatum.personen.map((p) => [p.personId, p.status, p.quote]), [['A', 'unklar', null], ['B', 'gueltig', 0]]);
  gleich('Ungültiges Verspätungsdatum: Problem nur bei A', spaetDatum.datenprobleme.filter((p) => p.code === 'verspaetung_ungueltig').map((p) => [p.personId, p.klassenweit ?? false]), [['A', false]]);

  const fremdAusfall = rechne(basis({
    personen: [person('A')],
    intervalle: [{ personId: 'A', von: '2026-11-02', bis: '2026-11-03' }],
    bloecke: [block('2026-11-02', '08:00', 1, 'Englisch', { ausfall: true }), block('2026-11-03', '08:00', 1, 'Englisch')],
    fehlzeiten: [fehl('A', '2026-11-02', '08:00', 1, 'E', 'Mathematik')],
    fenster: fenster('2026-11-02', '2026-11-03', 'Englisch'),
    heute: '2026-11-04'
  }));
  gleich('Fachfremde Fehlzeit auf ausgefallenem Englischblock bleibt außerhalb der Auswertung', [fremdAusfall.datenprobleme, fremdAusfall.personen[0].personenstunden, fremdAusfall.personen[0].status, fremdAusfall.personen[0].quote], [[], 1, 'gueltig', 0]);

  const leeresBlockfach = rechne(basis({
    personen: [person('A')],
    intervalle: [{ personId: 'A', von: '2026-11-02', bis: '2026-11-02' }],
    bloecke: [block('2026-11-02', '08:00', 1, '')],
    fehlzeiten: [fehl('A', '2026-11-02', '08:00', 1, 'E', 'Englisch')],
    heute: '2026-11-03'
  }));
  gleich('Leeres Blockfach ohne Filter: Fehlzeit mit Fach ist kein Widerspruch', [leeresBlockfach.datenprobleme, leeresBlockfach.personen[0].personenstunden, leeresBlockfach.personen[0].fehlstunden, leeresBlockfach.personen[0].status, leeresBlockfach.personen[0].quote], [[], 1, 1, 'gueltig', 1]);

  const doppelteId = rechne(basis({
    personen: [person('A'), person('A'), person('B')],
    intervalle: [
      { personId: 'A', von: '2026-11-02', bis: '2026-11-02' },
      { personId: 'B', von: '2026-11-02', bis: '2026-11-02' }
    ],
    bloecke: [block('2026-11-02', '08:00', 1)],
    heute: '2026-11-03'
  }));
  hatCode('Doppelte Personen-ID: klassenweites Problem', doppelteId.datenprobleme, 'person_id_doppelt', 1);
  gleich('Doppelte Personen-ID: B sieht das klassenweite Problem', doppelteId.personen.find((p) => p.personId === 'B')?.datenprobleme.filter((p) => p.code === 'person_id_doppelt' && p.klassenweit).length, 1);
  gleich('Doppelte Personen-ID: beide Personen unklar', doppelteId.personen.map((p) => [p.personId, p.status, p.quote]), [['A', 'unklar', null], ['B', 'unklar', null]]);
}

// 14. Review-Fälle II: überlappende Blöcke, bestätigte Teilnahme, Ausfalltyp, Feiertagsfehlzeiten,
// Fach-Scope, ungültige Stundenzahl, Fehlzeitenfächer, Verspätungsminuten.
{
  const ueberlappt = rechne(basis({
    personen: [person('A')],
    intervalle: [{ personId: 'A', von: '2026-11-02', bis: '2026-11-02' }],
    bloecke: [block('2026-11-02', '08:00', 2), block('2026-11-02', '08:45', 1)],
    heute: '2026-11-03'
  }));
  hatCode('Überlappende Blöcke: Widerspruch', ueberlappt.datenprobleme, 'block_widerspruch', 1);
  gleich('Überlappende Blöcke: keine doppelt gezählte Basis und keine Quote', [ueberlappt.personen[0].personenstunden, ueberlappt.personen[0].status, ueberlappt.personen[0].quote, ueberlappt.klasse.quote], [0, 'unklar', null, null]);

  const aneinander = rechne(basis({
    personen: [person('A')],
    intervalle: [{ personId: 'A', von: '2026-11-02', bis: '2026-11-02' }],
    bloecke: [block('2026-11-02', '08:00', 2), block('2026-11-02', '09:30', 1)],
    heute: '2026-11-03'
  }));
  gleich('Aneinandergrenzende Blöcke: zulässig', aneinander.personen[0].personenstunden, 3);

  const ohneEnde = rechne(basis({
    personen: [person('A')],
    intervalle: [{ personId: 'A', von: '2026-11-02', bis: '2026-11-02' }],
    bloecke: [block('2026-11-02', '08:00', 1, 'Englisch', { ende: undefined as unknown as string })],
    heute: '2026-11-03'
  }));
  hatCode('Block ohne eindeutiges Ende: ungültig', ohneEnde.datenprobleme, 'block_ungueltig', 1);
  gleich('Block ohne eindeutiges Ende: keine Quote', [ohneEnde.klasse.status, ohneEnde.klasse.quote], ['unklar', null]);

  const teilung = rechne(basis({
    personen: [person('A'), person('B')],
    intervalle: [
      { personId: 'A', von: '2026-11-02', bis: '2026-11-02' },
      { personId: 'B', von: '2026-11-02', bis: '2026-11-02' }
    ],
    bloecke: [block('2026-11-02', '08:00', 1, 'Religion', { teilnehmer: ['A'] })],
    fehlzeiten: [fehl('A', '2026-11-02', '08:00', 1, 'E', 'Religion')],
    heute: '2026-11-03'
  }));
  const teilA = teilung.personen.find((p) => p.personId === 'A')!;
  const teilB = teilung.personen.find((p) => p.personId === 'B')!;
  gleich('Teilnahme je Block: nur A hat die Religionsstunde', [teilung.datenprobleme, teilA.personenstunden, teilA.fehlstunden, teilA.status, teilB.personenstunden, teilB.status], [[], 1, 1, 'gueltig', 0, 'leer']);
  gleich('Teilnahme je Block: Klassenquote 1/1', [teilung.klasse.personenstunden, teilung.klasse.fehlstunden, teilung.klasse.status, teilung.klasse.quote], [1, 1, 'gueltig', 1]);

  const ohneTeilnahmeBasis = basis({
    personen: [person('A')],
    intervalle: [{ personId: 'A', von: '2026-11-02', bis: '2026-11-02' }],
    bloecke: [block('2026-11-02', '08:00', 1)],
    heute: '2026-11-03'
  });
  const ohneTeilnahme = rechne({
    ...ohneTeilnahmeBasis,
    bloecke: [{ datum: '2026-11-02', beginn: '08:00', ende: '08:45', stunden: 1, fach: 'Englisch' }]
  } as unknown as ZugehoerigkeitEingabe);
  hatCode('Unbekannte Teilnahme: Datenproblem', ohneTeilnahme.datenprobleme, 'teilnahme_unklar', 1);
  gleich('Unbekannte Teilnahme: keine Quote', [ohneTeilnahme.personen[0].status, ohneTeilnahme.personen[0].quote, ohneTeilnahme.klasse.status, ohneTeilnahme.klasse.quote], ['unklar', null, 'unklar', null]);

  const unbekannterTeilnehmer = rechne(basis({
    personen: [person('A')],
    intervalle: [{ personId: 'A', von: '2026-11-02', bis: '2026-11-02' }],
    bloecke: [block('2026-11-02', '08:00', 1, 'Englisch', { teilnehmer: ['X'] })],
    heute: '2026-11-03'
  }));
  hatCode('Unbekannter Teilnehmer: Datenproblem', unbekannterTeilnehmer.datenprobleme, 'block_teilnehmer_unbekannt', 1);
  gleich('Unbekannter Teilnehmer: keine Quote', [unbekannterTeilnehmer.klasse.status, unbekannterTeilnehmer.klasse.quote], ['unklar', null]);

  const ausfallString = rechne(basis({
    personen: [person('A')],
    intervalle: [{ personId: 'A', von: '2026-11-02', bis: '2026-11-02' }],
    bloecke: [block('2026-11-02', '08:00', 1, 'Englisch', { ausfall: 'true' as unknown as boolean })],
    heute: '2026-11-03'
  }));
  hatCode('Ausfallwert als String: ungültig', ausfallString.datenprobleme, 'block_ungueltig', 1);
  gleich('Ausfallwert als String: nicht als gehaltener Block gezählt', [ausfallString.personen[0].personenstunden, ausfallString.personen[0].status, ausfallString.personen[0].quote], [0, 'unklar', null]);

  const feiertagFehl = rechne(basis({
    personen: [person('A')],
    intervalle: [{ personId: 'A', von: '2026-11-02', bis: '2026-11-03' }],
    bloecke: [block('2026-11-03', '08:00', 1)],
    fehlzeiten: [fehl('A', '2026-11-02', '08:00', 1, 'E')],
    feiertage: ['2026-11-02'],
    heute: '2026-11-04'
  }));
  gleich('Feiertagsfehlzeit: wird ignoriert und zählt nicht als Problem', [feiertagFehl.datenprobleme, feiertagFehl.personen[0].personenstunden, feiertagFehl.personen[0].fehlstunden, feiertagFehl.personen[0].status, feiertagFehl.personen[0].quote, feiertagFehl.bereinigt.fehlzeitenAnFeiertagIgnoriert], [[], 1, 0, 'gueltig', 0, 1]);

  const fachfremdPaar = rechne(basis({
    personen: [person('A')],
    intervalle: [{ personId: 'A', von: '2026-11-02', bis: '2026-11-03' }],
    bloecke: [block('2026-11-02', '08:00', 1, 'Mathematik'), block('2026-11-03', '08:00', 1, 'Englisch')],
    fehlzeiten: [fehl('A', '2026-11-02', '08:00', 1, 'E', 'Geschichte')],
    fenster: fenster('2026-11-02', '2026-11-03', 'Englisch'),
    heute: '2026-11-04'
  }));
  gleich('Fachfremdes Paar Mathematik/Geschichte: ignoriert bei Englischfilter', [fachfremdPaar.datenprobleme, fachfremdPaar.personen[0].personenstunden, fachfremdPaar.personen[0].status, fachfremdPaar.personen[0].quote], [[], 1, 'gueltig', 0]);

  const fachfremdStatus = rechne(basis({
    personen: [person('A')],
    intervalle: [{ personId: 'A', von: '2026-11-02', bis: '2026-11-03' }],
    bloecke: [block('2026-11-02', '08:00', 1, 'Mathematik'), block('2026-11-03', '08:00', 1, 'Englisch')],
    fehlzeiten: [{ personId: 'A', datum: '2026-11-02', beginn: '08:00', stunden: 1, status: 'kaputt', fach: 'Mathematik' } as unknown as ReturnType<typeof fehl>],
    fenster: fenster('2026-11-02', '2026-11-03', 'Englisch'),
    heute: '2026-11-04'
  }));
  gleich('Fachfremde Fehlzeit mit ungültigem Status: ignoriert vor der Statusprüfung', [fachfremdStatus.datenprobleme, fachfremdStatus.personen[0].status, fachfremdStatus.personen[0].quote], [[], 'gueltig', 0]);

  const bezugEnglisch = rechne(basis({
    personen: [person('A')],
    intervalle: [{ personId: 'A', von: '2026-11-02', bis: '2026-11-02' }],
    bloecke: [block('2026-11-02', '08:00', 1, 'Mathematik')],
    fehlzeiten: [fehl('A', '2026-11-02', '08:00', 1, 'E', 'Englisch')],
    fenster: fenster('2026-11-02', '2026-11-02', 'Englisch'),
    heute: '2026-11-03'
  }));
  hatCode('Abweichung mit Bezug zum gewählten Fach: wird gemeldet', bezugEnglisch.datenprobleme, 'fehlzeit_fach_abweichung', 1);
  gleich('Abweichung mit Bezug zum gewählten Fach: keine Quote', [bezugEnglisch.klasse.status, bezugEnglisch.klasse.quote], ['unklar', null]);

  const stundenNull = (umgekehrt: boolean) => rechne(basis({
    personen: [person('A')],
    intervalle: [{ personId: 'A', von: '2026-11-02', bis: '2026-11-02' }],
    bloecke: [block('2026-11-02', '08:00', 2)],
    fehlzeiten: umgekehrt
      ? [fehl('A', '2026-11-02', '08:00', 0, 'E'), fehl('A', '2026-11-02', '08:00', 2, 'E')]
      : [fehl('A', '2026-11-02', '08:00', 2, 'E'), fehl('A', '2026-11-02', '08:00', 0, 'E')],
    heute: '2026-11-03'
  }));
  for (const [name, r] of [['Stunden 2/0', stundenNull(false)], ['Stunden 0/2', stundenNull(true)]] as const) {
    hatCode(name + ': ungültige Stundenzahl', r.datenprobleme, 'fehlzeit_ungueltig', 1);
    gleich(name + ': gesamter Personen-Termin gesperrt', [r.personen[0].fehlstunden, r.personen[0].eStunden, r.personen[0].status, r.personen[0].quote, r.klasse.quote], [0, 0, 'unklar', null, null]);
  }

  const fachWiderspruch = (umgekehrt: boolean) => rechne(basis({
    personen: [person('A')],
    intervalle: [{ personId: 'A', von: '2026-11-02', bis: '2026-11-02' }],
    bloecke: [block('2026-11-02', '08:00', 1, '')],
    fehlzeiten: umgekehrt
      ? [fehl('A', '2026-11-02', '08:00', 1, 'E', 'Mathematik'), fehl('A', '2026-11-02', '08:00', 1, 'E', 'Englisch')]
      : [fehl('A', '2026-11-02', '08:00', 1, 'E', 'Englisch'), fehl('A', '2026-11-02', '08:00', 1, 'E', 'Mathematik')],
    heute: '2026-11-03'
  }));
  for (const [name, r] of [['Fach E/M', fachWiderspruch(false)], ['Fach M/E', fachWiderspruch(true)]] as const) {
    hatCode(name + ': Fehlzeitenfach-Widerspruch', r.datenprobleme, 'fehlzeit_widerspruch', 1);
    gleich(name + ': keine belegbaren Fehlstunden', [r.personen[0].fehlstunden, r.personen[0].eStunden, r.personen[0].status, r.personen[0].quote, r.klasse.quote], [0, 0, 'unklar', null, null]);
  }

  for (const wert of [null, '', [], true]) {
    const r = rechne(basis({
      personen: [person('A')],
      intervalle: [{ personId: 'A', von: '2026-11-02', bis: '2026-11-02' }],
      bloecke: [block('2026-11-02', '08:00', 1)],
      verspaetungen: [{ personId: 'A', datum: '2026-11-02', minuten: wert as unknown as number, fach: 'Englisch' }],
      heute: '2026-11-03'
    }));
    hatCode(`Verspätungsminuten ${JSON.stringify(wert)}: ungültig`, r.datenprobleme, 'verspaetung_ungueltig', 1);
    gleich(`Verspätungsminuten ${JSON.stringify(wert)}: nicht gezählt`, [r.personen[0].verspaetungen.anzahl, r.personen[0].verspaetungen.minuten, r.personen[0].status, r.personen[0].quote], [0, 0, 'unklar', null]);
  }
}

{
  const a = block('2026-11-02','08:00',1,'Englisch',{teilnehmer:['A']});
  const b = {...a,teilnehmer:['B']};
  for (const bloecke of [[a,b],[b,a]]) {
    const r = rechne(basis({bloecke}));
    hatCode('Widersprüchliche Teilnehmerlisten',r.datenprobleme,'block_widerspruch');
    gleich('Keine willkürliche Gruppe',r.klasse.quote,null);
  }
  const falsch = rechne(basis({bloecke:[{...a,stunden:true as unknown as number}]}));
  hatCode('Keine automatische Umwandlung von Stundenzahlen',falsch.datenprobleme,'block_ungueltig');
}
console.log(`zugehoerigkeit: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
