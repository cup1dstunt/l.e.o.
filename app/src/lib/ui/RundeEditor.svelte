<script lang="ts">
  // Runde der Sammlung bearbeiten (Interaktiv, E181): Quiz-Wettkampf oder Leserennen. Eingabe in einer einfachen Schreibweise,
  // daneben die fertigen Fragen zur Kontrolle. Antippen einer Antwort in der Vorschau macht sie zur richtigen (antippen statt tippen).
  // Fragen aus einer KI: L.E.O. zeigt eine fertige Bitte zum Kopieren, die Antwort wird hier eingefügt. Keine Schülerdaten an eine KI.
  import { untrack } from 'svelte';
  import { rundeAusText, rundeAlsText, kiVorlage, WK_SEK, WFN, LESE_SPERRE_S } from '$lib/wettkampf';
  import type { MitRunde } from '$lib/typen';

  let { runde, fertig, abbrechen }: { runde: MitRunde; fertig: (r: MitRunde) => void; abbrechen: () => void } = $props();
  const quiz = untrack(() => runde.art === 'quiz');
  let titel = $state(untrack(() => runde.titel));
  let text = $state(untrack(() => rundeAlsText(runde)));
  let sek = $state(untrack(() => runde.sek ?? 20));
  let tempo = $state(untrack(() => !!runde.tempo));
  let knapp = $state(untrack(() => runde.knapp ?? true));
  let lesezeit = $state(untrack(() => runde.lesezeit ?? 0));
  let team = $state(untrack(() => runde.team ?? 0));
  const e = $derived(rundeAusText(text, quiz ? 'quiz' : 'lesen'));
  const anzahl = $derived(quiz ? e.folien.length : e.aufgaben.length);
  const woerter = $derived((e.lesetext ?? '').split(/\s+/).filter(Boolean).length);

  // Titel aus „# …“ übernehmen, wenn noch der Standardtitel drinsteht
  $effect(() => { if (e.titel && /^Neues (Quiz|Leserennen)$/.test(untrack(() => titel))) titel = e.titel; });

  function richtigSetzen(i: number, j: number) {
    const r = { art: runde.art, folien: structuredClone($state.snapshot(e.folien)), lesetext: e.lesetext, aufgaben: structuredClone($state.snapshot(e.aufgaben)) };
    if (quiz) r.folien[i].richtig = j; else r.aufgaben[i].richtig = j;
    text = rundeAlsText(r);
  }
  function anfuegen(art: 'auswahl' | 'wfn' | 'wort') {
    const muster = art === 'auswahl' ? '? Frage\n+ richtige Antwort\n- falsche Antwort\n- falsche Antwort' : art === 'wfn' ? (quiz ? '? Aussage\n= wahr' : '? Statement about the text.\n= not given') : '? Find a word in the text that means "…".\n= word';
    text = `${text.trimEnd()}${text.trim() ? '\n\n' : ''}${muster}`;
  }
  let thema = $state('');
  let kopiert = $state(false);
  async function kiKopieren() {
    try { await navigator.clipboard.writeText(kiVorlage(runde.art, thema)); kopiert = true; setTimeout(() => (kopiert = false), 1800); } catch { /* ohne Zwischenablage: Text steht darunter zum Markieren */ }
  }
  function speichern() {
    fertig({
      ...runde, titel: titel.trim().slice(0, 120) || (quiz ? 'Quiz' : 'Leserennen'), geaendert: new Date().toISOString(),
      folien: quiz ? e.folien : [], ...(quiz ? { sek, tempo, knapp } : { lesetext: e.lesetext ?? '', aufgaben: e.aufgaben, lesezeit, team: team || undefined })
    });
  }
  const PLATZ_QUIZ = `? What does "to decline" mean?
+ to go down
- to go up
- to stay the same

? "Soar" means to rise quickly.
= wahr`;
  const PLATZ_LESEN = `Oben der Lesetext, mit Leerzeilen zwischen den Absätzen.

? Where is the company from?
+ Leeds
- London
- Leicester

? The company was founded in 2019.
= not given

? Find a word that means "able to be used again".
= reusable | re-usable`;
</script>

