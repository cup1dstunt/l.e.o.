// QA 2E Nachtrag: gemeinsame Vorprüfung aller automatischen und manuellen Zuordnungen.
// Rote Regressionstests für widersprüchliche Mehrfachzuordnungen, bevor Produktcode geändert wird.
import { beispielDaten } from '../src/lib/beispiel.ts';
import { uebernehmen, identitaetsKonflikte, type Paket } from '../src/lib/untisimport.ts';
import { stammdatenPruefen, bestaetigen, dateienAnwenden } from '../src/lib/stammdaten.ts';
import type { Daten } from '../src/lib/typen.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}
const OPT = { beispielEntfernen: false, benutzer: 'lehrkraft', schule: 'testschule' };
const tab = (rows: Record<string, string>[], trenner = '\t') => {
  const kopf = Object.keys(rows[0] ?? {});
  return [kopf.join(trenner), ...rows.map((r) => kopf.map((k) => r[k] ?? '').join(trenner))].join('\n');
};
function paket(rows: any[]): Paket {
  const kopf = 'id\tforeName\tlongName\tklasse.name\tbirthDate\tattribute.Nachteilsausgleich';
  return {
    kuerzel: 'Abc', von: '2026-08-24', bis: '2027-01-29',
    kurse: [],
    schueler: rows.map((r) => ({ untisId: r.id, vorname: r.vorname, nachname: r.nachname, geschlecht: 'w', ...(r.geburt ? { geburt: r.geburt } : {}) })),
    stunden: [], fehlzeiten: [], verspaetungen: [], ausfaelle: [],
    stammdaten: [[kopf, ...rows.map((r) => [r.id, r.vorname, r.nachname, r.klasse ?? '2FOS 25-1', r.geburt ?? '', ''].join('\t'))].join('\n')]
  } as unknown as Paket;
}
function leerDaten(): Daten {
  const d: any = beispielDaten(new Date('2026-11-13T13:00:00+01:00'));
  d.schueler = []; d.mitarbeit = []; d.fehlzeiten = []; d.verspaetungen = []; d.notizen = [];
  const k = d.kurse.find((x: any) => x.id === 'k-fos');
  k.schueler = []; k.zellen = {}; k.endnoten = {};
  d.kurse = [k];
  return d;
}
function weltAlex(): Daten {
  const d = leerDaten();
  const k = d.kurse[0];
  const s: any = { id: 'u1001', untisId: 1001, vorname: 'Alex', nachname: 'Gleich', geburt: '2008-01-11', geschlecht: 'w', mailDienst: '', klasse: '2FOS 25-1', klasseSicher: true };
  d.schueler.push(s);
  k.schueler.push('u1001');
  k.zellen['l1:u1001'] = { wert: 7 };
  d.notizen.push({ id: 'q-u1001', schuelerId: 'u1001', datum: '2026-11-13', text: 'bleibt' });
  d.fehlzeiten.push({ id: 'f-u1001', kursId: k.id, schuelerId: 'u1001', datum: '2026-11-10', stunden: 2, status: 'E', quelle: 'eigen' } as any);
  return d;
}
function weltLara(): Daten {
  const d = leerDaten();
  const k = d.kurse[0];
  const s: any = { id: 'u4001', untisId: 4001, vorname: 'Lara', nachname: 'Probe', geburt: '2008-03-04', geschlecht: 'w', mailDienst: '', klasse: '2FOS 25-1', klasseSicher: true };
  d.schueler.push(s);
  k.schueler.push('u4001');
  k.zellen['l1:u4001'] = { wert: 7 };
  d.notizen.push({ id: 'q-u4001', schuelerId: 'u4001', datum: '2026-11-13', text: 'bleibt' });
  d.fehlzeiten.push({ id: 'f-u4001', kursId: k.id, schuelerId: 'u4001', datum: '2026-11-10', stunden: 2, status: 'E', quelle: 'eigen' } as any);
  return d;
}
function versuch(d: Daten, fn: () => void): { text: string; gleich: boolean; nach: string } {
  const vor = JSON.stringify(d);
  let text = '';
  try { fn(); } catch (e) { text = e instanceof Error ? e.message : String(e); }
  const nach = JSON.stringify(d);
  return { text, gleich: vor === nach, nach };
}

