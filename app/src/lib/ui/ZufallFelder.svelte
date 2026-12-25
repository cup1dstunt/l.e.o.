<!-- Zufallsexperiment (E310): Versuch und Anzahl je Handy wählen. -->
<script lang="ts">
  import type { MitVorlage } from '$lib/typen';
  import { ZUFALL, WUERFE } from '../../../static/e/mathe.js';

  let { f = $bindable() }: { f: MitVorlage } = $props();
  const z = $derived(f.zufall ?? { typ: 'wuerfel' as const, wuerfe: 10 });
  const TYPEN = ['muenze', 'wuerfel', 'summe'] as const;
</script>

<div class="chips" role="group" aria-label="Versuch">
  {#each TYPEN as t}<button type="button" class="chip" aria-pressed={z.typ === t} onclick={() => (f.zufall = { ...z, typ: t })}>{ZUFALL[t].name}</button>{/each}
</div>
<div class="chips" role="group" aria-label="Versuche je Handy">
  <span class="klein">Versuche je Handy</span>
  {#each WUERFE as n}<button type="button" class="chip" aria-pressed={z.wuerfe === n} onclick={() => (f.zufall = { ...z, wuerfe: n })}>{n}</button>{/each}
</div>

<style>.chips { display:flex; flex-wrap:wrap; gap:.4rem; align-items:center; margin:.4rem 0; }</style>
