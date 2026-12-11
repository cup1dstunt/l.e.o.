// Such- und Rankinglogik (Strg+K): Inhalte (Notizen, Lernstoff, Leistungen) & Schnellaktionen
// Aufruf: npm test
import { suchen } from '../src/lib/suche.ts';
import type { Daten, Kurs, Schueler } from '../src/lib/typen.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

const schueler: Schueler[] = [
  { id: 's1', vorname: 'Lena', nachname: 'Marx', geschlecht: 'w', geburt: '2008-05-01', mailDienst: '' },
  { id: 's2', vorname: 'Deniz', nachname: 'Yilmaz', geschlecht: 'm', geburt: '2007-11-12', mailDienst: '' }
];

const kurs: Kurs = {
  id: 'k1',
  name: '2FOS 25-1 Englisch',
  klasse: '2FOS 25-1',
  fach: 'Englisch',
  raum: '2.14',
  profil: 'FOS',
  gewichte: { klausuren: 40, sonstige: 60, mitarbeit: 30, sl: 30 },
  schueler: ['s1', 's2'],
  leistungen: [
    { id: 'l1', name: '1. Klausur', art: 'Klausur', gruppe: 'klausuren', datum: '2026-10-15', gewicht: 1, klausur: { thema: 'Globalisierung' } }
  ],
  zellen: {},
  endnoten: {},
  sitzplan: { vorlage: 'reihen', spalten: 6, reihen: 5, tische: Array(30).fill(true), belegung: {} },
  stundenGehalten: 0,
  uebergang: { text: '', datum: '' },
  lernstoff: {
    '2026-11-10#08:00': {
      text: 'Modalverben Einführung',
      stand: 'Übung 3b beendet',
      hausaufgabe: 'Arbeitsblatt Seite 12'
    }
  }
};

const daten: Pick<Daten, 'schueler' | 'kurse' | 'notizen' | 'einstellungen'> = {
  schueler,
  kurse: [kurs],
  notizen: [
    { id: 'n1', schuelerId: 's1', datum: '2026-11-08', text: 'Elterngespräch wegen Praktikum vereinbart' }
  ],
  einstellungen: { navigation: 'links', theme: 'system', stundenendeHinweis: true, liveAnsicht: 'liste', sperreMinuten: 15 }
};

// Leere Eingabe: nur Hauptseiten & Klassen-Notenbuch
// Interaktiver Unterricht (E229): Neu-Aktionen und Elemente nach Titel und Fragetext
const mitDaten = { ...daten, einstellungen: { ...daten.einstellungen, mitRunden: [{ id: 'r1', art: 'folge' as const, titel: 'Einstieg Overtourism', folien: [{ art: 'wortwolke' as const, text: 'Ein Wort zu Venedig' }], erstellt: '', geaendert: '' }] } };
gleich('quiz erstellen findet Neues Quiz', suchen(mitDaten, 'quiz erstellen')[0]?.href, '/planung?reiter=interaktiv&neu=quiz');
gleich('Element nach Fragetext', suchen(mitDaten, 'venedig').some((x) => x.href === '/planung?reiter=interaktiv&id=r1'), true);
gleich('Interaktiv aus: keine Aktion', suchen({ ...mitDaten, einstellungen: { ...mitDaten.einstellungen, module: { interaktiv: false } } } as typeof mitDaten, 'quiz erstellen').some((x) => x.href?.includes('neu=quiz')), false);

const leer = suchen(daten, '');
gleich('leere Suche enthält Heute', leer.some((x) => x.text === 'Heute'), true);
gleich('leere Suche enthält Klasse · Notenbuch', leer.some((x) => x.neben === 'Klasse · Notenbuch'), true);

// Inhaltssuche: Leistungen -> Notenbuch
const klTreffer = suchen(daten, 'Globalisierung');
gleich('Leistung über Thema gefunden', klTreffer[0]?.href, '/kurs/k1?spalte=l1');

