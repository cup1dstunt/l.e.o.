<script lang="ts">
  // Namen einfügen für eine Runde ohne Klasse (B3, E254; gemeinsam für Schnellstart, Methoden und Gruppen, E263)
  import { namenAusText, SCHNELL_MAX_NAMEN } from '$lib/schnellstart';
  import { eingefuegt } from '$lib/namen.svelte';
  import { einteilungVerwerfen } from '$lib/ohneklasse.svelte';
  import KlassenWahl from '$lib/ui/KlassenWahl.svelte';
  let { leer = '' }: { leer?: string } = $props();
  const anzahl = $derived(namenAusText(eingefuegt.text).length);
  const mehr = $derived(eingefuegt.text.split(/\r?\n/).filter((z) => z.trim()).length > SCHNELL_MAX_NAMEN);
</script>

<KlassenWahl />
<label class="feld">Namen einfügen, eine Zeile je Person
  <textarea class="eingabe" rows="6" bind:value={eingefuegt.text} oninput={einteilungVerwerfen} placeholder={'Anna Muster\nMuster, Ben\n…'} data-test="schnell-namen"></textarea>
</label>
<p class="klein leise">Aus Excel oder IServ einfach einfügen. „Vorname Nachname“ oder „Nachname, Vorname“. {anzahl ? `${anzahl} Name${anzahl === 1 ? '' : 'n'} erkannt.` : leer}{mehr ? ` Mehr als ${SCHNELL_MAX_NAMEN} Namen gehen nicht, der Rest bleibt weg.` : ''}</p>

<style>
  .feld { display: grid; gap: 4px; margin: 8px 0; }
  textarea { width: 100%; font: inherit; }
</style>
