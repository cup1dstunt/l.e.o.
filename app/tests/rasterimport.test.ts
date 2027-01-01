import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tabellenAusDocx, entwurfAusTabellen, tabelleAusPositionen } from '../src/lib/rasterimport.ts';
import { zipSchreiben } from '../src/lib/zip.ts';

const zelle = (t: string) => `<w:tc><w:tcPr/><w:p><w:r><w:t xml:space="preserve">${t}</w:t></w:r></w:p></w:tc>`;
const tabelle = (z: string[][]) => `<w:document><w:body><w:tbl>${z.map((r) => `<w:tr><w:trPr/>${r.map(zelle).join('')}</w:tr>`).join('')}</w:tbl></w:body></w:document>`;
const docx = (z: string[][]) => zipSchreiben([['word/document.xml', new TextEncoder().encode(tabelle(z))]]);

test('Word-Tabelle mit Prozentgewichten', async () => {
  const e = entwurfAusTabellen(await tabellenAusDocx(docx([
    ['Kriterium', 'sehr gut', 'gut', 'ausreichend', 'ungenügend'],
    ['Inhalt (40 %)', 'vertieft', 'vollständig', 'lückenhaft', 'fehlt'],
    ['Sprache (30 %)', 'sicher', 'meist richtig', 'viele Fehler', 'unverständlich &amp; leise'],
    ['Medien (10 %)', 'gezielt', 'passend', 'wenig', 'keine']
  ])));
  assert.equal(e.stufenZahl, 4);
  assert.deepEqual(e.kriterien.map((k) => [k.name, k.gewicht]), [['Inhalt', 4], ['Sprache', 3], ['Medien', 1]]);
  assert.equal(e.kriterien[0].stufen[0], 'vertieft');
  assert.equal(e.kriterien[1].stufen[3], 'unverständlich & leise');
});

test('schlechteste Stufe zuerst wird gedreht, fehlendes Gewicht markiert, Kommentarspalte ausgelassen', () => {
  const e = entwurfAusTabellen([[
    ['Bereich', 'ungenügend', 'ausreichend', 'gut', 'Gewicht', 'Bemerkung'],
    ['Inhalt', 'fehlt', 'lückenhaft', 'vollständig', '2', ''],
    ['Auftreten', 'liest ab', 'teils frei', 'frei', '', '']
  ]]);
  assert.deepEqual(e.kriterien[0].stufen, ['vollständig', 'lückenhaft', 'fehlt', '']);
  assert.equal(e.kriterien[0].gewicht, 2);
  assert.equal(e.kriterien[1].gewichtFehlt, true);
  assert.equal(e.hinweise.length, 1);
});

test('PDF: Spalten aus der Lage, umbrochene Zellen bleiben in ihrer Zeile', () => {
  const t = (x: number, y: number, text: string) => ({ x, y, breite: text.length * 5, hoehe: 10, text });
  const tab = tabelleAusPositionen([
    t(50, 700, 'Kriterium'), t(150, 700, 'Stufe 4'), t(250, 700, 'Stufe 3'), t(350, 700, 'Stufe 2'), t(450, 700, 'Stufe 1'),
    t(50, 670, 'Inhalt'), t(150, 670, 'alles'), t(250, 670, 'meist'), t(350, 670, 'wenig'), t(450, 670, 'nichts'),
    t(150, 658, 'erklärt'),
    t(50, 630, 'Sprache'), t(150, 630, 'sicher'), t(250, 630, 'gut'), t(350, 630, 'mäßig'), t(450, 630, 'schwach')
  ]);
  assert.equal(tab.length, 3);
  assert.equal(tab[1][1], 'alles erklärt');
  assert.equal(entwurfAusTabellen([tab]).kriterien[1].name, 'Sprache');
});

test('ohne Tabelle eine verständliche Meldung', async () => {
  assert.throws(() => entwurfAusTabellen([]), /Keine Tabelle/);
  await assert.rejects(tabellenAusDocx(new TextEncoder().encode('hallo welt')), /keine Word-Datei/);
});

test('Gewichte bleiben im Rahmen des Editors (höchstens 5)', () => {
  const e = entwurfAusTabellen([[['Kriterium', 'Stufe 4', 'Stufe 3'], ['A (60 %)', 'x', 'y'], ['B (30 %)', 'x', 'y'], ['C (10 %)', 'x', 'y']]]);
  assert.deepEqual(e.kriterien.map((k) => k.gewicht), [5, 2.5, 1]);
});
