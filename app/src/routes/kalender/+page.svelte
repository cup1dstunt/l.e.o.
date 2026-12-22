<script lang="ts">
  import PlanAnsichten from '$lib/ui/PlanAnsichten.svelte';
  import Seitenkopf from '$lib/ui/Seitenkopf.svelte';
  // Kalender als eigener Reiter in der Navigation (Feedback 28.11.2026, E125). Vorher Ansicht „Monat“ im Stundenplan.
  import { page } from '$app/state';
  import KalenderMonat from '$lib/ui/KalenderMonat.svelte';
  const start = page.url.searchParams.get('tag') ?? undefined;
  let tag = $state(start);
</script>

<svelte:head><title>Kalender</title></svelte:head>

<Seitenkopf titel="Kalender" info="Termine, Prüfungen, Ferien und Feiertage" />

<div class="seite">
  <PlanAnsichten aktiv="kalender" datum={tag} />
  <KalenderMonat {start} ontag={(t) => (tag = t)} />
</div>

<style>
  .seite { padding: 24px 32px 40px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; }
  @media (max-width: 720px) { .seite { padding: 16px; } }
</style>
