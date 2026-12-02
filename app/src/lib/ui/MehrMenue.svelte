<script lang="ts">
  import type { Snippet } from 'svelte';
  /*
    Seltene Aktionen hinter einem Knopf (UI-Runde 01.12.), damit Köpfe nicht überlaufen.
    Kein Dialog: klappt als Liste unter dem Knopf auf, ein Tipp daneben oder auf einen Eintrag schließt.
    Am Handy sammelt der Seitenkopf ohnehin alles hinter „⋯“; dort stehen die Einträge direkt in dieser Liste.
  */
  let { text = 'Mehr', children }: { text?: string; children: Snippet } = $props();
  let offen = $state(false);
  let rahmen = $state<HTMLElement>();
  function aussen(e: PointerEvent) { if (offen && rahmen && !rahmen.contains(e.target as Node)) offen = false; }
</script>

<svelte:window onpointerdown={aussen} onkeydown={(e) => e.key === 'Escape' && (offen = false)} />

<div class="mm" bind:this={rahmen}>
  <button class="pille mm-knopf" aria-expanded={offen} aria-haspopup="true" onclick={() => (offen = !offen)}>{text} <span aria-hidden="true">▾</span></button>
  <div class="mm-liste" class:offen onclick={() => (offen = false)} role="presentation">{@render children()}</div>
</div>

<style>
  .mm { position: relative; display: inline-flex; }
  .mm-liste { display: none; }
  .mm-liste.offen {
    display: flex; flex-direction: column; align-items: stretch; gap: 4px; position: fixed; z-index: 40; margin-top: 44px;
    min-width: 230px; padding: 8px; background: var(--leo-karte); border: 1px solid var(--leo-linie); border-radius: var(--leo-r-l); box-shadow: var(--leo-schatten-pop);
    transform: translateX(calc(-100% + 80px));
  }
  .mm-liste > :global(*) { justify-content: flex-start; border-color: transparent; color: var(--leo-tinte); border-radius: var(--leo-r-m); }
  .mm-liste > :global(*:hover) { background: var(--leo-flaeche-leise); }
  @media (max-width: 720px) {
    .mm { display: contents; }
    .mm-knopf { display: none; }
    .mm-liste, .mm-liste.offen { display: contents; }
    .mm-liste > :global(*) { border-color: var(--leo-linie); }
  }
</style>
