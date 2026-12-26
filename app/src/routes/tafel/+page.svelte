<script lang="ts">
  // Navigation „Tafel“ (E171): Läuft eine Stunde (oder beginnt die nächste in höchstens 20 Minuten), öffnet sich ihre
  // Live-Stunde gleich mit der Tafel-Ansicht, dann gibt es Zufall, Gruppen, Methode und Exit-Ticket mit.
  // Sonst eine Tafel ohne Klasse: Aufgabe, PDF, Timer, Klausur-Uhr. Beenden führt auf die Auswahl (E176).
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { app } from '$lib/speicher.svelte';
  import { stundenHeute, minuten, isoDatum } from '$lib/hilfen';
  import { istAn } from '$lib/module';
  import { stundenAdresse } from '$lib/stundenzeit';
  import { materialListe } from '$lib/material';
  import { schluesselAm } from '$lib/semester';
  import { untrack } from 'svelte';
  import Tafel from '$lib/ui/Tafel.svelte';
  import LiveTafel from '$lib/ui/LiveTafel.svelte';
  import { LIVE } from '$lib/edition';

  const d = app.d!;
  // Leo Live (E318): Der Start öffnet die Tafel gleich mit einem Werkzeug
  const werkzeug = untrack(() => (['timer', 'aufgabe', 'pdf', 'klausur'] as const).find((w) => w === page.url.searchParams.get('werkzeug')));
  const jetzt = new Date();
  const plan = stundenHeute(d, jetzt);
  const bald = plan.naechste && !('tagText' in plan.naechste && plan.naechste.tagText) && minuten(plan.naechste.beginn) - plan.min <= 20 ? plan.naechste : undefined;
  const s = plan.laeuft ?? bald;
  const kurs = s?.kursId ? d.kurse.find((k) => k.id === s.kursId) : undefined;
  const datum = isoDatum(jetzt);
  const umleiten = !!kurs && istAn(d.einstellungen, 'stunde');
  if (umleiten && kurs && s) untrack(() => goto(`${stundenAdresse(kurs.id, { datum, beginn: s.beginn })}&tafel=1`, { replaceState: true }));
  const sk = kurs ? schluesselAm(d, kurs, datum, s?.beginn) : datum; // eigene Stunde, auch die zweite am Tag (E208)
  const material = kurs && istAn(d.einstellungen, 'ablage') ? materialListe(d.material, kurs.id, sk) : [];
</script>

<svelte:head><title>Tafel</title></svelte:head>

{#if LIVE}
  <LiveTafel start={werkzeug} />
{:else if !umleiten}
  <Tafel {kurs} lernstoff={kurs?.lernstoff[sk]} {material} datum={sk} />
{/if}
