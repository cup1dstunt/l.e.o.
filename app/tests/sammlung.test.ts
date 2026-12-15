// Meine Sammlung ordnen (E244): Favoriten, Schlagwörter, Filter, Kopie, Austauschdatei. Nur erfundene Testdaten.
// Aufruf: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  schlagwortBereinigen, schlagwoerterAusText, schlagwoerterBereinigen, schlagwortDazu, schlagwoerterAlle, sammlungFiltern, filterAktiv,
  mitFavorit, mitSchlagwoertern, kopieVon, trefferText, KEIN_FILTER, MAX_SCHLAGWORT, MAX_SCHLAGWOERTER
} from '../src/lib/sammlung.ts';
import { exportieren, lesen, uebernehmen, aktivitaetAus } from '../src/lib/teilen.ts';
import { einstellungenMischen } from '../src/lib/abgleich.ts';
import type { Daten, MitRunde } from '../src/lib/typen.ts';

const T = '2026-12-14T08:00:00.000Z';
const PRIVAT = 'PRIVAT-SCHLAGWORT-Zeugnis';
const lauf = (id: string, art: MitRunde['art'], titel: string, extra: Partial<MitRunde> = {}, tag = '00'): MitRunde => ({
  id, art, titel, folien: art === 'lesen' ? [] : art === 'quiz' ? [{ art: 'quiz', text: `Frage zu ${titel}`, optionen: ['a', 'b'], richtig: 0 }] : [{ art: 'umfrage', text: `Frage zu ${titel}`, optionen: ['a', 'b'] }],
  ...(art === 'lesen' ? { lesetext: 'Text', aufgaben: [{ art: 'wfn', text: 'Stimmt das?', richtig: 1 }] } : {}),
  erstellt: T, geaendert: `2026-12-14T08:${tag}:00.000Z`, ...extra
} as MitRunde);
const sammlung = (): MitRunde[] => [
  lauf('a', 'quiz', 'Wasser im Alltag', { fach: 'Englisch', favorit: true, schlagwoerter: ['B1', 'Outlining'] }, '01'),
  lauf('b', 'lesen', 'Business Letter', { fach: 'Englisch', schlagwoerter: ['B1', 'Marketing'] }, '02'),
  lauf('c', 'folge', 'Stimmungsbild', { fach: 'Politik', favorit: true, schlagwoerter: ['marketing'] }, '03'),
  lauf('d', 'folge', 'Ohne Angaben', {}, '04'),
  lauf('e', 'quiz', 'Quiz Wirtschaft', { fach: 'Wirtschaft', schlagwoerter: ['b1'] }, '05')
];
const d = (angehaengt: string[] = []): Pick<Daten, 'kurse'> => ({
  kurse: angehaengt.length ? [{ id: 'k', lernstoff: { '2026-12-20': { text: '', hausaufgabe: '', runden: angehaengt } } }] : []
} as unknown as Pick<Daten, 'kurse'>);
const ids = (l: MitRunde[]) => l.map((r) => r.id).sort().join('');
const f = (x: Partial<typeof KEIN_FILTER> = {}) => ({ ...KEIN_FILTER, schlagwoerter: [], ...x });

test('Schlagwort bereinigen: Leerraum, Steuerzeichen, Länge', () => {
  assert.equal(schlagwortBereinigen('  B1 \t '), 'B1');
  assert.equal(schlagwortBereinigen('Out   lining\n'), 'Out lining');
  assert.equal(schlagwortBereinigen('   '), '');
  assert.equal(schlagwortBereinigen('a'.repeat(100)).length, MAX_SCHLAGWORT);
  assert.deepEqual(schlagwoerterAusText(' B1, Outlining ;  Marketing,, ,\nB2 '), ['B1', 'Outlining', 'Marketing', 'B2']);
  assert.deepEqual(schlagwoerterAusText(''), []);
});

test('Duplikate: Groß- und Kleinschreibung zählt nicht, erste Schreibweise bleibt, Höchstzahl', () => {
  assert.deepEqual(schlagwoerterBereinigen(['B1', 'b1', ' B1 ', 'Marketing', 'MARKETING', '', '  ']), ['B1', 'Marketing']);
  assert.deepEqual(schlagwoerterBereinigen(undefined), []);
  assert.equal(schlagwoerterBereinigen(Array.from({ length: 30 }, (_, i) => 'w' + i)).length, MAX_SCHLAGWOERTER);
  assert.deepEqual(schlagwortDazu(['B1'], ' b1 '), { liste: ['B1'], grund: 'doppelt' });
  assert.deepEqual(schlagwortDazu(['B1'], '  '), { liste: ['B1'], grund: 'leer' });
  assert.deepEqual(schlagwortDazu(['B1'], 'Ä1'), { liste: ['B1', 'Ä1'] });
  assert.deepEqual(schlagwortDazu(['ä1'], 'Ä1').grund, 'doppelt', 'Umlaute werden mitgefaltet');
  const voll = Array.from({ length: MAX_SCHLAGWOERTER }, (_, i) => 'w' + i);
  assert.equal(schlagwortDazu(voll, 'neu').grund, 'voll');
});

