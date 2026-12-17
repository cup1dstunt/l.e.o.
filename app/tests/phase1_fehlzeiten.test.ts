// Regressionstests Phase 1 · Hermes: Fehlzeiten und OSZ-Prozente (R-01 bis R-09). Erfundene Daten. Aufruf: npm test
import { zahlen, fehlprofil } from '../src/lib/klassenleitung.ts';
import { klassenstand } from '../src/lib/klassenzeiten.ts';
import { bericht } from '../src/lib/gespraechsbericht.ts';
import { fehlzeitenVon, stundenbasis } from '../src/lib/hilfen.ts';
import { rechne } from '../src/lib/rechnen.ts';
import { holen, uebernehmen, untisKey } from '../src/lib/untisimport.ts';
import { beispielDaten } from '../src/lib/beispiel.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

// ---------- R-01..R-08: Fehlzeiten konsistent ----------
{
  const tage = Array.from({ length: 10 }, (_, i) => {
    const d = new Date(Date.UTC(2026, 10, 2 + i));
    return d.toISOString().slice(0, 10);
  });
  const basis = tage.map((datum) => ({ datum, beginn: '08:00', ende: '08:45', fach: 'Englisch', stunden: 1 }));
  const schueler = [101, 102].map((untisId) => ({ untisId, vorname: 'Test', nachname: `Person${untisId}` }));
  const k: any = { klasseId: 1, name: 'QA', quelle: 'untis', liste: 'export', von: '2026-08-01', bis: '2027-01-31',
    gehalten: 10, geplant: 10, basis, schueler, fehl: [{ ...basis[2], untisId: 101, stunden: 1, status: 'E' }], versp: [] };
  const zeiten = Object.fromEntries(schueler.map((s) => [s.untisId, [{ von: k.von, bis: k.bis }]]));
  const abruf = '2026-11-20T09:00:00.000Z';
  const bestaetigt = klassenstand(k, zeiten as any, abruf);
  gleich('R-01 Tabelle/Profil/Bericht 1/10', [zahlen(bestaetigt)[0].quote, fehlprofil(bestaetigt, 101).gesamt?.quote, bericht(bestaetigt, 101, abruf)?.gesamt?.quote], [0.1, 0.1, 0.1]);
  const doppelt: any = { ...bestaetigt, fehl: [...bestaetigt.fehl, { ...bestaetigt.fehl[0] }] };
  gleich('R-02 Dublette sperrt Tabelle und Profil gleich', [zahlen(doppelt)[0].quote, fehlprofil(doppelt, 101).gesamt?.quote, bericht(doppelt, 101, abruf)?.gesamt?.quote], [null, null, null]);
  const teil: any = { ...bestaetigt, basis: [...(bestaetigt.basis ?? []), { datum: '2026-11-19', beginn: '10:00', ende: '11:30', fach: 'Englisch', stunden: 2 }],
    gehalten: 12, fehl: [{ datum: '2026-11-19', beginn: '10:00', stunden: 1, status: 'E', untisId: 101, fach: 'Englisch' }] };
  gleich('R-03 Teilstunde sperrt Tabelle und Profil', [zahlen(teil)[0].quote, fehlprofil(teil, 101).gesamt?.quote], [null, null]);
}

{
  // R-04/R-05/R-08/R-09 und stundenbasis-Fallback
  const d: any = { version: 1, schueler: [{ id: 's1' }], kurse: [{ id: 'k1', fach: 'Englisch', klasse: 'QA', profil: 'OSZ', schueler: ['s1'], leistungen: [
    { id: 'm1', name: 'Sep', art: 'Monatsnote', gruppe: 'mitarbeit', gewicht: 1 },
    { id: 'm2', name: 'Okt', art: 'Monatsnote', gruppe: 'mitarbeit', gewicht: 1 }
  ], zellen: { 'm1:s1': { prozent: 80 }, 'm2:s1': { prozent: 60 } }, endnoten: {}, gewichte: { klausuren: 0.5, sonstige: 0.5, mitarbeit: 0.6, sl: 0.4 }, stundenGehalten: 0, untisStunden: [], lernstoff: {}, sitzplan: { vorlage: 'leer', spalten: 1, reihen: 1, tische: [true], belegung: {} } }],
    fehlzeiten: [{ id: 'f1', kursId: 'k1', schuelerId: 's1', datum: '2026-11-04', beginn: '08:00', stunden: 1, status: 'E', quelle: 'untis' }, { id: 'f2', kursId: 'k1', schuelerId: 's1', datum: '2026-11-04', beginn: '09:00', stunden: 1, status: 'offen', quelle: 'eigen' }],
    verspaetungen: [], notizen: [], nachschreiben: [], termine: [], material: [], stundenplan: [], einstellungen: { untis: { halbjahrVon: '2026-08-01', halbjahrBis: '2027-07-31', ausfaelle: [] } } };
  const fz = fehlzeitenVon(d, 'k1', 's1', new Date(2026, 10, 5, 12, 0));
  gleich('R-04 leerer Nenner liefert null', fz.quote, null);
  const d2 = JSON.parse(JSON.stringify(d)); d2.kurse[0].stundenGehalten = 10;
  const fz2 = fehlzeitenVon(d2, 'k1', 's1', new Date(2026, 10, 5, 12, 0));
  gleich('R-05/R-08 gemischte Quellen zählen beide Blöcke', [fz2.stunden, Math.round((fz2.quote ?? 0) * 100) / 100], [2, 0.2]);
  const d3 = JSON.parse(JSON.stringify(d2)); d3.fehlzeiten[1].beginn = '08:00';
  gleich('R-08 Dublette am selben Block zählt einmal', fehlzeitenVon(d3, 'k1', 's1', new Date(2026, 10, 5, 12, 0)).stunden, 1);
  const e = rechne(d2.kurse[0], 's1');
  gleich('R-09 OSZ mündlich nur Prozentwerte', [e.prozent?.mitarbeit, e.gesamt], [70, 2]);
}

