<script lang="ts">
  import type { Snippet } from 'svelte';
  /*
    Ein Seitenkopf für alle Seiten (E135). Feste Zeilenhöhen, damit beim Wechsel zwischen
    Seiten oder Reitern nichts springt, egal welche Knöpfe eine Seite rechts zeigt:
    - Titelzeile immer 44 px (Handy 40 px), Nebeninfo einzeilig mit „…“.
    - Am Handy steht die Nebeninfo in einer eigenen, immer gleich hohen Zeile.
    - Knöpfe rechts brechen nie um, sondern lassen sich seitlich wischen.
    - `aktionsZeile`: Unter 1100 px bekommen die Knöpfe eine eigene Zeile, die immer da ist,
      auch wenn ein Reiter keine Knöpfe hat (Klassenansicht).
  */
  let {
    titel,
    info = '',
    zurueck,
    rechts,
    unten,
    aktionsZeile = false,
    klein = false
  }: {
    titel: string;
    info?: string;
    zurueck?: { href: string; text: string };
    rechts?: Snippet;
    unten?: Snippet;
    aktionsZeile?: boolean;
    klein?: boolean;
  } = $props();

  // Wisch-Hinweis nur, wenn die Knöpfe wirklich nicht ganz hineinpassen
  let leiste = $state<HTMLElement>();
  let mehr = $state(false);
  $effect(() => {
    const el = leiste;
    if (!el) return;
    const pruefen = () => (mehr = el.scrollWidth - el.scrollLeft - el.clientWidth > 2);
    pruefen();
    const ro = new ResizeObserver(pruefen);
    ro.observe(el);
    for (const k of Array.from(el.children)) ro.observe(k);
    el.addEventListener('scroll', pruefen, { passive: true });
    return () => { ro.disconnect(); el.removeEventListener('scroll', pruefen); };
  });

  // Am Handy (UI-Runde 01.12.): nur der Hauptknopf steht im Kopf, alles andere liegt hinter „⋯“.
  // Kein Dialog: die Knöpfe klappen als Liste unter dem Kopf auf, ein Tipp daneben schließt sie wieder.
  let menue = $state(false);
  let neben = $state(0);
  $effect(() => {
    const el = leiste;
    if (!el) return;
    const zaehlen = () => (neben = Array.from(el.children).filter((k) => !k.classList.contains('haupt') && !k.classList.contains('bleibt') && !k.classList.contains('umschalter')).length);
    zaehlen();
    const mo = new MutationObserver(zaehlen);
    mo.observe(el, { childList: true, subtree: false, attributes: true, attributeFilter: ['class'] });
    return () => mo.disconnect();
  });
  let rahmen = $state<HTMLElement>();
  function aussen(e: PointerEvent) { if (menue && rahmen && !rahmen.contains(e.target as Node)) menue = false; }
</script>

<svelte:window onpointerdown={aussen} />

