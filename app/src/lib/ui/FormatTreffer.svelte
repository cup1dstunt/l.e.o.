<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { formatTreffer } from '../formatsuche';
  let { eintrag, children }: { eintrag?: ReturnType<typeof formatTreffer>[number]; children: Snippet } = $props();
</script>

<div class="fund">
  <div class="info">
    {#if eintrag}
      <b>{eintrag.name}</b>
      <span class="klein">{eintrag.dauer}{eintrag.form ? ' · ' + eintrag.form : ''}</span>
      <div>{eintrag.beschreibung}</div>
    {:else}
      <b>Kein passendes Format</b>
      <div>Ändere die Suche oder zeige wieder alle Formate.</div>
    {/if}
  </div>
  {@render children()}
</div>

<style>
  .fund { display:flex; flex-wrap:wrap; align-items:center; gap:12px 16px; padding:16px 18px; margin: 0 0 12px; background:var(--leo-akzent-hell); border:1px solid var(--leo-akzent); border-radius:var(--leo-r-l); line-height:1.55; }
  .info { flex:1 1 330px; overflow-wrap:anywhere; min-width:0; }
  b { font-size:18px; margin-right:12px; }
  .fund > :global(button) { max-width:100%; white-space:normal; }
</style>
