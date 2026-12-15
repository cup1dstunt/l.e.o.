<script lang="ts">
  import Tagesmuster from './Tagesmuster.svelte';
  import { fachliste, fehlzeitenansicht } from '$lib/fehlzeitenansicht';
  import { fehlmuster } from '$lib/klassenleitung';
  import type { LeitungKlasse } from '$lib/typen';

  let { klasse, person, abgerufen, vergleichExtern=false }: { vergleichExtern?:boolean; klasse:LeitungKlasse; person?:number; abgerufen:string } = $props();
  const gesamt = $derived(fehlmuster(klasse,abgerufen,person));
  let fach = $state('');
  let wochen = $state(4);
  const bild = $derived(fehlzeitenansicht(klasse,abgerufen,person,wochen,fach));
  const daten = $derived(bild?.raster);
  const faecher = $derived(fachliste(klasse));
  const zahl = (n:number) => n.toLocaleString('de-DE',{maximumFractionDigits:1});
  const quote = (q:number) => zahl(q*100) + ' %';
  const datum = (iso:string) => iso.split('-').reverse().join('.');
  let wahl = $state('');
  const auswahl = $derived.by(()=>{
    if (daten) for (const z of daten.zeilen) {
      const i = daten.tage.findIndex(tag => tag+' '+z.beginn===wahl);
      const feld = z.felder[i];
      if (feld) return [...feld.termine].sort((a,b)=>b.datum.localeCompare(a.datum));
    }
    return [];
  });
</script>

