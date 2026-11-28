// Prüft Ferien und Feiertage Berlin (E129). Aufruf: npm test
import { ostern, feiertageBerlin, freiBerlin, ausOpenHolidays, abrufFaellig, abrufFenster, FERIEN_BERLIN, EINGEBAUT_BIS } from '../src/lib/ferien.ts';
import { isoDatum } from '../src/lib/hilfen.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

gleich('Ostern 2026', isoDatum(ostern(2026)), '2026-04-05');
gleich('Ostern 2027', isoDatum(ostern(2027)), '2027-03-28');
gleich('Ostern 2030', isoDatum(ostern(2030)), '2030-04-21');
gleich('Ostern 2038', isoDatum(ostern(2038)), '2038-04-25');
const f27 = feiertageBerlin(2027);
gleich('Feiertage 2027 Anzahl', f27.length, 10);
gleich('Karfreitag 2027', f27.find((f) => f.name === 'Karfreitag')?.von, '2027-03-26');
gleich('Himmelfahrt 2027', f27.find((f) => f.name === 'Christi Himmelfahrt')?.von, '2027-05-06');
gleich('Pfingstmontag 2027', f27.find((f) => f.name === 'Pfingstmontag')?.von, '2027-05-17');
gleich('Frauentag erst ab 2019', feiertageBerlin(2018).some((f) => f.name.includes('Frauentag')), false);

// Eingebauter Stand: sortiert, gültig, reicht bis Sommer 2030
gleich('eingebaut gültig', FERIEN_BERLIN.every((f) => f.von <= f.bis), true);
gleich('eingebaut bis', FERIEN_BERLIN[FERIEN_BERLIN.length - 1].bis, EINGEBAUT_BIS);

// Ohne Abruf: eingebaut + Feiertage; Feiertage in Ferien fallen weg (Karfreitag 2027 liegt in den Osterferien)
const l = freiBerlin('2026-08-01', '2027-07-31');
gleich('Herbstferien drin', l.some((f) => f.name === 'Herbstferien' && f.von === '2026-10-19'), true);
gleich('Karfreitag in Ferien weg', l.some((f) => f.name === 'Karfreitag'), false);
gleich('Frauentag drin', l.some((f) => f.name === 'Internationaler Frauentag' && f.von === '2027-03-08'), true);
gleich('Weihnachten in Ferien weg', l.some((f) => f.name === '1. Weihnachtstag'), false);

// Abruf ersetzt den eingebauten Stand im Zeitraum, außerhalb bleibt er
const roh = [
  { id: 'x', startDate: '2026-10-19', endDate: '2026-10-30', type: 'School', name: [{ language: 'DE', text: 'Herbstferien' }] },
  { id: 'y', startDate: '2026-12-21', endDate: '2027-01-02', name: [{ language: 'EN', text: 'Christmas' }, { language: 'DE', text: 'Weihnachtsferien' }] },
  { startDate: 'kaputt', endDate: '2027-01-02' }
];
const geholt = ausOpenHolidays(roh);
gleich('Antwort gelesen', geholt, [{ name: 'Herbstferien', von: '2026-10-19', bis: '2026-10-30' }, { name: 'Weihnachtsferien', von: '2026-12-21', bis: '2027-01-02' }]);
gleich('keine Liste', ausOpenHolidays({ fehler: 1 }), []);
const abruf = { liste: geholt, von: '2026-08-01', bis: '2027-01-31', abgerufen: '2026-11-28T10:00:00Z' };
const m = freiBerlin('2026-08-01', '2027-07-31', abruf);
gleich('Abruf gilt', m.filter((f) => f.name === 'Weihnachtsferien').map((f) => f.von), ['2026-12-21']);
gleich('eingebaut außerhalb', m.some((f) => f.name === 'Osterferien' && f.von === '2027-03-22'), true);
gleich('Sommerferien davor eingebaut', freiBerlin('2026-08-01', '2026-08-10', abruf).some((f) => f.name === 'Sommerferien'), true);

// WebUntis ergänzt nur freie Tage, die noch nicht vorkommen
const u = freiBerlin('2026-08-01', '2027-07-31', undefined, [{ name: 'Herbstferien', von: '2026-10-20', bis: '2026-10-21' }, { name: 'Studientag', von: '2026-11-20', bis: '2026-11-20' }]);
gleich('WebUntis-Zusatz', u.filter((f) => f.name === 'Studientag').length, 1);
gleich('WebUntis doppelt weg', u.filter((f) => f.name === 'Herbstferien').length, 1);

// Abruf fällig: ohne Abruf, nach 30 Tagen, wenn das Fenster nicht reicht
const heute = new Date(2026, 10, 28, 12);
gleich('Fenster', abrufFenster(heute), { von: '2026-08-01', bis: '2028-07-31' });
gleich('Fenster im Juli', abrufFenster(new Date(2027, 6, 10)), { von: '2026-08-01', bis: '2028-07-31' });
gleich('fällig ohne Abruf', abrufFaellig(undefined, heute), true);
const frisch = { liste: geholt, ...abrufFenster(heute), abgerufen: '2026-11-20T10:00:00Z' };
gleich('frisch nicht fällig', abrufFaellig(frisch, heute), false);
gleich('nach 30 Tagen fällig', abrufFaellig({ ...frisch, abgerufen: '2026-10-01T10:00:00Z' }, heute), true);
gleich('neues Schuljahr fällig', abrufFaellig(frisch, new Date(2027, 7, 2)), true);

console.log(`ferien: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
