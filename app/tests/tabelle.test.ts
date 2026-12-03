// Kluge Tabellen (E184): Schatten nur, wenn links/rechts wirklich Spalten verborgen sind.
import assert from 'node:assert/strict';
import { zustand } from '../src/lib/tabelle.ts';

assert.deepEqual(zustand(0, 800, 800), { links: false, rechts: false }, 'passt ganz: kein Schatten');
assert.deepEqual(zustand(0, 1200, 800), { links: false, rechts: true }, 'Anfang: rechts geht es weiter');
assert.deepEqual(zustand(200, 1200, 800), { links: true, rechts: true }, 'Mitte: beide Seiten');
assert.deepEqual(zustand(400, 1200, 800), { links: true, rechts: false }, 'Ende: nur links');
assert.deepEqual(zustand(399.5, 1200, 800), { links: true, rechts: false }, 'Rundung beim Rollen ignorieren');
console.log('tabelle: ok');
