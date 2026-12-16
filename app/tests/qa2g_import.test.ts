// QA 2G: Regressionstests für die sechs Importbefunde aus QA 2F (G1 bis G6).
// Nur synthetische Daten; die Erwartungen sind hier vor der Korrektur festgelegt.
import { beispielDaten } from '../src/lib/beispiel.ts';
import { stammdatenPruefen, stammdatenAnwenden, dateienAnwenden, bestaetigen, bestaetigenKonflikte, lusdKonflikt, type Vorschau } from '../src/lib/stammdaten.ts';
import { uebernehmen } from '../src/lib/untisimport.ts';
import type { Daten } from '../src/lib/typen.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}
const OPT = { beispielEntfernen: false, benutzer: 'lehrkraft', schule: 'testschule' };
const tab = (rows: Record<string, string>[], trenner = ';') => {
  const kopf = Object.keys(rows[0] ?? {});
  return [kopf.join(trenner), ...rows.map((r) => kopf.map((k) => r[k] ?? '').join(trenner))].join('\n');
};
function welt(): Daten {
  const d: any = beispielDaten(new Date('2026-11-13T13:00:00+01:00'));
  d.schueler = []; d.mitarbeit = []; d.fehlzeiten = []; d.verspaetungen = []; d.notizen = [];
  const basis = d.kurse.find((x: any) => x.id === 'k-fos')!;
  const mk = (id: string, name: string, fach: string, untis?: { klasseId: number; fachId: number }) => ({
    ...JSON.parse(JSON.stringify(basis)), id, name, klasse: 'KBM 26-1', fach, schueler: [], zellen: {}, endnoten: {}, sitzplan: undefined, ...(untis ? { untis } : {})
  });
  const kEng = mk('k-eng', 'KBM 26-1 Englisch', 'Englisch', { klasseId: 61, fachId: 10 });
  const kMat = mk('k-mat', 'KBM 26-1 Mathematik', 'Mathematik', { klasseId: 61, fachId: 11 });
  const kMan = mk('k-manuell', 'KBM 26-1 Projekt', 'Projekt');
  d.kurse = [kEng, kMat, kMan];
  d.schueler.push(
    { id: 'p-lara', untisId: 5101, lusd: 'L-5101', vorname: 'Lara', nachname: 'Probe', geburt: '2008-03-04', geschlecht: 'w', mailDienst: 'lara.probe@osz-lus.de', nta: 'Zeitverlängerung 25 %', klasse: 'KBM 26-1', klasseSicher: true },
    { id: 'p-lina', untisId: 5102, lusd: 'L-5102', vorname: 'Lina', nachname: 'Probe', geburt: '2009-05-06', geschlecht: 'w', mailDienst: 'lina.probe@osz-lus.de', nta: '', klasse: 'KBM 26-1', klasseSicher: true }
  );
  kEng.schueler.push('p-lara', 'p-lina'); kMat.schueler.push('p-lara', 'p-lina'); kMan.schueler.push('p-lara');
  kEng.zellen['l1:p-lara'] = { wert: 9 }; kEng.zellen['l1:p-lina'] = { wert: 7 };
  kEng.sitzplan = { reihen: 2, spalten: 2, belegung: { '0': 'p-lara' } };
  d.notizen.push({ id: 'n-lara', schuelerId: 'p-lara', datum: '2026-11-10', text: 'Bleibt bei Lara' });
  d.fehlzeiten.push({ id: 'f-lara', kursId: 'k-eng', schuelerId: 'p-lara', datum: '2026-11-11', beginn: '08:00', stunden: 1, status: 'E', quelle: 'eigen' } as any);
  return d;
}
const vorschau = (d: Daten, rows: Record<string, string>[], z?: any) => stammdatenPruefen(d, tab(rows), z, '2026-11-13');
const auswahl = (v: Vorschau, name?: string, opt?: any) => ({ v, name, opt: opt ?? { aufnehmen: Object.fromEntries(v.neu.map((g: any) => [g.kursId, g.zeilen.map((_: any, i: number) => i)])) } });
const personen = (d: Daten, name: string) => d.schueler.filter((s: any) => `${s.vorname} ${s.nachname}` === name);
const kursIds = (d: Daten, id: string) => d.kurse.filter((k: any) => k.schueler.includes(id)).map((k: any) => k.id).sort();
const clone = (d: Daten): Daten => JSON.parse(JSON.stringify(d));
function paket(d: Daten, extra: any[] = []): any {
  const kurse = d.kurse.filter((k: any) => k.untis).map((k: any) => ({
    klasseId: k.untis.klasseId, fachId: k.untis.fachId, name: k.name, fach: k.fach, klasse: k.klasse, raum: '',
    gehalten: 0, anzahl: 12,
    schueler: new Set([
      ...k.schueler.map((id: string) => d.schueler.find((s: any) => s.id === id)?.untisId).filter((x: any) => x !== undefined),
      ...extra.filter((x) => x.klasseId === k.untis.klasseId).map((x) => x.id)
    ])
  }));
  const vorhandeneIds = new Set(d.schueler.filter((s: any) => s.untisId !== undefined).map((s: any) => s.untisId));
  const alle = [
    ...d.schueler.filter((s: any) => s.untisId !== undefined).map((s: any) => ({ id: s.untisId, foreName: s.vorname, longName: s.nachname, klasseId: 61, geburt: s.geburt, geschlecht: s.geschlecht, klasse: s.klasse })),
    ...extra.filter((x) => !vorhandeneIds.has(x.id)).map((x) => ({ ...x, klasse: 'KBM 26-1' }))
  ].filter((x: any) => x.klasse === 'KBM 26-1');
  const kopf = 'id\tforeName\tlongName\tklasse.name\tbirthDate\tattribute.Nachteilsausgleich';
  const stammdaten = [[kopf, ...alle.map((x: any) => [x.id, x.foreName, x.longName, 'KBM 26-1', x.geburt ?? '', ''].join('\t'))].join('\n')];
  return {
    kuerzel: 'Prf', von: '2026-08-24', bis: '2027-01-29', kurse,
    schueler: alle.map((x: any) => ({ untisId: x.id, vorname: x.foreName, nachname: x.longName, geschlecht: x.geschlecht ?? 'w', ...(x.geburt ? { geburt: x.geburt } : {}), klasse: 'KBM 26-1' })),
    stunden: [], fehlzeiten: [], verspaetungen: [], ausfaelle: [], stammdaten
  };
}
function reload(d: Daten): Daten { return clone(d); }