{#if gesamt}
  {@const v = gesamt.vergleich}
  <section class="muster sensibel">
    <div class="kopf">
      <h3>Tagesmuster und Verlauf</h3>
      <div class="filter">
        <select class="eingabe" aria-label="Zeitraum für Tagesmuster" bind:value={wochen} onchange={()=>wahl=''}>
          <option value={4}>Letzte 4 Wochen</option>
          <option value={8}>Letzte 8 Wochen</option>
          <option value={12}>Letzte 12 Wochen</option>
          <option value={0}>Gesamtes Halbjahr</option>
        </select>
        <select class="eingabe" aria-label="Fach für Tagesmuster" bind:value={fach} onchange={()=>wahl=''}>
          <option value="">Alle Fächer</option>
          {#each faecher as f}<option value={f}>{f}</option>{/each}
        </select>
      </div>
    </div>
    {#if bild}
      {#key bild}<Tagesmuster {bild} />{/key}
    {:else}
      <p>Für die Auswertung fehlt ein abgeschlossener Tag mit bekanntem Abgleichstand.</p>
    {/if}
    {#if daten}
    <details>
      <summary>Fehlzeiten nach Wochentag und Uhrzeit</summary>
      <p class="klein">{fach || 'Alle Fächer'} · Fehlstunden / {person===undefined?'Personenstunden':'Unterrichtsstunden'}. Feld auswählen, um die Termine zu sehen.</p>
      <div class="scroll">
        <table aria-label="Fehlzeiten nach Wochentag und Blockbeginn">
          <thead><tr><th scope="col">Beginn</th>{#each daten.tage as tag}<th scope="col">{tag}</th>{/each}</tr></thead>
          <tbody>
            {#each daten.zeilen as z}
              <tr><th scope="row">{z.beginn}</th>
                {#each z.felder as feld,i}
                  {@const name = daten.tage[i]+' '+z.beginn}
                  <td>
                    {#if feld}
                      {@const q = feld.fehl/feld.soll}
                      <button type="button" aria-pressed={wahl===name}
                        aria-label={name+' Uhr, '+feld.fehl+' von '+feld.soll+' Stunden, '+quote(q)+', '+feld.termine.length+' Termine'}
                        onclick={()=>wahl=wahl===name?'':name}>
                        <span class="ton" aria-hidden="true" style:opacity={feld.termine.length>=3 ? q*0.24 : 0}></span>
                        <b>{quote(q)}</b><small>{feld.fehl} / {feld.soll}{feld.termine.length<3?' *':''}</small>
                      </button>
                    {:else}–{/if}
                  </td>
                {/each}
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      <p class="klein leise">– Kein Unterricht · * Weniger als drei Termine, daher ohne Färbung. Kräftiger gefärbte Felder haben eine höhere Fehlquote.</p>
      {#if auswahl.length}
        <div class="kopf"><strong>{wahl} Uhr · {auswahl.length} Termine</strong><button class="pille" type="button" onclick={()=>wahl=''}>Schließen</button></div>
        <ul>{#each auswahl as t}<li>{datum(t.datum)} · <b>{t.fehl} / {t.soll}</b></li>{/each}</ul>
      {/if}
    </details>
    {/if}
    {#if !vergleichExtern}
    <details>
      <summary>Halbjahr und Unterrichtswochen · alle Fächer</summary>
      {#if gesamt.median !== null}
        <p>Median der persönlichen Fehlzeitenquoten im Halbjahr <b>{quote(gesamt.median)}</b></p>
      {/if}

    {#if v}
      {@const delta = Math.round((v.zuletzt.quote-v.davor.quote)*1000)/10}
      <div class="kopf">
        <strong>Je vier Unterrichtswochen</strong>
        <span>{delta === 0 ? 'Unverändert' : (delta>0?'+':'')+zahl(delta)+' Prozentpunkte'}</span>
      </div>
      <div class="fenster">
        {#each [v.davor,v.zuletzt] as zeit,i}
          <div class="zeit">
            <small>{i?'Zuletzt':'Davor'} · {datum(zeit.von)} – {datum(zeit.bis)}</small>
            <div class="kopf"><strong>{quote(zeit.quote)}</strong><span>{zeit.fehl} / {zeit.soll} Std.</span></div>
            <div class="balken" aria-hidden="true"><i style:width={zeit.quote*100+'%'}></i></div>
          </div>
        {/each}
      </div>
      <p class="klein leise">Nur abgeschlossene Wochen mit Unterricht vor der Woche des Abgleichs. Unterrichtsfreie Wochen werden übersprungen.</p>
    {:else}
      <p class="klein leise">{gesamt.wochen===null ? 'Für den Wochenvergleich fehlt der Zeitpunkt des Abgleichs.' : 'Wochenvergleich ab acht abgeschlossenen Unterrichtswochen · '+gesamt.wochen+' von 8 vorhanden.'}</p>
    {/if}

    </details>
    {/if}
  </section>
{/if}
<style>
  .filter { display:flex; flex-wrap:wrap; gap:8px; max-width:100%; min-width:0 }
  .filter select { width:auto; min-width:0; max-width:100%; min-height:44px }
  h3 { margin:0; font-size:17px }
  .muster { container-type:inline-size; margin:18px 0 8px; min-width:0; padding-top:16px; border-top:1px solid var(--leo-linie); white-space:normal; text-align:left; font-variant-numeric:tabular-nums }
  .kopf { display:flex; flex-wrap:wrap; gap:6px; justify-content:space-between; align-items:center }
  .fenster { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(230px,100%),1fr)); gap:10px; margin-top:10px }
  .zeit { border:1px solid var(--leo-linie); border-radius:var(--leo-r-m); padding:12px }
  .zeit strong { font-size:1.2em; margin:4px 0 }
  .balken { background:var(--leo-linie-fein); border-radius:5px; overflow:hidden }
  i { display:block; height:6px; background:var(--leo-akzent) }
  details { border-top:1px solid var(--leo-linie) }
  summary { padding:12px 0; font-weight:650; color:var(--leo-akzent); cursor:pointer }
  .scroll { overflow:auto; max-width:100% }
  table { width:100%; border-collapse:separate; border-spacing:4px; font-size:var(--leo-text-s) }
  th,td { text-align:center; padding:0; border:0 }
  th { padding:6px }
  td button { position:relative; border:1px solid var(--leo-linie); border-radius:var(--leo-r-s); background:var(--leo-taste); color:inherit; font:inherit; padding:8px; width:100%; min-width:78px; cursor:pointer; white-space:nowrap }
  td button[aria-pressed=true] { outline:2px solid var(--leo-akzent) }
  .ton { position:absolute; inset:0; background:var(--leo-akzent); border-radius:inherit }
  td b,small { position:relative; display:block }
  ul { display:flex; flex-wrap:wrap; gap:8px; list-style:none; padding:0; max-height:210px; overflow:auto }
  li { padding:8px; background:var(--leo-flaeche-leise); border-radius:var(--leo-r-s) }
  li b { display:inline }
</style>
