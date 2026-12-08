// Prüft Live-Stunde und Anwesenheit: Ausfall (WU1), Verspätungen nach Wochentag (FB14), Trendpfeil (E88), eigene Sitzplan-Vorlagen (E86).
// Aufruf: npm test
import { stundenHeute, verspaetungenNachWochentag, mitarbeitTrend, isoDatum } from '../src/lib/hilfen.ts';
import { ausVorlage, ausEigener, alsVorlage } from '../src/lib/sitzplan.ts';
import { fehltSetzen, daSetzen, verspaetungSetzen, bewerten } from '../src/lib/erfassen.ts';
import { monatsSpalte } from '../src/lib/raster.ts';
import { zerlegen, zusammensetzen, datensatz, ARTEN } from '../src/lib/ablage.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

// Donnerstag, 19.11.2026, 10:15 Uhr
const jetzt = new Date(2026, 10, 19, 10, 15);
const d: any = {
  stundenplan: [
    { kursId: 'a', tag: 4, beginn: '09:45', ende: '11:15' },
    { kursId: 'b', tag: 4, beginn: '11:30', ende: '13:00' },
    { kursId: 'c', tag: 5, beginn: '08:00', ende: '09:30' }
  ],
  einstellungen: { untis: { ausfaelle: [] } },
  mitarbeit: []
};
let p = stundenHeute(d, jetzt);
gleich('läuft ohne Ausfall', p.laeuft?.kursId, 'a');
gleich('nächste ohne Ausfall', p.naechste?.kursId, 'b');

d.einstellungen.untis.ausfaelle = ['a|2026-11-19|09:45'];
p = stundenHeute(d, jetzt);
gleich('Ausfall läuft nicht', p.laeuft, undefined);
gleich('Ausfall gemeldet', p.ausfallJetzt?.kursId, 'a');
gleich('Ausfall in der Leiste markiert', p.heute.map((s) => s.ausfall), [true, false]);
gleich('nächste bleibt', p.naechste?.kursId, 'b');

d.einstellungen.untis.ausfaelle = ['a|2026-11-19|09:45', 'b|2026-11-19|11:30'];
p = stundenHeute(d, jetzt);
gleich('nächste überspringt Ausfall, nimmt morgen', [p.naechste?.kursId, p.naechste?.tagText], ['c', 'morgen']);
d.einstellungen.untis.ausfaelle.push('c|2026-11-20|08:00');
p = stundenHeute(d, jetzt);
gleich('Ausfall morgen übersprungen, nächste Woche', [p.naechste?.kursId, p.naechste?.tagText], ['a', 'Do']);
gleich('isoDatum lokal', isoDatum(new Date(2026, 0, 5, 23, 59)), '2026-01-05');

// Verspätungen: 16.11.2026 ist Montag
const v = verspaetungenNachWochentag([
  { datum: '2026-11-16', minuten: 5 }, { datum: '2026-11-23', minuten: 10 }, { datum: '2026-11-18', minuten: 3 }
]);
gleich('Wochentag Anzahl', v.map((x) => x.anzahl), [2, 0, 1, 0, 0]);
gleich('Wochentag Minuten', v.map((x) => x.minuten), [15, 0, 3, 0, 0]);

// Trend: niedrige Stufe = besser
const e = (zeit: string, stufe: number) => ({ kursId: 'a', schuelerId: 's', zeit, stufe });
d.mitarbeit = [e('2026-10-05T10:00', 4), e('2026-10-12T10:00', 4), e('2026-11-05T10:00', 2)];
gleich('Trend besser', mitarbeitTrend(d, 'a', 's'), 'besser');
d.mitarbeit = [e('2026-10-05T10:00', 2), e('2026-11-05T10:00', 4)];
gleich('Trend schlechter', mitarbeitTrend(d, 'a', 's'), 'schlechter');
d.mitarbeit = [e('2026-11-05T10:00', 2)];
gleich('Trend ohne Vormonat', mitarbeitTrend(d, 'a', 's'), '');

// Eigene Vorlage: Tische kopiert, keine Belegung
const plan = ausVorlage('gruppen');
plan.belegung = { 3: 'x' };
const ev = alsVorlage(plan, 'eigen-1', 'Raum 204');
gleich('Vorlage ohne Belegung', 'belegung' in ev, false);
const neu = ausEigener(ev);
neu.tische[0] = !neu.tische[0];
gleich('Vorlage bleibt unverändert', ev.tische[0], plan.tische[0]);
gleich('Vorlage-ID', neu.vorlage, 'eigen-1');

