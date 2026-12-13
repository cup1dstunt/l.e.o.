<script lang="ts">
  import QuizWiederholung from './QuizWiederholung.svelte';
  // Interaktiver Unterricht (P29, E229; früher Reiter „Sammlung“, E224/E174): hier wird alles vorbereitet, was Schülerinnen
  // und Schüler am eigenen Handy machen. Ein Ding, ein Weg: Quiz, Leserennen oder Fragenfolge (eine Umfrage ist eine Folge mit
  // einer Frage). Jedes Element: Ausprobieren, An Stunde hängen, Bearbeiten, Kopie. Gestartet wird in der Live-Stunde.
  import { untrack, tick } from 'svelte';
  import { page } from '$app/state';
  import { istAn } from '$lib/module';
  import { app, speichern, zeige, neueId } from '$lib/speicher.svelte';
  import { neueRunde, rundeKurz, rundeFehlt, rundeAusText, stufenAus, KI_BEISPIEL } from '$lib/wettkampf';
  import RundeEditor from '$lib/ui/RundeEditor.svelte';
  import FolgeEditor from '$lib/ui/FolgeEditor.svelte';
  import Probelauf from '$lib/ui/Probelauf.svelte';
  import { datumKurz, datumWt, heuteISO } from '$lib/hilfen';
  import { MIT_ARTEN, MIT_GRUPPEN, artName, artenAn, artUmschalten, kurzErgebnis } from '$lib/mitmachen';
  import { exitAuswertung } from '$lib/interaktiv';
  import { elementArt, elementeFiltern, geplant, neueFolge, anhaengen } from '$lib/mitvorbereiten';
  import { stundenZweiWochen } from '$lib/interaktivfuehrung';
  import { istTestKurs } from '$lib/stundenzeit';
  import type { MitArt, MitRunde, MitVorlage } from '$lib/typen';

  const d = app.d!;
  const heute = heuteISO();
  // Verlauf: alle Stunden mit Mitmachen oder Exit-Ticket, neueste zuerst
  const verlauf = $derived(
    d.kurse.flatMap((k) => Object.entries(k.lernstoff ?? {}).filter(([, l]) => l.mitmachen?.fragen.length || l.exit?.antworten.length)
      .map(([datum, l]) => ({ k, datum, l }))).sort((a, b) => b.datum.localeCompare(a.datum)).slice(0, 60)
  );
  // Welche Arten die Live-Stunde anbietet (E177): weniger Arten = übersichtlichere Karte
  const an = $derived(new Set(artenAn(d.einstellungen.mitArten).map((a) => a.art)));
  function umschalten(art: MitVorlage['art']) {
    d.einstellungen.mitArten = artUmschalten(d.einstellungen.mitArten, art);
    speichern();
  }
  const alle = $derived(d.einstellungen.mitRunden ?? []);
  let suche = $state('');
  let artFilter = $state<'' | 'quiz' | 'lesen' | 'folge'>('');
  let fachFilter = $state('');
  let ungeplant = $state(false);
  const runden = $derived(elementeFiltern(d, alle, { suche, art: artFilter, fach: fachFilter, ungeplant }, heute));
  const faecher = $derived([...new Set(alle.map((r) => r.fach).filter(Boolean) as string[])].sort());
  let bearbeitet = $state<MitRunde | null>(null);
  let probe = $state<MitRunde | null>(null);
  function neu(art: 'quiz' | 'lesen') { bearbeitet = neueRunde(art, neueId()); }
  function ablaufNeu() { bearbeitet = { ...neueFolge('umfrage', neueId()), folien: [] }; }
  function neuFolge(art: MitArt) { bearbeitet = neueFolge(art, neueId()); }
  // Aus Strg+K oder einem Link: ?neu=quiz|lesen|folge|<Art> öffnet den Editor, ?id= ein Element
  $effect(() => {
    const n = page.url.searchParams.get('neu');
    const id = page.url.searchParams.get('id');
    untrack(() => {
      if (n === 'quiz' || n === 'lesen') neu(n);
      else if (n === 'folge') ablaufNeu();
      else if (n && MIT_ARTEN.some((a) => a.art === n)) neuFolge(n as MitArt);
      else if (id) bearbeitet = alle.find((r) => r.id === id) ?? null;
    });
  });
  function fertig(r: MitRunde) {
    const liste = d.einstellungen.mitRunden ?? [];
    d.einstellungen.mitRunden = liste.some((x) => x.id === r.id) ? liste.map((x) => (x.id === r.id ? r : x)) : [r, ...liste];
    speichern();
    bearbeitet = null;
    zeige(`„${r.titel}“ gespeichert. Hänge es an eine Stunde oder starte es in der Live-Stunde.`);
  }
  function kopie(r: MitRunde) {
    const jetzt = new Date().toISOString();
    const k: MitRunde = { ...structuredClone($state.snapshot(r)), id: neueId(), titel: `${r.titel} (Kopie)`.slice(0, 120), erstellt: jetzt, geaendert: jetzt, gelaufen: undefined };
    d.einstellungen.mitRunden = [k, ...(d.einstellungen.mitRunden ?? [])];
    speichern();
    bearbeitet = k;
  }
  function rundeLoeschen(r: MitRunde) {
    const alt = [...(d.einstellungen.mitRunden ?? [])];
    d.einstellungen.mitRunden = alt.filter((x) => x.id !== r.id);
    speichern();
    zeige(`„${r.titel}“ entfernt`, () => { d.einstellungen.mitRunden = alt; speichern(); });
  }
  function top(n: number) { d.einstellungen.mitTop = n; speichern(); }
  // Kommende Stunden (diese und nächste Woche), echte Klassen (Testklassen nur, wenn es keine echten gibt)
  const kurseAktiv = $derived.by(() => { const a = d.kurse.filter((k) => !k.archiviert); const e = a.filter((k) => !istTestKurs(k)); return e.length ? e : a; });
  const stundenAlle = $derived(istAn(d.einstellungen, 'planung') || istAn(d.einstellungen, 'interaktiv') ? stundenZweiWochen(d, kurseAktiv, heute) : []);
  const naechste = $derived(stundenAlle.filter((x) => x.block.zustand === 'unterricht' && x.block.datum >= heute).slice(0, 12));
  let anhangFuer = $state<string | null>(null);
  function anStunde(r: MitRunde, x: (typeof naechste)[number]) {
    const s = x.block.schluessel;
    x.kurs.lernstoff[s] ??= { text: '', hausaufgabe: '' };
    const l = x.kurs.lernstoff[s];
    anhaengen(l, r.id);
    speichern();
    anhangFuer = null;
    zeige(`An ${x.kurs.klasse} · ${datumWt(x.block.datum)} gehängt`);
  }
  let neuOffen = $state(false);
  let einstOffen = $state(false);
  let verlaufOffen = $state(false);
  $effect(() => {
    const h = page.url.hash;
    if (h === '#arten' || h === '#rangliste') { einstOffen = true; tick().then(() => document.getElementById(h.slice(1))?.scrollIntoView()); }
    if (h === '#neu') { neuOffen = true; tick().then(() => document.getElementById('neu')?.scrollIntoView()); }
  });
  // Probelauf: erstes spielbares Element, sonst ein Beispiel-Quiz (nichts wird angelegt oder gespeichert)
  function probieren() {
    const r = alle.find((x) => x.art !== 'lesen' && !rundeFehlt(x));
    if (r) { probe = r; return; }
    const e = rundeAusText(KI_BEISPIEL, 'quiz');
    const jetzt = new Date().toISOString();
    probe = { ...neueRunde('quiz', 'beispiel', jetzt), titel: e.titel || 'Beispielquiz', folien: e.folien, stufen: stufenAus(e.stufen, undefined) };
  }
  function planText(r: MitRunde) {
    const g = geplant(d, r.id, heute)[0];
    if (g) return `geplant ${datumWt(g.datum)} · ${g.kurs.klasse}${g.phase ? ` · ${g.phase}` : ''}`;
    const l = r.gelaufen?.[0];
    return l ? `lief ${datumKurz(l.datum)} in ${l.klasse}${l.anteil !== undefined ? `, ${Math.round(l.anteil * 100)} % richtig` : ''}` : '';
  }
