import { fehlzeitmuster } from './fehlzeitmuster.ts';
import { fehlmuster } from './klassenleitung.ts';
import type { LeitungKlasse } from './typen.ts';

const berlin = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' });
const tag = (iso:string) => Date.parse(iso + 'T00:00:00Z') / 86400000;
const iso = (nr:number) => new Date(nr * 86400000).toISOString().slice(0,10);
const norm = (fach:string) => fach.trim().toLocaleLowerCase('de');
const slot = (b:{datum:string; beginn:string}) => b.datum + '/' + b.beginn;

export function fachliste(k: LeitungKlasse) {
  const faecher = new Map<string,string>();
  for (const b of k.basis ?? []) if (b.fach.trim()) faecher.set(norm(b.fach), b.fach.trim());
  return [...faecher.values()].sort((a,b) => a.localeCompare(b,'de'));
}

// Zeitfenster enden immer vor dem Abrufstag. In Berlin bleibt auch kurz nach Mitternacht
// derselbe Schultag maßgeblich, unabhängig von der Zeitzone des Geräts.
export function fehlzeitenansicht(k: LeitungKlasse, abgerufen: string, person: number | undefined,
  wochen: number, fach = '', jetzt = new Date()) {
  const stand = new Date(abgerufen);
  if (!Number.isFinite(stand.getTime()) || ![0,4,8,12].includes(wochen)) return null;
  const heute = berlin.format(jetzt);
  const abgerufenAm = berlin.format(stand);
  const ende = Math.min(tag(heute)-1,tag(abgerufenAm)-1,tag(k.bis));
  const anfang = Math.max(tag(k.von), wochen ? ende - wochen*7 + 1 : tag(k.von));
  if (!Number.isFinite(anfang) || !Number.isFinite(ende) || anfang > ende || ende-anfang > 366) return null;
  const von = iso(anfang), bis = iso(ende);
  const analyse = fehlzeitmuster(k,{von,bis},{heute,abgerufenAm,fach});
  if (!analyse) return null;
  const werte = person === undefined ? analyse.klasse : analyse.personen.find(p => p.untisId === person);
  if (!werte) return null;
  const karten = [
    { titel: 'Am Tagesanfang', wert: werte.tagesanfang },
    { titel: 'Isolierte Fehlstunden', wert: werte.isoliert },
    { titel: 'Am Tagesende', wert: werte.tagesende }
  ];
  // Erst nach der Bestimmung der Tagesgrenzen nach Fach filtern. Die vollständige
  // Klassenbasis wird für die Prüfung und für die Berechnung oben unverändert benötigt.
  const basis = (k.basis ?? []).filter(b => b.datum >= von && b.datum <= bis && (!fach || norm(b.fach) === norm(fach)));
  const plaetze = new Set(basis.map(slot));
  const fehl = k.fehl.filter(f => plaetze.has(slot(f)));
  const gehalten = basis.reduce((n,b) => n+b.stunden,0);
  const raster = werte.isoliert.jetzt.status === 'unbekannt' ? null :
    fehlmuster({...k, basis, fehl, gehalten},abgerufen,person);
  // Siebentagesgruppen vom Ende her zählen. Unterrichtsfreie Wochen als Lücke zeigen.
  const anzahl = Math.ceil((ende-anfang+1)/7);
  const verlauf = Array.from({length:anzahl},(_,i) => {
    const letzter = ende - (anzahl-1-i)*7;
    return { von:iso(Math.max(anfang,letzter-6)), bis:iso(letzter), fehl:0, soll:0 };
  });
  for (const z of raster?.zeilen ?? []) for (const feld of z.felder) for (const t of feld?.termine ?? []) {
    const w = verlauf[anzahl-1-Math.floor((ende-tag(t.datum))/7)];
    w.fehl += t.fehl;
    w.soll += t.soll;
  }
  return { von, bis, vorher:analyse.zeitraum.vorher, karten, raster, verlauf, team:person === undefined };
}