// ---------- DS-19: echter Import erzeugt stundenGehalten 23 am Morgen; Altbestände bleiben getrennt ----------
{
  const KL = { id: 16, name: 'QA 26-1' };
  const EN = { id: 10, name: 'Englisch', longName: 'Englisch' };
  const ich = { id: 77, name: 'QA' };
  const stunde = (datum: number, startTime: number, endTime: number) => ({
    date: datum, startTime, endTime, kl: [KL], su: [{ id: EN.id, name: EN.name, longname: EN.longName }], te: [ich], ro: []
  });
  const untisZahl = (x: Date) => Number(`${x.getFullYear()}${String(x.getMonth() + 1).padStart(2, '0')}${String(x.getDate()).padStart(2, '0')}`);
  const plan: any[] = [];
  for (let i = 0; i < 23; i++) plan.push(stunde(untisZahl(new Date(2026, 10, 3 - i)), 800, 845));
  plan.push(stunde(20261104, 800, 845), stunde(20261104, 845, 930));
  const schueler = [{ id: 101, key: 'S1', foreName: 'Test', longName: 'Person', name: 'Person', gender: 'male' }];
  const buch = [{ studentId: 'S1', date: 20261103, startTime: 800, teacherIds: ['QA'], excuseStatus: 'entsch.', absenceReason: 'K', absentTime: 45 }];
  const sz: any = {
    schule: 'qa', benutzer: 'qa', person: { typ: 2, id: 77 }, rechte: 0, abmelden: async () => {},
    rest: async () => { throw new Error('nicht da'); },
    r: async (m: string, par: any) => {
      if (m === 'getCurrentSchoolyear') return { startDate: 20260801, endDate: 20270131 };
      if (m === 'getKlassen') return [KL];
      if (m === 'getSubjects') return [EN];
      if (m === 'getRooms' || m === 'getHolidays' || m === 'getExamTypes' || m === 'getExams') return [];
      if (m === 'getTimetable') return plan;
      if (m === 'getTimetableWithAbsences') return buch.filter((x) => x.date >= par.options.startDate && x.date <= par.options.endDate);
      if (m === 'getStudents') return [...schueler];
      throw new Error(m);
    }
  };
  const jetzt = new Date(2026, 10, 4, 7, 30);
  const p = await holen(sz, () => {}, { jetzt });
  const d: any = beispielDaten();
  d.kurse = []; d.schueler = [];
  uebernehmen(d, p, { beispielEntfernen: true, benutzer: 'qa', schule: 'qa' });
  const kurs = d.kurse.find((x: any) => x.untis && untisKey(x.untis) === '16-10');
  gleich('DS-19 Import um 07:30 berechnet 23 beendete Einheiten', p.kurse[0]?.gehalten, 23);
  gleich('DS-19 uebernehmen speichert 23 (nicht im Test gesetzt)', kurs?.stundenGehalten, 23);
  gleich('DS-19 mit Terminen um 07:30: 23 von 25', [stundenbasis(d, kurs, jetzt).gehalten, stundenbasis(d, kurs, jetzt).geplant], [23, 25]);
  const ohneTermine = JSON.parse(JSON.stringify(kurs)); delete ohneTermine.untisStunden;
  gleich('DS-19 Fallback ohne Termine: importierte 23', stundenbasis({ ...d, kurse: [ohneTermine] } as any, ohneTermine, jetzt).gehalten, 23);
  gleich('DS-19 nach Stundenende (10:30) zählen alle 25', stundenbasis(d, kurs, new Date(2026, 10, 4, 10, 30)).gehalten, 25);
  const altbestand = JSON.parse(JSON.stringify(ohneTermine)); altbestand.stundenGehalten = 25;
  gleich('DS-19 Altbestand ohne Termine bleibt gespeicherte 25 (dokumentiert, nicht automatisch korrigierbar)', stundenbasis({ ...d, kurse: [altbestand] } as any, altbestand, jetzt).gehalten, 25);
}

console.log(`Phase 1 Fehlzeiten: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