test('Vorhandene Begriffe: zusammengefasst, gezählt, alphabetisch, häufigste Schreibweise', () => {
  assert.deepEqual(schlagwoerterAlle(sammlung()), [{ wort: 'B1', anzahl: 3 }, { wort: 'Marketing', anzahl: 2 }, { wort: 'Outlining', anzahl: 1 }]);
  assert.deepEqual(schlagwoerterAlle([]), []);
});

test('Filter einzeln: Suche (Titel, Fragen, Schlagwörter), Format, Fach, Favoriten, Planung', () => {
  const s = sammlung();
  assert.equal(ids(sammlungFiltern(d(), s, f())), 'abcde');
  assert.equal(ids(sammlungFiltern(d(), s, f({ suche: 'wasser' }))), 'a');
  assert.equal(ids(sammlungFiltern(d(), s, f({ suche: 'frage zu stimmung' }))), 'c', 'Fragetext');
  assert.equal(ids(sammlungFiltern(d(), s, f({ suche: 'outlin' }))), 'a', 'Schlagwort in der Suche');
  assert.equal(ids(sammlungFiltern(d(), s, f({ suche: 'MARKET' }))), 'bc', 'Groß/klein egal');
  assert.equal(ids(sammlungFiltern(d(), s, f({ art: 'quiz' }))), 'ae');
  assert.equal(ids(sammlungFiltern(d(), s, f({ art: 'folge' }))), 'cd');
  assert.equal(ids(sammlungFiltern(d(), s, f({ art: 'lesen' }))), 'b');
  assert.equal(ids(sammlungFiltern(d(), s, f({ fach: 'Englisch' }))), 'ab');
  assert.equal(ids(sammlungFiltern(d(), s, f({ favoriten: true }))), 'ac');
  assert.equal(ids(sammlungFiltern(d(['a']), s, f({ ungeplant: true }), '2026-12-15')), 'bcde', 'a hängt an einer künftigen Stunde');
});

test('Filter kombiniert: alle Bedingungen gelten gemeinsam, mehrere Schlagwörter müssen alle zutreffen', () => {
  const s = sammlung();
  assert.equal(ids(sammlungFiltern(d(), s, f({ schlagwoerter: ['B1'] }))), 'abe', 'Schreibweise egal (b1)');
  assert.equal(ids(sammlungFiltern(d(), s, f({ schlagwoerter: ['B1', 'Marketing'] }))), 'b');
  assert.equal(ids(sammlungFiltern(d(), s, f({ schlagwoerter: ['B1', 'Outlining', 'Marketing'] }))), '');
  assert.equal(ids(sammlungFiltern(d(), s, f({ schlagwoerter: ['b1'], favoriten: true }))), 'a');
  assert.equal(ids(sammlungFiltern(d(), s, f({ schlagwoerter: ['b1'], fach: 'Englisch', art: 'lesen' }))), 'b');
  assert.equal(ids(sammlungFiltern(d(), s, f({ schlagwoerter: ['marketing'], favoriten: true, fach: 'Politik' }))), 'c');
  assert.equal(ids(sammlungFiltern(d(), s, f({ schlagwoerter: ['b1'], suche: 'business', favoriten: true }))), '', 'b ist kein Favorit');
  assert.equal(ids(sammlungFiltern(d(['b', 'e']), s, f({ schlagwoerter: ['b1'], ungeplant: true }), '2026-12-15')), 'a');
  assert.equal(ids(sammlungFiltern(d(), s, f({ schlagwoerter: ['gibtesnicht'] }))), '');
});

test('Keine doppelten Karten und stabile Reihenfolge (neueste zuerst)', () => {
  const s = sammlung();
  const l = sammlungFiltern(d(), s, f({ favoriten: true, suche: 'a' }));
  assert.equal(new Set(l.map((r) => r.id)).size, l.length);
  assert.deepEqual(sammlungFiltern(d(), s, f()).map((r) => r.id), ['e', 'd', 'c', 'b', 'a']);
  assert.equal(s.length, 5, 'Eingabe bleibt unverändert');
});

