<script lang="ts">
  // Tabu mit Karten aus der Klasse (E314): am Handy schreiben, prüfen, dann an der Tafel oder an den Handys spielen.
  import { app, speichern, zeige, mitBereit } from '$lib/speicher.svelte';
  import { schnellstartHolen, schnellKurs } from '$lib/schnellstart';
  import { mitOeffnen, mitHolen, mitBeobachten, frageStellen, frageSchliessen, offeneFrage, mitLauf } from '$lib/mitlauf.svelte';
  import { mitLink, codeZeigen } from '$lib/mitmachen';
  import { klassenKarten, namenMischen } from '$lib/sprechkarten';
  import QrCode from './QrCode.svelte';

  let { uebernehmen }: { uebernehmen: (karten: string[], nur: boolean) => void } = $props();
  const d = app.d!;
  const s = schnellstartHolen(d.einstellungen);
  const basis = (d.einstellungen.selbstAdresse || location.origin).replace(/\/+$/, '');
  const raum = $derived(s.lernstoff.mitmachen && !s.lernstoff.mitmachen.beendet ? s.lernstoff.mitmachen : undefined);
  let thema = $state('');
  let anzahl = $state(3);
  let regel = $state('');
  let ab = $state(-1); // erste Frage dieser Schreibrunde
  let verteilt = $state(false);
  let pruefen = $state(false);
  let arbeitet = $state(false);
  let fehler = $state('');
  let letzte: string[] = [];
  const fragen = $derived(ab >= 0 && raum ? raum.fragen.slice(ab) : []);
  const karten = $derived(klassenKarten(fragen));

  async function mitFehler(tun: () => Promise<unknown>) {
    arbeitet = true; fehler = '';
    try { await tun(); } catch (e) { fehler = (e as Error).message; }
    arbeitet = false;
  }
  const schreiben = () => mitFehler(async () => {
    const r = raum ?? await mitOeffnen(schnellKurs(s.titel), s.lernstoff, basis, [], true);
    r.wettkampf = undefined;
    r.folge = undefined;
    const start = r.fragen.length;
    await frageStellen(r, { art: 'frei', text: `Make a card. Topic: ${thema.trim()}`.slice(0, 200), tabu: anzahl, ...(regel.trim() ? { regel: regel.trim() } : {}) });
    if (ab < 0 || verteilt) ab = start;
    verteilt = false;
    speichern();
  });
  async function abschliessen() {
    const offen = raum && offeneFrage(raum);
    if (offen?.tabu) await frageSchliessen(raum!, offen);
    await mitHolen(raum, false);
  }
  const uebernimm = (nur: boolean) => mitFehler(async () => {
    await abschliessen();
    if (!karten.length) throw new Error('Noch ist keine brauchbare Karte da.');
    uebernehmen(karten, nur);
  });
  const anHandys = () => mitFehler(async () => {
    await abschliessen();
    if (!karten.length) throw new Error('Noch ist keine brauchbare Karte da.');
    letzte = namenMischen(karten, letzte);
    await frageStellen(raum!, { art: 'frei', text: 'Explain your card to your group.', kette: letzte, nurIch: true });
    verteilt = true;
    speichern();
  });
  async function linkKopieren() {
    try { await navigator.clipboard.writeText(mitLink(raum!.basis, raum!.token)); zeige('Link kopiert.'); }
    catch { zeige('Kopieren ging nicht. Nutze den QR-Code.'); }
  }
  $effect(() => mitBeobachten(() => raum));
  $effect(() => () => {
    const r = s.lernstoff.mitmachen;
    const offen = r && !r.beendet ? offeneFrage(r) : undefined;
    if (r && (offen?.tabu || offen?.nurIch)) frageSchliessen(r, offen).catch(() => {});
  });
</script>

