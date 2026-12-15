<script lang="ts">
  import { datum, type Fehltermine } from '$lib/fehltermine';
  let { daten, person, filter='', waehlen }: {
    daten:Fehltermine; person?:number; filter?:string; waehlen?:(id:string)=>void
  } = $props();
</script>

<details class="termine sensibel" open={!!person || daten.gruppen.some(g=>g.id===filter)}>
  <summary>Fehlzeiten · Serien, Ferien und Prüfungen</summary>
  <div class="gruppen">
    {#each daten.gruppen as g}
      {@const liste = person ? g.ereignisse.get(person) ?? [] : []}
      {#if !person}
        <button type="button" disabled={!g.ereignisse.size} aria-pressed={filter===g.id}
          onclick={()=>waehlen?.(filter===g.id?'alle':g.id)}>
          <span>{g.titel}</span>
          {#if g.id!=='serien' && !g.gelegenheiten}
            <small>Kein auswertbarer Termin</small>
          {:else}
            <strong>{g.ereignisse.size} {g.ereignisse.size===1?'Person':'Personen'}</strong>
            {#if g.id!=='serien'}<small>{g.fehl} / {g.soll} Personenstunden gefehlt</small>{/if}
          {/if}
        </button>
      {:else if liste.length}
        <section>
          <strong>{g.titel}</strong>
          {#if g.id!=='serien'}<small>An {liste.length} von {g.gelegenheiten} Tagen ganz oder teilweise gefehlt</small>{/if}
          {#each liste as e}
            <div class="ereignis">
              {#if e.tage>1}
                <b>{datum(e.von)} – {datum(e.bis)}</b>
                <span>{e.tage} Unterrichtstage · {e.fehl} Fehlstunden</span>
              {:else}
                <b>{datum(e.von)}</b>
                <span>{e.fehl} / {e.soll} Stunden gefehlt</span>
                {#if g.id!=='prueftag'}<small>{e.bezug.join(' · ')}</small>{/if}
              {/if}
            </div>
          {/each}
        </section>
      {/if}
    {/each}
  </div>
  <p>Bis {datum(daten.bis)} · Serien beginnen ab zwei vollständig versäumten Unterrichtstagen in Folge mit höchstens drei Tagen Abstand. Rund um Ferien und Prüfungen zählen die direkt benachbarten Unterrichtstage mit höchstens sieben Tagen Abstand zu Ferien und drei Tagen zu Prüfungen. Fehlstunden am Prüfungstag sagen nichts über die Teilnahme an der Prüfung aus.</p>
  {#if daten.widerspruch}<p>Für einen Ferienzeitraum enthält der Plan Unterricht. Dieser Zeitraum bleibt beim Ferienvergleich außen vor.</p>{/if}
</details>

<style>
  .termine{white-space:normal;margin:12px 0;max-width:100%;font-size:var(--leo-text-s)}
  summary{cursor:pointer;font-weight:650;color:var(--leo-akzent);padding:10px 0}
  .gruppen{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,205px),1fr));gap:10px}
  button,section{display:flex;flex-direction:column;align-items:flex-start;gap:6px;min-width:0;padding:12px;text-align:left;background:var(--leo-flaeche-leise);border:1px solid var(--leo-linie);border-radius:var(--leo-r-m);color:var(--leo-tinte);font:inherit}
  button{cursor:pointer}
  button:hover:enabled,button[aria-pressed=true]{background:var(--leo-akzent-hell);border-color:var(--leo-akzent)}
  button:disabled{cursor:default;color:var(--leo-leise)}
  button strong{font-size:1.12rem}
  small,p{color:var(--leo-leise);font-size:12px;line-height:1.5}
  .ereignis{display:grid;gap:3px;padding-top:6px;border-top:1px solid var(--leo-linie);width:100%;overflow-wrap:anywhere}
</style>
