<script lang="ts">
  // Methoden ohne Klasse (B4, E263): planen und Karten drucken (Methodenplaner) und mit eingefügten Namen einteilen
  // (Gruppenpuzzle, Lerntempoduett, Placemat, Stationen). Stand und Planung liegen beim Schnellstart, nie in einer Klasse.
  import { APP_NAME } from '$lib/edition';
  import { app } from '$lib/speicher.svelte';
  import { eingefuegt } from '$lib/namen.svelte';
  import { ohneKlasse, einteilungVerwerfen } from '$lib/ohneklasse.svelte';
  import { heuteISO } from '$lib/hilfen';
  import { schnellstartHolen } from '$lib/schnellstart';
  import Seitenkopf from '$lib/ui/Seitenkopf.svelte';
  import NamenFeld from '$lib/ui/NamenFeld.svelte';
  import MethodenPlaner from '$lib/ui/MethodenPlaner.svelte';
  import MethodeKarte from '$lib/ui/MethodeKarte.svelte';
  import LiveTafel from '$lib/ui/LiveTafel.svelte';

  const d = app.d!;
  schnellstartHolen(d.einstellungen); // vor dem $derived anlegen: Dort darf nichts geändert werden, sonst stürzt die Seite im frischen Profil ab
  const x = $derived.by(() => { eingefuegt.text; return ohneKlasse(); });
  if (!eingefuegt.text.trim()) einteilungVerwerfen(); // nach dem Neuladen sind die Namen weg
  let tafel = $state(false);
</script>

<svelte:head><title>Methoden · {APP_NAME}</title></svelte:head>

<Seitenkopf titel="Methoden" info="Planen, Karten drucken, einteilen" zurueck={{ href: '/', text: 'Start' }} />

<div class="seite methoden-seite">
  <section class="karte">
    <h2>Vorbereiten und drucken</h2>
    <MethodenPlaner eintrag={x.s.lernstoff} einstellungen={d.einstellungen} />
  </section>
  <section class="karte">
    <h2>Wer macht mit?</h2>
    <NamenFeld leer="Zum Einteilen braucht es Namen." />
  </section>
  <MethodeKarte kurs={x.kurs} anwesend={x.liste} lernstoff={x.s.lernstoff} datum={heuteISO()} kurzVon={x.kurzVon} anTafel={() => (tafel = true)} />
</div>

{#if tafel}
  <LiveTafel start="methode" zu={() => (tafel = false)} />
{/if}

<style>
  .methoden-seite { padding: 16px 24px 80px; max-width: 1100px; display: grid; gap: 12px; align-content: start; grid-template-columns: minmax(0, 1fr); }
  @media (max-width: 900px) { .methoden-seite { padding: 12px 16px 80px; } }
</style>
