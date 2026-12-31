<script lang="ts">
  import type { Stunde } from '../stundendatei';
  import { elementArt } from '../mitvorbereiten';
  import { summe } from '../ablauf';
  let { stunde, aktiv = false, gesperrt = false }: { stunde: Stunde; aktiv?: boolean; gesperrt?: boolean } = $props();
  const anzahl = $derived(stunde.aktivitaeten.length);
</script>

{#snippet element(i: number)}
  {@const a = stunde.aktivitaeten[i]}
  {@const titel = elementArt(a) + ' · ' + a.titel}
  {#if aktiv && !gesperrt}
    <a class="knopf" href={'/schnellstart?stunde=' + i}>{titel}</a>
  {:else}
    <span>{titel}</span>
  {/if}
{/snippet}

<div class="plan">
  <h2>{stunde.thema || 'Unterrichtsstunde'}</h2>
  <div class="leise">{stunde.phasen.length ? summe(stunde.phasen) + ' Minuten · ' : ''}{anzahl} {anzahl === 1 ? 'Aktivität' : 'Aktivitäten'}</div>
  {#if stunde.ziel}<div><b>Ziel</b> {stunde.ziel}</div>{/if}
  {#if stunde.tafel}<div><b>Tafelauftrag</b> {stunde.tafel}</div>{/if}
  {#if stunde.phasen.length || anzahl}
    <div class="ablauf">
      {#each stunde.phasen as p, i}
        <div class="phase">
          <span>{p.min} min</span>
          <div class="schritt">{p.titel}
            {#each stunde.zuordnung as phase, j}
              {#if phase === i}{@render element(j)}{/if}
            {/each}
          </div>
        </div>
      {/each}
      {#each stunde.zuordnung as phase, j}
        {#if phase === null}{@render element(j)}{/if}
      {/each}
    </div>
  {/if}
</div>

<style>
  .plan, .ablauf { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; overflow-wrap: anywhere; white-space: pre-line; }
  h2 { margin: 0; font-size: 1.35em; }
  .ablauf { background: var(--leo-akzent-hell); padding: 16px; border-radius: var(--leo-r-l); justify-items: start; }
  .phase { display: grid; grid-template-columns: 7ch minmax(0, 1fr); gap: 12px; align-items: baseline; font-variant-numeric: tabular-nums; }
  .schritt { display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px 16px; }
  .knopf { white-space: normal; max-width: 100%; }
</style>
