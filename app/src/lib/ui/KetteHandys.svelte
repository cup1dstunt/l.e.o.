<script lang="ts">
  // Kettengeschichte an den Handys (E294): eigener anonymer Raum (oder der laufende Schnellstart-Raum).
  import { app, speichern, zeige, mitBereit } from '$lib/speicher.svelte';
  import { schnellstartHolen, schnellKurs } from '$lib/schnellstart';
  import { mitOeffnen, mitHolen, mitBeobachten, frageStellen, frageSchliessen, offeneFrage, mitLauf } from '$lib/mitlauf.svelte';
  import { mitLink, codeZeigen } from '$lib/mitmachen';
  import { kettenAus, naechsteSaetze } from '$lib/sprechkarten';
  import QrCode from './QrCode.svelte';

  let { anfang }: { anfang: string } = $props();
  const d = app.d!;
  const s = schnellstartHolen(d.einstellungen);
  const basis = (d.einstellungen.selbstAdresse || location.origin).replace(/\/+$/, '');
  const raum = $derived(s.lernstoff.mitmachen && !s.lernstoff.mitmachen.beendet ? s.lernstoff.mitmachen : undefined);
  let runde = $state(0);
  let zeigen = $state(false);
  let pruefen = $state(false);
  let arbeitet = $state(false);
  let fehler = $state('');
  const frage = $derived(runde ? raum?.fragen.findLast((f) => f.ketteRunde === runde) : undefined);
  const geschichten = $derived(runde && raum ? kettenAus(raum.fragen) : []);

  async function mitFehler(tun: () => Promise<unknown>) {
    arbeitet = true; fehler = '';
    try { await tun(); } catch (e) { fehler = (e as Error).message; }
    arbeitet = false;
  }
  const stellen = (r: NonNullable<typeof raum>, saetze: string[], n: number) =>
    frageStellen(r, { art: 'frei', text: 'Continue the story with one sentence.', kette: saetze, ketteRunde: n });
  const starten = () => mitFehler(async () => {
    const r = raum ?? await mitOeffnen(schnellKurs(s.titel), s.lernstoff, basis, [], true);
    r.wettkampf = undefined;
    r.folge = undefined;
    await stellen(r, [anfang.slice(0, 300)], 1);
    runde = 1;
    speichern();
  });
  /** Frage schließen und vorher die letzten Antworten holen. */
  async function abschliessen() {
    if (!raum) return;
    const offen = offeneFrage(raum);
    if (offen) await frageSchliessen(raum, offen);
    await mitHolen(raum, false);
  }
  const weiter = () => mitFehler(async () => {
    await abschliessen();
    const g = kettenAus(raum!.fragen);
    if (!g.length) throw new Error('Noch hat niemand einen Satz geschickt.');
    await stellen(raum!, naechsteSaetze(g, runde + 1), runde + 1);
    runde++; zeigen = false; pruefen = false;
  });
  const alles = () => mitFehler(async () => { await abschliessen(); zeigen = true; });

  async function linkKopieren() {
    try { await navigator.clipboard.writeText(mitLink(raum!.basis, raum!.token)); zeige('Link kopiert.'); }
    catch { zeige('Kopieren ging nicht. Nutze den QR-Code.'); }
  }

  $effect(() => mitBeobachten(() => raum));
  // Beim Schließen der Tafel keine Frage offen lassen
  $effect(() => () => {
    const r = s.lernstoff.mitmachen;
    const offen = r && !r.beendet ? offeneFrage(r) : undefined;
    if (r && offen?.ketteRunde) frageSchliessen(r, offen).catch(() => {});
  });
</script>

<div class="kh">
  {#if !runde}
    <p class="letzter" lang="en">{anfang}</p>
    <p class="klein leise">Alle schreiben gleichzeitig: Jedes Handy sieht nur den letzten Satz einer Geschichte und schreibt den nächsten. Die Sätze liegen dabei unverschlüsselt im Arbeitsspeicher des Briefkastens.</p>
    <button type="button" class="knopf haupt" disabled={arbeitet || !mitBereit(raum)} onclick={starten} data-test="kette-start">Runde 1 starten</button>
    {#if !mitBereit(raum)}<p class="klein">Dafür braucht es den Schulcode oder den Abgleich.</p>{/if}
  {:else if !raum}
    <p class="klein" role="status">Der Raum wurde beendet.</p>
  {:else}
    {#if zeigen}
      <ol class="geschichten" lang="en">{#each geschichten as g}<li>{g.join(' ')}</li>{/each}</ol>
    {:else}
      <div class="qr"><QrCode text={mitLink(raum.basis, raum.token)} groesse={600} titel="QR-Code zur Kettengeschichte" /></div>
      <p class="code">Code <b>{codeZeigen(raum.code)}</b> <button type="button" class="link klein" onclick={linkKopieren}>Link kopieren</button></p>
      <p class="nr" role="status">Round {runde} · {frage?.antworten.filter((a) => !a.aus).length ?? 0} sentences · {mitLauf.dabei} dabei</p>
    {/if}
    <div class="zeile wrap mitte">
      <button type="button" class="knopf haupt" disabled={arbeitet} onclick={weiter} data-test="kette-weiter">Nächste Runde</button>
      {#if zeigen}
        <button type="button" class="knopf" onclick={() => (zeigen = false)}>Zurück zum QR-Code</button>
      {:else}
        <button type="button" class="knopf" disabled={arbeitet} onclick={alles}>Geschichten zeigen</button>
        <button type="button" class="knopf leise" aria-expanded={pruefen} onclick={() => (pruefen = !pruefen)}>Sätze prüfen</button>
      {/if}
    </div>
    {#if pruefen && !zeigen && frage}
      <p class="klein leise">Nur auf diesem Bildschirm sichtbar, wenn du ihn nicht spiegelst. Ausgeblendete Sätze gehen nicht weiter.</p>
      <ul class="pruefen" lang="en">
        {#each frage.antworten as a (a.wer)}<li class:aus={a.aus}><span>{a.wert}</span> <button type="button" class="link klein" onclick={() => { a.aus = !a.aus; speichern(); }}>{a.aus ? 'Wieder zeigen' : 'Ausblenden'}</button></li>{/each}
      </ul>
    {/if}
  {/if}
  {#if fehler || mitLauf.fehler}<p class="klein" role="alert">{fehler || mitLauf.fehler}</p>{/if}
</div>

<style>
  .kh { display: grid; gap: 1.5vmin; width: min(100%, 130vmin); justify-items: center; }
  p { margin: 0; }
  .letzter { font-size: 5vmin; line-height: 1.25; }
  .qr { background: #fff; border-radius: var(--leo-r-xl); padding: 8px; }
  .qr :global(svg) { width: 44vmin; height: auto; display: block; }
  .code { font-size: 4vmin; }
  .nr { font-size: 3vmin; color: var(--leo-leise); }
  .mitte { justify-content: center; }
  .geschichten, .pruefen { text-align: left; margin: 0; font-size: 3vmin; line-height: 1.4; display: grid; gap: 1.5vmin; }
  .pruefen { font-size: 2.2vmin; }
  .aus span { text-decoration: line-through; color: var(--leo-leise); }
</style>
