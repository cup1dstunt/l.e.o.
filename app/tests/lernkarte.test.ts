// Lernlandkarte (E278): Entwurf aus der Reihe, Reihenfolge, „Ich kann“-Punkte nur einmal, Kopien und Datei.
import assert from 'node:assert/strict';
import { entwurfAusReihe, stationen, reihenweise, schieben, verschieben, neueStation, punkteVon, punkteZumAendern, punkteJeStation, inKlasse, kopie, alsDatei, ausDatei, hier, blockText } from '../src/lib/lernkarte.ts';
import { kursMischen, einstellungenMischen } from '../src/lib/abgleich.ts';
import type { Kurs, Lernkarte } from '../src/lib/typen.ts';

let n = 0;
const id = () => 'x' + ++n;

const k = entwurfAusReihe(id, 'Job application', 'r1', ['Job ad', 'CV', 'CV', '', 'Letter'], true);
assert.deepEqual(stationen(k).map((s) => [s.titel, blockText(s)]), [['Job ad', 'Block 1'], ['CV', 'Block 2–3'], ['Letter', 'Block 5'], ['Klausur', '']]);
assert.ok(hier(stationen(k)[1], 3));
assert.ok(!hier(stationen(k)[1], 4));
assert.ok(!hier(stationen(k)[1], undefined));

// Reihenfolge über Etappengrenzen
const [a, b, c, klausur] = stationen(k);
schieben(k, a.id, -1); // schon ganz oben
assert.equal(stationen(k)[0].id, a.id);
schieben(k, c.id, 1);
assert.deepEqual(k.etappen[1].stationen.map((s) => s.id), [c.id, klausur.id]);
schieben(k, c.id, -1);
assert.deepEqual(k.etappen[0].stationen.map((s) => s.id), [a.id, b.id, c.id]);
verschieben(k, c.id, k.etappen[0].id, a.id);
assert.deepEqual(k.etappen[0].stationen.map((s) => s.id), [c.id, a.id, b.id]);

// Wahl nebeneinander, höchstens drei
const w = ['wahl', 'wahl', 'wahl', 'wahl', 'pflicht'].map((art) => ({ ...neueStation(id()), art: art as 'wahl' }));
assert.deepEqual(reihenweise(w).map((g) => g.length), [3, 1, 1]);

// Punkte: Klasse = Kann-Liste, nur einmal gespeichert
const kurs = { id: 'k', kannListen: [] } as unknown as Kurs;
punkteZumAendern(k, kurs, id).push({ id: 'p1', text: 'Ich kann lesen', level: 1, bereich: 'fach', stationId: a.id });
assert.equal(kurs.kannListen!.length, 1);
assert.equal(kurs.kannListen![0].reiheId, 'r1');
assert.equal(k.punkte, undefined);
punkteZumAendern(k, kurs, id);
assert.equal(kurs.kannListen!.length, 1);
punkteVon(k, kurs).push({ id: 'p2', text: 'Ich kann ohne', level: 2, bereich: 'fach' });
const v = punkteJeStation(k, punkteVon(k, kurs));
assert.equal(v.je.get(a.id)!.length, 1);
assert.equal(v.ohne.length, 1);

// Kopie in die Sammlung und zurück in eine andere Klasse
const s = kopie(k, punkteVon(k, kurs), id);
assert.equal(s.reiheId, undefined);
assert.ok(stationen(s).every((x) => !x.block && !stationen(k).some((y) => y.id === x.id)));
assert.equal(punkteJeStation(s, s.punkte!).je.get(stationen(s).find((x) => x.titel === 'Job ad')!.id)!.length, 1);
const andere = { id: 'k2' } as unknown as Kurs;
const inK = inKlasse(s, andere, id);
assert.equal(inK.punkte, undefined);
assert.equal(punkteVon(inK, andere).length, 2);

// Datei: Punkte gehen mit, Quiz und Material nicht, fremde Felder und Skript-Links fallen weg
a.rundeId = 'geheim';
a.materialIds = ['m1'];
a.links = [{ titel: 'ok', url: 'https://example.org' }];
const datei = alsDatei(k, punkteVon(k, kurs));
assert.ok(!datei.includes('geheim') && !datei.includes('m1') && !datei.includes('"k"'));
const j = JSON.parse(datei);
j.karte.etappen[0].stationen[0].links = [{ titel: 'böse', url: 'javascript:alert(1)' }];
j.karte.etappen[0].stationen[0].fremd = 'x';
const gelesen = ausDatei(JSON.stringify(j), id);
assert.ok(!JSON.stringify(gelesen).includes('javascript') && !JSON.stringify(gelesen).includes('fremd'));
assert.equal(punkteJeStation(gelesen, gelesen.punkte!).ohne.length, 1);
assert.equal(stationen(gelesen).length, stationen(k).length);
assert.throws(() => ausDatei('{}', id), /keine Lernlandkarte/);
assert.throws(() => ausDatei('kaputt', id), /keine Lernlandkarte/);

// Abgleich: zwei Geräte ändern verschiedene Karten, beide bleiben
const karte = (x: string, titel: string): Lernkarte => ({ id: x, titel, erstellt: '', etappen: [] });
const leer = { schueler: [], leistungen: [], zellen: {}, endnoten: {}, lernstoff: {} };
const basis = { ...leer, lernkarten: [karte('1', 'a'), karte('2', 'b')] };
const lokal = { ...leer, lernkarten: [karte('1', 'a neu'), karte('2', 'b')] };
const fern = { ...leer, lernkarten: [karte('1', 'a'), karte('2', 'b neu'), karte('3', 'c')] };
for (const misch of [
  () => einstellungenMischen(lokal as never, fern as never, true, basis as never) as unknown as typeof basis,
  () => kursMischen(lokal as never, fern as never, true, basis as never) as unknown as typeof basis
]) assert.deepEqual(misch().lernkarten.map((x) => x.titel).sort(), ['a neu', 'b neu', 'c']);

console.log('lernkarte ok');
