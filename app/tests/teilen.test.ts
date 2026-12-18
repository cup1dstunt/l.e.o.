// Aktivitäten teilen (E241): Umschlag, Positivliste, Export–Import–Export, Fehlerfälle. Nur erfundene Testdaten.
// Aufruf: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { exportieren, lesen, uebernehmen, dateiname, FORMAT, VERSION, MAX_DATEI_BYTES, MAX_AKTIVITAETEN, aktivitaetAus } from '../src/lib/teilen.ts';
import { rundeAusText, KI_BEISPIEL, rundeAlsText } from '../src/lib/wettkampf.ts';
import type { MitRunde, MitVorlage } from '../src/lib/typen.ts';

const T = '2026-12-14T08:00:00.000Z';
const bild = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/';

/** Quiz mit allen Quizarten, Level, Risiko und Zusatzfeldern; dazu absichtlich eingeschleuste private Felder in Unterobjekten. */
function quiz(): MitRunde {
  const e = rundeAusText(KI_BEISPIEL, 'quiz');
  assert.equal(e.fehler.length, 0, e.fehler.join(' | '));
  const folien: MitVorlage[] = [
    ...e.folien,
    { art: 'frei', text: 'Nenne ein Beispiel', muster: ['Regen', 'Schnee'], stufe: 2 },
    { art: 'schaetzen', text: 'Wie viele Liter?', richtig: 150, toleranz: 20 }
  ];
  (folien[0] as unknown as Record<string, unknown>).klasse = 'PRIVAT-KLASSE-9a';
  (folien[0] as unknown as Record<string, unknown>).misch = [1, 0];
  return {
    id: 'q1', art: 'quiz', titel: 'Wasser im Alltag', fach: 'Englisch', folien, sek: 20, tempo: true, knapp: true,
    stufen: [{ name: 'Start', faktor: 1 }, { name: 'Profi', faktor: 2 }],
    erstellt: T, geaendert: T,
    gelaufen: [{ datum: '2026-12-01', klasse: 'PRIVAT-KLASSE-9a', anteil: 0.7 }]
  };
}
function lesenRunde(): MitRunde {
  return {
    id: 'l1', art: 'lesen', titel: 'Business Letter', folien: [], lesetext: 'Dear Ms Test,\n\nthank you for your offer.', lesezeit: 2, team: 3,
    aufgaben: [
      { art: 'auswahl', text: 'Who writes?', optionen: ['A', 'B'], richtig: 1 },
      { art: 'wort', text: 'Find the greeting', woerter: ['Dear', 'Hello'] },
      { art: 'wfn', text: 'The offer is rejected.', richtig: 1 }
    ],
    erstellt: T, geaendert: T
  };
}
const alleArten: MitVorlage[] = [
  { art: 'umfrage', text: 'Welche?', optionen: ['a', 'b'] },
  { art: 'janein', text: 'Gut?' }, { art: 'skala', text: 'Wie sicher?' }, { art: 'wortwolke', text: 'Ein Wort', max: 2 },
  { art: 'frei', text: 'Meinung' }, { art: 'fragen', text: 'Fragen?' }, { art: 'ampel', text: 'Wie geht es?' }, { art: 'linie', text: 'These', vorher: 3 },
  { art: 'galerie', text: 'Zeigt', abgabe: 'beides' }, { art: 'feedback', text: 'Feedback', optionen: ['Klar', 'Frei'] },
  { art: 'themen', text: 'Themen', optionen: ['A', 'B'], plaetze: 2 }, { art: 'quiz', text: 'Frage', optionen: ['x', 'y'], richtig: 0 },
  { art: 'schaetzen', text: 'Zahl', richtig: 3.5 }, { art: 'reihenfolge', text: 'Ordne', optionen: ['1', '2', '3'] },
  { art: 'zuordnen', text: 'Ordne zu', optionen: ['Hund', 'Rose'], kategorien: ['Tier', 'Pflanze'], loesung: [0, 1] },
  { art: 'bildpunkt', text: 'Wo?', bild }, { art: 'mindmap', text: 'Jobs', optionen: ['Skills', 'Tools'] },
  { art: 'escape', text: 'Codes', optionen: ['Eins', 'Zwei'], antwortenSoll: ['red|rot', 'blue'], tipps: ['warm', ''] },
  { art: 'duell', text: 'Übersetze', optionen: ['rot', 'blau'], antwortenSoll: ['red', 'blue'] },
  { art: 'tps', text: 'Auftrag', optionen: ['Denken', 'Tauschen', 'Teilen'] }, { art: 'interview', text: 'Interview', optionen: ['Was?'] },
  { art: 'peer', text: 'Feedback geben', optionen: ['Gut?', 'Weiter?'] }, { art: 'werkstatt', text: 'Schreiben', optionen: ['Prüfe', 'Ergänze'] },
  { art: 'belege', text: 'Markiere', optionen: ['S1', 'S2', 'S3'], loesung: [0, 2] },
  { art: 'fehler', text: 'Finde Fehler', optionen: ['He go', 'She runs'], korrekturen: ['He goes', ''] },
  { art: 'argumente', text: 'These' }, { art: 'karten', text: 'Sortiere', optionen: ['a', 'b'], kategorien: ['K1', 'K2'] },
  { art: 'mehrfach', text: 'Mehrere', optionen: ['a', 'b', 'c'], loesung: [0, 1] }, { art: 'budget', text: 'Verteile', optionen: ['a', 'b'], budget: 5 },
  { art: 'luecken', text: 'Ich ___ gern und er ___ auch.', luecken: ['singe|singe ich', 'singt'] }
];
const folge = (): MitRunde => ({ id: 'f1', art: 'folge', titel: 'Alle Arten', folien: structuredClone(alleArten), erstellt: T, geaendert: T });
const einzel = (): MitRunde => ({ id: 'f2', art: 'folge', titel: 'Eine Umfrage', folien: [{ art: 'umfrage', text: 'Q?', optionen: ['ja', 'nein'] }], fach: 'Politik', erstellt: T, geaendert: T });

