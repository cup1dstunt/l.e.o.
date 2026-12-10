<script lang="ts">
  // Suche mit Strg+K / ⌘K (E90): Schüler, Klassen, Seiten, Inhalte und Schnellaktionen
  import { goto } from '$app/navigation';
  import { app } from '$lib/speicher.svelte';
  import { sichtschutz, sichtschutzUmschalten } from '$lib/sichtschutz.svelte';
  import { schnell } from '$lib/schnellnotiz.svelte';
  import { suchen, type SuchTreffer } from '$lib/suche';

  let { offen = $bindable() }: { offen: boolean } = $props();
  let q = $state('');
  let aktiv = $state(0);
  let feld = $state<HTMLInputElement>();
  $effect(() => { if (offen) { q = ''; aktiv = 0; setTimeout(() => feld?.focus(), 0); } });

  const treffer = $derived(app.d ? suchen(app.d, q, { sichtschutzAn: sichtschutz.an }) : []);

  function ausfuehren(item: SuchTreffer) {
    offen = false;
    if (item.aktion) {
      if (item.aktion.art === 'sichtschutz') {
        sichtschutzUmschalten();
      } else if (item.aktion.art === 'notiz') {
        schnell.text = item.aktion.text;
        schnell.offen = true;
      }
      return;
    }
    if (item.href) goto(item.href);
  }

  function taste(e: KeyboardEvent) {
    if (e.key === 'ArrowDown') { aktiv = Math.min(treffer.length - 1, aktiv + 1); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { aktiv = Math.max(0, aktiv - 1); e.preventDefault(); }
    else if (e.key === 'Enter' && treffer[aktiv]) ausfuehren(treffer[aktiv]);
    else if (e.key === 'Escape') offen = false;
  }
</script>

{#if offen}
  <div class="hintergrund oben" role="presentation" onclick={(e) => e.target === e.currentTarget && (offen = false)}>
    <div class="schweben suche" role="dialog" aria-label="Suche">
      <input class="eingabe" bind:this={feld} bind:value={q} oninput={() => (aktiv = 0)} onkeydown={taste} placeholder="Schüler, Klasse, Stoff, Notiz oder „notiz …“ / „sichtschutz“ …" />
      <ul>
        {#each treffer as t, i}
          <li><button class:aktiv={i === aktiv} onmouseenter={() => (aktiv = i)} onclick={() => ausfuehren(t)}><b class:sensibel={t.sensibel} class:sensibel-mehr={t.sensibelMehr}>{t.text}</b><span class="leise klein">{t.neben}</span></button></li>
        {/each}
        {#if treffer.length === 0}<li class="leise klein leer">Nichts gefunden.</li>{/if}
      </ul>
      <p class="klein leise"><kbd class="taste">↑</kbd> <kbd class="taste">↓</kbd> wählen · <kbd class="taste">Enter</kbd> öffnen · <kbd class="taste">Esc</kbd> schließen · Tipps: „notiz …“, „sichtschutz“</p>
    </div>
  </div>
{/if}

<style>
  .oben { place-items: start center; padding-top: 12vh; }
  .suche { width: min(560px, 100%); padding: 12px; }
  .suche > input { width: 100%; font-size: 16px; min-height: 48px; }
  ul { list-style: none; padding: 0; margin: 8px 0; max-height: 50vh; overflow: auto; }
  li button { width: 100%; display: flex; justify-content: space-between; gap: 12px; background: none; border: 0; padding: 10px 12px; border-radius: var(--leo-r-m); text-align: left; }
  li button.aktiv { background: var(--leo-akzent-hell); }
  .leer { padding: 10px 12px; }
  p { margin: 4px 8px; }
</style>
