// Schnellstart ohne Klasse (B3, E252): Namensliste einlesen, Hilfs-Klasse, Einstellungen-Eintrag.
// Aufruf: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { namenAusText, raumNamen, schnellKurs, schnellstartHolen, SCHNELL_MAX_NAMEN } from '../src/lib/schnellstart.ts';

test('Namen: beide Schreibweisen, Aufzählungszeichen, Doppelte und Leerzeilen', () => {
  const l = namenAusText('Anna Muster\n\nMuster, Ben\n- Clara Lang\n3. Dora Haus\nanna muster\n');
  assert.deepEqual(l.map((s) => `${s.vorname}|${s.nachname}`), ['Anna|Muster', 'Ben|Muster', 'Clara|Lang', 'Dora|Haus']);
  assert.equal(new Set(l.map((s) => s.id)).size, l.length);
});
test('Ein Wort allein ist der Vorname; Semikolon trennt auch', () => {
  const l = namenAusText('Emre; Fay Kaya');
  assert.deepEqual(l.map((s) => [s.vorname, s.nachname]), [['Emre', ''], ['Fay', 'Kaya']]);
});
test('Obergrenze wie im Briefkasten', () => {
  const t = Array.from({ length: 80 }, (_, i) => `Person${i} Test`).join('\n');
  assert.equal(namenAusText(t).length, SCHNELL_MAX_NAMEN);
});
test('Raumnamen: Kurzform, gleiche Kurznamen werden unterscheidbar', () => {
  const n = raumNamen('Anna Meier\nAnna Müller\nBen Lang');
  const namen = n.map((x) => x.name);
  assert.equal(new Set(namen).size, 3);
  assert.ok(namen.includes('Ben L.'));
});
test('Hilfs-Klasse hat Titel, keine Schüler, kein Notenbuch-Inhalt', () => {
  const k = schnellKurs('  Politik ');
  assert.equal(k.fach, 'Politik');
  assert.deepEqual(k.schueler, []);
  assert.equal(schnellKurs('').fach, 'Interaktiv');
});
test('Einstellungen: Eintrag wird einmal angelegt und bleibt', () => {
  const e: any = {};
  const a = schnellstartHolen(e);
  a.titel = 'x';
  assert.equal(schnellstartHolen(e).titel, 'x');
});
