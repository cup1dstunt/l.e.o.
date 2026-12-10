import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { arten, quizArt, artWechseln, neueFrage, doppeln, verschieben, levelAnlegen, levelLoeschen, fehlerZuordnen } from '../src/lib/quizbau.ts';
import { rundeAusText, rundeAlsText, stufenAus } from '../src/lib/wettkampf.ts';

for (const von of arten) for (const nach of arten) test(von + ' → ' + nach, () => {
  const alt = { ...neueFrage(von,2), text:'Testfrage', sek:45 };
  const f = artWechseln(alt,nach);
  assert.equal(quizArt(f), nach);
  assert.deepEqual([f.text,f.stufe,f.sek], ['Testfrage',2,45]);
});
test('Kopie hat eigene Antworten und Zuordnungen', () => {
  const beide = doppeln([neueFrage('zuordnen')], 0);
  beide[1].loesung![0] = 1;
  beide[1].optionen![0] = 'neu';
  assert.equal(beide[0].loesung![0],0);
  assert.equal(beide[0].optionen![0],'');
});
test('Level anlegen, innerhalb und zwischen Leveln verschieben, Level entfernen', () => {
  const { folien, stufen } = levelAnlegen(['A','B','C'].map(text => ({ ...neueFrage('wahr'),text })),[]);
  assert.equal(stufen.length,2);
  const neu = verschieben(verschieben(folien,0,1,1),2,2);
  assert.deepEqual(neu.map(f => [f.text,f.stufe]),[['B',1],['A',1],['C',2]]);
  const weg = levelLoeschen(neu,stufen,2);
  assert.equal(weg.stufen.length,1);
  assert.deepEqual(weg.folien.map(f => f.stufe),[1,1,1]);
});
test('Fehler bei der ursprünglichen Karte, auch nach ungültiger Vorgängerfrage', () => {
  const text = '? X\n+ 1\n- 2\n- \n\n## Level 2\n? Y\n~ a = X\n~ b = ';
  const e = rundeAusText(text,'quiz');
  assert.deepEqual(fehlerZuordnen(text,e.fehler).map(x => x.index),[0,1]);
});
test('Overtourism mit 50 Fragen in fünf Leveln bearbeiten und wieder einlesen', () => {
  const e = rundeAusText(readFileSync(new URL('./LEO_Quiz_Overtourism_voll.txt',import.meta.url),'utf8'),'quiz');
  assert.equal(e.folien.length,50);
  const f = doppeln(e.folien,0);
  f.splice(0,1);
  const folien = verschieben(verschieben(f,0,2,10),10,1,0);
  const text = rundeAlsText({art:'quiz',folien,stufen:stufenAus(e.stufen,undefined)});
  const erneut = rundeAusText(text,'quiz');
  assert.deepEqual(erneut.fehler,[]);
  assert.deepEqual(erneut.folien,e.folien);
  assert.deepEqual(erneut.stufen,e.stufen);
});

test('Unbenutzte Kategorie bleibt sichtbar und verhindert verlustbehaftetes Speichern', () => {
  const folie = { ...neueFrage('zuordnen'), text:'Begriffe', kategorien:['A','B','C'], optionen:['eins','zwei'], loesung:[0,1] };
  const t = rundeAlsText({art:'quiz',folien:[folie]});
  assert.match(t,/~  = C/);
  assert.deepEqual(fehlerZuordnen(t,rundeAusText(t,'quiz').fehler).map(x => x.index),[0]);
});
