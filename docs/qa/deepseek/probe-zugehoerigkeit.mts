// QA-1 DeepSeek: Zeitliche Zugehörigkeit und Personenstunden (reiner Rechenkern, handgerechnete Fälle).
// Aufruf: TZ=Europe/Berlin node --experimental-strip-types docs/qa/deepseek/probe-zugehoerigkeit.mts
import { pruefer } from './qa.ts';
import { berechneZugehoerigkeit, type ZugehoerigkeitEingabe } from '../../../app/src/lib/zugehoerigkeit.ts';

const p = pruefer('Zugehoerigkeit');
const personen = [{ id: 'p1' }, { id: 'p2' }];
const voll = { von: '2026-11-02', bis: '2026-11-30' };
const block = (datum: string, beginn: string, ende: string, stunden: number, fach: string, teilnehmer = ['p1', 'p2']) =>
  ({ datum, beginn, ende, stunden, fach, teilnehmer });
function fall(over: Partial<ZugehoerigkeitEingabe> = {}): ZugehoerigkeitEingabe {
  return {
    klasse: { id: 'K1', name: 'FOS 26-1' }, personen,
    intervalle: [{ personId: 'p1', ...voll }],
    bloecke: [block('2026-11-02', '08:00', '09:30', 2, 'Englisch')],
    fehlzeiten: [], verspaetungen: [],
    fenster: { von: '2026-11-02', bis: '2026-11-09' }, heute: '2026-11-10',
    erfassung: 'vollstaendig', blockbasis: 'vollstaendig', ...over
  };
}
function tiefFriere<T>(x: T): T {
  if (x && typeof x === 'object') { for (const v of Object.values(x as any)) tiefFriere(v); Object.freeze(x); }
  return x;
}
// Handbeispiel: p1 volle Zeit, p2 mit Lücke am 05.11. und Wiedereintritt
const inter = [
  { personId: 'p1', von: '2026-11-02', bis: '2026-11-30' },
  { personId: 'p2', von: '2026-11-02', bis: '2026-11-04' },
  { personId: 'p2', von: '2026-11-06', bis: '2026-11-30' }
];
const bloeckeHand = [
  block('2026-11-02', '08:00', '09:30', 2, 'Englisch'),
  block('2026-11-03', '08:00', '08:45', 1, 'Englisch'),
  block('2026-11-04', '08:00', '09:30', 2, 'Englisch'),
  block('2026-11-05', '08:00', '09:30', 2, 'Englisch', ['p1']), // Lücke p2, p2 nicht Teilnehmer
  block('2026-11-06', '08:00', '08:45', 1, 'Englisch'),
  block('2026-11-09', '08:00', '08:45', 1, 'Englisch')
];
const fehlHand = [
  { personId: 'p1', datum: '2026-11-02', beginn: '08:00', stunden: 2, status: 'E' as const, fach: 'Englisch' },
  { personId: 'p1', datum: '2026-11-05', beginn: '08:00', stunden: 2, status: 'E' as const, fach: 'Englisch' },
  { personId: 'p2', datum: '2026-11-02', beginn: '08:00', stunden: 2, status: 'offen' as const, fach: 'Englisch' }
];
const rHand = berechneZugehoerigkeit(fall({ intervalle: inter, bloecke: bloeckeHand, fehlzeiten: fehlHand }));
const p1 = rHand.personen.find((x) => x.personId === 'p1')!;
const p2 = rHand.personen.find((x) => x.personId === 'p2')!;
p.gleich('Handbeispiel: Personenstunden Eintritt/Lücke/Wiedereintritt', [p1.personenstunden, p2.personenstunden, p1.fehlstunden, p2.fehlstunden], [9, 7, 4, 2]);
p.gleich('Handbeispiel: Einzelquoten und gewichtete Klassenquote', [p1.quote, p2.quote, rHand.klasse.quote, rHand.klasse.personenstunden, rHand.klasse.fehlstunden], [4 / 9, 2 / 7, 6 / 16, 16, 6]);
p.gleich('Handbeispiel: Status gueltig und keine Probleme', [rHand.klasse.status, rHand.datenprobleme.length, rHand.klasse.quote], ['gueltig', 0, 0.375]);
p.gleich('Personenstunden zählen nur bestätigte Teilnehmer', (() => {
  const r = berechneZugehoerigkeit(fall({ intervalle: [{ personId: 'p1', ...voll }, { personId: 'p2', ...voll }], bloecke: [block('2026-11-02', '08:00', '09:30', 2, 'Englisch', ['p1'])] }));
  return [r.personen.find((x) => x.personId === 'p1')!.personenstunden, r.personen.find((x) => x.personId === 'p2')!.personenstunden];
})(), [2, 0]);

