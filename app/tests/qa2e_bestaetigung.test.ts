// QA 2E E3: Bestätigung pro Person für Dateivorschauen (C17), Neuanlage, Verwerfen, veraltete Vorschau.
import { beispielDaten } from '../src/lib/beispiel.ts';
import { uebernehmen } from '../src/lib/untisimport.ts';
import { stammdatenPruefen, bestaetigen, personBestand, dateienAnwenden } from '../src/lib/stammdaten.ts';
import type { Daten } from '../src/lib/typen.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}
const OPT4 = { beispielEntfernen: false, benutzer: 'lehrkraft', schule: 'testschule' };
const tab = (rows: any[], trenner = '\t') => {
  const kopf = Object.keys(rows[0] ?? {});
  return [kopf.join(trenner), ...rows.map((r) => kopf.map((k) => r[k] ?? '').join(trenner))].join('\n');
};
function welt(): Daten {
  const d: any = beispielDaten(new Date('2026-11-13T13:00:00+01:00'));
  const paket: any = {
    kuerzel: 'Abc', von: '2026-08-24', bis: '2027-01-29', kurse: [],
    schueler: [{ untisId: 4001, vorname: 'Lara', nachname: 'Probe', geschlecht: 'w', geburt: '2008-03-04' }],
    stunden: [], fehlzeiten: [], verspaetungen: [], ausfaelle: [], stammdaten: []
  };
  uebernehmen(d, paket, OPT4);
  const s = d.schueler.find((x: any) => x.untisId === 4001)!;
  const k = d.kurse.find((x: any) => x.id === 'k-fos')!;
  if (!k.schueler.includes(s.id)) k.schueler.push(s.id);
  k.zellen[`${k.leistungen[0].id}:${s.id}`] = { wert: 7 };
  d.notizen.push({ id: 'q-3-u4001', schuelerId: s.id, datum: '2026-11-13', text: 'bleibt bei derselben Person' });
  d.fehlzeiten.push({ id: 'f-u4001', kursId: k.id, schuelerId: s.id, datum: '2026-11-10', stunden: 2, status: 'E', quelle: 'eigen' } as any);
  return d;
}
function konfliktVorschau(d: Daten) {
  return stammdatenPruefen(d, tab([{ id: '4001', foreName: 'Larissa', longName: 'Probe', 'klasse.name': '2FOS 25-1', birthDate: '2008-05-06' }]), undefined, '2026-11-13');
}
function gueltigeVorschau(d: Daten) {
  return stammdatenPruefen(d, tab([{ Nachname: 'Hoffmann', Vorname: 'Ben', Geburtsdatum: '10.04.2005', Klasse: '2FOS 25-1', Schulmail: 'ben.neu@osz-lus.de' }]), undefined, '2026-11-13');
}
function ausgang(d: Daten) {
  const lara: any = d.schueler.find((x) => x.untisId === 4001) ?? d.schueler.find((x) => x.id === 'u4001');
  const k = d.kurse.find((x) => x.id === 'k-fos');
  return {
    personen: d.schueler.length,
    lara: lara ? { id: lara.id, name: `${lara.vorname} ${lara.nachname}`, geburt: lara.geburt } : null,
    notiz: d.notizen.some((n) => n.id === 'q-3-u4001' && n.schuelerId === 'u4001'),
    note: Object.entries(k?.zellen ?? {}).some(([key, z]: [string, any]) => key.endsWith(':u4001') && z?.wert === 7),
    benMail: d.schueler.find((x) => x.vorname === 'Ben' && x.nachname === 'Hoffmann')?.mailDienst ?? null,
    konflikte: (konfliktVorschau(d) as any).konflikte
  };
}

// Vorschau zeigt Konflikt und Kandidaten konkret an.
{
  const d = welt();
  const v: any = konfliktVorschau(d);
  gleich('Konfliktliste nennt Zeile, Kandidat und Grund', [v.konflikte, v.konfliktListe.length, v.konfliktListe[0]?.grund, v.konfliktListe[0]?.kandidaten, v.konfliktListe[0]?.zeileNr, v.konfliktListe[0]?.zeile.vorname], [1, 1, 'geburt', ['u4001'], 2, 'Larissa']);
  gleich('Personenbestand zählt Noten, Notizen und Fehlzeiten', personBestand(d, 'u4001'), { noten: 1, notizen: 1, fehlzeiten: 1, verspaetungen: 0 });
}

// C17-01: Bestätigen ändert Stammdaten, lokale ID und Spur bleiben.
{
  const d = welt();
  const v = konfliktVorschau(d);
  const r = bestaetigen(d, v, { entscheidung: 'bestaetigen' } as any);
  gleich('Bestätigen: Name und Geburtsdatum der bestehenden Person aktualisiert, ID und Spur bleiben', [
    r.bestaetigt, ausgang(d).personen, ausgang(d).lara, ausgang(d).notiz, ausgang(d).note
  ], [1, ausgang(welt()).personen, { id: 'u4001', name: 'Larissa Probe', geburt: '2008-05-06' }, true, true]);
}

// Felder einzeln bestätigen: nur Vorname, Geburtsdatum bleibt.
{
  const d = welt();
  const v = konfliktVorschau(d);
  bestaetigen(d, v, { entscheidung: 'bestaetigen', felder: ['vorname'] } as any);
  gleich('Feldauswahl: nur Vorname geändert, Geburtsdatum bleibt', ausgang(d).lara, { id: 'u4001', name: 'Larissa Probe', geburt: '2008-03-04' });
}

