<script lang="ts">
  import { onMount } from 'svelte';
  import { app, abgleich, dienstRufen, speichern, neueId } from '$lib/speicher.svelte';
  import { vorbereiten, abholen } from '$lib/kanbanLink';
  import type { ProjektGruppe } from '$lib/typen';
  import QrCode from './QrCode.svelte';

  let { gruppe, titel, kn, aktiv }: {
    gruppe: ProjektGruppe; titel:string; kn:(id:string)=>string; aktiv:boolean
  } = $props();
  const link = $derived(gruppe.gruppenlink);
  const adresse = $derived((app.d?.einstellungen.selbstAdresse || (typeof location === 'undefined' ? '' : location.origin)).replace(/\/+$/, ''));
  const url = $derived(link ? adresse + '/m/kanban.html#' + link.geheim : '');
  let arbeitet = $state(false);
  let meldung = $state('');
  let zeigen = $state(false);
  let kopiert = $state(false);
  let zuletzt = $state('');
  $effect(()=>{ if (!aktiv) zeigen=false; });
  let laeuft = false;
  let lauf: Promise<void> | undefined;
  async function starten() {
    if (arbeitet || link) return;
    arbeitet = true;
    meldung = '';
    kopiert = false;
    try {
      const {link:neu,body} = await vorbereiten(titel,gruppe,kn);
      const r = await dienstRufen<{bis:number}>('mit/board-start',body);
      if (!laeuft || gruppe.gruppenlink) {
        await dienstRufen('mit/board-verwaltung',{id:neu.id,ende:true});
        return;
      }
      gruppe.gruppenlink = {...neu,bis:r.bis};
      speichern();
      zeigen = true;
      zuletzt = '';
    } catch (e) { meldung = (e as Error).message; }
    finally { arbeitet = false; }
  }
  async function abruf(ende=false) {
    const id = gruppe.gruppenlink?.id;
    if (!id) return;
    try {
      const r = await dienstRufen<{status:number[]}>('mit/board-verwaltung',{id,ende});
      if (gruppe.gruppenlink?.id!==id) return;
      const {geaendert,konflikte} = abholen(gruppe,r.status,neueId);
      meldung = konflikte ? 'Lokal geänderte Karten wurden übersprungen ('+konflikte+').' : '';
      zuletzt = new Date().toLocaleTimeString('de-DE');
      if (ende) { delete gruppe.gruppenlink; zeigen = false; }
      if (geaendert || ende) speichern();
    } catch (e) {
      if (gruppe.gruppenlink?.id!==id) return;
      if ((e as {status?:number}).status===410 || Date.now()>gruppe.gruppenlink.bis) {
        delete gruppe.gruppenlink;
        speichern();
        meldung = 'Gruppenlink beendet. Der letzte abgerufene Stand bleibt erhalten.';
      } else meldung = 'Abgleich unterbrochen. ' + (e as Error).message;
    }
  }
  async function beenden() {
    arbeitet = true;
    await lauf;
    await abruf(true);
    arbeitet = false;
  }
  async function kopieren() {
    try { await navigator.clipboard.writeText(url); kopiert=true; }
    catch { meldung='Bitte den Link im Textfeld kopieren.'; }
  }
  onMount(()=>{
    laeuft = true;
    function tick() {
      if (!arbeitet && !lauf && gruppe.gruppenlink && !document.hidden)
        lauf = abruf().finally(()=>lauf=undefined);
    }
    tick();
    const timer = setInterval(tick,6000);
    document.addEventListener('visibilitychange',tick);
    return ()=>{laeuft=false;clearInterval(timer);document.removeEventListener('visibilitychange',tick);};
  });
</script>

{#if aktiv && (gruppe.karten?.length || link)}
  <section class="karte">
    <div class="zeile">
      <strong class="raum">{link ? 'Gemeinsam bis '+new Date(link.bis).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'})+' Uhr' : 'Gemeinsam am Board arbeiten'}</strong>
      {#if link}
        <button class="knopf leise" aria-expanded={zeigen} onclick={()=>zeigen=!zeigen}>{zeigen?'Link ausblenden':'QR-Code & Link'}</button>
        <button class="knopf haupt" disabled={arbeitet} onclick={beenden}>Stand sichern & Link beenden</button>
      {:else if abgleich.verbunden}
        <button class="knopf haupt" disabled={arbeitet} onclick={starten}>Gruppenlink erstellen</button>
      {:else}
        <a href="/mehr#abgleich">Server verbinden</a>
      {/if}
    </div>
    {#if link}
      <p class="klein">Die Gruppe verschiebt die Karten. Zum Bearbeiten den Link beenden. {zuletzt ? 'Zuletzt abgeglichen um '+zuletzt+' Uhr.' : ''}</p>
      {#if zeigen}
        <div class="zeile">
          <QrCode text={url} groesse={152} titel="Gruppenlink" />
          <div class="raum">
            <p>Nur an {gruppe.name} geben. Wer den Link hat, kann Aufgaben und Kurznamen sehen und den Status ändern.</p>
            <input aria-label="Gruppenlink" readonly value={url} onfocus={e=>e.currentTarget.select()} />
            <button class="knopf leise" onclick={kopieren}>{kopiert?'Kopiert':'Link kopieren'}</button>
          </div>
        </div>
      {/if}
    {:else}
      <p class="klein">Acht Stunden gültig. Alle mit Link können diese Aufgaben, Material und Kurznamen sehen und Karten verschieben. Vor Stundenende hier den Stand sichern. Ohne Server die Gruppenkopie unten nutzen.</p>
    {/if}
    {#if meldung}<p role="status">{meldung}</p>{/if}
  </section>
{:else if meldung}
  <p role="status">{gruppe.name} · {meldung}</p>
{/if}
<style>
  .zeile { flex-wrap:wrap; gap:12px }
  .raum { min-width:min(100%,210px); overflow-wrap:anywhere }
  input { width:100%; min-height:42px; margin-bottom:8px }
  p { margin:8px 0 0 }
</style>