// ---------- Zwei-Geräte-Test 08.12.2026: feste Kennungen, damit iPad und PC denselben Datensatz anlegen ----------
{
  const pc: any = { fehlzeiten: [], verspaetungen: [], mitarbeit: [] };
  const ipad: any = { fehlzeiten: [], verspaetungen: [], mitarbeit: [] };
  for (const d of [pc, ipad]) fehltSetzen(d, 'k1', 's1', '2026-12-08', 2);
  gleich('Fehlzeit: gleiche Kennung auf beiden Geräten', pc.fehlzeiten[0].id, ipad.fehlzeiten[0].id);
  fehltSetzen(pc, 'k1', 's1', '2026-12-08', 2);
  gleich('Fehlzeit: zweimal fehlt bleibt eine', pc.fehlzeiten.length, 1);
  verspaetungSetzen(pc, 'k1', 's1', '2026-12-08', '08:10', 10);
  verspaetungSetzen(ipad, 'k1', 's1', '2026-12-08', '08:15', 15);
  gleich('Verspätung ersetzt Fehlzeit, gleiche Kennung', [pc.fehlzeiten.length, pc.verspaetungen[0].id === ipad.verspaetungen[0].id], [0, true]);
  daSetzen(pc, 'k1', 's1', '2026-12-08');
  gleich('da: nichts mehr eingetragen', [pc.fehlzeiten.length, pc.verspaetungen.length], [0, 0]);
  const a = bewerten(pc, 'k1', 's1', '2026-12-08', '2026-12-08T09:00:00.000Z', 4);
  const b = bewerten(ipad, 'k1', 's1', '2026-12-08', '2026-12-08T09:05:00.000Z', 3);
  gleich('Bewertung: gleiche Kennung, neu ohne „vorher“', [a.e.id === b.e.id, a.vorher], [true, undefined]);
  gleich('Bewertung: zweite ändert den Eintrag', [bewerten(pc, 'k1', 's1', '2026-12-08', '2026-12-08T09:10:00.000Z', 2).vorher, pc.mitarbeit.length, pc.mitarbeit[0].stufe], [4, 1, 2]);
  let n = 0;
  const kurs: any = { leistungen: [] };
  const kurs2: any = { leistungen: [] };
  gleich('Monatsspalte: gleiche Kennung auf beiden Geräten', monatsSpalte(kurs, '2026-12', () => 'z' + n++)!.id, monatsSpalte(kurs2, '2026-12', () => 'z' + n++)!.id);
  kurs.leistungen.push({ id: 'mn-2027-01', gruppe: 'klausuren' });
  gleich('Monatsspalte: Kennung belegt → zufällig', monatsSpalte(kurs, '2027-01', () => 'zufall')!.id, 'zufall');
}

// ---------- Schnellnotiz-Eingang und Klassenbuch-Haken werden gespeichert (vorher nach Neuladen weg) ----------
{
  const d: any = { einstellungen: { x: 1 }, schueler: [], kurse: [], mitarbeit: [], fehlzeiten: [], verspaetungen: [], notizen: [], nachschreiben: [], termine: [], material: [], stundenplan: [],
    eingang: [{ id: 'e1', datum: '2026-12-08', text: 'Kopien' }], klassenbuch: ['2026-12-08|k1'] };
  const teile = zerlegen(d);
  gleich('Eingang und Klassenbuch werden zerlegt', [[...teile.get('eingang')!.keys()], [...teile.get('klassenbuch')!.keys()]], [['e1'], ['2026-12-08|k1']]);
  const saetze = new Map(ARTEN.map((art) => [art, [...teile.get(art)!].map(([id, json], i) => datensatz(id, json, i))]));
  const zurueck = zusammensetzen(saetze)!;
  gleich('… und kommen wieder heraus', [zurueck.eingang, zurueck.klassenbuch], [d.eingang, d.klassenbuch]);
}

console.log(`${ok} Live-Stunde-Prüfungen bestanden, ${fehler} fehlgeschlagen`);
if (fehler) process.exit(1);
