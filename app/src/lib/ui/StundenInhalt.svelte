<script lang="ts">
  import type { Stunde } from '../stundendatei';
  import { elementArt } from '../mitvorbereiten';
  import { summe } from '../ablauf';
  let { stunde, aktiv = false, gesperrt = false }: { stunde: Stunde; aktiv?: boolean; gesperrt?: boolean } = $props();
  const anzahl = $derived(stunde.aktivitaeten.length);
  import { untrack } from 'svelte';
  import { anfang, abhaken, begleitungWechseln, restMs, timerAktion, timerStarten, type Begleitung } from '../liveAblauf';
  import { begleitungen } from '../liveStunde';
  import { rueckblick, rueckdatei } from '../liveRueckmeldung';
  import { stundenDownload } from '../stundenDownload';
  import LiveRueckblick from './LiveRueckblick.svelte';

  let b = $state.raw(untrack(() => (aktiv && begleitungen.get(stunde)) || anfang(stunde.phasen)));
  let jetzt = $state(Date.now());
  let brett = $state<HTMLDialogElement>();
  let exportOffen = $state(false);
  const rest = $derived(b.uhr ? Math.ceil(restMs(b.uhr, jetzt) / 1000) : 0);
  const zweistellig = (n: number) => String(n).padStart(2, '0');

  function setzen(neu: Begleitung) {
    jetzt = Date.now();
    b = neu;
    begleitungen.set(stunde, neu);
  }
  $effect(() => {
    const u = b.uhr;
    if (!u || u.seit === null) return;
    const t = setInterval(() => {
      jetzt = Date.now();
      if (!restMs(u, jetzt)) clearInterval(t);
    }, 250);
    return () => clearInterval(t);
  });
  function herunterladen() {
    stundenDownload('Unterricht.leo-rueckmeldung', rueckdatei(stunde, b.erledigt));
    exportOffen = false;
  }
</script>