// 1. WebUntis: zwei neue Nummern 1501 und 1502 werden beide derselben lokalen Person bestätigt.
for (const reihenfolge of [[1501, 1502], [1502, 1501]] as const) {
  const d = weltAlex();
  const p = paket([
    { id: 1501, vorname: 'Alex', nachname: 'Gleich' },
    { id: 1502, vorname: 'Alex', nachname: 'Gleich' }
  ]);
  const k = identitaetsKonflikte(d, p);
  const r = versuch(d, () => uebernehmen(d, p, OPT, reihenfolge.map((id) => ({ untisId: id, entscheidung: 'bestaetigen' as const }))));
  gleich(`WebUntis Mehrfachzuordnung ${reihenfolge.join('+')}: vor jeder Änderung abbrechen`, [k.length, k.every((x) => x.art === 'id_wechsel' && x.lokalIds.length === 1 && x.lokalIds[0] === 'u1001'), !!r.text, r.gleich, d.schueler.length, d.schueler[0].untisId, d.notizen.length, d.fehlzeiten.length], [2, true, true, true, 1, 1001, 1, 1]);
}

// 2. WebUntis: Kombination aus automatischem Dateitreffer (1501) und manueller Bestätigung (1502) auf dieselbe Person.
{
  const d = leerDaten();
  const s: any = { id: 'd-1001', vorname: 'Alex', nachname: 'Gleich', geburt: '2008-01-11', geschlecht: 'w', mailDienst: '', klasse: '2FOS 25-1', klasseSicher: true, lusd: 'L-1001', herkunft: 'datei' };
  d.schueler.push(s);
  const k = d.kurse[0]; k.schueler.push(s.id); k.zellen[`l1:${s.id}`] = { wert: 7 };
  d.notizen.push({ id: 'q-d', schuelerId: s.id, datum: '2026-11-13', text: 'bleibt' });
  const p = paket([
    { id: 1501, vorname: 'Alex', nachname: 'Gleich', geburt: '2008-01-11' },
    { id: 1502, vorname: 'Alex', nachname: 'Gleich', geburt: '2011-12-12' }
  ]);
  const kf = identitaetsKonflikte(d, p);
  const r = versuch(d, () => uebernehmen(d, p, OPT, [{ untisId: 1502, entscheidung: 'bestaetigen', lokalId: 'd-1001' }]));
  gleich('WebUntis automatisch plus manuell auf dieselbe Person: Stopp ohne Änderung', [kf.length, kf[0]?.art, kf[0]?.lokalIds, !!r.text, r.gleich, d.schueler.length, d.schueler[0].untisId, d.schueler[0].geburt], [1, 'mehrdeutig', ['d-1001'], true, true, 1, undefined, '2008-01-11']);
}

// 3. Dateien: A und B bestätigen dieselbe Person u4001 mit widersprüchlichen Werten; beide Reihenfolgen.
function dateiVorschau(d: Daten, vorname: string, geburt: string) {
  return stammdatenPruefen(d, tab([{ id: '4001', foreName: vorname, longName: 'Probe', 'klasse.name': '2FOS 25-1', birthDate: geburt }]), undefined, '2026-11-13');
}
for (const reihenfolge of [['A', 'B'], ['B', 'A']] as const) {
  const d = weltLara();
  const vA = dateiVorschau(d, 'Larissa', '2008-05-06');
  const vB = dateiVorschau(d, 'Lina', '2008-07-08');
  const vorschauen = reihenfolge[0] === 'A' ? [vA, vB] : [vB, vA];
  const entscheidungen = [{ datei: 0, konflikt: 0, entscheidung: 'bestaetigen' as const }, { datei: 1, konflikt: 0, entscheidung: 'bestaetigen' as const }];
  const r = versuch(d, () => bestaetigen(d, vorschauen, { entscheidungen } as any));
  gleich(`Datei A/B widersprüchlich ${reihenfolge.join(' dann ')}: Abbruch vor Schreiben, Zustand gleich`, [vA.konflikte, vB.konflikte, !!r.text, r.gleich, d.schueler.length, d.schueler[0].vorname, d.schueler[0].geburt, d.notizen.length, d.fehlzeiten.length], [1, 1, true, true, 1, 'Lara', '2008-03-04', 1, 1]);
}

