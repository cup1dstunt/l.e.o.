<script lang="ts">
  import { onMount } from 'svelte';
  let { thema, kurs, erledigt, offen, bestaetigen, abbrechen }: {
    thema: string; kurs?: string; erledigt: string[]; offen: string[];
    bestaetigen: () => void; abbrechen: () => void;
  } = $props();
  let dialog: HTMLDialogElement;
  onMount(() => {
    dialog.showModal();
    return () => dialog.close();
  });
</script>

<dialog bind:this={dialog} oncancel={abbrechen} aria-labelledby="rueckblick">
  <strong id="rueckblick">{kurs === undefined ? 'Rückmeldung für L.E.O.' : 'Live-Rückmeldung · ' + kurs}</strong>
  <h2>{thema || 'Unterrichtsstunde'}</h2>
  <div class="stand">
    <div><b>Erledigt</b>　{erledigt.join(', ') || '–'}</div>
    <div><b>Noch offen</b>　{offen.join(', ') || '–'}</div>
  </div>
  {#if kurs === undefined}
    <p>Die unverschlüsselte Datei enthält Thema, Phasen, Zeiten aus der Planung und Häkchen. Keine Namen oder Antworten aus der Runde.</p>
  {:else}
    <p>Als Ergänzung zum Stundenstand übernehmen? Bestehende Notizen und die nächste Stunde bleiben erhalten.</p>
  {/if}
  <footer>
    <button class="knopf" onclick={abbrechen}>Abbrechen</button>
    <button class="knopf haupt" onclick={bestaetigen}>{kurs === undefined ? 'Datei speichern' : 'Stand ergänzen'}</button>
  </footer>
</dialog>

<style>
  dialog { width: min(560px, 94vw); max-height: 90dvh; padding: clamp(16px, 4vw, 28px); border: none; border-radius: var(--leo-r-l); background: var(--leo-karte); color: inherit; line-height: 1.55; overflow-wrap: anywhere; }
  dialog::backdrop { background: #11253588; }
  strong { color: var(--leo-akzent); }
  h2 { margin: 0 0 16px; }
  .stand { background: var(--leo-akzent-hell); padding: 16px; border-radius: 12px; line-height: 2; }
  footer { display: flex; flex-wrap: wrap; gap: 12px; justify-content: flex-end; }
</style>