function ex(r: MitRunde[]) {
  const e = exportieren(r);
  assert.ok(e.ok, e.ok ? '' : e.fehler.join(' | '));
  return e as Extract<ReturnType<typeof exportieren>, { ok: true }>;
}
let zaehler = 0;
const neueId = () => 'n' + ++zaehler;

test('Umschlag mit Format, Version und Aktivitäten, ohne Nutzungsdaten', () => {
  const e = ex([quiz()]);
  assert.equal(e.umschlag.format, FORMAT);
  assert.equal(e.umschlag.version, VERSION);
  assert.equal(e.umschlag.aktivitaeten.length, 1);
  const a = e.umschlag.aktivitaeten[0] as unknown as Record<string, unknown>;
  for (const k of ['erstellt', 'geaendert', 'gelaufen']) assert.ok(!(k in a), k);
  assert.ok(!e.text.includes('PRIVAT'), 'private Marker in Unterobjekten dürfen nie in die Datei');
  assert.ok(!e.text.includes('2026-12-01') && !e.text.includes(T), 'keine Zeitstempel der Nutzung');
  assert.ok(!/"misch"|"klasse"/.test(e.text));
  const was = e.ausgelassen.map((x) => x.was).join(' | ');
  assert.match(was, /Einsatzverlauf/);
  assert.match(was, /Zeitstempel/);
  assert.match(was, /Feld „klasse“/, 'Unbekanntes Feld wird sichtbar gemeldet');
  assert.ok(e.umfang.loesungen);
});

test('Quiz bleibt inhaltlich vollständig (Reihenfolge, Level, Risiko, Zeiten, Musterlösungen)', () => {
  const q = quiz();
  const a = ex([q]).umschlag.aktivitaeten[0];
  assert.deepEqual(a.folien.map((f) => f.text), q.folien.map((f) => f.text));
  assert.deepEqual(a.folien.map((f) => [f.art, f.stufe, f.risiko, f.sek]), q.folien.map((f) => [f.art, f.stufe, f.risiko, f.sek]));
  assert.deepEqual(a.stufen, q.stufen);
  assert.deepEqual([a.sek, a.tempo, a.knapp, a.fach], [20, true, true, 'Englisch']);
  assert.deepEqual(a.folien.at(-2)?.muster, ['Regen', 'Schnee']);
  assert.equal(a.folien.at(-1)?.toleranz, 20);
  assert.equal(rundeAlsText({ ...q, folien: a.folien, stufen: a.stufen }).length > 100, true);
});

