import { test } from 'node:test';
import assert from 'node:assert/strict';
import { noteDavor } from '../src/lib/gespraech.ts';
import type { Kurs } from '../src/lib/typen.ts';

const spalte = { id: 'k', name: 'Klausur 1', art: 'Klausur', gruppe: 'klausuren' as const, gewicht: 1 };
const gewichte = { klausuren: 0.5, sonstige: 0.5, muendlich: 0.5 };
const kurs = (endnoten: Record<string, number>, profil = 'FOS') => ({
  id: 'x', profil: 'FOS', gewichte, schueler: ['a'], leistungen: [], zellen: {}, endnoten: {},
  halbjahre: [{ name: '1. Hj.', profil, gewichte, schueler: ['a'], leistungen: [spalte], zellen: { 'k:a': { wert: 9 } }, endnoten }]
}) as unknown as Kurs;

test('Endnote geht vor', () => assert.deepEqual(noteDavor(kurs({ a: 11 }), 'a'), { halbjahr: '1. Hj.', wert: 11, festgelegt: true }));
test('sonst der gerechnete Stand', () => assert.deepEqual(noteDavor(kurs({}), 'a'), { halbjahr: '1. Hj.', wert: 9, festgelegt: false }));
test('neu in der Klasse oder anderes Profil: nichts', () => {
  assert.equal(noteDavor(kurs({}), 'b'), null);
  assert.equal(noteDavor(kurs({}, 'OSZ'), 'a'), null);
});
