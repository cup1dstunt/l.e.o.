<script lang="ts">
  // Seitenleiste rechts für das Stundenblatt (P28, E224). Breiter PC: neben der Liste, Rest der Seite bleibt bedienbar.
  // iPad und schmaler: schwebt über der Seite, Antippen daneben schließt (wie die Werkzeugfenster, E175).
  import type { Snippet } from 'svelte';
  let { onzu, children }: { onzu: () => void; children: Snippet } = $props();
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && !document.querySelector('dialog[open]') && onzu()} />
<div class="hg" role="presentation" onclick={(e) => e.target === e.currentTarget && onzu()}></div>
<aside class="rahmen">{@render children()}</aside>

<style>
  .rahmen { position: fixed; top: 0; right: 0; bottom: 0; width: min(560px, 100vw); background: var(--leo-karte); border-left: 1px solid var(--leo-linie); box-shadow: var(--leo-schatten-pop); overflow-y: auto; padding: 18px 22px 40px; z-index: 40; }
  .hg { position: fixed; inset: 0; background: rgba(29, 33, 37, .25); z-index: 39; }
  @media (min-width: 1500px) { .hg { display: none; } }
  @media (max-width: 720px) { .rahmen { bottom: calc(64px + env(safe-area-inset-bottom)); padding: 14px 14px 30px; } }
</style>
