<script lang="ts">
  // Eine Station bearbeiten (E278): am Handy als Blatt von unten, breit als Spalte neben der Karte. Jede Eingabe wird
  // sofort gespeichert, Schließen geht mit „Fertig“, Escape oder Tipp daneben.
  import { tick } from 'svelte';
  import { app, speichern, zeige, neueId } from '$lib/speicher.svelte';
  import { LEVEL, ichKann, MAX_PUNKTE } from '$lib/kannliste';
  import { schieben, finde, punkteZumAendern, linkOk, blockText, ART_NAME } from '$lib/lernkarte';
  import { titelAusLink, linkAus } from '$lib/material';
  import { istAn } from '$lib/module';
  import type { KannPunkt, Kurs, Lernkarte, LernStation, Material } from '$lib/typen';

  let { karte, station, punkte, ohne, kurs, bloecke, material, fertig }: {
    karte: Lernkarte; station: LernStation; punkte: KannPunkt[]; ohne: KannPunkt[];
    kurs?: Kurs; bloecke: number; material: Material[]; fertig: () => void;
  } = $props();

  const d = app.d!;
  const runden = $derived(istAn(d.einstellungen, 'interaktiv') ? d.einstellungen.mitRunden ?? [] : []);
  let neu = $state('');
  let link = $state('');
  let name = $state<HTMLInputElement>();
  $effect(() => { station.id; neu = ''; link = ''; if (!station.titel) tick().then(() => name?.focus()); });

  const liste = () => punkteZumAendern(karte, kurs, neueId);
  const anzahl = () => (kurs ? kurs.kannListen?.find((l) => l.id === karte.kannId)?.punkte.length : karte.punkte?.length) ?? 0;
  function dazu(e: Event) {
    e.preventDefault();
    const text = ichKann(neu);
    if (!text) return;
    if (anzahl() >= MAX_PUNKTE) return zeige(`Höchstens ${MAX_PUNKTE} Punkte je Karte`);
    liste().push({ id: neueId(), text, level: 1, bereich: 'fach', stationId: station.id });
    neu = '';
    speichern();
  }
  function punktWeg(p: KannPunkt) {
    const l = liste(), i = l.indexOf(p);
    l.splice(i, 1);
    speichern();
    zeige('Punkt entfernt', () => { l.splice(i, 0, p); speichern(); });
  }
  function linkDazu(e: Event) {
    e.preventDefault();
    const url = linkAus(link);
    if (!url || !linkOk(url)) return zeige('Bitte eine Adresse mit https:// einfügen');
    station.links = [...(station.links ?? []), { titel: titelAusLink(url), url }];
    link = '';
    speichern();
  }
  function materialUm(id: string) {
    const ids = new Set(station.materialIds);
    if (!ids.delete(id)) ids.add(id);
    station.materialIds = [...ids];
    speichern();
  }
  function blockSetzen(von: number, bis: number) {
    if (von) station.block = von; else delete station.block;
    if (von && bis > von) station.blockBis = bis; else delete station.blockBis;
    speichern();
  }
  function loeschen() {
    const x = finde(karte, station.id)!;
    const { e, i, s } = x;
    e.stationen.splice(i, 1);
    speichern();
    fertig();
    zeige('Station entfernt, ihre Punkte stehen unter „Ohne Station“', () => { e.stationen.splice(i, 0, s); speichern(); });
  }
</script>

