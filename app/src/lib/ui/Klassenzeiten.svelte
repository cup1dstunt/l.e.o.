<script lang="ts">
  import type { Klassenzeiten, LeitungKlasse } from '$lib/typen';
  import { voraussetzung } from '$lib/klassenzeiten';
  let { klasse, zeiten, speichern }: {
    klasse: LeitungKlasse; zeiten?: Klassenzeiten; speichern: (wert?: Klassenzeiten)=>void;
  } = $props();
  let dialog: HTMLDialogElement;
  let entwurf = $state<Klassenzeiten>({});
  let bestaetigt = $state(false);
  let fehler = $state('');
  const grund = $derived(voraussetzung(klasse));
  const ganz = () => ({von:klasse.von,bis:klasse.bis});
  function bearbeiten() {
    entwurf = Object.fromEntries(klasse.schueler.map(s=>[s.untisId,
      zeiten?.[s.untisId]?.map(z=>({...z})) ?? [ganz()]]));
    bestaetigt = false;
    fehler = '';
    dialog.showModal();
  }
  function uebernehmen() {
    if (!bestaetigt || grund) return;
    for (const s of klasse.schueler) {
      const zeilen = entwurf[s.untisId];
      if (!zeilen?.length || zeilen.some((z,i)=>!z.von || !z.bis || z.von > z.bis ||
          z.von < klasse.von || z.bis > klasse.bis || (i>0 && zeilen[i-1].bis >= z.von))) {
        fehler = 'Bitte die Zeiträume für '+s.vorname+' '+s.nachname+' in zeitlicher Reihenfolge ohne Überschneidung eintragen.';
        return;
      }
    }
    speichern($state.snapshot(entwurf));
    dialog.close();
  }
</script>

<div class="zeile wrap">
  <button class="knopf leise" type="button" onclick={bearbeiten}>Klassenzugehörigkeit</button>
  <span class="klein leise">{zeiten ? 'Bestätigte Zeiträume' : 'Fehlquoten für das ganze Halbjahr bis zum Abgleich'}</span>
</div>
<dialog bind:this={dialog} aria-label="Klassenzugehörigkeit">
  <form class="sensibel" onsubmit={ev=>{ev.preventDefault();uebernehmen();}}>
    <header class="zeile wrap">
      <strong>Klassenzugehörigkeit · {klasse.name}</strong>
      <button type="button" class="knopf leise" onclick={()=>dialog.close()}>Schließen</button>
    </header>
    {#if grund}
      <p>{grund}</p>
    {:else}
      <p>Das ganze Halbjahr ist vorausgewählt. Ändere nur Eintritte und Abgänge. Der erste und der letzte Tag zählen mit.</p>
      <div class="personen">
        {#each klasse.schueler as s}
          <div class="person">
            <b>{s.nachname}, {s.vorname}</b>
            <div>
              {#each entwurf[s.untisId] ?? [] as z,i}
                <div class="daten">
                  <label>Von<input type="date" class="eingabe" required min={klasse.von} max={klasse.bis} bind:value={z.von}/></label>
                  <label>Bis<input type="date" class="eingabe" required min={z.von || klasse.von} max={klasse.bis} bind:value={z.bis}/></label>
                  {#if i>0}<button type="button" class="link" onclick={()=>entwurf[s.untisId].splice(i,1)}>Entfernen</button>{/if}
                </div>
              {/each}
              <button type="button" class="link klein" onclick={()=>entwurf[s.untisId].push({von:'',bis:klasse.bis})}>Wiedereintritt ergänzen</button>
            </div>
          </div>
        {/each}
      </div>
      <label class="wahl"><input type="checkbox" bind:checked={bestaetigt}/>
        Die Liste und Zeiträume stimmen. Der Klassenplan gilt für alle während ihrer Zugehörigkeit. Plan und Fehlzeiten sind bis zum Vortag des Abrufs vollständig.</label>
      {#if fehler}<p role="alert">{fehler}</p>{/if}
      <button class="knopf haupt" disabled={!bestaetigt}>Zeiträume übernehmen</button>
    {/if}
    {#if zeiten}
      <button class="knopf leise" type="button" onclick={()=>{
        if(confirm('Gespeicherte Zeiträume dieser Klasse löschen und wieder das ganze Halbjahr auswerten?')){speichern();dialog.close();}
      }}>Zeiträume zurücksetzen</button>
    {/if}
  </form>
</dialog>

<style>
  dialog{width:min(800px,94vw);max-height:92dvh;box-sizing:border-box;padding:1.2rem;border:0;border-radius:16px;background:var(--leo-karte);color:var(--leo-tinte)}
  dialog::backdrop{background:#10272988}
  header{justify-content:space-between}
  .personen{max-height:48dvh;overflow:auto;border-block:1px solid var(--leo-linie)}
  .person{display:grid;grid-template-columns: minmax(0,1fr) minmax(0,2fr);gap:10px;padding:.65rem 0;border-bottom:1px solid var(--leo-linie);overflow-wrap:anywhere}
  .daten,.wahl{display:flex;align-items:center;gap:.65rem}
  .daten{flex-wrap:wrap;margin-bottom:.3rem}
  .daten label{display:grid;gap:4px;font-size:var(--leo-text-s)}
  .wahl{margin:1rem 0}
  @media(max-width:640px){.person{grid-template-columns:1fr}}
</style>
