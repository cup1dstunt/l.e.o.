<script lang="ts">
  // Schnellstart ohne Klasse (B3, E254): Interaktiv für alle, die kein Notenbuch und keine Klassenliste in L.E.O. haben.
  // Namen einfügen (Standard) oder anonym, Format wählen oder aus der Sammlung nehmen, QR-Code an die Tafel. Nichts landet in einer Klasse.
  import { untrack } from 'svelte';
  import { app, speichern } from '$lib/speicher.svelte';
  import { istAn } from '$lib/module';
  import { schnellstartHolen, schnellKurs, raumNamen, namenAlsText, SCHNELL_MAX_NAMEN } from '$lib/schnellstart';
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
  let liste = $state(untrack(() => (raum && !raum.beendet && !raum.anonym ? namenAlsText(raum.namen) : '')));
  const namen = $derived(raumNamen(liste, d.einstellungen.kurzname));
  const mehr = $derived(liste.split(/\r?\n/).filter((z) => z.trim()).length > SCHNELL_MAX_NAMEN);
  let tafel = $state(false);
</script>

<svelte:head><title>Jetzt starten · Interaktiv</title></svelte:head>

<Seitenkopf titel="Jetzt starten" info="Interaktiv ohne Klasse" zurueck={{ href: '/planung?reiter=interaktiv', text: 'Sammlung' }} />

<div class="seite schnell">
  {#if !an}
    <p class="klein leise">Das Modul „Interaktiv“ ist ausgeschaltet. Unter Mehr › Module kannst du es einschalten.</p>
  {:else}
    {#if !laeuft}
      <section class="karte" aria-label="Wer macht mit">
        <h2>Wer macht mit?</h2>
        <label class="feld">Titel (optional)
          <input type="text" maxlength="80" bind:value={s.titel} onchange={speichern} placeholder="z. B. Politik, Unit 7, Wiederholung" data-test="schnell-titel" />
        </label>
        <label class="feld">Namen einfügen, eine Zeile je Person
          <textarea rows="6" bind:value={liste} placeholder={'Anna Muster\nMuster, Ben\n…'} data-test="schnell-namen"></textarea>
        </label>
        <p class="klein leise">Aus Excel oder IServ einfach einfügen. „Vorname Nachname“ oder „Nachname, Vorname“. Auf den Handys erscheint „Anna M.“. {namen.length ? `${namen.length} Name${namen.length === 1 ? '' : 'n'} erkannt.` : 'Ohne Namen wähle unten „anonym“.'}{mehr ? ` Mehr als ${SCHNELL_MAX_NAMEN} Namen gehen nicht, der Rest bleibt weg.` : ''}</p>
        <p class="klein leise">Die Namen bleiben in diesem Raum und verschwinden beim Beenden. Es entsteht keine Klasse und kein Notenbuch.</p>
      </section>
    {/if}

    <MitmachenKarte {kurs} lernstoff={s.lernstoff} anwesend={[]} namenListe={namen} ohneKlasse anTafel={() => (tafel = true)} />
  {/if}
</div>

{#if tafel}
  <Tafel lernstoff={s.lernstoff} start="mitmachen" zu={() => (tafel = false)} />
{/if}

<style>
  .schnell { display: grid; gap: 12px; align-content: start; }
  .feld { display: grid; gap: 4px; margin: 8px 0; }
  textarea, input[type='text'] { width: 100%; font: inherit; }
</style>
