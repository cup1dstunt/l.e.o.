// Prüft, wann der automatische WebUntis-Abgleich läuft und was die Hinweisleiste meldet (WU2).
// Aufruf: npm test
import { starteUntisAbgleich, faellig, meldung, ABSTAND_MIN, PAUSE_NACH_FEHLER_MIN, abgleichArt, tageZurueck, statusWechsel, standHinweis, fehlerArt, anhalten, untisWarnung, UHR_TOLERANZ_MS, durchreicherFehler, pauseNachFehler, stammMerker, pruefungenSchlank, berichtSchlank } from '../src/lib/untisauto.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

const jetzt = Date.parse('2026-11-20T10:00:00Z');
const vor = (min: number) => new Date(jetzt - min * 60_000).toISOString();
const basis = { an: true, zugangGemerkt: true, erstUebernahme: true, online: true, laeuft: false, abgerufen: vor(ABSTAND_MIN + 1) };

gleich('fällig nach 31 Minuten', faellig(basis, jetzt), true);
gleich('nicht fällig nach 10 Minuten', faellig({ ...basis, abgerufen: vor(10) }, jetzt), false);
gleich('genau 30 Minuten', faellig({ ...basis, abgerufen: vor(ABSTAND_MIN) }, jetzt), true);
gleich('ausgeschaltet', faellig({ ...basis, an: false }, jetzt), false);
gleich('ohne gemerkten Zugang', faellig({ ...basis, zugangGemerkt: false }, jetzt), false);
gleich('erste Übernahme nur von Hand', faellig({ ...basis, erstUebernahme: false, abgerufen: undefined }, jetzt), false);
gleich('offline', faellig({ ...basis, online: false }, jetzt), false);
gleich('läuft schon', faellig({ ...basis, laeuft: true }, jetzt), false);
gleich('Pause nach Fehler', faellig({ ...basis, letzterFehler: jetzt - 2 * 60_000 }, jetzt), false);
gleich('nach der Pause wieder', faellig({ ...basis, letzterFehler: jetzt - (PAUSE_NACH_FEHLER_MIN + 1) * 60_000 }, jetzt), true);
gleich('kaputter Zeitstempel', faellig({ ...basis, abgerufen: 'unsinn' }, jetzt), true);

const e = { kurseNeu: 0, kurse: 3, schuelerNeu: 0, schueler: 60, fehlzeiten: 12, offen: 2, verspaetungen: 4, stammdaten: 0, geburtsdaten: 42, ohneBericht: ['FOS'] };
const v = { fehlzeiten: 12, offen: 2, verspaetungen: 4 };
gleich('nichts geändert: still', meldung(v, e), '');
gleich('neuer Schüler, Fehlzeiten', meldung(v, { ...e, schuelerNeu: 1, fehlzeiten: 16, offen: 3 }), 'WebUntis: 1 neuer Schüler, 4 Fehlzeiten neu (3 offen)');
gleich('Status geklärt', meldung(v, { ...e, offen: 0 }), 'WebUntis: Fehlzeiten aktualisiert');
gleich('Klassen und Verspätung', meldung({ ...v, offen: 0 }, { ...e, kurseNeu: 2, offen: 0, verspaetungen: 5 }), 'WebUntis: 2 neue Klassen, 1 Verspätung neu');

// Voll einmal am Tag, sonst kurz (E119)
const heute = new Date('2026-11-20T10:00');
gleich('ohne vollen Abgleich: voll', abgleichArt(undefined, heute), 'voll');
gleich('heute schon voll: kurz', abgleichArt(new Date('2026-11-20T07:30').toISOString(), heute), 'kurz');
gleich('gestern voll: voll', abgleichArt(new Date('2026-11-19T18:00').toISOString(), heute), 'voll');
gleich('28 Tage zurück', tageZurueck(28, heute), '2026-10-23');

