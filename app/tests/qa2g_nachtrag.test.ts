// QA 2G Nachtrag: Regressionstests fuer veraltete Vorschauen bestehender Personen
// und fuer den LUSD-Kompatibilitaetspfad bei zwischenzeitlich per WebUntis angelegten Personen.
import { beispielDaten } from '../src/lib/beispiel.ts';
import { stammdatenPruefen, stammdatenAnwenden, dateienAnwenden, bestaetigen, vorschauVeraltet, type Vorschau } from '../src/lib/stammdaten.ts';
import type { Daten } from '../src/lib/typen.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}
const tab = (rows: Record<string, string>[], trenner = ';') => {
  const kopf = Object.keys(rows[0] ?? {});
  return [kopf.join(trenner), ...rows.map((r) => kopf.map((k) => r[k] ?? '').join(trenner))].join('\n');
};
const HEUTE = '2026-11-13';
function welt(): any {
  const d: any = beispielDaten(new Date('2026-11-13T13:00:00+01:00'));
  d.schueler = []; d.mitarbeit = []; d.fehlzeiten = []; d.verspaetungen = []; d.notizen = [];
  const basis = d.kurse.find((x: any) => x.id === 'k-fos')!;
  const mk = (id: string, name: string, fach: string) => ({
    ...JSON.parse(JSON.stringify(basis)), id, name, klasse: 'KBM 26-1', fach, schueler: [], zellen: {}, endnoten: {}, sitzplan: { spalten: 2, reihen: 1, tische: [true, true], belegung: {} }
  });
  const kEng = mk('k-eng', 'KBM 26-1 Englisch', 'Englisch');
  const kMat = mk('k-mat', 'KBM 26-1 Mathematik', 'Mathematik');
  const kMan = mk('k-manuell', 'KBM 26-1 Projekt', 'Projekt');
  d.kurse = [kEng, kMat, kMan];
  d.schueler.push(
    { id: 'p-lara', untisId: 5101, lusd: 'L-5101', vorname: 'Lara', nachname: 'Probe', geburt: '2008-03-04', geschlecht: 'w', mailDienst: 'lara.probe@osz-lus.de', nta: 'Zeitverlängerung 25 %', klasse: 'KBM 26-1', klasseSicher: true },
    { id: 'p-lina', untisId: 5102, lusd: 'L-5102', vorname: 'Lina', nachname: 'Probe', geburt: '2009-05-06', geschlecht: 'w', mailDienst: 'lina.probe@osz-lus.de', nta: '', klasse: 'KBM 26-1', klasseSicher: true }
  );
  kEng.schueler.push('p-lara', 'p-lina'); kMat.schueler.push('p-lara', 'p-lina'); kMan.schueler.push('p-lara');
  return d;
}
const vorschau = (d: Daten, rows: Record<string, string>[]) => stammdatenPruefen(d, tab(rows), undefined, HEUTE);
const auswahl = (v: Vorschau, name?: string, opt?: any) => ({ v, ...(name ? { name } : {}), opt: opt ?? { aufnehmen: Object.fromEntries(v.neu.map((g: any) => [g.kursId, g.zeilen.map((_: any, i: number) => i)])) } });
const personen = (d: Daten, vorname: string, nachname: string) => d.schueler.filter((s: any) => s.vorname === vorname && s.nachname === nachname);

// ---------------- 1. Veraltete Vorschau bestehender Personen ----------------
for (const art of ['mail', 'klasse'] as const) {
  const d = welt();
  const v = vorschau(d, [{ Nachname: 'Probe', Vorname: 'Lara', Geburtsdatum: '04.03.2008', Klasse: 'KBM 26-1', Lusd: 'L-5101', Schulmail: 'lara.neu@osz-lus.de' }]);
  const opt = { aufnehmen: {} };
  const lara = d.schueler.find((x: any) => x.id === 'p-lara')!;
  if (art === 'mail') lara.mailDienst = 'lokal.geaendert@osz-lus.de'; else lara.klasse = 'KBM 26-2';
  const vor = JSON.stringify(d);
  const veraltet = vorschauVeraltet(d, v, opt);
  const r = dateienAnwenden(d, [auswahl(v, undefined, opt)]);
  const nachDateien = JSON.stringify(d);
  const rEinzel = stammdatenAnwenden(d, v, opt);
  const nachEinzel = JSON.stringify(d);
  let text = '';
  try { bestaetigen(d, v, opt as any); } catch (e) { text = e instanceof Error ? e.message : String(e); }
  gleich(`Bug1 ${art}: bestehende Person zwischenzeitlich geaendert, alle Wege stoppen ohne Schreibzugriff`, [veraltet, r === undefined, nachDateien === vor, rEinzel, nachEinzel === vor, /veraltet/i.test(text), JSON.stringify(d) === vor], [true, true, true, { zugeordnet: 0, geburt: 0, mail: 0, neu: 0 }, true, true, true]);
}

