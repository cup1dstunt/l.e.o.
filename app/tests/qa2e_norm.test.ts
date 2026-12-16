// QA 2E E2: gemeinsame Namensnormalisierung für Datei und WebUntis, nur erfundene Daten.
import { nameSchluessel, nameNorm } from '../src/lib/namensnorm.ts';
import { stammdatenPruefen, stammdatenAnwenden } from '../src/lib/stammdaten.ts';
import { uebernehmen, type Paket } from '../src/lib/untisimport.ts';
import type { Daten } from '../src/lib/typen.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}
function daten(personen: any[] = []): Daten {
  const vorlage: any = {
    id: 'k1', name: '2FOS 25-1 Englisch', fach: 'Englisch', klasse: '2FOS 25-1', raum: '', profil: 'FOS',
    schueler: [], leistungen: [], gewichte: { klausuren: 0.5, sonstige: 0.5, mitarbeit: 0.6, sl: 0.4 },
    zellen: {}, endnoten: {}, stundenGehalten: 0, lernstoff: {}, uebergang: null, sitzplan: { reihen: 4, spalten: 5, belegung: {} },
    ...({ untis: { klasseId: 10, fachId: 20 } })
  };
  return {
    version: 1,
    schueler: personen.map((p) => ({ id: p.id, vorname: p.vorname, nachname: p.nachname, geburt: p.geburt ?? '', geschlecht: p.geschlecht ?? 'w', mailDienst: '', ...(p.herkunft ? { herkunft: p.herkunft } : {}), ...(p.untisId !== undefined ? { untisId: p.untisId } : {}) })),
    kurse: [vorlage],
    mitarbeit: [], fehlzeiten: [], verspaetungen: [], notizen: [], nachschreiben: [], termine: [], stundenplan: [],
    einstellungen: {} as any
  } as unknown as Daten;
}
const tab = (rows: Record<string, string>[]) => {
  const kopf = Object.keys(rows[0] ?? {});
  return [kopf.join(';'), ...rows.map((r) => kopf.map((k) => r[k] ?? '').join(';'))].join('\n');
};

// 1. Normalform: Schreibvarianten treffen denselben Schlüssel, Anzeigeform bleibt unverändert.
const paare: [string, string][] = [
  ['Zoë Müller-Lüdenscheidt', 'Zoe Mueller-Luedenscheidt'],
  ['Jürgen Öztürk', 'Juergen Oeztuerk'],
  ['Jürgen Öztürk', 'Jurgen Ozturk'],
  ['Anna Weiß', 'Anna Weiss'],
  ['Elif Şahin', 'Elif Sahin'],
  ['Zoë Muster', 'Zoe\u0308 Muster'],
  ['Zoë Müller', 'Zoe\u0308 Mu\u0308ller'],
  ['Anna-Lena Muster', 'Anna Lena Muster'],
  ['Anna Maria Muster', 'Anna-Maria Muster'],
  ['  anna   maria ', 'ANNA MARIA']
];
for (const [a, b] of paare) gleich(`Schlüssel gleich: ${a} / ${b}`, nameSchluessel(a), nameSchluessel(b));
gleich('Schlüssel Müller gleich Mueller', nameSchluessel('Müller'), nameSchluessel('Mueller'));
gleich('Schlüssel Müller gleich Muller', nameSchluessel('Müller'), nameSchluessel('Muller'));
gleich('NameNorm Anzeige unverändert', nameNorm(' Müller-Lüdenscheidt '), 'mueller luedenscheidt');
gleich('NameNorm NFC/NFD', nameNorm('Zoe\u0308 Muster'), 'zoe muster');