// Statuswechsel der Klassenleitung
const fz = (id: string, status: 'E' | 'UE' | 'offen') => ({ id, kursId: 'k', schuelerId: 's', datum: '2026-11-10', stunden: 2, status, quelle: 'untis' as const });
const alt = { a: 'offen' as const, b: 'offen' as const, c: 'E' as const };
gleich('Wechsel', statusWechsel(alt, [fz('a', 'E'), fz('b', 'UE'), fz('c', 'E'), fz('d', 'offen')]), { entschuldigt: 1, unentschuldigt: 1 });
gleich('Meldung mit Wechsel', meldung({ ...v, status: alt }, { ...e, offen: 0 }, [fz('a', 'E'), fz('b', 'UE'), fz('c', 'E')]), 'WebUntis: 1 jetzt entschuldigt, 1 jetzt unentschuldigt');

// Bug 1.12.2026: alter Stundenplan-Stand wird auf Heute sichtbar
{
  const jetzt = new Date(2026, 11, 1, 11, 0);
  gleich('frisch: kein Hinweis', standHinweis(new Date(2026, 11, 1, 9, 30).toISOString(), jetzt), '');
  gleich('ohne Stand kein Hinweis', standHinweis(undefined, jetzt), '');
  gleich('gestern', standHinweis(new Date(2026, 10, 30, 18, 5).toISOString(), jetzt), 'Stundenplan-Stand aus WebUntis: gestern, 18:05 Uhr. Änderungen seitdem fehlen.');
  gleich('ältere Tage', standHinweis(new Date(2026, 10, 27, 7, 0).toISOString(), jetzt), 'Stundenplan-Stand aus WebUntis: Fr 27.11., 07:00 Uhr. Änderungen seitdem fehlen.');
  gleich('heute früh', standHinweis(new Date(2026, 11, 1, 6, 0).toISOString(), jetzt), 'Stundenplan-Stand aus WebUntis: heute, 06:00 Uhr. Änderungen seitdem fehlen.');
}

// E207: Fehlerarten und deutliche Warnung auf Heute
{
  gleich('-8504 mit Schlüssel = Schlüssel', fehlerArt(-8504, 'schluessel'), 'schluessel');
  gleich('-8504 mit falscher Uhr = Uhr', fehlerArt(-8504, 'schluessel', 5 * 60_000), 'uhr');
  gleich('-8504 kleine Abweichung = Schlüssel', fehlerArt(-8504, 'schluessel', UHR_TOLERANZ_MS - 1), 'schluessel');
  gleich('-8504 Passwort, Uhr egal', fehlerArt(-8504, 'passwort', 5 * 60_000), 'schluessel');
  gleich('Schlüssel kaputt eingegeben', fehlerArt('schluesselformat', 'schluessel'), 'schluessel');
  gleich('Netz', fehlerArt('netz', 'schluessel'), 'netz');
  gleich('Durchreicher', fehlerArt('durchreicher', 'schluessel'), 'netz');
  gleich('Rechte', fehlerArt(-8509, 'schluessel'), 'rechte');
  gleich('anderer Fehler', fehlerArt(-8998, 'schluessel'), 'sonst');
  gleich('anhalten bei Schlüssel', anhalten('schluessel'), true);
  gleich('nicht anhalten bei Netz', anhalten('netz'), false);
  gleich('angehalten: nicht fällig', faellig({ ...basis, angehalten: true }, jetzt), false);

  const j = new Date(2026, 11, 8, 10, 0);
  const frisch = new Date(2026, 11, 8, 9, 40).toISOString();
  const alt = new Date(2026, 11, 7, 15, 5).toISOString();
  const lage = { auto: true, abgerufen: frisch, schluesselHier: true, anmeldung: 'schluessel' as const };
  gleich('alles gut: nichts', untisWarnung(lage, j), null);
  gleich('nie abgeglichen: nichts', untisWarnung({ ...lage, abgerufen: undefined, art: 'schluessel' }, j), null);
  const s = untisWarnung({ ...lage, art: 'schluessel' }, j)!;
  gleich('Schlüssel: stark', [s.stufe, s.knopf, s.erneut, s.titel], ['stark', 'schluessel', true, 'WebUntis nimmt deinen Schlüssel nicht mehr an']);
  gleich('Schlüssel: Stand genannt', s.text.includes('Stand vom 8.12., 09:40 Uhr'), true);
  gleich('Passwort: eigener Titel', untisWarnung({ ...lage, art: 'schluessel', anmeldung: 'passwort' }, j)!.titel, 'WebUntis nimmt dein Passwort nicht mehr an');
  const u = untisWarnung({ ...lage, art: 'uhr', uhrAbweichung: 7 * 60_000 }, j)!;
  gleich('Uhr: vor', [u.knopf, u.text.startsWith('Sie geht 7 Minuten vor.')], ['erneut', true]);
  gleich('Uhr: nach', untisWarnung({ ...lage, art: 'uhr', uhrAbweichung: -2 * 3600_000 }, j)!.text.startsWith('Sie geht 2 Stunden nach.'), true);
  gleich('Netz kurz: nichts', untisWarnung({ ...lage, art: 'netz', seit: j.getTime() - 5 * 60_000 }, j), null);
  gleich('Netz lange, Stand frisch: leise', untisWarnung({ ...lage, art: 'netz', seit: j.getTime() - 40 * 60_000 }, j)!.stufe, 'leise');
  gleich('Netz lange, Stand alt: stark', untisWarnung({ ...lage, abgerufen: alt, art: 'netz', seit: j.getTime() - 40 * 60_000 }, j)!.stufe, 'stark');
  gleich('Rechte: stark', untisWarnung({ ...lage, art: 'rechte', fehler: 'Dein Konto hat dafür keine Berechtigung.' }, j)!.stufe, 'stark');
  gleich('kein Schlüssel, Stand frisch: nichts', untisWarnung({ ...lage, schluesselHier: false }, j), null);
  const k = untisWarnung({ ...lage, abgerufen: alt, schluesselHier: false }, j)!;
  gleich('kein Schlüssel, Stand alt: stark', [k.stufe, k.knopf, k.titel], ['stark', 'schluessel', 'Auf diesem Gerät kein WebUntis-Abgleich']);
  gleich('Stand alt, Schlüssel unbekannt: leise', untisWarnung({ ...lage, abgerufen: alt, schluesselHier: undefined }, j)!.stufe, 'leise');
  gleich('Auto aus: leise mit Hinweis', untisWarnung({ ...lage, abgerufen: alt, auto: false }, j)!.text.endsWith('Der automatische Abgleich ist aus.'), true);
}

