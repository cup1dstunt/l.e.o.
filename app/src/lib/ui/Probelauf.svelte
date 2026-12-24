<script lang="ts">
  // Probelauf (P29 M4, E230): links die Tafel wie im Unterricht, rechts ein Handy-Rahmen mit der echten Schülerseite
  // (/m/ im Probe-Modus, spricht per postMessage mit dem Probe-Raum hier). Antworten einspielen, Frage für Frage.
  // Nichts wird gespeichert: kein speichern(), keine Änderung an app.d. Quiz nutzt das Probespiel (Level, Risiko, Endstand).
  import { onDestroy, untrack } from 'svelte';
  import { app } from '$lib/speicher.svelte';
  import { mitBereit } from '$lib/speicher.svelte';
  import { artName } from '$lib/mitmachen';
  import { probeAnlegen, probeWeiter, probeZeitAb, probeEinspielen, probeKlasseFuellen, probeAlleRichtig, probeAntwort, probeLage, aktuelleFrage, amEnde, gibtRichtig, ICH, PROBE_KLASSE } from '$lib/probelauf';
  import { handyOeffnen, handyFrage, handyHolen, handyBeenden } from '$lib/probehandy';
  import MitTafel from './MitTafel.svelte';
  import QuizProbe from './QuizProbe.svelte';
  import type { MitRunde } from '$lib/typen';

  let { runde, schliessen }: { runde: MitRunde; schliessen: () => void } = $props();
  const quiz = untrack(() => runde.art === 'quiz');
  // Plain-Objekt (die reinen Funktionen klonen Vorlagen), Neuzeichnen über einen Zähler
  const lesen = untrack(() => runde.art === 'lesen');
  const p = untrack(() => probeAnlegen($state.snapshot(runde) as MitRunde, 7));
  if (!quiz) probeWeiter(p);
  let stand = $state(0);
  const neu = () => { stand++; if (p.raum.privat) handyFrage(p).catch(() => {}); };
  const raum = $derived.by(() => { void stand; return structuredClone(p.raum); });
  const f = $derived.by(() => { void stand; return structuredClone(aktuelleFrage(p)); });
  const ende = $derived.by(() => { void stand; return amEnde(p); });
  const offen = $derived(!!f && !f.ende);
  let rahmen = $state<HTMLIFrameElement>();
  let karte = $state(0); // Partnerkarten: welche Karte das Probe-Handy zeigt

  // Briefkasten für den Handy-Rahmen (gleiche Antworten wie app/abgleich/server.mjs)
  import { frageZumSenden } from '$lib/mitmachen';
  async function antworten(e: MessageEvent) {
    if (!rahmen || e.source !== rahmen.contentWindow || e.origin !== location.origin || !e.data?.leoProbe) return;
    const { leoProbe, pfad, body } = e.data as { leoProbe: number; pfad: string; body: any };
    const zurueck = (antwort: unknown, fehler?: string, status?: number) => rahmen?.contentWindow?.postMessage({ leoProbe, antwort, fehler, status }, location.origin);
    if (pfad === 'oeffnen') return zurueck({ r: 'probe', titel: runde.titel, schluessel: null, namen: null });
    if (pfad === 'platz') return zurueck({ sitz: 'probe', name: null });
    if (pfad === 'lage') {
      const lage = probeLage(p,ICH,karte);
      const frage = aktuelleFrage(p);
      if (frage && (frage.art==='duell'||frage.art==='escape')) lage.frage = await frageZumSenden(frage,p.raum);
      return zurueck(lage);
    }
    if (pfad === 'antwort') {
      const a = body?.antwort as { nr?: number; wert?: unknown } | undefined;
      const jetzt = aktuelleFrage(p);
      if (!jetzt || jetzt.ende || a?.nr !== jetzt.nr) return zurueck(null, 'Diese Frage ist schon geschlossen.', 410);
      if (!probeAntwort(p, ICH, a.wert)) return zurueck(null, 'Antwort ungültig', 400);
      neu();
      return zurueck({ ok: true });
    }
    zurueck(null, 'Im Probelauf nicht möglich', 400);
  }

  // Mit eigenem Handy testen: echter Raum, nur hier im Arbeitsspeicher
  let handyAb = 0;
  let handyFehler = $state('');
  let handyDabei = $state(0);
  let handyUhr: ReturnType<typeof setInterval> | undefined;
  async function eigenesHandy() {
    handyFehler = '';
    const basis = (app.d?.einstellungen.selbstAdresse || location.origin).replace(/\/+$/, '');
    try {
      await handyOeffnen(p, basis);
      stand++;
      handyUhr = setInterval(async () => {
        try { const r = await handyHolen(p, handyAb); const neu_ = r.ab !== handyAb; handyAb = r.ab; handyDabei = r.dabei; stand++; if (neu_) await handyFrage(p); /* Leserennen, Fragenbox, Themen: Stand fürs Handy neu rechnen */ } catch (e) { handyFehler = (e as Error).message; }
      }, 2000);
    } catch (e) { handyFehler = (e as Error).message; }
  }

  function zu() {
    clearInterval(handyUhr);
    handyBeenden(p).catch(() => {});
    schliessen();
  }
  onDestroy(() => { clearInterval(handyUhr); handyBeenden(p).catch(() => {}); });
  // Escape schließt nur den Probelauf, nicht auch Editor oder Stundenblatt darunter (Fangphase am Fenster)
  function taste(e: KeyboardEvent) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); zu(); } }
