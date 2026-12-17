<script lang="ts">
  // Sichtbare Konfliktbehandlung beim Abgleich: verworfene Fassungen bleiben wiederherstellbar.
  import { app, konfliktWiederherstellen, konfliktVerwerfen } from '$lib/speicher.svelte';
  import { sichtschutz } from '$lib/sichtschutz.svelte';
  import { konfliktBeschreiben, konfliktVeraltet } from '$lib/konflikte';

  const liste = $derived(app.d?.konflikte ?? []);
  let arbeitet = $state('');
  let fehler = $state('');
  let verwerfenFrage = $state('');

  async function wiederherstellen(id: string) {
    arbeitet = id;
    fehler = '';
    try {
      const f = await konfliktWiederherstellen(id);
      if (f) fehler = f;
    } finally { arbeitet = ''; }
  }
  async function verwerfen(id: string) {
    arbeitet = id;
    fehler = '';
    try {
      await konfliktVerwerfen(id);
      verwerfenFrage = '';
    } finally { arbeitet = ''; }
  }
  const wann = (iso: string) => new Date(iso).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
</script>

{#if liste.length}
  <section class="karte konflikte" aria-labelledby="konflikt-titel">
    <h2 id="konflikt-titel">Konflikte beim Abgleich</h2>
    {#if sichtschutz.an}
      <p>Sichtschutz aktiv. Zum Prüfen der Konflikte den Sichtschutz ausschalten.</p>
    {:else}
    <p class="klein leise">Auf zwei Geräten wurde gleichzeitig geändert. Eine Fassung gilt, die andere ist hier aufbewahrt und kann wiederhergestellt werden. Der Konflikt wird mit deinem Konto abgeglichen, damit du ihn auf jedem Gerät siehst.</p>
    {#if fehler}<p class="klein warn">{fehler}</p>{/if}
    <ul class="liste">
      {#each liste as k (k.id)}
        {@const b = konfliktBeschreiben(app.d, k)}
        {@const geaendert = !app.d || konfliktVeraltet(app.d, k)}
        <li class="konflikt">
          <div class="kopf">
            <b>{b.titel}</b>
            <span class="klein leise">{wann(k.erstellt)}</span>
          </div>
          <p class="klein">Gilt: <b>{b.gilt}</b> · Verworfen: <b class="verworfen">{b.verworfen}</b></p>
          <p class="klein leise">
            {geaendert ? 'Inzwischen geändert. Bitte prüfe den aktuellen Eintrag direkt. Die verworfene Fassung bleibt erhalten.' : k.grund === 'loeschung-gegen-aenderung'
              ? 'Ein Gerät hat gelöscht, das andere geändert. Die Löschung gilt; die geänderte Fassung bleibt wiederherstellbar.'
              : 'Beide Geräte haben gleichzeitig geändert. Die neuere Fassung gilt; die andere bleibt wiederherstellbar.'}
          </p>
          <div class="zeile wrap">
            <button class="knopf haupt" disabled={!!arbeitet || geaendert} onclick={() => wiederherstellen(k.id)}>{arbeitet === k.id ? 'Stelle wieder her …' : 'Verworfene Fassung wiederherstellen'}</button>
            {#if verwerfenFrage === k.id}
              <button class="knopf leise warn" disabled={!!arbeitet} onclick={() => verwerfen(k.id)}>Wirklich verwerfen</button>
              <button class="knopf leise" onclick={() => (verwerfenFrage = '')}>Abbrechen</button>
            {:else}
              <button class="knopf leise" onclick={() => (verwerfenFrage = k.id)}>Verwerfen …</button>
            {/if}
          </div>
        </li>
      {/each}
    </ul>
    {/if}
  </section>
{/if}

<style>
  .konflikte { border-left: 4px solid var(--warn, #b45309); }
  .liste { list-style: none; padding: 0; margin: 12px 0 0; display: grid; gap: 10px; }
  .konflikt { border: 1px solid var(--linie, #ddd); border-radius: 8px; padding: 10px 12px; }
  .kopf { display: flex; justify-content: space-between; gap: 8px; flex-wrap: wrap; align-items: baseline; }
  .verworfen { color: var(--warn, #b45309); }
  p { margin: 4px 0; line-height: 1.45; }
</style>
