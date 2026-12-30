import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stundeLesen, stundePacken, stundenDateiLesen } from '../src/lib/stundendatei.ts';
import { MAX_DATEI_BYTES } from '../src/lib/teilen.ts';
import type { Lernstoff, MitRunde } from '../src/lib/typen.ts';

const r: MitRunde = {
  id: 'privat-ID', art: 'folge', titel: 'Einstiegsfrage', erstellt: 'privat', geaendert: 'privat',
  gelaufen: [{ datum: 'privat', klasse: 'privat', anteil: 0.6 }], schlagwoerter: ['privat'],
  folien: [{ art: 'frei', text: 'Was ist Nebel?' }]
};
const e: Lernstoff = {
  text: 'Wasser', ziel: 'Begriffe', tafel: 'Zeichne!', ablauf: '5 Einstieg\nÜben 40',
  hausaufgabe: 'privat', stand: 'privat', runden: [r.id], rundenPhase: { [r.id]: 'Üben' },
  fragen: [{ art: 'frei', text: 'Wie entsteht Regen?' }]
};
function beispiel() {
  const x = stundePacken(e, [r]);
  assert.ok(x.ok, JSON.stringify(x));
  return x.stunde;
}
test('Übertragung behält Reihenfolge, Phasen und Altfragen, entfernt Identitäten und Nutzung', async () => {
  const vorher = structuredClone([e, r]);
  const s = beispiel();
  assert.deepEqual(s.zuordnung, [1, null]);
  assert.deepEqual(s.aktivitaeten.map(a => a.id), ['a1','a2']);
  assert.equal(s.aktivitaeten[1].folien[0].text, e.fragen![0].text);
  assert.deepEqual(s.phasen, [{titel:'Einstieg',min:5},{titel:'Üben',min:40}]);
  const json = JSON.stringify(s);
  assert.doesNotMatch(json,/privat|gelaufen|hausaufgabe|stand/);
  assert.deepEqual(await stundenDateiLesen(new Blob(['\uFEFF',json])), { ok:true, stunde:s });
  assert.deepEqual([e,r], vorher);
});
test('Stunden ohne Handys und unklare Phasennamen', () => {
  assert.ok(stundePacken({text:'', tafel:'Rechnen', hausaufgabe:''}).ok);
  assert.equal(stundePacken({text:'', hausaufgabe:'privat'}).ok, false);
  for (const ablauf of ['5 Üben\n30 Üben', '5 Einstieg']) {
    const x = stundePacken({...e, ablauf},[r]);
    assert.ok(x.ok);
    assert.deepEqual(x.stunde.zuordnung,[null,null]);
  }
});
test('Keine unvollständigen Exporte', () => {
  assert.equal(stundePacken(e).ok,false);
  assert.equal(stundePacken({...e, runden:[r.id,r.id]},[r]).ok,false);
  assert.equal(stundePacken({...e, ablauf:'Einstieg'},[r]).ok,false);
  assert.equal(stundePacken(e,[{...r,folien:[]}]).ok,false);
});
test('Fremde Version, falsche Bezüge, Zusatzfelder und Teilimporte ablehnen', () => {
  const s = beispiel();
  for (const diff of [{version:2},{format:'leo-aktivitaeten'},{klasse:'privat'},{ziel:7},{thema:'x'.repeat(501)},
    {phasen:[{titel:'A',min:1.5}]},{phasen:[{titel:'A',min:5,name:'privat'}],zuordnung:[0,null]},
    {zuordnung:[-1,null]}, {zuordnung:[2,null]}, {zuordnung:[0]}, {zuordnung:['0',null]},
    ...[{id:'a2'},{titel:''},{folien:[]},{gelaufen:[]}].map(d => ({aktivitaeten:[{...s.aktivitaeten[0],...d},s.aktivitaeten[1]]}))])
    assert.equal(stundeLesen(JSON.stringify({...s,...diff})).ok,false,JSON.stringify(diff));
});
test('Grenzen vor Dateizugriff und vor Weiterverarbeitung', async () => {
  for (const x of ['','null','{','['.repeat(20000)+']'.repeat(20000),'ä'.repeat(MAX_DATEI_BYTES/2+1)])
    assert.equal(stundeLesen(x).ok,false);
  assert.equal((await stundenDateiLesen(new Blob([new Uint8Array([255])]))).ok,false);
  const gross = new Blob([new Uint8Array(MAX_DATEI_BYTES+1)]);
  let gelesen = false;
  gross.arrayBuffer = async () => { gelesen = true; return new ArrayBuffer(0); };
  assert.equal((await stundenDateiLesen(gross)).ok,false);
  assert.equal(gelesen,false);
});