<header class="kopf" class:aktionszeile={aktionsZeile} class:kurstitel={klein}>
  <div class="titelzeile">
    {#if zurueck}<a class="zurueck" href={zurueck.href} aria-label="Zurück: {zurueck.text}" title={zurueck.text}><span aria-hidden="true">‹</span><span class="ztext" aria-hidden="true"> {zurueck.text}</span></a>{/if}
    <h1>{titel}</h1>
    <span class="info leise">{info}</span>
    <div class="aktionsrahmen" class:leer={!rechts} bind:this={rahmen}>
      <div class="aktionen" class:mehr class:offen={menue} bind:this={leiste} onclick={() => (menue = false)} role="presentation">{@render rechts?.()}</div>
      {#if neben}<button class="menueknopf" class:an={menue} aria-expanded={menue} aria-label="Weitere Aktionen" onclick={() => (menue = !menue)}>⋯</button>{/if}
    </div>
  </div>
  {#if unten}{@render unten()}{/if}
</header>

<style>
  .kopf {
    --zeile: 44px;
    background: var(--leo-karte); border-bottom: 1px solid var(--leo-linie);
    padding: 14px 32px 0; position: sticky; top: 0; z-index: 15;
    display: grid; grid-template-columns: minmax(0, 1fr);
  }
  /* Ohne Reiter darunter unten genauso viel Luft wie oben */
  .kopf:not(:has(:global(.reiter))) { padding-bottom: 14px; }
  .titelzeile {
    height: var(--zeile); display: grid; align-items: center;
    grid-template-columns: auto auto minmax(0, 1fr) auto; grid-template-areas: 'zurueck titel info aktionen';
  }
  .zurueck { grid-area: zurueck; color: var(--leo-akzent); text-decoration: none; font-weight: 600; white-space: nowrap; margin-right: 12px; }
  h1 { grid-area: titel; font-size: var(--leo-text-xl); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
  .kurstitel h1 { font-size: 20px; }
  .info { grid-area: info; margin-left: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
  .aktionsrahmen { grid-area: aktionen; justify-self: end; margin-left: 12px; display: flex; align-items: center; gap: 8px; min-width: 0; max-width: 100%; position: relative; }
  .aktionsrahmen.leer { display: none; }
  .menueknopf { display: none; }
  .aktionen {
    justify-self: end; display: flex; align-items: center; gap: 8px; min-width: 0; max-width: 100%;
    overflow-x: auto; scrollbar-width: none; padding: 2px 0;
  }
  .aktionen::-webkit-scrollbar { display: none; }
  .aktionen > :global(*) { flex-shrink: 0; white-space: nowrap; }
  .aktionen.mehr { mask-image: linear-gradient(to right, #000 calc(100% - 40px), transparent); -webkit-mask-image: linear-gradient(to right, #000 calc(100% - 40px), transparent); }
  .aktionen:empty { display: none; }
  @media (pointer: coarse) { .kopf { --zeile: 48px; } }

  /* Klassenansicht unter 1100 px: Knöpfe in eigener, immer vorhandener Zeile */
  @media (max-width: 1100px) {
    .aktionszeile .titelzeile { grid-template-columns: auto auto minmax(0, 1fr); grid-template-areas: 'zurueck titel info' 'aktionen aktionen aktionen'; height: auto; grid-template-rows: var(--zeile) var(--zeile); }
    .aktionszeile .aktionsrahmen { justify-self: start; margin-left: 0; }
    .aktionszeile .aktionsrahmen.leer { display: flex; }
  }

  @media (max-width: 720px) {
    .kopf { --zeile: 44px; padding: 8px 16px 0; }
    .kopf:not(:has(:global(.reiter))) { padding-bottom: 8px; }
    h1 { font-size: 20px; }
    /* D1 (E194): Zurück nur als „‹“ mit voller Tippfläche, damit Titel und Hauptknopf Platz haben */
    .zurueck { display: grid; place-items: center; width: 44px; height: 44px; margin: 0 4px 0 -12px; font-size: 28px; font-weight: 500; line-height: 1; }
    .zurueck .ztext { display: none; }
    /* Nebeninfo in eigener Zeile, immer gleich hoch (auch leer) */
    .titelzeile { height: auto; grid-template-rows: var(--zeile) 18px; grid-template-columns: auto minmax(0, 1fr) auto; grid-template-areas: 'zurueck titel aktionen' 'info info info'; }
    /* Titel kürzt sich mit „…“, Knöpfe behalten ihre Breite und rutschen nie aus dem Bild (UI-Runde 04.12.) */
    .aktionsrahmen { max-width: min(62vw, 100%); }
    .aktionen > :global(.knopf.haupt) { max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
    .info { font-size: var(--leo-text-s); line-height: 18px; margin-left: 0; }
    /* Hauptknopf zuerst, damit er ohne Wischen zu sehen ist */
    .aktionen > :global(.knopf.haupt) { order: -1; }
    /* Nur Hauptknopf (und was `bleibt` trägt, z. B. ein Umschalter) + „⋯“, der Rest klappt als Liste auf */
    .aktionen { overflow: visible; mask-image: none !important; -webkit-mask-image: none !important; }
    .aktionen:not(.offen) > :global(:not(.haupt):not(.bleibt):not(.umschalter)) { display: none; }
    .aktionen.offen {
      position: absolute; top: calc(100% + 6px); right: 0; z-index: 30; flex-direction: column; align-items: stretch; gap: 6px;
      min-width: 220px; max-width: calc(100vw - 32px); padding: 10px; background: var(--leo-karte); border: 1px solid var(--leo-linie);
      border-radius: var(--leo-r-l); box-shadow: var(--leo-schatten-pop);
    }
    .aktionen.offen > :global(*) { justify-content: flex-start; min-height: 44px; white-space: normal; }
    .aktionszeile .aktionen.offen { left: 0; right: auto; }
    .menueknopf { display: grid; place-items: center; width: 44px; height: 44px; flex: none; border-radius: var(--leo-r-pill); border: 1px solid var(--leo-linie); background: var(--leo-karte); color: var(--leo-tinte); font-size: 20px; font-weight: 700; line-height: 1; }
    .menueknopf.an { border-color: var(--leo-akzent); background: var(--leo-akzent-hell); color: var(--leo-akzent); }
    .aktionszeile .titelzeile { grid-template-columns: auto minmax(0, 1fr); grid-template-rows: var(--zeile) 18px 50px; grid-template-areas: 'zurueck titel' 'info info' 'aktionen aktionen'; }
  }
</style>
