<script lang="ts">
  // Fragenfolge bearbeiten (P29, E229): links die Fragen zum Sortieren, Mitte die Felder der Art, rechts die Vorschau.
  // Eine Umfrage ist eine Fragenfolge mit einer Frage. Ohne Punkte. Gespeichert wird nur, wenn jede Frage gültig ist.
  import { untrack } from 'svelte';
  import HilfeKnopf from './HilfeKnopf.svelte';
  import { app } from '$lib/speicher.svelte';
  import { PLAN_ARTEN, FORMAT_BEREICHE, artName, optionen } from '$lib/mitmachen';
  import { folgePruefen, leereFrage } from '$lib/mitvorbereiten';
  import type { MitArt, MitRunde, MitVorlage } from '$lib/typen';
  import { lieferfall } from '$lib/lieferfall';
  import FrageFelder from './FrageFelder.svelte';
  import Probelauf from './Probelauf.svelte';

  let { runde, fertig, abbrechen }: { runde: MitRunde; fertig: (r: MitRunde) => void; abbrechen: () => void } = $props();
  const d = app.d!;
  let titel = $state(untrack(() => runde.titel));
  let fach = $state(untrack(() => runde.fach ?? ''));
  let folien = $state<MitVorlage[]>(untrack(() => structuredClone($state.snapshot(runde.folien))));
  let wahl = $state(0);
  let versucht = $state(false);
  let weg = $state<{ f: MitVorlage; i: number } | null>(null);
  let probe = $state<MitRunde | null>(null); // Probelauf mit dem aktuellen Entwurf (E230), speichert nichts
  const faecher = $derived([...new Set(d.kurse.filter((k) => !k.archiviert).map((k) => k.fach).filter(Boolean))].sort());
  const pruefung = $derived(folgePruefen({ folien }));
  const fehlerZahl = $derived(Object.keys(pruefung.fehler).length);
  const f = $derived(folien[wahl]);
  const einzeln = $derived(folien.length === 1 && !!f);
  const formatTitel = $derived(einzeln && f ? artName(f.art) : 'Ablauf');
  const BLITZ = PLAN_ARTEN.filter((a) => a.art !== 'lesen' && a.art !== 'einsatz');
  // Dieselben Kategorien und dieselbe Reihenfolge wie in der Galerie; noch nicht einsortierte Formate stehen am Ende
  const GRUPPEN = [
    ...FORMAT_BEREICHE.map((b) => ({ titel: b.titel, formate: b.arten.flatMap((art) => BLITZ.filter((a) => a.art === art)) })),
    { titel: 'Weitere Formate', formate: BLITZ.filter((a) => !FORMAT_BEREICHE.some((b) => b.arten.includes(a.art))) }
  ].filter((g) => g.formate.length);

  function fallLaden() {
    if (folien.length) return;
    folien = lieferfall();
    if (!titel.trim()) titel = 'The Missing Shipment';
    if (!fach) fach = faecher.find(x=>x.toLowerCase()==='englisch') ?? '';
    versucht = false;
    wahl = 0;
  }
  let neuOffen = $state(false);
  function dazu(art: MitArt) { neuOffen = false; versucht = false; folien.push(leereFrage(art)); wahl = folien.length - 1; }
  function schieben(i: number, um: number) {
    const j = i + um;
    if (j < 0 || j >= folien.length) return;
    [folien[i], folien[j]] = [folien[j], folien[i]];
    wahl = j;
  }
  function doppeln(i: number) { folien.splice(i + 1, 0, structuredClone($state.snapshot(folien[i]))); wahl = i + 1; }
  function loeschen(i: number) { weg = { f: folien[i], i }; folien.splice(i, 1); wahl = Math.max(0, Math.min(wahl, folien.length - 1)); }
  function zurueck() { if (!weg) return; folien.splice(weg.i, 0, weg.f); wahl = weg.i; weg = null; }
  // Ziehen zum Sortieren (Maus und Finger): Griff halten, über einer anderen Zeile loslassen
  function ablegen(e: PointerEvent, i: number) {
    const ziel = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-frage]');
    const j = ziel ? Number(ziel.dataset.frage) : i;
    if (j === i) return;
    const [x] = folien.splice(i, 1);
    folien.splice(j, 0, x);
    wahl = j;
  }
  function speichern() {
    versucht = true;
    if (fehlerZahl) { const i = Number(Object.keys(pruefung.fehler)[0]); if (i >= 0) wahl = i; return; }
    const t = titel.trim() || (pruefung.fragen[0]?.text ?? '').slice(0, 80) || 'Fragenfolge';
    fertig({ ...runde, titel: t.slice(0, 120), folien: pruefung.fragen.map(({ misch: _m, ...x }) => x), ...(fach ? { fach } : { fach: undefined }), geaendert: new Date().toISOString() });
  }
  function taste(e: KeyboardEvent) {
    if (!folien.length || probe || (e.target as HTMLElement).closest('input, textarea, select')) return;
    if (e.key === 'ArrowDown') { wahl = Math.min(folien.length - 1, wahl + 1); e.preventDefault(); }
    if (e.key === 'ArrowUp') { wahl = Math.max(0, wahl - 1); e.preventDefault(); }
  }
  const vorschau = $derived(f ? (['tps','interview','peer','werkstatt','belege','karten','fehler'].includes(f.art) || f.art === 'mehrfach' || f.art === 'budget' || f.art === 'quiz' || f.art === 'reihenfolge' || f.art === 'zuordnen' || f.art === 'umfrage' || f.art === 'themen' || f.art === 'feedback' ? (f.optionen ?? []).filter((x) => x.trim()) : optionen(f)) : []);