// Mehrere Dateien: zweite Datei betrifft geaenderte bestehende Person, erste Datei legt neue Person an.
for (const order of ['neu>alt', 'alt>neu'] as const) {
  const d = welt();
  const vNeu = vorschau(d, [{ Nachname: 'Neu', Vorname: 'Nora', Geburtsdatum: '07.07.2007', Klasse: 'KBM 26-1', Schulmail: 'nora.neu@osz-lus.de' }]);
  const vAlt = vorschau(d, [{ Nachname: 'Probe', Vorname: 'Lara', Geburtsdatum: '04.03.2008', Klasse: 'KBM 26-1', Lusd: 'L-5101', Schulmail: 'lara.neu@osz-lus.de' }]);
  d.schueler.find((x: any) => x.id === 'p-lara')!.mailDienst = 'lokal@osz-lus.de';
  const vor = JSON.stringify(d);
  const optNeu = { aufnehmen: Object.fromEntries(vNeu.neu.map((g: any) => [g.kursId, g.zeilen.map((_: any, i: number) => i)])) };
  const daten = [auswahl(vNeu, 'neu.csv', optNeu), auswahl(vAlt, 'alt.csv', { aufnehmen: {} })];
  const geordnet = order === 'neu>alt' ? daten : [...daten].reverse();
  const r = dateienAnwenden(d, geordnet);
  let text = '';
  const vorschauen = order === 'neu>alt' ? [vNeu, vAlt] : [vAlt, vNeu];
  const aufnehmen = order === 'neu>alt' ? [optNeu.aufnehmen, {}] : [{}, optNeu.aufnehmen];
  try { bestaetigen(d, vorschauen, { dateiAufnehmen: aufnehmen } as any); } catch (e) { text = e instanceof Error ? e.message : String(e); }
  gleich(`Bug1 mehrere Dateien ${order}: eine veraltete bestehende Person verhindert jede Anwendung`, [r === undefined, JSON.stringify(d) === vor, personen(d, 'Nora', 'Neu').length, text.length > 0], [true, true, 0, true]);
}
// Weitere Felder der bestehenden Person: jede zwischenzeitliche Aenderung macht die alte Vorschau ungueltig.
for (const feld of [
  { name: 'Geschlecht', aendern: (d: any) => { d.schueler.find((x: any) => x.id === 'p-lara')!.geschlecht = 'm'; } },
  { name: 'Nachteilsausgleich', aendern: (d: any) => { d.schueler.find((x: any) => x.id === 'p-lara')!.nta = 'lokal geaendert'; } },
  { name: 'LUSD', aendern: (d: any) => { d.schueler.find((x: any) => x.id === 'p-lara')!.lusd = 'L-LOKAL'; } },
  { name: 'WebUntis-ID', aendern: (d: any) => { d.schueler.find((x: any) => x.id === 'p-lara')!.untisId = 9999; } },
  { name: 'Vorname', aendern: (d: any) => { d.schueler.find((x: any) => x.id === 'p-lara')!.vorname = 'Larissa'; } }
]) {
  const d = welt();
  const v = vorschau(d, [{ Nachname: 'Probe', Vorname: 'Lara', Geburtsdatum: '04.03.2008', Klasse: 'KBM 26-1', Lusd: 'L-5101', Schulmail: 'lara.neu@osz-lus.de' }]);
  feld.aendern(d);
  const vor = JSON.stringify(d);
  const r = dateienAnwenden(d, [auswahl(v, undefined, { aufnehmen: {} })]);
  gleich(`Bug1 Feld ${feld.name}: zwischenzeitliche Aenderung stoppt ohne Schreibzugriff`, [vorschauVeraltet(d, v, { aufnehmen: {} }), r === undefined, JSON.stringify(d) === vor], [true, true, true]);
}

