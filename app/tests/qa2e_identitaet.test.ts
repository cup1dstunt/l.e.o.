// QA 2E E1: Identität vor dem ersten Schreiben prüfen und bewusst entscheiden.
// Nur erfundene Daten; prüft Stopp, Bestand, Spur, manuelle Entscheidungen und Grenzfälle.
import { beispielDaten } from '../src/lib/beispiel.ts';
import { uebernehmen, identitaetsKonflikte, type IdentitaetsEntscheidung, type Paket } from '../src/lib/untisimport.ts';
import { geprueftUebernehmen } from '../src/lib/untisimport/datencheck.ts';
import type { Daten } from '../src/lib/typen.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}
const OPT = { beispielEntfernen: false, benutzer: 'lehrkraft', schule: 'testschule' };
const tab = (rows: any[]) => {
  const kopf = 'id\tforeName\tlongName\tklasse.name\tbirthDate\tattribute.Nachteilsausgleich';
  return [kopf, ...rows.map((r) => [r.id, r.vorname, r.nachname, r.klasse ?? '2FOS 25-1', r.geburt ?? '', ''].join('\t'))].join('\n');
};
function paket(rows: any[]): Paket {
  return {
    kuerzel: 'Abc', von: '2026-08-24', bis: '2027-01-29',
    kurse: [], schueler: rows.map((r) => ({ untisId: r.id, vorname: r.vorname, nachname: r.nachname, geschlecht: 'w', ...(r.geburt ? { geburt: r.geburt } : {}) })),
    stunden: [], fehlzeiten: [], verspaetungen: [], ausfaelle: [], stammdaten: [tab(rows)]
  } as Paket;
}
function welt(): Daten {
  const d: any = beispielDaten(new Date('2026-11-13T13:00:00+01:00'));
  d.schueler = []; d.mitarbeit = []; d.fehlzeiten = []; d.verspaetungen = []; d.notizen = [];
  const k = d.kurse.find((x: any) => x.id === 'k-fos');
  k.schueler = []; k.zellen = {}; k.endnoten = {};
  d.kurse = [k];
  uebernehmen(d, paket([{ id: 1001, vorname: 'Alex', nachname: 'Gleich', geburt: '2008-01-11' }]), OPT);
  k.schueler.push('u1001');
  k.zellen['l1:u1001'] = { wert: 7 };
  d.notizen.push({ id: 'q-0-u1001', schuelerId: 'u1001', datum: '2026-11-13', text: 'bleibt' });
  return d;
}
function spur(d: Daten) {
  const s = d.schueler.find((x) => x.id === 'u1001') ?? d.schueler.find((x) => x.untisId === 1001);
  const k = d.kurse.find((x) => x.id === 'k-fos');
  const note = Object.entries(k?.zellen ?? {}).some(([key, z]: [string, any]) => key.endsWith(':u1001') && z?.wert === 7);
  return [s?.id ?? null, s ? `${s.vorname} ${s.nachname}` : null, d.notizen.some((n) => n.id === 'q-0-u1001' && n.schuelerId === 'u1001'), note];
}
function stopp(d: Daten, rows: any[], opt: any = OPT, fragen?: (t: string) => boolean): { text: string; vor: string } {
  const vor = JSON.stringify(d);
  let text = '';
  try {
    if (fragen) geprueftUebernehmen(d, paket(rows), opt, fragen);
    else uebernehmen(d, paket(rows), opt);
  } catch (e) { text = e instanceof Error ? e.message : String(e); }
  return { text, vor };
}

// 1. Alte ID fehlt, neue ID erscheint: voll, fehlend, widersprüchlich -> Stopp, kein Duplikat.
for (const art of ['voll', 'fehlt', 'widerspruch'] as const) {
  const d = welt();
  const geburt = art === 'voll' ? '2008-01-11' : art === 'fehlt' ? undefined : '2011-12-12';
  const vor = JSON.stringify(d);
  let text = '';
  try { uebernehmen(d, paket([{ id: 1501, vorname: 'Alex', nachname: 'Gleich', ...(geburt ? { geburt } : {}) }]), OPT); }
  catch (e) { text = e instanceof Error ? e.message : String(e); }
  gleich(`ID-Wechsel ${art}: Stopp, Zustand und Spur unverändert`, [!!text, JSON.stringify(d) === vor, d.schueler.length, spur(d)], [true, true, 1, ['u1001', 'Alex Gleich', true, true]]);
}

// 2. Alte und neue ID gleichzeitig: keine Doppelperson.
for (const art of ['voll', 'fehlt', 'widerspruch'] as const) {
  const d = welt();
  const geburt = art === 'voll' ? '2008-01-11' : art === 'fehlt' ? undefined : '2011-12-12';
  const vor = JSON.stringify(d);
  let text = '';
  try {
    uebernehmen(d, paket([
      { id: 1001, vorname: 'Alex', nachname: 'Gleich', geburt: '2008-01-11' },
      { id: 1501, vorname: 'Alex', nachname: 'Gleich', ...(geburt ? { geburt } : {}) }
    ]), OPT);
  } catch (e) { text = e instanceof Error ? e.message : String(e); }
  gleich(`alte und neue ID ${art}: Stopp ohne Doppelperson`, [!!text, JSON.stringify(d) === vor, d.schueler.length], [true, true, 1]);
}