// ---------------- G1: Kennungen über mehrere Quellen erhalten ----------------
{
  const d = welt();
  const a = vorschau(d, [{ Nachname: 'Zwei', Vorname: 'Zora', Geburtsdatum: '01.02.2008', Klasse: 'KBM 26-1', Lusd: 'L-ZWEI', Schulmail: 'zora.zwei@osz-lus.de' }]);
  const b = vorschau(d, [{ id: '5200', Nachname: 'Zwei', Vorname: 'Zora', Geburtsdatum: '01.02.2008', Klasse: 'KBM 26-1', Schulmail: 'zora.zwei@osz-lus.de' }]);
  for (const [ri, reihenfolge] of [[0, [a, b]], [1, [b, a]]] as const) {
    const dd = welt();
    const name = ri === 0 ? 'LUSD zuerst' : 'ID zuerst';
    const r = dateienAnwenden(dd, reihenfolge.map((v) => auswahl(v)));
    const z = personen(dd, 'Zora Zwei');
    gleich(`G1 zwei Dateien, ${name}: genau eine Person mit beiden Kennungen`, [Array.isArray(r), z.length, z[0]?.id, z[0]?.lusd, z[0]?.untisId, z[0]?.mailDienst, kursIds(dd, z[0]?.id ?? '')], [true, 1, 'l-L-ZWEI', 'L-ZWEI', 5200, 'zora.zwei@osz-lus.de', ['k-eng', 'k-manuell', 'k-mat']]);
    const wieder = reload(dd);
    const vA = vorschau(wieder, [{ Nachname: 'Zwei', Vorname: 'Zora', Geburtsdatum: '01.02.2008', Klasse: 'KBM 26-1', Lusd: 'L-ZWEI', Schulmail: 'zora.zwei@osz-lus.de' }]);
    const vB = vorschau(wieder, [{ id: '5200', Nachname: 'Zwei', Vorname: 'Zora', Geburtsdatum: '01.02.2008', Klasse: 'KBM 26-1', Schulmail: 'zora.zwei@osz-lus.de' }]);
    const r2 = dateienAnwenden(wieder, [auswahl(vA), auswahl(vB)]);
    gleich(`G1 zwei Dateien, ${name}: nach Neuladen und Wiederholung weiterhin eine Person`, [Array.isArray(r2), personen(wieder, 'Zora Zwei').length, personen(wieder, 'Zora Zwei')[0]?.id, personen(wieder, 'Zora Zwei')[0]?.lusd, personen(wieder, 'Zora Zwei')[0]?.untisId, kursIds(wieder, personen(wieder, 'Zora Zwei')[0]?.id ?? '')], [true, 1, 'l-L-ZWEI', 'L-ZWEI', 5200, ['k-eng', 'k-manuell', 'k-mat']]);
    let syncFehler = '';
    try { uebernehmen(wieder, paket(wieder), OPT); } catch (e) { syncFehler = e instanceof Error ? e.message : String(e); }
    const zSync = personen(wieder, 'Zora Zwei');
    gleich(`G1 zwei Dateien, ${name}: nach erneutem WebUntis-Vollabgleich ID und beide Kennungen erhalten`, [syncFehler, zSync.length, zSync[0]?.id, zSync[0]?.lusd, zSync[0]?.untisId], ['', 1, 'l-L-ZWEI', 'L-ZWEI', 5200]);
  }
}
{
  const erwartet: any[] = [];
  for (const perm of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) {
    const dd = welt();
    const rows: Record<string, string>[] = [
      { Nachname: 'Drei', Vorname: 'Dora', Geburtsdatum: '03.04.2008', Klasse: 'KBM 26-1', Lusd: 'L-DREI', Schulmail: 'dora.drei@osz-lus.de' },
      { id: '5301', Nachname: 'Drei', Vorname: 'Dora', Geburtsdatum: '03.04.2008', Klasse: 'KBM 26-1', Schulmail: 'dora.drei@osz-lus.de' },
      { Nachname: 'Drei', Vorname: 'Dora', Geburtsdatum: '03.04.2008', Klasse: 'KBM 26-1', Schulmail: 'dora.drei@osz-lus.de' }
    ];
    const vors = rows.map((r) => vorschau(dd, [r]));
    const r = dateienAnwenden(dd, perm.map((i) => auswahl(vors[i])));
    const z = personen(dd, 'Dora Drei');
    erwartet.push({ ok: Array.isArray(r) && z.length === 1 && z[0].id === 'l-L-DREI' && z[0].lusd === 'L-DREI' && z[0].untisId === 5301 && z[0].mailDienst === 'dora.drei@osz-lus.de' && JSON.stringify(kursIds(dd, z[0].id)) === JSON.stringify(['k-eng', 'k-manuell', 'k-mat']) });
  }
  gleich('G1 drei Dateien, alle sechs Reihenfolgen: gleiche eine Person mit beiden Kennungen', erwartet.map((x) => x.ok), Array(6).fill(true));
}
{
  const a = welt();
  delete (a.schueler.find((s: any) => s.id === 'p-lara') as any).lusd;
  const fA = vorschau(a, [{ Nachname: 'Probe', Vorname: 'Lara', Geburtsdatum: '04.03.2008', Klasse: 'KBM 26-1', Lusd: 'L-NEU', Schulmail: 'lara.neu@osz-lus.de' }]);
  const fB = vorschau(a, [{ id: '5101', Nachname: 'Probe', Vorname: 'Lara', Geburtsdatum: '04.03.2008', Klasse: 'KBM 26-1', Schulmail: 'lara.neu@osz-lus.de' }]);
  for (const [ri, reihenfolge] of [[0, [fA, fB]], [1, [fB, fA]]] as const) {
    const dd = clone(a);
    dateienAnwenden(dd, reihenfolge.map((v) => auswahl(v)));
    const lara = dd.schueler.find((s: any) => s.id === 'p-lara');
    gleich(`G1 bestehende Person, ${ri === 0 ? 'LUSD zuerst' : 'ID zuerst'}: ID stabil, LUSD ergänzt, keine Neuanlage`, [dd.schueler.length, lara?.id, lara?.lusd, lara?.untisId, kursIds(dd, 'p-lara').length], [2, 'p-lara', 'L-NEU', 5101, 3]);
  }
}
{
  const dd = welt();
  const v1 = vorschau(dd, [{ id: '5201', Nachname: 'Zwilling', Vorname: 'Zoe', Geburtsdatum: '01.02.2008', Klasse: 'KBM 26-1' }]);
  const v2 = vorschau(dd, [{ id: '5202', Nachname: 'Zwilling', Vorname: 'Zoe', Geburtsdatum: '01.02.2008', Klasse: 'KBM 26-1' }]);
  const r = dateienAnwenden(dd, [auswahl(v1), auswahl(v2)]);
  const z = personen(dd, 'Zoe Zwilling');
  gleich('G1 zwei verschiedene WebUntis-Nummern, gleicher Name/Geburtstag: nicht allein über Namen zusammengeführt', [Array.isArray(r), z.length, z.map((x: any) => x.untisId).sort(), new Set(z.map((x: any) => x.id)).size], [true, 2, [5201, 5202], 2]);
}
{
  const dd = welt();
  const v1 = vorschau(dd, [{ Nachname: 'Ohne', Vorname: 'Geburt', Klasse: 'KBM 26-1' }]);
  const v2 = vorschau(dd, [{ Nachname: 'Ohne', Vorname: 'Geburt', Klasse: 'KBM 26-1' }]);
  const vor = JSON.stringify(dd);
  const r = dateienAnwenden(dd, [auswahl(v1), auswahl(v2)]);
  const kv = lusdKonflikt([auswahl(v1), auswahl(v2)]);
  gleich('G1 gleicher Name ohne Geburtstag in zwei Dateien: kein Zusammenführen allein über den Namen, Zustand bleibt', [r === undefined, JSON.stringify(dd) === vor, personen(dd, 'Geburt Ohne').length], [true, true, 0]);
  void kv;
}