// Auch eine angebotene bestehende Kursaufnahme wird durch zwischenzeitliche Aenderung der Person ungueltig.
{
  const d = welt();
  d.kurse.find((k: any) => k.id === 'k-manuell')!.schueler = [];
  const v = vorschau(d, [{ Nachname: 'Probe', Vorname: 'Lara', Geburtsdatum: '04.03.2008', Klasse: 'KBM 26-1', Lusd: 'L-5101' }]);
  const ziel = `k-manuell|p-lara`;
  d.schueler.find((x: any) => x.id === 'p-lara')!.mailDienst = 'lokal@osz-lus.de';
  const vor = JSON.stringify(d);
  const r = dateienAnwenden(d, [{ v, opt: { aufnehmen: {}, kursAufnahme: [ziel] } }]);
  gleich('Bug1 bestehende Person mit Kursangebot: geaenderte Mail macht alte Kursaufnahme ungueltig', [vorschauVeraltet(d, v, { kursAufnahme: [ziel] }), r === undefined, JSON.stringify(d) === vor, d.kurse.find((k: any) => k.id === 'k-manuell').schueler.includes('p-lara')], [true, true, true, false]);
}

// ---------------- 2. Veraltete Vorschau mit LUSD-Code / C16-08-Kompatibilitaet ----------------
function ninaSzenario(mitMail: boolean, mitId: boolean, mitLusd: boolean): { d: any; vAlt: Vorschau } {
  const d = welt();
  const row: Record<string, string> = { Nachname: 'Parallel', Vorname: 'Nina', Geburtsdatum: '05.06.2008', Klasse: 'KBM 26-1' };
  if (mitMail) row.Schulmail = 'nina.parallel@osz-lus.de';
  if (mitLusd) row.Lusd = 'L-NINA';
  if (mitId) row.id = '5600';
  const vAlt = vorschau(d, [row]);
  const p: any = { id: 'u5600', untisId: 5600, vorname: 'Nina', nachname: 'Parallel', geburt: '2008-06-05', geschlecht: 'w', mailDienst: '', klasse: 'KBM 26-1', klasseSicher: true };
  d.schueler.push(p);
  for (const kid of ['k-eng', 'k-mat']) d.kurse.find((k: any) => k.id === kid).schueler.push(p.id);
  return { d, vAlt };
}
for (const mitMail of [false, true]) {
  const { d, vAlt } = ninaSzenario(mitMail, false, true);
  const vor = JSON.stringify(d);
  const opt = { aufnehmen: Object.fromEntries(vAlt.neu.map((g: any) => [g.kursId, g.zeilen.map((_: any, i: number) => i)])) };
  const r = dateienAnwenden(d, [auswahl(vAlt, undefined, opt)]);
  const nachDateien = JSON.stringify(d);
  const rEinzel = stammdatenAnwenden(d, vAlt, opt);
  const nachEinzel = JSON.stringify(d);
  let text = '';
  try { bestaetigen(d, vAlt, opt as any); } catch (e) { text = e instanceof Error ? e.message : String(e); }
  const nina = d.schueler.find((x: any) => x.id === 'u5600');
  gleich(`Bug2 LUSD ${mitMail ? 'mit' : 'ohne'} Schulmail: alte Vorschau wird vollstaendig verworfen, kein k-manuell, keine stille LUSD-Aenderung`, [r === undefined, nachDateien === vor, rEinzel, nachEinzel === vor, text.length > 0, d.kurse.find((k: any) => k.id === 'k-manuell').schueler.includes('u5600'), nina?.lusd ?? null, nina?.mailDienst ?? ''], [true, true, { zugeordnet: 0, geburt: 0, mail: 0, neu: 0 }, true, true, false, null, '']);
}
for (const fall of [
  { name: 'nur k-manuell gewaehlt', wahl: (v: Vorschau) => ({ aufnehmen: { 'k-manuell': [0] } }) },
  { name: 'nur bereits enthaltene Kurse gewaehlt', wahl: (v: Vorschau) => ({ aufnehmen: { 'k-eng': [0], 'k-mat': [0] } }) }
]) {
  const { d, vAlt } = ninaSzenario(false, false, true);
  const opt = fall.wahl(vAlt);
  const vor = JSON.stringify(d);
  const r = dateienAnwenden(d, [auswahl(vAlt, undefined, opt)]);
  const nina = d.schueler.find((x: any) => x.id === 'u5600');
  if (fall.name.includes('bereits')) {
    gleich('Bug2 LUSD Teilmengen: bereits enthaltene Kurse bleiben eine kompatible Zuordnung ohne stille Feld- oder Kursaenderung', [Array.isArray(r), JSON.stringify(d) === vor, r?.[0]?.zugeordnet, nina?.lusd ?? null, d.kurse.find((k: any) => k.id === 'k-manuell').schueler.includes('u5600')], [true, true, 0, null, false]);
  } else {
    gleich('Bug2 LUSD Teilmengen: auch nur der manuelle Kurs wird bei bestehender Mitgliedschaft abgewiesen', [r === undefined, JSON.stringify(d) === vor, nina?.lusd ?? null, d.kurse.find((k: any) => k.id === 'k-manuell').schueler.includes('u5600')], [true, true, null, false]);
  }
}
for (const variante of [
  { name: 'WebUntis-ID und LUSD', mitId: true, mitLusd: true, mitMail: false },
  { name: 'nur WebUntis-ID', mitId: true, mitLusd: false, mitMail: false },
  { name: 'ohne Kennung', mitId: false, mitLusd: false, mitMail: false },
  { name: 'LUSD mit Mail', mitId: false, mitLusd: true, mitMail: true }
]) {
  const { d, vAlt } = ninaSzenario(variante.mitMail, variante.mitId, variante.mitLusd);
  const vor = JSON.stringify(d);
  const r = dateienAnwenden(d, [auswahl(vAlt)]);
  gleich(`Bug2 Kombination ${variante.name}: abweichende oder fehlende Kennung fuehrt nicht zu stiller Aenderung`, [r === undefined, JSON.stringify(d) === vor, d.kurse.find((k: any) => k.id === 'k-manuell').schueler.includes('u5600')], [true, true, false]);
}
// Mehrere Dateien mit einer alten LUSD-Vorschau und einer gueltigen zweiten Datei.
for (const order of ['alt>neu', 'neu>alt'] as const) {
  const { d, vAlt } = ninaSzenario(false, false, true);
  const vNeu = vorschau(d, [{ Nachname: 'Neu', Vorname: 'Omar', Geburtsdatum: '09.09.2008', Klasse: 'KBM 26-1', Schulmail: 'omar.neu@osz-lus.de' }]);
  const optAlt = { aufnehmen: Object.fromEntries(vAlt.neu.map((g: any) => [g.kursId, g.zeilen.map((_: any, i: number) => i)])) };
  const optNeu = { aufnehmen: Object.fromEntries(vNeu.neu.map((g: any) => [g.kursId, g.zeilen.map((_: any, i: number) => i)])) };
  const daten = order === 'alt>neu'
    ? [auswahl(vAlt, 'alt.csv', optAlt), auswahl(vNeu, 'neu.csv', optNeu)]
    : [auswahl(vNeu, 'neu.csv', optNeu), auswahl(vAlt, 'alt.csv', optAlt)];
  const vor = JSON.stringify(d);
  const r = dateienAnwenden(d, daten);
  gleich(`Bug2 mehrere Dateien ${order}: veraltete LUSD-Vorschau verhindert auch die gueltige zweite Datei`, [r === undefined, JSON.stringify(d) === vor, personen(d, 'Omar', 'Neu').length, d.kurse.find((k: any) => k.id === 'k-manuell').schueler.includes('u5600')], [true, true, 0, false]);
}
// Multiple Dateien ueber bestaetigen: die veraltete LUSD-Vorschau stoppt auch dort vor jeder Aenderung.
{
  const { d, vAlt } = ninaSzenario(false, false, true);
  const vNeu = vorschau(d, [{ Nachname: 'Neu', Vorname: 'Omar', Geburtsdatum: '09.09.2008', Klasse: 'KBM 26-1', Schulmail: 'omar.neu@osz-lus.de' }]);
  const optAlt = { aufnehmen: Object.fromEntries(vAlt.neu.map((g: any) => [g.kursId, g.zeilen.map((_: any, i: number) => i)])) };
  const optNeu = { aufnehmen: Object.fromEntries(vNeu.neu.map((g: any) => [g.kursId, g.zeilen.map((_: any, i: number) => i)])) };
  const vor = JSON.stringify(d);
  let text = '';
  try { bestaetigen(d, [vAlt, vNeu], { dateiAufnehmen: [optAlt.aufnehmen, optNeu.aufnehmen] } as any); } catch (e) { text = e instanceof Error ? e.message : String(e); }
  gleich('Bug2 bestaetigen mit mehreren Dateien: veraltete LUSD-Vorschau verhindert auch dort jede Anwendung', [text.length > 0, JSON.stringify(d) === vor, personen(d, 'Omar', 'Neu').length, d.kurse.find((k: any) => k.id === 'k-manuell').schueler.includes('u5600')], [true, true, 0, false]);
}
// C16-08: zwischenzeitlich angelegte Person hat noch keine Mitgliedschaft; alte LUSD-Vorschau darf den geplanten Kurs anlegen, aber keine Felder still ueberschreiben.
{
  const d = welt();
  const vAlt = vorschau(d, [{ Nachname: 'SyncOk', Vorname: 'Nora', Geburtsdatum: '01.01.2008', Klasse: 'KBM 26-1', Lusd: 'L-SYNCOK' }]);
  d.schueler.push({ id: 'u9002', untisId: 9002, vorname: 'Nora', nachname: 'SyncOk', geburt: '2008-01-01', geschlecht: 'w', mailDienst: '', klasse: 'KBM 26-1', klasseSicher: true });
  const vor = JSON.stringify(d);
  const opt = { aufnehmen: Object.fromEntries(vAlt.neu.map((g: any) => [g.kursId, g.zeilen.map((_: any, i: number) => i)])) };
  const r = dateienAnwenden(d, [auswahl(vAlt, undefined, opt)]);
  const nora = personen(d, 'Nora', 'SyncOk');
  const kurse = d.kurse.filter((k: any) => k.schueler.includes('u9002')).map((k: any) => k.id).sort();
  gleich('C16-08 Kompatibilitaet: Person ohne Mitgliedschaft erhaelt nur die geplanten Kurse, keine stillen Feldwerte und keine Doppelperson', [Array.isArray(r), nora.length, nora[0]?.id, nora[0]?.untisId, nora[0]?.lusd ?? null, nora[0]?.mailDienst ?? '', kurse, JSON.stringify(d) !== vor], [true, 1, 'u9002', 9002, null, '', ['k-eng', 'k-manuell', 'k-mat'], true]);
}
// Gegenprobe: frische Vorschau nach demselben Abgleich trifft die Person und bindet den LUSD-Code.
{
  const d = welt();
  d.schueler.push({ id: 'u9002', untisId: 9002, vorname: 'Nora', nachname: 'SyncOk', geburt: '2008-01-01', geschlecht: 'w', mailDienst: '', klasse: 'KBM 26-1', klasseSicher: true });
  const vFrisch = vorschau(d, [{ Nachname: 'SyncOk', Vorname: 'Nora', Geburtsdatum: '01.01.2008', Klasse: 'KBM 26-1', Lusd: 'L-SYNCOK' }]);
  const r = stammdatenAnwenden(d, vFrisch, { aufnehmen: {} });
  const nora = personen(d, 'Nora', 'SyncOk')[0];
  gleich('C16-08 Gegenprobe frische Vorschau: Treffer bindet LUSD-Code, keine zweite Person', [vFrisch.treffer.length, vFrisch.konflikte, r.zugeordnet, nora?.lusd, nora?.untisId, personen(d, 'Nora', 'SyncOk').length], [1, 0, 1, 'L-SYNCOK', 9002, 1]);
}

console.log(`QA 2G Nachtrag: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
