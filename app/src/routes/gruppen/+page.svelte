<script lang="ts">
  // Zufall und Gruppen ohne Klasse (B4, E263): Namen einfügen, an der Tafel ziehen oder Gruppen bilden.
  import { APP_NAME } from '$lib/edition';
  import { eingefuegt, gebildet } from '$lib/namen.svelte';
  import { namenAusText } from '$lib/schnellstart';
  import Seitenkopf from '$lib/ui/Seitenkopf.svelte';
  import NamenFeld from '$lib/ui/NamenFeld.svelte';
  import LiveTafel from '$lib/ui/LiveTafel.svelte';

  const anzahl = $derived(namenAusText(eingefuegt.text).length);
  let tafel = $state<'zufall' | 'gruppen' | null>(null);
</script>

<svelte:head><title>Zufall und Gruppen · {APP_NAME}</title></svelte:head>

<Seitenkopf titel="Zufall und Gruppen" info="Wer ist dran, wer arbeitet zusammen" zurueck={{ href: '/', text: 'Start' }} />

<div class="seite gruppen">
  <section class="karte">
    <NamenFeld leer="Ohne Namen gibt es hier nichts zu ziehen." />
    <p class="klein leise">Die Namen werden nicht gespeichert. Beim Schließen oder Neuladen sind sie weg.</p>
    <div class="zeile wrap">
      <button class="knopf haupt" disabled={!anzahl} onclick={() => (tafel = 'zufall')}>Namen ziehen</button>
      <button class="knopf haupt" disabled={anzahl < 2} onclick={() => (tafel = 'gruppen')}>Gruppen an der Tafel</button>
      <label class="klein">je <select class="eingabe" bind:value={gebildet.je} onchange={() => (gebildet.gruppen = [])}>{#each [2, 3, 4, 5, 6] as n}<option value={n}>{n}</option>{/each}</select> Personen</label>
    </div>
  </section>
</div>

{#if tafel}
  <LiveTafel start={tafel} zu={() => (tafel = null)} />
{/if}

<style>
  .gruppen { padding: 16px 24px 80px; max-width: calc(1100px * var(--leo-weit, 1)); display: grid; gap: 12px; align-content: start; }
  .wrap { flex-wrap: wrap; gap: 8px; align-items: center; }
  select { width: auto; }
  @media (max-width: 900px) { .gruppen { padding: 12px 16px 80px; } }
</style>
