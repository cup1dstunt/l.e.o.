<script lang="ts">
  // Felder einer Blitzfrage für Fragenfolgen (P29, E229). Auswahl mit richtiger Antwort, Reihenfolge und Zuordnen kommen aus
  // dem Quiz-Baukasten (QuizFelder), die übrigen Arten haben hier ihre wenigen Felder. Geprüft wird mit frageAus wie in der Stunde.
  import type { MitVorlage } from '$lib/typen';
  import { AMPEL_TEXT, FRAGEN_TEXT, FEEDBACK_KRITERIEN, MIT_MAX_OPTIONEN } from '$lib/mitmachen';
  import QuizFelder from './QuizFelder.svelte';
  let { f = $bindable() }: { f: MitVorlage } = $props();

  const PLATZ: Partial<Record<MitVorlage['art'], string>> = {
    ampel: `leer = „${AMPEL_TEXT}“`, fragen: `leer = „${FRAGEN_TEXT}“`, linie: 'These, z. B. „Homeoffice sollte ein Recht für alle sein.“',
    themen: 'Überschrift, z. B. „Referatsthemen Unit 7“', feedback: 'Wer präsentiert? z. B. „Gruppe 2: Erneuerbare Energien“',
    galerie: 'Aufgabe, z. B. „Eure drei wichtigsten Ergebnisse“', reihenfolge: 'Aufgabe, z. B. „Bringt die Schritte in die richtige Reihenfolge.“',
    zuordnen: 'Aufgabe, z. B. „Ordne zu: Aktiva oder Passiva?“'
  };
  const zeilenArt = $derived(f.art === 'umfrage' || f.art === 'themen' || f.art === 'feedback');
  const zmax = $derived(f.art === 'umfrage' ? MIT_MAX_OPTIONEN : f.art === 'themen' ? 20 : 5);
  const zmin = $derived(f.art === 'feedback' ? 0 : 2);
  const wort = $derived(f.art === 'themen' ? 'Thema' : f.art === 'feedback' ? 'Kriterium' : 'Antwort');
  const zahl = (n: number | undefined) => (n === undefined || !Number.isFinite(n) ? '' : String(n).replace('.', ','));
</script>

<label class="feld"><span>{f.art === 'linie' ? 'These' : f.art === 'galerie' ? 'Arbeitsauftrag für die Gruppen' : f.art === 'themen' ? 'Aufgabe oder Überschrift' : 'Frage'}</span>
  <textarea class="eingabe" rows="2" maxlength="300" placeholder={PLATZ[f.art] ?? 'Frage tippen oder diktieren'} bind:value={f.text} data-test="fragetext"></textarea></label>

{#if f.art === 'galerie'}
  <label class="feld"><span>Abgabe pro Gruppe</span>
    <select class="eingabe" value={f.abgabe ?? 'text'} onchange={(ev) => f.abgabe = ev.currentTarget.value as MitVorlage['abgabe']}>
      <option value="text">Text</option><option value="beides">Text oder Datei</option><option value="datei">Datei erforderlich</option>
    </select>
  </label>
  {#if f.abgabe && f.abgabe !== 'text'}
    <p class="klein leise">PDF oder PowerPoint (.pptx) bis 10 MB je Gerät, 64 MB pro Raum. Nur du kannst Dateien herunterladen. Sichere sie vor dem Beenden des Raums.</p>
  {/if}
{/if}
{#if f.art === 'quiz' || f.art === 'reihenfolge' || f.art === 'zuordnen'}
  <QuizFelder bind:f />
{:else if f.art === 'schaetzen'}
  <label class="feld kurz"><span>Richtige Zahl (leer = ohne Auflösung)</span>
    <input class="eingabe" inputmode="decimal" value={zahl(f.richtig)} oninput={(e) => { const t = e.currentTarget.value.trim().replace(',', '.'); f.richtig = t && Number.isFinite(Number(t)) ? Number(t) : undefined; }} /></label>
{:else if f.art === 'wortwolke'}
  <div class="reihe"><span class="klein leise">Wörter je Person</span>{#each [1, 2, 3] as n}<button class="chip" aria-pressed={(f.max ?? 3) === n} onclick={() => (f.max = n)}>{n}</button>{/each}</div>
{:else if zeilenArt}
  <div class="zeilen">
    {#each f.optionen ?? [] as _, j}
      <div class="reihe">
        <span class="klein leise nr">{f.art === 'umfrage' ? String.fromCharCode(65 + j) : j + 1}</span>
        <input class="eingabe raum" aria-label="{wort} {j + 1}" maxlength={f.art === 'themen' ? 120 : 80} bind:value={f.optionen![j]} />
        <button class="chip" aria-label="{wort} {j + 1} entfernen" disabled={(f.optionen?.length ?? 0) <= zmin} onclick={() => f.optionen!.splice(j, 1)}>×</button>
      </div>
    {/each}
    <div class="reihe"><button class="chip" disabled={(f.optionen?.length ?? 0) >= zmax} onclick={() => f.optionen!.push('')}>+ {wort}</button>
      {#if f.art === 'feedback' && !f.optionen?.length}<span class="klein leise">leer = {FEEDBACK_KRITERIEN.join(', ')}</span>{/if}</div>
  </div>
  {#if f.art === 'themen'}
    <div class="reihe"><span class="klein leise">Plätze je Thema</span>{#each [1, 2, 3, 4, 5] as n}<button class="chip" aria-pressed={(f.plaetze ?? 1) === n} onclick={() => (f.plaetze = n)}>{n}</button>{/each}
      <span class="klein">= <b class="zahl">{(f.optionen ?? []).filter((x) => x.trim()).length * (f.plaetze ?? 1)}</b> Plätze</span></div>
  {/if}
{:else}
  <p class="klein leise">Für diese Art reicht der Text. Die Handys zeigen die Antwortmöglichkeiten selbst.</p>
{/if}

<style>
  .feld { display: grid; gap: 4px; }
  .feld span { font-size: var(--leo-text-s); color: var(--leo-leise); }
  .feld textarea { width: 100%; font: inherit; resize: vertical; }
  .kurz input { max-width: 14em; }
  .zeilen { display: grid; gap: 6px; }
  .reihe { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-top: 6px; }
  .nr { width: 1.5em; text-align: center; }
  .raum { flex: 1; min-width: 8em; }
  [aria-pressed='true'] { background: var(--leo-akzent-hell); border-color: var(--leo-akzent); color: var(--leo-akzent); }
</style>
