// QA 2E Nachtrag: Identitätsmerkmale systematisch prüfen (Kennung, Name, Geburtstag, manuell/automatisch).
// Rote Regressionstests vor der Produktänderung; nur erfundene Daten.
import { beispielDaten } from '../src/lib/beispiel.ts';
import { stammdatenPruefen, stammdatenAnwenden, bestaetigen, dateienAnwenden } from '../src/lib/stammdaten.ts';
import { uebernehmen, identitaetsKonflikte, type Paket } from '../src/lib/untisimport.ts';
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
function leerDaten(): Daten {
  const d: any = beispielDaten(new Date('2026-11-13T13:00:00+01:00'));
  d.schueler = []; d.mitarbeit = []; d.fehlzeiten = []; d.verspaetungen = []; d.notizen = [];
  const k = d.kurse.find((x: any) => x.id === 'k-fos');
  k.schueler = []; k.zellen = {}; k.endnoten = {};
  d.kurse = [k];
  return d;
}
function weltProbe(): Daten {
  const d = leerDaten();
  const k = d.kurse[0];
  d.schueler.push(
    { id: 'u4001', untisId: 4001, lusd: 'L-4001', vorname: 'Lara', nachname: 'Probe', geburt: '2008-03-04', geschlecht: 'w', mailDienst: 'lara.alt@osz-lus.de', klasse: '2FOS 25-1', klasseSicher: true },
    { id: 'u4002', untisId: 4002, lusd: 'L-4002', vorname: 'Lina', nachname: 'Probe', geburt: '2007-03-04', geschlecht: 'w', mailDienst: 'lina.alt@osz-lus.de', klasse: '2FOS 25-1', klasseSicher: true }
  );
  k.schueler.push('u4001', 'u4002');
  k.zellen['l1:u4001'] = { wert: 7 }; k.zellen['l1:u4002'] = { wert: 8 };
  d.notizen.push({ id: 'q-4001', schuelerId: 'u4001', datum: '2026-11-13', text: 'A bleibt' });
  return d;
}
function weltFallback(): Daten {
  const d = leerDaten();
  const k = d.kurse[0];
  d.schueler.push(
    { id: 'u4001', untisId: 4002, lusd: 'L-4002', vorname: 'Lara', nachname: 'Anders', geburt: '2008-03-04', geschlecht: 'w', mailDienst: 'lara.anders@osz-lus.de', klasse: '2FOS 25-1', klasseSicher: true },
    { id: 'u4002', vorname: 'Lina', nachname: 'Probe', geburt: '2007-03-04', geschlecht: 'w', mailDienst: 'lina.alt@osz-lus.de', klasse: '2FOS 25-1', klasseSicher: true, herkunft: 'datei' }
  );
  k.schueler.push('u4001', 'u4002');
  k.zellen['l1:u4001'] = { wert: 7 }; k.zellen['l1:u4002'] = { wert: 8 };
  return d;
}
function paketProbe(rows: any[]): Paket {
  const kopf = 'id\tforeName\tlongName\tklasse.name\tbirthDate\tattribute.Nachteilsausgleich';
  return {
    kuerzel: 'Abc', von: '2026-08-24', bis: '2027-01-29', kurse: [],
    schueler: rows.map((r) => ({ untisId: r.id, vorname: r.vorname, nachname: r.nachname, geschlecht: 'w', ...(r.geburt ? { geburt: r.geburt } : {}) })),
    stunden: [], fehlzeiten: [], verspaetungen: [], ausfaelle: [],
    stammdaten: [[kopf, ...rows.map((r) => [r.id, r.vorname, r.nachname, r.klasse ?? '2FOS 25-1', r.geburt ?? '', ''].join('\t'))].join('\n')]
  } as unknown as Paket;
}
function versuch(d: Daten, fn: () => void): { text: string; gleich: boolean } {
  const vor = JSON.stringify(d);
  let text = '';
  try { fn(); } catch (e) { text = e instanceof Error ? e.message : String(e); }
  return { text, gleich: vor === JSON.stringify(d) };
}

