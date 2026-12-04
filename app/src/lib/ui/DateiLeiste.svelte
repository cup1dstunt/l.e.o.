<script lang="ts">
  // Datei-Modus (E187) im Rahmen jeder Seite: beim Öffnen „Neuesten Stand einspielen?“,
  // solange etwas nicht in der Datei steht eine schmale Zeile mit „Datei speichern“. Keine Dialoge.
  import { datei, dateiModusAn, dateiSpeichern, erinnerungErledigt, dateiPruefen } from '$lib/dateimodus.svelte';
  import { wannText } from '$lib/dateimodus';
  import DateiEinspielen from './DateiEinspielen.svelte';
  import { app } from '$lib/speicher.svelte';
  import { untrack } from 'svelte';
  // Nach jedem Speichern prüfen, ob die Datei noch aktuell ist (Fingerabdruck, kein Dialog)
  $effect(() => { if (app.gespeichert && dateiModusAn()) untrack(dateiPruefen); });
  let laeuft = $state(false);
  async function speichernJetzt() { laeuft = true; try { await dateiSpeichern(); } finally { laeuft = false; } }
</script>

{#if dateiModusAn()}
  {#if !datei.erinnert}
    <section class="karte erinnerung" aria-label="Datei einspielen">
      <div class="text">
        <b>Arbeitest du mit dem USB-Stick?</b>
        <p class="klein">Spiel zuerst deine neueste Datei ein, sonst arbeitest du hier mit dem Stand {datei.merk ? `von ${wannText(datei.merk.zeit)}` : 'dieses Geräts'}.</p>
      </div>
      <div class="zeile">
        <DateiEinspielen text="Datei einspielen …" />
        <button class="knopf leise" onclick={erinnerungErledigt}>Stand hier ist aktuell</button>
      </div>
    </section>
  {:else if datei.geaendert}
    <div class="offen klein" role="status">
      <span>Noch nicht in der Datei{datei.merk ? `: Änderungen seit ${wannText(datei.merk.zeit)}` : ''}.</span>
      <button class="knopf klein" onclick={speichernJetzt} disabled={laeuft}>{laeuft ? 'Speichere …' : 'Datei speichern'}</button>
    </div>
  {/if}
{/if}

<style>
  .erinnerung { margin: 16px 32px 0; display: flex; flex-wrap: wrap; gap: 10px 16px; align-items: center; border-color: var(--leo-akzent); }
  .erinnerung .text { flex: 1 1 280px; }
  .erinnerung p { margin: 2px 0 0; line-height: 1.45; }
  .zeile { flex-wrap: wrap; gap: 8px; }
  .offen { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; margin: 12px 32px 0; padding: 6px 8px 6px 14px; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-m); background: var(--leo-flaeche-leise); }
  .offen span { flex: 1 1 200px; }
  .offen .knopf { min-height: 34px; }
  @media (max-width: 720px) { .erinnerung, .offen { margin: 12px 16px 0; } }
</style>
