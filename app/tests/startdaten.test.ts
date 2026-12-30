import assert from 'node:assert/strict';
import { test } from 'node:test';
import { leereDaten } from '../src/lib/startdaten.ts';
import { beispielDaten, BEISPIEL_KURSE } from '../src/lib/beispiel.ts';

test('Live beginnt wie die bisher geleerte Fantasieschule und teilt keinen Zustand', () => {
  const alt = beispielDaten(new Date('2026-11-18T10:00Z'));
  assert.deepEqual(alt.kurse.map(k => k.id).sort(), [...BEISPIEL_KURSE].sort());
  assert.equal(alt.schueler.length, 26);
  assert.equal(alt.einstellungen.eingerichtet, false);
  for (const liste of [alt.schueler, alt.kurse, alt.mitarbeit, alt.fehlzeiten, alt.verspaetungen,
    alt.notizen, alt.termine, alt.material, alt.stundenplan]) liste.length = 0;
  alt.einstellungen.eingerichtet = true;
  const neu = leereDaten(true);
  assert.deepEqual(neu, alt);
  neu.einstellungen.eingerichtet = false;
  assert.deepEqual(leereDaten(true), alt);
});
