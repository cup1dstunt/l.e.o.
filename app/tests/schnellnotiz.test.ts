import { schuelerImText, kursAusPfad, vorschlag, woerter } from '../src/lib/schnellnotiz.ts';
let fehler = 0, ok = 0;
const gleich = (a: unknown, b: unknown, was: string) => { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else { fehler++; console.log('FEHLER', was, JSON.stringify(a), '!=', JSON.stringify(b)); } };
const s = (id: string, vorname: string, nachname: string) => ({ id, vorname, nachname }) as never;
const d = {
  schueler: [s('a', 'Lena', 'Marx'), s('b', 'Elif', 'Şahin'), s('c', 'Ben', 'Hoffmann'), s('x', 'Lena', 'Fremd')],
  kurse: [{ id: 'k1', schueler: ['a', 'b', 'c'] }, { id: 'alt', archiviert: true, schueler: ['x'] }] as never
};
gleich(schuelerImText(d, 'Lena kommt Mittwoch später').map((x) => x.id), ['a'], 'Vorname, fremde/archivierte Klasse zählt nicht');
gleich(schuelerImText(d, 'Frau Şahin anrufen').map((x) => x.id), ['b'], 'Nachname mit Sonderzeichen');
gleich(schuelerImText(d, 'ben hoffmann und lena').map((x) => x.id), ['c', 'a'], 'Voller Name zuerst');
gleich(schuelerImText(d, 'Benutzer'), [], 'nur ganze Wörter');
gleich([...woerter('Ab in die AG!')], ['die'], 'kurze Wörter fallen weg');
gleich(kursAusPfad('/stunde/k1', new URLSearchParams(), [{ id: 'k1' }]), 'k1', 'Klasse aus der Stunde');
gleich(kursAusPfad('/schueler/a', new URLSearchParams('kurs=k1'), [{ id: 'k1' }]), 'k1', 'Klasse aus ?kurs');
gleich(kursAusPfad('/kurs/weg', new URLSearchParams(), [{ id: 'k1' }]), undefined, 'unbekannte Klasse');
gleich(vorschlag([s('a', 'Lena', 'Marx')]), { art: 'schueler', id: 'a' }, 'ein Treffer');
gleich(vorschlag([s('a', 'L', 'M'), s('c', 'B', 'H')]), { art: 'eingang' }, 'mehrere Treffer: selbst wählen');
gleich(vorschlag([], 'c'), { art: 'schueler', id: 'c' }, 'offene Schülerkarte');
console.log(`schnellnotiz: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
