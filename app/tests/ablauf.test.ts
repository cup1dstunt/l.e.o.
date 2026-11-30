// Prüft den optionalen Stundenablauf (E164): Phasen aus Text lesen, aktuelle Phase bestimmen.
// Aufruf: npm test
import { ablaufLesen, phaseJetzt, summe } from '../src/lib/ablauf.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

const p = ablaufLesen('10 Einstieg\nGruppenarbeit 20 min\n\n  15′ – Sicherung\nohne Zahl\n0 nichts\n5');
gleich('gelesen', p, [{ titel: 'Einstieg', min: 10 }, { titel: 'Gruppenarbeit', min: 20 }, { titel: 'Sicherung', min: 15 }, { titel: 'Schritt 4', min: 5 }]);
gleich('Summe', summe(p), 50);
gleich('leer', ablaufLesen(''), []);
gleich('undefined', ablaufLesen(undefined), []);
gleich('Doppelpunkt', ablaufLesen('Einstieg: 10'), [{ titel: 'Einstieg', min: 10 }]);

const b = 8 * 60; // 08:00
gleich('vor Beginn', phaseJetzt(p, b, b - 5), { i: 0, seit: 0, rest: 10, vorbei: false });
gleich('im Einstieg', phaseJetzt(p, b, b + 4), { i: 0, seit: 4, rest: 6, vorbei: false });
gleich('Grenze', phaseJetzt(p, b, b + 10), { i: 1, seit: 0, rest: 20, vorbei: false });
gleich('Sicherung', phaseJetzt(p, b, b + 40), { i: 2, seit: 10, rest: 5, vorbei: false });
gleich('vorbei', phaseJetzt(p, b, b + 90), { i: 3, seit: 5, rest: 0, vorbei: true });
gleich('ab Phase 2 neu gestartet', phaseJetzt(p, b + 25, b + 30, 2), { i: 2, seit: 5, rest: 10, vorbei: false });
gleich('ohne Phasen', phaseJetzt([], b, b), undefined);

console.log(`ablauf: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
