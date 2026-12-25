import { test } from 'node:test';
import assert from 'node:assert/strict';
import { halbjahresvergleich } from '../src/lib/auswertung.ts';
import type { Kurs } from '../src/lib/typen.ts';

const spalte = { id: 'k', name: 'Klausur 1', art: 'Klausur', gruppe: 'klausuren' as const, gewicht: 1 };
const kurs = (jetzt: number, davor: number, profil: 'FOS' | 'OSZ' = 'FOS') => ({
  id: 'x', profil, gewichte: { klausuren: 0.5, sonstige: 0.5, muendlich: 0.5 }, schueler: ['a'],
  leistungen: [spalte], zellen: { 'k:a': { wert: jetzt } }, endnoten: {},
  halbjahre: [{ name: '1. Hj.', profil, gewichte: { klausuren: 0.5, sonstige: 0.5, muendlich: 0.5 }, schueler: ['a'], leistungen: [spalte], zellen: { 'k:a': { wert: davor } }, endnoten: {} }]
}) as unknown as Kurs;

test('ohne Archiv gibt es keinen Vergleich', () => {
  assert.equal(halbjahresvergleich({ ...kurs(10, 8), halbjahre: undefined }, ['a']), null);
});

test('FOS: mehr Punkte ist besser', () => {
  const v = halbjahresvergleich(kurs(11, 8), ['a'])!;
  assert.equal(v.besser.length, 1);
  assert.equal(v.schlechter.length, 0);
});

test('kleine Änderungen und Neue zählen nicht als deutlich', () => {
  const v = halbjahresvergleich(kurs(9, 8), ['a', 'neu'])!;
  assert.equal(v.anzahl, 1);
  assert.equal(v.besser.length + v.schlechter.length, 0);
});