// ---------------- G2: Wiederholte Neuanlage verhindern ----------------
{
  const d = welt();
  const inhalt = [{ id: '7777', Nachname: 'Probe', Vorname: 'Lara', Geburtsdatum: '04.03.2008', Klasse: 'KBM 26-1' }];
  let stand = d;
  let neuId = '';
  let erstes = true;
  for (let runde = 0; runde < 3; runde++) {
    const v = vorschau(stand, inhalt);
    if (runde === 0 && !v.konfliktListe.length) throw new Error('Konflikt erwartet');
    if (runde > 0) gleich(`G2 Runde ${runde + 1}: neuer Import erkennt die zweite Person ohne Konflikt`, [v.konflikte, v.treffer.length, v.neu.length], [0, 1, 0]);
    const res = bestaetigen(stand, v, runde === 0 ? { entscheidung: 'anderePerson' } as any : {} as any);
    if (erstes) {
      erstes = false;
      gleich('G2 freie WebUntis-Nummer: anderePerson legt zweite Person mit gebundener Nummer an', [res.neu, personen(stand, 'Lara Probe').length, personen(stand, 'Lara Probe').find((x: any) => x.untisId === 7777)?.lusd ?? null], [1, 2, null]);
    }
    neuId = personen(stand, 'Lara Probe').find((x: any) => x.untisId === 7777)?.id ?? '';
    stand = reload(stand);
  }
  const laras = personen(stand, 'Lara Probe');
  const neu = laras.find((x: any) => x.id === neuId);
  const alt = laras.find((x: any) => x.id === 'p-lara');
  gleich('G2 dreimal importiert mit Neuladen: genau zwei Personen, Kennung 7777 gebunden', [laras.length, neu?.untisId, neu?.lusd ?? null, alt?.untisId, alt?.lusd], [2, 7777, null, 5101, 'L-5101']);
  gleich('G2 zweite Person kopiert keinen Bestand der ersten', [stand.notizen.filter((n: any) => n.schuelerId === neu?.id).length, stand.fehlzeiten.filter((f: any) => f.schuelerId === neu?.id).length, neu?.nta ?? '', Object.keys(stand.kurse.find((k: any) => k.id === 'k-eng')!.zellen).filter((k) => k.endsWith(':' + neu?.id)).length, Object.values(stand.kurse.find((k: any) => k.id === 'k-eng')!.sitzplan?.belegung ?? {}).includes(neu?.id ?? '')], [0, 0, '', 0, false]);
  const p = paket(stand, [{ id: 7777, foreName: 'Lara', longName: 'Probe', geburt: '2008-03-04', geschlecht: 'w', klasseId: 61 }]);
  let syncText = '';
  try { uebernehmen(stand, p, OPT); } catch (e) { syncText = e instanceof Error ? e.message : String(e); }
  stand = reload(stand);
  gleich('G2 nach WebUntis-Abgleich weiterhin zwei Personen, keine dritte', [syncText, personen(stand, 'Lara Probe').length, personen(stand, 'Lara Probe').filter((x: any) => x.untisId === 7777).length, stand.notizen.filter((n: any) => n.schuelerId === 'p-lara').map((n: any) => n.id)], ['', 2, 1, ['n-lara']]);
  gleich('G2 Notiz der ersten Person unverändert zugeordnet', [stand.notizen.some((n: any) => n.id === 'n-lara' && n.schuelerId === 'p-lara')], [true]);
}
{
  const d = welt();
  delete (d.schueler.find((s: any) => s.id === 'p-lara') as any).lusd;
  d.schueler.push({ id: 'p-lara2', vorname: 'Lara', nachname: 'Probe', geburt: '2008-03-04', geschlecht: 'w', mailDienst: '', klasse: 'KBM 26-1', klasseSicher: true, herkunft: 'datei' });
  d.kurse.find((k: any) => k.id === 'k-eng')!.schueler.push('p-lara2');
  const inhalt = [{ Nachname: 'Probe', Vorname: 'Lara', Geburtsdatum: '04.03.2008', Klasse: 'KBM 26-1', Lusd: 'L-FREI' }];
  let stand = d;
  let neuId = '';
  for (let runde = 0; runde < 3; runde++) {
    const v = vorschau(stand, inhalt);
    if (runde === 0) gleich('G2 LUSD-Variante: mehrdeutiger Konflikt mit freiem LUSD', [v.konflikte, v.konfliktListe[0]?.grund, v.konfliktListe[0]?.kandidaten?.length], [1, 'mehrdeutig', 2]);
    else gleich(`G2 LUSD Runde ${runde + 1}: Treffer auf neue Person ohne Konflikt`, [v.konflikte, v.treffer.length, v.treffer[0]?.schuelerId], [0, 1, 'l-L-FREI']);
    bestaetigen(stand, v, runde === 0 ? { entscheidung: 'anderePerson' } as any : {} as any);
    const gefunden = stand.schueler.find((x: any) => x.lusd === 'L-FREI');
    neuId = gefunden?.id ?? '';
    stand = reload(stand);
  }
  const mitLusd = stand.schueler.filter((x: any) => x.lusd === 'L-FREI');
  gleich('G2 freier LUSD: dreimal importiert, genau eine neue Person mit LUSD, keine vierte', [personen(stand, 'Lara Probe').length, mitLusd.length, mitLusd[0]?.id, neuId], [3, 1, neuId, 'l-L-FREI']);
  gleich('G2 neue LUSD-Person ohne Bestandskopie', [stand.notizen.filter((n: any) => n.schuelerId === neuId).length, stand.fehlzeiten.filter((f: any) => f.schuelerId === neuId).length, mitLusd[0]?.nta ?? ''], [0, 0, '']);
}
{
  const d = welt();
  const v = vorschau(d, [{ id: '5102', Nachname: 'Probe', Vorname: 'Lara', Geburtsdatum: '04.03.2008', Klasse: 'KBM 26-1' }]);
  const vor = JSON.stringify(d);
  let text = '';
  try { bestaetigen(d, v, { entscheidung: 'anderePerson' } as any); } catch (e) { text = e instanceof Error ? e.message : String(e); }
  gleich('G2 tatsächlich belegte Nummer: anderePerson stoppt ohne Änderung', [!!text, JSON.stringify(d) === vor, d.schueler.length], [true, true, 2]);
}

