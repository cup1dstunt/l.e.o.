import { test } from 'node:test';
import assert from 'node:assert/strict';
import { punkteLesen, berechnen, aufgabenSchnitt, uebernehmen, punkteVon, hoechstwerte } from '../src/lib/einzelnote.ts';
import type { Kurs, Leistung } from '../src/lib/typen.ts';

const MAX = [12, 18, 20, 10];

test('Punkte lesen', () => {
  assert.equal(punkteLesen('6,5'), 6.5);
  assert.equal(punkteLesen(' 12 '), 12);
  assert.equal(punkteLesen(''), null);
  assert.equal(punkteLesen('-1'), undefined);
  assert.equal(punkteLesen('a'), undefined);
});

test('FOS und OSZ nach Schlüssel, wie in der Zelle „50/60“', () => {
  assert.deepEqual(berechnen('FOS', [11, 15, 16, 8], MAX), { summe: 50, prozent: 83, wert: 12, note: 2 });
  assert.deepEqual(berechnen('FOS', [9, 12, 11, 6.5], MAX), { summe: 38.5, prozent: 64, wert: 8, note: 3 });
  assert.equal(berechnen('FHR', [11, 15, 16, 8], MAX)?.wert, 2);
});

test('unvollständig, zu viele Punkte oder ohne Höchstpunktzahl ergibt nichts', () => {
  assert.equal(berechnen('FOS', [11, null, 16, 8], MAX), null);
  assert.equal(berechnen('FOS', [13, 15, 16, 8], MAX), null);
  assert.equal(berechnen('FOS', [1], [0]), null);
});

test('Schnitt je Aufgabe ignoriert leere Felder', () => {
  assert.deepEqual(aufgabenSchnitt([[6, null], [12, 9]], [12, 18]), [75, 50]);
  assert.deepEqual(aufgabenSchnitt([[null]], [5]), [null]);
});

test('übernehmen schreibt nur vollständige Zeilen, räumt E ab und lässt sich zurücknehmen', () => {
  const l = { id: 'k', aufgaben: MAX } as Leistung;
  const kurs = { profil: 'FOS', zellen: {
    'k:a': { aufgaben: [11, 15, 16, 8] },
    'k:b': { status: 'E', aufgaben: [9, 12, 11, 6.5] },
    'k:c': { aufgaben: [1, null, null, null] },
    'k:d': { wert: 12, prozent: 83, aufgaben: [11, 15, 16, 8] }
  } } as unknown as Kurs;
  const r = uebernehmen(kurs, l, ['a', 'b', 'c', 'd', 'e']);
  assert.equal(r.anzahl, 2);
  assert.equal(kurs.zellen['k:a'].wert, 12);
  assert.equal(kurs.zellen['k:b'].status, undefined);
  assert.equal(kurs.zellen['k:c'].wert, undefined);
  r.zurueck();
  assert.equal(kurs.zellen['k:a'].wert, undefined);
  assert.equal(kurs.zellen['k:b'].status, 'E');
});

test('nur Gesamtpunkte', () => {
  const l = { nurSumme: true, maxPunkte: 60, aufgaben: MAX } as Leistung;
  assert.deepEqual(hoechstwerte(l), [60]);
  assert.deepEqual(punkteVon(l, { punkte: 50, aufgaben: [1, 2] }, 1), [50]);
});