// 3. Zwei neue IDs 1501/1502 mit gleichen Merkmalen -> Stopp.
for (const art of ['fehlt', 'widerspruch'] as const) {
  const d = welt();
  const geburt = art === 'fehlt' ? undefined : '2011-12-12';
  const vor = JSON.stringify(d);
  let text = '';
  try {
    uebernehmen(d, paket([
      { id: 1501, vorname: 'Alex', nachname: 'Gleich', ...(geburt ? { geburt } : {}) },
      { id: 1502, vorname: 'Alex', nachname: 'Gleich', ...(geburt ? { geburt } : {}) }
    ]), OPT);
  } catch (e) { text = e instanceof Error ? e.message : String(e); }
  gleich(`zwei neue IDs ${art}: Stopp`, [!!text, JSON.stringify(d) === vor, d.schueler.length], [true, true, 1]);
}

// 4. Kurzabgleich und Schulwechsel mit Zustimmung umgehen die Identitätsprüfung nicht.
{
  const d = welt();
  const vor = JSON.stringify(d);
  let text = '';
  try { uebernehmen(d, { ...paket([{ id: 1501, vorname: 'Alex', nachname: 'Gleich' }]), klassenbuchAb: '2026-10-01' } as Paket, OPT); }
  catch (e) { text = e instanceof Error ? e.message : String(e); }
  gleich('Kurzabgleich mit neuer ID ohne Geburtstag: Stopp', [!!text, JSON.stringify(d) === vor], [true, true]);

  const d2 = welt();
  const vor2 = JSON.stringify(d2);
  let text2 = '';
  try { geprueftUebernehmen(d2, paket([{ id: 1501, vorname: 'Alex', nachname: 'Gleich' }]), { ...OPT, schule: 'andere-schule' }, () => true); }
  catch (e) { text2 = e instanceof Error ? e.message : String(e); }
  gleich('Schulwechsel mit Zustimmung bestätigt keine Identität', [!!text2, JSON.stringify(d2) === vor2], [true, true]);
}

// 5. Eindeutig neue Person funktioniert weiter.
{
  const d = welt();
  uebernehmen(d, paket([{ id: 2000, vorname: 'Nora', nachname: 'Neu', geburt: '2008-02-02' }]), OPT);
  gleich('eindeutig neue Person wird angelegt', [d.schueler.length, d.schueler.some((s) => s.untisId === 2000)], [2, true]);
}

// 6. Manuelle Entscheidungen: ID-Wechsel bestätigen, echte zweite Person, gleiche ID korrigieren, überspringen.
{
  const d = welt();
  const p = paket([{ id: 1501, vorname: 'Alex', nachname: 'Gleich', geburt: '2008-01-11' }]);
  const k = identitaetsKonflikte(d, p);
  gleich('Konflikt für ID-Wechsel erkannt', [k.length, k[0]?.art, k[0]?.lokalIds, k[0]?.untisId], [1, 'id_wechsel', ['u1001'], 1501]);
  const vor = JSON.stringify(d);
  let text = '';
  try { uebernehmen(d, p, OPT, [{ untisId: 1501, entscheidung: 'ueberspringen' }]); } catch (e) { text = e instanceof Error ? e.message : String(e); }
  gleich('Zeile überspringen beim WebUntis-Abgleich: keine Teilübernahme', [!!text, JSON.stringify(d) === vor], [true, true]);
  const entscheidung: IdentitaetsEntscheidung = { untisId: 1501, entscheidung: 'bestaetigen', felder: ['vorname', 'nachname', 'geburt'] };
  uebernehmen(d, p, OPT, [entscheidung]);
  gleich('ID-Wechsel bestätigt: lokale ID und Spur bleiben, neue Nummer gebunden', [d.schueler.length, d.schueler[0].id, d.schueler[0].untisId, spur(d)], [1, 'u1001', 1501, ['u1001', 'Alex Gleich', true, true]]);
}
{
  const d = welt();
  const p = paket([{ id: 1501, vorname: 'Alex', nachname: 'Gleich', geburt: '2008-01-11' }]);
  uebernehmen(d, p, OPT, [{ untisId: 1501, entscheidung: 'neu' }]);
  const alt = d.schueler.find((s) => s.id === 'u1001');
  const neu = d.schueler.find((s) => s.untisId === 1501);
  gleich('echte zweite Person angelegt: bestehende Spur bleibt, neue Person ohne Kopie', [
    d.schueler.length, alt?.untisId, alt?.id, neu?.id, neu?.vorname, spur(d), d.notizen.some((n) => n.schuelerId === neu?.id)
  ], [2, 1001, 'u1001', 'u1501', 'Alex', ['u1001', 'Alex Gleich', true, true], false]);
}
{
  const d = welt();
  const p = paket([{ id: 1001, vorname: 'Larissa', nachname: 'Gleich', geburt: '2008-05-06' }]);
  const k = identitaetsKonflikte(d, p);
  gleich('gleiche ID mit Widerspruch erkannt', [k.length, k[0]?.art, k[0]?.lokalIds], [1, 'widerspruch', ['u1001']]);
  const vor = JSON.stringify(d);
  let text = '';
  try { uebernehmen(d, p, OPT); } catch (e) { text = e instanceof Error ? e.message : String(e); }
  gleich('gleiche ID ohne Entscheidung stoppt', [!!text, JSON.stringify(d) === vor], [true, true]);
  uebernehmen(d, p, OPT, [{ untisId: 1001, entscheidung: 'bestaetigen', felder: ['vorname'] }]);
  const s = d.schueler.find((x) => x.id === 'u1001')!;
  gleich('nur bestätigter Vorname ändert sich, Geburtsdatum bleibt', [s.vorname, s.nachname, s.geburt, spur(d)], ['Larissa', 'Gleich', '2008-01-11', ['u1001', 'Larissa Gleich', true, true]]);
}

