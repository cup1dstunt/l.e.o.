<script lang="ts">
  // Mitmachen an der Tafel (E174): Frage groß, Ergebnis live, rechts QR-Code und Code. Nie Namen.
  import { mitLauf, mitBeobachten, letzteFrage, offeneFrage } from '$lib/mitlauf.svelte';
  import { mitLink, mitAdresse, codeZeigen, artName } from '$lib/mitmachen';
  import MitErgebnis from './MitErgebnis.svelte';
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
      <h1>{f.text}</h1>
      <MitErgebnis {raum} frage={f} tafel />
      {#if !(f.art === 'galerie' && !f.freigegeben)}<p class="zahl"><b>{f.antworten.length}</b> Antwort{f.antworten.length === 1 ? '' : 'en'}{#if !raum.anonym && raum.namen.length}{' '}von {raum.namen.length}{/if}</p>{/if}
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
  .mit { display: flex; flex-direction: row; flex-wrap: nowrap; align-items: center; justify-content: space-between; width: 100%; gap: 40px; }
  .links { flex: 1 1 0; min-width: 0; align-self: stretch; justify-content: center; display: flex; flex-direction: column; gap: 12px; }
  .art { margin: 0; font-size: 16px; text-transform: uppercase; letter-spacing: .06em; font-weight: 650; color: var(--leo-leise); }
  h1 { margin: 0 0 8px; font-size: clamp(30px, 3.4vw, 50px); line-height: 1.12; font-weight: 800; }
  .zahl { margin: 6px 0 0; font-size: 22px; }
  .zahl b { color: var(--leo-akzent); font-size: 36px; }
  .rechts { width: 300px; flex: none; text-align: center; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; }
  .qr { background: #fff; border-radius: var(--leo-r-xl); padding: 8px; }
  .qr :global(svg) { width: 260px; height: auto; display: block; }
  .adr { margin: 8px 0 0; font-size: 20px; }
  .code { margin: 0; font-size: 54px; font-weight: 800; letter-spacing: .1em; font-variant-numeric: tabular-nums; }
  .hinweis { margin: 4px 0 0; color: var(--leo-leise); font-size: 16px; }
  .klein .rechts { width: 180px; }
  .klein .qr :global(svg) { width: 150px; }
  .klein .code { font-size: 30px; }
  .klein .adr, .klein .hinweis { font-size: 14px; }
  @media (max-width: 900px) {
    .mit { flex-direction: column; }
    .rechts { width: auto; flex-direction: row; flex-wrap: wrap; }
    .qr :global(svg) { width: 140px; }
  }
</style>
