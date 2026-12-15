import { klasseNorm, fehlmuster } from './klassenleitung.ts';
import { dabei } from './klassenzeiten.ts';
import type { FreieZeit, Kurs, LeitungKlasse, Termin } from './typen.ts';

const tag = (s:string) => Date.parse(s+'T00:00:00Z') / 86400000;
const gueltig = (s:string) => Number.isInteger(tag(s)) && new Date(tag(s)*86400000).toISOString().slice(0,10) === s;
export const datum = (s:string) => s.split('-').reverse().join('.');

// Nur zugeordnete Termine, keine Suche in Freitext, keine Noten oder Kalendertexte.
export function prueftage(k:LeitungKlasse, kurse:Kurs[], termine:Termin[]) {
  const passend = kurse.filter(c=>!c.test && !c.archiviert && (c.untis?.klasseId
    ? k.klasseId>0 && (c.untis.klasseId===k.klasseId || c.untis.klassen?.includes(k.klasseId))
    : !!klasseNorm(k.name) && klasseNorm(c.klasse)===klasseNorm(k.name)));
  const ids = new Set(passend.map(c=>c.id));
  const daten = new Set<string>();
  for (const c of passend) for (const l of c.leistungen) {
    if (l.gruppe==='klausuren' && l.datum && gueltig(l.datum)) daten.add(l.datum);
  }
  for (const t of termine) {
    if (t.art==='pruefung' && !t.ausgeblendet && (!t.bis || t.bis===t.datum) &&
        t.kursIds?.some(id=>ids.has(id)) && gueltig(t.datum)) daten.add(t.datum);
  }
  return daten;
}

type Ereignis = { von:string; bis:string; tage:number; fehl:number; soll:number; bezug:string[] };
function gruppe(id:string,titel:string) {
  return {id,titel,ereignisse:new Map<number,Ereignis[]>(),gelegenheiten:0,fehl:0,soll:0};
}
type Gruppe = ReturnType<typeof gruppe>;
function eintragen(g:Gruppe,id:number,e:Ereignis) {
  const liste = g.ereignisse.get(id) ?? [];
  liste.push(e);
  g.ereignisse.set(id,liste);
}

export function fehltermine(k:LeitungKlasse, abruf:string, frei:FreieZeit[], pruefungen:Set<string>, person?:number) {
  if (k.planFehlt || !k.basis?.length || !Number.isFinite(Date.parse(abruf)) ||
      !fehlmuster(k,abruf,person)) return null;
  const stand = new Date(abruf).toLocaleDateString('sv-SE',{timeZone:'Europe/Berlin'});
  const ferien = frei.filter(f=>gueltig(f.von) && gueltig(f.bis) && f.von<=f.bis && /ferien/i.test(f.name));
  const imZeitraum = (s:string) => s>=k.von && s<=k.bis && s<stand;
  const plan = new Map<string,number>();
  for (const b of k.basis) if (imZeitraum(b.datum)) plan.set(b.datum,(plan.get(b.datum)??0)+b.stunden);
  const tage = [...plan.keys()].sort();
  if (!tage.length) return null;
  const serie = gruppe('serien','Ganze Fehltage in Folge');
  const rand = gruppe('ferienrand','Vor oder nach Ferien');
  const am = gruppe('prueftag','Am Klausur- oder Prüfungstag');
  const um = gruppe('pruefrand','Vor oder nach einer Prüfung');
  const bezuege = new Map<string,Map<Gruppe,Map<string,string>>>();
  function markieren(d:string|undefined,g:Gruppe,text:string,termin=d) {
    if (!d || !termin) return;
    const zuordnung = bezuege.get(d) ?? new Map<Gruppe,Map<string,string>>();
    const liste = zuordnung.get(g) ?? new Map<string,string>();
    liste.set(text,termin);
    zuordnung.set(g,liste);
    bezuege.set(d,zuordnung);
  }
  const nah = (a:string,b:string) => tag(b)-tag(a)<=3 &&
    !ferien.some(f=>f.von<=b && f.bis>=a);
  function durchgehend(id:number,a:string,b:string) {
    return !k.auswertung || k.auswertung.zeiten[id]?.some(z=>z.von<=a && z.bis>=b);
  }
  let widerspruch = false;
  for (const f of ferien) {
    // Ferien mit tatsächlichem Unterricht im Plan sind keine sichere Bezugsgröße.
    if (tage.some(d=>d>=f.von && d<=f.bis)) { widerspruch=true; continue; }
    const vor = tage.filter(d=>d<f.von).at(-1);
    const nach = tage.find(d=>d>f.bis);
    if (vor && f.von<=stand && tag(f.von)-tag(vor)<=7) markieren(vor,rand,'Vor den '+f.name);
    if (nach && tag(nach)-tag(f.bis)<=7) markieren(nach,rand,'Nach den '+f.name);
  }
  for (const [i,d] of tage.entries()) if (pruefungen.has(d)) {
    markieren(d,am,'Prüfungstag');
    const vor=tage[i-1], nach=tage[i+1];
    if (vor && nah(vor,d)) markieren(vor,um,'Vor der Prüfung am '+datum(d),d);
    if (nach && nah(d,nach)) markieren(nach,um,'Nach der Prüfung am '+datum(d),d);
  }
  const fehlt = new Map<string,number>();
  for (const f of k.fehl) {
    const key = f.untisId+'/'+f.datum;
    fehlt.set(key,(fehlt.get(key)??0)+f.stunden);
  }
  for (const {untisId:id} of k.schueler) {
    if (person!==undefined && person!==id) continue;
    if (!Number.isSafeInteger(id) || id<=0) return null;
    let lauf:Ereignis|undefined;
    function beenden() {
      if (lauf && lauf.tage>=2) eintragen(serie,id,lauf);
      lauf=undefined;
    }
    for (const d of tage) {
      if (!dabei(k,id,d)) { beenden(); continue; }
      const soll=plan.get(d)!, fehl=fehlt.get(id+'/'+d)??0;
      for (const [g,zuordnung] of bezuege.get(d) ?? []) {
        const bezug:string[] = [];
        for (const [label,termin] of zuordnung) if (durchgehend(id,d<termin?d:termin,d<termin?termin:d)) bezug.push(label);
        if (!bezug.length) continue;
        g.gelegenheiten++;
        g.soll+=soll;
        g.fehl+=fehl;
        if (fehl) eintragen(g,id,{von:d,bis:d,tage:1,fehl,soll,bezug});
      }
      if (fehl!==soll) { beenden(); continue; }
      if (lauf && (!nah(lauf.bis,d) || !durchgehend(id,lauf.bis,d))) beenden();
      if (!lauf) lauf={von:d,bis:d,tage:0,fehl:0,soll:0,bezug:[]};
      lauf.bis=d;
      lauf.tage++;
      lauf.fehl+=fehl;
      lauf.soll+=soll;
    }
    beenden();
  }
  return {gruppen:[serie,rand,am,um],widerspruch,bis:tage[tage.length-1]};
}
export type Fehltermine = NonNullable<ReturnType<typeof fehltermine>>;
