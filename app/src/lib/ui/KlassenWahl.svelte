<script lang="ts">
  // Klasse aus der Schulliste wählen statt Namen einzufügen (E265). Nur mit eingetragenem Schul-Briefkasten.
  // Die Namen landen nur im Namensfeld (Arbeitsspeicher), wie eingefügte Namen auch.
  import { onMount } from 'svelte';
  import { app } from '$lib/speicher.svelte';
  import { rufen } from '$lib/abgleich';
  import { briefkastenVon } from '$lib/briefkasten';
  import { alsText, type Person } from '$lib/klassenlisten';
  import { datumKurz } from '$lib/hilfen';
  import { eingefuegt } from '$lib/namen.svelte';
  import { einteilungVerwerfen } from '$lib/ohneklasse.svelte';

  const bk = app.d && briefkastenVon(app.d.einstellungen);
  let klassen = $state<{ name: string; anzahl: number }[]>([]);
  let stand = $state('');
  let wahl = $state('');
  let fehler = $state('');

  const fragen = <T,>(body: unknown) => rufen<T>('mit/klassen', { basis: bk!.adresse, schule: bk!.code, body });

  onMount(async () => {
    if (!bk) return;
    try {
      const a = await fragen<{ stand?: string; klassen: { name: string; anzahl: number }[] }>({});
      klassen = a.klassen; stand = a.stand ?? '';
    } catch (e: any) {
      // Älterer Briefkasten ohne Klassenlisten (404): nichts anzeigen
      if (e.status !== 404) fehler = 'Die Klassenlisten der Schule sind gerade nicht erreichbar. Du kannst die Namen einfügen.';
    }
  });

  async function nehmen() {
    const name = wahl;
    if (!name) return;
    fehler = '';
    try {
      const a = await fragen<{ namen: Person[] }>({ klasse: name });
      if (wahl !== name) return; // inzwischen eine andere Klasse gewählt
      eingefuegt.text = alsText(a.namen);
      einteilungVerwerfen();
    } catch (e: any) { fehler = e.status ? e.message : 'Briefkasten nicht erreichbar.'; }
  }
</script>

{#if klassen.length}
  <label class="feld">Klasse aus der Schulliste
    <select class="eingabe" bind:value={wahl} onchange={nehmen} data-test="klassenwahl">
      <option value="">– wählen –</option>
      {#each klassen as k (k.name)}<option value={k.name}>{k.name} ({k.anzahl})</option>{/each}
    </select>
  </label>
  <p class="klein leise">{stand ? `Liste vom ${datumKurz(stand)} ` : ''}{stand ? '· ' : ''}Die Namen erscheinen unten, wer fehlt, kannst du löschen.</p>
{/if}
{#if fehler}<p class="klein warn-text" role="alert">{fehler}</p>{/if}

<style>
  .feld { display: grid; gap: 4px; margin: 8px 0; max-width: 420px; }
</style>
