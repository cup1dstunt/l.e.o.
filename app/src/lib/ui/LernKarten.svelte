<script lang="ts">
  // Lernlandkarten unter „Interaktiver Unterricht“ (E278): eigene Karten ohne Klasse, Karten der Klassen, Datei einlesen.
  import { goto } from '$app/navigation';
  import { app, speichern, zeige, neueId } from '$lib/speicher.svelte';
  import { neueKarte, ausDatei, stationen, MAX_DATEI } from '$lib/lernkarte';

  const d = app.d!;
  const eigene = $derived(d.einstellungen.lernkarten ?? []);
  const klassen = $derived(d.kurse.filter((k) => !k.archiviert).flatMap((k) => (k.lernkarten ?? []).map((karte) => ({ k, karte }))));
  const zahl = (n: number) => `${n} Station${n === 1 ? '' : 'en'}`;

  async function neu() {
    const k = neueKarte(neueId, 'Neue Lernlandkarte');
    d.einstellungen.lernkarten = [...eigene, k];
    speichern();
    await goto(`/lernkarte/${k.id}`);
  }
  async function einlesen(e: Event) {
    const feld = e.currentTarget as HTMLInputElement, datei = feld.files?.[0];
    feld.value = '';
    if (!datei) return;
    try {
      if (datei.size > MAX_DATEI) throw new Error('Die Datei ist zu groß.');
      const k = ausDatei(await datei.text(), neueId);
      d.einstellungen.lernkarten = [...eigene, k];
      speichern();
      zeige(`„${k.titel}“ liegt in deiner Sammlung`);
    } catch (f) { zeige((f as Error).message); }
  }
</script>

<div class="seite lernkarten">
  <section class="karte" aria-labelledby="lk-titel">
    <div class="zeile umbruch">
      <h2 id="lk-titel">Lernlandkarten</h2>
      <button class="knopf" onclick={neu} data-test="lernkarte-neu">+ Neue Lernlandkarte</button>
      <label class="pille datei">Aus Datei<input type="file" accept=".json,application/json" onchange={einlesen} /></label>
    </div>
    {#if !eigene.length && !klassen.length}
      <p class="klein leise">Der Weg durch eine Reihe mit Stationen und „Ich kann“-Punkten. In der Planung legst du sie auch direkt an einer Reihe an.</p>
    {/if}
    <ul>
      {#each eigene as k (k.id)}
        <li><a href="/lernkarte/{k.id}"><b>{k.titel || 'ohne Titel'}</b><span class="klein leise">Meine Sammlung · {zahl(stationen(k).length)}</span></a></li>
      {/each}
      {#each klassen as { k, karte } (karte.id)}
        <li><a href="/lernkarte/{karte.id}?k={k.id}"><b>{karte.titel || 'ohne Titel'}</b><span class="klein leise">{k.klasse || k.name} · {k.fach} · {zahl(stationen(karte).length)}</span></a></li>
      {/each}
    </ul>
  </section>
</div>

<style>
  :global(.arbeitsplatz ~ .lernkarten) { display: none; } /* nicht unter einem offenen Editor */
  h2 { margin: 0; margin-right: auto; }
  ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); }
  li a { display: flex; flex-direction: column; min-height: 44px; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-l); padding: 10px 12px; color: inherit; text-decoration: none; margin-top: 8px; overflow-wrap: anywhere; }
  .datei input { position: absolute; width: 1px; height: 1px; opacity: 0; }
  .datei:focus-within { outline: 2px solid var(--leo-akzent); }
</style>