// 4. Datei: manuelle Bestätigung des Geburtsdatums plus automatischer Treffer einer anderen Datei mit dem alten Datum.
for (const reihenfolge of [['A', 'B'], ['B', 'A']] as const) {
  const d = weltLara();
  const vA = dateiVorschau(d, 'Larissa', '2008-05-06');
  const vB = stammdatenPruefen(d, tab([{ id: '4001', foreName: 'Lara', longName: 'Probe', 'klasse.name': '2FOS 25-1', birthDate: '2008-03-04' }]), undefined, '2026-11-13');
  const vorschauen = reihenfolge[0] === 'A' ? [vA, vB] : [vB, vA];
  const entscheidungen = reihenfolge[0] === 'A'
    ? [{ datei: 0, konflikt: 0, entscheidung: 'bestaetigen' as const, felder: ['geburt' as const] }]
    : [{ datei: 1, konflikt: 0, entscheidung: 'bestaetigen' as const, felder: ['geburt' as const] }];
  const r = versuch(d, () => bestaetigen(d, vorschauen, { entscheidungen } as any));
  gleich(`Datei automatisch plus manuell widersprüchlich ${reihenfolge.join(' dann ')}: Stopp`, [vA.konflikte, vB.treffer.length, vB.konflikte, !!r.text, r.gleich, d.schueler[0].vorname, d.schueler[0].geburt], [1, 1, 0, true, true, 'Lara', '2008-03-04']);
}

// 5. Dateien: zwei Konfliktzeilen legen beide mit derselben freien LUSD-Kennung eine neue Person an.
for (const reihenfolge of [['A', 'B'], ['B', 'A']] as const) {
  const d = leerDaten();
  for (const id of ['lea1', 'lea2']) d.schueler.push({ id, vorname: 'Lea', nachname: 'Wagner', geburt: '2008-08-08', geschlecht: 'w', mailDienst: '', klasse: '2FOS 25-1', klasseSicher: true });
  const text = tab([{ Nachname: 'Wagner', Vorname: 'Lea', Geburtsdatum: '08.08.2008', Klasse: '2FOS 25-1', Lusd: 'L-NEU' }], ';');
  const vA: any = stammdatenPruefen(d, text, undefined, '2026-11-13');
  const vB: any = stammdatenPruefen(d, text, undefined, '2026-11-13');
  const vorschauen = reihenfolge[0] === 'A' ? [vA, vB] : [vB, vA];
  const entscheidungen = [{ datei: 0, konflikt: 0, entscheidung: 'anderePerson' as const }, { datei: 1, konflikt: 0, entscheidung: 'anderePerson' as const }];
  const r = versuch(d, () => bestaetigen(d, vorschauen, { entscheidungen } as any));
  gleich(`Mehrfachneuanlage gleiche freie Kennung ${reihenfolge.join(' dann ')}: Stopp`, [vA.konflikte, vB.konflikte, !!r.text, r.gleich, d.schueler.length, d.schueler.filter((x: any) => x.lusd === 'L-NEU').length], [1, 1, true, true, 2, 0]);
}

// 6. Veraltete Entscheidung: Kandidat nach der Vorschau geändert, zweite Datei gültig; gesamter Lauf unverändert.
{
  const d = weltLara();
  const vA = dateiVorschau(d, 'Larissa', '2008-05-06');
  const vB = stammdatenPruefen(d, tab([{ Nachname: 'Hoffmann', Vorname: 'Ben', Geburtsdatum: '10.04.2005', Klasse: '2FOS 25-1', Schulmail: 'ben.neu@osz-lus.de' }]), undefined, '2026-11-13');
  d.schueler[0].geburt = '2008-03-05';
  const vor = JSON.stringify(d);
  let text = '';
  try { bestaetigen(d, [vA, vB], { entscheidungen: [{ datei: 0, konflikt: 0, entscheidung: 'bestaetigen' }] } as any); }
  catch (e) { text = e instanceof Error ? e.message : String(e); }
  gleich('veraltete Entscheidung mit zweiter Datei: nichts übernommen', [!!text, JSON.stringify(d) === vor, d.schueler.length, d.schueler[0].geburt], [true, true, 1, '2008-03-05']);
}

