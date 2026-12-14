import type { ProjektGruppe } from './typen.ts';
import { spalten } from './kanban.ts';

const hex = (b: Uint8Array) => Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
const utf = new TextEncoder();
const hash = async (s:string) => hex(new Uint8Array(await crypto.subtle.digest('SHA-256',utf.encode(s))));

export async function vorbereiten(titel:string, g:ProjektGruppe, kn:(id:string)=>string) {
  const geheim = hex(crypto.getRandomValues(new Uint8Array(32)));
  const id = await hash(await hash(geheim));
  const karten = g.karten ?? [];
  const inhalt = { titel, name:g.name, thema:g.thema, karten:karten.map(k=>({
    titel:k.titel, termin:k.termin, material:k.material, wer:k.person && g.mitglieder.includes(k.person) ? kn(k.person) : ''
  })) };
  const daten = utf.encode(JSON.stringify(inhalt));
  if (!karten.length || karten.length>150 || daten.length>44000) throw Error('Board leer oder zu groß. Bitte die Offline-Kopie nutzen.');
  const link = {id,geheim,bis:0,karten:karten.map(({id,version})=>({id,version}))};
  const status = karten.map(k=>spalten.indexOf(k.status));
  const key = await crypto.subtle.importKey('raw',Uint8Array.from(geheim.match(/../g)!,x=>parseInt(x,16)),'AES-GCM',false,['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const bytes = await crypto.subtle.encrypt({name:'AES-GCM',iv},key,daten);
  const paket = btoa(String.fromCharCode(...iv,...new Uint8Array(bytes)));
  return {link,body:{id,paket,status}};
}

// Eine lokale Bearbeitung darf durch einen alten Gruppenstand nie überschrieben werden.
export function abholen(g:ProjektGruppe, status:number[], neu:()=>string) {
  const link = g.gruppenlink;
  if (!link || link.karten.length!==status.length) throw Error('Unvollständiger Stand');
  let geaendert = false;
  let konflikte = 0;
  for (const [i,ref] of link.karten.entries()) {
    const k = g.karten?.find(x=>x.id===ref.id);
    if (!k || k.version!==ref.version || !spalten[status[i]]) { konflikte++; continue; }
    if (k.status!==spalten[status[i]]) {
      k.status = spalten[status[i]];
      ref.version = k.version = neu();
      geaendert = true;
    }
  }
  return {geaendert,konflikte};
}
