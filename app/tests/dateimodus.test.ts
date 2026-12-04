import assert from 'node:assert/strict';
import { fingerabdruck, geaendert, dateiName, aelterAlsHier, wannText } from '../src/lib/dateimodus.ts';

const d: any = { version: 1, kurse: [{ id: 'k1', zellen: {} }], schueler: [], einstellungen: { untis: { abgerufen: '2026-12-04T08:00:00Z' } } };
const a = fingerabdruck(d);
// Zeitstempel des WebUntis-Abgleichs zählen nicht als Änderung
const d2 = structuredClone(d); d2.einstellungen.untis.abgerufen = '2026-12-04T09:00:00Z'; d2.einstellungen.sicherungsdatei = 'x';
assert.equal(fingerabdruck(d2), a);
// eine Note schon
const d3 = structuredClone(d); d3.kurse[0].zellen['l1:s1'] = { wert: 2 };
assert.notEqual(fingerabdruck(d3), a);

assert.equal(geaendert(null, d), true);
assert.equal(geaendert(null, { ...d, kurse: [] }), false);
assert.equal(geaendert({ abdruck: a, zeit: '', art: 'gespeichert' }, d2), false);
assert.equal(geaendert({ abdruck: a, zeit: '', art: 'gespeichert' }, d3), true);

assert.equal(dateiName(new Date(2026, 11, 4, 9, 5)), 'leo-stand-2026-12-04-0905.json');
assert.equal(dateiName(new Date(2026, 11, 4, 9, 5), false), 'leo-stand-2026-12-04-0905-unverschluesselt.json');

const merk = { abdruck: a, zeit: '2026-12-04T10:00:00.000Z', art: 'gespeichert' as const };
assert.equal(aelterAlsHier('2026-12-04T09:00:00.000Z', merk), true);
assert.equal(aelterAlsHier('2026-12-04T11:00:00.000Z', merk), false);
assert.equal(aelterAlsHier(undefined, merk), false);

const jetzt = new Date(2026, 11, 4, 12, 0);
assert.equal(wannText(new Date(2026, 11, 4, 11, 55).toISOString(), jetzt), 'vor 5 Minuten');
assert.equal(wannText(new Date(2026, 11, 4, 8, 10).toISOString(), jetzt), 'heute 08:10');
assert.equal(wannText(new Date(2026, 11, 3, 8, 10).toISOString(), jetzt), 'gestern 08:10');
console.log('dateimodus: ok');
