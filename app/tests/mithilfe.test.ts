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

import { beispielRunde, muster } from '../src/lib/formatbeispiele.ts';
import { leer, passend, ohneHandys, auswahl } from '../src/lib/formatwahl.ts';
import { frageGueltig } from '../src/lib/mitvorbereiten.ts';
import { rundeFehlt } from '../src/lib/wettkampf.ts';
import { probeAnlegen, probeWeiter } from '../src/lib/probelauf.ts';
import { METHODEN } from '../src/lib/planungshilfe.ts';

test('alle Kacheln haben unabhängige, gültige Beispiele', () => {
  for (const art of [...PLAN_ARTEN.map(a => a.art), 'lesen', 'wettkampf', 'ablauf'] as const) {
    const liste = muster[art]!;
    assert.ok(new Set(liste.map(x => x.fach)).size >= 2, art);
    for (const x of liste) {
      const r = beispielRunde(art, x, 'probe', () => 'data:image/jpeg;base64,/9j/AAAA');
      assert.equal(rundeFehlt(r), '', art);
      if (r.art !== 'quiz') assert.equal(probeWeiter(probeAnlegen(r)), true, art);
      for (const v of r.folien) {
        const f = frageGueltig(v);
        assert.notEqual(typeof f, 'string', art + ' ' + f);
      }
    }
  }
});
test('Filter kombinieren, unbekannte Dauer auslassen, alle analogen Methoden erhalten', () => {
  const kurz = { ...leer, Zeit: 'bis 5 Min.' };
  assert.equal(PLAN_ARTEN.filter(a => passend(a.art, kurz)).length, 14);
  assert.equal(passend('wettkampf', kurz), false);
  assert.equal(passend('galerie', { ...leer, Ziel: 'Diskussion', Sozialform: 'Gruppe' }), true);
  assert.equal(passend('galerie', { ...kurz, Ziel: 'Diskussion', Sozialform: 'Gruppe' }), false);
  for (const a of PLAN_ARTEN) assert.ok(auswahl.Ziel.some(Ziel => passend(a.art, {...leer, Ziel})), a.art);
  assert.equal(ohneHandys({...leer, Geräte:'ohne Handys'}).length, METHODEN.filter(m => m.art === 'methode').length + 1);
});
