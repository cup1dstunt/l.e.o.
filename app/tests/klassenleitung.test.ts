// Prüft die Klassenleitung (E179) mit erfundenen WebUntis-Antworten: Wer ist Klassenleitung, Klassenliste aus dem
// Klassenbuch oder Export, Fehlzeiten aller Fächer der eigenen Klasse (fremde Klassen werden verworfen), Quote,
// Fristen, Klassenbucheinträge, kurzer Abgleich und Mischen zwischen Geräten.
// Aufruf: npm test
import { leitungErkennen, leitungGepflegt, klassenStunden, leitungBasis, fehlprofil, fehlmuster, einheitenZaehlen, Sammler, auswerten, eintraegeAus, leitungMischen, listeAusExport, listeAusBericht, ohneAusgeblendete, ausSchluessel,
  leitungSortieren, zahlen, offeneTage, wochentage, quoteStufe, tageVon, ntaVon, ntaSchluessel, leitungOpt, leitungKlassen, fristTage } from '../src/lib/klassenleitung.ts';
import { holen, uebernehmen, artAusUntis } from '../src/lib/untisimport.ts';
import { einstellungenMischen } from '../src/lib/abgleich.ts';
import { beispielDaten } from '../src/lib/beispiel.ts';
import type { LeitungKlasse } from '../src/lib/typen.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

// ---------- Wer ist Klassenleitung? ----------
const klassen = [
  { id: 1, name: '2FOS25-1', teacher1: 77, teacher2: 0 },
  { id: 2, name: 'KA25i', teacher1: 12, teacher2: 77 },
  { id: 3, name: 'AM25', teacher1: { id: 12, name: 'Xyz' } },
  { id: 4, name: 'BL26', teacher1: 'Ben' },
  { id: 5, name: 'IT26' }
];
gleich('über Personennummer (teacher1 und teacher2)', leitungErkennen(klassen, { id: 77 }).map((k) => k.name), ['2FOS25-1', 'KA25i']);
gleich('über Kürzel', leitungErkennen(klassen, { id: 99, kuerzel: 'ben' }).map((k) => k.name), ['BL26']);
gleich('von Hand, Schreibweise egal', leitungErkennen(klassen, { id: 99 }, ['it 26']), [{ klasseId: 5, name: 'IT26', quelle: 'hand' }]);
gleich('von Hand, aber auch laut WebUntis: einmal', leitungErkennen(klassen, { id: 77 }, ['2fos25-1']).length, 2);
gleich('von Hand, in WebUntis unbekannt', leitungErkennen(klassen, { id: 99 }, ['XY9']), [{ klasseId: 0, name: 'XY9', quelle: 'hand' }]);
gleich('Teacher-Felder gepflegt: Anteil', leitungGepflegt(klassen), 0.8);

