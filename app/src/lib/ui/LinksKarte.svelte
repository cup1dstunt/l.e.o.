<script lang="ts">
  import { app, speichern, zeige, neueId } from '$lib/speicher.svelte';
  import { linkSaeubern } from '$lib/schullinks';
  const links = $derived(app.d?.einstellungen.schulLinks ?? []);
  let titel = $state('');
  let url = $state('');
  let fehler = $state('');
  function dazu(e: Event) {
    e.preventDefault();
    const u = linkSaeubern(url);
    if (!u) return (fehler = 'Das ist keine Adresse, z. B. osz-lus.de/formulare');
    app.d!.einstellungen.schulLinks = [...links, { id: neueId(), titel: titel.trim() || new URL(u).hostname || u, url: u }];
    titel = url = fehler = '';
    speichern();
  }
  function weg(id: string) {
    const alt = links;
    app.d!.einstellungen.schulLinks = alt.filter((l) => l.id !== id);
    speichern();
    zeige('Link entfernt', () => { app.d!.einstellungen.schulLinks = alt; speichern(); });
  }
</script>

<p class="klein leise">Methodenhandbuch, Formulare, Notenspiegel: einmal hier ablegen, mit einem Tipp öffnen. Die Links liegen nur auf deinen Geräten. An der Tafel kannst du unter „Links“ einen als QR-Code für die Klasse zeigen.</p>
{#each links as l (l.id)}
  <div class="zeile">
    <a class="knopf raum" href={l.url} target="_blank" rel="noopener noreferrer">{l.titel} ↗</a>
    <button class="knopf leise" aria-label="{l.titel} entfernen" onclick={() => weg(l.id)}>×</button>
  </div>
{/each}
<form class="neu" onsubmit={dazu}>
  <input class="eingabe" bind:value={titel} maxlength="60" placeholder="Name" aria-label="Name des Links" />
  <input class="eingabe" bind:value={url} placeholder="Adresse" aria-label="Adresse des Links" inputmode="url" autocapitalize="none" spellcheck="false" />
  <button class="knopf" type="submit" disabled={!url.trim()}>Hinzufügen</button>
</form>
{#if fehler}<p class="klein warn" role="alert">{fehler}</p>{/if}

<style>
  .zeile { display: flex; gap: 8px; }
  .zeile a { overflow-wrap: anywhere; }
  .neu { display: flex; flex-wrap: wrap; gap: 8px; }
  .neu .eingabe { flex: 1 1 180px; }
  p { margin: 0; }
  .warn { color: var(--leo-warnung); }
</style>