// ---------------- G3: Veraltete Vorschau vollständig verwerfen ----------------
{
  const d = welt();
  const vAlt = vorschau(d, [{ Nachname: 'Parallel', Vorname: 'Nina', Geburtsdatum: '05.06.2008', Klasse: 'KBM 26-1', Schulmail: 'nina.parallel@osz-lus.de' }]);
  gleich('G3 Ausgangsvorschau zeigt Nina als neu in drei Kursen', [vAlt.neu.length, vAlt.treffer.length, vAlt.konflikte], [3, 0, 0]);
  uebernehmen(d, paket(d, [{ id: 5600, foreName: 'Nina', longName: 'Parallel', geburt: '2008-06-05', geschlecht: 'w', klasseId: 61 }]), OPT);
  const nachSync = JSON.stringify(d);
  const u5600 = d.schueler.find((x: any) => x.untisId === 5600);
  gleich('G3 WebUntis legt u5600 in zwei Kursen an', [!!u5600, kursIds(d, u5600?.id ?? '')], [true, ['k-eng', 'k-mat']]);
  const rAlt = dateienAnwenden(d, [auswahl(vAlt)]);
  gleich('G3 alte Vorschau wird vollständig verworfen: kein Kurs, keine Änderung', [rAlt === undefined, JSON.stringify(d) === nachSync, kursIds(d, u5600?.id ?? '')], [true, true, ['k-eng', 'k-mat']]);
  let text = '';
  const vorB = JSON.stringify(d);
  const altAufnehmen = Object.fromEntries(vAlt.neu.map((g: any) => [g.kursId, g.zeilen.map((_: any, i: number) => i)]));
  try { bestaetigen(d, vAlt, { aufnehmen: altAufnehmen } as any); } catch (e) { text = e instanceof Error ? e.message : String(e); }
  gleich('G3 bestaetigen mit alter Vorschau stoppt ebenfalls ohne Änderung', [!!text, JSON.stringify(d) === vorB], [true, true]);
  const vFrisch = vorschau(d, [{ Nachname: 'Parallel', Vorname: 'Nina', Geburtsdatum: '05.06.2008', Klasse: 'KBM 26-1', Schulmail: 'nina.parallel@osz-lus.de' }]);
  gleich('G3 frische Vorschau weist Nina als bestehende Person aus, bewusste Kursaufnahme angeboten', [vFrisch.treffer.length, vFrisch.neu.length, vFrisch.konflikte, (vFrisch.kursAngebote ?? []).map((a: any) => [a.schuelerId, a.kursId])], [1, 0, 0, [['u5600', 'k-manuell']]]);
  const rFrisch = dateienAnwenden(d, [{ v: vFrisch, opt: { aufnehmen: {}, kursAufnahme: ['k-manuell|u5600'] } as any }]);
  gleich('G3 frische Vorschau: bewusste Aufnahme in den manuellen Kurs ohne weitere Änderung', [Array.isArray(rFrisch), kursIds(d, 'u5600'), u5600?.vorname, u5600?.lusd ?? null], [true, ['k-eng', 'k-manuell', 'k-mat'], 'Nina', null]);
}
{
  const d = welt();
  const v = vorschau(d, [{ Nachname: 'Parallel', Vorname: 'Nina', Geburtsdatum: '05.06.2008', Klasse: 'KBM 26-1' }]);
  d.kurse.find((k: any) => k.id === 'k-eng')!.archiviert = '2026-11-01';
  const vor = JSON.stringify(d);
  const r = dateienAnwenden(d, [auswahl(v)]);
  gleich('G3 archivierter Kurs nach Vorschau: Abbruch ohne Teiländerung oder Zähler', [r === undefined, JSON.stringify(d) === vor], [true, true]);
  const d2 = welt();
  const v2 = vorschau(d2, [{ Nachname: 'Parallel', Vorname: 'Nina', Geburtsdatum: '05.06.2008', Klasse: 'KBM 26-1' }]);
  d2.schueler.push({ id: 'u5600', untisId: 5600, vorname: 'Nina', nachname: 'Parallel', geburt: '2008-06-05', geschlecht: 'w', mailDienst: '', klasse: 'KBM 26-1', klasseSicher: true });
  d2.kurse.find((k: any) => k.id === 'k-eng')!.schueler.push('u5600');
  const vor2 = JSON.stringify(d2);
  const r2 = dateienAnwenden(d2, [auswahl(v2)]);
  gleich('G3 zwischenzeitlich angelegte gleiche Person: alte Vorschau ändert keinen dritten Kurs', [r2 === undefined, JSON.stringify(d2) === vor2], [true, true]);
}

