import type { LeitungKlasse, Klassenzeiten } from './typen.ts';
import { berechneZugehoerigkeit } from './zugehoerigkeit.ts';
import { abrufMerken } from './stichtag.ts';

export const zeitId = (schule: string, k: LeitungKlasse) =>
  JSON.stringify([schule.trim().toLowerCase(), k.klasseId, k.von, k.bis]);

export function dabei(k: LeitungKlasse, id: number, tag: string) {
  return !k.auswertung || !!k.auswertung.zeiten[id]?.some(z => z.von <= tag && tag <= z.bis);
}

export function voraussetzung(k: LeitungKlasse) {
  if (!Array.isArray(k.fehl) || !Array.isArray(k.versp)) return 'Bitte Fehlzeiten und Verspätungen vollständig abgleichen.';
  if (!k.klasseId || !k.von || !k.bis || k.liste !== 'export' || !k.schueler.length)
    return 'Bitte zuerst die vollständige Klassenliste einlesen.';
  const ids = k.schueler.map(s => s.untisId);
  if (new Set(ids).size !== ids.length || ids.some(id => !Number.isSafeInteger(id) || id <= 0))
    return 'Für jede Person wird eine eindeutige WebUntis-ID benötigt.';
  if (k.teilstand || k.planFehlt || !k.basis?.length || k.basis.some(b => !b.ende) ||
      k.basis.reduce((n,b) => n+b.stunden,0) !== k.gehalten)
    return 'Bitte WebUntis vollständig abgleichen. Für die Berechnung fehlen Unterrichtszeiten oder ein vollständiger Plan.';
  return '';
}

// Bestätigung gilt für die sichtbare Klasse und gemeinsamen Unterricht im Halbjahr.
// Zeitpunkt des Abrufs deckelt die Auswertung auch bei längerem Offlinebetrieb.
export function klassenstand(k: LeitungKlasse, zeiten: Klassenzeiten | undefined, abruf: string, alle = k.schueler): LeitungKlasse {
  const tag = Number.isFinite(Date.parse(abruf))
    ? new Date(abruf).toLocaleDateString('sv-SE',{timeZone:'Europe/Berlin'}) : '';
  abrufMerken(k, abruf);
  // R-01: auch ohne Bestätigung der Zeiträume zählen nur abgeschlossene Berliner Tage.
  if (!zeiten) {
    if (!tag || !k.basis?.length) return k;
    const basis = k.basis.filter((b) => b.datum < tag);
    const fehl = k.fehl.filter((f) => f.datum < tag);
    const versp = k.versp.filter((v) => v.datum < tag);
    if (basis.length === k.basis.length && fehl.length === k.fehl.length && versp.length === k.versp.length) return k;
    return { ...k, basis, fehl, versp, gehalten: basis.reduce((n, b) => n + b.stunden, 0), abruf };
  }
  const ids = new Set(k.schueler.map(s=>s.untisId));
  const sperre = (grund: string): LeitungKlasse => ({...k, teilstand:true, abruf,
    auswertung:{zeiten,bis:'',soll:{},gesperrt:[...ids],hinweise:[grund]}});
  const grund = voraussetzung(k);
  if (grund) return sperre(grund);
  if (!tag || tag <= k.von) return sperre('Noch kein abgeschlossener Unterrichtstag im Halbjahr.');
  if (Object.keys(zeiten).length !== ids.size || [...ids].some(id=>!Array.isArray(zeiten[id]) || !zeiten[id].length))
    return sperre('Die Klassenliste hat sich geändert. Bitte die Zeiträume erneut prüfen.');
  const bekannte = new Set(alle.map(s=>s.untisId));
  if ([...k.fehl,...k.versp].some(f=>!f.untisId || !bekannte.has(f.untisId)))
    return sperre('Einträge ohne eindeutige Person. Bitte die Klassenliste und den Abgleich prüfen.');
  if ([...ids].some(id=>zeiten[id].some(z=>!z || z.von < k.von || z.bis > k.bis)))
    return sperre('Bitte die Zeiträume innerhalb des Halbjahres bestätigen.');
  const basis = k.basis!.filter(b=>b.datum < tag);
  if (basis.some(b=>b.datum < k.von || b.datum > k.bis) || k.basis!.some(b=>b.datum > tag))
    return sperre('Der Klassenplan passt nicht zum Halbjahr oder zum Abrufdatum.');
  const fehl = k.fehl.filter(f=>ids.has(f.untisId) && f.datum < tag);
  const versp = k.versp.filter(v=>ids.has(v.untisId) && v.datum < tag);
  const personen = [...ids].map(untisId=>({id:String(untisId),untisId}));
  const r = berechneZugehoerigkeit({
    klasse:{id:String(k.klasseId)}, personen,
    intervalle:personen.flatMap(({id})=>zeiten[id].map(z=>({von:z.von,bis:z.bis,personId:id}))),
    bloecke:basis.map(b=>({...b,ende:b.ende!,teilnehmer:personen.map(p=>p.id)})),
    fehlzeiten:fehl,verspaetungen:versp,heute:tag,fenster:{von:k.von,bis:k.bis},
    erfassung:'vollstaendig',blockbasis:'vollstaendig'
  });
  const soll: Record<string,number> = {};
  const gesperrt: number[] = [];
  for (const p of r.personen) {
    soll[p.personId] = p.personenstunden;
    if (p.status === 'unklar') gesperrt.push(Number(p.personId));
  }
  const hinweise = [...new Set(r.datenprobleme.map(x=>{
    const s = k.schueler.find(s=>String(s.untisId)===x.personId);
    return [s && s.vorname+' '+s.nachname,x.datum?.split('-').reverse().join('.'),x.text].filter(Boolean).join(' · ');
  }))];
  if (r.bereinigt.dublettenBloecke || r.bereinigt.dublettenFehlzeiten)
    return sperre('Doppelte Termine oder Fehlzeiten. Bitte den WebUntis-Stand prüfen.');
  const kommende = [...k.basis!.filter(b=>b.datum === tag), ...(k.kommende ?? [])];
  return {...k,basis,fehl,versp,kommende,gehalten:basis.reduce((n,b)=>n+b.stunden,0),abruf,
    auswertung:{zeiten,bis:r.fenster.wirksam?.bis ?? '',soll,gesperrt,hinweise}};
}
