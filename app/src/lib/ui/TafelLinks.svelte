<script lang="ts">
  // BD4: Schulressourcen an der Tafel. Ein Link antippen, die Klasse scannt den großen QR-Code.
  import QrCode from './QrCode.svelte';
  import type { SchulLink } from '$lib/typen';
  let { links }: { links: SchulLink[] } = $props();
  const teilbar = $derived(links.filter((l) => !l.url.startsWith('mailto:')));
  let gewaehlt = $state<string | null>(null);
  // Nichts ist vorgewählt: Manche Links sind nur für die Lehrkraft (oder tragen einen Schlüssel in der Adresse).
  const akt = $derived(teilbar.find((l) => l.id === gewaehlt));
</script>

<div class="tlinks">
    <div class="wahl">
      {#each teilbar as l (l.id)}<button class="pille" aria-pressed={l.id === akt?.id} onclick={() => (gewaehlt = l.id)}>{l.titel}</button>{/each}
    </div>
    {#if akt}
    <h2>{akt.titel}</h2>
    <QrCode text={akt.url} groesse="min(52vh, 80vw)" titel="QR-Code zu {akt.titel}" />
    <p class="adresse">{akt.url.replace(/^https?:\/\//, '')}</p>
    {:else}
      <p class="leise">Welchen Link soll die Klasse scannen?</p>
    {/if}
</div>

<style>
  .tlinks { flex: 1; min-height: 0; overflow: auto; display: flex; flex-direction: column; align-items: center; gap: 14px; padding: 8px; }
  .wahl { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
  .wahl .pille[aria-pressed='true'] { background: var(--leo-akzent-hell); border-color: var(--leo-akzent); font-weight: 600; }
  h2 { margin: 0; }
  .adresse { margin: 0; font-size: 1.2rem; overflow-wrap: anywhere; text-align: center; }
</style>