// 1. Gemeldeter Fall: WebUntis-ID gehört A, Vorname und Mail gehören B, kein Geburtstag.
{
  const d = weltProbe();
  const v: any = stammdatenPruefen(d, tab([{ id: '4001', Vorname: 'Lina', Nachname: 'Probe', Klasse: '2FOS 25-1', Geburtsdatum: '', Schulmail: 'lina.probe@osz-lus.de' }], ';'), undefined, '2026-11-13');
  const vor = JSON.stringify(d);
  const a: any = stammdatenAnwenden(d, v);
  gleich('WebUntis-ID + fremder Vorname ohne Geburtstag: Identitätskonflikt statt Übernahme', [v.konflikte, v.konfliktListe[0]?.grund, v.konfliktListe[0]?.kandidaten?.slice().sort(), v.treffer.length, v.neu.length, a.mail, JSON.stringify(d) === vor], [1, 'identitaet', ['u4001', 'u4002'], 0, 0, 0, true]);
  const datei = dateienAnwenden(d, [{ v, opt: { aufnehmen: {} } }]);
  gleich('Identitätskonflikt stoppt automatischen Dateiimport vor jeder Änderung', [datei, JSON.stringify(d) === vor], [undefined, true]);
  const ohne = versuch(d, () => bestaetigen(d, v, {} as any));
  gleich('ohne manuelle Entscheidung keine Übernahme', [!!ohne.text, ohne.gleich, d.schueler.find((x) => x.id === 'u4001')?.mailDienst], [true, true, 'lara.alt@osz-lus.de']);
  const skip = bestaetigen(d, v, { entscheidung: 'ueberspringen' } as any);
  gleich('Überspringen lässt beide Personen unverändert', [skip.uebersprungen, d.schueler.find((x) => x.id === 'u4001')?.mailDienst, d.schueler.find((x) => x.id === 'u4002')?.mailDienst], [1, 'lara.alt@osz-lus.de', 'lina.alt@osz-lus.de']);
  const best = bestaetigen(d, v, { entscheidung: 'bestaetigen', kandidat: 'u4001', felder: ['mail'] } as any);
  gleich('manuelle Bestätigung für A ändert nur das gewählte Feld', [best.bestaetigt, d.schueler.find((x) => x.id === 'u4001')?.vorname, d.schueler.find((x) => x.id === 'u4001')?.mailDienst, d.schueler.find((x) => x.id === 'u4002')?.mailDienst], [1, 'Lara', 'lina.probe@osz-lus.de', 'lina.alt@osz-lus.de']);
}
// 2. Dieselbe Gegenprobe über LUSD; Bestätigung für B darf A's LUSD nicht auf B übertragen.
{
  const d = weltProbe();
  const v: any = stammdatenPruefen(d, tab([{ Nachname: 'Probe', Vorname: 'Lina', Klasse: '2FOS 25-1', Lusd: 'L-4001', Schulmail: 'lina.probe@osz-lus.de' }], ';'), undefined, '2026-11-13');
  const vor = JSON.stringify(d);
  const a: any = stammdatenAnwenden(d, v);
  gleich('LUSD + fremder Vorname ohne Geburtstag: Identitätskonflikt statt Übernahme', [v.konflikte, v.konfliktListe[0]?.grund, v.konfliktListe[0]?.kandidaten?.slice().sort(), v.treffer.length, v.neu.length, a.mail, JSON.stringify(d) === vor], [1, 'identitaet', ['u4001', 'u4002'], 0, 0, 0, true]);
  let text = '';
  const db = weltProbe();
  const vb: any = stammdatenPruefen(db, tab([{ Nachname: 'Probe', Vorname: 'Lina', Klasse: '2FOS 25-1', Lusd: 'L-4001', Schulmail: 'lina.probe@osz-lus.de' }], ';'), undefined, '2026-11-13');
  try { bestaetigen(db, vb, { entscheidung: 'bestaetigen', kandidat: 'u4002', felder: ['mail'] } as any); }
  catch (e) { text = e instanceof Error ? e.message : String(e); }
  gleich('manuelle Bestätigung für namensgleiche Person B übernimmt LUSD von A nicht', [text, db.schueler.find((x) => x.id === 'u4002')?.mailDienst, db.schueler.find((x) => x.id === 'u4002')?.lusd, db.schueler.find((x) => x.id === 'u4002')?.untisId, db.schueler.find((x) => x.id === 'u4001')?.lusd, db.schueler.filter((x) => x.lusd === 'L-4001').length], ['', 'lina.probe@osz-lus.de', 'L-4002', 4002, 'L-4001', 1]);
}
// 3. Kennung gehört einer anderen Person; Namenssuche fällt auf Person ohne WebUntis-ID zurück.
{
  const d = weltFallback();
  const v: any = stammdatenPruefen(d, tab([{ id: '4002', Vorname: 'Lina', Nachname: 'Probe', Klasse: '2FOS 25-1', Geburtsdatum: '', Schulmail: 'lina.probe@osz-lus.de' }], ';'), undefined, '2026-11-13');
  const vor = JSON.stringify(d);
  const a: any = stammdatenAnwenden(d, v);
  gleich('fremde WebUntis-ID + Namenssuche auf Person ohne ID: Konflikt statt Zuordnung', [v.konflikte, v.konfliktListe[0]?.grund, v.konfliktListe[0]?.kandidaten?.slice().sort(), v.treffer.length, v.neu.length, a.mail, JSON.stringify(d) === vor], [1, 'identitaet', ['u4001', 'u4002'], 0, 0, 0, true]);
  let text = '';
  const db = weltFallback();
  const vb: any = stammdatenPruefen(db, tab([{ id: '4002', Vorname: 'Lina', Nachname: 'Probe', Klasse: '2FOS 25-1', Geburtsdatum: '', Schulmail: 'lina.probe@osz-lus.de' }], ';'), undefined, '2026-11-13');
  try { bestaetigen(db, vb, { entscheidung: 'bestaetigen', kandidat: 'u4002', felder: ['mail'] } as any); }
  catch (e) { text = e instanceof Error ? e.message : String(e); }
  const y = db.schueler.find((x) => x.id === 'u4002');
  gleich('manuelle Bestätigung für Person ohne WebUntis-ID ändert nur gewähltes Feld und keine Kennung', [text, y?.mailDienst, y?.untisId ?? null, db.schueler.find((x) => x.id === 'u4001')?.untisId, db.schueler.filter((x) => x.untisId === 4002).length], ['', 'lina.probe@osz-lus.de', null, 4002, 1]);
}
// 3b. Derselbe Rückfall über LUSD; Bestätigung für Person ohne LUSD überträgt die fremde Kennung nicht.
{
  const d = weltFallback();
  const v: any = stammdatenPruefen(d, tab([{ Nachname: 'Probe', Vorname: 'Lina', Klasse: '2FOS 25-1', Lusd: 'L-4002', Schulmail: 'lina.probe@osz-lus.de' }], ';'), undefined, '2026-11-13');
  const vor = JSON.stringify(d);
  gleich('fremde LUSD-Kennung + Namenssuche auf Person ohne LUSD: Identitätskonflikt', [v.konflikte, v.konfliktListe[0]?.grund, v.konfliktListe[0]?.kandidaten?.slice().sort(), v.treffer.length, v.neu.length, JSON.stringify(d) === vor], [1, 'identitaet', ['u4001', 'u4002'], 0, 0, true]);
  let text = '';
  try { bestaetigen(d, v, { entscheidung: 'bestaetigen', kandidat: 'u4002', felder: ['mail'] } as any); }
  catch (e) { text = e instanceof Error ? e.message : String(e); }
  const y = d.schueler.find((x) => x.id === 'u4002');
  gleich('manuelle Bestätigung für namensgleiche Person ohne LUSD übernimmt fremde LUSD nicht', [text, y?.mailDienst, y?.lusd ?? null, d.schueler.find((x) => x.id === 'u4001')?.lusd, d.schueler.filter((x) => x.lusd === 'L-4002').length], ['', 'lina.probe@osz-lus.de', null, 'L-4002', 1]);
}
// 4. Systematische Matrix Datei: Kennungssystem, Name, Geburtstag, automatisch und manuell.
{
  type Fall = { name: string; ids: { id?: string; lusd?: string }; vorname: string; nachname: string; geburt: string; soll: 'treffer' | 'konflikt'; grund?: string; ohneGeburtLokal?: boolean };
  const faelle: Fall[] = [];
  for (const idArt of ['id', 'lusd', 'beide'] as const) {
    const ids = (vorname: string, nachname: string): { id?: string; lusd?: string } =>
      idArt === 'id' ? { id: '4001' } : idArt === 'lusd' ? { lusd: 'L-4001' } : { id: '4001', lusd: 'L-4001' };
    const p = (suffix: string) => `${idArt} ${suffix}`;
    faelle.push(
      { name: p('gleicher Name, ohne Geburtstag'), ids: ids('Lara', 'Probe'), vorname: 'Lara', nachname: 'Probe', geburt: '', soll: 'treffer' },
      { name: p('gleicher Name, gleicher Geburtstag'), ids: ids('Lara', 'Probe'), vorname: 'Lara', nachname: 'Probe', geburt: '04.03.2008', soll: 'treffer' },
      { name: p('gleicher Name, widersprüchlicher Geburtstag'), ids: ids('Lara', 'Probe'), vorname: 'Lara', nachname: 'Probe', geburt: '04.03.2007', soll: 'konflikt', grund: 'geburt' },
      { name: p('anderer Vorname, gleicher Nachname, ohne Geburtstag'), ids: ids('Lina', 'Probe'), vorname: 'Lina', nachname: 'Probe', geburt: '', soll: 'konflikt', grund: 'identitaet' },
      { name: p('anderer Vorname, gleicher Nachname, lokaler Geburtstag fehlt, ohne Geburtstag'), ids: ids('Lina', 'Probe'), vorname: 'Lina', nachname: 'Probe', geburt: '', soll: 'konflikt', grund: 'identitaet', ohneGeburtLokal: true },
      { name: p('anderer Vorname, gleicher Nachname, lokaler Geburtstag fehlt, Geburtstag nur Datei'), ids: ids('Lina', 'Probe'), vorname: 'Lina', nachname: 'Probe', geburt: '04.03.2008', soll: 'konflikt', grund: 'identitaet', ohneGeburtLokal: true },
      { name: p('anderer Vorname, gleicher Nachname, beidseitig gleicher Geburtstag'), ids: ids('Lina', 'Probe'), vorname: 'Lina', nachname: 'Probe', geburt: '04.03.2008', soll: 'konflikt', grund: 'identitaet' },
      { name: p('einzelne Vornamenskorrektur mit gleichem Geburtstag ohne gleichnamige Zweitperson'), ids: ids('Larissa', 'Probe'), vorname: 'Larissa', nachname: 'Probe', geburt: '04.03.2008', soll: 'konflikt', grund: 'identitaet' },
      { name: p('anderer Nachname, gleicher Vorname, beidseitig gleicher Geburtstag'), ids: ids('Lara', 'Probel'), vorname: 'Lara', nachname: 'Probel', geburt: '04.03.2008', soll: 'konflikt', grund: 'identitaet' },
      { name: p('anderer Nachname, gleicher Vorname, ohne Geburtstag'), ids: ids('Lara', 'Probel'), vorname: 'Lara', nachname: 'Probel', geburt: '', soll: 'konflikt', grund: 'identitaet' },
      { name: p('Vor- und Nachname anders, beidseitig gleicher Geburtstag'), ids: ids('Lina', 'Probel'), vorname: 'Lina', nachname: 'Probel', geburt: '04.03.2008', soll: 'konflikt', grund: 'identitaet' },
      { name: p('Vor- und Nachname anders, ohne Geburtstag'), ids: ids('Lina', 'Probel'), vorname: 'Lina', nachname: 'Probel', geburt: '', soll: 'konflikt', grund: 'identitaet' }
    );
  }
  for (const f of faelle) {
    const d = weltProbe();
    if (f.ohneGeburtLokal) d.schueler[0].geburt = '';
    const row: Record<string, string> = { Vorname: f.vorname, Nachname: f.nachname, Klasse: '2FOS 25-1', Geburtsdatum: f.geburt, Schulmail: 'lara.neu@osz-lus.de' };
    if (f.ids.id !== undefined) row.id = f.ids.id;
    if (f.ids.lusd !== undefined) row.Lusd = f.ids.lusd;
    const vor = JSON.stringify(d);
    const v: any = stammdatenPruefen(d, tab([row], ';'), undefined, '2026-11-13');
    if (f.soll === 'treffer') {
      gleich(`${f.name}: Treffer ohne Konflikt`, [v.treffer.length, v.treffer[0]?.schuelerId, v.konflikte, v.neu.length, JSON.stringify(d) === vor], [1, 'u4001', 0, 0, true]);
    } else {
      const a: any = stammdatenAnwenden(d, v, { aufnehmen: {} });
      gleich(`${f.name}: ${f.grund}, keine automatische Übernahme`, [v.konflikte, v.konfliktListe[0]?.grund, v.treffer.length, v.neu.length, a.mail, JSON.stringify(d) === vor], [1, f.grund, 0, 0, 0, true]);
      const dateiErg = dateienAnwenden(d, [{ v, opt: { aufnehmen: {} } }]);
      if (f.grund === 'identitaet') gleich(`${f.name}: Zustand nach automatischem Dateiimport unverändert`, [dateiErg, JSON.stringify(d) === vor], [undefined, true]);
      else gleich(`${f.name}: Zustand nach automatischem Dateiimport unverändert`, [JSON.stringify(d) === vor, (dateiErg as any)?.[0]?.zugeordnet], [true, 0]);
    }
  }
}
// 5. Symmetrie WebUntis: gleiche Nachnamen und unterschiedliche Vornamen sowie fehlende Geburtstage.
{
  const d = weltProbe();
  const p = paketProbe([{ id: 4001, vorname: 'Lina', nachname: 'Probe' }]);
  const k = identitaetsKonflikte(d, p);
  const vor = JSON.stringify(d);
  let text = '';
  try { uebernehmen(d, p, OPT); } catch (e) { text = e instanceof Error ? e.message : String(e); }
  gleich('WebUntis: anderer Vorname ohne Geburtstag stoppt als Identitätskonflikt', [k.length, k[0]?.art, !!text, JSON.stringify(d) === vor, d.schueler.find((x) => x.id === 'u4001')?.mailDienst], [1, 'widerspruch', true, true, 'lara.alt@osz-lus.de']);

  const d2 = weltProbe();
  d2.schueler[0].geburt = '';
  const p2 = paketProbe([{ id: 4001, vorname: 'Lina', nachname: 'Probe' }]);
  const k2 = identitaetsKonflikte(d2, p2);
  const vor2 = JSON.stringify(d2);
  let text2 = '';
  try { uebernehmen(d2, p2, OPT); } catch (e) { text2 = e instanceof Error ? e.message : String(e); }
  gleich('WebUntis: anderer Vorname, beidseitig kein Geburtstag stoppt', [k2.length, k2[0]?.art, !!text2, JSON.stringify(d2) === vor2], [1, 'widerspruch', true, true]);

  const d3 = weltProbe();
  d3.schueler[0].geburt = '';
  const p3 = paketProbe([{ id: 4001, vorname: 'Lara', nachname: 'Probel' }]);
  const k3 = identitaetsKonflikte(d3, p3);
  const vor3 = JSON.stringify(d3);
  let text3 = '';
  try { uebernehmen(d3, p3, OPT); } catch (e) { text3 = e instanceof Error ? e.message : String(e); }
  gleich('WebUntis: anderer Nachname ohne Geburtstag stoppt', [k3.length, k3[0]?.art, !!text3, JSON.stringify(d3) === vor3], [1, 'widerspruch', true, true]);

  // Legitime Korrektur mit bestätigtem Geburtstag bleibt automatisch möglich.
  const d4 = weltProbe();
  const p4 = paketProbe([{ id: 4001, vorname: 'Larissa', nachname: 'Probe', geburt: '2008-03-04' }]);
  const k4 = identitaetsKonflikte(d4, p4);
  uebernehmen(d4, p4, OPT);
  const s4 = d4.schueler.find((x) => x.id === 'u4001');
  gleich('WebUntis: einzelne Vornamenskorrektur mit gleichem Geburtstag bleibt erlaubt', [k4.length, s4?.vorname, s4?.geburt, d4.schueler.length], [0, 'Larissa', '2008-03-04', 2]);
}

console.log(`QA 2E Identitätsmerkmale: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
