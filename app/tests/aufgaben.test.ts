// Aufgabensuche in Strg+K (E232): Katalog, Rangfolge, Umlaute, Module, Kontext, Namensschutz, Klassenwahl
// Aufruf: npm test
import { aufgabenFinden, aufgabeZiel, klassenWahl, normal, AUFGABEN } from '../src/lib/aufgaben.ts';
import type { Kurs } from '../src/lib/typen.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}
const ids = (e: string, opt?: Parameters<typeof aufgabenFinden>[2], module?: Record<string, boolean>) => aufgabenFinden({ module } as never, e, opt).map((x) => x.aufgabe.id);
const erste = (e: string) => aufgabenFinden(undefined, e)[0];

// Normalisierung
gleich('Umlaute und Satzzeichen', normal('  Sitzplan ÄNDERN! '), 'sitzplan aendern');
gleich('ß und Prozent', normal('Größe 30%'), 'groesse 30 prozent');

// Jede Tätigkeit exakt über Anzeigetext und jedes Synonym
for (const a of AUFGABEN) {
  gleich(`exakt ${a.text}`, [erste(a.text)?.aufgabe.id, erste(a.text)?.rang], [a.id, 1]);
  for (const w of a.woerter) gleich(`Synonym „${w}“`, erste(w)?.aufgabe.id, a.id);
}

// Beispiele aus dem Auftrag
gleich('quiz erstellen', ids('quiz erstellen')[0], 'quiz');
gleich('nachschreiber eintragen', ids('nachschreiber eintragen')[0], 'nachschreiben');
gleich('sitzplan ändern', ids('sitzplan ändern')[0], 'sitzplan');
gleich('sitzplan aendern (ae)', ids('sitzplan aendern')[0], 'sitzplan');
gleich('Plätze tauschen / plaetze tauschen', [ids('Plätze tauschen')[0], ids('plaetze tauschen')[0]], ['sitzplan', 'sitzplan']);
gleich('30 % Fehlzeiten', ids('30 %')[0], 'fehlzeiten');

// Rangfolge: exakt vor Wendungsanfang vor Wortkombination
gleich('Wendungsanfang „sitzpl“', erste('sitzpl')?.rang, 2);
gleich('Wortkombination „eintragen nachschreiber“', [erste('eintragen nachschreiber')?.aufgabe.id, erste('eintragen nachschreiber')?.rang], ['nachschreiben', 3]);
gleich('„umfrage“ exakt vor Wortkombination', ids('umfrage')[0], 'umfrage');
gleich('„klausur“: verpasst und eintragen, exakt keiner', ids('klausur').sort(), ['nachschreiben', 'note']);
gleich('höchstens 3', ids('e').length, 0);
gleich('höchstens 3 bei breitem Wort', ids('eintragen').length <= 3, true);
gleich('max einstellbar', ids('eintragen', { max: 1 }).length, 1);
gleich('zu kurz: nichts', ids('qu'), []);
gleich('Unsinn: nichts', ids('xylophon spielen'), []);

// Modul aus: keine Aufgabe
gleich('Interaktiv aus', ids('quiz erstellen', undefined, { interaktiv: false }), []);
gleich('Sitzplan aus', ids('sitzplan ändern', undefined, { sitzplan: false }), []);
gleich('Nachschreiben aus', ids('nachschreiber eintragen', undefined, { nachschreiben: false }), []);

// Kontext
gleich('Kontexte', Object.fromEntries(AUFGABEN.map((a) => [a.id, a.kontext])), { quiz: 'keiner', umfrage: 'keiner', nachschreiben: 'fall', sitzplan: 'klasse', note: 'klasse', stunde: 'klasse', fehlzeiten: 'klasse', zeugnis: 'klasse' });

// Namensschutz: Schülerin „Note“ (Wort beginnt mit der Eingabe) -> nur exakte Tätigkeit
const namen = new Set(['mia', 'note', 'lena', 'nachtigall']);
gleich('Name „note“: keine Aufgabe', ids('note', { namen }), []);
gleich('Name „nach“: keine Aufgabe', ids('nach', { namen }), []);
gleich('ohne Namen: „nach“ findet Nachschreiben', ids('nach')[0], 'nachschreiben');
gleich('Name, aber exakte Tätigkeit: „nachschreiben“', ids('nachschreiben', { namen }), ['nachschreiben']);
gleich('Name in zwei Wörtern: „note eintragen“ bleibt', ids('note eintragen', { namen })[0], 'note');

// Ziele (lesen nur, kein Kontext -> feste Seite)
const a = (id: string) => AUFGABEN.find((x) => x.id === id)!;
gleich('Ziel Quiz', aufgabeZiel(a('quiz')), '/planung?reiter=interaktiv&neu=quiz');
gleich('Ziel Umfrage', aufgabeZiel(a('umfrage')), '/planung?reiter=interaktiv&neu=umfrage');
gleich('Ziel Sitzplan', aufgabeZiel(a('sitzplan'), { kurse: [] }, 'k1'), '/sitzplan/k1');
gleich('Ziel Note', aufgabeZiel(a('note'), { kurse: [] }, 'k1'), '/kurs/k1');
gleich('Ziel Fehlzeiten', aufgabeZiel(a('fehlzeiten'), { kurse: [] }, 'k1'), '/anwesenheit/k1');
gleich('Ziel Zeugnisliste', aufgabeZiel(a('zeugnis'), { kurse: [] }, 'k1'), '/halbjahr/k1?ansicht=liste');
gleich('Ziel Stunde ohne Plan: Stundenliste', aufgabeZiel(a('stunde'), { kurse: [] }, 'k1', '2026-12-14'), '/planung/k1?ansicht=stunden');

// Klassenwahl: zuletzt genutzte zuerst, gleichnamige unterscheidbar, archivierte nicht
const k = (id: string, klasse: string, fach: string, raum = '', extra: Partial<Kurs> = {}) => ({ id, name: `${klasse} ${fach}`, klasse, fach, raum, ...extra }) as unknown as Kurs;
const kurse = [k('a', '2FOS 25-1', 'Englisch', '2.14'), k('b', '2FOS 25-1', 'Englisch', '3.01'), k('c', 'BFS 24', 'Deutsch'), k('d', 'Alt', 'Mathe', '', { archiviert: '2026-07-01' })];
const w = klassenWahl(kurse, ['c']);
gleich('zuletzt genutzt zuerst', w[0]?.id, 'c');
gleich('archivierte nicht', w.some((x) => x.id === 'd'), false);
gleich('Text Klasse · Fach', w[0]?.text, 'BFS 24 · Deutsch');
gleich('gleichnamige unterscheidbar', new Set(w.filter((x) => x.text === '2FOS 25-1 · Englisch').map((x) => x.neben)).size, 2);
gleich('zuletzt-Hinweis', w[0]?.neben.startsWith('zuletzt genutzt'), true);

console.log(`aufgaben: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
