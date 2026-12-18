<script lang="ts">
  // Eine Karte, gleich in der Vorschau und im Ausdruck. Schwarzweiß lesbar, nur Text.
  import type { Karte } from '$lib/methodenkarten';
  let { k, groesse }: { k: Karte; groesse: boolean } = $props();
</script>

{#if k.art === 'grafiz'}
<article class="karte blatt" data-art="grafiz" aria-label="Grafiz-Blatt">
  <div class="kopfzeile">
    <div class="feld"><span class="etikett">Titel</span><b class="titel">{k.titel}</b></div>
    <div class="feld"><span class="etikett">Name/n</span></div>
  </div>
  {#if k.auftrag}<p class="auftrag"><b>Auftrag</b> {k.auftrag}</p>{/if}
  <div class="mitte">
    <div class="grafik"><span class="etikett">Grafische Umsetzung</span></div>
    <div class="notizen">
      <span class="etikett">Notizen</span>
      <p class="klein">Drei Kernaussagen:</p>
      <ol><li></li><li></li><li></li></ol>
      <p class="klein">Tipps und Hinweise für andere:</p>
    </div>
  </div>
  <div class="zusammen">
    <span class="etikett">Zusammenfassung in eigenen Worten</span>
  </div>
  {#if k.fussnote}<small class="fuss">{k.fussnote}</small>{/if}
</article>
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
  .blatt { display: flex; flex-direction: column; gap: 8px; min-height: 420px; font-size: 14px; }
  .kopfzeile { display: grid; grid-template-columns: 1.4fr 1fr; gap: 8px; }
  .feld, .grafik, .notizen, .zusammen { border: 1px solid #000; padding: 6px 8px; min-width: 0; }
  .feld { min-height: 2.6em; }
  .etikett { display: block; font-size: .78em; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; }
  .titel { display: block; font-size: 1.1em; }
  .mitte { flex: 1; display: grid; grid-template-columns: 2fr 1fr; gap: 8px; min-height: 220px; }
  .notizen ol { margin: 4px 0 8px; padding-left: 1.4em; } .notizen li { min-height: 2.2em; border-bottom: 1px dotted #000; }
  .klein { margin: 6px 0 0; font-size: .85em; }
  .zusammen { flex: none; min-height: 7em; background-image: repeating-linear-gradient(transparent 0 1.7em, #999 1.7em calc(1.7em + 1px)); }
  .zusammen .etikett { background: #fff; display: inline-block; }
  .auftrag { margin: 0; }
  .fuss { color: #444; }
  .rueck { border-top: 1px dashed #000; padding-top: 6px; }

  @media print {
    .blatt { min-height: 255mm; font-size: 12pt; }
    .karte { font-size: 11.5pt; border-radius: 0; break-inside: avoid; page-break-inside: avoid; }
    .karte.gross { font-size: 16pt; }
  }
</style>
