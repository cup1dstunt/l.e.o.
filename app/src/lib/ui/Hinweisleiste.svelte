<script lang="ts">
  import { hinweis, hinweisRueckgaengig } from '$lib/speicher.svelte';
</script>

{#if hinweis.text}
  <div class="leiste" role="status">
    <span>{hinweis.text}</span>
    {#if hinweis.rueck}
      <button onclick={hinweisRueckgaengig}>Rückgängig</button>
    {/if}
  </div>
{/if}

<style>
  .leiste {
    position: fixed; left: 50%; transform: translateX(-50%); bottom: calc(24px + env(safe-area-inset-bottom) + var(--unten, 0px));
    background: #1d2125; color: #f5f3ee; border-radius: var(--leo-r-m); padding: 10px 12px 10px 18px; display: flex; gap: 16px; align-items: center;
    box-shadow: var(--leo-schatten-pop); z-index: 60; width: max-content; max-width: calc(100vw / var(--lz, 1) - 32px); box-sizing: border-box;
    border: 1px solid transparent; zoom: var(--lz, 1);
  }
  @media (prefers-color-scheme: dark) {
    :global(:root:not([data-theme='hell'])) .leiste {
      background: var(--leo-taste); color: var(--leo-tinte); border-color: var(--leo-linie);
      box-shadow: 0 12px 32px rgba(0, 0, 0, .45);
    }
  }
  :global(:root[data-theme='dunkel']) .leiste {
    background: var(--leo-taste); color: var(--leo-tinte); border-color: var(--leo-linie);
    box-shadow: 0 12px 32px rgba(0, 0, 0, .45);
  }
  span { min-width: 0;
  }
  button { background: none; border: 0; color: #e2b23c; font-weight: 700; padding: 6px 8px; min-height: 36px; white-space: nowrap; flex: none; }
  @media (pointer: coarse) { button { min-height: var(--leo-ziel-touch); padding: 6px 12px; } }
</style>
