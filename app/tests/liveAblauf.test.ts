import { test } from 'node:test';
import assert from 'node:assert/strict';
import { anfang, abhaken, begleitungWechseln, restMs, timerAktion, timerStarten } from '../src/lib/liveAblauf.ts';
import { rueckdatei, rueckdateiLesen, rueckmeldungPruefen } from '../src/lib/liveRueckmeldung.ts';
import { ablaufLesen } from '../src/lib/ablauf.ts';
import { stundePacken } from '../src/lib/stundendatei.ts';

const blatt = { text:'Wasser', ablauf:'10 Einstieg\n30 Versuch\n5 Abschluss', stand:'Bisheriger Stand' };
const phasen = ablaufLesen(blatt.ablauf);
const plan = { thema: blatt.text, phasen, tafel:'PRIVAT', aktivitaeten:['PRIVAT'], klasse:'PRIVAT' };
const datei = rueckdatei(plan, [true,false,true]);

test('Aktivität allein ist eine vollständige Stunde, ohne Begleitung und ohne Timer', () => {
  const x = stundePacken({text:'', hausaufgabe:'', fragen:[{art:'frei',text:'Was weißt du?'}]});
  assert.ok(x.ok);
  assert.equal(x.stunde.aktivitaeten.length,1);
  const a = anfang(x.stunde.phasen);
  assert.deepEqual(begleitungWechseln(a),{sichtbar:false, erledigt:[], uhr:null});
  assert.equal(timerStarten(a,[],0,0),a);
});

test('Selbst bei vorhandenen Phasen gibt es weder Pflichtstart noch automatisches Abhaken', () => {
  const a = anfang(phasen);
  assert.equal(a.sichtbar,false);
  assert.equal(timerStarten(a,phasen,0,0),a);
  assert.equal(abhaken(a,1),a);
  const b = begleitungWechseln(a);
  assert.equal(b.uhr,null);
  assert.equal(timerStarten(b,phasen,-1,0),b);
  assert.equal(abhaken(b,2.5),b);
  const c = timerStarten(b,phasen,2,100);
  assert.equal(restMs(c.uhr!,1_000_000),0);
  assert.equal(c.uhr?.phase,2);
  assert.deepEqual(c.erledigt,[false,false,false]);
  assert.equal(restMs(timerAktion(c,'mehr',1_000_000).uhr!,1_001_000),119000);
});

test('Pause, zusätzliche Zeit und Fortsetzen bleiben unabhängig von den Häkchen', () => {
  const b = begleitungWechseln(anfang(phasen));
  const c = timerStarten(abhaken(b,2),phasen,1,1000);
  const d = timerAktion(c,'pause',61000);
  assert.equal(restMs(d.uhr!,900000),29*60000);
  const f = timerAktion(d,'mehr',900000);
  assert.equal(restMs(f.uhr!,950000),31*60000);
  const g = timerAktion(f,'weiter',950000);
  assert.equal(restMs(g.uhr!,951000),31*60000-1000);
  const h = timerStarten(g,phasen,0,970000);
  assert.equal(h.uhr?.phase,0);
  assert.equal(restMs(h.uhr!,970000),600000);
  const aus = begleitungWechseln(h);
  assert.equal(aus.uhr,null);
  assert.deepEqual(begleitungWechseln(aus).erledigt,[false,false,true]);
  assert.deepEqual(anfang(phasen).erledigt,[false,false,false]);
});

test('Rückmeldung enthält nur Plan und Markierungen, lässt Lücken zu und erhält Notizen', async () => {
  assert.doesNotMatch(datei,/PRIVAT|tafel|klasse|aktivitaeten/);
  const r = rueckmeldungPruefen(await rueckdateiLesen(new Blob([datei])),blatt);
  assert.ok(r.ok);
  assert.deepEqual(r.erledigt,['Einstieg','Abschluss']);
  assert.deepEqual(r.offen,['Versuch']);
  assert.ok(r.stand.startsWith(blatt.stand+'\n'));
  assert.equal(blatt.stand,'Bisheriger Stand');
  assert.deepEqual(rueckmeldungPruefen(datei,{...blatt,stand:r.stand}),r);
  assert.throws(()=>rueckdatei(plan,[true]));
});

test('Gleiche Titel bleiben anhand der Position unterscheidbar', () => {
  const ablauf = '5 Übung\n5 Übung';
  const x = rueckdatei({thema:'', phasen:ablaufLesen(ablauf)},[false,true]);
  const r = rueckmeldungPruefen(x,{text:'',ablauf});
  assert.ok(r.ok);
  assert.deepEqual(r.offen,['1. Übung']);
  assert.deepEqual(r.erledigt,['2. Übung']);
});

test('Falsche Zuordnung, veränderte Planung und unbekannte Angaben stoppen die Übernahme', async () => {
  for (const ablauf of ['10 Einstieg','10 Einstieg\n31 Versuch\n5 Abschluss',blatt.ablauf+'\nUnvollständig','30 Versuch\n10 Einstieg\n5 Abschluss'])
    assert.equal(rueckmeldungPruefen(datei,{...blatt,ablauf}).ok,false);
  assert.equal(rueckmeldungPruefen(datei,{...blatt,text:'Fremd'}).ok,false);
  for (const x of ['null','{',datei.replace('true','1'),datei.replace('1,','2,'),datei.replace('{"titel"','{"name":"unzulässig","titel"'),datei.replace('{"format"','{"antwort":[],"format"')])
    assert.equal(rueckmeldungPruefen(x,blatt).ok,false,x);
  await assert.rejects(rueckdateiLesen(new Blob([new Uint8Array(131073)])));
  await assert.rejects(rueckdateiLesen(new Blob([new Uint8Array([255])])));
});
