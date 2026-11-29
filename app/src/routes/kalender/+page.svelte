<script lang="ts">
  import Seitenkopf from '$lib/ui/Seitenkopf.svelte';
  // Kalender als eigener Reiter in der Navigation (Feedback 28.11.2026, E125). Vorher Ansicht „Monat“ im Stundenplan.
  import { page } from '$app/state';
  import KalenderMonat from '$lib/ui/KalenderMonat.svelte';
  const start = page.url.searchParams.get('tag') ?? undefined;
</script>

<svelte:head><title>Kalender</title></svelte:head>

<Seitenkopf titel="Kalender" info="Termine, Prüfungen, Ferien und Feiertage">
  {#snippet rechts()}<a class="pille" href="/stundenplan">Stundenplan ›</a>{/snippet}
</Seitenkopf>

<div class="seite">
  <KalenderMonat {start} />
</div>

<style>
  .seite { padding: 24px 32px 40px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; }
  @media (max-width: 720px) { .seite { padding: 16px; } }
</style>
