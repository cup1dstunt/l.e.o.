// Prüft den Fragenkatalog der Testseite (E251) und das Profil „Interaktiv und Methoden“. Aufruf: npm test
import { KATALOG, ALLE_PUNKTE, teststand, zusammenfassung } from '../src/lib/testkatalog.ts';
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
gleich('mindestens 20 Punkte', ALLE_PUNKTE.length >= 20, true);
gleich('Punkte mit Handy markiert', ALLE_PUNKTE.filter((p) => p.handy).length >= 5, true);

gleich('leer: alles offen', teststand(undefined).offen, ALLE_PUNKTE.length);
const e = { testStand: { [ALLE_PUNKTE[0].id]: { s: 'ok' as const, t: 'x' }, [ALLE_PUNKTE[1].id]: { s: 'fehler' as const, n: 'kaputt', t: 'x' }, [ALLE_PUNKTE[2].id]: { s: 'skip' as const, t: 'x' } } };
const s = teststand(e);
gleich('Zählung', [s.ok, s.fehler, s.skip, s.offen], [1, 1, 1, ALLE_PUNKTE.length - 3]);
const text = zusammenfassung(e, '0.33', new Date('2026-12-22T08:00:00Z'));
gleich('Zusammenfassung Kopf', text.startsWith('L.E.O. Testlauf, Version 0.33'), true);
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
