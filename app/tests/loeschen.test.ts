// EF13: Aufbewahrung und Löschen. Prüft Fristen, was fällig ist und dass nichts Laufendes wegfällt.
import { fantasieDaten } from './fantasie.ts';
import { schuljahrEnde, aufbewahrenBis, faellig, loeschPlan, loeschen } from '../src/lib/loeschen.ts';
import { ueberzaehlig } from '../src/lib/sicherung.ts';
import type { Daten, Kurs } from '../src/lib/typen.ts';

let ok = 0;
const fehler: string[] = [];
function pruefe(name: string, bed: boolean, info: unknown = '') {
  if (bed) ok++;
  else fehler.push(`${name}${info !== '' ? ': ' + JSON.stringify(info) : ''}`);
}

// Fristen
pruefe('Schuljahr Herbst', schuljahrEnde('2025-09-10') === '2026-07-31');
pruefe('Schuljahr Frühjahr', schuljahrEnde('2026-03-01') === '2026-07-31');
pruefe('Schuljahr 31.7.', schuljahrEnde('2026-07-31') === '2026-07-31');
pruefe('Schuljahr 1.8.', schuljahrEnde('2026-08-01') === '2027-07-31');
pruefe('Frist 1 Jahr', aufbewahrenBis('2024-10-01', 1) === '2026-07-31');
pruefe('Frist 0', aufbewahrenBis('2024-10-01', 0) === '2025-07-31');
pruefe('fällig nach Frist', faellig('2024-10-01', '2026-12-09', 1));
pruefe('am letzten Tag nicht fällig', !faellig('2024-10-01', '2026-07-31', 1));
pruefe('laufendes Jahr nicht fällig', !faellig('2025-10-01', '2026-12-09', 1));
pruefe('Zeitstempel geht', faellig('2024-10-01T08:30:00.000Z', '2026-12-09', 1));
pruefe('ohne Datum nie', !faellig(undefined, '2026-12-09', 0));

// Testdaten: Fantasieklassen (laufend, Herbst 2026) plus alte Daten
function daten(): Daten {
  const d = fantasieDaten();
  const alt: Kurs = { ...structuredClone(d.kurse[0]), id: 'alt', name: 'BKA 22-1 Wirtschaft', klasse: 'BKA 22-1', archiviert: '2024-07-10', schueler: ['alt1', 'f0'], halbjahre: [] };
  d.kurse.push(alt);
  d.schueler.push({ id: 'alt1', vorname: 'Erfunden', nachname: 'Altschüler', klasse: 'BKA 22-1' } as Daten['schueler'][number]);
  d.mitarbeit.push({ id: 'ma-alt', kursId: 'alt', schuelerId: 'alt1', zeit: '2024-03-01T08:00:00.000Z', stufe: 2, bausteine: [] });
  d.mitarbeit.push({ id: 'ma-alt-f0', kursId: 'alt', schuelerId: 'f0', zeit: '2024-03-01T08:00:00.000Z', stufe: 2, bausteine: [] });
  d.mitarbeit.push({ id: 'ma-laufend-alt', kursId: 'f-bka', schuelerId: 'f1', zeit: '2024-11-05T08:00:00.000Z', stufe: 3, bausteine: [] });
  d.fehlzeiten.push({ id: 'fz-alt', kursId: 'alt', schuelerId: 'alt1', datum: '2024-02-01', stunden: 2, status: 'E' });
  d.fehlzeiten.push({ id: 'fz-laufend-alt', kursId: 'f-bka', schuelerId: 'f1', datum: '2024-11-05', stunden: 2, status: 'UE' });
  d.notizen.push({ id: 'no-alt', schuelerId: 'f2', datum: '2024-05-01', text: 'alt' });
  d.material.push({ id: 'mat-alt', kursId: 'alt', ort: 'klasse', titel: 'x', art: 'link', url: 'https://example.org', erstellt: '2024-01-01T00:00:00.000Z' });
  d.termine.push({ id: 'te-alt', datum: '2024-05-01', titel: 'Exkursion', art: 'ausflug', kursIds: ['alt'] });
  d.termine.push({ id: 'te-beide', datum: '2024-05-02', titel: 'Projekttag', art: 'ausflug', kursIds: ['alt', 'f-bka'] });
  d.stundenplan.push({ kursId: 'alt', tag: 1, beginn: '07:00', ende: '07:45' });
  const hj = { id: '2024-1', name: '1. Hj. 2024/25', von: '2024-08-01', bis: '2025-01-31', abgeschlossen: '2025-02-01T00:00:00.000Z', profil: d.kurse[0].profil, gewichte: d.kurse[0].gewichte, schueler: d.kurse[0].schueler, leistungen: [], zellen: { 'x:f1': { wert: 2 } }, endnoten: {} };
  d.kurse[0].halbjahre = [hj, { ...hj, id: '2025-2', name: '2. Hj. 2025/26', von: '2026-02-01', bis: '2026-07-31' }];
  d.kurse[1].test = true; // Testklasse: nie anfassen
  d.mitarbeit.push({ id: 'ma-test-alt', kursId: d.kurse[1].id, schuelerId: d.kurse[1].schueler[0], zeit: '2023-03-01T08:00:00.000Z', stufe: 2, bausteine: [] });
  return d;
}

