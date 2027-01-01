import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatTreffer } from '../src/lib/formatsuche.ts';
import { MIT_ARTEN, PLAN_ARTEN, artenAus } from '../src/lib/mitmachen.ts';
import { leer } from '../src/lib/formatwahl.ts';

test('Alle Kacheln sind beim Namen auffindbar, auch nach erneutem Suchen', () => {
  const alle = [...PLAN_ARTEN, {art:'wettkampf',name:'Neues Quiz'}, {art:'ablauf',name:'Ablauf erstellen'}, {art:'lesen',name:'Neues Leserennen'}];
  assert.equal(alle.length,38);
  for (const {art,name} of alle) {
    const ergebnis = formatTreffer(name,'sammlung');
    assert.equal(ergebnis[0].art,art,name);
    assert.ok(ergebnis[0].beschreibung && ergebnis[0].dauer,name);
    assert.equal(new Set(ergebnis.map(x => x.art)).size,ergebnis.length);
  }
});
test('Schnellstart enthält alle spielbaren Arten einschließlich der eingeklappten', () => {
  assert.ok(artenAus(undefined).some(a => a.art === 'galerie'));
  for (const {art,name} of MIT_ARTEN) {
    const treffer = formatTreffer(name,'schnell');
    assert.equal(treffer[0].art,art);
    assert.ok(treffer.every(t => MIT_ARTEN.some(a => a.art === t.art)));
  }
  assert.deepEqual(formatTreffer('Vokabelduell','schnell'),[]);
  assert.deepEqual(formatTreffer('PowerPoint','schnell'),[]);
  assert.match(formatTreffer('Galerie','schnell')[0].beschreibung,/Text ab/);
});
test('Galerie findet erlaubte Dateitypen und nennt die Freigabe', () => {
  for (const wort of ['PowerPoint','PPTX','PDF','ODP','JPG','JPEG','DOCX','PNG','Bilder hochladen','Gruppen Upload']) {
    const [g] = formatTreffer(wort,'sammlung');
    assert.equal(g.art,'galerie',wort);
    assert.match(g.beschreibung,/entscheidest/);
    assert.equal(g.dauer,'10 bis 20 Min.');
    assert.equal(g.form,'Gruppe');
  }
});
test('Mehrere Begriffe, alternative Umlaute und Eingaben ohne Suchwort', () => {
  for (const [q,art] of [['Lueckentext','luecken'],['Luckentext','luecken'],['schÄtzen','schaetzen'],['Ja/Nein','janein'],['word cloud','wortwolke'],['  MATHE  median ','daten'],['tps','tps']])
    assert.equal(formatTreffer(q,'sammlung')[0]?.art,art,q);
  for (const w of ['','   ','?!!','xxxyyyzzz']) assert.deepEqual(formatTreffer(w,'sammlung'),[]);
});
test('Ziel, Zeit, Gerät und Sozialform begrenzen die Ergebnisse auch bei exakter Suche', () => {
  assert.equal(formatTreffer('PowerPoint','sammlung',{...leer,Ziel:'Diskussion',Sozialform:'Gruppe'}).length,1);
  for (const wahl of [{Zeit:'bis 5 Min.'},{Ziel:'Einstieg'},{Geräte:'ohne Handys'},{Sozialform:'Einzeln'}])
    assert.deepEqual(formatTreffer('Galerie','sammlung',{...leer,...wahl}),[]);
  assert.deepEqual(formatTreffer('Fragenfolge','sammlung',{...leer,Zeit:'bis 5 Min.'}),[]);
});
test('Kacheltexte lassen sich mit Synonymen kombinieren, ohne die Filter zu umgehen', () => {
  const hinweis = (art: string) => art === 'galerie' ? 'Gruppenergebnisse als Datei oder Beitrag zeigen' : undefined;
  assert.equal(formatTreffer('Beitrag PowerPoint','sammlung',leer,hinweis)[0]?.art,'galerie');
  assert.deepEqual(formatTreffer('Beitrag PowerPoint','sammlung',{...leer,Zeit:'bis 5 Min.'},hinweis),[]);
});
