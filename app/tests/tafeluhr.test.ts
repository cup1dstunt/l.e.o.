// Prüft Timer, Klausur-Uhr und Erinnerung der Tafel-Ansicht (E182, aus Leo’clock übernommen).
// Aufruf: npm test
import { uhrzeitLesen, heuteUm, timerPlus, balkenProzent, knapp, stoppText, klausurLesen, klausurAbgabe, restText, bisBeginn, dauerText,
  abgabeFlaeche, zeiger, nurHeute, erinnerungZeit } from '../src/lib/tafeluhr.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

// Uhrzeiten wie in Leo’clock
gleich('10:35', uhrzeitLesen('10:35'), { h: 10, m: 35 });
gleich('10.35', uhrzeitLesen('10.35'), { h: 10, m: 35 });
gleich('1035', uhrzeitLesen('1035'), { h: 10, m: 35 });
gleich('835', uhrzeitLesen('835'), { h: 8, m: 35 });
gleich('Leerzeichen', uhrzeitLesen(' 8 35 '), { h: 8, m: 35 });
gleich('25:00', uhrzeitLesen('25:00'), undefined);
gleich('12:60', uhrzeitLesen('1260'), undefined);
gleich('Text', uhrzeitLesen('bald'), undefined);

const morgen8 = new Date(2026, 11, 3, 8, 0, 0).getTime();
gleich('heuteUm', heuteUm('1145', morgen8), new Date(2026, 11, 3, 11, 45).getTime());

// Timer
gleich('+2 min laufend', timerPlus(300, 120, 2), { dauer: 420, rest: 240 });
gleich('+1 min bei 0 = neuer Timer', timerPlus(300, 0, 1), { dauer: 60, rest: 60 });
gleich('Obergrenze 240 min', timerPlus(239 * 60, 60, 5), { dauer: 240 * 60, rest: 120 });
gleich('Balken füllt sich', balkenProzent(300, 75), 75);
gleich('Balken leer am Anfang', balkenProzent(300, 300), 0);
gleich('knapp 30 s', knapp(true, 30), true);
gleich('nicht knapp angehalten', knapp(false, 10), false);
gleich('nicht knapp bei 0', knapp(true, 0), false);

// Stoppuhr
gleich('Stoppuhr', stoppText(83_450), '1:23,4');
gleich('Stoppuhr Stunde', stoppText(3_723_000, false), '1:02:03');

// Klausur-Uhr: alter Stand (E139) wird übernommen
const jetzt = new Date(2026, 11, 3, 10, 0, 0).getTime();
const alt = klausurLesen(undefined, { hinweise: ['Jedes Blatt nummerieren', 'Aufgabe 3 ist freiwillig'], abgabe: jetzt + 30 * 60_000 }, jetzt);
gleich('alt Hinweise', alt.hinweise, ['Jedes Blatt nummerieren', 'Aufgabe 3 ist freiwillig']);
gleich('alt eigene', alt.eigeneHinweise, ['Aufgabe 3 ist freiwillig']);
gleich('alt läuft weiter', [alt.phase, alt.abgabe], ['laeuft', jetzt + 30 * 60_000]);
const vorbei = klausurLesen({ phase: 'laeuft', abgabe: jetzt - 11 * 60_000, dauer: 90, erlaubt: ['Duden'], anzeige: 'analog' }, {}, jetzt);
gleich('alte Klausur zurück zur Einrichtung', [vorbei.phase, vorbei.abgabe, vorbei.dauer], ['einrichtung', 0, 0]);
gleich('Auswahl bleibt', [vorbei.erlaubt, vorbei.anzeige], [['Duden'], 'analog']);
gleich('kaputte Felder', klausurLesen({ erlaubt: 'x', papierZahl: 99, anzeige: 'bunt' }, {}, jetzt).erlaubt, []);

const krumm = jetzt + 20_000; // 10:00:20
gleich('90 min auf volle Minute', klausurAbgabe({ dauer: 90, abgabeUhr: '' }, krumm), new Date(2026, 11, 3, 11, 31).getTime());
gleich('Abgabezeit', klausurAbgabe({ dauer: 0, abgabeUhr: '11:45' }, jetzt), new Date(2026, 11, 3, 11, 45).getTime());
gleich('Abgabezeit vorbei', klausurAbgabe({ dauer: 0, abgabeUhr: '09:00' }, jetzt), 0);
gleich('nichts gewählt', klausurAbgabe({ dauer: 0, abgabeUhr: '' }, jetzt), 0);

gleich('Rest h', restText(65 * 60_000), '1 h 05 min');
gleich('Rest min', restText(16 * 60_000 + 1), '17 min');
gleich('Rest Sekunden', restText(119_000), '1:59');
gleich('Abgabe', restText(-5), 'Abgabe');
gleich('bis Beginn', bisBeginn(jetzt + 15 * 60_000, jetzt), '15 min');
gleich('Beginn vorbei', bisBeginn(jetzt - 1, jetzt), '');
gleich('Dauer', [dauerText(90), dauerText(60), dauerText(45)], ['1 h 30 min', '1 h', '45 min']);

// Analoge Uhr
gleich('Zeiger 3 Uhr', zeiger(new Date(2026, 11, 3, 15, 0, 0)), { stunde: 90, minute: 0, sekunde: 0 });
gleich('Fläche leer ohne Abgabe', abgabeFlaeche(jetzt, 0), '');
gleich('Fläche 3 h', abgabeFlaeche(jetzt, jetzt + 3 * 3_600_000), 'M100,100 L17.73,52.50 A95,95 0 0,1 147.50,17.73 Z');
gleich('Fläche große Bögen', abgabeFlaeche(jetzt, jetzt + 7 * 3_600_000).includes(' 0 1,1 '), true);

// Erinnerung: nur heute
const liste = [{ id: 'a', zeit: jetzt + 60_000, text: 'b' }, { id: 'b', zeit: jetzt - 86_400_000, text: 'gestern' }, null, { id: 'c', zeit: jetzt + 1, text: 'a' }];
gleich('nur heute, sortiert', nurHeute(liste, jetzt).map((x) => x.id), ['c', 'a']);
gleich('kein Feld', nurHeute('x', jetzt), []);
gleich('in 5 min', erinnerungZeit({ inMin: 5 }, krumm), { zeit: jetzt + 5 * 60_000 });
gleich('um 10:35', erinnerungZeit({ uhr: '1035' }, jetzt), { zeit: new Date(2026, 11, 3, 10, 35).getTime() });
gleich('schon vorbei', 'fehler' in erinnerungZeit({ uhr: '9:00' }, jetzt), true);
gleich('nach Mitternacht', 'fehler' in erinnerungZeit({ inMin: 45 }, new Date(2026, 11, 3, 23, 40).getTime()), true);
gleich('keine Uhrzeit', 'fehler' in erinnerungZeit({ uhr: 'gleich' }, jetzt), true);

console.log(`tafeluhr: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
