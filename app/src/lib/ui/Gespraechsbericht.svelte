<script lang="ts">
  import type { LeitungGespraech, LeitungKlasse } from '$lib/typen';
  import { druckblatt } from '$lib/gespraechsbericht';
  let { klasse, person, stand, eintrag, sichern }: {
    klasse: LeitungKlasse; person: number; stand: string; eintrag?: LeitungGespraech;
    sichern: (wert?: LeitungGespraech) => void;
  } = $props();
  let dialog: HTMLDialogElement;
  let blatt = $state<HTMLIFrameElement>();
  let entwurf = $state<LeitungGespraech>();
  let mitNotiz = $state(false);
  let hinweis = $state('');
  const geschuetzt = () => document.documentElement.dataset.sichtschutz === '1';

  function starten() {
    hinweis = '';
    if (geschuetzt()) { hinweis = 'Bitte zuerst den Sichtschutz ausschalten.'; return; }
    entwurf = eintrag ? {...eintrag} : {
      datum: new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Berlin'}), notiz:'', vereinbarung:'', wieder:''
    };
    mitNotiz = false;
    dialog.showModal();
  }
  function drucken() {
    if (geschuetzt() || !blatt?.contentWindow) return;
    blatt.contentWindow.print();
  }
</script>

<button type="button" class="knopf leise" onclick={starten}>Gesprächsbericht</button>
{#if hinweis}<span role="status">{hinweis}</span>{/if}
<dialog bind:this={dialog} aria-label="Gesprächsbericht" onclose={()=>entwurf=undefined}>
  {#if entwurf}
    <div class="kopf">
      <strong>Gesprächsbericht</strong>
      <button type="button" class="knopf leise" onclick={()=>dialog.close()}>Schließen</button>
    </div>
    <div class="inhalt sensibel">
      <form onsubmit={ev=>{ev.preventDefault(); if(entwurf){sichern({...entwurf});dialog.close();}}}>
        <label>Gespräch am<input type="date" class="eingabe" required bind:value={entwurf.datum}/></label>
        <label>Gesprächsnotizen<textarea rows="4" class="eingabe" bind:value={entwurf.notiz}></textarea></label>
        <label class="wahl"><input type="checkbox" bind:checked={mitNotiz}/> Notizen mitdrucken</label>
        <label>Vereinbarungen<textarea rows="4" class="eingabe" bind:value={entwurf.vereinbarung}></textarea></label>
        <label>Wiedervorlage<input type="date" class="eingabe" min={entwurf.datum} bind:value={entwurf.wieder}/></label>
        <small>Vereinbarungen und Wiedervorlage stehen auf dem Ausdruck. Speichern ersetzt den bisherigen Eintrag dieses Halbjahres.</small>
        <button type="submit" class="knopf haupt">Gespräch speichern</button>
        <button type="button" class="knopf leise" onclick={drucken}>Drucken / PDF</button>
        {#if eintrag}
          <button type="button" class="link" onclick={()=>{
            if(confirm('Gespräch und Wiedervorlage löschen?')){sichern();dialog.close();}
          }}>Eintrag löschen</button>
        {/if}
      </form>
      <iframe sandbox="allow-same-origin allow-modals" title="Druckvorschau" bind:this={blatt} srcdoc={druckblatt(klasse,person,stand,entwurf,mitNotiz)}></iframe>
    </div>
  {/if}
</dialog>

<style>
  dialog{width:min(1120px,94vw);max-width:96vw;max-height:92dvh;box-sizing:border-box;padding:1rem;border:0;border-radius:16px;background:var(--leo-papier,#f5f5ef);color:var(--leo-tinte);white-space:normal;text-align:left}
  dialog::backdrop{background:#10272988}
  .kopf{display:flex;align-items:center;justify-content:space-between;margin-bottom:.75rem}
  .inhalt{display:grid;grid-template-columns: minmax(245px, 30%) minmax(0,1fr);gap:1rem}
  form,label{display:grid;gap:.35rem;min-width:0}
  form{align-content:start;gap:.7rem}
  .wahl{display:flex;align-items:center}
  .eingabe{width:100%;min-width:0;box-sizing:border-box}
  iframe{width:100%;height:100%;min-height:64dvh;background:white;border:1px solid var(--leo-linie);box-sizing:border-box}
  :global([data-sichtschutz='1']) .inhalt{visibility:hidden}
  @media(max-width:720px){.inhalt{grid-template-columns:1fr}}
</style>
