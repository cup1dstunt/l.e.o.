<script lang="ts">
  // Methodenhelfer in der Live-Stunde (P15, I3, E167): Gruppenpuzzle, Lerntempoduett, Placemat, Stationenlernen.
  // Einteilen per Antippen, groß an die Tafel, Laufzettel zum Drucken. Der Stand hängt am Lernstoff des Tages.
  import { untrack } from 'svelte';
  import { app, speichern, zeige } from '$lib/speicher.svelte';
  import { kurznameIn, name } from '$lib/hilfen';
  import { rechne } from '$lib/rechnen';
  import { bilden, staerke } from '$lib/gruppen';
  import { METHODEN_HELFER, helfer, geplanteMethode, BUCHSTABEN, puzzleVerteilen, puzzleGruppen, expertengruppen, stammgruppen, tempoTippen, tempoRest, stationenAusText, stationenText, laufzettelHtml, type MethodeArt } from '$lib/interaktiv';
  import type { Kurs, Lernstoff, MethodeStand, Schueler } from '$lib/typen';

  // `kurzVon` (ohne Klasse, E263): Namen aus der eingefügten Liste, ohne Noten entfällt „leistungsgemischt“
  let { kurs, anwesend, lernstoff, datum, anTafel, kurzVon }: { kurs: Kurs; anwesend: Schueler[]; lernstoff: Lernstoff; datum: string; anTafel: () => void; kurzVon?: (id: string) => string } = $props();
  const d = app.d!;
  const kurzname = $derived(kurznameIn(d.schueler.filter((x) => kurs.schueler.includes(x.id)), d.einstellungen.kurzname));
  const kn = (id: string) => { if (kurzVon) return kurzVon(id); const s = d.schueler.find((x) => x.id === id); return s ? kurzname(s) : '?'; };

  const m = $derived(lernstoff.methode);
  const geplant = $derived(geplanteMethode(lernstoff.methoden));
  let wahl = $state<MethodeArt | undefined>();
  const art = $derived(m?.art ?? wahl ?? geplant);

  // Einstellungen vor dem Einteilen
  let themenZahl = $state(4);
  let themen = $state<string[]>(['', '', '', '', '', '']);
  let leistung = $state(false);
  let groesse = $state(4);
  let stationenEingabe = $state('');
  let thema = $state(untrack(() => lernstoff.text?.trim().split('\n')[0]?.slice(0, 80) ?? ''));

  const mitglieder = () => anwesend.map((s) => ({ id: s.id, geschlecht: s.geschlecht, staerke: staerke(kurs.profil, rechne(kurs, s.id).gesamtExakt) }));
  function setzen(neu: MethodeStand | undefined, text?: string) {
    const alt = $state.snapshot(lernstoff.methode);
    lernstoff.methode = neu;
    speichern();
    if (text) zeige(text, () => { lernstoff.methode = alt; speichern(); });
  }
  function puzzleEinteilen() {
    const n = Math.max(2, Math.min(6, themenZahl));
    const stamm = bilden(mitglieder(), { art: 'anzahl', zahl: puzzleGruppen(anwesend.length, n), leistung, geschlecht: false, regeln: kurs.gruppenRegeln });
    const namen = themen.slice(0, n).map((t, i) => t.trim() || `Thema ${BUCHSTABEN[i]}`);
    setzen({ art: 'puzzle', themen: namen, mitglieder: puzzleVerteilen(stamm, n), phase: 'stamm' });
  }
  function placematEinteilen() {
    setzen({ art: 'placemat', gruppen: bilden(mitglieder(), { art: 'groesse', zahl: groesse, leistung, geschlecht: false, regeln: kurs.gruppenRegeln }), phase: 0 });
  }
  function stationenSetzen() {
    const s = stationenAusText(stationenEingabe);
    if (!s.length) return;
    setzen({ art: 'stationen', thema: thema.trim(), stationen: s });
  }
  function stationenBearbeiten() {
    if (m?.art !== 'stationen') return;
    stationenEingabe = stationenText(m.stationen);
    thema = m.thema;
    wahl = 'stationen';
    setzen(undefined);
  }
  function tempo(sid: string) { if (m?.art === 'tempo') setzen(tempoTippen($state.snapshot(m) as typeof m, sid)); }
  function phase(p: any) { if (m && 'phase' in m) { (m as any).phase = p; speichern(); } }
  function beenden() { const t = helfer(m!.art).name; wahl = undefined; setzen(undefined, `${t} beendet`); }
  // Andere Methode antippen, während eine läuft (E176): die laufende endet (mit Rückgängig), die neue ist gleich gewählt.
  function chipKlick(a: MethodeArt) {
    if (m && m.art !== a) { const t = helfer(m.art).name; setzen(undefined, `${t} beendet`); wahl = a; return; }
    if (m) return;
    wahl = wahl === a ? undefined : a;
  }

  // Laufzettel drucken: eigenes Blatt in einem unsichtbaren Rahmen, damit die Live-Stunde nicht mitgedruckt wird
  function drucken(mitNamen: boolean) {
    if (m?.art !== 'stationen') return;
    const namen = mitNamen ? [...anwesend].sort((a, b) => a.nachname.localeCompare(b.nachname, 'de')).map((s) => name(s)) : [];
    const f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0';
    f.srcdoc = laufzettelHtml({ thema: m.thema, datum, stationen: m.stationen, namen });
    f.onload = () => { f.contentWindow?.focus(); f.contentWindow?.print(); setTimeout(() => f.remove(), 60_000); };
    document.body.append(f);
  }

  // Material der Schule (z. B. TaskCards-Pinnwand mit den MEDIAN-Karten). Der Link bleibt nur in deinen Daten.
  let linkAuf = $state(false);
  let linkFeld = $state(d.einstellungen.methodenMaterial ?? '');
  function linkSpeichern() {
    const x = linkFeld.trim();
    if (x && !/^https:\/\//i.test(x)) { zeige('Bitte einen Link mit https:// eintragen'); return; }
    if (x) d.einstellungen.methodenMaterial = x; else delete d.einstellungen.methodenMaterial;
    speichern();
    linkAuf = false;
  }

  const tempoWer = (sid: string) => {
    if (m?.art !== 'tempo') return '';
    if (m.wartet.includes(sid)) return 'wartet';
    const p = m.paare.find((x) => x.includes(sid));
    return p ? 'mit ' + p.filter((x) => x !== sid).map(kn).join(', ') : '';
  };
</script>

<section class="karte methode">
  <div class="zeile kopf"><h2 class="raum">Methode</h2>
    {#if m}<button class="pille" onclick={anTafel}>An die Tafel</button>{/if}
  </div>
  <div class="chips" role="group" aria-label="Methode wählen">
    {#each METHODEN_HELFER as h}
      <button class="chip" aria-pressed={art === h.art} title={m && m.art !== h.art ? `${helfer(m.art).name} beenden und zu ${h.name} wechseln` : undefined} onclick={() => chipKlick(h.art)}>{h.name}{geplant === h.art && !m ? ' · geplant' : ''}</button>
    {/each}
  </div>

  {#if art}
    <ol class="schritte klein leise">{#each helfer(art).schritte as s}<li>{s}</li>{/each}</ol>
  {/if}

  {#if !m}
    {#if art === 'puzzle'}
      <div class="zeile wrap">
        <label class="klein leise" for="pz-n">Themen</label>
        <select id="pz-n" class="eingabe kl" bind:value={themenZahl}>{#each [2, 3, 4, 5, 6] as n}<option value={n}>{n}</option>{/each}</select>
        <span class="klein leise">= {puzzleGruppen(anwesend.length, themenZahl)} Stammgruppen</span>
        {#if !kurzVon}<button class="pille" aria-pressed={leistung} onclick={() => (leistung = !leistung)}>leistungsgemischt</button>{/if}
      </div>
      <div class="themen">
        {#each Array.from({ length: themenZahl }) as _, i}
          <label class="thema"><b>{BUCHSTABEN[i]}</b><input class="eingabe" bind:value={themen[i]} placeholder="Thema {BUCHSTABEN[i]} (freiwillig)" maxlength="60" /></label>
        {/each}
      </div>
      <button class="knopf haupt" disabled={anwesend.length < 2} onclick={puzzleEinteilen}>Einteilen</button>
    {:else if art === 'tempo'}
      <p class="klein leise">Wer fertig ist, tippst du an (oder die Schüler an der Tafel). L.E.O. bildet daraus die Paare.</p>
      <button class="knopf haupt" onclick={() => setzen({ art: 'tempo', wartet: [], paare: [] })}>Starten</button>
    {:else if art === 'placemat'}
      <div class="zeile wrap">
        <label class="klein leise" for="pm-g">je</label>
        <select id="pm-g" class="eingabe kl" bind:value={groesse}>{#each [3, 4, 5] as n}<option value={n}>{n}</option>{/each}</select>
        <span class="klein leise">Personen</span>
        {#if !kurzVon}<button class="pille" aria-pressed={leistung} onclick={() => (leistung = !leistung)}>leistungsgemischt</button>{/if}
      </div>
      <button class="knopf haupt" disabled={anwesend.length < 2} onclick={placematEinteilen}>Gruppen bilden</button>
    {:else if art === 'stationen'}
      <label class="feld"><span>Thema</span><input class="eingabe" bind:value={thema} maxlength="80" /></label>
      <label class="feld"><span>Stationen, eine je Zeile, „*“ am Ende = Wahl</span>
        <textarea class="eingabe" rows="5" bind:value={stationenEingabe} placeholder={'Begriffe klären\nText lesen und markieren\nQuiz *'}></textarea>
      </label>
      <button class="knopf haupt" disabled={!stationenEingabe.trim()} onclick={stationenSetzen}>Übernehmen</button>
    {/if}
  {:else if m.art === 'puzzle'}
    {@const ph = m.phase}
    <div class="umschalter" role="group" aria-label="Phase">
      <button aria-pressed={ph === 'stamm'} onclick={() => phase('stamm')}>Stamm</button>
      <button aria-pressed={ph === 'experten'} onclick={() => phase('experten')}>Experten</button>
      <button aria-pressed={ph === 'zurueck'} onclick={() => phase('zurueck')}>Zurück</button>
    </div>
    {#if ph === 'experten'}
      <ol class="gl">
        {#each expertengruppen(m) as e}
          <li><b class="gn">{BUCHSTABEN[e.thema]}{e.teile > 1 ? e.teil : ''}</b><span class="klein leise tn">{m.themen[e.thema]}</span>{#each e.sids as sid}<span class="nmk">{kn(sid)}</span>{/each}</li>
        {/each}
      </ol>
    {:else}
      <ol class="gl">
        {#each stammgruppen(m) as g, i}
          <li><b class="gn">G{i + 1}</b>{#each g.mitglieder as x}<span class="nmk"><b>{BUCHSTABEN[x.thema]}</b> {kn(x.sid)}</span>{/each}{#if g.fehlt.length}<span class="klein leise">ohne {g.fehlt.map((t) => BUCHSTABEN[t]).join(', ')}</span>{/if}</li>
        {/each}
      </ol>
    {/if}
    <div class="zeile wrap unten"><button class="link klein" onclick={puzzleEinteilen}>Neu einteilen</button><button class="link klein" onclick={beenden}>Beenden</button></div>
  {:else if m.art === 'tempo'}
    <p class="klein leise">Antippen, wer fertig ist. Nochmal antippen nimmt es zurück.</p>
    <div class="namen">
      {#each anwesend as s (s.id)}
        {@const w = tempoWer(s.id)}
        <button class="nmk gross" class:wartet={w === 'wartet'} class:paar={!!w && w !== 'wartet'} onclick={() => tempo(s.id)} title={w}>{kn(s.id)}{#if w}<span class="klein">{w === 'wartet' ? ' · wartet' : ' ✓'}</span>{/if}</button>
      {/each}
    </div>
    {#if m.paare.length}
      <ol class="gl">{#each m.paare as p, i}<li><b class="gn">P{i + 1}</b>{#each p as sid}<span class="nmk">{kn(sid)}</span>{/each}</li>{/each}</ol>
    {/if}
    <div class="zeile wrap unten">
      {#if m.wartet.length === 1 && m.paare.length}<button class="link klein" onclick={() => setzen(tempoRest($state.snapshot(m) as typeof m))}>{kn(m.wartet[0])} zum letzten Paar</button>{/if}
      <button class="link klein" onclick={() => setzen({ art: 'tempo', wartet: [], paare: [] }, 'Neue Runde: alle arbeiten wieder allein')}>Neue Runde</button>
      <button class="link klein" onclick={beenden}>Beenden</button>
    </div>
  {:else if m.art === 'placemat'}
    <div class="umschalter" role="group" aria-label="Phase">
      {#each ['Allein', 'Drehen', 'Mitte'] as t, i}<button aria-pressed={m.phase === i} onclick={() => phase(i)}>{i + 1}. {t}</button>{/each}
    </div>
    <ol class="gl">{#each m.gruppen as g, i}<li><b class="gn">G{i + 1}</b>{#each g as sid}<span class="nmk">{kn(sid)}</span>{/each}</li>{/each}</ol>
    <div class="zeile wrap unten"><button class="link klein" onclick={placematEinteilen}>Neu bilden</button><button class="link klein" onclick={beenden}>Beenden</button></div>
  {:else if m.art === 'stationen'}
    {#if m.thema}<p class="klein"><b>{m.thema}</b></p>{/if}
    <ol class="stationen">{#each m.stationen as s}<li>{s.name} <span class="klein leise">{s.pflicht ? 'Pflicht' : 'Wahl'}</span></li>{/each}</ol>
    <div class="zeile wrap unten">
      <button class="knopf leise" disabled={!anwesend.length} onclick={() => drucken(true)}>Laufzettel drucken ({anwesend.length})</button>
      <button class="link klein" onclick={() => drucken(false)}>Leere Vorlage</button>
      <button class="link klein" onclick={stationenBearbeiten}>Ändern</button>
      <button class="link klein" onclick={beenden}>Beenden</button>
    </div>
  {/if}

  <div class="material klein">
    {#if d.einstellungen.methodenMaterial && !linkAuf}
      <a href={d.einstellungen.methodenMaterial} target="_blank" rel="noopener noreferrer">Methodensammlung der Schule ›</a>
      <button class="link klein" onclick={() => (linkAuf = true)}>ändern</button>
    {:else if linkAuf}
      <form class="zeile" onsubmit={(e) => { e.preventDefault(); linkSpeichern(); }}>
        <input class="eingabe raum" bind:value={linkFeld} placeholder="https://… (z. B. TaskCards-Pinnwand)" aria-label="Link zur Methodensammlung" />
        <button class="knopf leise">Speichern</button>
      </form>
    {:else}
      <button class="link klein" onclick={() => (linkAuf = true)}>Link zur Methodensammlung hinterlegen</button>
    {/if}
  </div>
</section>

<style>
  .kopf { align-items: center; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0; }
  .chip[aria-pressed='true'] { background: var(--leo-akzent); border-color: var(--leo-akzent); color: var(--leo-auf-akzent); }
  .chip:disabled { opacity: .45; }
  .schritte { margin: 4px 0 10px; padding-left: 18px; display: flex; flex-direction: column; gap: 2px; }
  .wrap { flex-wrap: wrap; gap: 8px; align-items: center; margin: 6px 0 10px; }
  .kl { min-height: 34px; padding: 4px 8px; }
  .themen { display: flex; flex-direction: column; gap: 6px; margin-bottom: 10px; }
  .thema { display: flex; gap: 8px; align-items: center; }
  .thema b { width: 18px; color: var(--leo-akzent); }
  .thema input { flex: 1; min-width: 0; min-height: 36px; }
  .feld { display: flex; flex-direction: column; gap: 4px; margin-bottom: 10px; }
  .feld > span { font-size: var(--leo-text-s); color: var(--leo-leise); }
  .feld textarea { resize: vertical; }
  .umschalter { display: inline-flex; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-pill); overflow: hidden; margin: 2px 0 8px; max-width: 100%; }
  .umschalter button { border: 0; background: var(--leo-karte); padding: 0 12px; min-height: 34px; color: var(--leo-leise); white-space: nowrap; }
  .umschalter button[aria-pressed='true'] { background: var(--leo-akzent); color: var(--leo-auf-akzent); font-weight: 600; }
  .gl { margin: 6px 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 6px; }
  .gl li { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
  .gn { min-width: 30px; font-size: 12px; color: var(--leo-akzent); }
  .tn { flex-basis: 100%; padding-left: 34px; margin-top: -2px; }
  .nmk { border: 1px solid var(--leo-linie); background: var(--leo-karte); border-radius: var(--leo-r-pill); padding: 2px 10px; min-height: 28px; font-size: 13px; display: inline-flex; align-items: center; gap: 2px; }
  .nmk b { color: var(--leo-akzent); }
  .namen { display: flex; flex-wrap: wrap; gap: 6px; margin: 6px 0; }
  .nmk.gross { min-height: 36px; cursor: pointer; color: var(--leo-tinte); }
  .nmk.wartet { background: var(--leo-stern-hell, #fff8e3); border-color: #c9a227; }
  .nmk.paar { background: var(--leo-akzent-hell); border-color: var(--leo-akzent); }
  .stationen { margin: 6px 0; padding-left: 20px; display: flex; flex-direction: column; gap: 2px; }
  .unten { margin-top: 10px; }
  .link { background: none; border: 0; padding: 4px 0; color: var(--leo-akzent); font-weight: 600; min-height: 32px; cursor: pointer; }
  .material { margin-top: 12px; padding-top: 8px; border-top: 1px dashed var(--leo-linie); display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
  .material a { color: var(--leo-akzent); font-weight: 600; text-decoration: none; }
  .material form { gap: 6px; flex: 1; }
  .material input { min-width: 0; }
</style>
