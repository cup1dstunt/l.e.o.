// QA 2E E4: widersprüchliche Dateien mit gleicher LUSD-Kennung vollständig und in jeder Reihenfolge erkennen.
import { beispielDaten } from '../src/lib/beispiel.ts';
import { stammdatenPruefen, dateienAnwenden, lusdKonflikt, klasseGleich, type Vorschau } from '../src/lib/stammdaten.ts';
import type { Daten } from '../src/lib/typen.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}
function welt(): Daten {
  const d: any = beispielDaten(new Date('2026-11-13T13:00:00+01:00'));
  d.schueler = []; d.mitarbeit = []; d.fehlzeiten = []; d.verspaetungen = []; d.notizen = [];
  const k = d.kurse.find((x: any) => x.id === 'k-fos');
  k.schueler = []; k.zellen = {}; k.endnoten = {};
  d.kurse = [k];
  return d;
}
const tab = (rows: Record<string, string>[]) => {
  const kopf = Object.keys(rows[0]);
  return [kopf.join(';'), ...rows.map((r) => kopf.map((k) => r[k] ?? '').join(';'))].join('\n');
};
const vorschau = (d: Daten, rows: Record<string, string>[]) => stammdatenPruefen(d, tab(rows), undefined, '2026-11-13');
const auswahl = (v: Vorschau, name?: string) => ({ v, opt: { aufnehmen: Object.fromEntries(v.neu.map((g) => [g.kursId, g.zeilen.map((_, i) => i)])) }, ...(name ? { name } : {}) });
const basis = { Nachname: 'DreiW', Vorname: 'Lea', 'Geburtsdatum': '05.06.2008', Klasse: '2FOS 25-1', Lusd: 'L-3W' };
function perm(a: number[]): number[][] {
  if (a.length <= 1) return [a];
  return a.flatMap((x, i) => perm([...a.slice(0, i), ...a.slice(i + 1)]).map((rest) => [x, ...rest]));
}

// 1. Drei widersprüchliche Dateien: alle drei und alle Felder sichtbar, jede Reihenfolge blockiert ohne Änderung.
{
  const d = welt();
  const mails = ['lea.a@osz-lus.de', 'lea.b@osz-lus.de', 'lea.c@osz-lus.de'];
  const vors = mails.map((m) => vorschau(d, [{ ...basis, Schulmail: m }]));
  const dateien = vors.map((v, i) => auswahl(v, `datei-${i + 1}.csv`));
  const von = JSON.stringify(d);
  let alleBlockiert = true;
  let alleDrei = true;
  for (const order of perm([0, 1, 2])) {
    const kv: any = lusdKonflikt(order.map((i) => dateien[i]));
    if (!kv) alleBlockiert = false;
    if (!kv || kv.alle?.length !== 3 || kv.dateien?.length !== 3 || (kv.alle ?? []).some((e: any, idx: number) => e.datei !== idx || e.name !== `datei-${order[idx] + 1}.csv`)) alleDrei = false;
    if (dateienAnwenden(d, order.map((i) => dateien[i])) !== undefined) alleBlockiert = false;
    if (JSON.stringify(d) !== von) alleBlockiert = false;
  }
  gleich('drei widersprüchliche Dateien: jede Reihenfolge blockiert, Zustand unverändert', alleBlockiert, true);
  gleich('Konflikt nennt alle drei Dateien mit Namen', alleDrei, true);
  const kv: any = lusdKonflikt([dateien[0], dateien[1], dateien[2]]);
  gleich('Paar und Unterschiede bleiben für bestehende Aufrufer erhalten', [kv.erste, kv.zweite, kv.a.lusd, kv.b.lusd, kv.a.mail !== kv.b.mail], [0, 1, 'L-3W', 'L-3W', true]);
  gleich('sichtbare Unterschiede der drei Zeilen', kv.alle.map((e: any) => [e.datei, e.name, e.zeile.mail]), [[0, 'datei-1.csv', mails[0]], [1, 'datei-2.csv', mails[1]], [2, 'datei-3.csv', mails[2]]]);
}

