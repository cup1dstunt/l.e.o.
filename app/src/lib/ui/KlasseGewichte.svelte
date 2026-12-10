<script lang="ts">
  // Notenbuch › Profil und Gewichte (aus der Klassenseite ausgelagert, EF11). Änderungen werden sofort gespeichert.
  import type { Kurs } from '$lib/typen';
  import { speichern } from '$lib/speicher.svelte';
  import { istKA, PROFIL_NAME } from '$lib/bildungsgang';

  let { kurs, onfertig }: { kurs: Kurs; onfertig: () => void } = $props();
  const g = $derived(kurs.gewichte);
  const sa = $derived((g.mitarbeit + g.sl) || 1);
</script>

<h2>Profil und Gewichte</h2>
<p class="leise klein"><b>Klausuren : AT = 50 : 50</b> ist Schulvorgabe und nicht änderbar (E83). Frei ist die Gewichtung innerhalb der AT. Gewichte sind relativ (E41): 1 : 1 und 50 : 50 rechnen gleich. Voreinstellung nach UPZ 0,6 : 0,4.</p>
<div class="formular zwei">
  <label class="feld"><span>Mündliche Leistungen</span><input type="number" min="0" step="0.05" bind:value={kurs.gewichte.mitarbeit} oninput={speichern} /></label>
  <label class="feld"><span>Tests und Sonstiges</span><input type="number" min="0" step="0.05" bind:value={kurs.gewichte.sl} oninput={speichern} /></label>
</div>
<p class="klein anteile">Anteil an der Gesamtnote: <b>Klausuren 50 %</b> · <b>mündlich {Math.round((g.mitarbeit / sa) * 500) / 10} %</b> · <b>Tests und Sonstiges {Math.round((g.sl / sa) * 500) / 10} %</b></p>
<div class="zeile vorlagen">
  {#each [[0.6, 0.4, 'UPZ 60 : 40'], [0.5, 0.5, '50 : 50'], [0.4, 0.6, '40 : 60']] as [m, t, txt]}
    <button class="pille" aria-pressed={Math.abs(g.mitarbeit / sa - (m as number)) < 1e-9} onclick={() => { kurs.gewichte.mitarbeit = m as number; kurs.gewichte.sl = t as number; speichern(); }}>{txt}</button>
  {/each}
</div>
<label class="feld"><span>Rechenprofil</span>
  <select bind:value={kurs.profil} onchange={() => { kurs.profilFest = true; speichern(); }}>
    {#each ['FOS', 'OSZ', 'FHR'] as const as p}<option value={p}>{PROFIL_NAME[p]}</option>{/each}
  </select>
</label>
{#if istKA(kurs.klasse)}<p class="klein">Doppelqualifikation (KA): Die Halbjahresnote ist immer eine Note 1–6. Einzelleistungen in Punkten (FOS-Rechnung, am Ende Note mit Tendenz) oder in Noten (Lernfelder OSZ, Deutsch/Englisch/Mathe/WLSK als Notenschnitt).</p>{/if}
<p class="klein leise">Achtung: Beim Wechsel des Profils bleiben die eingetragenen Zahlen stehen und werden nicht umgerechnet.</p>
<div class="zeile ende"><button class="knopf haupt" onclick={onfertig}>Fertig</button></div>

<style>
  p { margin: 12px 0 6px; }
  .formular { display: flex; flex-direction: column; gap: 12px; margin: 12px 0; }
  .formular.zwei { display: grid; grid-template-columns: 1fr 1fr; }
  .ende { justify-content: flex-end; margin-top: 16px; }
  .anteile { margin: 8px 0 4px; }
  .vorlagen { gap: 6px; flex-wrap: wrap; margin-bottom: 10px; }
  @media (max-width: 720px) { .formular.zwei { grid-template-columns: 1fr; } }
</style>
