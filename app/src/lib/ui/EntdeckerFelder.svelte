<script lang="ts">
  import type { MitVorlage } from '$lib/typen';
  let { f = $bindable() }: { f: MitVorlage } = $props();
  const bild = $derived(f.art==='bildpunkt');
  const karte = $derived(f.art==='mindmap');
  const raetsel = $derived(f.art==='escape');
  const name = $derived(karte?'Ast':raetsel?'Schloss':'Vokabel');
  let fehler = $state('');
  let liest = $state(false);
  function beispiel() {
    fehler='';
    if (bild) {
      const canvas=document.createElement('canvas');
      canvas.width=760; canvas.height=420;
      const ctx=canvas.getContext('2d')!;
      ctx.fillStyle='#f6f3eb'; ctx.fillRect(0,0,760,420);
      ctx.fillStyle='#143a43'; ctx.font='bold 30px sans-serif'; ctx.fillText('Online orders by month',42,54);
      [42,63,54,93,76,88].forEach((n,i)=>{
        const x=48+114*i;
        ctx.fillStyle='#19766e'; ctx.fillRect(x,350-2.6*n,82,2.6*n);
        ctx.fillStyle='#143a43'; ctx.font='bold 23px sans-serif'; ctx.fillText(String(n),x+27,338-2.6*n);
        ctx.fillText(['Jan','Feb','Mar','Apr','May','Jun'][i],x+17,385);
      });
      f.bild=canvas.toDataURL('image/jpeg',.78);
      f.text='Mark the month with the steepest increase in online orders.';
    } else if (karte) Object.assign(f,{text:'A successful job interview',optionen:['Before the interview','First impressions','Questions to ask','Follow-up']});
    else if (raetsel) Object.assign(f,{text:'The missing shipment · Find the three codes to release the parcel.',
      optionen:['The parcel left Berlin at 08:00. It travelled for 5 hours. Arrival time in HH:MM?','Unscramble the delivery address keyword: R E T S E T','The invoice is €80. Deduct a 15% discount. How many euros remain?'],
      antwortenSoll:['13:00|1300','street','68'],tipps:['Use the 24-hour clock.','It starts with ST.','10% is €8. Add another 5% to the discount.']});
    else Object.assign(f,{text:'Business English · Übersetzt ins Englische.',optionen:['Rechnung','Lieferung','Rabatt','Bestellung'],antwortenSoll:['invoice|bill','delivery|shipment','discount','order']});
  }
  async function laden(input:HTMLInputElement) {
    const file=input.files?.[0];
    input.value='';
    if (!file) return;
    const ziel=f;
    liest=true;
    fehler='';
    try {
      if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size>10*1024*1024) throw Error();
      const img=await createImageBitmap(file);
      try {
        const canvas=document.createElement('canvas');
        for (const breite of [1280,960,720,540,400]) {
          const faktor=Math.min(1,breite/Math.max(img.width,img.height));
          canvas.width=Math.max(1,Math.round(img.width*faktor));
          canvas.height=Math.max(1,Math.round(img.height*faktor));
          const ctx=canvas.getContext('2d')!;
          ctx.fillStyle='white'; ctx.fillRect(0,0,canvas.width,canvas.height);
          ctx.drawImage(img,0,0,canvas.width,canvas.height);
          const jpeg=canvas.toDataURL('image/jpeg',.75);
          if (jpeg.length<=50000) { ziel.bild=jpeg; return; }
        }
        throw Error();
      } finally { img.close(); }
    } catch { fehler='Bitte ein kleineres JPG, PNG oder WebP bis 10 MB wählen.'; }
    finally { liest=false; }
  }
  function dazu() {
    f.optionen!.push('');
    if (!karte) (f.antwortenSoll ??= []).push('');
    if (raetsel) (f.tipps ??= []).push('');
  }
  function weg(i:number) {
    for (const a of [f.optionen,f.antwortenSoll,f.tipps]) a?.splice(i,1);
  }
  function tauschen(i:number) {
    for (const a of [f.optionen,f.antwortenSoll,f.tipps]) if (a?.length) [a[i-1],a[i]]=[a[i],a[i-1]];
  }
</script>

{#if !f.text && !f.bild && !f.optionen?.some(Boolean) && !f.antwortenSoll?.some(Boolean) && !f.tipps?.some(Boolean)}
  <button type="button" class="chip" disabled={liest} onclick={beispiel}>Beispiel einsetzen</button>
{/if}
<label class="feld"><span>{karte?'Thema im Zentrum':raetsel?'Mission':'Arbeitsauftrag'}</span>
  <textarea class="eingabe" rows="2" maxlength="300" bind:value={f.text} data-test="fragetext"></textarea>
</label>
{#if bild}
  <label class="feld"><span>{liest?'Bild wird verkleinert …':f.bild?'Bild austauschen':'Bild auswählen'}</span>
    <input type="file" accept="image/png,image/jpeg,image/webp" disabled={liest} onchange={e=>laden(e.currentTarget)} />
  </label>
  {#if fehler}<p role="alert">{fehler}</p>{/if}
  {#if f.bild}<img src={f.bild} alt="Bild zur Markierung" />{/if}
  <p class="klein">Pro Gerät ein Punkt. Prüfe die Lesbarkeit im Probelauf. Das verkleinerte Bild ist für alle im Raum sichtbar.</p>
{:else}
  <p class="klein">{karte?'Pro Ast ist eine Idee möglich. Du gibst Beiträge für die Tafel frei.':raetsel?'Erst die richtige Antwort öffnet das nächste Schloss. Hinweise sind freiwillig.':'A und B üben am selben Gerät nacheinander dieselben Wörter. Pro Treffer gibt es einen Punkt.'}</p>
  {#if !karte}<p class="klein leise">Lösungsvarianten mit | trennen. Groß- und Kleinschreibung spielen keine Rolle.</p>{/if}
  {#each f.optionen ?? [] as _,i}
    <section>
      <div class="zeile">
        <b class="raum">{name} {i+1}</b>
        {#if i}<button type="button" class="chip" aria-label={name+' '+(i+1)+' nach oben'} onclick={()=>tauschen(i)}>↑</button>{/if}
        {#if (f.optionen?.length ?? 0)>2}<button type="button" class="chip" aria-label={name+' '+(i+1)+' entfernen'} onclick={()=>weg(i)}>Entfernen</button>{/if}
      </div>
      <input class="eingabe" aria-label={name+' '+(i+1)} maxlength="120" placeholder={karte?'Ast benennen':raetsel?'Rätsel':'Ausgangswort'} bind:value={f.optionen![i]} />
      {#if !karte && f.antwortenSoll}
        <input class="eingabe" aria-label={'Lösung '+(i+1)} maxlength="243" placeholder="Lösung" bind:value={f.antwortenSoll[i]} />
      {/if}
      {#if raetsel && f.tipps}<input class="eingabe" aria-label={'Hinweis '+(i+1)} maxlength="120" placeholder="Hinweis (optional)" bind:value={f.tipps[i]} />{/if}
    </section>
  {/each}
  {#if (f.optionen?.length ?? 0)<(karte?6:8)}<button type="button" class="chip" onclick={dazu}>+ {name}</button>{/if}
{/if}
<style>
  section { display:grid; gap:8px; padding:12px; background:var(--leo-flaeche-leise); border-radius:var(--leo-r-m); margin:10px 0 }
  input { width:100%; min-width:0 }
  img { display:block; max-width:100%; max-height:380px; margin:auto }
</style>
