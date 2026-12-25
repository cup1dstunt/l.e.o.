<script lang="ts">
  import { tick } from 'svelte';
  // Find the Impostor (E313): Vierergruppen über die Partnerkarten, eine Person hat ein anderes Wort.
  import { app, speichern, zeige, mitBereit } from '$lib/speicher.svelte';
  import { schnellstartHolen, schnellKurs } from '$lib/schnellstart';
  import { mitOeffnen, mitBeobachten, frageStellen, frageSchliessen, kartenVerteilen, kartenAufdecken, offeneFrage, mitLauf } from '$lib/mitlauf.svelte';
  import { mitLink, codeZeigen } from '$lib/mitmachen';
  import { impostorKarten, wortpaar } from '$lib/sprechkarten';
  import QrCode from './QrCode.svelte';

  let { paar, weiter }: { paar: string; weiter: () => void } = $props();
  const d = app.d!;
  const s = schnellstartHolen(d.einstellungen);
  const basis = (d.einstellungen.selbstAdresse || location.origin).replace(/\/+$/, '');
  const raum = $derived(s.lernstoff.mitmachen && !s.lernstoff.mitmachen.beendet ? s.lernstoff.mitmachen : undefined);
  const frage = $derived(raum?.fragen.findLast((f) => f.art === 'rollen'));
  let gestellt = $state(false);
  let verteilt = $state(false);
  let arbeitet = $state(false);
  let fehler = $state('');

  async function mitFehler(tun: () => Promise<unknown>) {
    arbeitet = true; fehler = '';
    try { await tun(); } catch (e) { fehler = (e as Error).message; }
    arbeitet = false;
  }
  /** Erst den Raum zeigen, verteilt wird, wenn alle da sind. */
  const oeffnen = () => mitFehler(async () => {
    if (!raum) await mitOeffnen(schnellKurs(s.titel), s.lernstoff, basis, [], true);
    gestellt = true;
    speichern();
  });
  const verteilen = () => mitFehler(async () => {
    const w = wortpaar(paar);
    if (!w || !raum) throw new Error('Diese Zeile braucht zwei Begriffe mit Komma dazwischen.');
    raum.wettkampf = undefined;
    raum.folge = undefined;
    await frageStellen(raum, { art: 'rollen', text: 'Who has a different word?', karten: impostorKarten(w, mitLauf.dabei) });
    await kartenVerteilen(raum, offeneFrage(raum)!);
    verteilt = true;
    speichern();
  });
  const aufdecken = () => mitFehler(async () => { await kartenAufdecken(raum!, frage!); speichern(); });
  async function naechste() { weiter(); await tick(); await verteilen(); }
  async function linkKopieren() {
    try { await navigator.clipboard.writeText(mitLink(raum!.basis, raum!.token)); zeige('Link kopiert.'); }
    catch { zeige('Kopieren ging nicht. Nutze den QR-Code.'); }
  }
  $effect(() => mitBeobachten(() => raum));
  // Beim Schließen der Tafel keine Frage offen lassen
  $effect(() => () => {
    const r = s.lernstoff.mitmachen;
    const offen = r && !r.beendet ? offeneFrage(r) : undefined;
    if (r && offen?.art === 'rollen') frageSchliessen(r, offen).catch(() => {});
  });
</script>

<div class="wb">
  {#if !gestellt}
    <p class="klein leise">Jedes Handy bekommt nur sein eigenes Wort. In jeder Vierergruppe hat eine Person ein anderes, auch sie weiß es nicht. Die Gruppennummer steht am Handy.</p>
    <button type="button" class="knopf haupt" disabled={arbeitet || !mitBereit(raum)} onclick={oeffnen} data-test="impostor-start">Handys holen</button>
    {#if !mitBereit(raum)}<p class="klein">Dafür braucht es den Schulcode oder den Abgleich.</p>{/if}
  {:else if !raum}
    <p class="klein" role="status">Der Raum wurde beendet.</p>
  {:else}
    <div class="qr"><QrCode text={mitLink(raum.basis, raum.token)} groesse={600} titel="QR-Code zu Find the Impostor" /></div>
    <p class="code">Code <b>{codeZeigen(raum.code)}</b> <button type="button" class="link klein" onclick={linkKopieren}>Link kopieren</button></p>
    <p class="nr" role="status">{mitLauf.dabei} dabei{verteilt ? (frage?.aufgeloest ? ' · aufgedeckt' : ' · Wörter sind verteilt') : ''}</p>
    <div class="zeile wrap mitte">
      {#if verteilt}
        <button type="button" class="knopf haupt" disabled={arbeitet || !!frage?.aufgeloest} onclick={aufdecken} data-test="impostor-auf">Aufdecken</button>
        <button type="button" class="knopf" disabled={arbeitet} onclick={naechste} data-test="impostor-neu">Neue Wörter</button>
      {:else}
        <button type="button" class="knopf haupt" disabled={arbeitet || !mitLauf.dabei} onclick={verteilen} data-test="impostor-verteilen">Wörter verteilen</button>
      {/if}
    </div>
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
  .mitte { justify-content: center; }
</style>