<div class="tb">
  {#if ab < 0}
    <label class="feld"><span>Themenbereich aus dem Unterricht (auf Englisch)</span><input bind:value={thema} maxlength="100" placeholder="e.g. Travelling, Media literacy" /></label>
    <div class="zeile wrap mitte" role="group" aria-label="Gesperrte Wörter je Karte">
      <span class="klein">Gesperrte Wörter:</span>
      {#each [2, 3, 4, 5] as n}<button type="button" class="pille" aria-pressed={anzahl === n} onclick={() => (anzahl = n)}>{n}</button>{/each}
    </div>
    <label class="feld"><span>Weitere Regel (freiwillig)</span><input bind:value={regel} maxlength="200" placeholder="e.g. Only nouns" /></label>
    <button type="button" class="knopf haupt" disabled={arbeitet || !thema.trim() || !mitBereit(raum)} onclick={schreiben} data-test="tabu-start">Klasse schreibt Karten</button>
    {#if !mitBereit(raum)}<p class="klein">Dafür braucht es den Schulcode oder den Abgleich.</p>{/if}
  {:else if !raum}
    <p class="klein" role="status">Der Raum wurde beendet.</p>
  {:else}
    <div class="qr"><QrCode text={mitLink(raum.basis, raum.token)} groesse={600} titel="QR-Code zu den Tabu-Karten" /></div>
    <p class="code">Code <b>{codeZeigen(raum.code)}</b> <button type="button" class="link klein" onclick={linkKopieren}>Link kopieren</button></p>
    <p class="nr" role="status">{karten.length} {karten.length === 1 ? 'Karte' : 'Karten'} · {mitLauf.dabei} dabei{verteilt ? ' · an den Handys' : ''}</p>
    <div class="zeile wrap mitte">
      <button type="button" class="knopf haupt" disabled={arbeitet || !karten.length} onclick={() => uebernimm(true)} data-test="tabu-tafel">An der Tafel spielen</button>
      <button type="button" class="knopf" disabled={arbeitet || !karten.length} onclick={anHandys} data-test="tabu-handys">{verteilt ? 'Neue Karten an die Handys' : 'Karten an die Handys'}</button>
      <button type="button" class="knopf" disabled={arbeitet} onclick={schreiben}>Noch eine Schreibrunde</button>
      <button type="button" class="knopf leise" disabled={arbeitet || !karten.length} onclick={() => uebernimm(false)}>Zu meinen Karten dazunehmen</button>
      <button type="button" class="knopf leise" aria-expanded={pruefen} onclick={() => (pruefen = !pruefen)}>Karten prüfen</button>
    </div>
    {#if pruefen}
      <p class="klein leise">Die Karten sind hier für alle lesbar, die auf diesen Bildschirm schauen.</p>
      <ul class="liste" lang="en">
        {#each fragen.filter((f) => f.tabu) as f (f.nr)}{#each f.antworten as a (a.wer)}<li class:aus={a.aus}><span>{a.wert}</span> <button type="button" class="link klein" onclick={() => { a.aus = !a.aus; speichern(); }}>{a.aus ? 'Wieder nehmen' : 'Ausblenden'}</button></li>{/each}{/each}
      </ul>
    {/if}
  {/if}
  {#if fehler || mitLauf.fehler}<p class="klein" role="alert">{fehler || mitLauf.fehler}</p>{/if}
</div>

<style>
  .tb { display: grid; gap: 1.5vmin; width: min(100%, 130vmin); justify-items: center; }
  p { margin: 0; }
  .feld { display: grid; gap: 4px; width: min(100%, 520px); text-align: left; }
  .qr { background: #fff; border-radius: var(--leo-r-xl); padding: 8px; }
  .qr :global(svg) { width: 40vmin; height: auto; display: block; }
  .code { font-size: 4vmin; }
  .nr { font-size: 3vmin; color: var(--leo-leise); }
  .mitte { justify-content: center; }
  .liste { text-align: left; margin: 0; font-size: 2.2vmin; display: grid; gap: 1vmin; }
  .aus span { text-decoration: line-through; color: var(--leo-leise); }
</style>
