<script lang="ts">
  // Baukasten für das Leserennen (Interaktiv): Lesetext einfügen, Aufgaben anklicken, ohne die Text-Schreibweise zu kennen.
  // Der Entwurf gehört RundeEditor und darf unvollständig sein; Fehler stehen direkt an der Aufgabe. Nichts wird still gekürzt.
  import { tick, type Snippet } from 'svelte';
  import { WFN } from '$lib/wettkampf';
  import {
    ARTEN, ART_NAME, MAX_AUFGABEN, MAX_FRAGE, MAX_LESETEXT, MAX_OPTIONEN, MAX_WORT, MAX_WOERTER, MIN_OPTIONEN,
    BEISPIEL_AUFGABEN, BEISPIEL_TEXT, absaetze, doppeln, entwurfAusAufgabe, neueAufgabe, verschieben, woerterZahl,
    type LeseArt, type LeseEntwurf, type LesePruefung,
  } from '$lib/lesebau';

  let { lesetext = $bindable(), aufgaben = $bindable(), pruefung, einstellungen }: {
    lesetext: string; aufgaben: LeseEntwurf[]; pruefung: LesePruefung; einstellungen: Snippet;
  } = $props();

  let tab = $state<'text' | 'aufgaben'>('text'); // nur auf schmalen Geräten sichtbar; breit stehen beide nebeneinander
  let geloescht = $state<{ q: LeseEntwurf; index: number } | null>(null);
  let meldung = $state('');
  const buchstabe = (i: number) => String.fromCharCode(65 + i);
  const aps = $derived(absaetze(lesetext));
  const leer = $derived(!lesetext.trim() && !aufgaben.length);
  const voll = $derived(aufgaben.length >= MAX_AUFGABEN);

  async function zeigen(id: number, feld = 'lese-frage-') {
    await tick();
    const el = document.getElementById(feld + id);
    el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    el?.focus({ preventScroll: true });
  }
  function hinzu(art: LeseArt) {
    if (voll) return;
    const q = neueAufgabe(art);
    aufgaben.push(q);
    tab = 'aufgaben';
    meldung = `Aufgabe ${aufgaben.length} hinzugefügt.`;
    void zeigen(q.id);
  }
  function kopieren(i: number) {
    const neu = doppeln(aufgaben, i);
    if (neu === aufgaben) return;
    aufgaben = neu;
    meldung = `Aufgabe ${i + 1} dupliziert.`;
    void zeigen(aufgaben[i + 1].id);
  }
  function bewegen(i: number, nach: number) {
    const id = aufgaben[i].id;
    aufgaben = verschieben(aufgaben, i, nach);
    meldung = `Aufgabe ${nach + 1} von ${aufgaben.length}.`;
    void zeigen(id, 'lese-hoch-');
  }
  function entfernen(i: number) {
    geloescht = { q: aufgaben[i], index: i };
    aufgaben.splice(i, 1);
    meldung = 'Aufgabe gelöscht.';
  }
  function zurueck() {
    if (!geloescht || voll) return;
    const { q, index } = geloescht;
    aufgaben.splice(Math.min(index, aufgaben.length), 0, q);
    geloescht = null;
    meldung = 'Aufgabe wiederhergestellt.';
    void zeigen(q.id);
  }
  function antwortHinzu(q: LeseEntwurf) {
    if (q.optionen.length >= MAX_OPTIONEN) return;
    q.optionen.push('');
    void zeigen(q.id, `lese-opt-${q.optionen.length - 1}-`);
  }
  function antwortWeg(q: LeseEntwurf, j: number) {
    if (q.optionen.length <= MIN_OPTIONEN) return;
    q.optionen.splice(j, 1);
    if (q.richtig === j) q.richtig = -1; else if (q.richtig > j) q.richtig--;
  }
  function variante(q: LeseEntwurf) {
    if (q.woerter.length >= MAX_WOERTER) return;
    q.woerter.push('');
    void zeigen(q.id, `lese-wort-${q.woerter.length - 1}-`);
  }
  function beispiel() {
    if (!leer) return;
    lesetext = BEISPIEL_TEXT;
    aufgaben = BEISPIEL_AUFGABEN.map(entwurfAusAufgabe);
  }
