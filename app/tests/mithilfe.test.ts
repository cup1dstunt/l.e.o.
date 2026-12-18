// Hilfekarten zu allen Mitmach-Arten (Phase 2): Vollständigkeit, keine Links, Beispiele aus verschiedenen Fächern.
// Aufruf: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MIT_HILFE, hilfeKurz } from '../src/lib/mithilfe.ts';
import { PLAN_ARTEN, MIT_ARTEN } from '../src/lib/mitmachen.ts';

test('jede Mitmach-Art hat eine vollständige Hilfekarte', () => {
  for (const a of [...PLAN_ARTEN, { art: 'lesen' as const }]) {
    const h = MIT_HILFE[a.art];
    assert.ok(h, `Hilfe fehlt: ${a.art}`);
    assert.ok(h.zweck.length > 20, `Zweck zu kurz: ${a.art}`);
    assert.ok(h.vorbereitung.length >= 1 && h.vorbereitung.length <= 4, `Vorbereitung: ${a.art}`);
    for (const k of ['du', 'klasse', 'tafel'] as const) assert.ok(h.ablauf[k].length > 5, `Ablauf ${k}: ${a.art}`);
    assert.ok(h.ergebnis.length > 10, `Ergebnis: ${a.art}`);
    assert.ok(h.beispiele.length >= 3, `Beispiele: ${a.art}`);
    assert.ok(new Set(h.beispiele.map((x) => x.fach)).size >= 3, `Verschiedene Fächer: ${a.art}`);
    assert.ok(h.dauer, `Dauer: ${a.art}`);
  }
});
test('keine Links oder Zugangsdaten in Hilfetexten', () => {
  const alles = JSON.stringify(MIT_HILFE);
  assert.ok(!/https?:\/\/|www\./i.test(alles));
});
test('Beispiele decken die genannten Fächer ab', () => {
  const faecher = new Set(Object.values(MIT_HILFE).flatMap((h) => h!.beispiele.map((b) => b.fach)));
  for (const f of ['Englisch', 'Deutsch', 'Mathematik', 'Politik', 'Wirtschaft']) assert.ok(faecher.has(f), f);
});
test('Kurztext fällt zurück', () => {
  assert.equal(hilfeKurz('umfrage').slice(0, 3), 'Die');
  assert.equal(hilfeKurz('einsatz', 'x'), 'x');
  assert.ok(MIT_ARTEN.length > 10);
});