</script>

{#if bearbeitet?.art === 'quiz' || bearbeitet?.art === 'lesen'}
  <div class="arbeitsplatz">{#key bearbeitet.id}<RundeEditor runde={bearbeitet} {fertig} abbrechen={() => bearbeitet = null} />{/key}</div>
{:else if bearbeitet?.art === 'folge'}
  <div class="arbeitsplatz">{#key bearbeitet.id}<FolgeEditor runde={bearbeitet} {fertig} abbrechen={() => bearbeitet = null} />{/key}</div>
{:else}
<div class="seite">
  {#if istAn(d.einstellungen, 'interaktiv')}
  <section aria-label="Neue Aktivität">
    <div class="zeile wrap">
      <h2 class="raum">Neu erstellen</h2>
      <button class="knopf" aria-expanded={neuOffen} onclick={() => (neuOffen = !neuOffen)} data-test="neu-knopf">{neuOffen ? 'Weniger Formate' : 'Alle Formate anzeigen'}</button>
    </div>
    <div class="direkt">
      <button class="neu-k" onclick={() => neu('quiz')}><b>Neues Quiz</b><span class="klein leise">Mit Punkten im gemeinsamen Tempo spielen.</span></button>
      <button class="neu-k" onclick={() => neu('lesen')}><b>Neues Leserennen</b><span class="klein leise">Text und Aufgaben im eigenen Tempo bearbeiten.</span></button>
      <button class="neu-k" onclick={() => neuFolge('galerie')}><b>Galerie</b><span class="klein leise">Gruppenergebnisse sammeln und an der Tafel zeigen.</span></button>
      <button class="neu-k" onclick={ablaufNeu}><b>Ablauf erstellen</b><span class="klein leise">Mehrere Formate nacheinander einsetzen.</span></button>
    </div>
  </section>
  {#if !alle.length && !neuOffen}
    <div class="zeile wrap" data-test="leer">
      <span class="klein leise">Noch keine Aktivitäten. Teste ein Beispiel mit Tafel und Handy ohne Klasse.</span>
      <button class="pille" onclick={probieren}>Beispiel ausprobieren</button>
    </div>
  {/if}
  {#if neuOffen}
  <section class="karte" id="neu">
    <div class="zeile"><h2 class="raum">Neu vorbereiten</h2><button class="link klein" onclick={() => (neuOffen = false)}>Schließen</button></div>
    {#each MIT_GRUPPEN as g (g.gruppe)}
      {@const liste = MIT_ARTEN.filter((a) => a.gruppe === g.gruppe && a.art !== 'galerie')}
      {#if liste.length}
        <div class="gruppe"><span class="gname">{g.name}</span>
          <div class="neu">{#each liste as a (a.art)}<button class="neu-k" onclick={() => neuFolge(a.art)}><b>{a.name}</b><span class="klein leise">{a.hilfe}</span></button>{/each}</div></div>
      {/if}
    {/each}
  </section>
  {/if}
  {#if alle.length || neuOffen}
  <section class="karte" id="sammlung">
    <h2>Meine Sammlung <span class="leise klein">· {alle.length}</span></h2>
    <div class="filter">
      <input class="eingabe suche" type="search" placeholder="Suchen in Titeln und Fragen" bind:value={suche} aria-label="Elemente suchen" />
      <div class="umschalter" role="group" aria-label="Art">
        {#each [['', 'Alle'], ['quiz', 'Quiz'], ['folge', 'Fragen'], ['lesen', 'Lesen']] as [w, t]}<button aria-pressed={artFilter === w} onclick={() => (artFilter = w as typeof artFilter)}>{t}</button>{/each}
      </div>
      {#if faecher.length}<select class="eingabe" bind:value={fachFilter} aria-label="Fach"><option value="">alle Fächer</option>{#each faecher as f}<option value={f}>{f}</option>{/each}</select>{/if}
      <button class="chip" aria-pressed={ungeplant} onclick={() => (ungeplant = !ungeplant)}>noch nicht geplant</button>
    </div>
    <div class="kacheln">
      {#each runden as r (r.id)}
        {@const fehlt = rundeFehlt(r)}
        <article class="kachel" data-element={r.id}>
          <div class="kk"><span class="typ" class:lesen={r.art === 'lesen'} class:folge={r.art === 'folge'}>{elementArt(r)}</span>{#if r.fach}<span class="klein leise">{r.fach}</span>{/if}</div>
          <b class="kt">{r.titel}</b>
          <span class="klein leise">{rundeKurz(r)}{fehlt ? ` · ${fehlt}` : ''}</span>
          {#if planText(r)}<span class="klein plan">{planText(r)}</span>{/if}
          <div class="kz">
            {#if r.art !== 'lesen' && !fehlt}<button class="chip" onclick={() => (probe = r)} data-test="ausprobieren">Ausprobieren</button>{/if}
            {#if naechste.length}<button class="chip" aria-expanded={anhangFuer === r.id} onclick={() => (anhangFuer = anhangFuer === r.id ? null : r.id)}>An Stunde hängen</button>{/if}
            <button class="link klein" onclick={() => (bearbeitet = r)}>Bearbeiten</button>
            <button class="link klein" onclick={() => kopie(r)}>Kopie</button>
            <button class="link klein" onclick={() => rundeLoeschen(r)}>Löschen</button>
          </div>
          {#if anhangFuer === r.id}
            <div class="stunden" role="group" aria-label="Nächste Stunden">
              {#each naechste as x (x.kurs.id + x.block.schluessel)}
                {@const dran = x.kurs.lernstoff[x.block.schluessel]?.runden?.includes(r.id)}
                <button class="pille" disabled={dran} onclick={() => anStunde(r, x)}>{datumWt(x.block.datum)} {x.block.beginn} · {x.kurs.klasse}{dran ? ' ✓' : ''}</button>
              {/each}
            </div>
          {/if}
        </article>
      {:else}
        <p class="klein leise">{alle.length ? 'Nichts passt zur Suche.' : 'Wähle oben ein Format.'}</p>
      {/each}
    </div>
  </section>
  {/if}

  <details class="karte zu" id="rangliste" bind:open={einstOffen}>
    <summary><b>Einstellungen</b> <span class="klein leise">· Arten in der Live-Stunde ({an.size} von {MIT_ARTEN.length} an), Rangliste, Namen</span></summary>
    <div class="klein">
      <p>Standard ist „mit Namen“: Du siehst, wer was geschrieben hat, die Tafel nicht. „Anonym“ ist für ehrliche Rückmeldungen. Nach „Beenden“ ist auf dem Server nichts mehr, hier bleiben die Ergebnisse ohne Namen.</p>
    <div class="zeile klein wrap topwahl"><span class="leise">Rangliste an der Tafel</span>{#each [3, 5, 10] as n}<button class="chip" aria-pressed={(d.einstellungen.mitTop ?? 5) === n} onclick={() => top(n)}>erste {n}</button>{/each}<span class="leise">· alle anderen sehen ihren Platz nur am eigenen Handy</span></div>
    </div>
    <section id="arten">
    <h3>Arten in der Live-Stunde</h3>
    <p class="klein leise">Was hier an ist, steht auf der Karte „Mitmachen“ gleich zur Wahl. Der Rest liegt dort unter „Weitere Arten“, einen Tipp entfernt. Mindestens eine bleibt an.</p>
    {#each MIT_GRUPPEN as g (g.gruppe)}
      <div class="gruppe">
        <span class="gname">{g.name}</span>
        <div class="arten">
          {#each MIT_ARTEN.filter((a) => a.gruppe === g.gruppe) as a (a.art)}
            <button class="art-k" aria-pressed={an.has(a.art)} onclick={() => umschalten(a.art)}>
              <span class="kopf"><b>{a.name}</b><span class="schalter" aria-hidden="true"></span></span>
              <span class="klein leise">{a.hilfe}</span>
            </button>
          {/each}
        </div>
      </div>
    {/each}
    </section>
  </details>

  <details class="karte zu" bind:open={verlaufOffen}>
    <summary><b>Verlauf</b> <span class="klein leise">· was schon gelaufen ist ({verlauf.length})</span></summary>
    {#each verlauf as { k, datum, l }}
      <details>
        <summary><b>{datumKurz(datum)}</b> · {k.klasse} {k.fach} <span class="klein leise">· {(l.mitmachen?.fragen.length ?? 0)} Frage{l.mitmachen?.fragen.length === 1 ? '' : 'n'}{l.exit?.antworten.length ? ` · Exit-Ticket ${l.exit.antworten.length}` : ''}</span></summary>
        {#if l.mitmachen?.wettkampf?.art === 'quiz' && (l.mitmachen.wettkampf.ende || l.mitmachen.beendet)}
          {#key l.mitmachen.wettkampf}<QuizWiederholung kurs={k} raum={l.mitmachen} />{/key}
        {/if}
        {#each l.mitmachen?.fragen ?? [] as f}
          <div class="zeile z"><span class="art klein">{artName(f.art)}</span><span class="raum">{f.text}</span><span class="klein leise">{kurzErgebnis(l.mitmachen!, f)}</span></div>
        {/each}
        {#if l.exit?.antworten.length}
          {@const a = exitAuswertung(l.exit)}
          <div class="zeile z"><span class="art klein">Exit-Ticket</span><span class="raum">{l.exit.fragen.join(' · ')}</span><span class="klein leise">{a.anzahl} Antworten</span></div>
        {/if}
      </details>
    {:else}<p class="klein leise">Noch keine Runden.</p>{/each}
  </details>
  {/if}
</div>
{/if}
{#if probe}<Probelauf runde={probe} schliessen={() => (probe = null)} />{/if}

<style>
  .arbeitsplatz {min-width:0}
  .seite { display: flex; flex-direction: column; gap: 16px; }
  h2 { margin: 0 0 8px; font-size: 17px; }
  p { margin: 0 0 8px; }
  .z { gap: 12px; padding: 8px 0; border-bottom: 1px solid var(--leo-linie-fein); align-items: baseline; }
  .art { flex: none; width: 96px; color: var(--leo-leise); }
  details { border-bottom: 1px solid var(--leo-linie-fein); padding: 8px 0; }
  summary { cursor: pointer; min-height: 32px; }
  .gruppe { margin-top: 12px; }
  .gname { display: block; font-size: var(--leo-text-s); color: var(--leo-leise); text-transform: uppercase; letter-spacing: .05em; font-weight: 650; margin-bottom: 6px; }
  .arten { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 8px; }
  .art-k { display: flex; flex-direction: column; gap: 4px; text-align: left; font: inherit; color: inherit; background: var(--leo-karte); border: 1px solid var(--leo-linie); border-radius: var(--leo-r-l); padding: 12px 14px; min-height: 76px; cursor: pointer; }
  .art-k[aria-pressed='true'] { border-color: var(--leo-akzent); background: var(--leo-akzent-hell); }
  .art-k[aria-pressed='false'] b { color: var(--leo-leise); }
  .art-k .kopf { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
  .schalter { flex: none; width: 36px; height: 20px; border-radius: 999px; background: var(--leo-linie); position: relative; transition: background .2s; }
  .schalter::after { content: ''; position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 50%; background: var(--leo-karte); transition: left .2s; }
  .art-k[aria-pressed='true'] .schalter { background: var(--leo-akzent); }
  .art-k[aria-pressed='true'] .schalter::after { left: 18px; }
  .neu { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 8px; margin: 8px 0 12px; }
  .neu-k { display: flex; flex-direction: column; gap: 4px; text-align: left; font: inherit; color: inherit; background: var(--leo-flaeche-leise); border: 1px dashed var(--leo-linie); border-radius: var(--leo-r-l); padding: 12px 14px; min-height: 76px; cursor: pointer; }
  .neu-k b { color: var(--leo-akzent); }
  .typ { flex: none; font-size: 12px; font-weight: 700; padding: 3px 8px; border-radius: var(--leo-r-pill); background: var(--leo-akzent-hell); color: var(--leo-akzent); }
  .typ.folge { background: var(--leo-flaeche-leise); color: var(--leo-tinte); border: 1px solid var(--leo-linie); }
  .direkt { display: grid; gap: 12px; grid-template-columns: repeat(4, minmax(0, 1fr)); margin-top: 12px; }
  .direkt .neu-k { background: var(--leo-karte); border-style: solid; padding: 18px; gap: 8px; }
  .neu-k:hover, .neu-k:focus-visible { border-color: var(--leo-akzent); background: var(--leo-akzent-hell); }
  @media (max-width: 1080px) { .direkt { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  @media (max-width: 540px) { .direkt { grid-template-columns: 1fr; } }
  details.zu > summary { list-style: none; cursor: pointer; min-height: 32px; display: flex; gap: 8px; align-items: baseline; }
  details.zu { padding: 12px 18px; }
  details.zu[open] > summary { margin-bottom: 8px; }
  details.zu h3 { font-size: 15px; margin: 12px 0 0; }
  .filter { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 12px; }
  .suche { flex: 1; min-width: 200px; }
  .kacheln { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 10px; }
  .kachel { border: 1px solid var(--leo-linie); border-radius: var(--leo-r-l); padding: 12px 14px; display: flex; flex-direction: column; gap: 4px; background: var(--leo-karte); min-width: 0; }
  .kk { display: flex; justify-content: space-between; gap: 8px; align-items: center; }
  .kt { overflow-wrap: anywhere; }
  .plan { color: var(--leo-akzent); font-weight: 600; }
  .kz { display: flex; flex-wrap: wrap; gap: 6px 12px; align-items: center; margin-top: 6px; }
  .stunden { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
  .typ.lesen { background: var(--leo-stern-hell); color: var(--leo-stern); }
  .topwahl { margin-top: 12px; gap: 6px; flex-wrap: wrap; }
  .chip[aria-pressed='true'] { background: var(--leo-akzent); border-color: var(--leo-akzent); color: var(--leo-auf-akzent); }
  .wrap { flex-wrap: wrap; }
  .link { background: none; border: 0; padding: 4px 0; color: var(--leo-akzent); font-weight: 600; min-height: 32px; cursor: pointer; }
  .umschalter { display: inline-flex; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-pill); overflow: hidden; }
  .umschalter button { border: 0; background: var(--leo-karte); padding: 0 12px; min-height: 32px; color: var(--leo-leise); font-size: 12px; cursor: pointer; }
  .umschalter button[aria-pressed='true'] { background: var(--leo-akzent); color: var(--leo-auf-akzent); font-weight: 600; }
</style>
