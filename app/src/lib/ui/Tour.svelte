<script lang="ts">
  // Einführungstour (P16, E198): ein Element nach dem anderen hervorheben, Sprechblase daneben.
  // Kein Dialog, der etwas verlangt: Daneben tippen oder Esc beendet, „Weiter“, die Pfeiltasten
  // und ein Tipp auf die hervorgehobene Stelle schalten weiter.
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { tick } from 'svelte';
  import { app, speichern, zeige } from '$lib/speicher.svelte';
  import { sitzung } from '$lib/sitzung.svelte';
  import { istAn } from '$lib/module';
  import { tourSchritte, weiter, blasenLage, imZiel } from '$lib/tour';

  const schritte = $derived(tourSchritte((m) => istAn(app.d?.einstellungen, m)));
  let nr = $state(0);
  let ziel = $state<{ top: number; left: number; width: number; height: number } | null>(null);
  let blase = $state<HTMLElement>();
  let lage = $state({ top: -9999, left: 0 });
  const s = $derived(schritte[nr]);
  // Nummer unter den Schritten, die auf diesem Gerät wirklich kommen
  const sichtbar = $derived(sitzung.tour && typeof document !== 'undefined' ? schritte.filter((x) => !x.nurMitZiel || !x.ziel || !!document.querySelector(x.ziel)) : schritte);
  const zaehler = $derived(Math.max(1, sichtbar.indexOf(s) + 1));

  const da = (sel: string) => !!document.querySelector(sel);

  async function zeigen() {
    if (!s) return;
    if (page.url.pathname !== s.pfad) { await goto(s.pfad); await tick(); await new Promise((r) => setTimeout(r, 250)); }
    const el = s.ziel ? (document.querySelector(s.ziel) as HTMLElement | null) : null;
    if (el) {
      el.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
      await tick();
    }
    messen();
  }
  function messen() {
    const el = s?.ziel ? (document.querySelector(s.ziel) as HTMLElement | null) : null;
    const r = el?.getBoundingClientRect();
    ziel = r ? { top: r.top - 6, left: r.left - 6, width: r.width + 12, height: r.height + 12 } : null;
    const b = blase?.getBoundingClientRect();
    lage = blasenLage(ziel, { width: b?.width ?? 340, height: b?.height ?? 180 }, { width: innerWidth, height: innerHeight });
  }
  $effect(() => { void nr; if (sitzung.tour) zeigen(); });
  // Start über einen Link (Erste Schritte, Mehr): /?rundgang=1
  $effect(() => {
    if (!page.url.searchParams.has('rundgang')) return;
    nr = 0;
    sitzung.tour = true;
    goto(page.url.pathname, { replaceState: true, noScroll: true });
  });

  function schalten(richtung: 1 | -1) {
    const n = weiter(schritte, nr, richtung, da);
    if (n < 0) { if (richtung === 1) fertig(); return; }
    nr = n;
  }
  function fertig() {
    sitzung.tour = false;
    nr = 0;
    if (app.d && !app.d.einstellungen.tourGesehen) { app.d.einstellungen.tourGesehen = true; speichern(); }
  }
  function abbrechen() {
    const war = nr;
    fertig();
    zeige('Rundgang beendet. Unter Mehr › Rundgang geht es wieder los.', () => { nr = war; sitzung.tour = true; });
  }
  function tippen(e: MouseEvent) {
    if ((e.target as HTMLElement).closest('.blase')) return;
    if (imZiel(ziel, e.clientX, e.clientY)) schalten(1); else abbrechen();
  }
  function taste(e: KeyboardEvent) {
    if (!sitzung.tour) return;
    if (e.key === 'Escape') { e.preventDefault(); abbrechen(); }
    else if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); schalten(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); schalten(-1); }
  }
  const erster = $derived(weiter(schritte, nr, -1, da) < 0);
  const letzter = $derived(weiter(schritte, nr, 1, da) < 0);
</script>

<svelte:window onkeydown={taste} onresize={() => sitzung.tour && messen()} />

{#if sitzung.tour && s}
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="tour" onclick={tippen}>
    {#if ziel}
      <div class="loch" style:top="{ziel.top}px" style:left="{ziel.left}px" style:width="{ziel.width}px" style:height="{ziel.height}px"></div>
    {:else}
      <div class="schleier"></div>
    {/if}
    <div class="blase karte" bind:this={blase} role="dialog" aria-modal="false" aria-labelledby="tour-titel" style:top="{lage.top}px" style:left="{lage.left}px">
      <div class="zeile kopf"><span class="klein leise zahl">{zaehler} von {sichtbar.length}</span><span class="raum"></span><button class="zu" onclick={abbrechen} aria-label="Rundgang beenden" title="Beenden (Esc)">×</button></div>
      <h2 id="tour-titel">{s.titel}</h2>
      <p>{s.text}</p>
      <div class="zeile fuss">
        {#if !erster}<button class="knopf leise" onclick={() => schalten(-1)}>Zurück</button>{:else}<button class="knopf leise" onclick={abbrechen}>Später</button>{/if}
        <span class="raum"></span>
        <button class="knopf haupt" onclick={() => schalten(1)}>{letzter ? 'Fertig' : 'Weiter'}</button>
      </div>
    </div>
  </div>
{/if}

<style>
  .tour { position: fixed; inset: 0; z-index: 200; }
  .schleier { position: absolute; inset: 0; background: rgba(15, 20, 22, .55); }
  /* Das Loch ist ein Rahmen mit riesigem Schatten: alles außer dem Ziel wird dunkel */
  .loch { position: fixed; border-radius: var(--leo-r-l); box-shadow: 0 0 0 9999px rgba(15, 20, 22, .55); outline: 3px solid var(--leo-akzent); outline-offset: 0; pointer-events: none; transition: top .2s, left .2s, width .2s, height .2s; }
  .blase { position: fixed; width: min(360px, calc(100vw - 24px)); padding: 16px 18px; display: flex; flex-direction: column; gap: 8px; box-shadow: var(--leo-schatten-dialog); }
  .blase h2 { margin: 0; font-size: var(--leo-text-l, 19px); }
  .blase p { margin: 0; line-height: 1.5; }
  .kopf { align-items: center; }
  .zu { width: 44px; height: 44px; margin: -10px -10px -10px 0; border: 0; background: none; border-radius: var(--leo-r-pill); color: var(--leo-leise); font-size: 22px; line-height: 1; cursor: pointer; }
  .zu:hover { background: var(--leo-flaeche-leise); color: var(--leo-tinte); }
  .fuss { margin-top: 6px; align-items: center; }
  @media (prefers-reduced-motion: reduce) { .loch { transition: none; } }
</style>
