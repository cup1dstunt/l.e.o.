<script lang="ts">
  // Kettengeschichte (E292, W15): an der Tafel steht nur der letzte Satz. Die Lehrkraft tippt den nächsten ein.
  let { anfang }: { anfang: string } = $props();
  // svelte-ignore state_referenced_locally
  let saetze = $state([anfang]);
  let neu = $state('');
  let alles = $state(false);
  function weiter(e: Event) {
    e.preventDefault();
    if (!neu.trim()) return;
    saetze = [...saetze, neu.trim()];
    neu = '';
  }
</script>

<div class="kg" lang="en">
  {#if alles}
    <p class="geschichte">{saetze.join(' ')}</p>
    <button type="button" class="knopf" onclick={() => (alles = false)}>Weiterschreiben</button>
  {:else}
    <p class="nr">Sentence {saetze.length}</p>
    <p class="letzter">{saetze.at(-1)}</p>
    <form onsubmit={weiter}>
      <input type="text" maxlength="200" autocomplete="off" aria-label="Nächster Satz" placeholder="Next sentence …" bind:value={neu} />
      <button class="knopf haupt" disabled={!neu.trim()}>Weiter</button>
    </form>
    <button type="button" class="knopf" onclick={() => (alles = true)}>Ganze Geschichte zeigen</button>
  {/if}
</div>

<style>
  .kg { display: grid; gap: 2vmin; width: min(100%, 130vmin); justify-items: center; }
  p { margin: 0; }
  .nr { font-size: 2.5vmin; color: var(--leo-leise); }
  .letzter { font-size: 5vmin; line-height: 1.25; }
  .geschichte { font-size: 3.5vmin; line-height: 1.4; text-align: left; }
  form { display: flex; gap: 1vmin; width: 100%; }
  input { flex: 1; min-width: 0; font: inherit; font-size: 2.5vmin; padding: 1.2vmin; border: 2px solid var(--leo-linie); border-radius: var(--leo-r-m); background: var(--leo-karte); color: var(--leo-tinte); }
</style>