<section class="karte editor">
  <div class="zeile kopf"><h2 class="raum">{quiz ? 'Quiz-Wettkampf' : 'Leserennen'} bearbeiten</h2><button class="link klein" onclick={abbrechen}>Abbrechen</button></div>
  <label class="feld"><span class="klein leise">Titel</span><input class="eingabe" bind:value={titel} maxlength="120" /></label>

  <div class="einst">
    {#if quiz}
      <div class="zeile klein wrap"><span class="name">Zeit je Frage</span>{#each WK_SEK as s}<button class="chip" aria-pressed={sek === s} onclick={() => (sek = s)}>{s ? `${s} s` : 'ohne'}</button>{/each}</div>
      <div class="zeile klein wrap"><span class="name">Punkte</span>
        <button class="chip" aria-pressed={!tempo} onclick={() => (tempo = false)}>nur richtig zählt</button>
        <button class="chip" aria-pressed={tempo} disabled={!sek} onclick={() => (tempo = true)}>mit Tempo-Bonus</button>
      </div>
      <div class="zeile klein wrap"><span class="name">Am Handy</span>
        <button class="chip" aria-pressed={knapp} onclick={() => (knapp = true)}>nur A–D</button>
        <button class="chip" aria-pressed={!knapp} onclick={() => (knapp = false)}>mit Antworttexten</button>
      </div>
      <p class="klein leise">{tempo && sek ? 'Richtig sofort: 1000 Punkte, richtig kurz vor Schluss: 500.' : 'Jede richtige Antwort 1000 Punkte, egal wie schnell. So kommen langsame Leser und schwaches WLAN mit.'} {knapp ? 'Die Frage steht groß an der Tafel, am Handy nur die Buchstaben.' : 'Für hintere Reihen: Antworten auch am Handy.'}</p>
    {:else}
      <div class="zeile klein wrap"><span class="name">Erst lesen</span>{#each [0, 1, 2, 3, 5] as m}<button class="chip" aria-pressed={lesezeit === m} onclick={() => (lesezeit = m)}>{m ? `${m} min` : 'Aufgaben sofort'}</button>{/each}</div>
      <div class="zeile klein wrap"><span class="name">Spielweise</span>{#each [0, 2, 3, 4] as t}<button class="chip" aria-pressed={team === t} onclick={() => (team = t)}>{t ? `Teams zu ${t}` : 'einzeln'}</button>{/each}</div>
      <p class="klein leise">Der Text bleibt am Handy jederzeit über „Text“ erreichbar. Falsche Antworten kosten {LESE_SPERRE_S} Sekunden Pause statt Punkten, damit Raten sich nicht lohnt. {team ? 'L.E.O. lost die Teams aus den Anwesenden (nur mit Namen).' : ''}</p>
    {/if}
  </div>

  <div class="spalten">
    <div class="links">
      <p class="klein leise hilfe">{#if quiz}Jede Frage beginnt mit <code>?</code>. Darunter <code>+</code> die richtige und <code>-</code> falsche Antworten (2 bis 6), oder <code>= wahr</code> / <code>= falsch</code>.{:else}Oben der <b>Lesetext</b>. Darunter die Aufgaben, jede beginnt mit <code>?</code>: Auswahl mit <code>+</code>/<code>-</code>, <code>= true</code> / <code>= false</code> / <code>= not given</code>, oder <code>= Lösungswort</code> (mehrere mit <code>|</code>, kleine Tippfehler zählen).{/if}</p>
      <textarea class="eingabe text" rows={quiz ? 16 : 22} bind:value={text} placeholder={quiz ? PLATZ_QUIZ : PLATZ_LESEN} aria-label={quiz ? 'Fragen' : 'Lesetext und Aufgaben'} spellcheck="false"></textarea>
      <div class="zeile wrap klein">
        <span class="leise">Anfügen:</span>
        <button class="chip" onclick={() => anfuegen('auswahl')}>Auswahl A–D</button>
        <button class="chip" onclick={() => anfuegen('wfn')}>{quiz ? 'Wahr/falsch' : 'True/false/not given'}</button>
        {#if !quiz}<button class="chip" onclick={() => anfuegen('wort')}>Wort im Text</button>{/if}
      </div>
      <details class="ki">
        <summary class="klein">Fragen von einer KI erstellen lassen</summary>
        <p class="klein leise">L.E.O. schickt nichts an eine KI. Du kopierst die Bitte in eine KI deiner Wahl (z. B. die der Schule) und fügst die Antwort oben ein. {quiz ? '' : 'Die Bitte ist auf Englisch, damit der Text gleich auf Englisch kommt.'} Keine Schülernamen hineinschreiben.</p>
        <div class="zeile wrap"><input class="eingabe raum" bind:value={thema} placeholder={quiz ? 'Thema, z. B. „Unit 4: Trends beschreiben, B1“' : 'Thema und Niveau, z. B. „a small startup from Leeds, B1“'} /><button class="knopf" onclick={kiKopieren}>{kopiert ? 'Kopiert' : 'Bitte kopieren'}</button></div>
        <pre class="vorlage">{kiVorlage(runde.art, thema)}</pre>
      </details>
    </div>

    <div class="rechts">
      <p class="klein"><b>{anzahl}</b> {quiz ? `Frage${anzahl === 1 ? '' : 'n'}` : `Aufgabe${anzahl === 1 ? '' : 'n'} · ${woerter} Wörter Text`}<span class="leise"> · Antippen macht eine Antwort zur richtigen</span></p>
      {#if e.fehler.length}
        <ul class="fehler klein">{#each e.fehler as f}<li>{f}</li>{/each}</ul>
      {/if}
      <ol class="vorschau">
        {#if quiz}
          {#each e.folien as f, i}
            <li><p class="ft">{f.text}</p>
              <div class="opts">{#each f.optionen ?? [] as o, j}<button class="opt" class:ok={j === f.richtig} onclick={() => richtigSetzen(i, j)}><span class="bu">{String.fromCharCode(65 + j)}</span>{o}</button>{/each}</div>
            </li>
          {/each}
        {:else}
          {#each e.aufgaben as a, i}
            <li><p class="ft" lang="en">{a.text}</p>
              {#if a.art === 'wort'}
                <p class="klein"><span class="typ">Wort im Text</span> {(a.woerter ?? []).join(' oder ')}</p>
              {:else}
                <div class="opts">{#each (a.art === 'wfn' ? WFN : a.optionen ?? []) as o, j}<button class="opt" class:ok={j === a.richtig} onclick={() => richtigSetzen(i, j)}>{#if a.art === 'auswahl'}<span class="bu">{String.fromCharCode(65 + j)}</span>{/if}{o}</button>{/each}</div>
              {/if}
            </li>
          {/each}
        {/if}
      </ol>
    </div>
  </div>

  <div class="zeile wrap fuss">
    <button class="knopf haupt" disabled={!!e.fehler.length || !anzahl} onclick={speichern}>Speichern</button>
    <button class="knopf leise" onclick={abbrechen}>Abbrechen</button>
    {#if e.fehler.length}<span class="klein warn">Erst die markierten Stellen beheben.</span>{/if}
  </div>
</section>

<style>
  .editor { display: flex; flex-direction: column; gap: 12px; border-color: var(--leo-akzent); }
  .kopf h2 { margin: 0; font-size: 17px; }
  .feld { display: flex; flex-direction: column; gap: 4px; }
  .einst { display: flex; flex-direction: column; gap: 6px; }
  .einst p { margin: 2px 0 0; }
  .name { width: 96px; flex: none; color: var(--leo-leise); }
  .wrap { flex-wrap: wrap; gap: 6px; }
  .chip[aria-pressed='true'] { background: var(--leo-akzent); border-color: var(--leo-akzent); color: var(--leo-auf-akzent); }
  .spalten { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 16px; align-items: start; }
  @media (max-width: 860px) { .spalten { grid-template-columns: 1fr; } }
  .links, .rechts { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
  .hilfe { margin: 0; }
  code { background: var(--leo-taste); border-radius: 4px; padding: 0 4px; font-size: .95em; }
  textarea.text { width: 100%; resize: vertical; font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace; font-size: 14px; line-height: 1.5; }
  .ki summary { cursor: pointer; color: var(--leo-akzent); font-weight: 600; min-height: 32px; }
  .ki p { margin: 6px 0; }
  .vorlage { white-space: pre-wrap; font-size: 12px; background: var(--leo-flaeche-leise); border: 1px solid var(--leo-linie-fein); border-radius: var(--leo-r-m); padding: 10px; max-height: 200px; overflow: auto; user-select: all; }
  .fehler { margin: 0; padding: 8px 12px 8px 28px; background: var(--leo-warnung-hell); color: var(--leo-warnung); border-radius: var(--leo-r-m); }
  .vorschau { margin: 0; padding: 0 0 0 22px; display: flex; flex-direction: column; gap: 10px; max-height: 620px; overflow: auto; }
  .vorschau li { padding-bottom: 10px; border-bottom: 1px solid var(--leo-linie-fein); }
  .ft { margin: 0 0 6px; font-weight: 600; }
  .opts { display: flex; flex-wrap: wrap; gap: 6px; }
  .opt { font: inherit; font-size: 14px; color: inherit; display: inline-flex; align-items: center; gap: 6px; min-height: 36px; padding: 4px 12px 4px 6px; border-radius: var(--leo-r-m); border: 1px solid var(--leo-linie); background: var(--leo-karte); cursor: pointer; }
  .opt.ok { border: 2px solid var(--leo-akzent); background: var(--leo-akzent-hell); font-weight: 650; }
  .bu { display: inline-grid; place-items: center; width: 24px; height: 24px; border-radius: 6px; background: var(--leo-akzent-hell); color: var(--leo-akzent); font-weight: 800; font-size: 13px; }
  .opt.ok .bu { background: var(--leo-akzent); color: var(--leo-auf-akzent); }
  .typ { color: var(--leo-leise); margin-right: 4px; }
  .fuss { gap: 8px; }
  .warn { color: var(--leo-warnung); }
  .link { background: none; border: 0; padding: 4px 0; color: var(--leo-akzent); font-weight: 600; min-height: 32px; cursor: pointer; }
</style>
