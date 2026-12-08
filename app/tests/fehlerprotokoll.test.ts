// EF2: Fehlerprotokoll im Gerät (kurz, ohne Inhalte in Anführungszeichen, höchstens 20, keine Wiederholungs-Flut)
import { fehlerMerken, fehlerListe, meldungKuerzen, fehlerText } from '../src/lib/fehlerprotokoll.ts';

let ok = 0, fehler = 0;
const pruefe = (name: string, b: boolean) => { if (b) ok++; else { fehler++; console.error('FEHLER:', name); } };

class Speicher { m = new Map<string, string>(); getItem(k: string) { return this.m.get(k) ?? null; } setItem(k: string, v: string) { this.m.set(k, v); } }

pruefe('Error mit Name', meldungKuerzen(new TypeError('x is undefined')) === 'TypeError: x is undefined');
pruefe('nur erste Zeile', meldungKuerzen('a\nb') === 'a');
pruefe('Anführungszeichen-Inhalt raus', meldungKuerzen('Kein Schüler "Anna Müller" gefunden') === 'Kein Schüler "…" gefunden');
pruefe('höchstens 200 Zeichen', meldungKuerzen('x'.repeat(500)).length === 200);
pruefe('Objekt wird Text', meldungKuerzen([1, 2]) === '[1,2]');

const s = new Speicher();
fehlerMerken(new Error('eins'), '/kurs/k1?x=Anna', '0.8.1', s);
const l = fehlerListe(s);
pruefe('ein Eintrag', l.length === 1);
pruefe('Pfad ohne Suchteil', l[0].pfad === '/kurs/k1');
pruefe('Version dabei', l[0].version === '0.8.1');
fehlerMerken(new Error('eins'), '/kurs/k1', '0.8.1', s);
pruefe('gleicher Fehler sofort danach nicht doppelt', fehlerListe(s).length === 1);
for (let i = 0; i < 30; i++) fehlerMerken(new Error('f' + i), '/', '0.8.1', s);
pruefe('höchstens 20', fehlerListe(s).length === 20);
pruefe('die neuesten bleiben', fehlerListe(s)[19].meldung === 'Error: f29');
pruefe('Text je Zeile', fehlerText(fehlerListe(s)).split('\n').length === 20);
pruefe('ohne Speicher kein Absturz', fehlerMerken('x', '/', 'dev', undefined)?.meldung === 'x');
const kaputt = { getItem: () => '{kaputt', setItem: () => { throw new Error('voll'); } };
pruefe('kaputter Speicher kein Absturz', fehlerMerken('x', '/', 'dev', kaputt)?.meldung === 'x' && fehlerListe(kaputt).length === 0);

console.log(`Fehlerprotokoll: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
