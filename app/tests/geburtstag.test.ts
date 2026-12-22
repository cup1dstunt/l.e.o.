// Geburtstagshinweis (Q16), Wiedervorlage auf Heute (CL-05) und Hinweis beim Klassenvergleich (CL-07)
import { hatGeburtstag } from '../src/lib/geburtstag.ts';
import { wiedervorlageAufgaben } from '../src/lib/cockpit.ts';
import { gespraechId } from '../src/lib/gespraechsbericht.ts';
import { vergleichHindernis } from '../src/lib/klassenvergleich.ts';
import type { LeitungKlasse } from '../src/lib/typen.ts';

let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) !== JSON.stringify(soll)) { fehler++; console.error(`✗ ${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`); }
}

gleich('Geburtstag heute', hatGeburtstag('2008-12-22', '2026-12-22'), true);
gleich('anderer Tag', hatGeburtstag('2008-12-23', '2026-12-22'), false);
gleich('ohne Datum', [hatGeburtstag('', '2026-12-22'), hatGeburtstag(undefined, '2026-12-22')], [false, false]);
gleich('29.02. im Nicht-Schaltjahr am 28.02.', hatGeburtstag('2008-02-29', '2027-02-28'), true);
gleich('29.02. im Schaltjahr erst am 29.', [hatGeburtstag('2008-02-29', '2028-02-28'), hatGeburtstag('2008-02-29', '2028-02-29')], [false, true]);

const k = { name: '2FOS 25-1', klasse: '2FOS 25-1', klasseId: 7, von: '2026-08-31', bis: '2027-01-31', liste: 'export',
  schueler: [{ untisId: 1, vorname: 'Ada', nachname: 'Test' }, { untisId: 2, vorname: 'Ben', nachname: 'Probe' }], fehl: [], versp: [], basis: [{ datum: '2026-09-01', beginn: '08:00', stunden: 2 }] } as unknown as LeitungKlasse;
const klassen = [{ name: '2FOS 25-1', k }];
const g = { datum: '2026-12-01', notiz: '', vereinbarung: '', wieder: '2026-12-22' };
const gespraeche = { [gespraechId('schule', k, 1)]: g, [gespraechId('schule', k, 2)]: { ...g, wieder: '2027-01-10' } };
const a = wiedervorlageAufgaben(klassen, gespraeche, 'schule', '2026-12-22');
gleich('nur fällige Wiedervorlagen', a.map((x) => [x.titel, x.unter, x.dring]), [['Wiedervorlage: Ada Test', 'heute', 3]]);
gleich('Sichtschutz ohne Namen', wiedervorlageAufgaben(klassen, gespraeche, 'schule', '2026-12-23', false).map((x) => [x.titel, x.unter]), [['Wiedervorlage fällig', 'seit 22.12.2026']]);

const fehlt = { untisId: 1, datum: '2026-09-01', beginn: '08:00', stunden: 2 };
gleich('Dublette wird benannt', vergleichHindernis({ ...k, fehl: [fehlt, fehlt] } as unknown as LeitungKlasse).includes('steht doppelt da (Ada Test am 01.09.2026 um 08:00)'), true);
gleich('fehlender Stundenplan', vergleichHindernis({ ...k, basis: [] } as LeitungKlasse).endsWith('kein vollständiger Stundenplan vor.'), true);

if (fehler) { console.error(`${fehler} Fehler`); process.exit(1); }
console.log('geburtstag.test.ts: alles bestanden');
