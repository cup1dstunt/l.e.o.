<script lang="ts">
  import M from './M.svelte';
  // Mitmachen an der Tafel (E174): Frage groß, Ergebnis live, rechts QR-Code und Code. Nie Namen.
  import { mitLauf, mitBeobachten, letzteFrage, offeneFrage } from '$lib/mitlauf.svelte';
  import { mitLink, mitAdresse, codeZeigen, artName } from '$lib/mitmachen';
  import MitErgebnis from './MitErgebnis.svelte';
  import Seiten from './Seiten.svelte';
  import Wettkampf from './Wettkampf.svelte';
  import { wkAktiv } from '$lib/wettkampf';
  import QrCode from './QrCode.svelte';
  import type { MitRaum } from '$lib/typen';

  // probe (E230): Probelauf holt nichts selbst; ohne eigenes Handy (kein Schlüssel) auch kein QR-Code
  let { raum, probe = false, probeEnde }: { raum: MitRaum; probe?: boolean; probeEnde?: () => void } = $props();
  $effect(() => (probe ? undefined : mitBeobachten(() => raum)));
  const f = $derived(letzteFrage(raum));
  const offen = $derived(!!offeneFrage(raum));
  const wk = $derived(wkAktiv(raum)); // Quiz-Wettkampf oder Leserennen (E181)
  const klein = $derived(wk && !(raum.wettkampf?.art === 'quiz' && raum.wettkampf.pos === -1)); // QR nur klein, wenn das Spiel läuft
</script>

