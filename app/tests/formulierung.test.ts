import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formulierung } from '../src/lib/gespraech.ts';
import { BAUSTEINE } from '../src/lib/bausteine.ts';

test('ohne Bausteine kein Vorschlag', () => assert.equal(formulierung([], BAUSTEINE, 'Englisch'), ''));

test('Stärken, Baustellen und passender nächster Schritt', () => {
  const t = formulierung([{ text: 'beteiligt sich regelmäßig', stufe: 2 }, { text: 'Fachbegriffe noch unsicher', stufe: 3 }], BAUSTEINE, 'Englisch');
  assert.match(t, /Das läuft gut: beteiligt sich regelmäßig\./);
  assert.match(t, /arbeiten: Fachbegriffe noch unsicher\./);
  assert.match(t, /zwei Fachbegriffe/);
});

test('eigener Baustein ohne Kriterium bekommt keinen erfundenen Schritt', () => {
  assert.doesNotMatch(formulierung([{ text: 'redet dazwischen', stufe: 4 }], BAUSTEINE, ''), /Nächster Schritt/);
});
