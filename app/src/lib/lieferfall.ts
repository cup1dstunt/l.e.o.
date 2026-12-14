import type { MitVorlage } from './typen';

// Aus der leeren Planung aufrufbar. Jede Verwendung erhält eigene veränderbare Kopien.
function versandliste() {
  const canvas=document.createElement('canvas');
  canvas.width=760;
  canvas.height=510;
  const g=canvas.getContext('2d')!;
  const text=(s:string,x:number,y:number,size:number,color='#153c43')=>{
    g.font='600 '+size+'px system-ui, sans-serif';
    g.fillStyle=color;
    g.fillText(s,x,y);
  };
  g.fillStyle='#f6f3eb';
  g.fillRect(0,0,760,510);
  g.fillStyle='#153c43';
  g.fillRect(0,0,760,112);
  text('Dispatch log',32,50,34,'#ffffff');
  text('BERLIN     /     MORNING SHIFT',34,88,18,'#bde5d9');
  text('08:00',600,68,35,'#ffffff');
  ['Order','Destination','Loaded onto'].forEach((s,i)=>text(s,[34,205,490][i],158,22));
  const rows=[['#739','Bremen','Bremen'],['#740','Leipzig','Leipzig'],['#741','Hamburg','Hannover'],['#742','Dresden','Dresden']];
  rows.forEach(([nr,ziel,lkw],i)=>{
    const y=180+80*i;
    g.fillStyle=i%2?'#e4ece8':'#ffffff';
    g.fillRect(18,y,724,76);
    text(nr,34,y+48,26);
    text(ziel,205,y+48,26);
    text(lkw,490,y+48,26);
  });
  for (const q of [.8,.65,.5,.35]) {
    const bild=canvas.toDataURL('image/jpeg',q);
    if (bild.length<=50000) return bild;
  }
  throw Error('Das Beispielbild konnte nicht erstellt werden.');
}

export function lieferfall():MitVorlage[] {
  return [
    {art:'bildpunkt',text:'A parcel is missing. Mark the truck that took a parcel to the wrong city.',bild:versandliste()},
    {art:'duell',text:'Customer service · Übersetzt zu zweit ins Englische.',
      optionen:['Lieferung','Verspätung','Rechnung','Rabatt'],
      antwortenSoll:['delivery|shipment','delay','invoice|bill','discount']},
    {art:'escape',text:'Recover order #741. Open the three locks to arrange a new delivery to Hamburg.',
      optionen:['The truck left Berlin at 08:00 and travelled for 5 hours. When did it arrive in Hannover? Use HH:MM.',
        'The address reads “12 Market St”. Write the last word in full.',
        'Offer 15% off the €80 invoice for the delay. What is the new total in euros?'],
      antwortenSoll:['13:00|1300','street','68|€68|68.00|68,00'],
      tipps:['Count five hours forward from 8 am.','It starts with ST and has six letters.','Find 10% and 5%. Subtract both amounts from €80.']},
    {art:'mindmap',text:'Reply to the customer in Hamburg. Collect polite phrases, then write a short email in pairs.',
      optionen:['Apologise for the delay','Explain what went wrong','Confirm the new delivery','Offer the discount']}
  ];
}