// Lücke mit Block am fehlenden Tag für p2: Block zählt für p2 nicht, kein Fehler ohne Fehlzeit
const rGapBlock = berechneZugehoerigkeit(fall({
  intervalle: inter,
  bloecke: [...bloeckeHand.slice(0, 4), block('2026-11-06', '08:00', '08:45', 1, 'Englisch'), block('2026-11-09', '08:00', '08:45', 1, 'Englisch')],
  fehlzeiten: []
}));
p.gleich('Block in der Lücke zählt nicht für p2', [rGapBlock.personen.find((x) => x.personId === 'p2')!.personenstunden, rGapBlock.personen.find((x) => x.personId === 'p2')!.status], [7, 'gueltig']);

// Feiertag
const rFeiertag = berechneZugehoerigkeit(fall({
  intervalle: inter.map((i) => i.personId === 'p1' ? i : { ...i, von: '2026-11-02', bis: '2026-11-30' }),
  bloecke: bloeckeHand, fehlzeiten: [{ personId: 'p1', datum: '2026-11-04', beginn: '08:00', stunden: 2, status: 'E', fach: 'Englisch' }],
  feiertage: ['2026-11-04']
}));
p.gleich('Feiertag: Block und Fehlzeit ignoriert, kein Problem', [rFeiertag.bereinigt.feiertageIgnoriert, rFeiertag.bereinigt.fehlzeitenAnFeiertagIgnoriert, rFeiertag.personen.find((x) => x.personId === 'p1')!.personenstunden, rFeiertag.datenprobleme.length], [1, 1, 7, 0]);

// Dubletten und Widersprüche
const rDup = berechneZugehoerigkeit(fall({
  intervalle: [{ personId: 'p1', ...voll }],
  bloecke: [block('2026-11-02', '08:00', '09:30', 2, 'Englisch', ['p1']), block('2026-11-02', '08:00', '09:30', 2, 'Englisch', ['p1'])],
  fehlzeiten: [
    { personId: 'p1', datum: '2026-11-02', beginn: '08:00', stunden: 2, status: 'E', fach: 'Englisch' },
    { personId: 'p1', datum: '2026-11-02', beginn: '08:00', stunden: 2, status: 'E', fach: 'Englisch' }
  ]
}));
p.gleich('Gleiche Dubletten: Block und Fehlzeit einmal gezählt', [rDup.bereinigt.dublettenBloecke, rDup.bereinigt.dublettenFehlzeiten, rDup.personen[0].personenstunden, rDup.personen[0].fehlstunden, rDup.personen[0].status], [1, 1, 2, 2, 'gueltig']);
for (const reihenfolge of [['E', 'UE'], ['UE', 'E']] as const) {
  const r = berechneZugehoerigkeit(fall({
    intervalle: [{ personId: 'p1', ...voll }],
    bloecke: [block('2026-11-02', '08:00', '09:30', 2, 'Englisch', ['p1'])],
    fehlzeiten: reihenfolge.map((status) => ({ personId: 'p1', datum: '2026-11-02', beginn: '08:00', stunden: 2, status, fach: 'Englisch' }))
  }));
  p.gleich(`Widersprüchliche Fehlzeit (${reihenfolge.join('/')}): Termin blockiert`, [r.personen[0].status, r.personen[0].quote, r.datenprobleme.some((x) => x.code === 'fehlzeit_widerspruch'), r.personen[0].fehlstunden], ['unklar', null, true, 0]);
}
const rAbfall = berechneZugehoerigkeit(fall({
  intervalle: [{ personId: 'p1', ...voll }],
  bloecke: [{ ...block('2026-11-02', '08:00', '09:30', 2, 'Englisch', ['p1']), ausfall: true }],
  fehlzeiten: [{ personId: 'p1', datum: '2026-11-02', beginn: '08:00', stunden: 2, status: 'E', fach: 'Englisch' }]
}));
p.gleich('Fehlzeit auf Ausfall wird gemeldet', [rAbfall.datenprobleme.some((x) => x.code === 'fehlzeit_auf_ausfall'), rAbfall.personen[0].personenstunden, rAbfall.personen[0].fehlstunden], [true, 0, 0]);

