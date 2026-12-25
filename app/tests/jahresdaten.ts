// EF12: Ganzjahresdaten zum Messen der Geschwindigkeit (ca. 10× die Fantasieklassen).
// Grundlage sind die Fantasieklassen (erfunden, keine echten Schülerdaten). Sie werden verdoppelt (zweiter Satz Klassen)
// und über vier Vierteljahre nach hinten fortgeschrieben (Mitarbeit, Fehlzeiten, Verspätungen, Leistungen, Lernstoff).
// So entsteht ungefähr ein volles Schuljahr einer Lehrkraft mit vielen Klassen.
// Aufruf: node --experimental-strip-types tests/jahresdaten.ts <ausgabe.json>
import { writeFileSync } from 'node:fs';
import { fantasieDaten } from './fantasie.ts';
import type { Daten, Kurs } from '../src/lib/typen.ts';

const JAHRE = Number(process.env.LEO_JAHRE ?? 1); // LEO_JAHRE=5: mehrere Jahrgänge in laufenden Klassen (Y2)
const VIERTEL = 4 * JAHRE; // Vierteljahre (je 91 Tage) nach hinten
const SAETZE = 2; // Klassensätze

function verschiebe(iso: string, tage: number): string {
  if (!iso) return iso;
  const d = new Date(iso.length === 10 ? iso + 'T12:00:00Z' : iso);
  d.setUTCDate(d.getUTCDate() - tage);
  return iso.length === 10 ? d.toISOString().slice(0, 10) : d.toISOString();
}

export function jahresDaten(): Daten {
  const basis = fantasieDaten();
  const d: Daten = { ...basis, schueler: [], kurse: [], mitarbeit: [], fehlzeiten: [], verspaetungen: [], notizen: [], stundenplan: [] };
  for (let s = 0; s < SAETZE; s++) {
    const nach = (id: string) => (s === 0 ? id : `${id}-s${s}`);
    for (const x of basis.schueler) d.schueler.push({ ...x, id: nach(x.id), klasse: s ? `${x.klasse}${s === 1 ? 'B' : s}` : x.klasse });
    for (const k of basis.kurse) {
      const neu: Kurs = structuredClone(k);
      neu.id = nach(k.id);
      neu.name = s ? `${k.name} (${s + 1})` : k.name;
      neu.klasse = s ? `${k.klasse}B` : k.klasse;
      neu.schueler = k.schueler.map(nach);
      neu.leistungen = [];
      neu.zellen = {};
      neu.lernstoff = {};
      for (let v = 0; v < VIERTEL; v++) {
        const tage = v * 91;
        const lid = (id: string) => (v === 0 ? id : `${id}-v${v}`);
        for (const l of k.leistungen) {
          if (v > 0 && l.art === 'Monatsnote') continue; // Monatsnoten gibt es nur je Monat einmal
          neu.leistungen.push({ ...l, id: lid(nach(l.id)).replace(k.id, neu.id), name: v ? `${l.name} (${['', 'Sommer', 'Frühjahr', 'Winter'][v % 4] || 'Herbst'})` : l.name, datum: l.datum ? verschiebe(l.datum, tage) : l.datum });
        }
        for (const [z, wert] of Object.entries(k.zellen)) {
          const [l, sid] = z.split(':');
          if (v > 0 && /-m\d{4}-\d{2}$/.test(l)) continue;
          neu.zellen[`${lid(nach(l)).replace(k.id, neu.id)}:${nach(sid)}`] = { ...wert };
        }
        // Lernstoff je Unterrichtstag im Vierteljahr (so füllt sich die Planung über ein Jahr)
        for (let t = 0; t < 91; t += 2) {
          const tag = verschiebe('2026-11-27', tage + t);
          neu.lernstoff[tag] = { text: `Thema ${v}-${t}`, hausaufgabe: t % 6 === 0 ? 'Aufgabe S. ' + t : '', stand: '' };
        }
      }
      d.kurse.push(neu);
    }
    for (let v = 0; v < VIERTEL; v++) {
      const tage = v * 91;
      const id = (x: string) => `${x}-s${s}v${v}`;
      for (const m of basis.mitarbeit) d.mitarbeit.push({ ...m, id: id(m.id), kursId: nach(m.kursId), schuelerId: nach(m.schuelerId), zeit: verschiebe(m.zeit, tage) });
      for (const f of basis.fehlzeiten) d.fehlzeiten.push({ ...f, id: id(f.id), kursId: nach(f.kursId), schuelerId: nach(f.schuelerId), datum: verschiebe(f.datum, tage) });
      for (const x of basis.verspaetungen) d.verspaetungen.push({ ...x, id: id(x.id), kursId: nach(x.kursId), schuelerId: nach(x.schuelerId), datum: verschiebe(x.datum, tage) });
      for (const n of basis.notizen) d.notizen.push({ ...n, id: id(n.id), schuelerId: nach(n.schuelerId), datum: verschiebe(n.datum, tage) });
    }
    for (const st of basis.stundenplan) if (s === 0) d.stundenplan.push(st);
  }
  // Zweiter Satz liegt im Stundenplan nachmittags, damit Heute und Woche auch voll sind
  for (const st of basis.stundenplan) d.stundenplan.push({ ...st, kursId: `${st.kursId}-s1`, beginn: '15:15', ende: '16:45' });
  return d;
}

if (process.argv[2]) {
  const d = jahresDaten();
  writeFileSync(process.argv[2], JSON.stringify(d));
  console.log(`Ganzjahresdaten: ${d.schueler.length} Schüler, ${d.kurse.length} Klassen, ${d.mitarbeit.length} Mitarbeit, ${d.fehlzeiten.length} Fehlzeiten, ${d.kurse.reduce((n, k) => n + k.leistungen.length, 0)} Leistungen`);
}
