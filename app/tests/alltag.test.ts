// Prüft die Alltagshelfer (E163): fehlende Werte je Spalte, Grenze beim Eintragen, öfter gefehlt, „braucht
// Aufmerksamkeit“, Wochenrückblick und die Fehlzeitenquote ab Eintrittsdatum. Aufruf: npm test. Alle Namen erfunden.
import { fehlendInSpalte, fehltText, grenzWechsel, grenzText, fehlVerlauf, fehltMehr, fehltMehrText, wochenRueckblick, montagVon, rueckblickZeit } from '../src/lib/alltag.ts';
import { brauchtAufmerksamkeit, hinweise } from '../src/lib/auswertung.ts';
import { fehlzeitenVon } from '../src/lib/hilfen.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

// ---------- P11: fehlende Werte ----------
const k: any = {
  id: 'k', profil: 'FOS', schueler: ['a', 'b', 'c', 'd'],
  leistungen: [
    { id: 't1', name: 'Test 1', gruppe: 'sl', art: 'Test', gewicht: 1, datum: '2026-11-25' },
    { id: 't2', name: 'Test 2', gruppe: 'sl', art: 'Test', gewicht: 1, datum: '2026-12-10' }
  ],
  zellen: { 't1:a': { wert: 10 }, 't1:b': { status: 'E' }, 't1:c': { stern: 'knapp' } },
  gewichte: { klausuren: 0.5, sonstige: 0.5, mitarbeit: 0.6, sl: 0.4 }, endnoten: {}
};
gleich('angefangene Spalte: c (nur Vorbehalt) und d fehlen', fehlendInSpalte(k, k.leistungen[0], k.schueler), ['c', 'd']);
gleich('wer am Tag fehlte, zählt nicht', fehlendInSpalte(k, k.leistungen[0], k.schueler, [{ kursId: 'k', schuelerId: 'd', datum: '2026-11-25' } as any]), ['c']);
gleich('doch anwesend (E223): fehlt trotz Fehlzeit', fehlendInSpalte({ ...k, zellen: { ...k.zellen, [`${k.leistungen[0].id}:d`]: { anwesend: true } } }, k.leistungen[0], k.schueler, [{ kursId: 'k', schuelerId: 'd', datum: '2026-11-25' } as any]), ['c', 'd']);
gleich('leere Spalte meldet nichts', fehlendInSpalte(k, k.leistungen[1], k.schueler), []);
gleich('Texte', [fehltText(0), fehltText(1), fehltText(3)], ['', '1 fehlt', '3 fehlen']);

// ---------- P11: Grenze ----------
gleich('FOS 6 → 4: unter', grenzWechsel('FOS', 6, 4), 'unter');
gleich('FOS 4 → 5: drüber', grenzWechsel('FOS', 4, 5), 'drueber');
gleich('FOS 8 → 6: nichts', grenzWechsel('FOS', 8, 6), null);
gleich('FOS erste Note 3: unter', grenzWechsel('FOS', null, 3), 'unter');
gleich('FOS erste Note 9: nichts', grenzWechsel('FOS', null, 9), null);
gleich('FOS geleert: nichts', grenzWechsel('FOS', 4, null), null);
gleich('OSZ 4 → 5: unter', grenzWechsel('OSZ', 4, 5), 'unter');
gleich('OSZ 5 → 4: drüber', grenzWechsel('OSZ', 5, 4), 'drueber');
gleich('Text FOS', grenzText('FOS', 'Anna M.', 4, 'unter'), 'Damit liegt Anna M. bei 4 NP, unter der Grenze');
gleich('Text OSZ', grenzText('OSZ', 'Ben K.', 4, 'drueber'), 'Damit liegt Ben K. mit Note 4 wieder über der Grenze');

