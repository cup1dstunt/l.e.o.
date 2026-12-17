<!-- Entwickler-Feedback (gemeinsamer Kern static/f/feedback-kern.js). Standardmäßig aus, einschaltbar unter Mehr › Erweitert. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { app, abgleich } from '$lib/speicher.svelte';
  import { sitzung } from '$lib/sitzung.svelte';
  import { sichtschutz } from '$lib/sichtschutz.svelte';
  import { fremd } from '$lib/fremd.svelte';
  import { leoFeedbackAnlegen } from '$lib/feedback';

  let instanz: ReturnType<typeof leoFeedbackAnlegen> | undefined;

  onMount(() => {
    instanz = leoFeedbackAnlegen();
    instanz.pruefen();
    return () => instanz?.zerstoeren();
  });

  // Sichtbar nur mit lokalem Schalter, entsperrt, ohne Sichtschutz und nicht am fremden Rechner abgemeldet.
  $effect(() => {
    const an = !!app.d?.einstellungen.feedbackDev && sitzung.entsperrt && !sichtschutz.an && !fremd.an;
    instanz?.setzeAktiv(an);
  });
  // Sperre, Sichtschutz und Abmelden schließen das Fenster und stoppen Aufnahmen.
  $effect(() => {
    if (!sitzung.entsperrt || sichtschutz.an || fremd.an) instanz?.schliessen();
  });
  // Navigation: Entwurf bewahren, neue Meldung für die nächste Seite anbieten (nichts wird umgeleitet).
  $effect(() => {
    page.url.pathname;
    page.url.search;
    instanz?.routeGeaendert();
  });
  $effect(() => {
    abgleich.benutzer;
    abgleich.verbunden;
    instanz?.pruefen();
  });
</script>
