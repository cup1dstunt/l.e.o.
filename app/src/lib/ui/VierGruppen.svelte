<script lang="ts">
  // Vier Gruppen (E292, W14): 16 Wörter antippen, vier passende prüfen. Ohne Teams und Punkte.
  import { gruppePruefen, type Gruppe } from '$lib/sprechkarten';
  let { gruppen }: { gruppen: Gruppe[] } = $props();
  const mischen = (l: string[]) => l.map((w) => [Math.random(), w] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  // svelte-ignore state_referenced_locally
  const worte = mischen(gruppen.flatMap((g) => g.worte));
  let wahl = $state<string[]>([]);
  let gefunden = $state<number[]>([]);
  let meldung = $state('');
  const offen = $derived(worte.filter((w) => !gefunden.some((i) => gruppen[i].worte.includes(w))));

  function tippen(w: string) {
    meldung = '';
    if (wahl.includes(w)) wahl = wahl.filter((x) => x !== w);
    else if (wahl.length < 4) wahl = [...wahl, w];
  }
  function pruefen() {
    const r = gruppePruefen(gruppen, wahl);
    if (r.treffer === null) { meldung = r.knapp ? 'One away!' : 'Not a group.'; return; }
    gefunden = [...gefunden, r.treffer];
    wahl = [];
    meldung = gefunden.length === 4 ? 'All four groups found.' : '';
  }
</script>

<div class="vg" lang="en">
  {#each gefunden as i (i)}<p class="fertig"><b>{gruppen[i].name}</b> {gruppen[i].worte.join(' · ')}</p>{/each}
  <div class="raster">
    {#each offen as w (w)}<button type="button" aria-pressed={wahl.includes(w)} onclick={() => tippen(w)}>{w}</button>{/each}
  </div>
  <p class="meldung" role="status">{meldung}</p>
  <div class="zeile wrap mitte">
    <button type="button" class="knopf haupt" disabled={wahl.length !== 4} onclick={pruefen}>Check</button>
    <button type="button" class="knopf" disabled={gefunden.length === 4} onclick={() => { gefunden = [0, 1, 2, 3]; wahl = []; meldung = ''; }}>Show solution</button>
  </div>
</div>

<style>
  .vg { display: grid; gap: 1.5vmin; width: min(100%, 140vmin); }
  .raster { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 1vmin; }
  .raster button { font: inherit; font-size: clamp(14px, 3vmin, 48px); min-height: 11vmin; border: 2px solid var(--leo-linie); border-radius: var(--leo-r-m); background: var(--leo-karte); color: var(--leo-tinte); cursor: pointer; overflow-wrap: anywhere; }
  .raster button[aria-pressed='true'] { border-color: var(--leo-akzent); background: var(--leo-akzent-hell); font-weight: 700; }
  .fertig { margin: 0; padding: 1.5vmin; border-radius: var(--leo-r-m); background: var(--leo-akzent-hell); font-size: clamp(14px, 3vmin, 48px); }
  .meldung { margin: 0; min-height: 1.4em; font-size: 3vmin; }
  .mitte { justify-content: center; }
</style>
