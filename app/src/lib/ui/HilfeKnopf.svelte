<script lang="ts">
  // Fragezeichen mit Hilfekarte zu einer Mitmach-Art (Phase 2, P2-2). Funktioniert per Tipp, Klick, Enter/Leertaste und Fokus.
  // Escape oder ein Tipp daneben schließt, der Fokus geht zurück an den Knopf. Escape wird abgefangen, damit ein umgebendes
  // Fenster (z. B. das Stundenblatt) nicht mit schließt.
  import type { MitArt } from '$lib/typen';
  import { MIT_HILFE } from '$lib/mithilfe';
  import { artName } from '$lib/mitmachen';
  import { tick } from 'svelte';
  let { art, klein = false }: { art: MitArt; klein?: boolean } = $props();
  const h = $derived(MIT_HILFE[art]);
  const name = $derived(artName(art));
  let offen = $state(false);
  let knopf: HTMLButtonElement | undefined = $state();
  let karte: HTMLElement | undefined = $state();
  const id = `hilfe-${Math.random().toString(36).slice(2, 8)}`;

  async function auf(e: Event) {
    e.stopPropagation(); e.preventDefault();
    offen = true;
    await tick();
    karte?.focus();
  }
  function zu() { offen = false; knopf?.focus(); }
  function taste(e: KeyboardEvent) {
    if (!offen) return;
    if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); zu(); }
    else if (e.key === 'Tab' && karte) {
      const f = [...karte.querySelectorAll<HTMLElement>('button, [href], [tabindex]:not([tabindex="-1"])')];
      if (!f.length) { e.preventDefault(); return; }
      const erst = f[0], letzt = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === erst || document.activeElement === karte)) { e.preventDefault(); letzt.focus(); }
      else if (!e.shiftKey && document.activeElement === letzt) { e.preventDefault(); erst.focus(); }
    }
  }
  $effect(() => {
    if (!offen) return;
    window.addEventListener('keydown', taste, true);
    return () => window.removeEventListener('keydown', taste, true);
  });
</script>

{#if h}
  <button bind:this={knopf} type="button" class="hk" class:klein aria-label="Hilfe zu {name}" aria-haspopup="dialog" aria-expanded={offen} aria-controls={offen ? id : undefined} onclick={auf}>?</button>
  {#if offen}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="hg" onclick={(e) => { e.stopPropagation(); if (e.target === e.currentTarget) zu(); }}>
      <div {id} class="hkarte" role="dialog" aria-modal="true" aria-labelledby="{id}-t" tabindex="-1" bind:this={karte}>
        <header>
          <h2 id="{id}-t">{name}</h2>
          <button type="button" class="knopf leise" onclick={zu}>Schließen</button>
        </header>
        <p class="zweck"><b>Wozu:</b> {h.zweck}</p>
        <h3>Vorbereiten</h3>
        <ul>{#each h.vorbereitung as v}<li>{v}</li>{/each}</ul>
        <h3>So läuft es</h3>
        <dl>
          <dt>Du</dt><dd>{h.ablauf.du}</dd>
          <dt>Klasse</dt><dd>{h.ablauf.klasse}</dd>
          <dt>Tafel</dt><dd>{h.ablauf.tafel}</dd>
        </dl>
        <h3>Ergebnis</h3>
        <p>{h.ergebnis}</p>
        <h3>Beispiele</h3>
        <ul>{#each h.beispiele as bsp}<li><b>{bsp.fach}:</b> {bsp.text}</li>{/each}</ul>
        <p class="klein leise">Dauer ca. {h.dauer} Minuten.</p>
      </div>
    </div>
  {/if}
{/if}

<style>
  .hk { min-width: 32px; min-height: 32px; border-radius: var(--leo-r-pill); border: 1px solid var(--leo-linie); background: var(--leo-karte); color: var(--leo-akzent); font-weight: 700; cursor: pointer; padding: 0; line-height: 1; }
  .hk.klein { min-width: 28px; min-height: 28px; font-size: 14px; }
  .hk:focus-visible { outline: 3px solid var(--leo-akzent); outline-offset: 2px; }
  .hg { position: fixed; inset: 0; z-index: 200; background: rgba(0, 0, 0, .35); display: flex; align-items: center; justify-content: center; padding: 16px; }
  .hkarte { background: var(--leo-karte); color: var(--leo-tinte); border-radius: var(--leo-r-xl); box-shadow: var(--leo-schatten-pop); max-width: 560px; width: 100%; max-height: min(calc(88vh / var(--lz, 1)), 720px); overflow: auto; padding: 18px 20px; text-align: left; font-weight: 400; }
  .hkarte:focus { outline: none; }
  header { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
  h2 { margin: 0; font-size: 20px; }
  h3 { margin: 14px 0 4px; font-size: 13px; text-transform: uppercase; letter-spacing: .06em; color: var(--leo-leise); }
  ul { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 3px; }
  dl { display: grid; grid-template-columns: auto 1fr; gap: 4px 12px; margin: 0; }
  dt { font-weight: 650; }
  dd { margin: 0; }
  .hkarte p { margin: 0; }
  .zweck { margin-top: 10px !important; }
  .hkarte p.klein { margin-top: 12px; }
  .klein { font-size: var(--leo-text-s); }
  .leise { color: var(--leo-leise); }
</style>