// Kontrollierte Wartezeiten statt echter Netzaufrufe. Alle Startreihenfolgen
// müssen schon vor der ersten Nebenwirkung des zweiten Laufs abbrechen.
for (const erster of ['manuell', 'automatisch', 'Anmeldung']) {
  const d = {};
  const aufrufe: string[] = [];
  let weiter!: () => void;
  const warten = new Promise<void>(resolve => { weiter = resolve; });
  const lauf = starteUntisAbgleich(d, async () => {
    aufrufe.push(erster);
    await warten;
    return 'gespeichert';
  });
  for (const weg of ['manuell', 'automatisch', 'Anmeldung']) {
    const zweiter = starteUntisAbgleich(d, async () => aufrufe.push(weg));
    gleich(erster + ' sperrt ' + weg, zweiter === undefined, true);
  }
  gleich('Kein zweiter Zugriff', aufrufe, [erster]);
  gleich('Anderer Datenbestand frei', await starteUntisAbgleich({}, async () => 1), 1);
  weiter();
  gleich('Ergebnis erhalten', await lauf, 'gespeichert');
  gleich('Nach Erfolg frei', await starteUntisAbgleich(d, async () => 2), 2);
  for (const fehler of [async () => { await warten; throw new Error('Netz'); }, () => { throw new Error('Netz'); }]) {
    let grund = '';
    try { await starteUntisAbgleich(d, fehler); } catch (e) { grund = (e as Error).message; }
    gleich('Fehler weitergegeben', grund, 'Netz');
    gleich('Nach Fehler frei', await starteUntisAbgleich(d, async () => 3), 3);
  }
}