// 2. Datei -> lokale Person: alle Schreibweisen derselben Identität treffen genau eine Person.
const namensPaare: { alt: [string, string]; neu: [string, string] }[] = [
  { alt: ['Zoë', 'Müller-Lüdenscheidt'], neu: ['Zoe', 'Mueller-Luedenscheidt'] },
  { alt: ['Jürgen', 'Öztürk'], neu: ['Juergen', 'Oeztuerk'] },
  { alt: ['Jürgen', 'Öztürk'], neu: ['Jurgen', 'Ozturk'] },
  { alt: ['Anna', 'Weiß'], neu: ['Anna', 'Weiss'] },
  { alt: ['Elif', 'Şahin'], neu: ['Elif', 'Sahin'] },
  { alt: ['Zoë', 'Muster'], neu: ['Zoe\u0308', 'Muster'] },
  { alt: ['Anna-Lena', 'Muster'], neu: ['Anna Lena', 'Muster'] },
  { alt: ['Anna Maria', 'Muster'], neu: ['Anna-Maria', 'Muster'] }
];
for (const { alt: [av, an], neu: [nv, nn] } of namensPaare) {
  const d = daten([{ id: 'p1', vorname: av, nachname: an, geburt: '2008-02-03' }]);
  const v = stammdatenPruefen(d, tab([{ Nachname: nn, Vorname: nv, Klasse: '2FOS 25-1', Geburtsdatum: '03.02.2008' }]), undefined, '2026-11-13');
  const a = stammdatenAnwenden(d, v);
  gleich(`Datei-Treffer ${av} ${an}`, [v.treffer.length, v.treffer[0]?.schuelerId ?? null, v.neu.length, a.neu, d.schueler.length], [1, 'p1', 0, 0, 1]);
}

// 3. WebUntis -> Dateiperson: dieselbe Normalisierung in der Gegenrichtung.
{
  const d = daten([{ id: 'x-2fos_25_1-mueller_luedenscheidt-zoe', vorname: 'Zoë', nachname: 'Müller-Lüdenscheidt', geburt: '2008-02-03', herkunft: 'datei' }]);
  d.kurse[0].schueler.push(d.schueler[0].id);
  const p: Paket = {
    kuerzel: 'L', von: '2026-08-24', bis: '2027-01-29', kurse: [],
    schueler: [{ untisId: 4001, vorname: 'Zoe', nachname: 'Mueller-Luedenscheidt', geschlecht: 'w', geburt: '2008-02-03' }],
    stunden: [], fehlzeiten: [], verspaetungen: [], ausfaelle: [], stammdaten: []
  };
  uebernehmen(d, p, { beispielEntfernen: false, benutzer: 'x', schule: 'x' });
  gleich('WebUntis ordnet Dateiperson trotz Schreibvariante zu', [d.schueler.length, d.schueler[0].id, d.schueler[0].untisId], [1, 'x-2fos_25_1-mueller_luedenscheidt-zoe', 4001]);
}

// 4. Gegenprobe: gleiche Schreibvariante, aber anderes Geburtsdatum bleibt getrennt (Stopp statt falscher Zusammenführung).
{
  const d = daten([{ id: 'p1', vorname: 'Zoë', nachname: 'Müller', geburt: '2008-02-03', herkunft: 'datei' }]);
  const vor = JSON.stringify(d);
  let stopp = '';
  try {
    uebernehmen(d, {
      kuerzel: 'L', von: '2026-08-24', bis: '2027-01-29', kurse: [],
      schueler: [{ untisId: 4001, vorname: 'Zoe', nachname: 'Mueller', geschlecht: 'w', geburt: '2009-03-04' }],
      stunden: [], fehlzeiten: [], verspaetungen: [], ausfaelle: [], stammdaten: []
    }, { beispielEntfernen: false, benutzer: 'x', schule: 'x' });
  } catch (e) { stopp = e instanceof Error ? e.message : String(e); }
  gleich('Anderes Geburtsdatum wird nicht zusammengeführt', [!!stopp, JSON.stringify(d) === vor, d.schueler.length, d.schueler[0].geburt], [true, true, 1, '2008-02-03']);
}

console.log(`QA 2E Norm: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
