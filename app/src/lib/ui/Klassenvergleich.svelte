<script lang="ts">
  import type { Klassenvergleich } from '$lib/klassenvergleich';
  import { MINDEST_NENNER, MINDEST_TAGE } from '$lib/fehlzeitmuster';

  let { daten, filter, waehlen }: {
    daten: Klassenvergleich; filter:string; waehlen:(id:string)=>void;
  } = $props();
  const datum = (iso:string) => iso.split('-').reverse().join('.');
</script>

{#snippet balken(gruppen: Klassenvergleich['anteile'], n:number)}
  {#each gruppen as g}
    <button type="button" aria-pressed={filter===g.id} disabled={!g.ids.size}
      onclick={()=>waehlen(filter===g.id ? 'alle' : g.id)}>
      <span>{g.titel}</span>
      <span class="skala" aria-hidden="true"><i style:width={100*g.ids.size/Math.max(1,n)+'%'}></i></span>
      <b>{g.ids.size}</b>
    </button>
  {/each}
{/snippet}

<div class="vergleich sensibel" data-test="klassenvergleich">
  <div>
    <h4>Fehlquote im Halbjahr <small>{daten.anzahl} von {daten.gesamt} Personen</small></h4>
    {@render balken(daten.anteile,daten.anzahl)}
    {#if daten.anzahl < daten.gesamt}<small>Personen ohne Unterrichtsstunden bleiben außen vor.</small>{/if}
  </div>
  <div>
    <h4>Veränderung der Fehlquote <small>Je vier Unterrichtswochen</small></h4>
    {#if daten.fenster}
      {@render balken(daten.verlauf,daten.werte.size)}
      <small>{datum(daten.fenster.davor.von)} – {datum(daten.fenster.davor.bis)} und {datum(daten.fenster.zuletzt.von)} – {datum(daten.fenster.zuletzt.bis)}</small>
      <small>{daten.werte.size} von {daten.gesamt} Personen mit mindestens {MINDEST_NENNER} Stunden an {MINDEST_TAGE} oder mehr Tagen je Zeitraum.</small>
    {:else}
      <p class="klein leise">{daten.wochen === null ? 'Für den Vergleich fehlt der Zeitpunkt des Abgleichs.' : daten.wochen+' von 8 Unterrichtswochen abgeschlossen. Die laufende Woche und Wochen ohne Unterricht zählen nicht mit.'}</p>
    {/if}
  </div>
</div>

<style>
  .vergleich{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1.6rem;margin:14px 0;border-bottom:1px solid var(--leo-linie);padding-bottom:14px;font-variant-numeric:tabular-nums}
  h4{display:flex;align-items:baseline;justify-content:space-between;flex-wrap:wrap;gap:4px;margin:0 0 6px;font-size:var(--leo-text-s)}
  small{display:block;color:var(--leo-leise);font-weight:400;font-size:12px;line-height:1.5}
  button{display:grid;grid-template-columns:8.5rem minmax(0,1fr) 2rem;align-items:center;width:100%;min-height:40px;padding:4px 8px;gap:6px;border:1px solid transparent;border-radius:var(--leo-r-m);background:transparent;color:var(--leo-tinte);text-align:left;font:inherit;font-size:var(--leo-text-s);cursor:pointer}
  button:hover:enabled,button[aria-pressed=true]{background:var(--leo-akzent-hell);border-color:var(--leo-akzent)}
  button[aria-pressed=true]{font-weight:700}
  button:disabled{color:var(--leo-leise);cursor:default}
  .skala,i{display:block;height:8px;border-radius:6px;background:var(--leo-taste)}
  i{background:var(--leo-akzent)}
  b{text-align:right}
  @container(max-width:750px){.vergleich{grid-template-columns:1fr;gap:12px}}
</style>
