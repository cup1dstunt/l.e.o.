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
  import { elementArt, elementeFiltern, geplant, neueFolge, anhaengen, phasenNamen } from '$lib/mitvorbereiten';
  import { kommendeMit, fuehrung, stundenZweiWochen } from '$lib/interaktivfuehrung';
  import { stundenAdresse, istTestKurs } from '$lib/stundenzeit';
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
  function neuFolge(art: MitArt) { bearbeitet = neueFolge(art, neueId()); }
  // Aus Strg+K oder einem Link: ?neu=quiz|lesen|folge|<Art> öffnet den Editor, ?id= ein Element
  $effect(() => {
    const n = page.url.searchParams.get('neu');
    const id = page.url.searchParams.get('id');
    untrack(() => {
      if (n === 'quiz' || n === 'lesen') neu(n);
      else if (n === 'folge') neuFolge('umfrage');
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
  const uhr = new Date().toTimeString().slice(0, 5);
  const naechste = $derived(stundenAlle.filter((x) => x.block.zustand === 'unterricht' && x.block.datum >= heute).slice(0, 12));
  const kommende = $derived(kommendeMit(d.einstellungen, stundenAlle, heute, uhr, 6));
  const fuehr = $derived(fuehrung(d.einstellungen, kommende, heute));
  let anhangFuer = $state<string | null>(null);
  function anStunde(r: MitRunde, x: (typeof naechste)[number]) {
    const s = x.block.schluessel;
    x.kurs.lernstoff[s] ??= { text: '', hausaufgabe: '' };
    const l = x.kurs.lernstoff[s];
    anhaengen(l, r.id, phasenNamen(l)[0]);
    speichern();
    anhangFuer = null;
    zeige(`An ${x.kurs.klasse} · ${datumWt(x.block.datum)} gehängt`);
  }
  // Führungsband und Stundenliste: ein Element an eine kommende Stunde hängen
  let stundeOffen = $state('');
  function anKommende(kursId: string, schluessel: string, r: MitRunde) {
    const k = d.kurse.find((x) => x.id === kursId);
    if (!k) return;
    k.lernstoff[schluessel] ??= { text: '', hausaufgabe: '' };
    const l = k.lernstoff[schluessel];
    anhaengen(l, r.id, phasenNamen(l)[0]);
    speichern();
    stundeOffen = '';
    zeige(`„${r.titel}“ an ${k.klasse} gehängt`);
  }
  // Neu vorbereiten klappt unter dem Führungsband auf; Einstellungen und Verlauf liegen eingeklappt am Ende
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

{#if bearbeitet?.art === 'quiz'}
  <div class="arbeitsplatz">{#key bearbeitet.id}<RundeEditor runde={bearbeitet} {fertig} abbrechen={() => bearbeitet = null} />{/key}</div>
{:else if bearbeitet?.art === 'folge'}
  <div class="arbeitsplatz">{#key bearbeitet.id}<FolgeEditor runde={bearbeitet} {fertig} abbrechen={() => bearbeitet = null} />{/key}</div>
{:else}
<div class="seite">
  {#if istAn(d.einstellungen, 'interaktiv')}
  <!-- Führungsband (P30): die vier Schritte mit Stand und Handlung; der nächste Schritt ist hervorgehoben -->
  <section class="band" aria-label="So geht interaktiver Unterricht">
    <div class="gs" class:erledigt={fuehr.sammlung > 0} class:jetzt={fuehr.schritt === 1}>
      <span class="gn"><i>{fuehr.sammlung > 0 ? '✓' : '1'}</i>Vorbereiten</span>
      <p>{fuehr.sammlung ? `${fuehr.sammlung} ${fuehr.sammlung === 1 ? 'Element' : 'Elemente'} in deiner Sammlung` : 'Quiz, Umfrage, Wortwolke und mehr vorab anlegen.'}</p>
      <button class="knopf klein" class:haupt={fuehr.schritt === 1} aria-expanded={neuOffen} onclick={() => (neuOffen = !neuOffen)} data-test="neu-knopf">+ Neu vorbereiten</button>
    </div>
    <div class="gs" class:erledigt={fuehr.stunden > 0 && fuehr.ohne === 0} class:jetzt={fuehr.schritt === 2}>
      <span class="gn"><i>{fuehr.stunden > 0 && fuehr.ohne === 0 ? '✓' : '2'}</i>An Stunden hängen</span>
      <p>{#if !fuehr.stunden}In den nächsten zwei Wochen steht kein Unterricht an.{:else if fuehr.ohne === 0}Alle {fuehr.stunden} kommenden Stunden haben etwas.{:else}<b>{fuehr.mit} von {fuehr.stunden}</b> kommenden Stunden haben etwas.{#if fuehr.naechsteOhne}{' '}<b>{datumWt(fuehr.naechsteOhne.datum)} {fuehr.naechsteOhne.klasse}</b> noch nicht.{/if}{/if}</p>
      {#if fuehr.naechsteOhne && alle.length}<button class="knopf klein" onclick={() => { const n = fuehr.naechsteOhne!; stundeOffen = n.kursId + n.schluessel; document.getElementById('kommende')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>Jetzt anhängen</button>{/if}
    </div>
    <div class="gs" class:jetzt={fuehr.schritt === 3}>
      <span class="gn"><i>3</i>In der Stunde starten</span>
      {#if fuehr.heuteBereit}
        <p>Heute {fuehr.heuteBereit.beginn}, {fuehr.heuteBereit.klasse}: <b>{fuehr.heuteBereit.elemente.map((x) => x.titel).join(' · ')}</b> bereit.</p>
        <a class="knopf klein" class:haupt={fuehr.schritt === 3} href={stundenAdresse(fuehr.heuteBereit.kursId, { datum: fuehr.heuteBereit.datum, beginn: fuehr.heuteBereit.beginn })}>Live-Stunde öffnen</a>
      {:else}
        <p>In der Live-Stunde startest du Angehängtes mit einem Tipp.</p>
      {/if}
    </div>
    <div class="gs">
      <span class="gn"><i>4</i>Ausprobieren</span>
      <p>Tafel und Handy testen, ohne Klasse. Nichts wird gespeichert.</p>
      <button class="knopf klein" onclick={probieren} data-test="band-probelauf">▶ {alle.some((x) => x.art !== 'lesen' && !rundeFehlt(x)) ? 'Probelauf' : 'Beispiel ausprobieren'}</button>
    </div>
  </section>
  <p class="klein leise hinweis">Alle scannen den QR-Code an der Tafel, ohne Konto und ohne Note. <button class="link klein" onclick={() => (einstOffen = true)}>Wie das mit Namen ist</button></p>

  {#if !alle.length && !neuOffen}
    <!-- Erster Start: eine Handlung statt einer Liste -->
    <section class="karte leer" data-test="leer">
      <h2>Deine Klasse macht am Handy mit.</h2>
      <p>Du legst vorab ein Quiz, eine Umfrage oder eine Wortwolke an. In der Stunde tippst du einmal auf „Starten“, alle scannen den QR-Code, ohne Konto, ohne Note.</p>
      <div class="zeile wrap"><button class="knopf haupt gross" onclick={() => neu('quiz')}>Mein erstes Quiz anlegen</button><button class="knopf gross" onclick={probieren}>▶ Beispiel ausprobieren</button><button class="link" onclick={() => (neuOffen = true)}>Andere Art wählen</button></div>
      <p class="klein leise">Das Beispiel läuft nur auf diesem Gerät, ohne Klasse. Du siehst Tafel und Handy so, wie sie die Klasse sieht.</p>
    </section>
  {/if}

  {#if neuOffen}
  <section class="karte" id="neu">
    <div class="zeile"><h2 class="raum">Neu vorbereiten</h2><button class="link klein" onclick={() => (neuOffen = false)}>Schließen</button></div>
    <div class="gruppe"><span class="gname">Wettkampf</span>
      <div class="neu">
        <button class="neu-k" onclick={() => neu('quiz')}><b>Neues Quiz</b><span class="klein leise">Alle im Takt der Tafel, mit Punkten, Leveln und Rangliste.</span></button>
        <button class="neu-k" onclick={() => neu('lesen')}><b>Neues Leserennen</b><span class="klein leise">Text am Handy, Aufgaben im eigenen Tempo, einzeln oder in Teams.</span></button>
      </div></div>
    {#each MIT_GRUPPEN as g (g.gruppe)}
      {@const liste = MIT_ARTEN.filter((a) => a.gruppe === g.gruppe && an.has(a.art))}
      {#if liste.length}
        <div class="gruppe"><span class="gname">{g.name}</span>
          <div class="neu">{#each liste as a (a.art)}<button class="neu-k" onclick={() => neuFolge(a.art)}><b>{a.name}</b><span class="klein leise">{a.hilfe}</span></button>{/each}</div></div>
      {/if}
    {/each}
    <div class="gruppe"><span class="gname">Mehrere Fragen</span>
      <div class="neu"><button class="neu-k" onclick={() => neuFolge('umfrage')}><b>Fragenfolge</b><span class="klein leise">Mehrere Fragen beliebiger Art nacheinander, ohne Punkte. „Als Nächstes“ führt an der Tafel durch.</span></button></div></div>
  </section>
  {/if}

  {#if kommende.length}
  <section class="karte" id="kommende">
    <h2>Kommende Stunden</h2>
    {#each kommende as x (x.kursId + x.schluessel)}
      {@const offen = stundeOffen === x.kursId + x.schluessel}
      <div class="nz" class:leer={!x.elemente.length}>
        <span class="wann"><b class="zahl">{datumWt(x.datum)}</b><span class="klein leise block">{x.beginn} · {x.klasse}</span></span>
        <span class="raum">{x.thema || 'noch kein Thema'}</span>
        <span class="elem">{#each x.elemente as el (el.id)}<span class="typ" class:lesen={el.art === 'lesen'} class:folge={el.art === 'folge'}>{el.titel.slice(0, 32)}{el.phase ? ' · ' + el.phase : ''}</span>{:else}<span class="klein ohne">noch kein Mitmach-Element</span>{/each}</span>
        <span class="kz">
          {#if alle.length}<button class="chip" aria-expanded={offen} onclick={() => (stundeOffen = offen ? '' : x.kursId + x.schluessel)}>{x.elemente.length ? '+' : '+ anhängen'}</button>{:else}<button class="chip" onclick={() => (neuOffen = true)}>erst vorbereiten</button>{/if}
          <a class="link klein" href="/planung/{x.kursId}?ansicht=stunden&stunde={encodeURIComponent(x.schluessel)}">Stundenblatt ›</a>
        </span>
        {#if offen}
          <div class="stunden" role="group" aria-label="Element anhängen">
            {#each alle as r (r.id)}<button class="pille" disabled={x.elemente.some((el) => el.id === r.id)} onclick={() => anKommende(x.kursId, x.schluessel, r)}>{elementArt(r)} · {r.titel.slice(0, 32)}{x.elemente.some((el) => el.id === r.id) ? ' ✓' : ''}</button>{/each}
          </div>
        {/if}
      </div>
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
        <p class="klein leise">{alle.length ? 'Nichts passt zur Suche.' : 'Noch leer. Oben „+ Neu“ antippen.'}</p>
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
  .band { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); background: var(--leo-karte); border: 1px solid var(--leo-linie); border-radius: var(--leo-r-xl); overflow: hidden; }
  .gs { padding: 16px 18px; border-left: 1px solid var(--leo-linie-fein); display: flex; flex-direction: column; gap: 6px; align-items: flex-start; min-width: 0; }
  .gs:first-child { border-left: 0; }
  .gs p { margin: 0; font-size: var(--leo-text-s); color: var(--leo-leise); line-height: 1.4; }
  .gs p :global(b) { color: var(--leo-tinte); }
  .gs .knopf, .gs a.knopf { margin-top: auto; }
  .gn { display: flex; align-items: center; gap: 8px; font-weight: 700; }
  .gn i { font-style: normal; width: 26px; height: 26px; border-radius: 50%; background: var(--leo-akzent); color: var(--leo-auf-akzent); display: grid; place-items: center; font-size: 13px; flex: none; }
  .gs.erledigt .gn i { background: var(--leo-akzent-hell); color: var(--leo-akzent); }
  .gs.jetzt { background: var(--leo-akzent-hell); }
  .hinweis { margin: -6px 2px 0; }
  .leer { padding: 26px 28px; display: flex; flex-direction: column; gap: 10px; }
  .leer h2 { font-size: 22px; margin: 0; }
  .knopf.gross { min-height: 52px; font-size: 16px; padding: 0 24px; border-radius: var(--leo-r-l); }
  .nz { display: grid; grid-template-columns: 130px minmax(0, 1fr) minmax(0, 1.3fr) auto; gap: 8px 14px; align-items: center; padding: 10px 0; border-top: 1px solid var(--leo-linie-fein); }
  .nz .block { display: block; }
  .nz .wann { white-space: nowrap; }
  .nz .elem { display: flex; flex-wrap: wrap; gap: 6px; }
  .nz .ohne { color: var(--leo-stern-text); font-weight: 600; }
  .nz.leer { background: var(--leo-flaeche-leise); padding: 10px 8px; border-radius: var(--leo-r-m); }
  .nz .stunden { grid-column: 1 / -1; }
  details.zu > summary { list-style: none; cursor: pointer; min-height: 32px; display: flex; gap: 8px; align-items: baseline; }
  details.zu { padding: 12px 18px; }
  details.zu[open] > summary { margin-bottom: 8px; }
  details.zu h3 { font-size: 15px; margin: 12px 0 0; }
  @media (max-width: 1000px) { .band { grid-template-columns: repeat(2, minmax(0, 1fr)); } .gs:nth-child(3) { border-left: 0; } .gs:nth-child(n + 3) { border-top: 1px solid var(--leo-linie-fein); } }
  @media (max-width: 719px) { .band { grid-template-columns: 1fr; } .gs { border-left: 0; border-top: 1px solid var(--leo-linie-fein); } .gs:first-child { border-top: 0; } .nz { grid-template-columns: 1fr; } }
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
