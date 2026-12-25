<!-- Zielgraph für „Triff den Graphen“ (E309): Form wählen, Regler stellen, Vorschau. -->
<script lang="ts">
  import type { MitVorlage } from '$lib/typen';
  import { GRAPH_TYPEN, graphSvg, graphFunktion, graphText, mathe } from '../../../static/e/mathe.js';
  let { f = $bindable() }: { f: MitVorlage } = $props();
  const g = $derived(f.graph ?? { typ: 'parabel' as const, ziel: [1, 2, -3] });
  const art = $derived(GRAPH_TYPEN[g.typ]);
  function typ(t: 'gerade' | 'parabel') { f.graph = { ...g, typ: t, ziel: t === 'gerade' ? [2, -1] : [1, 2, -3] }; }
  function setze(i: number, x: number) { f.graph = { ...g, ziel: g.ziel.map((v, j) => (j === i ? x : v)) }; }
</script>

<div class="reihe" role="group" aria-label="Form des Graphen">
  {#each Object.entries(GRAPH_TYPEN) as [id, a] (id)}
    <button type="button" class="chip" aria-pressed={g.typ === id} onclick={() => typ(id as 'gerade' | 'parabel')}>{a.name}</button>
  {/each}
</div>
<p class="klein leise">Zielgraph: <!-- eslint-disable-next-line svelte/no-at-html-tags --><span>{@html mathe(graphText(g.typ, g.ziel))}</span></p>
<div class="graphfeld">
  <!-- eslint-disable-next-line svelte/no-at-html-tags -->
  <div>{@html graphSvg([{ f: graphFunktion(g.typ, g.ziel), art: 'eigen' }])}</div>
  <div class="regler">
    {#each art.regler as r, i (g.typ + r.name)}
      <label><b>{r.name}</b><input type="range" min={r.min} max={r.max} step={r.step} value={g.ziel[i]} oninput={(e) => setze(i, Number(e.currentTarget.value))} /><output>{String(g.ziel[i]).replace('.', ',')}</output></label>
    {/each}
  </div>
</div>
<label class="klein haken"><input type="checkbox" checked={!!g.blind} onchange={(e) => (f.graph = { ...g, blind: e.currentTarget.checked || undefined })} /> Eigene Kurve beim Einstellen verdecken (schwerer)</label>

<style>
  .reihe { display: flex; gap: 6px; flex-wrap: wrap; }
  .graphfeld { display: flex; gap: 16px; flex-wrap: wrap; align-items: center; }
  .regler { flex: 1; min-width: 14em; display: grid; gap: 6px; }
  .regler label { display: grid; grid-template-columns: 1.5em 1fr 2.5em; gap: 8px; align-items: center; min-height: 44px; }
  .regler input { width: 100%; accent-color: var(--leo-akzent); }
  .regler output { text-align: right; font-variant-numeric: tabular-nums; }
  .haken { display: flex; gap: 8px; align-items: center; min-height: 44px; }
  [aria-pressed='true'] { background: var(--leo-akzent-hell); border-color: var(--leo-akzent); color: var(--leo-akzent); }
</style>