// ---------------- G4: Widersprüchliche Angaben vorab anzeigen ----------------
{
  const d = welt();
  const a = vorschau(d, [{ Nachname: 'Quelle', Vorname: 'Quinn', Geburtsdatum: '01.02.2008', Klasse: 'KBM 26-1', Lusd: 'L-Q', Schulmail: 'quinn.a@osz-lus.de', Geschlecht: 'w', Nachteilsausgleich: 'ja' }]);
  const b = vorschau(d, [{ id: '5500', Nachname: 'Quelle', Vorname: 'Quinn', Geburtsdatum: '01.02.2008', Klasse: 'KBM 26-1', Schulmail: 'quinn.b@osz-lus.de', Geschlecht: 'm', Nachteilsausgleich: 'nein' }]);
  for (const [ri, reihenfolge] of [[0, [a, b]], [1, [b, a]]] as const) {
    const dd = welt();
    const daten = reihenfolge.map((v) => auswahl(v, v === a ? 'a.csv' : 'b.csv'));
    const kv: any = lusdKonflikt(daten);
    const vor = JSON.stringify(dd);
    const r = dateienAnwenden(dd, daten);
    const opt = { dateiAufnehmen: daten.map((x) => x.opt.aufnehmen) };
    const pruefung = bestaetigenKonflikte(dd, [...reihenfolge], opt);
    let text = '';
    try { bestaetigen(dd, [...reihenfolge], opt as any); } catch (e) { text = e instanceof Error ? e.message : String(e); }
    gleich(`G4 Quinn ${ri === 0 ? 'LUSD zuerst' : 'ID zuerst'}: beide Dateien und Felder, Übernahme gestoppt`, [!!kv, kv?.alle?.length, kv?.dateien?.length, ['mail', 'geschlecht', 'nta'].filter((f) => (kv?.felder ?? []).includes(f)), kv?.alle?.map((e: any) => [e.name, e.zeile.mail]).sort(), r === undefined, JSON.stringify(dd) === vor, pruefung.ok === false, !!text, personen(dd, 'Quinn Quelle').length], [true, 2, 2, ['mail', 'geschlecht', 'nta'], [['a.csv', 'quinn.a@osz-lus.de'], ['b.csv', 'quinn.b@osz-lus.de']], true, true, true, true, 0]);
  }
}
{
  const d = welt();
  const a = vorschau(d, [{ Nachname: 'Gleich', Vorname: 'Gina', Geburtsdatum: '01.02.2008', Klasse: 'KBM 26-1', Lusd: 'L-G', Schulmail: 'gina@osz-lus.de', Geschlecht: 'w', Nachteilsausgleich: 'ja' }]);
  const b = vorschau(d, [{ id: '5501', Nachname: 'Gleich', Vorname: 'Gina', Geburtsdatum: '01.02.2008', Klasse: 'KBM 26-1', Schulmail: 'gina@osz-lus.de', Geschlecht: 'w', Nachteilsausgleich: 'ja' }]);
  const r = dateienAnwenden(d, [auswahl(a), auswahl(b)]);
  const g = personen(d, 'Gina Gleich');
  gleich('G4 identische Angaben über zwei Kennungsarten: kein Konflikt, eine Person mit beiden Kennungen', [lusdKonflikt([auswahl(a), auswahl(b)]), Array.isArray(r), g.length, g[0]?.lusd, g[0]?.untisId, g[0]?.mailDienst, g[0]?.nta], [undefined, true, 1, 'L-G', 5501, 'gina@osz-lus.de', 'Nachteilsausgleich (laut WebUntis)']);
}
{
  const d = welt();
  const a = vorschau(d, [{ Nachname: 'Erg', Vorname: 'Eva', Geburtsdatum: '01.02.2008', Klasse: 'KBM 26-1', Lusd: 'L-E', Schulmail: 'eva@osz-lus.de', Geschlecht: 'w' }]);
  const b = vorschau(d, [{ id: '5502', Nachname: 'Erg', Vorname: 'Eva', Geburtsdatum: '01.02.2008', Klasse: 'KBM 26-1', Nachteilsausgleich: 'ja' }]);
  const r = dateienAnwenden(d, [auswahl(a), auswahl(b)]);
  const e = personen(d, 'Eva Erg');
  gleich('G4 sich ergänzende Angaben: kein Konflikt, Werte zusammengeführt', [lusdKonflikt([auswahl(a), auswahl(b)]), Array.isArray(r), e.length, e[0]?.mailDienst, e[0]?.geschlecht, e[0]?.nta, e[0]?.untisId, e[0]?.lusd], [undefined, true, 1, 'eva@osz-lus.de', 'w', 'Nachteilsausgleich (laut WebUntis)', 5502, 'L-E']);
}
{
  const d = welt();
  const a = vorschau(d, [{ Nachname: 'Nein', Vorname: 'Nico', Geburtsdatum: '01.02.2008', Klasse: 'KBM 26-1', Lusd: 'L-N', Nachteilsausgleich: 'nein' }]);
  const b = vorschau(d, [{ id: '5503', Nachname: 'Nein', Vorname: 'Nico', Geburtsdatum: '01.02.2008', Klasse: 'KBM 26-1', Nachteilsausgleich: 'ja' }]);
  const kv: any = lusdKonflikt([auswahl(a), auswahl(b)]);
  const vor = JSON.stringify(d);
  const r = dateienAnwenden(d, [auswahl(a), auswahl(b)]);
  gleich('G4 ausdrücklich nein gegen ja: Widerspruch beim Nachteilsausgleich, Übernahme gestoppt', [!!kv, (kv?.felder ?? []).includes('nta'), r === undefined, JSON.stringify(d) === vor], [true, true, true, true]);
  const c = vorschau(d, [{ Nachname: 'Nein', Vorname: 'Nico', Geburtsdatum: '01.02.2008', Klasse: 'KBM 26-1', Lusd: 'L-N', Schulmail: '' }]);
  const kv2: any = lusdKonflikt([auswahl(c), auswahl(b)]);
  gleich('G4 ausdrücklich nein gegen fehlende Angabe: kein Widerspruch', kv2, undefined);
}
{
  const dd = welt();
  const a = vorschau(dd, [{ Nachname: 'Probe', Vorname: 'Lara', Geburtsdatum: '04.03.2008', Klasse: 'KBM 26-1', Lusd: 'L-5101', Schulmail: 'lara.a@osz-lus.de' }]);
  const b = vorschau(dd, [{ id: '5101', Nachname: 'Probe', Vorname: 'Lara', Geburtsdatum: '04.03.2008', Klasse: 'KBM 26-1', Schulmail: 'lara.b@osz-lus.de' }]);
  const vor = JSON.stringify(dd);
  const kv: any = lusdKonflikt([auswahl(a), auswahl(b)]);
  const r = dateienAnwenden(dd, [auswahl(a), auswahl(b)]);
  gleich('G4 bestehende Person über zwei Dateien mit widersprüchlicher Mail: gestoppt, Zustand unverändert', [!!kv, (kv?.felder ?? []).includes('mail'), r === undefined, JSON.stringify(dd) === vor], [true, true, true, true]);
}

