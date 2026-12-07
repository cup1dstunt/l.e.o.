// Prüft die Texte der Speicherstand-Anzeige (P2, E137). Aufruf: npm test
import { speicherstand, type Lage } from '../src/lib/speicherstand.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}
const basis: Lage = { gespeichert: true, fehler: '', verbunden: true, online: true, laeuft: false, abgleichFehler: '', warten: 0, zuletzt: '' };
const s = (l: Partial<Lage>) => { const x = speicherstand({ ...basis, ...l }); return [x.stufe, x.kurz, x.zusatz]; };

gleich('alles gesichert', s({}), ['ok', 'Alles gesichert', '']);
gleich('nur lokal', s({ verbunden: false }), ['ok', 'Gespeichert', 'auf diesem Gerät']);
gleich('speichert', s({ gespeichert: false }), ['laeuft', 'Speichert …', '']);
gleich('Fehler geht vor', s({ fehler: 'Speichern fehlgeschlagen: voll', gespeichert: false }), ['fehler', 'Nicht gespeichert', 'bitte prüfen']);
gleich('offline mit 3', s({ online: false, warten: 3 }), ['wartet', 'Offline', '3 Änderungen warten']);
gleich('offline mit 1', s({ online: false, warten: 1 }), ['wartet', 'Offline', '1 Änderung wartet']);
gleich('offline ohne', s({ online: false }), ['wartet', 'Offline', 'nichts offen']);
gleich('läuft', s({ laeuft: true, warten: 2 }), ['laeuft', 'Gleicht ab …', '2 Änderungen warten']);
gleich('gestört', s({ abgleichFehler: 'Server nicht erreichbar.', warten: 4 }), ['wartet', 'Abgleich gestört', '4 Änderungen warten']);
gleich('wartet kurz', s({ warten: 1 }), ['laeuft', 'Gleicht gleich ab', '1 Änderung wartet']);
gleich('Satz offline', speicherstand({ ...basis, online: false, warten: 3 }).lang.includes('3 Änderungen warten auf den Abgleich'), true);
gleich('Uhrzeit', /abgeglichen \d\d:\d\d/.test(speicherstand({ ...basis, zuletzt: '2026-11-29T09:41:00Z' }).zusatz), true);

// T12: Tagesstand sichtbar
gleich('Tagesstand fehlt', s({ tagesstandFehler: 'Speicher voll' }), ['wartet', 'Tagesstand fehlt', 'Datei sichern']);
gleich('Tagesstand fehlt, Satz nennt Grund', speicherstand({ ...basis, tagesstandFehler: 'Speicher voll', tagesstand: '2026-12-06T07:00:00Z' }).lang.includes('Speicher voll'), true);
gleich('Speicherfehler geht vor Tagesstand', s({ fehler: 'kaputt', tagesstandFehler: 'x' })[0], 'fehler');
gleich('Offline geht vor Tagesstand', s({ online: false, tagesstandFehler: 'x' })[1], 'Offline');
gleich('letzter Tagesstand im Satz', /Letzter Tagesstand: \w+\., \d\d\.12\./.test(speicherstand({ ...basis, tagesstand: '2026-12-07T07:00:00Z' }).lang), true);
gleich('mit Tagesstand ruhig', s({ tagesstand: '2026-12-07T07:00:00Z' }), ['ok', 'Alles gesichert', '']);

console.log(`Speicherstand: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
