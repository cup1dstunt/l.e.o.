// QA 2B: unabhängiges Referenzmodell für die 500-Personen-Schulwelt.
// Es berechnet Personen, Kurslisten, Geburtsdaten, Noten und Fehlzeiten aus der Fixture,
// nicht aus den geprüften Importfunktionen.
import {
  type Schule, type Halbjahr, type Stunde, type BuchZeile,
  eigeneRosterIds, eigeneSchueler, personenInKlasse, KLASSEN_LISTE, alterAm, FACH_ENGLISCH, FACH_MATHE
} from './welt.mts';

export interface ReferenzOption {
  lokal?: { kursId: string; zelle: string; wert: number; notizId: string };
}

export interface ReferenzAbweichung { bereich: string; soll: unknown; ist: unknown; }

const eigeneKursKeys = (hj: Halbjahr) => hj.eigeneKlassen.flatMap((id) => [`${id}-${FACH_ENGLISCH}`, `${id}-${FACH_MATHE}`]).sort();

function minuten(n: number) { return Math.floor(n / 100) * 60 + (n % 100); }
function zeit(min: number) { return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`; }
function einheiten(start: number, ende: number) { return Math.max(1, Math.round((minuten(ende) - minuten(start)) / 45)); }

export function erwarteteBuchDaten(schule: Schule, hj: Halbjahr, plan: Stunde[], buch: BuchZeile[], clock: string) {
  const bis = clock.slice(0, 10);
  const fehl: string[] = [];
  const versp: string[] = [];
  for (const z of buch) {
    if (z.datum > bis) continue;
    const person = schule.personen.find((p) => p.id === Number(z.studentId));
    if (!person) continue; // Key-Zeilen sind in der erzeugten Welt nicht enthalten
    const klName = person.klasseHj[hj.index] ?? '';
    const klasse = KLASSEN_LISTE.find((k) => k.name === klName);
    if (!klasse || !hj.eigeneKlassen.includes(klasse.id)) continue;
    const st = plan.find((s) => s.klasseId === klasse.id && s.datum === z.datum && s.beginn === z.beginn && !s.code);
    if (!st) continue;
    const key = `${klasse.id}-${st.fachId}`;
    if (z.art === 'verspaetung') {
      const min = z.minuten ?? 0;
      versp.push([person.id, z.datum, zeit(minuten(st.beginn) + min), min, key].join('|'));
    } else {
      const status = z.art === 'offen' ? 'offen' : z.art;
      fehl.push([person.id, z.datum, zeit(minuten(st.beginn)), einheiten(st.beginn, st.ende), status, key].join('|'));
    }
  }
  return { fehl: fehl.sort(), versp: versp.sort() };
}

export function pruefeReferenz(
  d: any, schule: Schule, hj: Halbjahr, plan: Stunde[], buch: BuchZeile[], clock: string, opt: ReferenzOption = {}
): ReferenzAbweichung[] {
  const abw: ReferenzAbweichung[] = [];
  const sollIds = eigeneRosterIds(schule, hj);
  const eigene = eigeneSchueler(schule, hj);
  const dPersonen = d.schueler.filter((s: any) => s.untisId !== undefined);
  const dIds = dPersonen.map((s: any) => s.untisId).sort((a: number, b: number) => a - b);
  if (JSON.stringify(dIds) !== JSON.stringify(sollIds)) abw.push({ bereich: 'personen.ids', soll: sollIds, ist: dIds });
  const namenSoll = eigene.map((p) => `${p.id}|${p.vorname}|${p.nachname}|${p.geburt}`).sort();
  const namenIst = dPersonen.map((s: any) => `${s.untisId}|${s.vorname}|${s.nachname}|${s.geburt}`).sort();
  if (JSON.stringify(namenIst) !== JSON.stringify(namenSoll)) abw.push({ bereich: 'personen.stammdaten', soll: namenSoll.slice(0, 6), ist: namenIst.slice(0, 6) });

  const kurse = d.kurse.filter((k: any) => k.untis);
  const istKeys = kurse.map((k: any) => `${k.untis.klasseId}-${k.untis.fachId}`).sort();
  const sollKeys = eigeneKursKeys(hj);
  if (JSON.stringify(istKeys) !== JSON.stringify(sollKeys)) abw.push({ bereich: 'kurse.keys', soll: sollKeys, ist: istKeys });
  for (const k of kurse) {
    const key = `${k.untis.klasseId}-${k.untis.fachId}`;
    const soll = personenInKlasse(schule, k.untis.klasseId, hj.index).map((x) => x.id).sort((a, b) => a - b);
    const ist = k.schueler.map((id: string) => d.schueler.find((x: any) => x.id === id)?.untisId).filter((x: any) => x !== undefined).sort((a: number, b: number) => a - b);
    if (JSON.stringify(soll) !== JSON.stringify(ist)) abw.push({ bereich: `kurs.${key}.mitglieder`, soll, ist });
  }

  const stichtag = clock.slice(0, 10);
  const sollVoll = eigene.filter((p) => alterAm(p.geburt, stichtag) >= 18).length;
  const istVoll = dPersonen.filter((s: any) => alterAm(s.geburt, stichtag) >= 18).length;
  if (sollVoll !== istVoll) abw.push({ bereich: 'volljaehrigkeit', soll: sollVoll, ist: istVoll });

  const erwartet = erwarteteBuchDaten(schule, hj, plan, buch, clock);
  const istFehl = d.fehlzeiten.filter((f: any) => f.quelle === 'untis').map((f: any) => {
    const s = d.schueler.find((x: any) => x.id === f.schuelerId);
    const k = d.kurse.find((x: any) => x.id === f.kursId);
    return [s?.untisId, f.datum, f.beginn, f.stunden, f.status, k ? `${k.untis?.klasseId}-${k.untis?.fachId}` : ''].join('|');
  }).sort();
  if (JSON.stringify(istFehl) !== JSON.stringify(erwartet.fehl)) abw.push({ bereich: 'fehlzeiten', soll: erwartet.fehl.length, ist: istFehl.length, ...(erwartet.fehl.length !== istFehl.length ? { beispielSoll: erwartet.fehl.slice(0, 3), beispielIst: istFehl.slice(0, 3) } : {}) });
  const istVersp = d.verspaetungen.filter((v: any) => v.quelle === 'untis').map((v: any) => {
    const s = d.schueler.find((x: any) => x.id === v.schuelerId);
    const k = d.kurse.find((x: any) => x.id === v.kursId);
    return [s?.untisId, v.datum, v.ankunft, v.minuten, k ? `${k.untis?.klasseId}-${k.untis?.fachId}` : ''].join('|');
  }).sort();
  if (JSON.stringify(istVersp) !== JSON.stringify(erwartet.versp)) abw.push({ bereich: 'verspaetungen', soll: erwartet.versp.length, ist: istVersp.length });

  if (opt.lokal) {
    const k = d.kurse.find((x: any) => x.id === opt.lokal!.kursId);
    if (k?.zellen?.[opt.lokal.zelle]?.wert !== opt.lokal.wert) abw.push({ bereich: 'lokal.note', soll: opt.lokal.wert, ist: k?.zellen?.[opt.lokal.zelle]?.wert ?? null });
    if (!d.notizen.some((n: any) => n.id === opt.lokal!.notizId)) abw.push({ bereich: 'lokal.notiz', soll: true, ist: false });
  }
  return abw;
}

export function referenzNoteSetzen(d: any, schule: Schule, hj: Halbjahr, seq = 0) {
  const k = d.kurse.find((x: any) => x.untis);
  if (!k) throw new Error('Kein Kurs für lokale Note');
  const sid = k.schueler[0];
  const zelle = `${k.leistungen[0].id}:${sid}`;
  k.zellen[zelle] = { wert: 11 };
  const notizId = `ref-note-${seq}`;
  d.notizen.push({ id: notizId, schuelerId: sid, datum: '2026-11-25', text: 'Referenznotiz bleibt.' });
  return { kursId: k.id, zelle, wert: 11, notizId };
}