</script>
{#snippet formate()}
  {#each GRUPPEN as g (g.titel)}
    <span class="klein leise gruppe">{g.titel}</span>
    <div class="chips">{#each g.formate as a (a.art)}<span class="chipmit"><button class="chip" onclick={() => dazu(a.art)} title={a.hilfe}>{a.name}</button><HilfeKnopf art={a.art} klein /></span>{/each}</div>
  {/each}
{/snippet}


<svelte:window onkeydown={taste} />
<section class="karte editor" aria-label={formatTitel}>
  <h2>{formatTitel} {runde.titel ? 'bearbeiten' : 'erstellen'}</h2>
  <div class="kopf">
    <input class="eingabe titel" placeholder="Titel für die Sammlung (optional)" bind:value={titel} aria-label="Titel" />
    <select class="eingabe" bind:value={fach} aria-label="Fach"><option value="">ohne Fach</option>{#each faecher as x}<option value={x}>{x}</option>{/each}</select>
    <button class="knopf" onclick={abbrechen}>Abbrechen</button>
    <button class="knopf" disabled={!pruefung.fragen.length} onclick={() => (probe = { ...$state.snapshot(runde), titel: titel.trim() || folien[0]?.text || 'Fragenfolge', folien: $state.snapshot(pruefung.fragen) as MitVorlage[] })} data-test="folge-probe">Ausprobieren</button>
    <button class="knopf haupt" onclick={speichern} data-test="folge-speichern" disabled={!folien.length}>{formatTitel} speichern</button>
  </div>
  {#if probe}<Probelauf runde={probe} schliessen={() => (probe = null)} />{/if}
  {#if versucht && fehlerZahl}<p class="klein warn-text" role="alert">{einzeln ? (pruefung.fehler[0] ?? 'Bitte vervollständige die Eingaben.') : `Unvollständige Schritte im Ablauf · ${fehlerZahl}${pruefung.fehler[wahl] ? ` · hier: ${pruefung.fehler[wahl]}` : ''}`}</p>{/if}

  {#if !folien.length && !weg}
    <section class="lieferfall">
      <div>
        <span class="klein">Business English · B1–B2 · 4 Schritte</span>
        <h3>The Missing Shipment</h3>
        <p>Eine Lieferung landet in der falschen Stadt. Prüft den Versand, spielt das Vokabelduell und löst drei Rätsel. Die Mindmap hilft beim Schreiben der Kundenmail.</p>
      </div>
      <button type="button" class="knopf haupt" onclick={fallLaden}>Beispielablauf laden</button>
    </section>
  {/if}
  <div class="spalten" class:einzeln={einzeln}>
    <ol class="liste" aria-label="Ablauf">
      {#if !einzeln || weg}
      {#each folien as x, i (x)}
        <li data-frage={i} class:an={i === wahl} class:fehler={versucht && pruefung.fehler[i]}>
          <button class="chip griff" aria-label="Frage {i + 1} ziehen" onpointerdown={(e) => e.currentTarget.setPointerCapture(e.pointerId)} onpointerup={(e) => ablegen(e, i)}>⠿</button>
          <button class="zeile-k" onclick={() => (wahl = i)}><span class="klein leise">{i + 1} · {artName(x.art)}</span><b>{x.text || 'Text fehlt'}</b></button>
          <span class="mini">
            <button class="chip" aria-label="Frage {i + 1} nach oben" disabled={!i} onclick={() => schieben(i, -1)}>↑</button>
            <button class="chip" aria-label="Frage {i + 1} nach unten" disabled={i === folien.length - 1} onclick={() => schieben(i, 1)}>↓</button>
            <button class="chip" aria-label="Frage {i + 1} doppeln" onclick={() => doppeln(i)}>⧉</button>
            <button class="chip" aria-label="Frage {i + 1} löschen" onclick={() => loeschen(i)}>×</button>
          </span>
        </li>
      {/each}
      {#if weg}<li class="klein">Frage gelöscht · <button class="link" onclick={zurueck}>Rückgängig</button></li>{/if}
      {/if}
      <li class="neu">
        <!-- P2-4: Ab dem ersten Schritt ist die Formatliste eingeklappt (Q4-16, A5); die erste Wahl bleibt offen sichtbar -->
        {#if folien.length}
          <details bind:open={neuOffen} data-test="format-liste">
            <summary class="klein">+ Weiteres Format hinzufügen</summary>
            {@render formate()}
          </details>
        {:else}
          <span class="klein leise">Erstes Format wählen</span>
          {@render formate()}
        {/if}
      </li>
    </ol>

    <div class="mitte">
      {#if folien.some(x => x.art === 'werkstatt')}<p class="klein">Dieser Ablauf startet wegen der Schreibwerkstatt ohne Namen.</p>{/if}
      {#if f}
        {#key wahl}<h3 class="klein leise">{einzeln ? (f.art === 'galerie' ? 'Gruppenergebnisse sammeln' : artName(f.art)) : `Schritt ${wahl + 1} · ${artName(f.art)}`}</h3><FrageFelder bind:f={folien[wahl]} />
        {#if f.art === 'galerie'}<p class="klein leise">Pro Gruppe gibt ein Gerät ab. Du entscheidest, wann die Texte (bis 600 Zeichen) an der Tafel erscheinen.</p>{/if}{/key}
        {#if versucht && pruefung.fehler[wahl]}<p class="klein warn-text">{pruefung.fehler[wahl]}</p>{/if}
        {#if einzeln && f && ['umfrage', 'quiz', 'frei', 'wortwolke'].includes(f.art)}
          <!-- Q4-16: Eine Umfrage hat eine Frage. Weitere Fragen machen daraus einen Ablauf; der Weg dahin steht hier, nicht nur in der Formatliste -->
          <div class="zeile wrap"><button class="chip" onclick={() => dazu(f.art)} data-test="weitere-frage">+ Weitere {f.art === 'umfrage' ? 'Umfragefrage' : 'Frage'} hinzufügen</button>
            <small class="leise">Mehrere Fragen werden zu einem Ablauf mit Schritten, die du nacheinander startest.</small></div>
        {/if}
      {:else}<p class="klein leise">Wähle ein Format für den ersten Schritt.</p>{/if}
    </div>

    <aside class="vorschau" aria-label="Vorschau">
      <span class="klein leise">Tafel</span>
      <div class="tafel"><b>{f?.text || '…'}</b></div>
      <span class="klein leise">Handy</span>
      <div class="handy">
        <p class="klein"><b>{f?.text || '…'}</b></p>
        {#each (f?.art==='escape' || f?.art==='duell' ? vorschau.slice(0,1) : vorschau) as o, j}<span class="opt">{f?.art === 'umfrage' || f?.art === 'quiz' ? String.fromCharCode(65 + j) + ' ' : ''}{o}</span>{/each}
        {#if f?.art === 'bildpunkt'}
          {#if f.bild}<img src={f.bild} alt="Vorschau der Bildaufgabe" style="width:100%" />{/if}
          <span class="opt">Punkt setzen und korrigieren</span>
        {:else if f?.art === 'escape'}<span class="opt">Schloss 1 von {f.optionen?.length} · Hinweis auf Wunsch</span>
        {:else if f?.art === 'duell'}<span class="opt">A → B → Punkte vergleichen</span>
        {:else if f?.art === 'mindmap'}<span class="opt">Je Ast eine Idee · Freigabe vor Anzeige</span>
        {:else if f?.art === 'tps'}<span class="opt leise">Think → Pair → Share</span>
        {:else if f?.art === 'interview'}<span class="opt leise">A antwortet · Rollen wechseln · B antwortet</span>
        {:else if f?.art === 'peer'}<span class="opt leise">Rückmeldung schreiben und gemeinsam lesen</span>
        {:else if f?.karten}<span class="opt"><b>{f.karten[0].name}</b></span><span class="opt leise" style="white-space:pre-line">{f.karten[0].text || 'Text der Karte'}</span>{#if f.karten[0].ziel}<span class="opt leise">Geheimes Ziel: antippen</span>{/if}
        {:else if f?.art === 'werkstatt'}<span class="opt leise">Entwurf → Überarbeitung → anonyme Abgabe</span>
        {:else if f?.art === 'argumente'}<span class="opt">Pro / Contra</span><span class="opt leise">Argument und Beleg</span>
        {:else if f?.art === 'belege'}<span class="opt leise">Passende Textstellen antippen</span>
        {:else if f?.art === 'fehler'}<span class="opt leise">Fehler antippen und korrigieren</span>
        {:else if f?.art === 'karten'}<span class="opt leise">{f.kategorien?.join(' · ')}</span>
        {:else if f?.art === 'luecken'}
          {#each f.text.split('___').slice(1,9) as _, i}<span class="opt leise">Lücke {i+1}</span>{/each}
        {:else if f?.art === 'budget'}<span class="opt leise">{f.budget} Punkte verteilen</span>
        {:else if f?.art === 'mehrfach'}<span class="opt leise">Alle passenden Antworten auswählen</span>
        {:else if f?.art === 'galerie'}<span class="opt leise">Gruppenname (freiwillig)</span><span class="opt leise">{f.abgabe === 'datei' ? 'Kommentar (freiwillig)' : 'Euer Ergebnis'}</span>{#if f.abgabe && f.abgabe !== 'text'}<span class="opt leise">Datei auswählen · PDF / PPTX / ODP / DOCX / JPG / PNG{f.abgabe === 'beides' ? ' (freiwillig)' : ''}</span>{/if}
        {:else if f?.art === 'zufall'}<span class="opt leise">Jedes Handy macht {f.zufall?.wuerfe} Versuche, die Tafel zählt alle zusammen</span>
        {:else if f?.art === 'daten'}<span class="opt leise">Zahlenfeld am Handy, Boxplot an der Tafel</span>
        {:else if f?.art === 'graph'}<span class="opt leise">Vorgabe-Graph mit Reglern für {f.graph?.typ === 'gerade' ? 'm und b' : 'a, d und e'}</span>
        {:else if f && !vorschau.length}<span class="opt leise">{f.art === 'wortwolke' ? `bis zu ${f.max ?? 3} Wörter` : f.art === 'linie' ? 'Regler: stimme nicht zu … stimme zu' : f.art === 'schaetzen' ? 'Zahl eingeben' : 'Text eingeben'}</span>{/if}
      </div>
      {#if f && ['quiz', 'reihenfolge', 'zuordnen', 'mehrfach', 'luecken', 'fehler', 'belege'].includes(f.art)}<p class="klein leise">Die Lösung erscheint erst beim Auflösen an der Tafel.</p>{/if}
    </aside>
  </div>
</section>

<style>
  .lieferfall { display:flex; align-items:center; justify-content:space-between; gap:16px; flex-wrap:wrap; padding:20px; border-left:5px solid var(--leo-akzent); background:var(--leo-akzent-hell); border-radius:var(--leo-r-m) }
  .lieferfall div { flex:1 1 420px; max-width:76ch }
  .lieferfall h3 { margin:4px 0; font-size:1.28em }
  .lieferfall p { margin:0; line-height:1.5 }
  .editor { display: flex; flex-direction: column; gap: 12px; }
  .kopf { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
  .titel { flex: 1; min-width: 220px; font-weight: 650; }
  .spalten { display: grid; grid-template-columns: minmax(240px, 300px) 1fr minmax(200px, 240px); gap: 16px; align-items: start; }
  @media (min-width: 1001px) {
    .spalten.einzeln { grid-template-columns: minmax(0, 1fr) minmax(240px, 30%); }
    .einzeln .mitte { grid-row: 1; grid-column: 1; }
    .einzeln .vorschau { grid-row: 1 / span 2; grid-column: 2; }
    .einzeln .liste { grid-row: 2; grid-column: 1; }
  }
  @media (max-width: 1000px) { .einzeln .mitte { grid-row: 1; } .spalten { grid-template-columns: 1fr; } }
  .liste { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
  .liste li { display: flex; gap: 6px; align-items: center; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-m); padding: 6px; background: var(--leo-karte); flex-wrap: wrap; }
  .liste li.an { border-color: var(--leo-akzent); background: var(--leo-akzent-hell); }
  .liste li.fehler { border-color: var(--leo-warnung); }
  .liste li.neu summary { cursor: pointer; min-height: 36px; display: flex; align-items: center; color: var(--leo-akzent); font-weight: 600; }
  .liste li.neu { flex-direction: column; align-items: stretch; border-style: dashed; background: var(--leo-flaeche-leise); }
  .zeile-k { flex: 1; min-width: 0; display: flex; flex-direction: column; text-align: left; background: none; border: 0; font: inherit; color: inherit; cursor: pointer; min-height: 44px; }
  .zeile-k b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .griff { touch-action: none; cursor: grab; }
  .mini { display: inline-flex; gap: 2px; }
  .chips { display: flex; flex-wrap: wrap; gap: 4px; }
  .gruppe { display: block; flex-basis: 100%; margin-top: 6px; font-weight: 650; }
  .mitte { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
  .mitte h3 { margin: 0; }
  .vorschau { display: flex; flex-direction: column; gap: 6px; }
  .tafel { background: var(--leo-tinte); color: var(--leo-karte); border-radius: var(--leo-r-m); padding: 14px; min-height: 70px; font-size: var(--leo-text-l); }
  .handy { border: 1px solid var(--leo-linie); border-radius: var(--leo-r-xl); padding: 12px; display: flex; flex-direction: column; gap: 6px; background: var(--leo-karte); }
  .opt { border: 1px solid var(--leo-linie); border-radius: var(--leo-r-m); padding: 6px 8px; font-size: var(--leo-text-s); }
  .chipmit { display: inline-flex; align-items: center; gap: 2px; }
  .link { background: none; border: 0; color: var(--leo-akzent); font-weight: 600; cursor: pointer; }
  .warn-text { color: var(--leo-warnung); }
</style>
