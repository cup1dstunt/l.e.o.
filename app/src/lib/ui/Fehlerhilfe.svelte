<script lang="ts">
  // Freundliche Hilfe bei einem Programmfehler (EF2): Daten liegen schon im Gerät, darum nur Wege zurück anbieten.
  import { app, exportieren, sofortSichern } from '$lib/speicher.svelte';
  let { meldung = '', nochmal }: { meldung?: string; nochmal?: () => void } = $props();
  let gesichert = $state('');
  async function sicherung() {
    try { gesichert = (await exportieren()) ? 'Sicherung heruntergeladen.' : 'Sicherung nicht möglich.'; } catch { gesichert = 'Sicherung nicht möglich.'; }
  }
  async function neuLaden() {
    await sofortSichern().catch(() => {});
    location.reload();
  }
  async function zuHeute() {
    await sofortSichern().catch(() => {});
    location.href = '/';
  }
</script>

<section class="fehlerhilfe" role="alert">
  <h1>Hier ist etwas schiefgegangen</h1>
  <p>Deine Eingaben sind im Gerät gespeichert. Meist hilft es, die Seite neu zu laden oder zu Heute zu gehen.</p>
  <div class="zeile">
    {#if nochmal}<button class="knopf haupt" onclick={nochmal}>Noch einmal versuchen</button>{/if}
    <button class={nochmal ? 'knopf' : 'knopf haupt'} onclick={neuLaden}>Neu laden</button>
    <button class="knopf leise" onclick={zuHeute}>Zu Heute</button>
    {#if app.d}<button class="knopf leise" onclick={sicherung}>Sicherung herunterladen</button>{/if}
  </div>
  {#if gesichert}<p class="klein">{gesichert}</p>{/if}
  {#if meldung}<details class="klein leise"><summary>Technische Meldung</summary><code>{meldung}</code><p><a href="/mehr#hilfe">Mehr › Hilfe › Fehlerprotokoll öffnen</a></p></details>{/if}
</section>

<style>
  .fehlerhilfe { max-width: 40rem; margin: 3rem auto; padding: 1.5rem; border: 1px solid var(--leo-linie); border-radius: 12px; background: var(--leo-flaeche, transparent); }
  h1 { font-size: 1.3rem; margin: 0 0 0.5rem; }
  .zeile { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: 1rem 0 0.5rem; }
  code { display: block; white-space: pre-wrap; word-break: break-word; margin: 0.5rem 0; }
</style>
