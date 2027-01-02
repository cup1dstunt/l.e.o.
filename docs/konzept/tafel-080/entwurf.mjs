// Nur für die Bildabnahme in einer isolierten Browserprobe. Keine App-Datei.
import path from 'node:path';
const regeln = {
  '01': '.strahl.gross .ziel span { font-size: 1.25em !important; top: -1.4em !important; }',
  '02': '.beamer .balken.gross:has(.bu) { gap:8px !important; margin-block: 4px !important; }',
  '03': '.beamer .csv { min-height:56px !important } .beamer .klein :is(.adr,.hinweis) {font-size:.8em !important}',
  '04': '.beamer :is(button,input:not([type=checkbox],[type=radio]),select) {min-height:56px !important} .beamer button {min-width:56px !important}',
  '06': '.beamer .folgeleiste {font-size:calc(var(--tt) * .8) !important}',
  '07': '.beamer :is(.daneben,.schwebe) button {min-height:56px !important;min-width:56px !important} .beamer .sw-aufgabe {font-size:calc(var(--tt) * .8) !important} .beamer .schwebe:not(.gross) {--sb:calc(440px * var(--z,1)) !important;--sh:calc(245px * var(--z,1)) !important}',
  '08': '[aria-label="Geöffnete Stunde"] :is(button,a.knopf) {min-height:56px !important;min-width:56px !important}'
};
export async function paar(p, name) {
  const nr = name.slice(0,2);
  const bild = stand => p.screenshot({path:path.join(process.env.LEO_PAARE, name+'-'+stand+'.png'),animations:'disabled'});
  await bild('vorher');
  const style = regeln[nr] ? await p.addStyleTag({content:regeln[nr]}) : null;
  if (nr==='05') await p.locator('.beamer .fbox .raum').first().waitFor({timeout:6000});
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
  const werte = await p.evaluate(()=>{
    const b=document.querySelector('.beamer') || document.documentElement;
    const werte={ueber:[b.scrollHeight-b.clientHeight,b.scrollWidth-b.clientWidth]};
    for(const sel of ['.ziel span','.adr','.csv','.sw-aufgabe','.folgeleiste','.schwebe','.daneben','.fbox .raum','[aria-label="Geöffnete Stunde"]']){
      const el=b.querySelector(sel);
      if(el) werte[sel]=[getComputedStyle(el).fontSize,el.getBoundingClientRect().height];
    }
    return werte;
  });
  console.log('ENTWURF',name,JSON.stringify(werte));
  await bild('entwurf');
  await style?.evaluate(el=>el.remove());
}
