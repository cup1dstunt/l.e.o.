<script lang="ts">
  // Meine Reihen (P28, E224): gespeicherte Unterrichtsreihen mit ihren Stundenblättern, über Klassen und Schuljahre.
  // Speichern im Stundenblatt („Reihe in Meine Reihen“) oder im Halbjahr einer Klasse, übernehmen hier oder dort.
  import { app, speichern, zeige, neueId } from '$lib/speicher.svelte';
  import { datumKurz, heuteISO } from '$lib/hilfen';
  import { ausGespeichert, uebernehmen, hatPlan } from '$lib/planung';
  import type { GespeicherteReihe } from '$lib/typen';

  const d = app.d!;
  const heute = heuteISO();
  const liste = $derived(d.einstellungen.meineReihen ?? []);
  const kurse = $derived(d.kurse.filter((k) => !k.archiviert));
  let ziel = $state<Record<string, string>>({});
  function los(g: GespeicherteReihe) {
    const k = kurse.find((x) => x.id === (ziel[g.id] || kurse.find((y) => y.fach === g.fach)?.id || kurse[0]?.id));
    if (!k) return;
    const vorher = { reihen: JSON.parse(JSON.stringify(k.reihen ?? [])), lernstoff: JSON.parse(JSON.stringify(k.lernstoff)) };
    const r = uebernehmen(d, k, [ausGespeichert(g)], heute, neueId);
    speichern();
    zeige(`„${g.titel}“ in ${k.name}: ${r.stunden} Stundenblätter${r.fehlt ? `, ${r.fehlt} Blöcke passen nicht mehr ins Halbjahr` : ''}`, () => { k.reihen = vorher.reihen; k.lernstoff = vorher.lernstoff; speichern(); });
  }
  function weg(g: GespeicherteReihe) {
    const alt = [...liste];
    d.einstellungen.meineReihen = liste.filter((x) => x.id !== g.id);
    speichern();
    zeige(`„${g.titel}“ entfernt`, () => { d.einstellungen.meineReihen = alt; speichern(); });
  }
  function umbenennen(g: GespeicherteReihe, t: string) { if (t.trim()) { g.titel = t.trim(); speichern(); } }
</script>

<section class="karte" id="reihen">
  <h2>Meine Reihen <span class="leise klein">· {liste.length}</span></h2>
  <p class="klein leise">Reihen mit allen Stundenblättern (Thema, Ziel, Ablauf, Methoden, Quiz), für die Parallelklasse oder das nächste Jahr. Speichern im Stundenblatt mit „Reihe in Meine Reihen“. Material bleibt bei der Klasse; zwischen zwei Klassen kommt es über „Übernehmen“ in der Planung der Klasse mit.</p>
  {#each liste as g (g.id)}
    <div class="z">
      <input class="eingabe titel" value={g.titel} onchange={(ev) => umbenennen(g, ev.currentTarget.value)} aria-label="Titel der Reihe" />
      <span class="klein leise">{g.fach} · {g.bloecke} Blöcke · {g.stunden.filter((s) => hatPlan(s)).length} Stundenblätter · aus {g.herkunft}, {datumKurz(g.gespeichert)}</span>
      <span class="akt">
        <select class="eingabe wahl" value={ziel[g.id] ?? kurse.find((y) => y.fach === g.fach)?.id ?? ''} onchange={(ev) => (ziel[g.id] = ev.currentTarget.value)} aria-label="Klasse">
          {#each kurse as k (k.id)}<option value={k.id}>{k.name}</option>{/each}
        </select>
        <button class="knopf leise klein" onclick={() => los(g)}>hinten anfügen</button>
        <button class="link klein" onclick={() => weg(g)}>Entfernen</button>
      </span>
    </div>
  {:else}
    <p class="klein leise">Noch keine. Öffne eine Stunde in der Planung und tippe „Reihe in Meine Reihen“.</p>
  {/each}
</section>

<style>
  h2 { margin: 0 0 8px; font-size: 17px; }
  p { margin: 0 0 8px; }
  .z { display: grid; grid-template-columns: minmax(160px, 1fr) 2fr auto; gap: 12px; align-items: center; padding: 8px 0; border-top: 1px solid var(--leo-linie-fein); }
  .titel { font-weight: 600; }
  .akt { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  .wahl { min-height: 36px; max-width: 200px; }
  .link { background: none; border: 0; padding: 4px 0; color: var(--leo-akzent); font-weight: 600; min-height: 32px; cursor: pointer; }
  @media (max-width: 900px) { .z { grid-template-columns: 1fr; } }
</style>
