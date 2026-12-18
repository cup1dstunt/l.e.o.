// Prüft die Auswahl der Karteninhalte (reine Funktionen, synthetische Daten).
import { kartenAuswahl, kartenFuerDruck, kartenText } from '../src/lib/methodenkarten.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

// Leere Methode, fremde Methode, kein Plan
gleich('leer', kartenAuswahl('stationen', { liste: '  \n\n' }).leer, true);
gleich('kein Plan', kartenAuswahl('stationen', undefined).leer, true);
gleich('Fishbowl hat keine Karten', kartenAuswahl('fishbowl', { liste: 'A\nB' }).leer, true);

// Einzelne Station: nur vorhandene Angaben
const eine = kartenAuswahl('stationen', { liste: 'Vocabulary' });
gleich('eine Station', eine.karten, [{ id: '0', art: 'stationen', kopf: 'Station 1', titel: 'Vocabulary', tag: 'Pflicht' }]);

// Sieben gemischte Stationen: Reihenfolge, Pflicht/Wahl, Dauer, alte Schreibweisen, Auftrag je Zeile und gemeinsam
const sieben = kartenAuswahl('stationen', {
  liste: ['Lesen – Text A lesen · 10 Min.', 'Wörter · 5 Min. *', 'Quiz (Wahl)', 'Hörtext · 8 Min.', 'Schreiben – Ein Fazit · 15 Min.', 'Spiel *', 'Abschluss'].join('\n'),
  auftrag: 'Arbeite leise.', material: 'Arbeitsblatt 3', reihenfolge: 'frei'
});
gleich('sieben Karten', sieben.karten.length, 7);
gleich('Reihenfolge', sieben.karten.map((k) => k.titel), ['Lesen', 'Wörter', 'Quiz', 'Hörtext', 'Schreiben', 'Spiel', 'Abschluss']);
gleich('Pflicht/Wahl', sieben.karten.map((k) => k.tag), ['Pflicht', 'Wahl', 'Wahl', 'Pflicht', 'Pflicht', 'Wahl', 'Pflicht']);
gleich('Dauer', sieben.karten.map((k) => k.dauer), ['10 Min.', '5 Min.', undefined, '8 Min.', '15 Min.', undefined, undefined]);
gleich('Auftrag Station 1', sieben.karten[0].auftrag, 'Text A lesen\nArbeite leise.');
gleich('Auftrag Station 2 nur gemeinsam', sieben.karten[1].auftrag, 'Arbeite leise.');
gleich('Reihenfolge-Hinweis', sieben.karten[0].reihenfolge, 'Reihenfolge frei wählbar');

// Gruppenpuzzle: Rückkehrauftrag nur wenn hinterlegt
const gp = kartenAuswahl('gruppenpuzzle', { liste: 'Tourismus und Jobs – Fasse zusammen\nUmwelt', auftrag: 'Lest Text B.', groesse: '3–4' });
gleich('Expertenkarten', gp.karten.map((k) => [k.titel, k.auftrag, k.groesse, k.rueckkehr]), [['Tourismus und Jobs', 'Fasse zusammen\nLest Text B.', '3–4', undefined], ['Umwelt', 'Lest Text B.', '3–4', undefined]]);
const gp2 = kartenAuswahl('gruppenpuzzle', { liste: 'A', rueckkehr: 'Erklärt euer Thema.' });
gleich('Rückkehr hinterlegt', gp2.karten[0].rueckkehr, 'Erklärt euer Thema.');
gleich('Rückkehr leer', kartenAuswahl('gruppenpuzzle', { liste: 'A', rueckkehr: '  ' }).karten[0].rueckkehr, undefined);

// Rollen: eigene Rollen, Aufgaben, Sätze
const r = kartenAuswahl('rollen', { liste: 'Moderation – Leitet das Gespräch\nZeitkontrolle\nSprachbeobachtung – Notiert Fachwörter' });
gleich('Rollen', r.karten.map((k) => [k.titel, k.aufgaben]), [['Moderation', 'Leitet das Gespräch'], ['Zeitkontrolle', undefined], ['Sprachbeobachtung', 'Notiert Fachwörter']]);
const alle = r.karten.map((k) => k.id);
gleich('3 Sätze', kartenFuerDruck(r.karten, alle, 3).length, 9);
gleich('Sätze begrenzt', kartenFuerDruck(r.karten, alle, 99).length, 30);
gleich('Sätze mindestens 1', kartenFuerDruck(r.karten, alle, 0).length, 3);
gleich('Auswahl einzelner Karten', kartenFuerDruck(r.karten, ['1'], 2).map((k) => k.titel), ['Zeitkontrolle', 'Zeitkontrolle']);
gleich('Ids der Sätze eindeutig', new Set(kartenFuerDruck(r.karten, alle, 3).map((k) => k.id)).size, 9);
gleich('Sätze nur bei Rollen', kartenFuerDruck(sieben.karten, sieben.karten.map((k) => k.id), 4).length, 7);
gleich('nichts gewählt', kartenFuerDruck(r.karten, [], 1), []);

