import { fehlmuster, zahlen } from './klassenleitung.ts';
import { dabei } from './klassenzeiten.ts';
import { MINDEST_NENNER, MINDEST_TAGE } from './fehlzeitmuster.ts';
import type { LeitungKlasse } from './typen.ts';

type Zeitraum = { von:string; bis:string };
type Wert = { fehl:number; soll:number; quote:number };
const gruppe = (id:string, titel:string) => ({id,titel,ids:new Set<number>()});
export const prozent = (q:number) => (q*100).toLocaleString('de-DE',{maximumFractionDigits:1})+' %';
export const unterschied = (punkte:number) => punkte.toLocaleString('de-DE',{signDisplay:'exceptZero',maximumFractionDigits:1})+' Prozentpunkte';

const doppeltSchluessel = (f:{untisId:number; datum:string; beginn:string}) => `${f.untisId}|${f.datum}|${f.beginn}`;

/** CL-07: sagt, woran die Verteilung scheitert, statt drei Bedingungen auf einmal zu nennen. */
export function vergleichHindernis(k:LeitungKlasse): string {
  const ohne = 'Verteilung und Zeitvergleich fehlen: ';
  if (k.planFehlt || !k.basis?.length) return ohne + 'Für diese Klasse liegt kein vollständiger Stundenplan vor.';
  if (k.schueler.some(s=>!Number.isSafeInteger(s.untisId) || s.untisId<=0)) return ohne + 'Die Klassenliste ist nicht vollständig mit WebUntis verknüpft.';
  const name = (id:number) => { const s = k.schueler.find(x=>x.untisId===id); return s ? `${s.vorname} ${s.nachname}` : 'einer Person außerhalb der Liste'; };
  const stelle = (f:{untisId:number; datum:string; beginn:string}) => `${name(f.untisId)} am ${f.datum.split('-').reverse().join('.')} um ${f.beginn}`;
  const gesehen = new Set<string>();
  for (const f of k.fehl) {
    if (gesehen.has(doppeltSchluessel(f))) return ohne + `Eine Fehlzeit steht doppelt da (${stelle(f)}). Bitte in WebUntis prüfen und neu abgleichen.`;
    gesehen.add(doppeltSchluessel(f));
  }
  const nachZeit = new Map(k.basis.map(b=>[`${b.datum}/${b.beginn}`, b]));
  const schief = k.fehl.find(f=>nachZeit.get(`${f.datum}/${f.beginn}`)?.stunden !== f.stunden);
  if (schief) return ohne + `Eine Fehlzeit passt nicht zum Stundenplan (${stelle(schief)}).`;
  return ohne + 'Stundenplan und Fehlzeiten reichen für einen Vergleich noch nicht aus.';
}

// Alle vergleichen dieselben Wochen der Klasse. Wer zwischenzeitlich eingetreten
// ist, erhält keine Ersatzwochen aus einem anderen Zeitraum.
export function klassenvergleich(k:LeitungKlasse, abruf:string, liste=zahlen(k)) {
  if (k.planFehlt || !k.basis?.length || k.schueler.some(s=>!Number.isSafeInteger(s.untisId) || s.untisId<=0)) return null;
  // Dublette (auch identische Kopie), Teilstunde oder unklare Basis: kein stiller Zahlenwert im Vergleich (R-02/R-03)
  if (new Set(k.fehl.map(doppeltSchluessel)).size !== k.fehl.length) return null;
  const nachZeit = new Map(k.basis.map(b=>[`${b.datum}/${b.beginn}`, b]));
  if (k.basis.some(b=>!(Number.isInteger(b.stunden) && b.stunden>0))) return null;
  if (k.fehl.some(f=>nachZeit.get(`${f.datum}/${f.beginn}`)?.stunden !== f.stunden)) return null;
  const muster = fehlmuster(k,abruf);
  if (!muster) return null;
  const fenster = muster.vergleich;
  const anteile = [gruppe('bis10','Unter 10 %'),gruppe('10bis20','10 bis unter 20 %'),
    gruppe('20bis30','20 bis unter 30 %'),gruppe('30','Ab 30 %')];
  const verlauf = [gruppe('anstieg','Gestiegen'),gruppe('gleich','Gleich geblieben'),gruppe('rueckgang','Gesunken')];
  const werte = new Map<number,{davor:Wert; zuletzt:Wert; punkte:number}>();
  let anzahl = 0;
  const basis = k.basis;
  function wert(id:number, zeit:Zeitraum): Wert | null {
    const imZeitraum = (datum:string) => datum >= zeit.von && datum <= zeit.bis && dabei(k,id,datum);
    const tage = new Set<string>();
    let soll = 0, fehl = 0;
    for (const b of basis) if (imZeitraum(b.datum)) {
      soll += b.stunden;
      tage.add(b.datum);
    }
    if (soll < MINDEST_NENNER || tage.size < MINDEST_TAGE) return null;
    for (const f of k.fehl) if (f.untisId===id && imZeitraum(f.datum)) fehl += f.stunden;
    return {fehl,soll,quote:fehl/soll};
  }
  for (const z of liste) {
    const id = z.s.untisId;
    if (k.auswertung && !k.auswertung.soll[id]) continue;
    anzahl++;
    const q = z.quote ?? 0;
    anteile[q < .1 ? 0 : q < .2 ? 1 : q < .3 ? 2 : 3].ids.add(id);
    if (!fenster) continue;
    const davor = wert(id,fenster.davor), zuletzt = wert(id,fenster.zuletzt);
    if (!davor || !zuletzt) continue;
    // Dieselbe Genauigkeit wie bei den beiden sichtbaren Prozentwerten.
    const punkte = (Math.round(zuletzt.fehl*1000/zuletzt.soll)-Math.round(davor.fehl*1000/davor.soll))/10;
    werte.set(id,{davor,zuletzt,punkte});
    verlauf[punkte>0 ? 0 : punkte<0 ? 2 : 1].ids.add(id);
  }
  return {anteile,verlauf,werte,anzahl,gesamt:liste.length,fenster,wochen:muster.wochen};
}
export type Klassenvergleich = NonNullable<ReturnType<typeof klassenvergleich>>;