// 7. Gegenprobe: zwei verschiedene freie Kennungen legen beide neuen Personen eindeutig an.
{
  const d = leerDaten();
  for (const id of ['lea1', 'lea2']) d.schueler.push({ id, vorname: 'Lea', nachname: 'Wagner', geburt: '2008-08-08', geschlecht: 'w', mailDienst: '', klasse: '2FOS 25-1', klasseSicher: true });
  const vA: any = stammdatenPruefen(d, tab([{ Nachname: 'Wagner', Vorname: 'Lea', Geburtsdatum: '08.08.2008', Klasse: '2FOS 25-1', Lusd: 'L-EINS' }], ';'), undefined, '2026-11-13');
  const vB: any = stammdatenPruefen(d, tab([{ Nachname: 'Wagner', Vorname: 'Lea', Geburtsdatum: '08.08.2008', Klasse: '2FOS 25-1', Lusd: 'L-ZWEI' }], ';'), undefined, '2026-11-13');
  const r = bestaetigen(d, [vA, vB], { entscheidungen: [{ datei: 0, konflikt: 0, entscheidung: 'anderePerson' }, { datei: 1, konflikt: 0, entscheidung: 'anderePerson' }] } as any);
  const neu = d.schueler.filter((x: any) => x.lusd === 'L-EINS' || x.lusd === 'L-ZWEI');
  gleich('zwei verschiedene freie Kennungen: beide neuen Personen eindeutig angelegt', [r.neu, neu.length, new Set(neu.map((x) => x.id)).size], [2, 2, 2]);
}

// 8. WebUntis: zwei verschiedene freie Nummern dürfen als zwei neue Personen angelegt werden.
{
  const d = weltAlex();
  const p = paket([
    { id: 1501, vorname: 'Alex', nachname: 'Gleich' },
    { id: 1502, vorname: 'Alex', nachname: 'Gleich' }
  ]);
  uebernehmen(d, p, OPT, [
    { untisId: 1502, entscheidung: 'neu' },
    { untisId: 1501, entscheidung: 'neu' }
  ]);
  const alt = d.schueler.find((x) => x.id === 'u1001');
  const neu = d.schueler.filter((x) => x.id === 'u1501' || x.id === 'u1502').map((x) => `${x.id}:${x.untisId}`).sort();
  gleich('zwei freie WebUntis-Nummern als zwei neue Personen: eindeutig, bestehende Person unverändert', [d.schueler.length, alt?.untisId, neu], [3, 1001, ['u1501:1501', 'u1502:1502']]);
}

// 9. Automatische Dateitreffer ohne manuelle Entscheidung: widersprüchliche Geburtsdaten stoppen.
for (const reihenfolge of [['A', 'B'], ['B', 'A']] as const) {
  const d = weltLara();
  d.schueler[0].geburt = '';
  const vA: any = stammdatenPruefen(d, tab([{ id: '4001', foreName: 'Lara', longName: 'Probe', 'klasse.name': '2FOS 25-1', birthDate: '2008-05-06' }]), undefined, '2026-11-13');
  const vB: any = stammdatenPruefen(d, tab([{ id: '4001', foreName: 'Lara', longName: 'Probe', 'klasse.name': '2FOS 25-1', birthDate: '2008-07-08' }]), undefined, '2026-11-13');
  const dateien = (reihenfolge[0] === 'A' ? [vA, vB] : [vB, vA]).map((v: any) => ({ v, opt: { aufnehmen: {} } }));
  const vor = JSON.stringify(d);
  const r = dateienAnwenden(d, dateien);
  gleich(`automatische Dateitreffer widersprüchlich ${reihenfolge.join(' dann ')}: Stopp ohne Änderung`, [vA.treffer.length, vB.treffer.length, r, JSON.stringify(d) === vor, d.schueler[0].geburt], [1, 1, undefined, true, '']);
}

// 10. Zwei Konfliktzeilen ohne Kennung mit gleicher erzeugter lokaler ID: keine doppelte Neuanlage.
{
  const d = leerDaten();
  for (const id of ['lea1', 'lea2']) d.schueler.push({ id, vorname: 'Lea', nachname: 'Wagner', geburt: '2008-08-08', geschlecht: 'w', mailDienst: '', klasse: '2FOS 25-1', klasseSicher: true });
  const text = tab([{ Nachname: 'Wagner', Vorname: 'Lea', Geburtsdatum: '08.08.2008', Klasse: '2FOS 25-1' }], ';');
  const vA: any = stammdatenPruefen(d, text, undefined, '2026-11-13');
  const vB: any = stammdatenPruefen(d, text, undefined, '2026-11-13');
  const r = versuch(d, () => bestaetigen(d, [vA, vB], { entscheidungen: [{ datei: 0, konflikt: 0, entscheidung: 'anderePerson' }, { datei: 1, konflikt: 0, entscheidung: 'anderePerson' }] } as any));
  gleich('zwei Neuanlagen ohne Kennung mit gleicher lokaler ID: Stopp', [vA.konflikte, vB.konflikte, !!r.text, r.gleich, d.schueler.length], [1, 1, true, true, 2]);
}

console.log(`QA 2E Zuordnungsplan: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