// Positivliste: fremde Felder (Namen, Notizen, Lösungen, Zugang) kommen nie auf eine Karte
const heimlich: any = { liste: 'Station A', gruppen: [['Anna Muster']], notiz: 'Max ist schwierig', loesung: 'Lösung: 42', zugang: 'Passwort: geheim', code: 'ABCD-1234', link: 'https://leo.intern/x' };
gleich('keine fremden Felder', JSON.stringify(kartenAuswahl('stationen', heimlich)).match(/Anna|Max|Lösung|Passwort|ABCD|leo\.intern/), null);

// Links werden entfernt und gemeldet
const l = kartenAuswahl('stationen', { liste: 'Lesen', material: 'Heft und https://schule.intern/pad?token=abc oder 192.168.0.5/x', auftrag: 'Siehe www.beispiel.de/geheim' });
gleich('Link entfernt', [l.karten[0].material, l.karten[0].auftrag], ['Heft und oder', 'Siehe']);
gleich('Hinweise', l.hinweise.length, 2);
gleich('nur Link → kein Feld', kartenAuswahl('stationen', { liste: 'A', material: 'http://x.de' }).karten[0].material, undefined);

// Sehr lange Wörter bleiben vollständig; Steuerzeichen raus
const lang = 'Donaudampfschifffahrtsgesellschaftskapitänsmützenabzeichenwerkstatt'.repeat(3);
gleich('langes Wort vollständig', kartenAuswahl('rollen', { liste: lang + ' – ' + lang }).karten[0].aufgaben, lang);
gleich('Steuerzeichen', kartenText('a\u0007b‮c').text, 'abc');
gleich('lange Aufträge vollständig', kartenAuswahl('stationen', { liste: 'A', auftrag: 'x '.repeat(3000).trim() }).karten[0].auftrag?.length, 5999);

// Eingabe wird nicht verändert
const plan = { liste: 'A\nB', auftrag: 'x' };
const kopie = JSON.stringify(plan);
kartenAuswahl('stationen', plan);
gleich('Plan unverändert', JSON.stringify(plan), kopie);

// MEDIAN-Vorlagen (Dezember 2026): Begriffskarten, Fragen, Ablaufkarte und Grafiz-Blatt
import { KARTEN_METHODEN, BEGRIFF_METHODEN, ABLAUF, GRAFIZ_FUSSNOTE } from '../src/lib/methodenkarten.ts';
import { PLANMETHODEN, METHODEN } from '../src/lib/planungshilfe.ts';
import { readFileSync, existsSync } from 'node:fs';
gleich('neue Methoden sind Kartenmethoden', ['sortieraufgabe', 'dreiergespraech', 'netzwerkspiel', 'strukturlegen', 'partnerinterview', 'grafiz'].every((id) => (KARTEN_METHODEN as readonly string[]).includes(id)), true);
gleich('jede Kartenmethode ist planbar', KARTEN_METHODEN.every((id) => PLANMETHODEN.some((m) => m.id === id) && METHODEN.some((m) => m.id === id)), true);
gleich('jede Begriffsmethode hat Ablauf', [...BEGRIFF_METHODEN, 'partnerinterview'].every((id) => (ABLAUF[id]?.length ?? 0) >= 3), true);
for (const id of [...BEGRIFF_METHODEN, 'partnerinterview'] as const) {
  const b = kartenAuswahl(id, { liste: 'Alpha – Hinweis A\nBeta\n\n  \nGamma' });
  gleich(id + ' Ablauf zuerst, dann je Eintrag eine Karte', b.karten.map((k) => k.kopf), ['Ablauf', ...Array(3).fill(id === 'partnerinterview' ? 'Frage' : 'Begriff')]);
  gleich(id + ' Hinweis je Zeile', [b.karten[1].titel, b.karten[1].auftrag, b.karten[2].auftrag], ['Alpha', 'Hinweis A', undefined]);
  gleich(id + ' ohne Einträge keine Karte', kartenAuswahl(id, { liste: ' ' }).leer, true);
  gleich(id + ' gemeinsamer Auftrag nur auf der Ablaufkarte', [b.karten[0].auftrag, kartenAuswahl(id, { liste: 'A', auftrag: 'Leise.' }).karten.map((k) => k.auftrag)], [undefined, ['Leise.', undefined]]);
}
// Grafiz: ohne Eintrag ein leeres Blatt, mit Einträgen ein Blatt je Zeile, nie Namen
gleich('Grafiz leeres Blatt', kartenAuswahl('grafiz', {}).karten.map((k) => [k.art, k.titel, k.fussnote]), [['grafiz', '', GRAFIZ_FUSSNOTE]]);
const gz = kartenAuswahl('grafiz', { liste: 'Markt – Zeichne den Kreislauf\nArgumentation', auftrag: 'In Paaren.' });
gleich('Grafiz Blätter', gz.karten.map((k) => [k.titel, k.auftrag]), [['Markt', 'Zeichne den Kreislauf\nIn Paaren.'], ['Argumentation', 'In Paaren.']]);
gleich('Grafiz keine fremden Felder', JSON.stringify(kartenAuswahl('grafiz', { liste: 'A', ...({ notiz: 'Anna Muster', gruppen: [['Max']] } as any) })).match(/Anna|Max/), null);
// Kein Originalwortlaut aus dem MEDIAN-Material im ausgelieferten Code
const quelle = '../material/median/text/Grafiz.txt';
if (existsSync(quelle)) {
  const original = readFileSync(quelle, 'utf8').replace(/\s+/g, ' ');
  const eigen = JSON.stringify([ABLAUF, METHODEN, PLANMETHODEN, GRAFIZ_FUSSNOTE]).replace(/\s+/g, ' ');
  const saetze = original.split(/(?<=[.!?:])\s/).map((x) => x.trim()).filter((x) => x.length > 30);
  gleich('Grafiz-Originalsätze nicht übernommen', saetze.filter((x) => eigen.includes(x)), []);
}

