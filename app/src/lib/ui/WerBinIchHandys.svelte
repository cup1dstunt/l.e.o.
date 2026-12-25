<script lang="ts">
  // „Wer bin ich?“ an den Handys (E312): jedes Handy bekommt einen anderen Namen zum Hinhalten.
  import { app, speichern, zeige, mitBereit } from '$lib/speicher.svelte';
  import { schnellstartHolen, schnellKurs } from '$lib/schnellstart';
  import { mitOeffnen, mitBeobachten, frageStellen, frageSchliessen, offeneFrage, mitLauf } from '$lib/mitlauf.svelte';
  import { mitLink, codeZeigen } from '$lib/mitmachen';
  import { namenMischen } from '$lib/sprechkarten';
  import QrCode from './QrCode.svelte';

  let { namen }: { namen: string[] } = $props();
  const d = app.d!;
  const s = schnellstartHolen(d.einstellungen);
  const basis = (d.einstellungen.selbstAdresse || location.origin).replace(/\/+$/, '');
  const raum = $derived(s.lernstoff.mitmachen && !s.lernstoff.mitmachen.beendet ? s.lernstoff.mitmachen : undefined);
  let runde = $state(0);
  let arbeitet = $state(false);
  let fehler = $state('');
  let letzte: string[] = [];

  async function verteilen() {
    arbeitet = true; fehler = '';
    try {
      const r = raum ?? await mitOeffnen(schnellKurs(s.titel), s.lernstoff, basis, [], true);
      r.wettkampf = undefined;
      r.folge = undefined;
      letzte = namenMischen(namen, letzte);
      await frageStellen(r, { art: 'frei', text: 'Who am I? Ask yes/no questions.', kette: letzte, stirn: true });
      runde++;
      speichern();
    } catch (e) { fehler = (e as Error).message; }
    arbeitet = false;
  }
  async function linkKopieren() {
    try { await navigator.clipboard.writeText(mitLink(raum!.basis, raum!.token)); zeige('Link kopiert.'); }
    catch { zeige('Kopieren ging nicht. Nutze den QR-Code.'); }
  }
  $effect(() => mitBeobachten(() => raum));
  // Beim Schließen der Tafel keine Frage offen lassen
  $effect(() => () => {
    const r = s.lernstoff.mitmachen;
    const offen = r && !r.beendet ? offeneFrage(r) : undefined;
    if (r && offen?.stirn) frageSchliessen(r, offen).catch(() => {});
  });
</script>

<div class="wb">
  {#if !runde}
    <p class="klein leise">Jedes Handy bekommt einen anderen Namen. Man hält es den anderen hin, ohne selbst zu schauen, und fragt nach dem eigenen Namen. Bei mehr Handys als Namen wiederholen sich Namen.</p>
    <button type="button" class="knopf haupt" disabled={arbeitet || !mitBereit(raum)} onclick={verteilen} data-test="wer-start">Namen verteilen</button>
    {#if !mitBereit(raum)}<p class="klein">Dafür braucht es den Schulcode oder den Abgleich.</p>{/if}
  {:else if !raum}
    <p class="klein" role="status">Der Raum wurde beendet.</p>
  {:else}
    <div class="qr"><QrCode text={mitLink(raum.basis, raum.token)} groesse={600} titel="QR-Code zu Who am I?" /></div>
    <p class="code">Code <b>{codeZeigen(raum.code)}</b> <button type="button" class="link klein" onclick={linkKopieren}>Link kopieren</button></p>
    <p class="nr" role="status">Round {runde} · {mitLauf.dabei} dabei</p>
    <button type="button" class="knopf haupt" disabled={arbeitet} onclick={verteilen} data-test="wer-neu">Neue Namen</button>
  {/if}
  {#if fehler || mitLauf.fehler}<p class="klein" role="alert">{fehler || mitLauf.fehler}</p>{/if}
</div>

<style>
  .wb { display: grid; gap: 1.5vmin; width: min(100%, 130vmin); justify-items: center; }
  p { margin: 0; }
  .qr { background: #fff; border-radius: var(--leo-r-xl); padding: 8px; }
  .qr :global(svg) { width: 44vmin; height: auto; display: block; }
  .code { font-size: 4vmin; }
  .nr { font-size: 3vmin; color: var(--leo-leise); }
</style>