const heute = '2026-12-09';
const d = daten();
const vorher = { mitarbeit: d.mitarbeit.length, fehlzeiten: d.fehlzeiten.length, kurse: d.kurse.length, schueler: d.schueler.length };
const plan = loeschPlan(d, heute, 1);
pruefe('Plan ändert nichts', d.mitarbeit.length === vorher.mitarbeit && d.kurse.length === vorher.kurse);
pruefe('beendete Klasse fällig', plan.posten.some((p) => p.art === 'klasse' && p.kursId === 'alt'));
pruefe('altes Halbjahr fällig', plan.posten.some((p) => p.art === 'halbjahr' && p.halbjahrId === '2024-1'));
pruefe('letztes Halbjahr nicht fällig', !plan.posten.some((p) => p.halbjahrId === '2025-2'));
pruefe('Summe Klassen', plan.summe.klassen === 1, plan.summe);
pruefe('Summe Schüler', plan.summe.schueler === 1, plan.summe);
pruefe('Summe Smileys', plan.summe.muendlich === 3, plan.summe); // 2 in alt, 1 alt in laufender Klasse
pruefe('Summe Notizen', plan.summe.notizen === 1, plan.summe);
pruefe('Testklasse nicht im Plan', !plan.posten.some((p) => p.kursId === d.kurse[1].id));

const kein = loeschPlan(d, heute, 2);
pruefe('2 Jahre: alte Klasse (beendet 2024-07) noch nicht fällig? bis 2026-07-31 → fällig', kein.posten.some((p) => p.kursId === 'alt'));
pruefe('2 Jahre: Halbjahr 2024/25 bleibt', !kein.posten.some((p) => p.halbjahrId === '2024-1'));

loeschen(d, heute, 1);
pruefe('Klasse weg', !d.kurse.some((k) => k.id === 'alt'));
pruefe('Smileys der Klasse weg', !d.mitarbeit.some((m) => m.kursId === 'alt'));
pruefe('alter Smiley laufende Klasse weg', !d.mitarbeit.some((m) => m.id === 'ma-laufend-alt'));
pruefe('alte Fehlzeit laufende Klasse weg', !d.fehlzeiten.some((m) => m.id === 'fz-laufend-alt'));
pruefe('laufende Smileys bleiben', d.mitarbeit.length === vorher.mitarbeit - 3, { vorher: vorher.mitarbeit, jetzt: d.mitarbeit.length });
pruefe('laufende Fehlzeiten bleiben', d.fehlzeiten.length === vorher.fehlzeiten - 2);
pruefe('Schüler nur dort weg', !d.schueler.some((s) => s.id === 'alt1') && d.schueler.some((s) => s.id === 'f0'));
pruefe('Schülerzahl', d.schueler.length === vorher.schueler - 1);
pruefe('Notiz weg', !d.notizen.some((n) => n.id === 'no-alt') && d.notizen.length === 1);
pruefe('Material weg', !d.material.some((m) => m.kursId === 'alt'));
pruefe('Stundenplan weg', !d.stundenplan.some((s) => s.kursId === 'alt'));
pruefe('Termin nur der Klasse weg', !d.termine.some((t) => t.id === 'te-alt'));
pruefe('gemeinsamer Termin bleibt ohne Klasse', JSON.stringify(d.termine.find((t) => t.id === 'te-beide')?.kursIds) === '["f-bka"]');
pruefe('Halbjahr-Archiv gekürzt', d.kurse[0].halbjahre?.length === 1 && d.kurse[0].halbjahre[0].id === '2025-2');
pruefe('Testklasse unberührt', d.mitarbeit.some((m) => m.id === 'ma-test-alt'));
pruefe('danach nichts mehr fällig', loeschPlan(d, heute, 1).posten.length === 0, loeschPlan(d, heute, 1).posten);

// Stände: „vorher“ höchstens 30 Tage (sonst hielte ein alter Stand gelöschte Daten fest)
const jetzt = new Date('2026-12-09T10:00:00Z');
const st = [
  { id: 'vor-a', erstellt: '2026-12-01T10:00:00.000Z', anlass: 'vorher' as const },
  { id: 'vor-b', erstellt: '2026-10-01T10:00:00.000Z', anlass: 'vorher' as const },
  { id: '2026-12-09', erstellt: '2026-12-09T08:00:00.000Z', anlass: 'taeglich' as const }
];
const weg = ueberzaehlig(st, jetzt);
pruefe('alter vorher-Stand fällt weg', weg.includes('vor-b'));
pruefe('neuer vorher-Stand bleibt', !weg.includes('vor-a'));
pruefe('Tagesstand bleibt', !weg.includes('2026-12-09'));

console.log(`loeschen: ${ok} ok, ${fehler.length} Fehler`);
if (fehler.length) { console.error(fehler.join('\n')); process.exit(1); }