test('Leere Sammlung und lange Titel', () => {
  assert.deepEqual(sammlungFiltern(d(), [], f({ favoriten: true, schlagwoerter: ['x'], suche: 'y' })), []);
  assert.deepEqual(schlagwoerterAlle([]), []);
  const lang = 'Unverzagt'.repeat(14).slice(0, 120);
  const r = lauf('l', 'quiz', lang, { schlagwoerter: ['x'.repeat(80)] });
  assert.equal(r.titel.length, 120);
  assert.equal(ids(sammlungFiltern(d(), [r], f({ suche: 'verzagtunver' }))), 'l');
  assert.equal(schlagwoerterBereinigen(r.schlagwoerter)[0].length, MAX_SCHLAGWORT);
  assert.equal(kopieVon(r, 'k').titel.length, 120, 'Kopietitel bleibt in der Grenze');
});

test('Trefferzahl und Zurücksetzen', () => {
  assert.equal(trefferText(5, 5, false), '5 Aktivitäten');
  assert.equal(trefferText(1, 1, false), '1 Aktivität');
  assert.equal(trefferText(2, 5, true), '2 von 5 Aktivitäten');
  assert.equal(trefferText(0, 5, true), 'Keine Treffer in 5 Aktivitäten');
  assert.equal(filterAktiv(f()), false);
  for (const x of [{ suche: 'a' }, { art: 'quiz' as const }, { fach: 'x' }, { ungeplant: true }, { favoriten: true }, { schlagwoerter: ['x'] }]) assert.equal(filterAktiv(f(x)), true, JSON.stringify(x));
  assert.equal(filterAktiv(f({ suche: '   ' })), false, 'nur Leerzeichen ist kein Filter');
});

test('Favorit und Schlagwörter setzen: nur true gespeichert, Leeres entfernt das Feld, Änderungszeit bleibt', () => {
  const r = lauf('a', 'quiz', 'T');
  const f1 = mitFavorit(r, true);
  assert.equal(f1.favorit, true);
  assert.equal(f1.geaendert, r.geaendert);
  assert.ok(!('favorit' in mitFavorit(f1, false)), 'false wird nicht gespeichert');
  assert.ok(!('favorit' in r), 'Original unverändert');
  const w = mitSchlagwoertern(r, [' B1 ', 'b1', 'Marketing', '']);
  assert.deepEqual(w.schlagwoerter, ['B1', 'Marketing']);
  assert.equal(w.geaendert, r.geaendert);
  assert.ok(!('schlagwoerter' in mitSchlagwoertern(w, ['', '  '])));
  assert.ok(!('schlagwoerter' in mitSchlagwoertern(w, [])));
});

test('Kopie übernimmt Schlagwörter, aber keinen Favoriten und keinen Einsatzverlauf', () => {
  const q = lauf('a', 'quiz', 'Quiz', { favorit: true, schlagwoerter: ['B1'], gelaufen: [{ datum: '2026-12-01', klasse: 'F9a' }] });
  const k = kopieVon(q, 'neu', '2026-12-15T10:00:00.000Z');
  assert.equal(k.id, 'neu');
  assert.equal(k.titel, 'Quiz (Kopie)');
  assert.deepEqual(k.schlagwoerter, ['B1']);
  assert.ok(!('favorit' in k) && !k.gelaufen);
  k.schlagwoerter!.push('B2');
  assert.deepEqual(q.schlagwoerter, ['B1'], 'tiefe Kopie, Quelle unverändert');
  assert.ok(!('schlagwoerter' in kopieVon(lauf('x', 'quiz', 'Q'), 'y')));
  assert.ok(!('schlagwoerter' in kopieVon(lauf('x', 'quiz', 'Q', { schlagwoerter: [] }), 'y')), 'leere Liste wird nicht mitgeschleppt');
});

test('Löschen hinterlässt nichts: Schlagwörter hängen am Eintrag, die Begriffsliste folgt', () => {
  const s = sammlung();
  assert.ok(schlagwoerterAlle(s).some((x) => x.wort === 'Outlining'));
  const rest = s.filter((r) => r.id !== 'a');
  assert.ok(!schlagwoerterAlle(rest).some((x) => x.wort === 'Outlining'), 'letzter Eintrag mit „Outlining“ weg, Begriff weg');
  assert.equal(schlagwoerterAlle(rest).find((x) => x.wort === 'B1')?.anzahl, 2);
  assert.equal(ids(sammlungFiltern(d(), rest, f({ favoriten: true }))), 'c');
});