// ---------- F6: öfter gefehlt ----------
const fz = (sid: string, datum: string, stunden: number, quelle?: 'untis') => ({ id: sid + datum + (quelle ?? ''), kursId: 'k', schuelerId: sid, datum, stunden, status: 'E', ...(quelle ? { quelle } : {}) });
const fd: any = { fehlzeiten: [
  fz('a', '2026-11-30', 2), fz('a', '2026-11-23', 2), fz('a', '2026-11-16', 2), fz('a', '2026-10-20', 2),
  fz('b', '2026-11-30', 2), fz('b', '2026-11-30', 2, 'untis'), fz('b', '2026-10-15', 4),
  fz('c', '2026-11-25', 2), fz('c', '2026-11-26', 2), fz('c', '2026-10-21', 2), fz('c', '2026-10-28', 2), fz('c', '2026-10-30', 1)
] };
gleich('a: 6 in 4 Wochen, davor 2', fehlVerlauf(fd, 'k', 'a', '2026-11-30'), { jetzt: 6, davor: 2 });
gleich('a fehlt öfter', fehltMehr(fehlVerlauf(fd, 'k', 'a', '2026-11-30')), true);
gleich('b: WebUntis zählt nicht doppelt, davor mehr', [fehlVerlauf(fd, 'k', 'b', '2026-11-30'), fehltMehr(fehlVerlauf(fd, 'k', 'b', '2026-11-30'))], [{ jetzt: 2, davor: 4 }, false]);
gleich('c: 4 gegen 5, nicht öfter', fehltMehr(fehlVerlauf(fd, 'k', 'c', '2026-11-30')), false);
gleich('Text', fehltMehrText({ jetzt: 6, davor: 2 }), 'zuletzt öfter gefehlt: 6 Std. in 4 Wochen, davor 2');

// „braucht Aufmerksamkeit“: Note fällt und fehlt öfter
const ka: any = {
  id: 'k', profil: 'FOS', schueler: ['a', 'e'], stundenGehalten: 40,
  leistungen: [
    { id: 'k1', name: 'Klausur 1', gruppe: 'klausuren', art: 'Klausur', gewicht: 1, datum: '2026-09-20' },
    { id: 's1', name: 'Test 1', gruppe: 'sl', art: 'Test', gewicht: 1, datum: '2026-10-10' },
    { id: 's2', name: 'Test 2', gruppe: 'sl', art: 'Test', gewicht: 1, datum: '2026-11-20' }
  ],
  zellen: { 'k1:a': { wert: 11 }, 's1:a': { wert: 10 }, 's2:a': { wert: 5 }, 'k1:e': { wert: 11 }, 's1:e': { wert: 10 }, 's2:e': { wert: 5 } },
  gewichte: { klausuren: 0.5, sonstige: 0.5, mitarbeit: 0.6, sl: 0.4 }, endnoten: {}
};
const da: any = { kurse: [ka], mitarbeit: [], verspaetungen: [], fehlzeiten: fd.fehlzeiten, schueler: [], einstellungen: { untis: { halbjahrVon: '2026-08-24', halbjahrBis: '2027-01-29' } } };
const h = hinweise(da, ka, ka.schueler, '2026-11-30');
gleich('a hat Abfall und fehlt öfter', h.filter((x) => x.sid === 'a').map((x) => x.art).sort(), ['abfall', 'fehltMehr', 'fehlzeiten', 'grenze']);
const auf = brauchtAufmerksamkeit(h);
gleich('nur a braucht Aufmerksamkeit (e fehlt nicht öfter)', auf.map((x) => [x.sid, x.note.map((n) => n.art), x.fehlt.art]), [['a', ['abfall', 'grenze'], 'fehltMehr']]);