</script>

<svelte:window onmessage={antworten} onkeydowncapture={taste} />

<div class="hintergrund probelauf-huelle" role="presentation">
  <div class="schweben blatt" role="dialog" aria-modal="true" aria-label="Probelauf: {runde.titel}" data-test="probelauf">
    <header class="band"><b>Probelauf · nichts wird gespeichert</b><span class="titel">{runde.titel}</span><button class="knopf" onclick={zu}>Schließen</button></header>
    {#if quiz}
      <div class="quiz"><QuizProbe folien={runde.folien} stufen={runde.stufen} sek={runde.sek ?? 0} tempo={!!runde.tempo} schliessen={zu} /></div>
    {:else}
      <div class="buehne">
        <section class="tafel" aria-label="Tafel, wie die Klasse sie sieht">
          <MitTafel {raum} probe probeEnde={lesen ? () => { probeZeitAb(p); neu(); } : undefined} />
        </section>
        <section class="handy" aria-label="Handy einer Schülerin, eines Schülers">
          <iframe bind:this={rahmen} src="/m/index.html#probe" title="Handy im Probelauf"></iframe>
          {#if f?.karten && !p.raum.privat}
            <div class="zeile wrap" role="group" aria-label="Karte ansehen">
              {#each f.karten as k, i}<button class="chip" aria-pressed={karte === i} onclick={() => (karte = i)}>{k.name}</button>{/each}
            </div>
          {/if}
          <p class="klein leise">Hier selbst antippen wie am Handy.</p>
        </section>
      </div>
      <div class="leiste zeile wrap" aria-label="Probe-Antworten einspielen">
        <span class="klein leise">{#if lesen}Leserennen · {f?.antworten.length ?? 0} unterwegs{:else}Frage {f?.nr ?? 0} von {p.vorlagen.length}{f ? ` · ${artName(f.art)}` : ''} · {f?.antworten.length ?? 0} Antworten{/if}</span>
        <button class="chip" disabled={!offen} onclick={() => { probeEinspielen(p, 1); neu(); }}>+1 zufällig</button>
        <button class="chip" disabled={!offen} onclick={() => { probeEinspielen(p, 5); neu(); }}>+5</button>
        <button class="chip" disabled={!offen} onclick={() => { probeKlasseFuellen(p); neu(); }} data-test="klasse-fuellen">Klasse füllen ({PROBE_KLASSE})</button>
        {#if f && gibtRichtig(f)}<button class="chip" disabled={!offen} onclick={() => { probeAlleRichtig(p); neu(); }}>Alle richtig</button>{/if}
        {#if !lesen}<button class="chip" disabled={!offen} onclick={() => { probeZeitAb(p); neu(); }} data-test="zeit-ab">Zeit abgelaufen</button>{/if}
        <span class="frei"></span>
        {#if !p.raum.privat}<button class="knopf" disabled={!mitBereit()} title={mitBereit() ? '' : 'Dafür braucht es den Schul-Briefkasten oder deinen Server (Mehr › Daten und Geräte)'} onclick={eigenesHandy} data-test="eigenes-handy">Mit eigenem Handy testen</button>
        {:else}<span class="klein leise">Eigenes Handy: QR-Code an der Tafel · {handyDabei} dabei</span>{/if}
        {#if ende && !offen}<button class="knopf haupt" onclick={zu}>Probelauf beenden</button>
        {:else}<button class="knopf haupt" onclick={() => { probeWeiter(p); neu(); }} data-test="probe-weiter">{lesen ? 'Rennen beenden' : ende ? 'Frage schließen' : 'Nächste Frage'}</button>{/if}
      </div>
      {#if handyFehler}<p class="klein warn-text" role="alert">{handyFehler}</p>{/if}
    {/if}
  </div>
</div>

<style>
  .probelauf-huelle { z-index: 60; padding: 12px; }
  .blatt { width: min(1500px, 100%); height: min(940px, 100%); display: flex; flex-direction: column; overflow: hidden; }
  .band { display: flex; align-items: center; gap: 12px; padding: 8px 16px; background: var(--leo-stern-hell); color: var(--leo-stern-text); border-bottom: 1px solid var(--leo-linie); }
  .band .titel { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--leo-tinte); }
  .buehne { flex: 1; min-height: 0; display: flex; gap: 16px; padding: 16px; }
  .tafel { flex: 1; min-width: 0; display: flex; align-items: center; background: var(--leo-papier); border: 1px solid var(--leo-linie); border-radius: var(--leo-r-l); padding: 24px; overflow: auto; }
  .handy { width: 390px; flex: none; display: flex; flex-direction: column; gap: 4px; }
  .handy iframe { flex: 1; width: 100%; min-height: 420px; border: 1px solid var(--leo-linie); border-radius: 24px; background: var(--leo-karte); }
  .leiste { padding: 8px 16px 12px; gap: 8px; align-items: center; border-top: 1px solid var(--leo-linie); }
  .frei { flex: 1; }
  .quiz { flex: 1; overflow: auto; padding: 16px; }
  @media (max-width: 1100px), (orientation: portrait) {
    .blatt { height: 100%; overflow: auto; }
    .buehne { flex-direction: column; flex: none; }
    .handy { width: min(390px, 100%); align-self: center; }
    .handy iframe { min-height: 560px; }
  }
</style>