// 7. Einseitig fehlendes Geburtsdatum und Geburtsdatums-Korrektur: Automatik stoppt, Bestätigung ändert nur das gewählte Feld.
{
  const d = welt();
  const p = paket([{ id: 1001, vorname: 'Alexander', nachname: 'Gleich' }]);
  const k = identitaetsKonflikte(d, p);
  gleich('einseitig fehlender Geburtstag mit geändertem Vornamen wird als Konflikt angeboten', [k.length, k[0]?.art, k[0]?.lokalIds], [1, 'widerspruch', ['u1001']]);
  let text = '';
  try { uebernehmen(d, p, OPT); } catch (e) { text = e instanceof Error ? e.message : String(e); }
  gleich('ohne Entscheidung stoppt die einseitige Vornamensänderung', [!!text, d.schueler.find((s) => s.id === 'u1001')?.vorname], [true, 'Alex']);
  uebernehmen(d, p, OPT, [{ untisId: 1001, entscheidung: 'bestaetigen', felder: ['vorname'] }]);
  const s1 = d.schueler.find((s) => s.id === 'u1001')!;
  gleich('bestätigter Vorname ändert nur den Vornamen, Geburtstag und Spur bleiben', [s1.vorname, s1.geburt, spur(d)], ['Alexander', '2008-01-11', ['u1001', 'Alexander Gleich', true, true]]);
}
{
  const d = welt();
  const p = paket([{ id: 1001, vorname: 'Alex', nachname: 'Gleich', geburt: '2011-12-12' }]);
  uebernehmen(d, p, OPT, [{ untisId: 1001, entscheidung: 'bestaetigen', felder: ['geburt'] }]);
  const s1 = d.schueler.find((s) => s.id === 'u1001')!;
  gleich('bestätigte Geburtsdatums-Korrektur ändert nur das Geburtsdatum', [s1.geburt, s1.vorname, spur(d)], ['2011-12-12', 'Alex', ['u1001', 'Alex Gleich', true, true]]);
}

// 8. Fehlerhafte letzte Zeile erzeugt keinen Teilimport der gültigen ersten Zeile.
{
  const d = welt();
  const vor = JSON.stringify(d);
  let text = '';
  try {
    uebernehmen(d, paket([
      { id: 2000, vorname: 'Nora', nachname: 'Neu', geburt: '2008-02-02' },
      { id: 1501, vorname: 'Alex', nachname: 'Gleich', geburt: '2008-01-11' }
    ]), OPT);
  } catch (e) { text = e instanceof Error ? e.message : String(e); }
  gleich('fehlerhafte letzte Zeile: kein Teilimport der gültigen ersten Zeile', [!!text, JSON.stringify(d) === vor, d.schueler.some((s) => s.untisId === 2000), d.schueler.length], [true, true, false, 1]);
}

// 9. Umgekehrte Reihenfolge zweier neuer IDs mit gleichen Merkmalen stoppt ebenfalls vollständig.
{
  const d = welt();
  const vor = JSON.stringify(d);
  let text = '';
  try {
    uebernehmen(d, paket([
      { id: 1502, vorname: 'Alex', nachname: 'Gleich' },
      { id: 1501, vorname: 'Alex', nachname: 'Gleich' }
    ]), OPT);
  } catch (e) { text = e instanceof Error ? e.message : String(e); }
  gleich('zwei neue IDs in umgekehrter Reihenfolge: Stopp ohne Änderung', [!!text, JSON.stringify(d) === vor, d.schueler.length], [true, true, 1]);
}

console.log(`QA 2E Identität: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
