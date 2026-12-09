<script lang="ts">
  // Klausur in der Planung festlegen (P27, E212): legt die Spalte im Notenbuch an. Mit `datum` für eine bestimmte
  // Stunde (Kommende Blöcke), sonst mit Auswahl des Tages. Kein unterbrechender Dialog, klappt in der Karte auf.
  import { untrack } from 'svelte';
  import type { Daten, Kurs } from '$lib/typen';
  import type { PlanBlock } from '$lib/semester';
  import { KLAUSUR_ARTEN, klausurAnlegen, namensVorschlag } from '$lib/klausurstoff';
  import { datumWt } from '$lib/hilfen';
  import { speichern, zeige, neueId } from '$lib/speicher.svelte';

  let { d, kurs, bloecke, heute, datum, onfertig }: {
    d: Daten; kurs: Kurs; bloecke: PlanBlock[]; heute: string; datum?: string; onfertig: (datum?: string) => void;
  } = $props();

  const tage = $derived([...new Set(bloecke.filter((b) => b.datum > heute && b.zustand === 'unterricht' && !b.klausur).map((b) => b.datum))]);
  let tag = $state(untrack(() => datum ?? ''));
  let art = $state('Klausur');
  let name = $state('');
  let dauer = $state('90');
  let thema = $state('');
  const vorschlag = $derived(namensVorschlag(kurs, art));
  const untis = $derived(tag ? d.termine?.find((t) => t.quelle === 'untis' && t.art === 'pruefung' && t.datum === tag && t.kursIds?.includes(kurs.id)) : undefined);
  const schonDa = $derived(tag ? kurs.leistungen.find((l) => l.datum === tag && l.gruppe === 'klausuren') : undefined);

  function anlegen() {
    if (!tag) return;
    const l = klausurAnlegen(kurs, { datum: tag, art, name, dauer: art === 'Klausur' ? dauer : '', thema }, neueId());
    speichern();
    zeige(`${l.name} am ${datumWt(tag)} festgelegt`, () => { kurs.leistungen = kurs.leistungen.filter((x) => x !== l); speichern(); });
    onfertig(tag);
  }
</script>

<div class="termin">
  <div class="zeile wrap">
    <b>{datum ? `${art} am ${datumWt(datum)}` : `Neue ${art === 'Klausur' ? 'Klausur' : 'Leistung'}`}</b>
    <span class="klein leise">Legt die Spalte im Notenbuch an. Die Stunde zählt dann nicht mehr als Unterrichtsblock.</span>
  </div>
  <div class="zeile wrap">
    {#each KLAUSUR_ARTEN as a}<button class="pille" aria-pressed={art === a.art} onclick={() => (art = a.art)}>{a.art}</button>{/each}
  </div>
  <div class="felder">
    {#if !datum}
      <label class="feld"><span>Tag</span>
        <select bind:value={tag}><option value="">Tag wählen</option>{#each tage as t}<option value={t}>{datumWt(t)}</option>{/each}</select>
      </label>
    {/if}
    <label class="feld"><span>Name</span><input bind:value={name} placeholder={vorschlag} /></label>
    {#if art === 'Klausur'}<label class="feld kurz"><span>Minuten</span><input inputmode="numeric" bind:value={dauer} /></label>{/if}
    <label class="feld breit"><span>Thema (für die Vordrucke, freiwillig)</span><input bind:value={thema} placeholder="z. B. Global challenges" /></label>
  </div>
  {#if untis}<p class="klein notiz">WebUntis meldet an diesem Tag schon eine Prüfung „{untis.titel}“. L.E.O. verbindet beide.</p>{/if}
  {#if schonDa}<p class="klein warn">An diesem Tag steht schon „{schonDa.name}“ im Notenbuch.</p>{/if}
  <div class="zeile ende">
    <button class="knopf leise" onclick={() => onfertig()}>Abbrechen</button>
    <button class="knopf haupt" disabled={!tag} onclick={anlegen}>{art} festlegen</button>
  </div>
</div>

<style>
  .termin { border: 1px solid var(--leo-linie); border-radius: var(--leo-r-l); padding: 14px 16px; margin: 6px 0 12px; display: flex; flex-direction: column; gap: 10px; background: var(--leo-flaeche-leise); }
  .zeile { display: flex; gap: 8px; align-items: center; }
  .wrap { flex-wrap: wrap; }
  .felder { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 10px; }
  .breit { grid-column: span 2; }
  .kurz { max-width: 120px; }
  .notiz { background: var(--leo-stern-hell); color: var(--leo-stern-text); border-radius: var(--leo-r-m); padding: 8px 12px; margin: 0; }
  .ende { justify-content: flex-end; }
  p { margin: 0; }
  @media (max-width: 600px) { .breit { grid-column: auto; } }
</style>