{#snippet zeit()}
  {#if b.uhr}
    <strong role="timer">{zweistellig(Math.floor(rest / 60))}:{zweistellig(rest % 60)}</strong>
  {/if}
{/snippet}
{#snippet steuern()}
  {#if b.uhr}
    {#if rest}
      <button class="knopf" onclick={() => setzen(timerAktion(b, b.uhr?.seit === null ? 'weiter' : 'pause', Date.now()))}>{b.uhr.seit === null ? 'Fortsetzen' : 'Pause'}</button>
    {/if}
    <button class="knopf" onclick={() => setzen(timerAktion(b, 'mehr', Date.now()))}>+2 min</button>
  {/if}
{/snippet}

{#snippet element(i: number)}
  {@const a = stunde.aktivitaeten[i]}
  {@const titel = elementArt(a) + ' · ' + a.titel}
  {#if aktiv && !gesperrt}
    <a class="knopf" href={'/schnellstart?stunde=' + i}>{titel}</a>
  {:else}
    <span>{titel}</span>
  {/if}
{/snippet}

<div class="plan">
  <h2>{stunde.thema || 'Unterrichtsstunde'}</h2>
  <div class="leise">{stunde.phasen.length ? summe(stunde.phasen) + ' Minuten · ' : ''}{anzahl} {anzahl === 1 ? 'Aktivität' : 'Aktivitäten'}</div>
  {#if stunde.ziel}<div><b>Ziel</b> {stunde.ziel}</div>{/if}
  {#if stunde.tafel}<div><b>Tafelauftrag</b> {stunde.tafel}</div>{/if}
  {#if stunde.phasen.length || anzahl}
    <div class="ablauf">
      {#each stunde.phasen as p, i}
        <div class="phase" class:begleitet={b.sichtbar} class:aktuell={b.uhr?.phase === i}>
          {#if b.sichtbar}
            <input type="checkbox" aria-label={p.titel + ' erledigt'} checked={b.erledigt[i]} onchange={() => setzen(abhaken(b, i))} />
          {/if}
          <span>{p.min} min</span>
          <div class="schritt">{p.titel}
            {#each stunde.zuordnung as phase, j}
              {#if phase === i}{@render element(j)}{/if}
            {/each}
          </div>
          {#if b.sichtbar}
            <div class="steuerung">
              {#if b.uhr?.phase === i}
                {@render zeit()}{@render steuern()}
              {:else}
                <button class="knopf" onclick={() => setzen(timerStarten(b, stunde.phasen, i, Date.now()))}>Timer starten</button>
              {/if}
            </div>
          {/if}
        </div>
      {/each}
      {#each stunde.zuordnung as phase, j}
        {#if phase === null}{@render element(j)}{/if}
      {/each}
    </div>
  {/if}
</div>

{#if aktiv && (stunde.tafel || stunde.phasen.length)}
  <div class="aktionen">
    {#if stunde.tafel}
      <button class="knopf" onclick={() => brett?.showModal()}>Auftrag an die Tafel</button>
      <dialog class="brett" bind:this={brett} aria-label="Tafelauftrag">
        <header><b>{b.uhr ? stunde.phasen[b.uhr.phase].titel : ''}</b>{@render zeit()}</header>
        <p>{stunde.tafel}</p>
        <footer>
          <button class="knopf" onclick={() => brett?.close()}>Zur Stunde</button>
          {@render steuern()}
          {#if !gesperrt}
            {#each stunde.zuordnung as phase, j}
              {#if !b.uhr || phase === null || b.uhr.phase === phase}{@render element(j)}{/if}
            {/each}
          {/if}
        </footer>
      </dialog>
    {/if}
    {#if b.sichtbar}
      <button class="knopf" onclick={() => (exportOffen = true)}>Rückmeldung speichern</button>
    {/if}
    {#if stunde.phasen.length}
      <button class="knopf" onclick={() => setzen(begleitungWechseln(b))}>{b.sichtbar ? 'Begleitung aus' : 'Ablauf begleiten'}</button>
    {/if}
  </div>
  {#if exportOffen}
    <LiveRueckblick thema={stunde.thema} {...rueckblick(stunde.phasen, b.erledigt)} bestaetigen={herunterladen} abbrechen={() => (exportOffen = false)} />
  {/if}
{/if}

<style>
  .aktionen, .steuerung, header, footer { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
  .aktionen { margin-top: 16px; }
  .phase.begleitet { width: 100%; box-sizing: border-box; padding: 8px; grid-template-columns: auto 7ch minmax(0, 1fr) auto; align-items: center; }
  .aktuell { background: var(--leo-karte); outline: 2px solid var(--leo-akzent); border-radius: 10px; }
  input { width: 20px; height: 20px; accent-color: var(--leo-akzent); }
  strong { font-size: 24px; font-variant-numeric: tabular-nums; }
  @media (max-width: 900px) {
    .phase.begleitet { grid-template-columns: auto 6ch minmax(0, 1fr); gap: 8px; }
    .steuerung { grid-column: 1 / -1; }
  }
  /* Die Tafel verwendet bereits Viewport-Einheiten. Die Live-Vergrößerung hier ausgleichen. */
  .brett[open] { zoom: calc(1 / var(--lz, 1)); display: flex; flex-direction: column; justify-content: space-between; gap: 4vh; box-sizing: border-box; width: 100vw; height: 100dvh; max-width: none; max-height: none; padding: 5vw; border: 0; background: var(--leo-akzent-hell); color: var(--leo-tinte); overflow-wrap: anywhere; }
  header { justify-content: space-between; font-size: max(20px, 2vw); color: var(--leo-akzent); }
  header strong { font-size: max(32px, 4vw); }
  .brett p { font-size: max(30px, 5.1vw); font-weight: 700; line-height: 1.24; margin: 0; white-space: pre-line; }
  .brett .knopf { font-size: max(16px, 1.45vw); padding: max(10px, .8vw) max(16px, 1.4vw); }
  .brett a { color: var(--leo-karte); background: var(--leo-akzent); }
  footer { position: sticky; bottom: 0; background: var(--leo-akzent-hell); }
  .plan, .ablauf { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; overflow-wrap: anywhere; white-space: pre-line; }
  h2 { margin: 0; font-size: 1.35em; }
  .ablauf { background: var(--leo-akzent-hell); padding: 16px; border-radius: var(--leo-r-l); justify-items: start; }
  .phase { display: grid; grid-template-columns: 7ch minmax(0, 1fr); gap: 12px; align-items: baseline; font-variant-numeric: tabular-nums; }
  .schritt { display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px 16px; }
  .knopf { white-space: normal; max-width: 100%; }
</style>