// C17-02: Überspringen lässt Konfliktzeile unverändert, gültige zweite Datei wird angewendet.
{
  const d = welt();
  const v = konfliktVorschau(d);
  const vGut = gueltigeVorschau(d);
  const r = bestaetigen(d, [v, vGut], { entscheidung: 'ueberspringen' } as any);
  gleich('Überspringen: Konfliktzeile bleibt, gültige Zeile wird übernommen', [ausgang(d).lara, ausgang(d).benMail, r.uebersprungen, r.bestaetigt], [{ id: 'u4001', name: 'Lara Probe', geburt: '2008-03-04' }, 'ben.neu@osz-lus.de', 1, 0]);
}

// C17-03: Verwerfen ändert nichts.
{
  const d = welt();
  const v = konfliktVorschau(d);
  const vGut = gueltigeVorschau(d);
  const vor = JSON.stringify(d);
  const r = bestaetigen(d, [v, vGut], { entscheidung: 'verwerfen' } as any);
  gleich('Verwerfen: gesamter Vorgang unverändert', [JSON.stringify(d) === vor, r.verworfen], [true, true]);
}

// C17-04: Nach der Vorschau geänderter Kandidat macht Bestätigung ungültig.
{
  const d = welt();
  const v = konfliktVorschau(d);
  const s = d.schueler.find((x) => x.untisId === 4001)!;
  s.geburt = '2008-03-05';
  const vor = JSON.stringify(d);
  let text = '';
  try { bestaetigen(d, v, { entscheidung: 'bestaetigen' } as any); } catch (e) { text = e instanceof Error ? e.message : String(e); }
  gleich('veraltete Vorschau wird abgelehnt, nichts überschrieben', [!!text, JSON.stringify(d) === vor, ausgang(d).lara?.geburt, ausgang(d).notiz], [true, true, '2008-03-05', true]);
}

// Mehrere Kandidaten: ohne Auswahl keine Bestätigung.
{
  const d: any = beispielDaten(new Date('2026-11-13T13:00:00+01:00'));
  d.schueler = []; d.mitarbeit = []; d.fehlzeiten = []; d.verspaetungen = []; d.notizen = [];
  const k = d.kurse.find((x: any) => x.id === 'k-fos')!;
  k.schueler = []; k.zellen = {}; k.endnoten = {};
  d.kurse = [k];
  for (const id of ['lea1', 'lea2']) d.schueler.push({ id, vorname: 'Lea', nachname: 'Wagner', geburt: '2008-08-08', geschlecht: 'w', mailDienst: '', klasse: '2FOS 25-1', klasseSicher: true });
  const v: any = stammdatenPruefen(d, tab([{ Nachname: 'Wagner', Vorname: 'Lea', Geburtsdatum: '08.08.2008', Klasse: '2FOS 25-1', Lusd: 'L-NEU' }], ';'), undefined, '2026-11-13');
  gleich('mehrere Kandidaten werden als Konflikt angeboten', [v.konflikte, v.konfliktListe[0]?.grund, v.konfliktListe[0]?.kandidaten], [1, 'mehrdeutig', ['lea1', 'lea2']]);
  let text = '';
  try { bestaetigen(d, v, { entscheidung: 'bestaetigen' } as any); } catch (e) { text = e instanceof Error ? e.message : String(e); }
  gleich('ohne Kandidatenauswahl keine Bestätigung', [!!text, d.schueler.length], [true, 2]);

  // Andere Person anlegen mit freier Kennung; erneuter Import legt keine dritte Person an.
  const r = bestaetigen(d, v, { entscheidung: 'anderePerson' } as any);
  const dx: any = d;
  const neu = dx.schueler.find((x: any) => x.lusd === 'L-NEU');
  gleich('andere Person mit freier Kennung angelegt', [r.neu, d.schueler.length, neu?.id, neu?.lern??null], [1, 3, 'l-L-NEU', undefined]);
  const v2 = stammdatenPruefen(d, tab([{ Nachname: 'Wagner', Vorname: 'Lea', Geburtsdatum: '08.08.2008', Klasse: '2FOS 25-1', Lusd: 'L-NEU' }], ';'), undefined, '2026-11-13');
  const r2 = bestaetigen(d, v2, {} as any);
  gleich('erneuter Import findet dieselbe neue Person, keine dritte', [v2.treffer.length, v2.neu.length, r2.neu, d.schueler.length, dx.schueler.filter((x: any) => x.lusd === 'L-NEU').length], [1, 0, 0, 3, 1]);
}

// Unveränderte Dateien ohne Konflikt funktionieren weiter über bestätigen und dateienAnwenden.
{
  const d = welt();
  const v = gueltigeVorschau(d);
  const r = bestaetigen(d, v, {} as any);
  gleich('Vorschau ohne Konflikt wird normal angewendet', [r.zugeordnet, ausgang(d).benMail], [1, 'ben.neu@osz-lus.de']);
  const d2 = welt();
  const v2 = gueltigeVorschau(d2);
  gleich('dateienAnwenden bleibt für konfliktfreie Vorschauen erhalten', [dateienAnwenden(d2, [{ v: v2, opt: { aufnehmen: {} } }])?.length ?? 0, ausgang(d2).benMail], [1, 'ben.neu@osz-lus.de']);
}

console.log(`QA 2E Bestätigung: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