test('Alle Formate: Export–Import–Export ist gleich, Import ist gleich der Quelle', () => {
  const quellen = [quiz(), lesenRunde(), folge(), einzel()];
  const e1 = ex(quellen);
  const l = lesen(e1.text);
  assert.ok(l.ok, l.ok ? '' : l.fehler.join(' | '));
  if (!l.ok) return;
  assert.deepEqual(l.vorschau.map((v) => v.art), ['quiz', 'lesen', 'folge', 'folge']);
  const { neu } = uebernehmen([], l.aktivitaeten, [0, 1, 2, 3], T, neueId);
  assert.equal(neu.length, 4);
  const e2 = ex([...neu].reverse()); // neueste zuerst in der Sammlung, Datei behält die Reihenfolge der Quelle
  assert.equal(e2.text, e1.text, 'zweiter Export identisch');
  // Lesen: Text, Aufgaben, Zeiten, Teams bleiben
  const le = e2.umschlag.aktivitaeten[1];
  assert.deepEqual([le.lesetext, le.lesezeit, le.team, le.aufgaben?.length], [lesenRunde().lesetext, 2, 3, 3]);
  // Bild bleibt als eingebettetes Material
  assert.equal(e2.umschlag.aktivitaeten[2].folien.find((f) => f.art === 'bildpunkt')?.bild, bild);
  assert.equal(e2.umfang.bilder, 1);
});

test('Jede Fragenart einzeln: Positivliste lässt nur Inhalt durch', () => {
  for (const f of alleArten) {
    const r: MitRunde = { id: 'x', art: 'folge', titel: 'T', folien: [{ ...structuredClone(f), nr: 3, antworten: [{ wert: 1 }], note: 'PRIVAT' } as MitVorlage], erstellt: T, geaendert: T };
    const e = ex([r]);
    assert.ok(!e.text.includes('PRIVAT') && !/"nr"|"antworten"/.test(e.text), f.art);
    const l = lesen(e.text);
    assert.ok(l.ok, f.art + (l.ok ? '' : l.fehler.join(' | ')));
  }
});

test('Doppelte Titel: Import hängt Zähler an, nichts wird überschrieben', () => {
  const vorhanden = [einzel(), { ...einzel(), id: 'f3', titel: 'Andere' }];
  const l = lesen(ex([einzel(), einzel()]).text, vorhanden);
  assert.ok(l.ok);
  if (!l.ok) return;
  assert.equal(l.vorschau[0].konflikt, 'gleich');
  const { neu } = uebernehmen(vorhanden, l.aktivitaeten, [0, 1], T, neueId);
  assert.deepEqual(neu.map((r) => r.titel).sort(), ['Eine Umfrage (2)', 'Eine Umfrage (3)']);
  const alle = [...vorhanden, ...neu].map((r) => r.titel.toLowerCase());
  assert.equal(new Set(alle).size, alle.length);
  assert.equal(neu.length, 2);
  assert.equal(vorhanden[0].titel, 'Eine Umfrage', 'Vorhandenes unverändert');
  const titelNur = lesen(ex([{ ...einzel(), folien: [{ art: 'umfrage', text: 'Anders?', optionen: ['a', 'b'] }] }]).text, vorhanden);
  assert.ok(titelNur.ok && titelNur.vorschau[0].konflikt === 'titel');
});