</script>

<div class="lese" role="group" aria-label="Lesetext und Aufgaben">
  <nav class="zeile wrap tabs" aria-label="Ansicht im Leserennen-Baukasten">
    <button class="chip" aria-pressed={tab === 'text'} onclick={() => (tab = 'text')}>Lesetext</button>
    <button class="chip" aria-pressed={tab === 'aufgaben'} onclick={() => (tab = 'aufgaben')}>Aufgaben ({aufgaben.length})</button>
  </nav>
  <div class="gitter">
    <section class="spalte" class:aus={tab !== 'text'} aria-label="Lesetext">
      <h3>Lesetext</h3>
      <label class="feld"><span class="klein leise">Englischen Text hier einfügen. Absätze trennst du mit einer Leerzeile.</span>
        <textarea id="lese-text" class="eingabe lesefeld" lang="en" rows="14" bind:value={lesetext} placeholder="Paste the reading text here …" aria-describedby="lese-zaehler"></textarea>
      </label>
      <p id="lese-zaehler" class="klein zaehler" class:warn={lesetext.length > MAX_LESETEXT}>
        <b>{woerterZahl(lesetext).toLocaleString('de-DE')}</b> Wörter · {aps.length} {aps.length === 1 ? 'Absatz' : 'Absätze'} ·
        <span>{lesetext.length.toLocaleString('de-DE')} von {MAX_LESETEXT.toLocaleString('de-DE')} Zeichen</span>
      </p>
      <progress class="balken" class:warn={lesetext.length > MAX_LESETEXT} max={MAX_LESETEXT} value={Math.min(lesetext.length, MAX_LESETEXT)} aria-label="Länge des Lesetexts"></progress>
      {#each pruefung.lesetext as f}<p class="fehler klein" role="alert">{f}</p>{/each}
      {#each pruefung.lesetextHinweise as h}<p class="hinweis klein">Nur Textmodus: {h}</p>{/each}
      {#if leer}<button class="knopf" onclick={beispiel}>Beispiel einfügen (work placement)</button>{/if}
      {#if aps.length}
        <div class="vorschau" aria-label="Vorschau des Lesetexts mit Absatznummern">
          <h4>Vorschau <span class="leise klein">· Absatznummern nur zur Ansicht, der Text bleibt unverändert</span></h4>
          {#each aps as a, i}<div class="absatz"><span class="nr" aria-label={'Absatz ' + (i + 1)}>{i + 1}</span><p lang="en">{a}</p></div>{/each}
        </div>
      {/if}
    </section>

    <section class="spalte" class:aus={tab !== 'aufgaben'} aria-label="Aufgaben">
      <h3>Aufgaben <span class="leise klein">· {aufgaben.length} von {MAX_AUFGABEN}</span></h3>
      <div class="sr" role="status" aria-live="polite">{meldung}</div>
      {#if geloescht}<div class="zeile wrap" role="status">Aufgabe gelöscht. <button class="chip" disabled={voll} onclick={zurueck}>Rückgängig</button></div>{/if}
      {#each pruefung.gesamt as f}<p class="fehler klein" role="alert">{f}</p>{/each}
      {#each aufgaben as q, i (q.id)}
        {@const p = pruefung.aufgaben[i]}
        <article class="karte aufgabe" class:problem={p.fehler.length > 0} aria-label={'Aufgabe ' + (i + 1)}>
          <div class="zeile wrap kopf">
            <b>Aufgabe {i + 1}</b>
            <span class="aktionen">
              <button id={'lese-hoch-' + q.id} class="chip" aria-label={`Aufgabe ${i + 1} nach oben`} disabled={!i} onclick={() => bewegen(i, i - 1)}>↑</button>
              <button class="chip" aria-label={`Aufgabe ${i + 1} nach unten`} disabled={i === aufgaben.length - 1} onclick={() => bewegen(i, i + 1)}>↓</button>
              <button class="chip" aria-label={`Aufgabe ${i + 1} duplizieren`} disabled={voll} onclick={() => kopieren(i)}>Doppeln</button>
              <button class="chip" aria-label={`Aufgabe ${i + 1} löschen`} onclick={() => entfernen(i)}>Löschen</button>
            </span>
          </div>
          <div class="zeile wrap" role="group" aria-label={`Typ von Aufgabe ${i + 1}`}>
            {#each ARTEN as a}<button class="chip" aria-pressed={q.art === a} onclick={() => (q.art = a)}>{ART_NAME[a]}</button>{/each}
          </div>
          <label class="feld"><span class="klein leise">Aufgabentext <span class:warn={q.text.trim().length > MAX_FRAGE}>({q.text.trim().length}/{MAX_FRAGE})</span></span>
            <input id={'lese-frage-' + q.id} class="eingabe" lang="en" bind:value={q.text} placeholder={q.art === 'wort' ? 'Find a word in the text that means …' : q.art === 'wfn' ? 'Statement about the text.' : 'Question about the text?'} />
          </label>
          {#if q.art === 'auswahl'}
            <div class="opts" role="group" aria-label={`Antworten zu Aufgabe ${i + 1}`}>
              {#each q.optionen as _, j}
                <div class="optzeile">
                  <span class="bu" aria-hidden="true">{buchstabe(j)}</span>
                  <input id={`lese-opt-${j}-${q.id}`} class="eingabe" lang="en" aria-label={`Antwort ${buchstabe(j)}`} bind:value={q.optionen[j]} />
                  <button class="chip" aria-pressed={q.richtig === j} aria-label={`Antwort ${buchstabe(j)} ist richtig`} onclick={() => (q.richtig = j)}>{q.richtig === j ? '✓ richtig' : 'richtig?'}</button>
                  <button class="chip" aria-label={`Antwort ${buchstabe(j)} entfernen`} disabled={q.optionen.length <= MIN_OPTIONEN} onclick={() => antwortWeg(q, j)}>×</button>
                </div>
              {/each}
              <button class="chip" disabled={q.optionen.length >= MAX_OPTIONEN} onclick={() => antwortHinzu(q)}>+ Antwort ({q.optionen.length} von {MAX_OPTIONEN})</button>
            </div>
          {:else if q.art === 'wfn'}
            <div class="zeile wrap" role="group" aria-label={`Richtige Lösung von Aufgabe ${i + 1}`}>
              {#each WFN as w, j}<button class="chip" aria-pressed={q.richtig === j} onclick={() => (q.richtig = j)}>{w}</button>{/each}
            </div>
          {:else}
            <div class="opts" role="group" aria-label={`Lösungsvarianten zu Aufgabe ${i + 1}`}>
              <span class="klein leise">Richtige Wörter, kleine Tippfehler der Schüler zählen mit (bis {MAX_WOERTER} Varianten, je höchstens {MAX_WORT} Zeichen).</span>
              {#each q.woerter as _, j}
                <div class="optzeile">
                  <span class="bu" aria-hidden="true">{j + 1}</span>
                  <input id={`lese-wort-${j}-${q.id}`} class="eingabe" lang="en" aria-label={`Lösungsvariante ${j + 1}`} bind:value={q.woerter[j]} />
                  <button class="chip" aria-label={`Variante ${j + 1} entfernen`} disabled={q.woerter.length <= 1} onclick={() => q.woerter.splice(j, 1)}>×</button>
                </div>
              {/each}
              <button class="chip" disabled={q.woerter.length >= MAX_WOERTER} onclick={() => variante(q)}>+ Variante ({q.woerter.length} von {MAX_WOERTER})</button>
            </div>
          {/if}
          {#if p}
            {#each p.fehler as f}<p class="fehler klein" role="alert">{f}</p>{/each}
            {#each p.hinweise as h}<p class="hinweis klein">Nur Textmodus: {h}</p>{/each}
          {/if}
        </article>
      {/each}
      <div class="karte neu" role="group" aria-label="Aufgabe hinzufügen">
        <b>Aufgabe hinzufügen</b>
        <div class="zeile wrap">{#each ARTEN as a}<button class="knopf" disabled={voll} onclick={() => hinzu(a)}>+ {ART_NAME[a]}</button>{/each}</div>
        {#if voll}<p class="klein warn">Mehr als {MAX_AUFGABEN} Aufgaben gehen nicht.</p>{/if}
      </div>
      <details class="karte"><summary>Einstellungen der Runde</summary>{@render einstellungen()}</details>
    </section>
  </div>
</div>

<style>
  .lese { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
  .lese :global(:is(button, input, select, summary)) { min-height: 44px; }
  .lese :global(textarea) { min-height: 44px; }
  .gitter { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; align-items: start; min-width: 0; }
  .spalte { display: flex; flex-direction: column; gap: 8px; min-width: 0; max-width: 46rem; }
  .spalte h3, .spalte h4 { margin: 0; }
  .spalte h3 { font-size: 16px; }
  .spalte h4 { font-size: 14px; margin-bottom: 6px; }
  .aus { display: none; }
  .tabs { display: flex; }
  @media (min-width: 1000px) {
    .gitter { grid-template-columns: minmax(0, 46rem) minmax(0, 46rem); justify-content: start; }
    .aus { display: flex; }
    .tabs { display: none; }
    .spalte:first-child { position: sticky; top: 8px; max-height: calc(100vh / var(--lz, 1) - 16px); overflow: auto; padding-right: 4px; }
  }
  .feld { display: flex; flex-direction: column; gap: 4px; }
  .lesefeld { width: 100%; resize: vertical; font-size: 16px; line-height: 1.55; max-width: 70ch; }
  .zaehler { margin: 0; }
  .balken { width: 100%; max-width: 70ch; height: 6px; accent-color: var(--leo-akzent); }
  .balken.warn { accent-color: var(--leo-warnung); }
  .vorschau { background: var(--leo-flaeche-leise); border: 1px solid var(--leo-linie-fein); border-radius: var(--leo-r-m); padding: 10px 12px; max-height: 420px; overflow: auto; }
  .absatz { display: grid; grid-template-columns: 28px minmax(0, 65ch); gap: 10px; margin-bottom: 10px; }
  .absatz p { margin: 0; line-height: 1.55; overflow-wrap: anywhere; white-space: pre-wrap; }
  .nr { display: inline-grid; place-items: center; width: 24px; height: 24px; border-radius: 6px; background: var(--leo-akzent-hell); color: var(--leo-akzent); font-weight: 800; font-size: 12px; margin-top: 2px; }
  .aufgabe { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
  .aufgabe.problem { border-color: var(--leo-warnung); }
  .kopf { justify-content: space-between; align-items: center; }
  .aktionen { display: inline-flex; flex-wrap: wrap; gap: 6px; }
  .opts { display: flex; flex-direction: column; gap: 6px; align-items: flex-start; }
  .optzeile { display: grid; grid-template-columns: 24px minmax(0, 1fr) auto auto; gap: 6px; align-items: center; width: 100%; }
  .bu { display: inline-grid; place-items: center; width: 24px; height: 24px; border-radius: 6px; background: var(--leo-akzent-hell); color: var(--leo-akzent); font-weight: 800; font-size: 13px; }
  .chip[aria-pressed='true'] { background: var(--leo-akzent); border-color: var(--leo-akzent); color: var(--leo-auf-akzent); }
  .neu { display: flex; flex-direction: column; gap: 8px; border-style: dashed; }
  .wrap { flex-wrap: wrap; gap: 6px; }
  .fehler { color: var(--leo-warnung); margin: 0; }
  .hinweis { color: var(--leo-leise); margin: 0; }
  .warn { color: var(--leo-warnung); }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  p { margin: 0; }
</style>