test('Speichern, Sicherung und Abgleich: neue Felder überstehen JSON und Zusammenführen der Einstellungen', () => {
  const einst = { mitRunden: sammlung(), farbe: 'a' };
  const nachSicherung = JSON.parse(JSON.stringify(einst)) as typeof einst; // Sicherung und Tresor sind JSON
  assert.deepEqual(nachSicherung.mitRunden, einst.mitRunden);
  assert.equal(nachSicherung.mitRunden[0].favorit, true);
  assert.deepEqual(nachSicherung.mitRunden[1].schlagwoerter, ['B1', 'Marketing']);
  // Ein älteres Konto ohne die Felder bleibt gültig
  const alt = lauf('x', 'quiz', 'Alt');
  assert.equal(ids(sammlungFiltern(d(), [alt], f())), 'x');
  assert.deepEqual(schlagwoerterAlle([alt]), []);
  // Zwei Geräte: der neuere Satz gewinnt als Ganzes, die Markierungen kommen mit
  const gemischt = einstellungenMischen({ mitRunden: [alt] } as never, { mitRunden: sammlung() } as never, true) as unknown as typeof einst;
  assert.equal(gemischt.mitRunden.length, 5);
  assert.equal(gemischt.mitRunden.find((r) => r.id === 'c')?.favorit, true);
  const umgekehrt = einstellungenMischen({ mitRunden: sammlung() } as never, { mitRunden: [alt] } as never, false) as unknown as typeof einst;
  assert.equal(umgekehrt.mitRunden.find((r) => r.id === 'a')?.favorit, true);
});

test('Austauschdatei: Favorit und Schlagwörter gehen nie hinaus, auch nicht bei Mehrfachauswahl', () => {
  const s = sammlung().map((r) => ({ ...r, schlagwoerter: [...(r.schlagwoerter ?? []), PRIVAT], favorit: true }));
  const einzeln = exportieren([s[0]]);
  assert.ok(einzeln.ok);
  if (!einzeln.ok) return;
  assert.ok(!einzeln.text.includes(PRIVAT), 'privater Testbegriff nicht in der Datei');
  assert.ok(!/"favorit"|"schlagwoerter"/.test(einzeln.text));
  assert.ok(!einzeln.text.includes('Outlining') && !einzeln.text.includes('B1'), 'auch die übrigen Schlagwörter nicht');
  assert.match(einzeln.ausgelassen.map((x) => x.was).join(' | '), /persönliche Schlagwörter/);
  assert.match(einzeln.ausgelassen.map((x) => x.was).join(' | '), /persönliche Markierung/);
  assert.ok(!einzeln.ausgelassen.some((x) => x.was.includes(PRIVAT) || x.aktivitaet.includes(PRIVAT)), 'die Meldung nennt keine Begriffe');
  const mehrere = exportieren(s);
  assert.ok(mehrere.ok);
  if (!mehrere.ok) return;
  assert.ok(!mehrere.text.includes(PRIVAT) && !/"favorit"|"schlagwoerter"/.test(mehrere.text));
  assert.equal(mehrere.umschlag.aktivitaeten.length, 5);
});

test('Ohne gesetzte Markierung keine Meldung über Persönliches', () => {
  const e = exportieren([lauf('a', 'quiz', 'T', { favorit: undefined, schlagwoerter: [] })]);
  assert.ok(e.ok);
  if (!e.ok) return;
  assert.ok(!e.ausgelassen.some((x) => /Schlagwörter|Favorit/.test(x.was)));
});

test('Import setzt keine persönlichen Felder, auch wenn die Datei sie enthält', () => {
  const quelle = exportieren([lauf('a', 'quiz', 'Fremdes Quiz')]);
  assert.ok(quelle.ok);
  if (!quelle.ok) return;
  const roh = JSON.parse(quelle.text);
  roh.aktivitaeten[0].favorit = true;
  roh.aktivitaeten[0].schlagwoerter = [PRIVAT, 'B1'];
  const l = lesen(JSON.stringify(roh), sammlung());
  assert.ok(l.ok, l.ok ? '' : l.fehler.join(' | '));
  if (!l.ok) return;
  assert.ok(!('favorit' in l.aktivitaeten[0]) && !('schlagwoerter' in l.aktivitaeten[0]));
  assert.match(l.ignoriert.join(' | '), /persönliche Schlagwörter/);
  const { neu } = uebernehmen(sammlung(), l.aktivitaeten, [0], T, () => 'neu1');
  assert.equal(neu.length, 1);
  assert.ok(!('favorit' in neu[0]) && !('schlagwoerter' in neu[0]));
  assert.ok(!JSON.stringify(neu).includes(PRIVAT));
  // direkter Weg über die Prüfung einer einzelnen Aktivität
  const a = aktivitaetAus({ ...lauf('z', 'quiz', 'Z'), favorit: true, schlagwoerter: [PRIVAT] }, 'Z');
  assert.ok(a.a && !('favorit' in a.a) && !('schlagwoerter' in a.a));
});
