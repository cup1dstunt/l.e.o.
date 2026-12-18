<script lang="ts">
  // Eine Karte, gleich in der Vorschau und im Ausdruck. Schwarzweiß lesbar, nur Text.
  import { istBlatt, type Karte } from '$lib/methodenkarten';
  import BlattKarte from './BlattKarte.svelte';
  let { k, groesse }: { k: Karte; groesse: boolean } = $props();
</script>

{#if istBlatt(k.art)}
<BlattKarte {k} />
{:else}
<article class="karte" class:gross={groesse} data-art={k.art}>
  <header>
    <span class="kopf">{k.kopf}</span>
    {#if k.tag}<span class="tag" class:wahl={k.tag === 'Wahl'}>{k.tag}</span>{/if}
    {#if k.dauer}<span class="dauer">{k.dauer}</span>{/if}
  </header>
  <h3>{k.titel}</h3>
  {#if k.schritte}<ol class="schritte">{#each k.schritte as z}<li>{z}</li>{/each}</ol>{/if}
  {#if k.aufgaben}<p><b>Aufgaben</b><br />{k.aufgaben}</p>{/if}
  {#if k.auftrag}<p><b>Auftrag</b><br />{k.auftrag}</p>{/if}
  {#if k.material}<p><b>Material</b><br />{k.material}</p>{/if}
  {#if k.groesse}<p><b>Gruppengröße</b> {k.groesse}</p>{/if}
  {#if k.reihenfolge}<p class="leise">{k.reihenfolge}</p>{/if}
  {#if k.rueckkehr}<p class="rueck"><b>Zurück in der Stammgruppe</b><br />{k.rueckkehr}</p>{/if}
</article>
{/if}

<style>
  .karte { background: #fff; color: #000; border: 1px solid #000; border-radius: 6px; padding: 10px 12px; font-size: 14px; line-height: 1.35; overflow-wrap: anywhere; hyphens: auto; min-width: 0; }
  .karte.gross { font-size: 18px; padding: 14px 16px; }
  .karte header { display: flex; gap: 8px; align-items: baseline; flex-wrap: wrap; font-size: .85em; }
  .kopf { font-weight: 700; text-transform: uppercase; letter-spacing: .04em; }
  .tag { border: 1.5px solid #000; padding: 0 6px; border-radius: 4px; font-weight: 700; }
  .tag.wahl { border-style: dashed; font-weight: 500; }
  .dauer { margin-left: auto; }
  h3 { margin: 6px 0 8px; font-size: 1.25em; }
  .karte p { margin: 6px 0 0; white-space: pre-line; }
  .leise { color: #444; }
  .schritte { margin: 4px 0 0; padding-left: 1.3em; }
  .schritte li { margin: 4px 0; }
  .rueck { border-top: 1px dashed #000; padding-top: 6px; }

  @media print {
    .karte { font-size: 11.5pt; border-radius: 0; break-inside: avoid; page-break-inside: avoid; }
    .karte.gross { font-size: 16pt; }
  }
</style>
