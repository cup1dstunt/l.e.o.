<script lang="ts">
  // Schnellstart ohne Klasse (B3, E254): Interaktiv für alle, die kein Notenbuch und keine Klassenliste in L.E.O. haben.
  // Namen einfügen (Standard) oder anonym, Format wählen oder aus der Sammlung nehmen, QR-Code an die Tafel. Nichts landet in einer Klasse.
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { MIT_ARTEN } from '$lib/mitmachen';
  import { LIVE, APP_NAME } from '$lib/edition';
  import { eingefuegt } from '$lib/namen.svelte';
  import { ergebnisHtml, blattDrucken } from '$lib/ergebnisblatt';
  import { datumKurz, heuteISO } from '$lib/hilfen';
  import NamenFeld from '$lib/ui/NamenFeld.svelte';
  import { stundenSitzung } from '$lib/liveStunde';
  import { app, speichern, mitBereit, neueId } from '$lib/speicher.svelte';
  import { istAn } from '$lib/module';
  import { schnellstartHolen, schnellKurs, raumNamen, namenAlsText } from '$lib/schnellstart';
  import Seitenkopf from '$lib/ui/Seitenkopf.svelte';
  import MitmachenKarte from '$lib/ui/MitmachenKarte.svelte';
  import Tafel from '$lib/ui/Tafel.svelte';

  const d = app.d!;
  const an = $derived(istAn(d.einstellungen, 'interaktiv'));
  const s = schnellstartHolen(d.einstellungen);
  const raum = $derived(s.lernstoff.mitmachen);
  const laeuft = $derived(!!raum && !raum.beendet);
  const kurs = $derived(schnellKurs(s.titel));
  // Namen aus dem laufenden Raum vorbelegen (nach Neuladen oder auf einem zweiten Gerät)
  untrack(() => { if (!eingefuegt.text && raum && !raum.beendet && !raum.anonym) eingefuegt.text = namenAlsText(raum.namen); });
  const namen = $derived(raumNamen(eingefuegt.text, d.einstellungen.kurzname));
  // Ergebnisse als PDF (E264): ohne Namen, außer du willst sie für dich
  let mitNamen = $state(false);
  const namenDa = $derived(!!raum && !raum.anonym && (raum.namen.length > 0 || raum.fragen.some((f) => f.antworten.some((a) => a.name))));
  const pdf = () => blattDrucken(ergebnisHtml($state.snapshot(raum!) as NonNullable<typeof raum>, s.titel.trim() || APP_NAME, datumKurz(heuteISO()), namenDa && mitNamen));
  let tafel = $state(false);
  // Direktwege vom Leo-Live-Start (E318): ?art=umfrage oder ?runde=Id wählen nur vor
  const ausStunde = untrack(() => {
    const index = page.url.searchParams.get('stunde');
    if (LIVE && !laeuft && index && /^\d{1,2}$/.test(index)) return stundenSitzung.vorbereiten(Number(index), neueId);
  });
  const vorwahl = untrack(() => ({ ausStunde, art: MIT_ARTEN.find((a) => a.art === page.url.searchParams.get('art'))?.art, runde: page.url.searchParams.get('runde') ?? undefined }));
</script>

<svelte:head><title>Jetzt starten · {LIVE ? APP_NAME : 'Interaktiv'}</title></svelte:head>

<Seitenkopf titel="Jetzt starten" info={LIVE ? 'Alle machen am eigenen Handy mit' : 'Interaktiv ohne Klasse'} zurueck={LIVE ? { href: '/', text: 'Start' } : { href: '/planung?reiter=interaktiv', text: 'Sammlung' }} />

<div class="seite schnell">
  {#if !an}
    <p class="klein leise">Das Modul „Interaktiv“ ist ausgeschaltet. Unter Mehr › Module kannst du es einschalten.</p>
  {:else}
    <!-- Gleich oben sagen, was fehlt, nicht erst unter dem ausgefüllten Formular -->
    {#if LIVE && !laeuft && !mitBereit()}
      <p class="karte klein" data-test="ohne-briefkasten">Damit Handys mitmachen können, trage zuerst einmal den Schulcode ein. <a href="/mehr#briefkasten">Zum Schul-Briefkasten</a></p>
    {/if}
    {#if !laeuft}
      <section class="karte" aria-label="Wer macht mit">
        <h2>Wer macht mit?</h2>
        <label class="feld">Titel (optional)
          <input type="text" maxlength="80" bind:value={s.titel} onchange={speichern} placeholder="z. B. Politik, Unit 7, Wiederholung" data-test="schnell-titel" />
        </label>
        <NamenFeld leer="Ohne Namen wähle unten „anonym“." />
        <p class="klein leise">Auf den Handys erscheint „Anna M.“.</p>
        <p class="klein leise">Die Namen bleiben in diesem Raum und verschwinden beim Beenden. {LIVE ? '' : 'Es entsteht keine Klasse und kein Notenbuch.'}</p>
      </section>
    {/if}

    <MitmachenKarte {kurs} lernstoff={s.lernstoff} anwesend={[]} namenListe={namen} ohneKlasse {vorwahl} anTafel={() => (tafel = true)} />

    {#if raum?.fragen.length}
      <section class="karte" aria-label="Ergebnisse sichern">
        <h2>Ergebnisse</h2>
        <p class="klein leise">Im Druckfenster „Als PDF speichern“ wählen.{laeuft ? ' Die Runde läuft noch, das Blatt zeigt den Stand von jetzt.' : ''}</p>
        {#if namenDa}<label class="klein mitn"><input type="checkbox" bind:checked={mitNamen} /> mit Namen (nur für dich, nicht zum Aushängen)</label>{/if}
        <div><button class="knopf" onclick={pdf} data-test="ergebnisse-pdf">Ergebnisse als PDF</button></div>
      </section>
    {/if}
  {/if}
</div>

{#if tafel}
  <Tafel lernstoff={s.lernstoff} start="mitmachen" zu={() => (tafel = false)} />
{/if}

<style>
  .schnell { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; align-content: start; padding: 16px 24px 80px; max-width: 1100px; }
  @media (max-width: 900px) { .schnell { padding: 12px 16px 80px; } }
  .feld { display: grid; grid-template-columns: minmax(0, 1fr); gap: 4px; margin: 8px 0; }
  input[type='text'] { width: 100%; font: inherit; }
  .mitn { display: flex; gap: 8px; align-items: center; margin-bottom: 8px; }
</style>
