<script lang="ts">
  import type { Snippet } from 'svelte';
  /*
    Ein Seitenkopf für alle Seiten (E133). Feste Zeilenhöhen, damit beim Wechsel zwischen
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
</script>

<header class="kopf" class:aktionszeile={aktionsZeile} class:kurstitel={klein}>
  <div class="titelzeile">
    {#if zurueck}<a class="zurueck" href={zurueck.href}>‹ {zurueck.text}</a>{/if}
    <h1>{titel}</h1>
    <span class="info leise">{info}</span>
    <div class="aktionen" class:mehr bind:this={leiste}>{@render rechts?.()}</div>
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
  .aktionen {
    grid-area: aktionen; justify-self: end; margin-left: 12px; display: flex; align-items: center; gap: 8px; min-width: 0; max-width: 100%;
    overflow-x: auto; scrollbar-width: none; padding: 2px 0;
  }
  .aktionen::-webkit-scrollbar { display: none; }
  .aktionen > :global(*) { flex-shrink: 0; white-space: nowrap; }
  .aktionen.mehr { mask-image: linear-gradient(to right, #000 calc(100% - 40px), transparent); -webkit-mask-image: linear-gradient(to right, #000 calc(100% - 40px), transparent); }
  .aktionen:empty { display: none; }

  /* Klassenansicht unter 1100 px: Knöpfe in eigener, immer vorhandener Zeile */
  @media (max-width: 1100px) {
    .aktionszeile .titelzeile { grid-template-columns: auto auto minmax(0, 1fr); grid-template-areas: 'zurueck titel info' 'aktionen aktionen aktionen'; height: auto; grid-template-rows: var(--zeile) var(--zeile); }
    .aktionszeile .aktionen { justify-self: start; margin-left: 0; }
    .aktionszeile .aktionen:empty { display: flex; }
  }

  @media (max-width: 720px) {
    .kopf { --zeile: 40px; padding: 8px 16px 0; }
    .kopf:not(:has(:global(.reiter))) { padding-bottom: 8px; }
    h1 { font-size: 20px; }
    /* Nebeninfo in eigener Zeile, immer gleich hoch (auch leer) */
    .titelzeile { height: auto; grid-template-rows: var(--zeile) 18px; grid-template-columns: auto auto minmax(0, 1fr); grid-template-areas: 'zurueck titel aktionen' 'info info info'; }
    .info { font-size: var(--leo-text-s); line-height: 18px; margin-left: 0; }
    /* Hauptknopf zuerst, damit er ohne Wischen zu sehen ist */
    .aktionen > :global(.knopf.haupt) { order: -1; }
    .aktionszeile .titelzeile { grid-template-columns: auto minmax(0, 1fr); grid-template-rows: var(--zeile) 18px 50px; grid-template-areas: 'zurueck titel' 'info info' 'aktionen aktionen'; }
  }
</style>