// ---------------- G5: Namenskorrekturen nachvollziehbar übernehmen ----------------
{
  const d = welt();
  const v = vorschau(d, [{ Nachname: 'Probe', Vorname: 'Larissa', Geburtsdatum: '04.03.2008', Klasse: 'KBM 26-1', Lusd: 'L-5101', Schulmail: 'larissa.probe@osz-lus.de' }]);
  const vor = JSON.stringify(d);
  gleich('G5 Larissa per Datei: manueller Identitätskonflikt statt stillem Treffer', [v.konflikte, v.konfliktListe[0]?.grund, v.konfliktListe[0]?.kandidaten, v.treffer.length, v.neu.length], [1, 'identitaet', ['p-lara'], 0, 0]);
  gleich('G5 Abbruch (Automatik, Überspringen, Verwerfen) ändert weder Name noch Mail', [dateienAnwenden(d, [auswahl(v)]) === undefined, JSON.stringify(d) === vor, bestaetigen(d, v, { entscheidung: 'ueberspringen' } as any).uebersprungen, JSON.stringify(d) === vor, bestaetigen(d, v, { entscheidung: 'verwerfen' } as any).verworfen, JSON.stringify(d) === vor], [true, true, 1, true, true, true]);
  const r = bestaetigen(d, v, { entscheidung: 'bestaetigen', kandidat: 'p-lara', felder: ['vorname'] } as any);
  const lara = d.schueler.find((s: any) => s.id === 'p-lara');
  gleich('G5 Bestätigen nur Vorname: Larissa, Mail bleibt, Bestand bleibt', [r.bestaetigt, lara?.vorname, lara?.nachname, lara?.mailDienst, lara?.lusd, lara?.untisId, d.notizen.some((n: any) => n.id === 'n-lara' && n.schuelerId === 'p-lara'), Object.keys(d.kurse[0].zellen).filter((k) => k.endsWith(':p-lara')).length, JSON.stringify(d.kurse[0].sitzplan?.belegung ?? {})], [1, 'Larissa', 'Probe', 'lara.probe@osz-lus.de', 'L-5101', 5101, true, 1, '{"0":"p-lara"}']);
  const nach = reload(d);
  const v2 = vorschau(nach, [{ Nachname: 'Probe', Vorname: 'Larissa', Geburtsdatum: '04.03.2008', Klasse: 'KBM 26-1', Lusd: 'L-5101', Schulmail: 'larissa.probe@osz-lus.de' }]);
  const r2 = bestaetigen(nach, v2, {} as any);
  const lara2 = nach.schueler.find((s: any) => s.id === 'p-lara');
  gleich('G5 nach Neuladen und Wiederholung: Name bleibt, zweiter Lauf ändert nur noch Mail', [lara2?.vorname, v2.konflikte, v2.treffer.length, r2.zugeordnet, lara2?.mailDienst, personen(nach, 'Larissa Probe').length], ['Larissa', 0, 1, 1, 'larissa.probe@osz-lus.de', 1]);
}
{
  const d = welt();
  const v = vorschau(d, [{ Nachname: 'Probe', Vorname: 'Larissa', Geburtsdatum: '04.03.2008', Klasse: 'KBM 26-1', Lusd: 'L-5101', Schulmail: 'larissa.probe@osz-lus.de' }]);
  bestaetigen(d, v, { entscheidung: 'bestaetigen', kandidat: 'p-lara', felder: ['vorname', 'mail'] } as any);
  const lara = d.schueler.find((s: any) => s.id === 'p-lara');
  gleich('G5 Bestätigen mit Vorname und Mail übernimmt beide bestätigten Felder', [lara?.vorname, lara?.mailDienst, lara?.nachname, lara?.geburt], ['Larissa', 'larissa.probe@osz-lus.de', 'Probe', '2008-03-04']);
}
{
  const d = welt();
  const v = vorschau(d, [{ Nachname: 'Probel', Vorname: 'Lara', Geburtsdatum: '04.03.2008', Klasse: 'KBM 26-1', Lusd: 'L-5101' }]);
  const r = bestaetigen(d, v, { entscheidung: 'bestaetigen', kandidat: 'p-lara', felder: ['nachname'] } as any);
  const lara = d.schueler.find((s: any) => s.id === 'p-lara');
  gleich('G5 einzelne Nachnamenskorrektur ebenfalls nur bestätigt, nicht still', [v.konflikte, v.konfliktListe[0]?.grund, r.bestaetigt, lara?.nachname, lara?.vorname], [1, 'identitaet', 1, 'Probel', 'Lara']);
}
{
  const d = welt();
  const v = vorschau(d, [{ id: '5102', Nachname: 'Probe', Vorname: 'Lara', Klasse: 'KBM 26-1', Schulmail: 'lara.fremd@osz-lus.de' }]);
  const vor = JSON.stringify(d);
  const auto = dateienAnwenden(d, [auswahl(v)]);
  const nachAutoGleich = JSON.stringify(d) === vor;
  const r = bestaetigen(d, v, { entscheidung: 'bestaetigen', kandidat: 'p-lina', felder: ['mail'] } as any).bestaetigt;
  const lina = d.schueler.find((s: any) => s.id === 'p-lina');
  const lara = d.schueler.find((s: any) => s.id === 'p-lara');
  gleich('G5 Gegenprobe ID von Lina, Name von Lara: Konflikt, keine automatische Übertragung von Name oder Kennung', [v.konfliktListe[0]?.grund, v.konfliktListe[0]?.kandidaten?.slice().sort(), auto === undefined, nachAutoGleich, r, lina?.untisId, lina?.vorname, lina?.mailDienst, lina?.lusd, lara?.mailDienst, lara?.untisId], ['identitaet', ['p-lara', 'p-lina'], true, nachAutoGleich, 1, 5102, 'Lina', 'lara.fremd@osz-lus.de', 'L-5102', 'lara.probe@osz-lus.de', 5101]);
}