// Inhaltssuche: Lernstoff -> Planung/Stunde
const stoffTreffer = suchen(daten, 'Modalverben');
gleich('Lernstoff gefunden', stoffTreffer[0]?.href, '/planung/k1');
const haTreffer = suchen(daten, 'Arbeitsblatt');
gleich('Hausaufgabe im Lernstoff gefunden', haTreffer[0]?.text.includes('Arbeitsblatt'), true);

// Inhaltssuche: Schülernotizen -> Schülerkarte (#notizen) und als sensibel markiert
const notizTreffer = suchen(daten, 'Praktikum');
gleich('Schülernotiz gefunden, nur mit „Auch Fehlzeiten und Notizen“ verdeckt', [notizTreffer[0]?.href, notizTreffer[0]?.sensibel, notizTreffer[0]?.sensibelMehr], ['/schueler/s1?kurs=k1#notizen', undefined, true]);

// Schnellaktionen: notiz <Text>
const aktionNotiz = suchen(daten, 'notiz Lena fehlt heute');
gleich('Schnellnotiz-Aktion', aktionNotiz[0]?.aktion, { art: 'notiz', text: 'Lena fehlt heute' });

// Schnellaktionen: sichtschutz
const aktionSichtAus = suchen(daten, 'sichtschutz', { sichtschutzAn: false });
gleich('Sichtschutz einschalten', [aktionSichtAus[0]?.text, aktionSichtAus[0]?.aktion], ['Sichtschutz einschalten', { art: 'sichtschutz' }]);
const aktionSichtAn = suchen(daten, 'sicht', { sichtschutzAn: true });
gleich('Sichtschutz ausschalten', [aktionSichtAn[0]?.text, aktionSichtAn[0]?.aktion], ['Sichtschutz ausschalten', { art: 'sichtschutz' }]);

// Ranking: Titel-Prefix vor Teilstring in Nebeninfo
const rank = suchen(daten, 'Lena');
gleich('Schüler Lena steht ganz oben', rank[0]?.text, 'Lena Marx');

// Aufgabensuche (E232): Aufgaben stehen vor Namen, Namen bleiben vollständig
const mitNote = { ...daten, schueler: [...schueler, { id: 's3', vorname: 'Mia', nachname: 'Notenberg', geschlecht: 'w' as const, geburt: '2008-01-01', mailDienst: '' }], kurse: [{ ...kurs, schueler: ['s1', 's2', 's3'] }] };
const sitz = suchen(daten, 'sitzplan ändern');
gleich('Aufgabe Sitzplan zuerst, mit Klassenwahl', [sitz[0]?.gruppe, sitz[0]?.text, sitz[0]?.aufgabe], ['Aufgaben', 'Sitzplan ändern', { id: 'sitzplan', kontext: 'klasse' }]);
const quizA = suchen(mitDaten, 'quiz erstellen');
gleich('Quiz erstellen: Aufgabe zuerst, Neues Quiz nicht doppelt', [quizA[0]?.gruppe, quizA.filter((x) => x.href === '/planung?reiter=interaktiv&neu=quiz').length], ['Aufgaben', 1]);
const note = suchen(mitNote, 'note');
gleich('„note“ findet Schülerin Notenberg, keine Aufgabe', [note.some((x) => x.text === 'Mia Notenberg'), note.some((x) => x.gruppe)], [true, false]);
gleich('„note eintragen“ liefert Aufgabe, Name bleibt in der Liste', ((r) => [r[0]?.text, r.some((x) => x.text === 'Mia Notenberg')])(suchen(mitNote, 'note eintragen')), ['Note eintragen', false]);
const viele = suchen(daten, 'eintragen', { max: 4 });
gleich('Aufgaben verdrängen keine Treffer (max zählt ohne Aufgaben)', viele.filter((x) => !x.gruppe).length <= 4 && viele.filter((x) => x.gruppe).length <= 3, true);
gleich('Lena weiterhin ganz oben, ohne Aufgabe', [suchen(mitNote, 'Lena')[0]?.text, suchen(mitNote, 'Lena').some((x) => x.gruppe)], ['Lena Marx', false]);

console.log(`suche: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
