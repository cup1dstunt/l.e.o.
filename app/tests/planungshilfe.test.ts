// Prüft die Planungshilfen (P20, P21, E160): Umschalten, Mischung je Reihe, Namen.
import { PLANMETHODEN, methodenFeld, stationenLesen, stationAendern, vorlageEinsetzen, methodeMerken, TAETIGKEITEN, METHODEN, umschalten, reiheMischung, methodeName, taetigkeitName } from '../src/lib/planungshilfe.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

gleich('fünf Bereiche', TAETIGKEITEN.map((t) => t.id), ['ordnen', 'erkunden', 'argumentieren', 'urteilen', 'imaginieren']);
gleich('Methoden-ids eindeutig', new Set(METHODEN.map((m) => m.id)).size, METHODEN.length);
gleich('alle mit Kurztext', METHODEN.every((m) => m.kurz.length > 20), true);

const l: any = { text: '', hausaufgabe: '' };
umschalten(l, 'taetigkeiten', 'ordnen');
umschalten(l, 'methoden', 'placemat');
umschalten(l, 'methoden', 'Fishbowl');
gleich('an', [l.taetigkeiten, l.methoden], [['ordnen'], ['placemat', 'Fishbowl']]);
umschalten(l, 'taetigkeiten', 'ordnen');
gleich('leer = Feld weg', 'taetigkeiten' in l, false);
gleich('Namen', [methodeName('placemat'), methodeName('Fishbowl'), taetigkeitName('urteilen')], ['Placemat', 'Fishbowl', 'Urteilen']);

gleich('Methoden mit Namen und Vorlage', PLANMETHODEN.every(m => methodeName(m.id) !== m.id && m.beispiel.length > 10), true);
gleich('21 verschiedene Vorlagen', new Set(PLANMETHODEN.map(m => m.id)).size, 21);
const probe: any = { text: '', hausaufgabe: '' };
for (const m of PLANMETHODEN) {
  umschalten(probe, 'methoden', m.id);
  gleich(m.id + ' ohne Phase', [probe.methoden, probe.ablauf, probe.methodenPlan], [[m.id], undefined, undefined]);
  methodenFeld(probe, m.id, 'liste', m.beispiel);
  gleich(m.id + ' Details', probe.methodenPlan[m.id].liste, m.beispiel);
  umschalten(probe, 'methoden', m.id);
  gleich(m.id + ' vollständig entfernt', probe, { text: '', hausaufgabe: '' });
}
const liste = 'Lesen · 10 Min.\n\nÜbung (Wahl)\nBonus *';
gleich('Alte Stationen', stationenLesen(liste).map(x => [x.titel, x.wahl, x.minuten]), [['Lesen', false, 10], ['Übung', true, 0], ['Bonus', true, 0]]);
gleich('Wahl wechseln', stationAendern(liste, 2, 'wahl'), 'Lesen · 10 Min.\n\nÜbung\nBonus *');
gleich('Dauer ändern', stationAendern(liste, 3, 5), 'Lesen · 10 Min.\n\nÜbung (Wahl)\nBonus · 5 Min. *');
gleich('Reihenfolge mit Leerzeilen', stationAendern(liste, 2, 'hoch'), 'Übung (Wahl)\n\nLesen · 10 Min.\nBonus *');
gleich('Grenze', stationAendern(liste, 0, 'hoch'), liste);
const muster = { id: 'm', titel: 'Fall', methode: 'stationen' as const, plan: { liste, reihenfolge: 'fest' } };
probe.ablauf = '5 Einstieg';
vorlageEinsetzen(probe, muster);
vorlageEinsetzen(probe, muster);
methodenFeld(probe, 'stationen', 'liste', 'Andere Stunde');
gleich('Vorlage bleibt unabhängig', [muster.plan.liste, probe.ablauf, probe.methoden, probe.methodenPlan.stationen.reihenfolge], [liste, '5 Einstieg', ['stationen'], 'fest']);
const optionen: any = {};
methodeMerken(optionen, 'rollen');
methodeMerken(optionen, 'stationen');
methodeMerken(optionen, 'rollen');
gleich('Zuletzt ohne Dopplung', optionen.letzteMethoden, ['rollen', 'stationen']);

const ls: any = {
  '2026-12-01': { text: '', hausaufgabe: '', taetigkeiten: ['ordnen'] },
  '2026-12-03': { text: '', hausaufgabe: '', taetigkeiten: ['ordnen', 'erkunden'] },
  '2026-12-08': { text: '', hausaufgabe: '', taetigkeiten: ['ordnen'] },
  '2026-12-10': { text: '', hausaufgabe: '', taetigkeiten: ['ordnen'] },
  '2026-12-15': { text: '', hausaufgabe: '' }
};
const m = reiheMischung(['2026-12-01', '2026-12-03', '2026-12-08', '2026-12-10', '2026-12-15', '2026-12-15'], ls);
gleich('Zählung', [m.zahl.ordnen, m.zahl.erkunden, m.markiert, m.bloecke], [4, 1, 4, 5]);
gleich('fehlt', m.fehlt.map((t) => t.id), ['argumentieren', 'urteilen', 'imaginieren']);
gleich('einseitig', m.einseitig?.id, 'ordnen');
gleich('ohne Markierung kein Hinweis', reiheMischung(['2026-12-15'], ls).fehlt.length, 0);

console.log(`planungshilfe: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
