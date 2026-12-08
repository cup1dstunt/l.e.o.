<script lang="ts">
  // Eigene Fehlerseite statt der englischen Standardseite (EF2)
  import { page } from '$app/state';
  import Fehlerhilfe from '$lib/ui/Fehlerhilfe.svelte';
</script>

{#if page.status === 404}
  <section class="fehlerhilfe-404">
    <h1>Diese Seite gibt es nicht</h1>
    <p>Vielleicht ist die Klasse archiviert oder der Link alt.</p>
    <a class="knopf haupt" href="/">Zu Heute</a>
  </section>
{:else}
  <Fehlerhilfe meldung={page.error?.message ?? ''} />
{/if}

<style>
  .fehlerhilfe-404 { max-width: 40rem; margin: 3rem auto; padding: 1.5rem; }
</style>