// ---------------- G6: Konfliktliste je Quellzeile anzeigen ----------------
{
  const d = welt();
  const mails = ['lea.a@osz-lus.de', 'lea.b@osz-lus.de', 'lea.c@osz-lus.de'];
  const dateien = mails.map((m, i) => auswahl(vorschau(d, [{ Nachname: 'DreiW', Vorname: 'Lea', Geburtsdatum: '05.06.2008', Klasse: 'KBM 26-1', Lusd: 'L-3W', Schulmail: m }]), `datei-${i + 1}.csv`));
  const kv: any = lusdKonflikt(dateien);
  gleich('G6 drei Dateien mit je drei Kursen: genau drei Hinweise, je eine Zeile pro Datei', [kv?.alle?.length, kv?.alle?.map((e: any) => [e.datei, e.name, e.zeile.mail]), kv?.dateien], [3, [[0, 'datei-1.csv', mails[0]], [1, 'datei-2.csv', mails[1]], [2, 'datei-3.csv', mails[2]]], [0, 1, 2]]);
  const ohneC = { ...dateien[2], opt: { aufnehmen: {} } };
  const kv2: any = lusdKonflikt([dateien[0], dateien[1], ohneC]);
  gleich('G6 nach Abwahl einer Datei bleiben zwei Hinweise', [kv2?.alle?.length, kv2?.dateien, kv2?.alle?.map((e: any) => e.name)], [2, [0, 1], ['datei-1.csv', 'datei-2.csv']]);
  const v = vorschau(d, [
    { Nachname: 'Zwei', Vorname: 'Zora', Geburtsdatum: '01.02.2008', Klasse: 'KBM 26-1', Lusd: 'L-ROW', Schulmail: 'zora.eins@osz-lus.de' },
    { Nachname: 'Zwei', Vorname: 'Zora', Geburtsdatum: '01.02.2008', Klasse: 'KBM 26-1', Lusd: 'L-ROW', Schulmail: 'zora.zwei@osz-lus.de' }
  ]);
  const kv3: any = lusdKonflikt([auswahl(v, 'zwei.csv')]);
  gleich('G6 zwei unterschiedliche Zeilen derselben Datei bleiben unterscheidbar', [kv3?.alle?.length, kv3?.alle?.map((e: any) => [e.datei, e.zeileNr, e.zeile.mail])], [2, [[0, 2, 'zora.eins@osz-lus.de'], [0, 3, 'zora.zwei@osz-lus.de']]]);
}