// E258: abgewiesene Verbindung
gleich('E258 Art', fehlerArt('abgewiesen', 'schluessel'), 'abgewiesen');
gleich('E258 nicht angehalten', anhalten('abgewiesen'), false);
gleich('E258 Pausen', [0, 1, 2, 3, 4, 9].map((n) => pauseNachFehler(n)), [PAUSE_NACH_FEHLER_MIN, 60, 180, 360, 720, 720]);
gleich('E258 nach 30 Minuten noch Pause', faellig({ ...basis, abgewiesenMal: 1, letzterFehler: jetzt - 30 * 60_000 }, jetzt), false);
gleich('E258 nach 61 Minuten wieder', faellig({ ...basis, abgewiesenMal: 1, letzterFehler: jetzt - 61 * 60_000 }, jetzt), true);
gleich('E258 Meldung nur bei Abweisung eigene Art', [durchreicherFehler(502, 'abgewiesen').code, durchreicherFehler(502, 'dns').code, durchreicherFehler(502).code], ['abgewiesen', 'durchreicher', 'durchreicher']);
gleich('E258 Warnung', untisWarnung({ art: 'abgewiesen', auto: true, abgerufen: vor(5) }, new Date(jetzt))?.titel, 'WebUntis weist die Verbindung ab');

// E260: Stammlisten, Klassenlisten und Prüfungen einmal am Tag
{
  const rufe: string[] = [];
  const sz = {
    r: async (m: string) => { rufe.push(m); return m === 'getExams' ? [{ id: 1, examDate: 20261222, subject: 'E', students: [1, 2] }] : m; },
    rest: async (p: string) => { rufe.push(p.split('&')[0].split('?')[0]); return 'id\tforeName\tlongName\tadresse\n7\tA\tB\tStraße'; }
  };
  let ablage = '';
  const speicher = { lesen: async () => ablage, schreiben: async (t: string | null) => { ablage = t ?? ''; } };
  const tag1 = new Date('2026-12-22T08:00:00'), tag2 = new Date('2026-12-23T08:00:00');
  const lauf = async (s: ReturnType<typeof stammMerker>, wer: string, t: Date) => {
    const x = await s.mit(sz, wer, t);
    await x.r('getKlassen'); await x.r('getStudents'); await x.r('getExams'); await x.rest('reports.do?name=Student&klasseId=1');
    await s.sichern();
  };
  const alles = ['getKlassen', 'getStudents', 'getExams', 'reports.do'];
  const erste = stammMerker(speicher);
  await lauf(erste, 'a', tag1);
  gleich('E260 erster Abgleich holt alles', rufe, alles);
  rufe.length = 0; await lauf(erste, 'a', tag1);
  gleich('E260 danach nur die Schülerliste', rufe, ['getStudents']);
  rufe.length = 0; await lauf(stammMerker(speicher), 'a', tag1);
  gleich('E260 gilt auch nach Neuladen', rufe, ['getStudents']);
  gleich('E260 gemerkt ohne Schülerliste der Prüfung und ohne Adresse', [ablage.includes('students'), ablage.includes('Straße')], [false, false]);
  rufe.length = 0; await lauf(erste, 'a', tag2);
  gleich('E260 neuer Tag fragt neu', rufe, alles);
  rufe.length = 0; await lauf(erste, 'b', tag2);
  gleich('E260 anderer Zugang fragt neu', rufe, alles);
  rufe.length = 0; await erste.vergessen(); await lauf(erste, 'b', tag2);
  gleich('E260 nach Abgleich von Hand frisch', rufe, alles);
  gleich('E260 Prüfungen der Web-Schnittstelle', pruefungenSchlank({ data: { exams: [{ examDate: 1, studentClass: ['X'], students: [1], assignedStudents: [2] }] } }), { data: { exams: [{ examDate: 1, studentClass: ['X'] }] } });
  gleich('E260 Bericht behält die Spalten', berichtSchlank('id;foreName;klasse.name;street\n1;A;K1;x'), 'id\tforeName\tklasse.name\n1\tA\tK1');
}

console.log(`${ok} Prüfungen zum automatischen Abgleich bestanden, ${fehler} fehlgeschlagen`);
if (fehler) process.exit(1);