// Fehlzeit außerhalb Intervall blockiert nur die Person, nicht die andere
const rAusser = berechneZugehoerigkeit(fall({
  intervalle: [{ personId: 'p1', ...voll }, { personId: 'p2', von: '2026-11-02', bis: '2026-11-03' }],
  bloecke: [block('2026-11-02', '08:00', '09:30', 2, 'Englisch'), block('2026-11-05', '08:00', '09:30', 2, 'Englisch')],
  fehlzeiten: [
    { personId: 'p1', datum: '2026-11-02', beginn: '08:00', stunden: 2, status: 'E', fach: 'Englisch' },
    { personId: 'p2', datum: '2026-11-05', beginn: '08:00', stunden: 2, status: 'E', fach: 'Englisch' }
  ]
}));
p.gleich('Fehlzeit außerhalb Intervall: p1 gültig, p2 unklar, Klasse unklar', [
  rAusser.personen.find((x) => x.personId === 'p1')?.status, rAusser.personen.find((x) => x.personId === 'p1')?.quote,
  rAusser.personen.find((x) => x.personId === 'p2')?.status, rAusser.personen.find((x) => x.personId === 'p2')?.quote, rAusser.klasse.status
], ['gueltig', 0.5, 'unklar', null, 'unklar']);

// Fehlende Zugehörigkeit wird nicht aus erstem Auftreten abgeleitet
const rLuecke = berechneZugehoerigkeit(fall({
  intervalle: [{ personId: 'p1', ...voll }],
  bloecke: [block('2026-11-02', '08:00', '09:30', 2, 'Englisch', ['p1', 'p2'])],
  fehlzeiten: []
}));
p.gleich('Person ohne bestätigtes Intervall: Lücke, nicht "nie da"', [
  rLuecke.personen.find((x) => x.personId === 'p2')?.status, rLuecke.personen.find((x) => x.personId === 'p2')?.quote,
  rLuecke.datenprobleme.some((x) => x.code === 'zugehoerigkeit_luecke' && x.personId === 'p2'),
  rLuecke.personen.find((x) => x.personId === 'p1')?.status, rLuecke.klasse.status
], ['unklar', null, true, 'gueltig', 'unklar']);

// Teilstand und fehlende Listen: Zähler bleiben, Quote null
const rTeil = berechneZugehoerigkeit(fall({ erfassung: 'teilstand', bloecke: bloeckeHand, intervalle: [{ personId: 'p1', ...voll }] }));
p.gleich('Teilstand: Quote null, Status unklar, Zähler sichtbar', [rTeil.klasse.status, rTeil.klasse.quote, rTeil.personen[0].personenstunden, rTeil.klasse.personenstunden], ['unklar', null, 9, 9]);
const rFalsch = berechneZugehoerigkeit(fall({ bloecke: 'keine Liste' as any, intervalle: [{ personId: 'p1', ...voll }] }));
p.gleich('Falsch geformte Blockliste ist ein Datenproblem, keine leere Liste', [rFalsch.datenprobleme.some((x) => x.code === 'blockliste_ungueltig'), rFalsch.klasse.status, rFalsch.klasse.quote], [true, 'unklar', null]);

// Fachfilter
const rFach = berechneZugehoerigkeit(fall({
  personen: [{ id: 'p1' }],
  intervalle: [{ personId: 'p1', ...voll }],
  bloecke: [block('2026-11-02', '08:00', '09:30', 2, 'Englisch', ['p1']), block('2026-11-02', '10:00', '11:30', 2, 'Mathematik', ['p1']), block('2026-11-03', '08:00', '08:45', 1, 'Mathematik', ['p1'])],
  fehlzeiten: [
    { personId: 'p1', datum: '2026-11-02', beginn: '08:00', stunden: 2, status: 'E', fach: 'Englisch' },
    { personId: 'p1', datum: '2026-11-03', beginn: '08:00', stunden: 1, status: 'E', fach: 'Mathematik' }
  ],
  fenster: { von: '2026-11-02', bis: '2026-11-09', fach: 'mathematik' }
}));
p.gleich('Fachfilter: nur Mathematik zählt, Englisch-Fehlzeit bleibt außen', [rFach.personen[0].personenstunden, rFach.personen[0].fehlstunden, rFach.personen[0].quote, rFach.datenprobleme.length], [3, 1, 1 / 3, 0]);
const rFachUnklar = berechneZugehoerigkeit(fall({
  intervalle: [{ personId: 'p1', ...voll }], bloecke: [{ datum: '2026-11-02', beginn: '08:00', ende: '09:30', stunden: 2, teilnehmer: ['p1'] }],
  fenster: { von: '2026-11-02', bis: '2026-11-09', fach: 'Englisch' }
}));
p.gleich('Fachfilter: Block ohne Fach ergibt fach_unklar', rFachUnklar.datenprobleme.some((x) => x.code === 'fach_unklar'), true);