<div class="kopf"><h2>Station</h2><button class="knopf haupt" onclick={fertig}>Fertig</button></div>
<label class="feld"><span>Name</span><input bind:this={name} bind:value={station.titel} oninput={speichern} maxlength="120" onkeydown={(e) => e.key === 'Enter' && fertig()} data-test="station-name" /></label>
<div class="umschalter" role="group" aria-label="Art der Station">
  {#each Object.entries(ART_NAME) as [art, text]}
    <button type="button" aria-pressed={station.art === art} onclick={() => { station.art = art as LernStation['art']; speichern(); }}>{text}</button>
  {/each}
</div>

<h3>Ich kann …</h3>
<ul>
  {#each punkte as p (p.id)}
    <li>
      <textarea class="eingabe" rows="2" bind:value={p.text} oninput={speichern} aria-label="Ich-kann-Punkt"></textarea>
      <button class="pille" title="Anforderungsstufe wechseln" aria-label="Stufe {LEVEL[p.level]}, wechseln" onclick={() => { p.level = (p.level % 3 + 1) as 1 | 2 | 3; speichern(); }}>{LEVEL[p.level]}</button>
      <button class="knopf leise mini" aria-label="Punkt entfernen" onclick={() => punktWeg(p)}>×</button>
    </li>
  {/each}
</ul>
<form onsubmit={dazu}>
  <input class="eingabe" placeholder="Ich kann … (Enter für den nächsten)" bind:value={neu} maxlength="240" aria-label="Neuer Ich-kann-Punkt" data-test="punkt-neu" />
  <button class="pille" disabled={!neu.trim()}>Dazu</button>
</form>
{#if ohne.length}
  <details><summary>Ohne Station ({ohne.length})</summary>
    <div class="reihe">{#each ohne as p (p.id)}<button class="pille punkt" onclick={() => { p.stationId = station.id; speichern(); }}>+ {p.text}</button>{/each}</div>
  </details>
{/if}

<h3>Dazu</h3>
{#if kurs && bloecke}
  <div class="zeile wrap">
    <label class="klein">Block <select class="eingabe" value={station.block ?? 0} onchange={(e) => blockSetzen(Number(e.currentTarget.value), station.blockBis ?? 0)}>
      <option value={0}>–</option>{#each Array(bloecke) as _, i}<option value={i + 1}>{i + 1}</option>{/each}</select></label>
    {#if station.block && station.block < bloecke}
      <label class="klein">bis <select class="eingabe" value={station.blockBis ?? station.block} onchange={(e) => blockSetzen(station.block!, Number(e.currentTarget.value))}>
        {#each Array(bloecke - station.block + 1) as _, i}<option value={station.block + i}>{station.block + i}</option>{/each}</select></label>
    {/if}
  </div>
{/if}
{#if material.length}
  <div class="reihe" role="group" aria-label="Material aus der Dateiablage">
    {#each material as m (m.id)}<button class="pille" aria-pressed={!!station.materialIds?.includes(m.id)} onclick={() => materialUm(m.id)}>{m.titel}</button>{/each}
  </div>
{/if}
{#each station.links ?? [] as l, i}
  <div class="zeile"><a href={l.url} target="_blank" rel="noopener noreferrer">{l.titel}</a>
    <button class="knopf leise mini" aria-label="Link entfernen" onclick={() => { station.links!.splice(i, 1); speichern(); }}>×</button></div>
{/each}
<form onsubmit={linkDazu}>
  <input class="eingabe" placeholder="Link einfügen (https://…)" bind:value={link} aria-label="Link" inputmode="url" />
  <button class="pille" disabled={!link.trim()}>Dazu</button>
</form>
{#if runden.length}
  <label class="klein">Quiz oder Leserennen aus deiner Sammlung
    <select class="eingabe" value={station.rundeId ?? ''} onchange={(e) => { if (e.currentTarget.value) station.rundeId = e.currentTarget.value; else delete station.rundeId; speichern(); }}>
      <option value="">keins</option>{#each runden as r (r.id)}<option value={r.id}>{r.titel}</option>{/each}
    </select>
  </label>
{/if}

<div class="zeile wrap fuss">
  <button class="pille" onclick={() => { schieben(karte, station.id, -1); speichern(); }}>↑ früher</button>
  <button class="pille" onclick={() => { schieben(karte, station.id, 1); speichern(); }}>↓ später</button>
  <button class="pille" onclick={loeschen}>Station löschen</button>
</div>

<style>
  .umschalter { display: inline-flex; flex: none; border: 1px solid var(--leo-linie); border-radius: 10px; overflow: hidden; background: var(--leo-karte); }
  .umschalter button { font: inherit; font-weight: 600; border: 0; background: none; color: inherit; min-height: 40px; padding: 0 14px; cursor: pointer; }
  .umschalter button[aria-pressed='true'] { background: var(--leo-akzent); color: var(--leo-auf-akzent); }
  .umschalter button { flex: 1; }
  .umschalter { display: flex; }
  .kopf { display: flex; justify-content: space-between; align-items: center; }
  h2, h3 { margin: 0; }
  h3 { margin-top: var(--leo-a4); font-size: 14px; }
  ul { list-style: none; margin: 0; padding: 0; }
  li { display: flex; gap: 6px; align-items: center; margin-bottom: 6px; }
  textarea { flex: 1; min-width: 0; resize: vertical; }
  form { display: flex; gap: 6px; }
  form .eingabe { flex: 1; min-width: 0; }
  .reihe { display: flex; flex-wrap: wrap; gap: 6px; }
  .punkt { text-align: left; }
  select.eingabe { border: 1px solid var(--leo-linie); border-radius: var(--leo-r-m); padding: 6px 10px; background: var(--leo-karte); min-height: 42px; font: inherit; }
  label.klein { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .fuss { margin-top: var(--leo-a4); }
</style>
