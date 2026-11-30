// Prüft das Vertretungsblatt (P13, E158): nächste Stunde, keine Noten auf dem Blatt, Mail-Text, Verschlüsselung. Namen erfunden.
import { naechsteStunde, vertretungsBlatt, vertretungsMail, neuerZugang, verschluesseln, entschluesseln, vertretungsLink } from '../src/lib/vertretung.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

// Montag, 30.11.2026, 10:00
const jetzt = new Date(2026, 10, 30, 10, 0);
const plan: any[] = [
  { kursId: 'k', tag: 1, beginn: '08:00', ende: '09:30', raum: 'A101' },
  { kursId: 'k', tag: 3, beginn: '11:45', ende: '13:15', raum: 'B2' }
];
gleich('Wochenplan: heute vorbei, also Mittwoch', naechsteStunde({ id: 'k' }, plan, jetzt), { datum: '2026-12-02', beginn: '11:45', ende: '13:15', raum: 'B2' });
gleich('WebUntis-Termin geht vor', naechsteStunde({ id: 'k', untisStunden: ['2026-11-30|08:00|09:30', '2026-12-01|08:00|09:30', '2026-11-30|10:15|11:45'] }, plan, jetzt), { datum: '2026-11-30', beginn: '10:15', ende: '11:45', raum: undefined });
gleich('Raum aus dem Wochenplan', naechsteStunde({ id: 'k', untisStunden: ['2026-12-07|08:00|09:30'] }, plan, jetzt)?.raum, 'A101');
gleich('ohne Stunden', naechsteStunde({ id: 'x' }, plan, jetzt), undefined);

const kurs: any = {
  id: 'k', name: 'FOS-X Englisch', klasse: 'FOS-X', fach: 'Englisch', schueler: ['a', 'b'],
  zellen: { 'l1:a': { wert: 2 } }, endnoten: { a: 3 }, leistungen: [],
  lernstoff: { '2026-11-25': { text: 'Unit 6, Text S. 80', hausaufgabe: 'S. 82 Nr. 3' } }
};
const schueler: any[] = [
  { id: 'b', vorname: 'Zora', nachname: 'Beispiel' },
  { id: 'a', vorname: 'Ada', nachname: 'Fantasia' }
];
const st = { datum: '2026-12-02', beginn: '11:45', ende: '13:15', raum: 'B2' };
const bl = vertretungsBlatt({ einstellungen: { lehrkraft: 'K. Lehrkraft' } } as any, kurs, schueler, st, { aufgabe: '  Buch S. 84 ', hinweise: ' ', mitSitzplan: false, mitStand: true });
gleich('Namen nach Nachname', bl.schueler, ['Zora Beispiel', 'Ada Fantasia']);
gleich('Aufgabe getrimmt, leere Hinweise weg', [bl.aufgabe, 'hinweise' in bl], ['Buch S. 84', false]);
gleich('Stand aus letzter Stunde', [bl.stand, bl.hausaufgabe], ['Unit 6, Text S. 80', 'S. 82 Nr. 3']);
gleich('keine Noten im Blatt', /wert|endnote|zellen|"2"|"3"/.test(JSON.stringify(bl)), false);
const ohneStand = vertretungsBlatt({ einstellungen: {} } as any, kurs, schueler, st, { aufgabe: 'x', mitSitzplan: false, mitStand: false });
gleich('Stand abschaltbar', ['stand' in ohneStand, 'lehrkraft' in ohneStand], [false, false]);

const mitLink = vertretungsMail(bl, 'https://leo.example/v/#x.y');
gleich('Betreff', mitLink.betreff, 'Vertretung FOS-X Englisch am 02.12.');
gleich('Link im Text, keine Namen', [mitLink.text.includes('https://leo.example/v/#x.y'), mitLink.text.includes('Ada')], [true, false]);
gleich('ohne Link: Namensliste im Text', vertretungsMail(bl).text.includes('Schüler (2): Zora Beispiel, Ada Fantasia'), true);

const z = neuerZugang();
gleich('Id 32 hex, Schlüssel 43 Zeichen', [/^[0-9a-f]{32}$/.test(z.id), /^[\w-]{43}$/.test(z.schluessel)], [true, true]);
gleich('Link', vertretungsLink('https://leo.example/', z.id, z.schluessel), `https://leo.example/v/#${z.id}.${z.schluessel}`);
const g = await verschluesseln(bl, z.id, z.schluessel);
gleich('Geheimtext ohne Namen', g.geheim.includes('Ada') || atob(g.geheim.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (g.geheim.length % 4)) % 4)).includes('Ada'), false);
gleich('zurück entschlüsselt', await entschluesseln(g, z.id, z.schluessel), bl);
gleich('andere Id passt nicht', await entschluesseln(g, '0'.repeat(32), z.schluessel).then(() => 'gelesen', () => 'abgelehnt'), 'abgelehnt');

console.log(`vertretung: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