// Heute und Zukunft bleiben außen vor
const rHeute = berechneZugehoerigkeit(fall({
  intervalle: [{ personId: 'p1', ...voll }],
  bloecke: [block('2026-11-02', '08:00', '09:30', 2, 'Englisch', ['p1']), block('2026-11-09', '08:00', '09:30', 2, 'Englisch', ['p1']), block('2026-11-10', '08:00', '09:30', 2, 'Englisch', ['p1'])],
  fenster: { von: '2026-11-02', bis: '2026-11-10' }, heute: '2026-11-10'
}));
p.gleich('Heute und Zukunft zählen nicht (wirksam bis gestern)', [rHeute.fenster.wirksam?.bis, rHeute.personen[0].personenstunden, rHeute.bereinigt.bloeckeAusserhalbFenster], ['2026-11-09', 4, 1]);

// Monatswechsel, Schaltjahr, Sommerzeit
const rZeit = berechneZugehoerigkeit(fall({
  intervalle: [{ personId: 'p1', von: '2026-10-20', bis: '2027-04-30' }],
  personen: [{ id: 'p1' }],
  bloecke: [
    block('2026-10-25', '08:00', '08:45', 1, 'E', ['p1']), // Ende Sommerzeit
    block('2026-11-01', '08:00', '08:45', 1, 'E', ['p1']), // Monatswechsel
    block('2027-03-28', '08:00', '08:45', 1, 'E', ['p1']) // Beginn Sommerzeit
  ],
  fenster: { von: '2026-10-20', bis: '2027-04-10' }, heute: '2027-04-10'
}));
p.gleich('Monatswechsel und Sommerzeit: drei Tage zählen normal', [rZeit.personen[0].personenstunden, rZeit.personen[0].status, rZeit.klasse.status], [3, 'gueltig', 'gueltig']);
const rSchalt = berechneZugehoerigkeit(fall({
  intervalle: [{ personId: 'p1', von: '2028-02-28', bis: '2028-03-01' }, { personId: 'p2', von: '2028-02-28', bis: '2028-03-01' }],
  bloecke: [block('2028-02-29', '08:00', '08:45', 1, 'E', ['p1'])],
  fenster: { von: '2028-02-28', bis: '2028-03-01' }, heute: '2028-03-01'
}));
p.gleich('Schaltjahr: 29.02.2028 gültig', [rSchalt.personen[0].personenstunden, rSchalt.datenprobleme.length], [1, 0]);
const rKeinSchalt = berechneZugehoerigkeit(fall({
  intervalle: [{ personId: 'p1', ...voll }], bloecke: [block('2027-02-29', '08:00', '08:45', 1, 'E', ['p1'])],
  fenster: { von: '2027-02-01', bis: '2027-03-01' }, heute: '2027-03-01'
}));
p.gleich('Ungültiger 29.02.2027 wird als Blockproblem erkannt', rKeinSchalt.datenprobleme.some((x) => x.code === 'block_ungueltig'), true);

// Verspätungen: ungültige Minuten werden nicht zu 0 oder 1
const rSpaet = berechneZugehoerigkeit(fall({
  intervalle: [{ personId: 'p1', ...voll }], bloecke: [block('2026-11-02', '08:00', '09:30', 2, 'Englisch', ['p1'])],
  fehlzeiten: [], verspaetungen: [
    { personId: 'p1', datum: '2026-11-02', minuten: 12, fach: 'Englisch' },
    { personId: 'p1', datum: '2026-11-02', minuten: null as any, fach: 'Englisch' },
    { personId: 'p1', datum: '2026-11-02', minuten: '' as any, fach: 'Englisch' },
    { personId: 'p1', datum: '2026-11-02', minuten: [] as any, fach: 'Englisch' },
    { personId: 'p1', datum: '2026-11-02', minuten: true as any, fach: 'Englisch' }
  ], fenster: { von: '2026-11-02', bis: '2026-11-09', fach: 'Englisch' }
}));
p.gleich('Verspätung: nur endliche Minuten zählen, ungültige werden gemeldet', [rSpaet.personen[0].verspaetungen, rSpaet.datenprobleme.filter((x) => x.code === 'verspaetung_ungueltig').length, rSpaet.personen[0].personenstunden, rSpaet.personen[0].fehlstunden], [{ anzahl: 1, minuten: 12 }, 4, 2, 0]);

// Eingabe unverändert
const eingabe = tiefFriere(fall({ intervalle: inter, bloecke: bloeckeHand, fehlzeiten: fehlHand }));
const vorher = JSON.stringify(eingabe);
berechneZugehoerigkeit(eingabe);
p.gleich('Eingabe wird nicht verändert', JSON.stringify(eingabe) === vorher, true);
p.ende();
