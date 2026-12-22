// Prüft den Fragenkatalog der Testseite (E251) und das Profil „Interaktiv und Methoden“. Aufruf: npm test
import { KATALOG, ALLE_PUNKTE, GESTRICHEN, fruehereEintraege, teststand, zusammenfassung } from '../src/lib/testkatalog.ts';
import { auswahlProfil, passendesProfil, istAn, PROFILE, INTERAKTIV_MODULE } from '../src/lib/module.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

gleich('Kennungen eindeutig', new Set(ALLE_PUNKTE.map((p) => p.id)).size, ALLE_PUNKTE.length);
gleich('jeder Punkt vollständig', ALLE_PUNKTE.every((p) => p.titel.length > 3 && p.tue.length > 10 && p.erwartet.length > 10), true);
gleich('Gruppen nicht leer', KATALOG.every((g) => g.punkte.length > 0), true);
gleich('kurze Liste', ALLE_PUNKTE.length <= 12, true);
gleich('höchstens drei Handy-Punkte', ALLE_PUNKTE.filter((p) => p.handy).length, 3);
// Die 26 Kennungen vom 18.12. bleiben bekannt, damit kein Eintrag verloren geht
const frueher = 'start-profil start-feedback start-klasse start-hilfe handy-umfrage handy-name-weg handy-code handy-anonym handy-neuladen handy-quiz handy-lesen handy-galerie handy-ende vor-neu vor-probe vor-luecke vor-anhaengen teilen-aus teilen-ein median-karten median-grafiz median-druck tafel-skala tafel-timer alltag-finden alltag-kollegen'.split(' ');
const bekannt = new Set([...ALLE_PUNKTE, ...GESTRICHEN].map((p) => p.id));
gleich('alte Kennungen bekannt', frueher.filter((i) => !bekannt.has(i)), []);
gleich('nichts doppelt', GESTRICHEN.filter((g) => ALLE_PUNKTE.some((p) => p.id === g.id)), []);
const g = { testStand: { 'vor-neu': { s: 'fehler' as const, n: 'alt', t: 'x' }, 'handy-code': { n: 'nur Notiz', t: 'x' } } };
gleich('gestrichene Einträge lesbar', fruehereEintraege(g).map((x) => x.id), ['handy-code', 'vor-neu']);
gleich('gestrichene Einträge im Export', zusammenfassung(g, '0.39').includes('[FEHLER] ' + GESTRICHEN.find((x) => x.id === 'vor-neu')!.titel + ' – alt'), true);
gleich('gestrichene zählen nicht mit', teststand(g).offen, ALLE_PUNKTE.length);

gleich('leer: alles offen', teststand(undefined).offen, ALLE_PUNKTE.length);
const e = { testStand: { [ALLE_PUNKTE[0].id]: { s: 'ok' as const, t: 'x' }, [ALLE_PUNKTE[1].id]: { s: 'fehler' as const, n: 'kaputt', t: 'x' }, [ALLE_PUNKTE[2].id]: { s: 'skip' as const, t: 'x' } } };
const s = teststand(e);
gleich('Zählung', [s.ok, s.fehler, s.skip, s.offen], [1, 1, 1, ALLE_PUNKTE.length - 3]);
const text = zusammenfassung(e, '0.39', new Date('2026-12-22T08:00:00Z'));
gleich('Zusammenfassung Kopf', text.startsWith('L.E.O. Testlauf, Version 0.39'), true);
gleich('Zusammenfassung Fehler mit Notiz', text.includes(`[FEHLER] ${ALLE_PUNKTE[1].titel} – kaputt`), true);
gleich('Zusammenfassung ohne Namen und Zugang', /passwort|token/i.test(text), false);

// Profil „Interaktiv und Methoden“
gleich('Profil vorhanden', PROFILE.some((p) => p.id === 'interaktiv'), true);
const a = { module: auswahlProfil('interaktiv') };
gleich('Profil erkennbar', passendesProfil(a), 'interaktiv');
gleich('Interaktiv an', istAn(a, 'interaktiv'), true);
gleich('alle Profilmodule an', INTERAKTIV_MODULE.every((m) => istAn(a, m)), true);
gleich('Notenbuch-Werkzeuge aus', ['muendlich', 'anwesenheit', 'nachschreiben', 'klausur', 'gespraech', 'import', 'statistik', 'stundenplan', 'kalender'].some((m) => istAn(a, m as any)), false);
gleich('Kern bleibt', istAn(a, 'notenbuch'), true);

console.log(`${ok} Prüfungen ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
