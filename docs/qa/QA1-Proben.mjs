// Lokal aus der Repo-Wurzel mit Node 22.20 oder neuer ausführen.
// node --experimental-strip-types docs/qa/QA1-Proben.mjs
// Diagnose auf erfundenen Daten. Kein Netz, keine Schreibzugriffe.
// Auffälligkeiten werden ausgegeben, ein Exitcode 0 ist keine Freigabe.
import { entscheiden, einstellungenMischen } from '../../app/src/lib/abgleich.ts';
import { leitungBasis, einheitenZaehlen, zahlen, fehlprofil } from '../../app/src/lib/klassenleitung.ts';
import { klassenstand } from '../../app/src/lib/klassenzeiten.ts';
import { bericht, druckblatt } from '../../app/src/lib/gespraechsbericht.ts';
import { klassenvergleich } from '../../app/src/lib/klassenvergleich.ts';
import { fehltermine } from '../../app/src/lib/fehltermine.ts';
import { einrichten, schluesselAus } from '../../app/src/lib/tresor.ts';
import { dateiBauen, dateiOeffnen } from '../../app/src/lib/sicherung.ts';
import { beispielDaten } from '../../app/src/lib/beispiel.ts';

const tag = '2026-11-03';
const a = tag+'T08:00:00Z', b = tag+'T08:01:00Z';
const notiz = {datum:tag,notiz:'INTERN-QA',vereinbarung:'Probe',wieder:'2026-11-10'};
const zeiten = {101:[{von:'2026-09-01',bis:'2027-01-31'}]};
const lokal = {leitungGespraeche:{A:notiz},leitungZeiten:{K:zeiten}};
const fern = {leitungGespraeche:{B:notiz}};
const aktion = entscheiden('einstellungen',{geaendert:b},{geaendert:a},true);
const zusammen = einstellungenMischen(lokal,fern,aktion==='uebernehmen');
console.log('QA-02',aktion,Object.keys(zusammen.leitungGespraeche),!!zusammen.leitungZeiten?.K);
const lokalGeloescht = {leitungGespraeche:{}};
console.log('QA-02 Wiederkehr nach paralleler Änderung',
  !!einstellungenMischen(lokalGeloescht,{...lokal,lehrkraft:'Test'},true).leitungGespraeche.A);

const schueler = [{untisId:101,vorname:'Probe',nachname:'Test'}];
const plan = [20261102,20261103].map((datum,i)=>({datum,start:i?1400:800,ende:i?1445:845,fach:'E',ausfall:false}));
const basis = leitungBasis(plan,20261103);
const k = {klasseId:1,name:'QA',quelle:'untis',liste:'export',schueler,...zeiten[101][0],basis,
  ...einheitenZaehlen(plan,20261103),fehl:[{...basis[0],untisId:101,status:'E'}],versp:[]};
const bestaetigt = klassenstand(k,zeiten,a);
console.log('QA-03 vor/nach Bestätigung',zahlen(k)[0].quote,zahlen(bestaetigt)[0].quote,
  bericht(k,101,a)?.gesamt?.quote,bericht(bestaetigt,101,a)?.gesamt?.quote);
const doppelt = {...k,fehl:[...k.fehl,...k.fehl]};
console.log('QA-04 Doppelung Tabelle/Profil/Bericht',zahlen(doppelt)[0].quote,
  fehlprofil(doppelt,101).gesamt?.quote,bericht(doppelt,101,a)?.gesamt?.quote);
const teil = {...k,liste:'klassenbuch'};
console.log('QA-05 abgeleitete Liste Tabelle/Profil/Bericht',zahlen(teil)[0].quote,
  fehlprofil(teil,101).gesamt?.quote,bericht(teil,101,a)?.gesamt?.quote);

const {tresor,roh} = await einrichten('QA-Testpasswort');
const key = await schluesselAus(roh);
const daten = beispielDaten();
Object.assign(daten.einstellungen,lokal);
const datei = await dateiBauen(key,tresor,daten);
const neu = await dateiOeffnen(datei,key);
console.log('Kontrolle Sicherung',neu?.einstellungen.leitungGespraeche?.A?.notiz===notiz.notiz,
  neu?.einstellungen.leitungZeiten?.K?.[101]?.[0].von===k.von,
  !JSON.stringify(datei).includes(notiz.notiz));
console.log('Kontrolle Druck ohne/mit Freigabe',...[false,true].map(f=>druckblatt(k,101,a,notiz,f).includes(notiz.notiz)));

const gross = {...k,schueler:Array.from({length:30},(_,i)=>({...schueler[0],untisId:101+i})),
  basis:[],fehl:[],gehalten:600,geplant:600};
for(let i=0;i<140;i++){
  const d=new Date(Date.UTC(2026,8,7+i));
  if(d.getUTCDay()%6===0) continue;
  for(let h=8;h<14;h++){
    const uhr=String(h).padStart(2,'0');
    const block={datum:d.toISOString().slice(0,10),beginn:uhr+':00',ende:uhr+':45',stunden:1,fach:'E'};
    gross.basis.push(block);
    for(const s of gross.schueler) if((s.untisId+i+h)%10===0) gross.fehl.push({...block,untisId:s.untisId,status:'E'});
  }
}
const alle=Object.fromEntries(gross.schueler.map(s=>[s.untisId,zeiten[101]]));
const ms=[];
for(let i=0;i<12;i++){
  const stand='2027-01-26T09:00:00Z';
  const start=performance.now();
  const klasse=klassenstand(gross,alle,stand);
  const vergleich=klassenvergleich(klasse,stand);
  const termine=fehltermine(klasse,stand,[],new Set());
  if(!termine || vergleich?.anzahl!==30) throw Error('Lastprobe nicht auswertbar');
  if(i>=2) ms.push(performance.now()-start);
}
ms.sort((a,b)=>a-b);
console.log('Lastprobe 30 Personen, 600 Blöcke,',gross.fehl.length,'Fehlereignisse. Median und Maximum in ms',
  ((ms[4]+ms[5])/2).toFixed(1),ms[9].toFixed(1));

// QA-04 / CL-07: derselbe Datenstand mit genau einer zusätzlichen Zeile.
const standVergleich = '2027-01-26T09:00:00Z';
for (const [fall, zusatz] of [
  ['Kontrolle', []],
  ['identisch', [{...gross.fehl[0]}]],
  ['anderer Status', [{...gross.fehl[0],status:'offen'}]]
]) {
  const klasse = klassenstand({...gross,fehl:[...gross.fehl,...zusatz]},alle,standVergleich);
  const id = gross.fehl[0].untisId;
  const tabelle = zahlen(klasse);
  console.log('QA-04 / CL-07',fall,'Vergleich, Tabellenzeilen, Profilquote',
    klassenvergleich(klasse,standVergleich)?.anzahl ?? null,tabelle.length,fehlprofil(klasse,id).gesamt?.quote);
}
