<script lang="ts">
  // Formate-Spur (P25, E169): wiederkehrende Formate eines Fachs (z. B. Mediation in Englisch) und wie weit die Klasse
  // damit ist: eingeführt, geübt, geprüft. Markiert wird im Block unter „Wie?“, geprüft hier per Tipp.
  import type { Daten, Kurs } from '$lib/typen';
  import { formateFuer, formatStaende, formatHinweis, beispieleFuer } from '$lib/klausurplan';
  import { speichern } from '$lib/speicher.svelte';
  import { datumKurz } from '$lib/hilfen';

  let { d, kurs, heute }: { d: Daten; kurs: Kurs; heute: string } = $props();
  const formate = $derived(formateFuer(d.einstellungen.formate, kurs.fach));
  const staende = $derived(formatStaende(formate, kurs, heute));
  const beispiele = $derived(beispieleFuer(kurs.fach, formate));
  let neu = $state('');
  let offen = $state(false);

  function anlegen(name: string) {
    const n = name.trim();
    if (!n || formate.some((f) => f.name.toLowerCase() === n.toLowerCase())) return;
    d.einstellungen.formate = [...(d.einstellungen.formate ?? []), { id: 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: n, fach: kurs.fach.trim() }];
    neu = '';
    speichern();
  }
  function geprueft(id: string) {
    kurs.formatGeprueft ??= {};
    if (kurs.formatGeprueft[id]) delete kurs.formatGeprueft[id];
    else kurs.formatGeprueft[id] = heute;
    speichern();
  }
  function entfernen(id: string) {
    d.einstellungen.formate = (d.einstellungen.formate ?? []).filter((f) => f.id !== id);
    speichern();
  }
</script>

<section class="karte">
  <div class="zeile wrap">
    <h2 class="raum">Formate in {kurs.fach}</h2>
    <span class="klein leise">Wiederkehrende Formate, die nach und nach dran sein müssen. Im Block unter „Wie?“ antippen.</span>
    <button class="pille" aria-expanded={offen} onclick={() => (offen = !offen)}>{offen ? 'fertig' : 'bearbeiten'}</button>
  </div>
  {#if staende.length}
    <ul class="spur">
      {#each staende as s (s.format.id)}
        <li>
          <b>{s.format.name}</b>
          <span class="stufen">
            <span class="stufe" class:an={!!s.eingefuehrt} title={s.eingefuehrt ? `eingeführt am ${datumKurz(s.eingefuehrt)}` : 'noch nicht eingeführt'}>eingeführt</span>
            <span class="stufe" class:an={s.geuebt > 1} title="{s.geuebt} Blöcke">geübt{s.geuebt > 1 ? ` ${s.geuebt}×` : ''}</span>
            <button class="stufe" class:an={!!s.geprueft} aria-pressed={!!s.geprueft} onclick={() => geprueft(s.format.id)} title={s.geprueft ? `geprüft am ${datumKurz(s.geprueft)}, antippen zum Zurücknehmen` : 'als geprüft markieren (z. B. in einer Klausur)'}>geprüft</button>
          </span>
          <span class="klein" class:warn={!s.eingefuehrt && !s.geplant} class:leise={!!s.eingefuehrt || !!s.geplant}>
            {formatHinweis(s)}{s.zuletzt ? ` · zuletzt ${datumKurz(s.zuletzt)}` : ''}{s.geplant ? ` · geplant ${datumKurz(s.geplant)}` : ''}
          </span>
          {#if offen}<button class="knopf leise mini" onclick={() => entfernen(s.format.id)} aria-label="{s.format.name} entfernen">×</button>{/if}
        </li>
      {/each}
    </ul>
  {:else}
    <p class="klein leise">Noch keine Formate für {kurs.fach}. Sie gelten für alle deine {kurs.fach}-Klassen.</p>
  {/if}
  {#if offen || !staende.length}
    <div class="zeile wrap neu">
      <input class="eingabe" placeholder="Neues Format, z. B. Erörterung" bind:value={neu} onkeydown={(e) => e.key === 'Enter' && anlegen(neu)} />
      <button class="knopf leise" onclick={() => anlegen(neu)} disabled={!neu.trim()}>+ Format</button>
      {#each beispiele as b}<button class="pille" onclick={() => anlegen(b)}>+ {b}</button>{/each}
    </div>
  {/if}
</section>

<style>
  .spur { list-style: none; padding: 0; margin: 10px 0 0; }
  .spur li { display: grid; grid-template-columns: minmax(140px, 220px) auto 1fr auto; gap: 12px; align-items: center; padding: 8px 0; border-top: 1px solid var(--leo-linie-fein); }
  .stufen { display: inline-flex; gap: 4px; }
  .stufe { font-size: 12px; padding: 3px 10px; border-radius: var(--leo-r-pill); border: 1px dashed var(--leo-linie); color: var(--leo-leise); background: transparent; }
  .stufe.an { border: 1px solid transparent; background: var(--leo-akzent-hell); color: var(--leo-akzent); font-weight: 600; }
  button.stufe { cursor: pointer; min-height: 26px; }
  .neu { margin-top: 10px; gap: 6px; }
  .neu button { white-space: nowrap; }
  .mini { min-height: 32px; min-width: 32px; padding: 0 8px; }
  p { margin: 8px 0 0; }
  @media (max-width: 700px) { .spur li { grid-template-columns: 1fr auto; } .spur li > span.klein { grid-column: 1 / -1; } }
</style>