test('Neue Kennungen, eine Kopie hat nichts mit der Quelle zu tun', () => {
  const l = lesen(ex([quiz(), lesenRunde()]).text);
  assert.ok(l.ok);
  if (!l.ok) return;
  const vorhanden = [{ ...einzel(), id: 'n1' }];
  zaehler = 0;
  const { neu, idKarte } = uebernehmen(vorhanden, l.aktivitaeten, [1, 0], T, neueId);
  assert.deepEqual(Object.keys(idKarte).sort(), ['a1', 'a2']);
  assert.ok(neu.every((r) => r.id !== 'n1' && !/^a\d$/.test(r.id)));
  assert.equal(new Set(neu.map((r) => r.id)).size, 2);
  assert.ok(neu.every((r) => r.erstellt === T && r.geaendert === T && !r.gelaufen));
  neu[1].folien[0].text = 'geändert';
  assert.notEqual(l.aktivitaeten[0].folien[0].text, 'geändert');
});

test('Auswahl: nur gewählte Aktivitäten werden angelegt, leere Auswahl legt nichts an', () => {
  const l = lesen(ex([quiz(), lesenRunde(), einzel()]).text);
  assert.ok(l.ok);
  if (!l.ok) return;
  assert.equal(uebernehmen([], l.aktivitaeten, [1], T, neueId).neu.length, 1);
  assert.equal(uebernehmen([], l.aktivitaeten, [], T, neueId).neu.length, 0);
  assert.equal(uebernehmen([], l.aktivitaeten, [9], T, neueId).neu.length, 0);
});

function datei(mut: (u: Record<string, any>) => void, r: MitRunde[] = [einzel()]) {
  const u = JSON.parse(ex(r).text);
  mut(u);
  return JSON.stringify(u);
}
function fehlt(text: string, muster: RegExp) {
  const l = lesen(text);
  assert.equal(l.ok, false);
  if (!l.ok) assert.match(l.fehler.join(' | '), muster);
}

test('Ungültige Dateien werden verständlich abgelehnt, ohne Teilimport', () => {
  fehlt('', /leer/);
  fehlt('{kaputt', /keine gültige/);
  fehlt('[1,2]', /Format nicht erkannt/);
  fehlt('{"format":"anderes"}', /Format nicht erkannt/);
  fehlt(datei((u) => { u.version = 2; }), /Version 2.*Version 1/);
  fehlt(datei((u) => { u.version = 'x'; }), /Version/);
  fehlt(datei((u) => { u.aktivitaeten = []; }), /keine Aktivität/);
  fehlt(datei((u) => { u.aktivitaeten[0].art = 'wahl'; }), /unbekanntes Format/);
  fehlt(datei((u) => { u.aktivitaeten[0].folien[0].art = 'skript'; }), /unbekannte Art/);
  fehlt(datei((u) => { delete u.aktivitaeten[0].titel; }), /Titel fehlt/);
  fehlt(datei((u) => { u.aktivitaeten[0].titel = 'x'.repeat(121); }), /zu lang/);
  fehlt(datei((u) => { u.aktivitaeten[0].id = 'a b'; }), /Kennung/);
  fehlt(datei((u) => { u.aktivitaeten.push(structuredClone(u.aktivitaeten[0])); }), /doppelt/);
  fehlt(datei((u) => { u.aktivitaeten[0].folien[0].optionen = ['nur eine']; }), /Antwort/);
  fehlt(datei((u) => { u.aktivitaeten[0].folien = []; }), /mindestens eine Frage/);
  fehlt(datei((u) => { u.aktivitaeten[0].folien[0].text = 'a\u0000b'; }), /Steuerzeichen/);
  // Teilimport: eine kaputte Aktivität unter guten
  const gemischt = datei((u) => { u.aktivitaeten.push({ ...structuredClone(u.aktivitaeten[0]), id: 'zz', art: 'quiz', folien: [] }); });
  fehlt(gemischt, /Quiz braucht/);
});

