<script lang="ts">
  import { onMount } from 'svelte';
  import type { Stunde } from '../stundendatei';
  import StundenInhalt from './StundenInhalt.svelte';
  let { stunde, speichern = false, bestaetigen, abbrechen }: {
    stunde: Stunde; speichern?: boolean; bestaetigen: () => void; abbrechen: () => void;
  } = $props();
  let dialog: HTMLDialogElement;
  onMount(() => {
    dialog.showModal();
    return () => dialog.close();
  });
</script>

<dialog bind:this={dialog} aria-labelledby="stunden-vorschau" oncancel={abbrechen}>
  <strong id="stunden-vorschau">{speichern ? 'Stunde für Leo Live' : 'Vorschau · Leo Live'}</strong>
  <StundenInhalt {stunde} />
  {#if speichern}
    <p>Die Datei ist unverschlüsselt. Texte, Bilder und Lösungen auf persönliche Angaben prüfen. Klassenlisten, Noten und Ergebnisse bleiben hier.</p>
  {:else}
    <p>Die Stunde bleibt bis zum Schließen, Sperren oder Neuladen im Arbeitsspeicher. Es startet keine Runde automatisch.</p>
  {/if}
  <footer>
    <button class="knopf" onclick={abbrechen}>Abbrechen</button>
    <button class="knopf haupt" onclick={bestaetigen}>{speichern ? 'Datei speichern' : 'Stunde öffnen'}</button>
  </footer>
</dialog>

<style>
  dialog { width: min(570px, 94vw); max-height: 90dvh; padding: clamp(16px, 4vw, 26px); border: none; border-radius: var(--leo-r-l); background: var(--leo-karte); color: inherit; line-height: 1.55; overscroll-behavior: contain; }
  dialog::backdrop { background: #11253588; }
  strong { display: block; color: var(--leo-akzent); margin-bottom: 12px; }
  footer { display: flex; flex-wrap: wrap; gap: 12px; justify-content: flex-end; }
</style>