// ---------- Stunden der Klasse ----------
const tag = (n: number) => { const x = new Date(Date.now() - n * 864e5); return x.getFullYear() * 10000 + (x.getMonth() + 1) * 100 + x.getDate(); };
const iso = (n: number) => { const s = String(n); return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`; };
const t1 = tag(10), t2 = tag(8), t3 = tag(3), morgen = tag(-1);
const FOS = { id: 1, name: '2FOS25-1' }, KA = { id: 2, name: 'KA25i' };
const EN = { id: 10, name: 'E', longname: 'Englisch' }, MA = { id: 11, name: 'MA', longname: 'Mathematik' }, RE = { id: 12, name: 'RE', longname: 'Religion' };
const st = (date: number, su: any, te: string, startTime: number, endTime: number, mehr: any = {}) => ({ date, kl: [FOS], su: [su], te: [{ id: 0, name: te }], startTime, endTime, ...mehr });
const klassenplan = [
  ...[t1, t2, t3, morgen].map((t) => st(t, EN, 'Ben', 800, 930)), // eigenes Fach
  ...[t1, t2, t3, morgen].map((t) => st(t, MA, 'Mül', 1000, 1130)), // fremdes Fach
  st(t2, RE, 'Rel', 1200, 1330), st(t2, RE, 'Eth', 1200, 1330), // Teilungsgruppe parallel: einmal zählen
  st(t3, MA, 'Mül', 1200, 1330, { code: 'cancelled' }), // Ausfall zählt nicht
  st(t1, EN, 'Ben', 1400, 1530, { kl: [FOS, KA] }) // zusammengelegt
];
const ks = klassenStunden(klassenplan, new Map([[10, 'Englisch'], [11, 'Mathematik'], [12, 'Religion']]));
gleich('Fach aus der Fächerliste', ks[0].fach, 'Englisch');
gleich('zusammengelegt erkannt', ks.at(-1)!.mehrere, true);
gleich('Einheiten: Teilung einmal, ohne Ausfall, ohne morgen', einheitenZaehlen(ks, tag(0)), { gehalten: 2 * 3 + 2 * 3 + 2 + 2, geplant: 2 * 4 + 2 * 4 + 2 + 2 });

// ---------- Klassenbuch-Zeilen sammeln und auswerten ----------
const z = (studentId: string, date: number, startTime: number, teacherIds: string[], excuseStatus: string, absenceReason = '', absentTime = 90) =>
  ({ studentId, date, startTime, teacherIds, excuseStatus, absenceReason, absentTime });
const buch = [
  z('S1', t1, 800, ['Ben'], 'entsch.'), z('S1', t2, 1000, ['Mül'], 'nicht entsch.', 'UE'), z('S1', t3, 800, ['Ben'], ''), // Anna: E, UE, offen
  z('S2', t1, 1000, ['Mül'], 'Verspätung', 'V (z)', 12), z('S2', t2, 800, ['Ben'], 'Verspätung', 'V (z)', 5), // Gero: zwei Verspätungen
  z('S3', t2, 1200, ['Rel'], 'entsch.'), z('S3', t3, 1000, ['Mül'], 'entsch.'), // Kai: Religion + Mathe
  z('X9', t1, 800, ['Fremd'], 'entsch.'), z('X9', t2, 800, ['Fremd'], 'entsch.'), // andere Klasse zur selben Zeit: verwerfen
  z('S1', t2, 800, [], ''), // ganztägig von der Klassenleitung, ohne Lehrkraft: Anna ist bekannt, bleibt
  z('X8', t2, 800, [], 'entsch.'), // ganztägig, Schüler unbekannt: verwerfen
  z('S4', t1, 1400, ['Ben'], 'entsch.'), z('S4', t2, 1400, ['Ben'], 'entsch.') // nur in zusammengelegter Stunde (t2 gibt es nicht): KA-Schüler, nicht ableiten
];
const alle = [
  { id: 501, key: 'S1', foreName: 'Anna', longName: 'Muster', gender: 'female' },
  { id: 502, key: 'S2', foreName: 'Gero', longName: 'Nordmann', gender: 'male' },
  { id: 503, key: 'S3', foreName: 'Kai', longName: 'Kraus', gender: 'male' },
  { id: 504, key: 'S4', foreName: 'Lea', longName: 'Kaiser', gender: 'female' },
  { id: 509, key: 'X9', foreName: 'Fremd', longName: 'Andere', gender: 'male' },
  { id: 508, key: 'X8', foreName: 'Noch', longName: 'Jemand', gender: 'male' }
];
const finde = (nr: unknown) => alle.find((s) => s.key === nr);
const art = (x: any) => artAusUntis(x.excuseStatus, x.absenceReason, x.absentTime);
const sam = new Sammler(ks);
for (const x of buch) sam.nimm(x, x.teacherIds);
gleich('fremde Lehrkraft nicht gesammelt', sam.zeilen.some((x) => x.z.studentId === 'X9'), false);
const a = auswerten(sam.zeilen, finde, art);
gleich('Klassenliste aus dem Klassenbuch (≥ 2 Tage)', a.schueler.map((s) => s.vorname), ['Kai', 'Anna', 'Gero']);
gleich('Herkunft Klassenbuch', a.liste, 'klassenbuch');
gleich('Fehlzeiten Anna: E, UE, offen und ganztägig offen', a.fehl.filter((f) => f.untisId === 501).map((f) => f.status), ['E', 'UE', 'offen', 'offen']);
gleich('Fach bei der Fehlzeit', a.fehl.find((f) => f.untisId === 501 && f.status === 'UE')?.fach, 'Mathematik');
gleich('Verspätungen getrennt, mit Minuten', a.versp.map((v) => v.minuten), [12, 5]);
gleich('Fremde Schüler verworfen', a.fehl.some((f) => f.untisId === 509 || f.untisId === 508), false);

// E186: gekoppelter Kurs, den WebUntis im Klassenplan NICHT als zusammengelegt kennzeichnet (kl nur die eigene Klasse).
// Max (KA-Schüler) sitzt in Bens Englisch, fehlt aber sonst in Stunden seiner eigenen Klasse (andere Lehrkräfte).
// Anna fehlt einen ganzen Tag in der eigenen Klasse: bleibt.
{
  const sam2 = new Sammler(ks);
  const zz = [
    z('S1', t1, 800, ['Ben'], 'entsch.'), z('S1', t1, 1000, ['Mül'], 'entsch.'), z('S1', t3, 800, ['Ben'], 'entsch.'), z('S1', t3, 1000, ['Mül'], 'entsch.'),
    z('X7', t1, 800, ['Ben'], 'entsch.'), z('X7', t1, 1000, ['Kol'], 'entsch.'), z('X7', t1, 1200, ['Kol'], 'entsch.'),
    z('X7', t3, 800, ['Ben'], 'entsch.'), z('X7', t3, 1000, ['Kol'], 'entsch.'), z('X7', t3, 1200, ['Kol'], 'entsch.')
  ];
  for (const x of zz) sam2.nimm(x, x.teacherIds);
  const alle2 = [...alle, { id: 507, key: 'X7', foreName: 'Max', longName: 'Fremdklasse' }];
  const f2 = (nr: unknown) => alle2.find((s) => s.key === nr);
  gleich('ohne Anteil: nur ein Fach der Klasse reicht nicht (E206)', auswerten(sam2.zeilen, f2, art).schueler.map((s) => s.vorname), ['Anna']);
  gleich('mit Anteil: nur wer überwiegend in Stunden der Klasse fehlt', auswerten(sam2.zeilen, f2, art, undefined, undefined, sam2.gesamt).schueler.map((s) => s.vorname), ['Anna']);
  gleich('Anteil zählt alle Zeilen an Klassentagen', sam2.gesamt.get('X7'), 6);
}

// E206: Fremde Schüler in der Klassenleitung
{
  // (a) Klassenleitung einer anderen Klasse (Kol) trägt ganze Fehltage ihrer Schüler ein und unterrichtet zur selben
  // Zeit unsere Klasse. Die Zeile nennt die Lehrkraft der Stunde (Fremd), „u:Kol“ ist nur, wer eingetragen hat.
  const plan = [t1, t3].flatMap((t) => [st(t, EN, 'Kol', 800, 930), st(t, MA, 'Kol', 1000, 1130)]);
  const sam3 = new Sammler(klassenStunden(plan));
  const zeilen3 = [t1, t3].flatMap((t) => [z('X6', t, 800, ['Fremd'], 'entsch.'), z('X6', t, 1000, ['Fremd2'], 'entsch.')]);
  for (const x of zeilen3) sam3.nimm(x, [...x.teacherIds, 'u:Kol']);
  gleich('Eintragende Person zählt nicht, wenn die Zeile eine Lehrkraft nennt', sam3.zeilen.filter((x) => x.lehrer).length, 0);
  // ohne Lehrkraft in der Zeile bleibt „u:“ als Hinweis erlaubt
  const sam4 = new Sammler(klassenStunden(plan));
  sam4.nimm(z('S1', t1, 800, [], 'entsch.'), ['u:Kol']);
  gleich('ohne Lehrkraft in der Zeile: eintragende Person gilt weiter', sam4.zeilen[0]?.lehrer, true);

  // (b) Nur in einem Fach (gekoppelter Kurs), dafür an zwei Tagen und ohne andere Zeilen: nicht in die Liste
  const sam5 = new Sammler(ks);
  for (const x of [z('X5', t1, 800, ['Ben'], 'Verspätung', 'V (z)', 5), z('X5', t3, 800, ['Ben'], 'Verspätung', 'V (z)', 7)]) sam5.nimm(x, x.teacherIds);
  const f5 = (nr: unknown) => (nr === 'X5' ? { id: 505, foreName: 'Ole', longName: 'Kurs' } : undefined);
  gleich('nur ein Fach der Klasse: nicht abgeleitet', auswerten(sam5.zeilen, f5, art, undefined, undefined, sam5.gesamt).schueler.length, 0);

  // (c) Schüler, die laut LUSD-/WebUntis-Export sicher in einer anderen Klasse sind, fallen aus der geschätzten Liste
  const kl = { name: '2FOS25-1', liste: 'klassenbuch', schueler: [{ untisId: 501, vorname: 'Anna', nachname: 'Muster' }, { untisId: 509, vorname: 'Fremd', nachname: 'Andere' }] } as LeitungKlasse;
  const bekannt = [{ untisId: 501, klasse: '2FOS 25-1', klasseSicher: true }, { untisId: 509, klasse: 'KA25i', klasseSicher: true }];
  gleich('sicher andere Klasse: raus', ohneAusgeblendete(kl, {}, bekannt).schueler.map((s) => s.vorname), ['Anna']);
  gleich('nur geratene Klasse: bleibt', ohneAusgeblendete(kl, {}, [{ untisId: 509, klasse: 'KA25i' }]).schueler.length, 2);
  gleich('zusammengelegte Klasse mit unserer: bleibt', ohneAusgeblendete(kl, {}, [{ untisId: 509, klasse: 'KA25i+2FOS25-1', klasseSicher: true }]).schueler.length, 2);
  const viele = Array.from({ length: 70 }, (_, i) => ({ untisId: i + 1, vorname: 'V' + i, nachname: 'N' + i }));
  gleich('eingelesene Liste mit 70 Personen (ganze Schule) wird nicht behalten', Object.keys(leitungOpt({ leitung: { klassen: [{ ...kl, liste: 'export', vonHand: true, schueler: viele }] } as any })!.listen).length, 0);
  gleich('eingelesene Liste: unberührt', ohneAusgeblendete({ ...kl, liste: 'export' }, {}, bekannt).schueler.length, 2);
}

// Export-Liste: Lea ist laut Export in der Klasse, Gero nicht (z. B. gewechselt)
const exportListe = listeAusExport([
  { vorname: 'Anna', nachname: 'Muster', klasse: '2FOS25-1', nta: '+25 % Zeit', geburt: '2008-01-02' },
  { vorname: 'Lea', nachname: 'Kaiser', klasse: '2FOS 25-1', nta: '', geburt: '' },
  { vorname: 'Kai', nachname: 'Kraus', klasse: '2FOS25-1', nta: '', geburt: '', untisId: 503 },
  { vorname: 'Zoe', nachname: 'Anders', klasse: 'KA25i', nta: '', geburt: '' }
], '2FOS25-1');
gleich('Export: nur eigene Klasse', exportListe.map((s) => s.vorname), ['Lea', 'Kai', 'Anna']);
const b = auswerten(sam.zeilen, finde, art, exportListe, alle);
gleich('Export: Nummern über den Namen', b.schueler.map((s) => s.untisId), [504, 503, 501]);
gleich('Export: Gero fällt raus', b.versp.length, 0);
gleich('Export: Lea in zusammengelegter Stunde gezählt', b.fehl.filter((f) => f.untisId === 504).length, 1);
gleich('Gleichnamige an der Schule: nicht raten', auswerten([], finde, art, [{ untisId: 0, vorname: 'Max', nachname: 'Mai' }], [{ id: 1, foreName: 'Max', longName: 'Mai' }, { id: 2, foreName: 'Max', longName: 'Mai' }]).schueler[0].untisId, 0);

// Stammdaten-Bericht (englische Spalten)
gleich('Bericht', listeAusBericht([{ id: '501', foreName: 'Anna', longName: 'Muster', 'klasse.name': '2FOS25-1', birthDate: '20080102', gender: 'female', 'attribute.Nachteilsausgleich': 'ja' }, { id: '7', foreName: 'X', longName: 'Y', 'klasse.name': 'AM25' }], '2FOS25-1'),
  [{ untisId: 501, vorname: 'Anna', nachname: 'Muster', geschlecht: 'w', nta: 'Nachteilsausgleich (laut WebUntis)', geburt: '2008-01-02' }]);

// E186: Bericht ohne Klassenspalte (WebUntis hat die Klasse ignoriert): nicht übernehmen
gleich('Bericht ohne Klassenspalte verworfen', listeAusBericht([{ id: '501', foreName: 'Anna', longName: 'Muster' }, { id: '7', foreName: 'X', longName: 'Y' }], '2FOS25-1'), []);

// E186: von Hand ausgeblendet
{
  const kl = { name: '2FOS 25-1', schueler: [{ untisId: 501, vorname: 'Anna', nachname: 'Muster' }, { untisId: 0, vorname: 'Lea', nachname: 'Kaiser' }] } as LeitungKlasse;
  gleich('ausblenden über Nummer und Name', ohneAusgeblendete(kl, { '2fos25-1': ['501', ausSchluessel(kl.schueler[1])] }).schueler.length, 0);
  gleich('andere Klasse unberührt', ohneAusgeblendete(kl, { ka25i: ['501'] }).schueler.length, 2);
}

// ---------- Klassenbucheinträge ----------
const ein = eintraegeAus([
  { id: 1, studentid: 'S1', surname: 'Muster', forname: 'Anna', date: t2, subject: 'MA', reason: 'Störung', text: 'Handy im Unterricht' },
  { id: 2, studentid: 'X9', surname: 'Andere', forname: 'Fremd', date: t2, subject: 'MA', reason: 'Störung', text: 'fremd' },
  { id: 3, surname: 'Kraus', forname: 'Kai', date: t3, subject: 'E', reason: '', text: 'Hausaufgabe fehlt' }
], a.schueler, finde);
gleich('Einträge nur der Klasse, neueste zuerst', ein.map((x) => [x.untisId, x.text]), [[503, 'Hausaufgabe fehlt'], [501, 'Handy im Unterricht']]);

// ---------- Auswertung für die Seite ----------
const k: LeitungKlasse = { klasseId: 1, name: '2FOS25-1', quelle: 'untis', schueler: a.schueler, liste: 'klassenbuch', gehalten: 16, geplant: 20, von: '', bis: '', fehl: a.fehl, versp: a.versp, eintraege: ein };
const zz = zahlen(k, {});
// Sortierung der Klassenleitung
{
  const a = { ...zz[0], s: { ...zz[0].s, nachname: 'Adler' } };
  const b = { ...zz[0], s: { ...zz[0].s, nachname: 'Berg' } };
  const original = [b, a];
  gleich('Name auf', leitungSortieren(original, 'name', true), [a, b]);
  gleich('Name ab', leitungSortieren(original, 'name', false), [b, a]);
  gleich('Gleichstand alphabetisch', leitungSortieren(original, 'quote', false), [a, b]);
  gleich('Original unverändert', original, [b, a]);
  for (const feld of ['quote', 'e', 'ue', 'offen', 'versp', 'eintraege'] as const) {
    const klein = { ...a, [feld]: 2 }, gross = { ...b, [feld]: 10 };
    gleich(feld + ' auf', leitungSortieren([gross, klein], feld, true), [klein, gross]);
    gleich(feld + ' ab', leitungSortieren([klein, gross], feld, false), [gross, klein]);
  }
}
const anna = zz.find((x) => x.s.untisId === 501)!;
gleich('Anna: Summen', [anna.fehl, anna.e, anna.ue, anna.offen], [8, 2, 2, 4]);
gleich('Anna: Quote', anna.quote, 0.5);
gleich('Gero: Verspätungen zählen nicht', [zz.find((x) => x.s.untisId === 502)!.fehl, zz.find((x) => x.s.untisId === 502)!.versp, zz.find((x) => x.s.untisId === 502)!.minuten], [0, 2, 17]);
gleich('Stufen', [quoteStufe(0.1), quoteStufe(0.16), quoteStufe(0.25), quoteStufe(0.3)], ['ok', 'achtung', 'hoch', 'n']);
gleich('Frist FOS 3, Berufsschule 14', [fristTage('2FOS25-1'), fristTage('KA25i')], [3, 14]);
const off = offeneTage(k, iso(tag(0)));
gleich('offene Tage je Tag einmal', off.map((t) => [t.datum, t.stunden]), [[iso(t2), 2], [iso(t3), 2]]);
gleich('Frist abgelaufen (FOS 3 Tage)', off.map((t) => t.abgelaufen), [true, false]);
const werktage = a.versp.filter((v) => { const w = new Date(v.datum + 'T12:00').getDay(); return w >= 1 && w <= 5; }).length;
gleich('Wochentage summieren (nur Mo–Fr)', wochentage(a.versp).reduce((s, t) => s + t.anzahl, 0), werktage);
gleich('Tage eines Schülers, neueste zuerst', tageVon(k, 501).map((t) => t.datum), [iso(t3), iso(t2), iso(t1)]);
gleich('NTA aus dem Export', ntaVon(k, { untisId: 9, vorname: 'A', nachname: 'B', nta: '+25 %' }), '+25 %');
gleich('NTA von Hand geht vor, leer = keiner', ntaVon(k, { untisId: 9, vorname: 'A', nachname: 'B', nta: '+25 %' }, { [ntaSchluessel(k, { untisId: 9, vorname: 'A', nachname: 'B' })]: '' }), '');

// ---------- kurzer Abgleich, Mischen, Einstellungen ----------
const alt = { abgerufen: '2026-12-01T08:00:00Z', klassen: [k] };
const neuK: LeitungKlasse = { ...k, fehl: [{ untisId: 501, datum: iso(t3), beginn: '08:00', stunden: 2, status: 'E' }], versp: [], eintraege: [] };
const gem = leitungMischen(alt, { abgerufen: '2026-12-02T08:00:00Z', klassenbuchAb: iso(t3), klassen: [neuK] });
gleich('kurzer Abgleich: ältere bleiben, neue ersetzen', gem.klassen[0].fehl.map((f) => `${f.datum.slice(8)}:${f.status}`).sort(), [...a.fehl.filter((f) => f.datum < iso(t3)).map((f) => `${f.datum.slice(8)}:${f.status}`), `${iso(t3).slice(8)}:E`].sort());
gleich('voller Abgleich ersetzt alles', leitungMischen(alt, { abgerufen: 'x', klassen: [neuK] }).klassen[0].fehl.length, 1);
gleich('Einstellungen: jüngerer Klassenleitungs-Stand gewinnt', einstellungenMischen({ leitung: { abgerufen: '2026-12-02' }, x: 1 } as any, { leitung: { abgerufen: '2026-12-01' }, x: 2 } as any, true), { leitung: { abgerufen: '2026-12-02' }, x: 2 });
gleich('Opt: Modul aus = nicht abfragen', leitungOpt({ module: { klassenleitung: false } }), undefined);
gleich('Opt: von Hand eingelesene Export-Listen weitergeben', Object.keys(leitungOpt({ leitung: { abgerufen: '', klassen: [{ ...k, liste: 'export', vonHand: true }] } })!.listen), ['2fos25-1']);
gleich('Opt: Liste aus dem Bericht jedes Mal neu (E186)', Object.keys(leitungOpt({ leitung: { abgerufen: '', klassen: [{ ...k, liste: 'export' }] } })!.listen), []);
gleich('Reiter: von Hand ohne Abruf', leitungKlassen({ leitungHand: ['IT26'], leitung: alt }).map((x) => [x.name, !!x.k]), [['2FOS25-1', true], ['IT26', false]]);

// ---------- holen und übernehmen ----------
const ich = { id: 77, name: 'Ben' };
const eigenePlan = [t1, t2, t3].map((t) => ({ date: t, kl: [FOS], su: [EN], te: [ich], ro: [], startTime: 800, endTime: 930 }));
let klassenbuchAufrufe = 0;
const sz: any = {
  schule: 'x', benutzer: 'ben', person: { typ: 2, id: 77 }, rechte: 0, abmelden: async () => {},
  rest: async () => { throw new Error('nicht da'); },
  r: async (m: string, p: any) => {
    if (m === 'getCurrentSchoolyear') return { startDate: tag(40), endDate: tag(-60) };
    if (m === 'getKlassen') return [{ ...FOS, teacher1: 77 }, { ...KA, teacher1: 12 }];
    if (m === 'getSubjects') return [EN, MA, RE].map((x) => ({ ...x, longName: x.longname }));
    if (m === 'getRooms' || m === 'getHolidays' || m === 'getExamTypes' || m === 'getExams') return [];
    if (m === 'getTimetable') return p.options.element.type === 1 ? klassenplan.map((s) => ({ ...s, te: s.te.map((t: any) => (t.name === 'Ben' ? ich : t)) })) : eigenePlan;
    if (m === 'getTimetableWithAbsences') { klassenbuchAufrufe++; return buch.filter((x) => x.date >= p.options.startDate && x.date <= p.options.endDate); }
    if (m === 'getStudents') return [...alle]; // holen leert die Liste danach (Rest der Schule verwerfen)
    if (m === 'getClassregEvents') return [{ studentid: 'S1', surname: 'Muster', forname: 'Anna', date: t2, subject: 'MA', reason: 'Störung', text: 'Handy' }, { studentid: 'X9', surname: 'Andere', forname: 'Fremd', date: t2, text: 'fremd' }];
    throw new Error(m);
  }
};
const ohne = await holen(sz, () => {});
gleich('ohne Klassenleitungs-Option: nicht abgefragt', ohne.leitung, undefined);
const n0 = klassenbuchAufrufe;
const pk = await holen(sz, () => {}, { leitung: { hand: [], listen: {} } });
gleich('Klassenbuch nicht doppelt gelesen', klassenbuchAufrufe - n0, n0);
gleich('Klassenleitung erkannt', pk.leitung?.map((x) => [x.name, x.quelle]), [['2FOS25-1', 'untis']]);
const l = pk.leitung![0];
gleich('alle Fächer: Mathe-Fehlzeit dabei', l.fehl.some((f) => f.fach === 'Mathematik'), true);
gleich('gehaltene Stunden der Klasse', [l.gehalten, l.geplant], [16, 20]);
gleich('Einträge nur der Klasse', l.eintraege?.map((x) => x.text), ['Handy']);
gleich('fremde Schüler nicht im Paket', JSON.stringify(l).includes('Fremd'), false);
gleich('Zukunft nur im Plan', [l.basis?.reduce((n,b) => n+b.stunden,0), l.kommende?.reduce((n,b) => n+b.stunden,0)], [16, 4]);
const fehlerPlan = leitungMischen(alt, { abgerufen: 'neu', klassen: [{ ...k, planFehlt: true, fehl: [] }] }).klassen[0];
gleich('Planfehler bewahrt Stand', [fehlerPlan.letzterPlan, fehlerPlan.fehl.length, fehlerPlan.teilstand], [alt.abgerufen, k.fehl.length, true]);
const mitBericht = await holen({ ...sz, r: async (m: string, p: any) => m === 'getStudents'
  ? [...alle, { id: 7001, foreName: 'Ada', longName: 'Beispiel', birthday: 20080229 }] : sz.r(m, p),
  rest: async (pfad: string) => {
    if (!pfad.startsWith('reports.do')) throw new Error('nicht da');
    return 'id;foreName;longName;klasse.name;address.email\n7001;Ada;Beispiel;2FOS25-1;privat@example.org\n7002;Andere;Fremdklasse;XY;';
  } }, () => {}, { leitung: { hand: [], listen: {} } });
gleich('Auch ohne Fehlzeit im Kurs', mitBericht.kurse.some(k => k.schueler.has(7001)), true);
gleich('Geburt aus Schülerliste', mitBericht.leitung?.[0].schueler[0]?.geburt, '2008-02-29');
gleich('Bericht begrenzt', /Fremdklasse|privat@/.test(JSON.stringify(mitBericht.stammdaten)), false);
const standBericht = beispielDaten();
const ausBericht = uebernehmen(standBericht, mitBericht, { beispielEntfernen: true, benutzer: 'ben', schule: 'x' });
gleich('Hinterlegte Geburtstage und Berichte getrennt zählen', [ausBericht.geburtsdaten, ausBericht.ohneBericht], [1, []]);
const folgePaket = await holen(sz, () => {}, { leitung: { hand: [], listen: {} } });
const folgeStand = uebernehmen(standBericht, folgePaket, { beispielEntfernen: false, benutzer: 'ben', schule: 'x' });
gleich('Ohne Bericht keine bestätigte Person entfernen', standBericht.kurse.some(k => k.schueler.includes('u7001')), true);
gleich('Fehlender Bericht sichtbar', folgeStand.ohneBericht, ['2FOS25-1']);
let abgebrochen = false;
try {
  await holen({ ...sz, r: async (m: string, p: any) => m === 'getTimetableWithAbsences' ? { error: true } : sz.r(m, p) }, () => {});
} catch (e) { abgebrochen = String(e).includes('Klassenbuch'); }
gleich('Unbekannte Antwort ersetzt keine Fehlzeiten', abgebrochen, true);
const dd = beispielDaten(new Date('2026-11-18T10:00'));
uebernehmen(dd, pk, { beispielEntfernen: true, benutzer: 'ben', schule: 'x' });
gleich('in den Einstellungen gespeichert', dd.einstellungen.leitung?.klassen.map((x) => x.name), ['2FOS25-1']);
gleich('Klassenleitungs-Schüler nicht in die eigenen Schülerlisten', dd.schueler.some((s) => s.untisId === 503), false);

{
  const basis = leitungBasis(ks, tag(0));
  gleich('Basis entspricht Gesamtstunden', basis.reduce((n, b) => n + b.stunden, 0), 16);
  const schueler = [501, 502].map((untisId) => ({ untisId, vorname: 'Test', nachname: String(untisId) }));
  const probe: LeitungKlasse = { ...k, schueler, liste: 'export', gehalten: 6, basis: [
    { datum: '2026-12-01', beginn: '08:00', fach: 'Englisch', stunden: 2 },
    { datum: '2026-12-02', beginn: '08:00', fach: 'Englisch', stunden: 2 },
    { datum: '2026-12-02', beginn: '10:00', fach: 'Mathe', stunden: 2 }
  ], fehl: [{ datum: '2026-12-01', beginn: '08:00', fach: 'Englisch', stunden: 2, status: 'UE', untisId: 501 }] };
  const z = fehlprofil(probe, 501);
  gleich('Fachquote und ganzer Tag', [z.faecher[0].quote, z.faecher[1].quote, z.ganz, z.woche[0].name], [.5, 0, 1, 'Di']);
  gleich('Personenstunden der Klasse', fehlprofil(probe).gesamt.quote, 2 / 12);
  gleich('Altbestand ohne Fachbasis', fehlprofil({ ...probe, basis: undefined }, 501).faecher[0].quote, null);
  gleich('Unvollständige Klassenliste', fehlprofil({ ...probe, liste: 'klassenbuch' }).gesamt.quote, null);
  gleich('Kurzer Abruf ohne Basis', fehlprofil({ ...probe, teilstand: true }, 501).gesamt.quote, null);
  gleich('Keine Fremden', fehlprofil({ ...probe, schueler: schueler.slice(1) }).gesamt.fehl, 0);
}
{
  // Acht abgeschlossene Unterrichtswochen, eine Woche ohne Schule, laufende Woche.
  const daten = ['2026-10-12','2026-10-19','2026-10-26','2026-11-02','2026-11-16','2026-11-23','2026-11-30','2026-12-07','2026-12-14'];
  const probe: LeitungKlasse = {
    ...k, liste:'export', gehalten:20, teilstand:false,
    schueler:[501,502,503].map(untisId=>({untisId,vorname:'Ali',nachname:String(untisId)})),
    basis:[...daten.map(datum=>({datum,beginn:'08:00',fach:'Englisch',stunden:2})),
      {datum:'2026-12-08',beginn:'10:00',fach:'Mathe',stunden:2}],
    fehl:[0,4,5,8].map(i=>({datum:daten[i],beginn:'08:00',untisId:501,status:'UE',stunden:2}))
  };
  const stand = '2026-12-13T23:10:00Z'; // Montag in Berlin
  const p = fehlmuster(probe,stand,501)!;
  gleich('Nur Wochen mit Unterricht',p.vergleich?.davor,{von:'2026-10-12',bis:'2026-11-08',fehl:2,soll:8,quote:.25});
  gleich('Nach Stunden gewichtet und aktuelle Woche draußen',p.vergleich?.zuletzt,{von:'2026-11-16',bis:'2026-12-13',fehl:4,soll:10,quote:.4});
  gleich('Unter acht Wochen kein Vergleich',fehlmuster({...probe,basis:probe.basis!.slice(0,7),gehalten:14,fehl:[]},stand)?.vergleich,null);
  gleich('Kein Zeitstempel',fehlmuster(probe,'')?.wochen,null);
  gleich('Alter Stand',fehlmuster(probe,'2026-11-30T10:00:00Z'),null);
  gleich('Kein Median bei Einzelperson',p.median,null);
  const alle = fehlmuster(probe,stand)!;
  gleich('Median mit Personen ohne Fehlstunden',alle.median,0);
  gleich('Gerader Median',fehlmuster({...probe,schueler:probe.schueler.slice(0,2)},stand)?.median,.2);
  gleich('Personenstunden im Vergleich',alle.vergleich?.zuletzt.soll,30);
  gleich('Wochentage',alle.tage,['Mo','Di']);
  const feld = alle.zeilen[0].felder[0]!;
  gleich('Halbjahr inklusive aktueller Woche',[feld.fehl,feld.soll,feld.termine.length],[8,54,9]);
  gleich('Kein Unterricht und null Fehlstunden unterscheiden',[alle.zeilen[0].felder[1]===undefined,alle.zeilen[1].felder[1]?.fehl],[true,0]);
  gleich('Keine Klasse bei Teilliste',fehlmuster({...probe,liste:'klassenbuch'},stand),null);
  gleich('Keine Quote bei Doppelbuchung',fehlmuster({...probe,fehl:[...probe.fehl,probe.fehl[0]]},stand,501),null);
  gleich('Kein Teilstand',fehlmuster({...probe,teilstand:true},stand,501),null);
  gleich('Fehlende Basis',fehlmuster({...probe,basis:undefined},stand,501),null);
}
console.log(`klassenleitung: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