test('Referenzen werden geprüft (richtig, Zuordnung, Level, Lösungsmarkierung)', () => {
  const q = () => ex([quiz()]);
  const mut = (f: (a: any) => void) => { const u = JSON.parse(q().text); f(u.aktivitaeten[0]); return JSON.stringify(u); };
  const i = JSON.parse(q().text).aktivitaeten[0].folien.findIndex((f: any) => f.art === 'quiz');
  fehlt(mut((a) => { a.folien[i].richtig = 9; }), /richtige Antwort/);
  fehlt(mut((a) => { a.folien[i].stufe = 9; }), /Level/);
  fehlt(mut((a) => { a.stufen[0].faktor = 99; }), /Faktor/);
  fehlt(mut((a) => { a.folien.at(-1).toleranz = -1; }), /Toleranz/);
  const z = ex([folge()]);
  const mz = (art: string, f: (v: any) => void) => { const u = JSON.parse(z.text); f(u.aktivitaeten[0].folien.find((v: any) => v.art === art)); return JSON.stringify(u); };
  fehlt(mz('zuordnen', (v) => { v.loesung = [0, 5]; }), /Zuordnung/);
  fehlt(mz('zuordnen', (v) => { v.loesung = [0]; }), /Zuordnung/);
  fehlt(mz('belege', (v) => { v.loesung = [7]; }), /Lösungsmarkierung/);
  fehlt(mz('luecken', (v) => { v.luecken = ['nur eine']; }), /Lösung/);
  fehlt(mz('luecken', (v) => { v.text = Array(22).fill('x ___').join(' '); v.luecken = Array(22).fill('a'); }), /1 bis 20 Lücken/);
  fehlt(mz('bildpunkt', (v) => { v.bild = 'https://example.org/x.jpg'; }), /JPEG/);
  fehlt(mz('bildpunkt', (v) => { v.bild = 'data:image/svg+xml;base64,AAAA'; }), /JPEG/);
  fehlt(mz('budget', (v) => { v.budget = 7; }), /Punktebudget/);
  const l = ex([lesenRunde()]);
  const ml = (f: (a: any) => void) => { const u = JSON.parse(l.text); f(u.aktivitaeten[0]); return JSON.stringify(u); };
  fehlt(ml((a) => { a.aufgaben[0].richtig = 5; }), /richtige Antwort/);
  fehlt(ml((a) => { a.aufgaben = []; }), /mindestens eine Aufgabe/);
  fehlt(ml((a) => { delete a.lesetext; }), /Lesetext/);
  fehlt(ml((a) => { a.lesetext = 'x'.repeat(12001); }), /zu lang/);
});

test('Größe, Anzahl und Verschachtelung sind begrenzt', () => {
  fehlt('x'.repeat(MAX_DATEI_BYTES + 1), /zu groß/);
  const viele = Array.from({ length: MAX_AKTIVITAETEN + 1 }, (_, i) => ({ ...einzel(), id: 'q' + i, titel: 'T' + i }));
  assert.equal(exportieren(viele).ok, false);
  fehlt(datei((u) => { u.aktivitaeten = Array.from({ length: MAX_AKTIVITAETEN + 1 }, (_, i) => ({ ...u.aktivitaeten[0], id: 'k' + i })); }), /zu viele/);
  fehlt(datei((u) => { u.aktivitaeten[0].folien = Array.from({ length: 61 }, () => structuredClone(u.aktivitaeten[0].folien[0])); }), /Höchstens 60/);
  let tief: any = 1; for (let i = 0; i < 20; i++) tief = [tief];
  fehlt(datei((u) => { u.aktivitaeten[0].folien[0].extra = tief; }), /tief/);
  let sehrTief = '['.repeat(100000) + ']'.repeat(100000);
  fehlt(sehrTief, /keine gültige|Format/);
  const grosseBilder = Array.from({ length: 60 }, () => ({ art: 'bildpunkt', text: 'Wo?', bild })) as MitVorlage[];
  assert.ok(exportieren([{ ...folge(), folien: grosseBilder }]).ok, 'kleine Bilder passen');
});

