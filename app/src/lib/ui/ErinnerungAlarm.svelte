<script lang="ts">
  // Fällige Erinnerung groß über allem (E183, aus Leo’clock): Uhrzeit, Text, Dreiklang dreimal im Abstand von 4 Sekunden.
  // Keine Rückfrage, ein Knopf „Fertig“. Liegt im Layout, damit sie auch außerhalb der Tafel-Ansicht klingelt.
  import { onMount } from 'svelte';
  import { erinnerungen, erinnerungenPruefen } from '$lib/erinnerung.svelte';
  import { dreiklang, hhmm } from '$lib/tafeluhr';

  // nurAnzeige: zweite Kopie in der Tafel-Ansicht, weil im Vollbild nur die Tafel sichtbar ist. Prüfen und Ton macht nur die im Layout.
  let { nurAnzeige = false }: { nurAnzeige?: boolean } = $props();
  onMount(() => {
    if (nurAnzeige) return;
    erinnerungenPruefen();
    const t = setInterval(() => erinnerungenPruefen(), 2000);
    return () => clearInterval(t);
  });
  $effect(() => {
    if (!erinnerungen.faellig || nurAnzeige) return;
    let n = 0;
    dreiklang();
    const t = setInterval(() => { if (++n > 2) clearInterval(t); else dreiklang(); }, 4000);
    return () => clearInterval(t);
  });
</script>

{#if erinnerungen.faellig}
  <div class="alarm" role="alertdialog" aria-labelledby="alarm-text">
    <p class="zeit">{hhmm(erinnerungen.faellig.zeit)}</p>
    <p class="text" id="alarm-text">{erinnerungen.faellig.text || 'Erinnerung'}</p>
    <button class="knopf haupt" onclick={() => (erinnerungen.faellig = undefined)}>Fertig</button>
  </div>
{/if}

<style>
  .alarm { position: fixed; inset: 0; z-index: 90; background: var(--leo-warnung-hell); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 32px; padding: 32px; animation: puls 1.2s ease-in-out infinite; }
  .zeit { font-size: clamp(64px, 11vw, 160px); font-weight: 800; margin: 0; color: var(--leo-warnung); line-height: 1; font-variant-numeric: tabular-nums; }
  .text { font-size: clamp(32px, 6vw, 90px); font-weight: 800; margin: 0; text-align: center; max-width: 1400px; overflow-wrap: anywhere; line-height: 1.2; white-space: pre-line; }
  .knopf { min-height: 72px; padding: 0 56px; font-size: 28px; }
  @keyframes puls { 0%, 100% { background-color: var(--leo-warnung-hell); } 50% { background-color: var(--leo-karte); } }
  @media (prefers-reduced-motion: reduce) { .alarm { animation: none; } }
</style>
