// Entscheidungsgeschichte (E282) und Schreibtrainer-Aufgabe (E283). Aufruf: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GESCHICHTEN_VORLAGEN, erreichbar, geschichteFehler, geschichteKopie } from '../src/lib/geschichte.ts';
import { aufgabeFehler, fuersHandy, verpacken, type Schreibaufgabe } from '../src/lib/schreibaufgabe.ts';
import { einstellungenMischen } from '../src/lib/abgleich.ts';

test('Vorlagen sind spielbar, alle Stationen erreichbar, Antworten passen in eine Umfrage', () => {
  for (const g of GESCHICHTEN_VORLAGEN) {
    assert.equal(geschichteFehler(g), null, g.id);
    assert.equal(erreichbar(g).size, g.stationen.length, g.id);
    for (const s of g.stationen) { assert.ok(s.text.length <= 300, g.id); for (const w of s.wahlen) assert.ok(w.text.length <= 120, w.text); }
  }
});
test('Fehler werden in Klartext gemeldet', () => {
  const g = geschichteKopie(GESCHICHTEN_VORLAGEN[0], 'x');
  g.stationen[0].wahlen[0].ziel = '';
  assert.match(geschichteFehler(g)!, /wohin/);
  const kreis = { id: 'k', titel: 'T', geaendert: '', stationen: [{ id: 'a', text: 'a', wahlen: [{ text: '1', ziel: 'a' }, { text: '2', ziel: 'a' }] }] };
  assert.match(geschichteFehler(kreis)!, /Ende/);
});
test('Schreibaufgabe: Prüfung und Verpacken mit Umlauten', () => {
  const a: Schreibaufgabe = { id: '1', art: 'pee', titel: 'Übung', these: 'Homework – yes or no?', geaendert: '' };
  assert.equal(aufgabeFehler(a), null);
  const zurueck = JSON.parse(Buffer.from(verpacken(a), 'base64url').toString('utf8'));
  assert.deepEqual(zurueck, fuersHandy(a));
  assert.ok(aufgabeFehler({ ...a, art: 'outline', aspekte: ['', ''] }));
});
test('Abgleich führt Geschichten und Schreibaufgaben je Eintrag zusammen', () => {
  const basis: any = { geschichten: [{ id: 'a', titel: 'A' }] };
  const lokal: any = { geschichten: [{ id: 'a', titel: 'A' }, { id: 'b', titel: 'B' }] };
  const fern: any = { geschichten: [{ id: 'a', titel: 'A' }, { id: 'c', titel: 'C' }], schreibaufgaben: [{ id: 's' }] };
  const m: any = einstellungenMischen(lokal, fern, true, basis);
  assert.deepEqual(m.geschichten.map((g: any) => g.id).sort(), ['a', 'b', 'c']);
  assert.equal(m.schreibaufgaben.length, 1);
});