// ---------------- G3-Varianten: entfernte Datei und ungültige letzte Zeile ----------------
{
  const d = welt();
  const vA = vorschau(d, [{ Nachname: 'Weg', Vorname: 'Ada', Geburtsdatum: '01.02.2008', Klasse: 'KBM 26-1' }]);
  const vB = vorschau(d, [{ Nachname: 'Bleibt', Vorname: 'Bea', Geburtsdatum: '02.03.2008', Klasse: 'KBM 26-1' }]);
  const rB = dateienAnwenden(d, [auswahl(vB)]);
  const ohneA = personen(d, 'Ada Weg').length === 0 && personen(d, 'Bea Bleibt').length === 1;
  const rA = dateienAnwenden(d, [auswahl(vA)]);
  gleich('G3 entfernte Datei: nur die verbliebene Datei wird übernommen, die alte Datei danach sauber nachgezogen', [Array.isArray(rB), ohneA, Array.isArray(rA), personen(d, 'Ada Weg').length, personen(d, 'Bea Bleibt').length, auswahl(vA).opt.aufnehmen['k-eng']?.length ?? 0], [true, true, true, 1, 1, 1]);
}
{
  const d = welt();
  const text = tab([{ Nachname: 'Gueltig', Vorname: 'Greta', Geburtsdatum: '03.04.2008', Klasse: 'KBM 26-1' }]) + '\n;;;;';
  const v = stammdatenPruefen(d, text, undefined, '2026-11-13');
  const r = dateienAnwenden(d, [auswahl(v)]);
  gleich('G3 ungültige letzte Zeile: kein Geistereintrag, nur die gültige Zeile wird übernommen', [v.gelesen, personen(d, 'Greta Gueltig').length, personen(d, '').length, Array.isArray(r), personen(d, 'Greta Gueltig').length], [2, 1, 0, true, 1]);
}

console.log(`QA 2G Import: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