<main class="mit" class:klein>
  <section class="links">
    {#if wk}
      <Wettkampf {raum} tafel {probeEnde} />
    {:else if f}
      <p class="art">{artName(f.art)}{offen ? '' : f.aufgeloest ? ' · Auflösung' : ' · geschlossen'}</p>
      <h1 class:lang={f.text.length > 120}><M t={f.text} /></h1>
      {#key f.nr}<Seiten><MitErgebnis {raum} frage={f} tafel {probe} /></Seiten>{/key}
      {#if !f.karten && !(f.art === 'galerie' && !f.freigegeben)}<p class="zahl"><b>{f.antworten.length}</b> Antwort{f.antworten.length === 1 ? '' : 'en'}{#if !raum.anonym && raum.namen.length}{' '}von {raum.namen.length}{/if}</p>{/if}
    {:else}
      <h1>Gleich geht es los</h1>
      {#if !probe}<p class="zahl"><b>{mitLauf.dabei}</b> dabei</p>{/if}
    {/if}
  </section>
  {#if !probe || raum.privat}
  <aside class="rechts">
    <div class="qr"><QrCode text={mitLink(raum.basis, raum.token)} groesse={300} titel="QR-Code zum Mitmachen" /></div>
    <p class="adr">{mitAdresse(raum.basis)}</p>
    <p class="code">{codeZeigen(raum.code)}</p>
    <p class="hinweis">Keine Note · ohne Konto<br />{raum.anonym ? 'Anonym' : 'Deine Lehrkraft sieht deinen Namen'}</p>
  </aside>
  {/if}
</main>

<style>
  /* Tafelstandard: --tt ist die Grundschrift der Tafel (24 px bei 1920×1080, wächst bis 4K mit), alles andere ein Vielfaches. */
  .mit { display: flex; flex-direction: row; flex-wrap: nowrap; align-items: stretch; justify-content: space-between; width: 100%; align-self: stretch; gap: calc(var(--tt, 20px) * 1.6); font-size: var(--tt, 20px); }
  .links { flex: 1 1 0; min-width: 0; justify-content: safe center; display: flex; flex-direction: column; gap: .5em; }
  .art { margin: 0; font-size: .85em; text-transform: uppercase; letter-spacing: .06em; font-weight: 650; color: var(--leo-leise); }
  h1 { margin: 0 0 .2em; font-size: 2.2em; line-height: 1.12; font-weight: 800; overflow-wrap: anywhere; }
  h1.lang { font-size: 1.4em; line-height: 1.25; }
  .zahl { margin: .2em 0 0; font-size: 1em; }
  .zahl b { color: var(--leo-akzent); font-size: 1.6em; }
  .rechts { width: 13em; flex: none; text-align: center; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: .25em; }
  .qr { background: #fff; border-radius: var(--leo-r-xl); padding: 8px; }
  .qr :global(svg) { width: 11.5em; height: auto; display: block; }
  .adr { margin: .4em 0 0; font-size: .9em; overflow-wrap: anywhere; }
  .code { margin: 0; font-size: 2.3em; font-weight: 800; letter-spacing: .1em; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .hinweis { margin: .2em 0 0; color: var(--leo-leise); font-size: .75em; }
  .klein .rechts { width: 8em; }
  .klein .qr :global(svg) { width: 6.5em; }
  .klein .code { font-size: 1.4em; }
  .klein .adr, .klein .hinweis { font-size: .65em; }

  /* Ergebnisse (MitErgebnis) an der Tafel: lesbar aus der letzten Reihe */
  .mit .links :global(.gross .b) { font-size: 1.25em; grid-template-columns: minmax(8em, 40%) 1fr 3em; gap: .8em; }
  .mit .links :global(.gross .t) { white-space: normal; line-height: 1.2; }
  .mit .links :global(.gross .spur) { height: 1.1em; }
  .mit .links :global(.optionen.gross li) { font-size: 1.35em; padding: .6em .8em; }
  .mit .links :global(.warte) { font-size: 1.2em; }
  .mit .links :global(.warte b) { font-size: 1.6em; }
  .mit .links :global(.mitte), .mit .links :global(.kats) { font-size: 1em; }
  .mit .links :global(.klein), .mit .links :global(.fuss), .mit .links :global(.wand p) { font-size: .85em; }
  .mit .links :global(.wolke) { min-height: 15em; gap: .2em 1em; }
  .mit .links :global(.g1) { font-size: 1.2em; } .mit .links :global(.g2) { font-size: 1.7em; } .mit .links :global(.g3) { font-size: 2.3em; }
  .mit .links :global(.g4) { font-size: 3em; } .mit .links :global(.g5) { font-size: 4em; }
  .mit .links :global(.karten) { grid-template-columns: repeat(auto-fill, minmax(min(100%, 13em), 1fr)); margin: 0; }
  .mit .links :global(.karten .k) { font-size: 1em; }
  .mit .links :global(.verteilung) { grid-template-columns: repeat(auto-fill, minmax(min(100%, 17em), 1fr)); gap: .6em 1.6em; align-items: start; }
  .mit .links :global(.verteilung meter) { height: .6em; }
  .mit .links :global(.ampel.gross .af b) { font-size: 4em; }
  .mit .links :global(.ampel.gross .af span) { font-size: 1.3em; }
  .mit .links :global(.linie.gross .rn), .mit .links :global(.linie.gross .pol), .mit .links :global(.linie.gross ~ .mitte) { font-size: 1.05em; }
  .mit .links :global(.fbox.gross li) { font-size: 1.15em; }
  .mit .links :global(.themen.gross) { grid-template-columns: repeat(auto-fill, minmax(min(100%, 17em), 1fr)); }
  .mit .links :global(.themen.gross li) { font-size: 1.05em; padding: .45em 0; }
  .mit .links :global(.posten.gross li) { font-size: 1.1em; }
  .mit .links :global(.wand), .mit .links :global(.beitraege), .mit .links :global(.aeste), .mit .links :global(.baum) { font-size: 1em; }
  @media (max-width: 900px) {
    .mit { flex-direction: column; }
    .rechts { width: auto; flex-direction: row; flex-wrap: wrap; }
    .qr :global(svg) { width: 140px; }
  }
</style>