// Placemat-Blatt, Operatoren-Tabelle, Reflexion nach Klausur (Druckvorlagen, E249)
import { istBlatt, blattOhneListe } from '../src/lib/methodenkarten.ts';
gleich('Blattmethoden', ['grafiz', 'placemat', 'operatoren', 'klausurreflexion'].every(istBlatt) && !istBlatt('stationen'), true);
gleich('leeres Blatt erlaubt', ['grafiz', 'placemat', 'klausurreflexion'].every(blattOhneListe) && !blattOhneListe('operatoren'), true);
const pm = kartenAuswahl('placemat', {});
gleich('Placemat ohne Angaben: ein Blatt, 4 Felder', pm.karten.map((k) => [k.art, k.felder, k.impulse]), [['placemat', 4, undefined]]);
gleich('Placemat Gruppengröße', ['2', '3–4', '5', '9', 'groß'].map((g) => kartenAuswahl('placemat', { groesse: g }).karten[0].felder), [2, 3, 5, 6, 4]);
gleich('Placemat Impulse und Aufgabe', (({ impulse, auftrag }) => [impulse, auftrag])(kartenAuswahl('placemat', { liste: 'Idee\n\nBegründung', auftrag: 'Sammelt Ideen.' }).karten[0]), ['Idee · Begründung', 'Sammelt Ideen.']);
gleich('Placemat Kopien', kartenFuerDruck(pm.karten, ['0'], 5).length, 5);
gleich('Placemat Kopien begrenzt', kartenFuerDruck(pm.karten, ['0'], 50).length, 10);
const op = kartenAuswahl('operatoren', { liste: 'nennen – Aufzählen\nStellung nehmen\n\n  ' });
gleich('Operatoren Zeilen', op.karten[0].zeilen, [{ a: 'nennen', b: 'Aufzählen' }, { a: 'Stellung nehmen' }]);
gleich('Operatoren ohne Eintrag leer', kartenAuswahl('operatoren', { liste: ' ' }).leer, true);
gleich('Operatoren: ein Blatt, Hinweis zu Lehrplänen', [op.karten.length, /Lehrplan/.test(op.karten[0].fussnote ?? '')], [1, true]);
const bsp = PLANMETHODEN.find((m) => m.id === 'operatoren')!.beispiel;
gleich('Operatoren-Beispiel vollständig', kartenAuswahl('operatoren', { liste: bsp }).karten[0].zeilen?.length, bsp.split('\n').length);
const kr = kartenAuswahl('klausurreflexion', {});
gleich('Reflexion ohne Angaben: 6 leere Zeilen', [kr.karten.length, kr.karten[0].felder, kr.karten[0].zeilen], [1, 6, undefined]);
gleich('Reflexion mit Aufgaben', kartenAuswahl('klausurreflexion', { liste: 'Aufgabe 1\nAufgabe 2' }).karten[0].zeilen, [{ a: 'Aufgabe 1' }, { a: 'Aufgabe 2' }]);
gleich('Reflexion keine Namen', JSON.stringify(kartenAuswahl('klausurreflexion', { liste: 'A', ...({ notiz: 'Anna Muster' } as any) })).match(/Anna/), null);
const opQuelle = '../material/median/text/Operatoren.txt';
if (existsSync(opQuelle)) {
  const original = readFileSync(opQuelle, 'utf8').replace(/\s+/g, ' ').toLowerCase();
  const bedeutungen = bsp.split('\n').map((z) => z.split(' – ')[1]?.trim().toLowerCase()).filter((x): x is string => !!x);
  gleich('Operatoren-Bedeutungen nicht aus dem Original', bedeutungen.filter((b) => original.includes(b)), []);
}

console.log(`${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
