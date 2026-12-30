<script lang="ts">
  import { geraeteKey } from '$lib/edition';
  // Runde der Sammlung bearbeiten (Interaktiv, E181): Quiz-Wettkampf oder Leserennen. Eingabe in einer einfachen Schreibweise,
  // daneben die fertigen Fragen zur Kontrolle. Antippen einer Antwort in der Vorschau macht sie zur richtigen (antippen statt tippen).
  // Fragen aus einer KI: L.E.O. zeigt eine fertige Bitte zum Kopieren, die Antwort wird hier eingefügt. Keine Schülerdaten an eine KI.
  import { untrack } from 'svelte';
  import { app } from '$lib/speicher.svelte';
  import { rundeAusText, rundeAlsText, kiVorlage, stufenAus, stufeVon, faktorText, WK_SEK, WFN, LESE_SPERRE_S, STUFEN_FAKTOR, MAX_FOLIEN, TEMPO_SCHONFRIST_SEK } from '$lib/wettkampf';
  import QuizProbe from './QuizProbe.svelte';
  import Probelauf from './Probelauf.svelte';
  import QuizBaukasten from './QuizBaukasten.svelte';
  import LeseBaukasten from './LeseBaukasten.svelte';
  import { aufgabeAusEntwurf, baukastenGeeignet, entwurfAlsText, entwurfAusAufgabe, entwurfAusText, pruefeEntwurf, textGrenzen, type LeseEntwurf } from '$lib/lesebau';
  import { fehlerZuordnen, type Level } from '$lib/quizbau';
  import type { MitRunde, MitVorlage } from '$lib/typen';

  let { runde, fertig, abbrechen }: { runde: MitRunde; fertig: (r: MitRunde) => void; abbrechen: () => void } = $props();
  const quiz = untrack(() => runde.art === 'quiz');
  const lesen = untrack(() => runde.art === 'lesen');
  // E272: was noch nicht in der Sammlung liegt, wird „erstellt“, nicht „bearbeitet“
  const neuAngelegt = untrack(() => !app.d?.einstellungen.mitRunden?.some((x) => x.id === runde.id));
  let titel = $state(untrack(() => runde.titel));
  type Ansicht = 'Baukasten' | 'Studio' | 'Text' | 'Mit KI';
  function gemerkt(): Ansicht {
    try { return localStorage.getItem(geraeteKey('leo.quiz.ansicht')) === 'Studio' ? 'Studio' : 'Baukasten'; } catch { return 'Baukasten'; }
  }
  let probe = $state(false);
  // Leserennen: Baukasten, wenn der Inhalt dort verlustfrei steht (neu oder gültig), sonst bleibt der Textmodus wie bisher.
  let ansicht = $state<Ansicht>(quiz ? gemerkt() : untrack(() => !runde.lesetext?.trim() && !runde.aufgaben?.length || baukastenGeeignet(runde.lesetext, runde.aufgaben) ? 'Baukasten' : 'Text'));
  let lesetextE = $state(untrack(() => runde.lesetext ?? ''));
  let aufgabenE = $state<LeseEntwurf[]>(untrack(() => (runde.aufgaben ?? []).map(entwurfAusAufgabe)));
  const lpr = $derived(pruefeEntwurf(lesetextE, aufgabenE));
  const lbau = $derived(lesen && ansicht === 'Baukasten');
  let wechselFehler = $state<string[]>([]);
  let textAlt = '';
  let textfeld = $state<HTMLTextAreaElement>();
  let folien = $state<MitVorlage[]>(untrack(() => structuredClone($state.snapshot(runde.folien))));
  // Ältere Runden enthalten fünf vorbelegte Faktorplätze, auch bei nur zwei gespielten Leveln.
  let level = $state<Level[]>(untrack(() => {
    const n = Math.max((runde.stufen?.length ?? 0) < 5 ? (runde.stufen?.length ?? 0) : 0, ...runde.folien.map(f => f.stufe ?? 0), ...(runde.stufen ?? []).map((s,i) => s.name || s.faktor !== STUFEN_FAKTOR[i] ? i+1 : 0));
    return Array.from({length:n}, (_,i) => ({ ...(runde.stufen?.[i] ?? { name:'', faktor:STUFEN_FAKTOR[i] }) }));
  }));
  const bautext = $derived(rundeAlsText({art:'quiz', folien, stufen:level}));
  let kiAntwort = $state('');
  const importiert = $derived(rundeAusText(kiAntwort,'quiz'));
  let text = $state(untrack(() => rundeAlsText(runde)));
  // Level-Faktoren (E219): Standard ×1, ×1, ×1,5, ×2, ×2,5; Namen kommen aus „## Level n: Name“ im Text
  let faktoren = $state<number[]>(untrack(() => STUFEN_FAKTOR.map((x, i) => runde.stufen?.[i]?.faktor ?? x)));
  const FAKTOR_WAHL = [1, 1.5, 2, 2.5, 3];
  let sek = $state(untrack(() => runde.sek ?? 20));
  let tempo = $state(untrack(() => !!runde.tempo));
  let knapp = $state(untrack(() => runde.knapp ?? true));
  let etappen = $state(untrack(() => runde.etappen !== false)); // E243: Etappensieger nach jedem Level
  let lesezeit = $state(untrack(() => runde.lesezeit ?? 0));
  let team = $state(untrack(() => runde.team ?? 0));
  const e = $derived(rundeAusText(quiz && ansicht !== 'Text' ? bautext : text, quiz ? 'quiz' : 'lesen'));
  const anzahl = $derived(quiz ? e.folien.length : lbau ? aufgabenE.length : e.aufgaben.length);
  const stufen = $derived(quiz && e.stufen ? stufenAus(e.stufen, faktoren)?.slice(0, e.stufen.length) : undefined);
  const benutzt = $derived([...new Set(e.folien.map((f) => stufeVon(f)))].sort((a, b) => a - b));
  const ARTNAME: Record<string, string> = { quiz: 'Auswahl', schaetzen: 'Schätzen', reihenfolge: 'Reihenfolge', zuordnen: 'Zuordnen', frei: 'Freitext' };
  const artVon = (f: { art: string; optionen?: string[] }) => (f.art === 'quiz' && f.optionen?.length === 2 && f.optionen[0] === 'wahr' ? 'Wahr/falsch' : ARTNAME[f.art] ?? f.art);
  const woerter = $derived((e.lesetext ?? '').split(/\s+/).filter(Boolean).length);
  // Leserennen im Textmodus: Grenzen, die der Parser still abschneiden würde, sind hier Fehler
  const textGr = $derived(lesen && !lbau ? textGrenzen(text) : []);
  const textFehler = $derived([...e.fehler, ...textGr]);
  const gesperrt = $derived(lbau ? !lpr.gueltig || !aufgabenE.length : !!e.fehler.length || !anzahl || !!textGr.length);

  // Titel aus „# …“ übernehmen, wenn noch der Standardtitel drinsteht
  $effect(() => { if (e.titel && (!lbau) && /^Neues (Quiz|Leserennen)$/.test(untrack(() => titel))) titel = e.titel; });

  function uebernehmen(daten: ReturnType<typeof rundeAusText>) {
    folien = daten.folien;
    level = (daten.stufen ?? []).map((name,i) => ({ name, faktor:faktoren[i] ?? STUFEN_FAKTOR[i] }));
  }
  function wechseln(neu: Ansicht) {
    if (neu === ansicht) return;
    if (ansicht === 'Text') {
      if (e.fehler.length) return;
      if (text !== bautext) uebernehmen(e);
      else level.forEach((l,i) => l.faktor = faktoren[i]);
    } else {
      for (const [i, l] of level.entries()) faktoren[i] = l.faktor;
      if (neu === 'Text') text = bautext;
    }
    ansicht = neu;
    if (neu === 'Baukasten' || neu === 'Studio') { try { localStorage.setItem(geraeteKey('leo.quiz.ansicht'),neu); } catch { /* privates Fenster */ } }
  }
  // Leserennen: Wechsel zwischen Baukasten und Text. Bei Fehlern bleibt alles stehen, wie es ist, und die Fehlerstellen werden gezeigt.
  function wechselnLese(neu: Ansicht) {
    if (neu === ansicht) return;
    wechselFehler = [];
    if (neu === 'Text') {
      const r = entwurfAlsText(titel, lesetextE, $state.snapshot(aufgabenE));
      if (r.fehler.length) { wechselFehler = r.fehler; return; }
      text = r.text; textAlt = r.text;
    } else {
      if (text !== textAlt) { // nur wenn der Text geändert wurde, sonst bleibt der Entwurf (samt unbekannten Feldern) wie er ist
        const f = [...e.fehler, ...textGr];
        if (f.length) { wechselFehler = f; return; }
        const r = entwurfAusText(text);
        if (r.fehler.length) { wechselFehler = r.fehler; return; }
        lesetextE = r.lesetext; aufgabenE = r.aufgaben;
      }
    }
    ansicht = neu;
  }
  function zurZeile(n: number) {
    if (!textfeld) return;
    const z = text.split('\n');
    const von = z.slice(0, n - 1).reduce((s, x) => s + x.length + 1, 0);
    textfeld.focus();
    textfeld.setSelectionRange(von, von + (z[n - 1]?.length ?? 0));
  }
  function antwortEinsetzen() {
    if (importiert.fehler.length) return;
    uebernehmen(importiert);
    if (importiert.titel && /^Neues Quiz$/.test(titel)) titel = importiert.titel;
    kiAntwort = '';
    ansicht = 'Baukasten';
  }
  function richtigSetzen(i: number, j: number) {
    if (e.fehler.length) return;
    const r = { art: runde.art, folien: structuredClone($state.snapshot(e.folien)), lesetext: e.lesetext, aufgaben: structuredClone($state.snapshot(e.aufgaben)), stufen: $state.snapshot(stufen) };
    if (quiz) r.folien[i].richtig = j; else r.aufgaben[i].richtig = j;
    text = rundeAlsText(r);
  }
  // Kleine Änderungen an einer Folie über den Text, damit Text und Vorschau eins bleiben (E219)
  function folieAendern(i: number, x: (f: (typeof e.folien)[number]) => void) {
    if (e.fehler.length) return;
    const folien = structuredClone($state.snapshot(e.folien));
    x(folien[i]);
    text = rundeAlsText({ art: 'quiz', folien, stufen: $state.snapshot(stufen) });
  }
  const SEK_FOLIE = [undefined, 0, 10, 20, 30, 45, 60, 90];
  function anfuegen(art: 'auswahl' | 'wfn' | 'wort' | 'zahl' | 'folge' | 'paare' | 'frei' | 'level') {
    const n = (e.stufen?.length ?? 0) + 1;
    const muster = art === 'auswahl' ? '? Frage\n+ richtige Antwort\n- falsche Antwort\n- falsche Antwort' : art === 'wfn' ? (quiz ? '? Aussage\n= wahr' : '? Statement about the text.\n= not given')
      : art === 'zahl' ? '? Schätzfrage\n= 1000 ± 300' : art === 'folge' ? '? Bringe in die richtige Reihenfolge.\n> erster Schritt\n> zweiter Schritt\n> dritter Schritt'
      : art === 'paare' ? '? Ordne zu.\n~ Begriff = Kategorie A\n~ Begriff = Kategorie B' : art === 'frei' ? '? Freitext-Frage\n* Musterlösung'
      : art === 'level' ? `## Level ${Math.min(5, n)}: Name` : '? Find a word in the text that means "…".\n= word';
    text = `${text.trimEnd()}${text.trim() ? '\n\n' : ''}${muster}`;
  }
  let thema = $state('');
  let kiLevel = $state(5);
  let kiJe = $state(10);
  let kiSprache = $state('Deutsch');
  const kiWahl = $derived({ level: kiLevel, jeLevel: kiJe, sprache: kiSprache });
  let kopiert = $state(false);
  async function kiKopieren() {
    try { await navigator.clipboard.writeText(kiVorlage(runde.art === 'lesen' ? 'lesen' : 'quiz', thema, kiWahl)); kopiert = true; setTimeout(() => (kopiert = false), 1800); } catch { /* ohne Zwischenablage: Text steht darunter zum Markieren */ }
  }
  // Leserennen ausprobieren (E255): mit dem Stand des Editors, ungespeichert
  const lesenGesperrt = $derived(gesperrt || (!lbau && (!(e.lesetext ?? '').trim() || !e.aufgaben?.length)));
  const leseProbe = $derived(lesen && probe ? ({ ...$state.snapshot(runde), titel: titel.trim() || 'Leserennen', folien: [], lesezeit, team: team || undefined, ...(lbau ? { lesetext: lesetextE, aufgaben: $state.snapshot(aufgabenE).map(aufgabeAusEntwurf) } : { lesetext: e.lesetext ?? '', aufgaben: structuredClone($state.snapshot(e.aufgaben)) }) } as MitRunde) : null);
  function speichern() {
    if (lbau) {
      if (gesperrt) return;
      // Baukasten: Lesetext unverändert, Aufgaben aus dem Entwurf (eigene Kopien). Weitere Felder der Runde bleiben.
      fertig({ ...runde, titel: titel.trim().slice(0, 120) || 'Leserennen', geaendert: new Date().toISOString(), folien: [], lesetext: lesetextE, aufgaben: $state.snapshot(aufgabenE).map(aufgabeAusEntwurf), lesezeit, team: team || undefined });
      return;
    }
    fertig({
      ...runde, titel: titel.trim().slice(0, 120) || (quiz ? 'Quiz' : 'Leserennen'), geaendert: new Date().toISOString(),
      folien: quiz ? e.folien : [], ...(quiz ? { sek, tempo, knapp, etappen: etappen ? undefined : false, stufen:ansicht === 'Text' ? stufen : level.length ? $state.snapshot(level) : undefined } : { lesetext: e.lesetext ?? '', aufgaben: e.aufgaben, lesezeit, team: team || undefined })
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
  <div class="zeile kopf"><h2 class="raum">{quiz ? 'Quiz-Wettkampf' : 'Leserennen'} {neuAngelegt ? 'erstellen' : 'bearbeiten'}</h2>{#if ansicht === 'Studio' && !probe}<button class="knopf" disabled={!!e.fehler.length} onclick={() => probe = true}>▷ Probespiel</button>{/if}{#if lesen && !probe}<button class="knopf" disabled={lesenGesperrt} onclick={() => probe = true} data-test="lese-probe" title={lesenGesperrt ? 'Erst Lesetext und Aufgaben vervollständigen.' : 'Tafel und Handy ausprobieren, nichts wird gespeichert'}>▷ Ausprobieren</button>{/if}{#if quiz}<button class="knopf haupt" disabled={gesperrt} onclick={speichern}>Speichern</button>{/if}<button class="link klein" onclick={abbrechen}>Abbrechen</button></div>
  <label class="feld"><span class="klein leise">Titel</span><input class="eingabe" bind:value={titel} maxlength="120" /></label>

  {#snippet einstellungen()}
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
      {#if benutzt.length > 1}
        <div class="zeile klein wrap"><span class="name">Etappensieger</span>
          <button class="chip" aria-pressed={etappen} onclick={() => (etappen = true)}>nach jedem Level zeigen</button>
          <button class="chip" aria-pressed={!etappen} onclick={() => (etappen = false)}>nicht zeigen</button>
        </div>
      {/if}
      {#if e.stufen && ansicht === 'Text'}
        <div class="zeile klein wrap"><span class="name">Level-Faktor</span>
          {#each benutzt as st}
            <label class="faktor">L{st}<select class="eingabe klein" bind:value={faktoren[st - 1]}>{#each FAKTOR_WAHL as x}<option value={x}>{faktorText(x)}</option>{/each}</select></label>
          {/each}
        </div>
      {/if}
      <p class="klein leise">{tempo && sek ? `Schnelle Antworten bis 1000, langsame mindestens 500 Punkte; die ersten ${TEMPO_SCHONFRIST_SEK} Sekunden zählen voll.` : 'Jede richtige Antwort 1000 Punkte, egal wie schnell. So kommen langsame Leser und schwaches WLAN mit.'} {knapp ? 'Die Frage steht groß an der Tafel, am Handy nur die Buchstaben.' : 'Für hintere Reihen: Antworten auch am Handy.'}</p>
    {:else}
      <div class="zeile klein wrap"><span class="name">Erst lesen</span>{#each [0, 1, 2, 3, 5] as m}<button class="chip" aria-pressed={lesezeit === m} onclick={() => (lesezeit = m)}>{m ? `${m} min` : 'Aufgaben sofort'}</button>{/each}</div>
      <div class="zeile klein wrap"><span class="name">Spielweise</span>{#each [0, 2, 3, 4] as t}<button class="chip" aria-pressed={team === t} onclick={() => (team = t)}>{t ? `Teams zu ${t}` : 'einzeln'}</button>{/each}</div>
      <p class="klein leise">Der Text bleibt am Handy jederzeit über „Text“ erreichbar. Falsche Antworten kosten {LESE_SPERRE_S} Sekunden Pause statt Punkten, damit Raten sich nicht lohnt. {team ? 'L.E.O. lost die Teams aus den Anwesenden (nur mit Namen).' : ''}</p>
    {/if}
  </div>
  {/snippet}
  {#if lesen}
    <nav class="zeile wrap" aria-label="Leserennen-Editor">{#each ['Baukasten', 'Text'] as name}<button class="chip" aria-pressed={ansicht === name} onclick={() => wechselnLese(name as Ansicht)}>{name}</button>{/each}</nav>
    {#if wechselFehler.length}<div class="fehler klein" role="alert"><b>Wechsel zu {ansicht === 'Baukasten' ? 'Text' : 'Baukasten'} nicht möglich.</b><ul>{#each wechselFehler as f}<li>{f}</li>{/each}</ul></div>{/if}
  {/if}
  {#if quiz}
    <nav class="zeile wrap" aria-label="Quiz-Editor">{#each ['Baukasten', 'Studio', 'Text', 'Mit KI'] as name}<button class="chip" aria-pressed={ansicht === name} disabled={probe || ansicht === 'Text' && name !== 'Text' && !!e.fehler.length} onclick={() => wechseln(name as Ansicht)}>{name}</button>{/each}</nav>
  {/if}
  {#if quiz && probe}
    <QuizProbe {folien} stufen={level} {sek} {tempo} schliessen={() => probe = false} />
  {:else if quiz && (ansicht === 'Baukasten' || ansicht === 'Studio')}
    <QuizBaukasten studio={ansicht === 'Studio'} {sek} bind:folien bind:stufen={level} fehler={fehlerZuordnen(bautext,e.fehler)} {einstellungen} />
  {:else if lbau}
    <LeseBaukasten bind:lesetext={lesetextE} bind:aufgaben={aufgabenE} pruefung={lpr} {einstellungen} />
  {:else if quiz && ansicht === 'Mit KI'}
    {@render kiBereich()}
    <label class="feld">Antwort der KI<textarea class="eingabe text" rows="10" bind:value={kiAntwort}></textarea></label>
    {#if kiAntwort && importiert.fehler.length}<ul class="fehler">{#each importiert.fehler as f}<li>{f}</li>{/each}</ul>{/if}
    <button class="knopf" disabled={!!importiert.fehler.length} onclick={antwortEinsetzen}>In den Baukasten übernehmen</button>
  {:else}
  {@render einstellungen()}
  {#if quiz && e.fehler.length}<strong class="warn">Erst die Fehler im Text beheben</strong>{/if}
  <div class="spalten">
    <div class="links">
      <p class="klein leise hilfe">{#if quiz}Jede Frage beginnt mit <code>?</code> (Risiko-Frage: <code>?!</code>). Darunter <code>+</code> richtig / <code>-</code> falsch (2 bis 6), <code>= wahr</code> / <code>= falsch</code>, <code>= Zahl</code> zum Schätzen (<code>± Toleranz</code>), <code>&gt;</code> Schritte in Reihenfolge, <code>~ Begriff = Kategorie</code>, <code>*</code> Musterlösung (Freitext), <code>@ 30</code> eigene Sekunden. Level: <code>## Level 2: Name</code>.{:else}Oben der <b>Lesetext</b>. Darunter die Aufgaben, jede beginnt mit <code>?</code>: Auswahl mit <code>+</code>/<code>-</code>, <code>= true</code> / <code>= false</code> / <code>= not given</code>, oder <code>= Lösungswort</code> (mehrere mit <code>|</code>, kleine Tippfehler zählen).{/if}</p>
      <textarea class="eingabe text" rows={quiz ? 16 : 22} bind:this={textfeld} bind:value={text} placeholder={quiz ? PLATZ_QUIZ : PLATZ_LESEN} aria-label={quiz ? 'Fragen' : 'Lesetext und Aufgaben'} spellcheck="false"></textarea>
      <div class="zeile wrap klein">
        <span class="leise">Anfügen:</span>
        <button class="chip" onclick={() => anfuegen('auswahl')}>Auswahl A–D</button>
        <button class="chip" onclick={() => anfuegen('wfn')}>{quiz ? 'Wahr/falsch' : 'True/false/not given'}</button>
        {#if !quiz}<button class="chip" onclick={() => anfuegen('wort')}>Wort im Text</button>{/if}
        {#if quiz}
          <button class="chip" onclick={() => anfuegen('zahl')}>Schätzen</button>
          <button class="chip" onclick={() => anfuegen('folge')}>Reihenfolge</button>
          <button class="chip" onclick={() => anfuegen('paare')}>Zuordnen</button>
          <button class="chip" onclick={() => anfuegen('frei')}>Freitext</button>
          <button class="chip" onclick={() => anfuegen('level')}>Neues Level</button>
        {/if}
      </div>
      {#if !quiz}{@render kiBereich()}{/if}
    </div>

    <div class="rechts">
      <p class="klein"><b>{anzahl}</b> {quiz ? `Frage${anzahl === 1 ? '' : 'n'} (höchstens ${MAX_FOLIEN})${e.stufen ? ` · ${benutzt.length} Level` : ''}${e.folien.some((f) => f.risiko) ? ` · ${e.folien.filter((f) => f.risiko).length} Risiko` : ''}` : `Aufgabe${anzahl === 1 ? '' : 'n'} · ${woerter} Wörter Text`}<span class="leise"> · Antippen macht eine Antwort zur richtigen</span></p>
      {#if textFehler.length}
        <ul class="fehler klein">{#each textFehler as f}{@const zn = /Zeile (\d+)/.exec(f)?.[1]}<li>{f} {#if zn && lesen}<button class="chip" onclick={() => zurZeile(Number(zn))}>Zeile {zn} zeigen</button>{/if}</li>{/each}</ul>
      {/if}
      <ol class="vorschau">
        {#if quiz}
          {#each e.folien as f, i}
            {#if e.stufen && (i === 0 || stufeVon(e.folien[i - 1]) !== stufeVon(f))}
              <li class="lvl-kopf" aria-hidden="true"><b>Level {stufeVon(f)}{e.stufen[stufeVon(f) - 1] ? ` · ${e.stufen[stufeVon(f) - 1]}` : ''}</b><span class="leise"> · Punkte {faktorText(faktoren[stufeVon(f) - 1])} · {e.folien.filter((x) => stufeVon(x) === stufeVon(f)).length} Folien</span></li>
            {/if}
            <li value={i + 1}><p class="ft"><span class="typ">{artVon(f)}</span>{#if f.risiko}<span class="risiko">Risiko</span>{/if}{f.text}</p>
              {#if f.art === 'quiz'}
                <div class="opts">{#each f.optionen ?? [] as o, j}<button class="opt" class:ok={j === f.richtig} onclick={() => richtigSetzen(i, j)}><span class="bu">{String.fromCharCode(65 + j)}</span>{o}</button>{/each}</div>
              {:else if f.art === 'reihenfolge'}
                <ol class="klein folge">{#each f.optionen ?? [] as o}<li>{o}</li>{/each}</ol>
              {:else if f.art === 'zuordnen'}
                <p class="klein">{#each f.optionen ?? [] as o, j}<span class="paar">{o} → <b>{f.kategorien?.[f.loesung?.[j] ?? 0]}</b></span>{/each}</p>
              {:else if f.art === 'schaetzen'}
                <p class="klein">Ziel <b>{(f.richtig ?? 0).toLocaleString('de-DE')}</b> · volle Punkte bis ±5 %, 0 Punkte ab ±{(f.toleranz ?? Math.abs((f.richtig ?? 0) / 2)).toLocaleString('de-DE')}</p>
              {:else if f.art === 'frei'}
                <p class="klein">Musterlösung: {(f.muster ?? []).join(' · ')}</p>
              {/if}
              <div class="zeile wrap klein folie-einst">
                <button class="chip" disabled={!!e.fehler.length || (f.art !== 'quiz' && !f.risiko)} aria-pressed={!!f.risiko} onclick={() => folieAendern(i, (x) => { if (x.risiko) delete x.risiko; else x.risiko = true; })}>Risiko</button>
                <label class="leise">Zeit <select class="eingabe klein" value={f.sek === undefined ? '' : String(f.sek)} onchange={(ev) => { const v = (ev.currentTarget as HTMLSelectElement).value; folieAendern(i, (x) => { if (v === '') delete x.sek; else x.sek = Number(v); }); }}>
                  {#each SEK_FOLIE as s}<option value={s === undefined ? '' : String(s)}>{s === undefined ? `wie Runde (${sek ? `${sek} s` : 'ohne'})` : s ? `${s} s` : 'ohne Zeit'}</option>{/each}
                </select></label>
                {#if e.stufen}<label class="leise">Level <select class="eingabe klein" value={String(stufeVon(f))} onchange={(ev) => { const v = Number((ev.currentTarget as HTMLSelectElement).value); folieAendern(i, (x) => { x.stufe = v; }); }}>{#each [1, 2, 3, 4, 5] as n}<option value={String(n)}>{n}</option>{/each}</select></label>{/if}
              </div>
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

  {/if}
  {#snippet kiBereich()}
      <details class="ki" open={quiz}>
        <summary class="klein">Fragen von einer KI erstellen lassen</summary>
        <p class="klein leise">L.E.O. schickt nichts an eine KI. Du kopierst die Bitte in eine KI deiner Wahl (z. B. die der Schule) und fügst die Antwort in L.E.O. ein. {quiz ? '' : 'Die Bitte ist auf Englisch, damit der Text gleich auf Englisch kommt.'} Keine Schülernamen hineinschreiben.</p>
        <div class="zeile wrap"><input class="eingabe raum" bind:value={thema} placeholder={quiz ? 'Thema, z. B. „Unit 4: Trends beschreiben, B1“' : 'Thema und Niveau, z. B. „a small startup from Leeds, B1“'} /><button class="knopf" onclick={kiKopieren}>{kopiert ? 'Kopiert' : 'Bitte kopieren'}</button></div>
        {#if quiz}
          <div class="zeile wrap klein">
            <label>Level <select class="eingabe" bind:value={kiLevel}>{#each [1, 2, 3, 4, 5] as n}<option value={n}>{n}</option>{/each}</select></label>
            <label>Fragen je Level <select class="eingabe" bind:value={kiJe}>{#each [4, 5, 6, 8, 10, 12].filter((n) => n * kiLevel <= MAX_FOLIEN) as n}<option value={n}>{n}</option>{/each}</select></label>
            <label>Sprache <select class="eingabe" bind:value={kiSprache}>{#each ['Deutsch', 'Englisch', 'Französisch', 'Spanisch'] as x}<option value={x}>{x}</option>{/each}</select></label>
          </div>
          <p class="klein leise">Die Antwort der KI einfach komplett in das Antwortfeld einfügen. Ein Codeblock, Nummern oder Fettdruck stören nicht. Fehler zeigt L.E.O. mit Zeilennummer. Ausführliche Anleitung: Handbuch „Quiz mit KI erstellen“.</p>
        {/if}
        <pre class="vorlage">{kiVorlage(runde.art === 'lesen' ? 'lesen' : 'quiz', thema, kiWahl)}</pre>
      </details>
  {/snippet}
  <div class="zeile wrap fuss">
    <button class="knopf haupt" disabled={gesperrt} onclick={speichern}>Speichern</button>
    <button class="knopf leise" onclick={abbrechen}>Abbrechen</button>
    {#if gesperrt && (lbau || e.fehler.length || textGr.length)}<span class="klein warn">Erst die markierten Stellen beheben.</span>{/if}
  </div>
{#if leseProbe}<Probelauf runde={leseProbe} schliessen={() => (probe = false)} />{/if}
</section>

<style>
  .editor :global(aside .name) {width:100%;font-weight:600}
  .editor :global(aside .einst) {gap:12px}
  .editor :global(:is(button,input,select)) {min-height:44px}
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
  .typ { color: var(--leo-leise); margin-right: 6px; font-size: 12px; font-weight: 650; text-transform: uppercase; letter-spacing: .04em; }
  .risiko { color: var(--leo-warnung); margin-right: 6px; font-size: 12px; font-weight: 750; text-transform: uppercase; letter-spacing: .04em; }
  .lvl-kopf { list-style: none; margin-left: -22px; padding: 6px 10px !important; border-radius: var(--leo-r-m); background: var(--leo-akzent-hell); color: var(--leo-akzent); border-bottom: 0 !important; }
  .folge { margin: 0; padding-left: 20px; }
  .paar { display: inline-block; margin-right: 12px; }
  .folie-einst { margin-top: 6px; gap: 8px; align-items: center; }
  .folie-einst select, .faktor select { min-height: 30px; padding: 2px 6px; width: auto; }
  .faktor { display: inline-flex; align-items: center; gap: 4px; }
  .fuss { gap: 8px; }
  .warn { color: var(--leo-warnung); }
  .link { background: none; border: 0; padding: 4px 0; color: var(--leo-akzent); font-weight: 600; min-height: 32px; cursor: pointer; }
</style>