// 2. Abwahl und erneute Auswahl: ohne dritte Datei anwendbar, mit ihr wieder gesperrt.
{
  const d = welt();
  const vA = vorschau(d, [{ ...basis, Schulmail: 'lea.a@osz-lus.de' }]);
  const vB = vorschau(d, [{ ...basis, Schulmail: 'lea.a@osz-lus.de' }]);
  const vC = vorschau(d, [{ ...basis, Schulmail: 'lea.c@osz-lus.de' }]);
  const a = auswahl(vA, 'a.csv'), b = auswahl(vB, 'b.csv'), c = auswahl(vC, 'c.csv');
  const ohneC = { ...c, opt: { aufnehmen: {} } };
  gleich('dritte Datei abgewählt: kein Konflikt', lusdKonflikt([a, b, ohneC]), undefined);
  const r = dateienAnwenden(d, [a, b, ohneC]);
  gleich('nach Abwahl wird genau eine Quelle angewendet', [Array.isArray(r), d.schueler.length, d.schueler[0]?.lusd, d.schueler[0]?.mailDienst], [true, 1, 'L-3W', 'lea.a@osz-lus.de']);
  gleich('erneute Auswahl der dritten Datei blockiert wieder', !!lusdKonflikt([a, b, c]), true);
}

// 3. Klassen-Schreibvariante ist kein Konflikt; echte Klassenunterschiede bleiben Konflikt.
{
  const d = welt();
  const k0: any = d.kurse[0];
  d.kurse.push({ ...k0, id: 'k-fos2', name: '2FOS 25-2 Englisch', klasse: '2FOS 25-2', schueler: [], zellen: {} });
  const v1 = vorschau(d, [{ ...basis, Klasse: '2FOS 25-1' }]);
  const v2 = vorschau(d, [{ ...basis, Klasse: '2fos 25-1' }]);
  const v3 = vorschau(d, [{ ...basis, Klasse: '2FOS 25-2' }]);
  gleich('klasseGleich erkennt Schreibvariante', klasseGleich('2FOS 25-1', '2fos 25-1'), true);
  gleich('Schreibvariante der Klasse löst keinen Konflikt aus', lusdKonflikt([auswahl(v1), auswahl(v2)]), undefined);
  const kv: any = lusdKonflikt([auswahl(v1), auswahl(v3)]);
  gleich('echter Klassenunterschied bleibt Konflikt', [!!kv, kv?.a?.klasse, kv?.b?.klasse], [true, '2FOS 25-1', '2FOS 25-2']);
}

// 4. Geschlecht, Abgang und WebUntis-Nummer werden als Unterschiede erkannt.
{
  const d = welt();
  const mit = { ...basis, Schulmail: '', Geschlecht: 'w', Abgang: '' };
  const probe = (extra: Record<string, string>) => auswahl(vorschau(d, [{ ...mit, ...extra }]));
  for (const [feld, wert] of [['Geschlecht', 'm'], ['Abgang', '01.02.2027'], ['id', '7777']] as const) {
    const kv: any = lusdKonflikt([probe({}), probe({ [feld]: wert })]);
    gleich(`${feld}-Unterschied erkannt und gemeldet`, [!!kv, (kv?.felder ?? []).includes(feld === 'id' ? 'untisId' : feld) || JSON.stringify(kv?.a) !== JSON.stringify(kv?.b)], [true, true]);
  }
  const kv: any = lusdKonflikt([probe({}), probe({ Geschlecht: 'm' })]);
  gleich('Geschlechtswerte bleiben einzeln erkennbar', [kv?.a?.geschlecht, kv?.b?.geschlecht], ['w', 'm']);
}

console.log(`QA 2E Dateikonflikt: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