test('Private Felder in Unterobjekten in der Datei werden beim Import verworfen und gemeldet', () => {
  const text = datei((u) => {
    const a = u.aktivitaeten[0];
    a.gelaufen = [{ klasse: 'PRIVAT-KLASSE' }]; a.rundencode = '123456'; a.token = 'PRIVAT-TOKEN'; a.namen = ['PRIVAT-NAME'];
    a.folien[0].antworten = [{ wer: 'PRIVAT-NAME' }]; a.folien[0].klasse = 'PRIVAT-KLASSE'; a.folien[0].teams = [1, 2];
    a.zugang = { passwort: 'PRIVAT-PW' };
  });
  const l = lesen(text);
  assert.ok(l.ok);
  if (!l.ok) return;
  assert.ok(!JSON.stringify(l.aktivitaeten).includes('PRIVAT'));
  assert.ok(l.ignoriert.length >= 6, l.ignoriert.join('; '));
  assert.ok(!l.ignoriert.join(' ').includes('PRIVAT'), 'gemeldet werden Feldnamen, keine Werte');
  const { neu } = uebernehmen([], l.aktivitaeten, [0], T, neueId);
  assert.ok(!JSON.stringify(neu).includes('PRIVAT'));
  assert.ok(!ex(neu).text.includes('PRIVAT'));
});

test('Nicht teilbare Einträge werden gemeldet, es entsteht keine Teildatei', () => {
  const leer: MitRunde = { id: 'e', art: 'quiz', titel: 'Leeres Quiz', folien: [], erstellt: T, geaendert: T };
  const e = exportieren([einzel(), leer]);
  assert.equal(e.ok, false);
  if (!e.ok) assert.match(e.fehler.join(' '), /Leeres Quiz.*mindestens eine Frage/);
  assert.equal(exportieren([]).ok, false);
});

test('Teams und Vorher-Bezug werden als nicht übertragbar gemeldet', () => {
  const r = folge();
  (r.folien[0] as MitVorlage).teams = [0, 1];
  const e = ex([r]);
  const was = e.ausgelassen.map((x) => x.was).join(' | ');
  assert.match(was, /Teameinteilung/);
  assert.match(was, /Vorher-Frage/);
  assert.ok(!/"vorher"|"teams"/.test(e.text));
});

test('Im Quiz sind nur Quizarten erlaubt, Quiz-Felder nicht in Fragenfolgen', () => {
  const r = folge();
  r.art = 'quiz';
  assert.equal(exportieren([r]).ok, false);
  const f = folge();
  (f.folien[0] as MitVorlage).sek = 30;
  const e = ex([f]);
  assert.ok(!/"sek"/.test(e.text));
  assert.ok(e.ausgelassen.some((x) => /sek/.test(x.was)));
});

test('Dateiname und Umfang', () => {
  assert.equal(dateiname(['Wasser im Alltag']), 'leo-aktivitaet-wasser-im-alltag.json');
  assert.equal(dateiname(['Übung für Größe']), 'leo-aktivitaet-uebung-fuer-groesse.json');
  assert.equal(dateiname(['A', 'B', 'C']), 'leo-aktivitaeten-3.json');
  assert.equal(dateiname(['///']), 'leo-aktivitaet.json');
  const e = ex([quiz(), lesenRunde()]);
  assert.equal(e.umfang.aktivitaeten, 2);
  assert.equal(e.umfang.einheiten, quiz().folien.length + 3);
  assert.equal(ex([einzel()]).umfang.loesungen, false);
});

test('Bestehende Sammlung mit ungültigen Altdaten bricht den Vergleich nicht', () => {
  const kaputt = { id: 'k', art: 'quiz', titel: 'Kaputt', folien: [{ art: '???' }], erstellt: T, geaendert: T } as unknown as MitRunde;
  const l = lesen(ex([einzel()]).text, [kaputt]);
  assert.ok(l.ok);
  assert.equal(aktivitaetAus(kaputt, 'x').a, undefined);
});

test('Reihenfolge allein enthält die Lösung in den Optionen', () => {
  const r: MitRunde = { id:'sort', titel:'Ablauf', art:'folge', erstellt:T, geaendert:T,
    folien:[{ art:'reihenfolge', text:'Sortiere', optionen:['Anfang','Mitte','Ende'] }] };
  const datei = exportieren([r]);
  assert.ok(datei.ok);
  assert.equal(datei.umfang.loesungen, true);
  const v = lesen(datei.text);
  assert.ok(v.ok);
  assert.equal(v.vorschau[0].loesungen, true);
});
