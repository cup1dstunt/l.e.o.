<script lang="ts">
  // „Ich bin Klassenleitung“ (E179): Rückfall, falls WebUntis die Klassenleitung nicht nennt (teacher1/teacher2 leer).
  // Die Klasse wird beim nächsten Abgleich in WebUntis gesucht und dann wie erkannt behandelt.
  import { app, speichern, zeige } from '$lib/speicher.svelte';
  import { klasseNorm } from '$lib/klassenleitung';
  const e = $derived(app.d!.einstellungen);
  const erkannt = $derived((e.leitung?.klassen ?? []).filter((k) => k.quelle === 'untis').map((k) => k.name));
  const hand = $derived(e.leitungHand ?? []);
  let name = $state('');
  // Vorschläge: eigene Klassen aus dem Stundenplan (meist leitet man eine davon)
  const vorschlaege = $derived([...new Set((app.d?.kurse ?? []).filter((k) => !k.test && !k.archiviert).flatMap((k) => k.klasse.split(/,\s*/)))]
    .filter((k) => k && !erkannt.some((x) => klasseNorm(x) === klasseNorm(k)) && !hand.some((x) => klasseNorm(x) === klasseNorm(k))).sort());
  function dazu(n: string) {
    const t = n.trim();
    if (!t || hand.some((x) => klasseNorm(x) === klasseNorm(t))) return;
    e.leitungHand = [...hand, t];
    name = '';
    speichern();
    zeige(`Klassenleitung ${t} gemerkt. Daten kommen mit dem nächsten WebUntis-Abgleich.`);
  }
  function weg(n: string) {
    e.leitungHand = hand.filter((x) => x !== n);
    if (e.leitung) e.leitung.klassen = e.leitung.klassen.filter((k) => !(k.quelle === 'hand' && klasseNorm(k.name) === klasseNorm(n)));
    speichern();
  }
</script>

<div class="hand">
  <p class="klein">
    {#if erkannt.length}Laut WebUntis bist du Klassenleitung von <b>{erkannt.join(', ')}</b>.{:else}WebUntis nennt dich (noch) nicht als Klassenleitung.{/if}
    Stimmt das nicht, trag die Klasse hier ein.
  </p>
  <div class="zeile wrap">
    {#each hand as h (h)}<span class="chip">Ich bin Klassenleitung: <b>{h}</b><button class="x" type="button" aria-label="{h} entfernen" onclick={() => weg(h)}>×</button></span>{/each}
    {#each vorschlaege.slice(0, 6) as v (v)}<button class="pille" type="button" onclick={() => dazu(v)}>+ {v}</button>{/each}
  </div>
  <form class="zeile" onsubmit={(ev) => { ev.preventDefault(); dazu(name); }}>
    <input class="eingabe" bind:value={name} placeholder="Klasse, z. B. 2FOS25-1" aria-label="Klasse, die du leitest" />
    <button class="knopf leise" type="submit" disabled={!name.trim()}>Ich bin Klassenleitung</button>
  </form>
</div>

<style>
  .hand { display: flex; flex-direction: column; gap: 10px; }
  p { margin: 0; line-height: 1.5; }
  .x { background: none; border: 0; padding: 0 0 0 6px; font-size: 16px; color: var(--leo-leise); }
  form input { flex: 1 1 160px; min-width: 140px; max-width: 260px; }
  form { flex-wrap: wrap; }
</style>