// ---------- PB11: Wochenrückblick ----------
gleich('Montag', [montagVon('2026-11-30'), montagVon('2026-12-06'), montagVon('2026-12-03')], ['2026-11-30', '2026-11-30', '2026-11-30']);
const wd: any = {
  kurse: [
    { id: 'w1', archiviert: false, schueler: ['a', 'b', 'c'], zellen: { 'x:a': { wert: 9 } }, lernstoff: { '2026-12-01': { text: '', hausaufgabe: '', stand: 'Aufgabe 3' }, '2026-11-27': { text: '', hausaufgabe: '', stand: 'alt' } },
      leistungen: [{ id: 'x', name: 'Vokabeltest', gruppe: 'sl', datum: '2026-12-02' }, { id: 'y', name: 'Referat', gruppe: 'sl', datum: '2026-12-04' }, { id: 'm', name: 'Dez', gruppe: 'mitarbeit', monat: '2026-12' }] },
    { id: 'w2', schueler: ['d'], zellen: {}, lernstoff: {}, leistungen: [] },
    { id: 'w3', archiviert: true, schueler: ['e'], zellen: {}, lernstoff: {}, leistungen: [] }
  ],
  mitarbeit: [
    { kursId: 'w1', schuelerId: 'a', zeit: '2026-12-01T09:00:00' }, { kursId: 'w1', schuelerId: 'a', zeit: '2026-12-02T09:00:00' },
    { kursId: 'w1', schuelerId: 'b', zeit: '2026-11-27T09:00:00' }, { kursId: 'w3', schuelerId: 'e', zeit: '2026-12-01T09:00:00' }
  ],
  fehlzeiten: [{ kursId: 'w1', schuelerId: 'c', datum: '2026-12-02', stunden: 2 }, { kursId: 'w2', schuelerId: 'd', datum: '2026-12-01', stunden: 2, quelle: 'untis' }],
  verspaetungen: [{ kursId: 'w2', schuelerId: 'd', datum: '2026-12-03', minuten: 5 }]
};
const w = wochenRueckblick(wd, '2026-12-03');
gleich('Woche Mo bis So', [w.von, w.bis], ['2026-11-30', '2026-12-06']);
gleich('erfasst (WebUntis-Fehlzeiten nicht)', [w.muendlich, w.fehlt, w.spaet, w.staende], [3, 1, 1, 1]);
gleich('Klassen ohne archivierte', w.klassen.map((x) => x.kursId), ['w1', 'w2']);
gleich('w1: b und c ohne mündlich', w.klassen[0].ohneMuendlich, ['b', 'c']);
gleich('w1: Vokabeltest 1 fehlt (c fehlte), Referat noch nicht dran', w.klassen[0].leistungen, [{ id: 'x', name: 'Vokabeltest', fehlen: 1 }]);
gleich('w2: ohne mündliche Bewertung keine Liste', w.klassen[1].ohneMuendlich, []);
gleich('Rückblick Fr bis So', [1, 4, 5, 6, 0].map((t) => rueckblickZeit(new Date(2026, 10, 29 + t))), [false, false, true, true, true]);

// ---------- F14: Quote ab Eintrittsdatum ----------
function termine(von: string, bis: string, wochentag: number) {
  const out: string[] = [];
  for (let t = new Date(von + 'T12:00'); t <= new Date(bis + 'T12:00'); t.setDate(t.getDate() + 1)) if (t.getDay() === wochentag) out.push(`${t.toISOString().slice(0, 10)}|08:00|09:30`);
  return out;
}
const kf: any = { id: 'f', stundenGehalten: 0, untisStunden: termine('2026-08-24', '2027-01-29', 3), eintritt: { neu: '2026-11-02' } };
const df: any = { kurse: [kf], fehlzeiten: [
  { kursId: 'f', schuelerId: 'alt', datum: '2026-11-11', stunden: 2, status: 'E', quelle: 'untis' },
  { kursId: 'f', schuelerId: 'neu', datum: '2026-11-11', stunden: 2, status: 'E', quelle: 'untis' }
], einstellungen: { untis: { halbjahrVon: '2026-08-24', halbjahrBis: '2027-01-29', ausfaelle: [] } } };
const jetzt = new Date('2026-11-28T10:00');
const qa = fehlzeitenVon(df, 'f', 'alt', jetzt), qn = fehlzeitenVon(df, 'f', 'neu', jetzt);
gleich('ohne Eintritt: 14 Mittwoche bis 25.11. = 28 Std.', [qa.basis.gehalten, qa.ab], [28, undefined]);
gleich('mit Eintritt 02.11.: 4 Mittwoche = 8 Std., Quote 25 %', [qn.basis.gehalten, qn.quote, qn.ab], [8, 0.25, '2026-11-02']);
gleich('mit Eintritt: geplant nur ab da', qn.basis.geplant, 2 * 13);
kf.eintritt.neu = '2026-06-01';
gleich('Eintritt vor dem Halbjahr: zählt nicht', fehlzeitenVon(df, 'f', 'neu', jetzt).basis.gehalten, 28);

console.log(`alltag: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
