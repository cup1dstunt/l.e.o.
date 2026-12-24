<script lang="ts">
  // Reiter „Stoff“ der Klausur-Karte (P27, E212): Was kommt in der Klausur dran? Inhalte mit Level I–III, fachlich
  // oder überfachlich, übernehmbar aus Reihen, Themen, Curriculum, Formaten und der vorigen Klausur. Daraus die
  // verknüpfte Kann-Liste, Verteilen auf Stunden und Thema/Stunden für die Vordrucke der Klausurauswertung.
  import type { Daten, Kurs, Leistung, KlausurInhalt } from '$lib/typen';
  import type { PlanBlock } from '$lib/semester';
  import type { WegZurKlausur } from '$lib/klausurplan';
  import { formateFuer } from '$lib/klausurplan';
  import { neuerInhalt, quellen, staende, ablegen, wegnehmen, ueberallWeg, vorschlagVerteilen, vordruckVorschlag, kannZurKlausur, kannAbweichung, kannNachziehen, type Vorschlag } from '$lib/klausurstoff';
  import { neueKannListe, LEVEL, LEVEL_TEXT, MAX_PUNKTE } from '$lib/kannliste';
  import { datumKurz, datumWt } from '$lib/hilfen';
  import { speichern, zeige, neueId } from '$lib/speicher.svelte';
  import { istAn } from '$lib/module';

  let { d, kurs, l, w, bloecke, heute, onweg }: {
    d: Daten; kurs: Kurs; l: Leistung; w: WegZurKlausur | null; bloecke: PlanBlock[]; heute: string; onweg: () => void;
  } = $props();

  const inhalte = $derived(l.klausur?.inhalte ?? []);
  const st = $derived(staende(l, bloecke, kurs.lernstoff, heute));
  const standVon = (id: string) => st.find((s) => s.inhalt.id === id);
  const formate = $derived(formateFuer(d.einstellungen.formate, kurs.fach));
  const qu = $derived(quellen(kurs, l, w, formate, kurs.lernstoff));
  let offeneQuelle = $state<string | null>(null);
  let offenStunden = $state<string | null>(null);
  const kommende = $derived(bloecke.filter((b) => b.zustand === 'unterricht' && !b.klausur && b.datum < (l.datum ?? '9') && b.datum >= heute));
  const kann = $derived(kannZurKlausur(kurs, l.id));
  const abw = $derived(kann ? kannAbweichung(inhalte, kann) : null);
  const abwZahl = $derived(abw ? abw.neu + abw.weg + abw.geaendert : 0);
  const vd = $derived(vordruckVorschlag(l, bloecke, kurs.lernstoff, heute));

  function stoff() { return ((l.klausur ??= {}).inhalte ??= []); }
  function neu(bereich: 'fach' | 'ueber' = 'fach') {
    if (inhalte.length >= MAX_PUNKTE) return;
    stoff().push(neuerInhalt('i' + neueId(), '', undefined, 2, bereich));
    speichern();
  }
  function uebernehmen(v: Vorschlag) {
    if (inhalte.length >= MAX_PUNKTE) return;
    stoff().push(neuerInhalt('i' + neueId(), v.text, v.herkunft, v.level ?? 2));
    speichern();
  }
  function alleUebernehmen(vs: Vorschlag[]) { for (const v of vs) uebernehmen(v); offeneQuelle = null; }
  function entfernen(i: KlausurInhalt) {
    const vorher = JSON.stringify({ inhalte, lernstoff: kurs.lernstoff });
    const n = ueberallWeg(kurs.lernstoff, i);
    l.klausur!.inhalte = inhalte.filter((x) => x !== i);
    speichern();
    zeige(`„${i.text || 'Inhalt'}“ entfernt${n ? `, von ${n} Stunde${n === 1 ? '' : 'n'} genommen` : ''}`, () => {
      const alt = JSON.parse(vorher);
      l.klausur!.inhalte = alt.inhalte;
      Object.assign(kurs.lernstoff, alt.lernstoff);
      speichern();
    });
  }
  function schieben(i: KlausurInhalt, um: number) {
    const a = stoff();
    const x = a.indexOf(i), y = x + um;
    if (y < 0 || y >= a.length) return;
    [a[x], a[y]] = [a[y], a[x]];
    speichern();
  }
  function stundeUmschalten(i: KlausurInhalt, schluessel: string) {
    if (!wegnehmen(kurs.lernstoff, schluessel, i)) ablegen(kurs.lernstoff, schluessel, i);
    speichern();
  }
  function verteilen() {
    const n = vorschlagVerteilen(l, bloecke, kurs.lernstoff, heute);
    speichern();
    zeige(n ? `${n} Inhalt${n === 1 ? '' : 'e'} auf Stunden gelegt` : 'Nichts zu verteilen: Inhalte ohne Reihe oder Format bitte im Reiter Weg ablegen');
  }
  function kannAnlegen() {
    const k = neueKannListe(neueId(), l.klausur?.thema ? `${l.name} · ${l.klausur.thema}` : l.name, { leistungId: l.id });
    kannNachziehen(inhalte, k, () => neueId());
    kurs.kannListen = [k, ...(kurs.kannListen ?? [])];
    speichern();
    zeige(`Kann-Liste mit ${k.punkte.length} Punkten angelegt`);
  }
  function nachziehen() {
    if (!kann) return;
    kannNachziehen(inhalte, kann, () => neueId());
    speichern();
    zeige('Kann-Liste nachgezogen');
  }
  function angabe(feld: 'thema' | 'stunden', v: string) {
    const k = (l.klausur ??= {});
    if (v) k[feld] = v; else delete k[feld];
    speichern();
  }
  const herkunftText = (h?: string) => {
    if (!h) return 'eigener';
    if (h.startsWith('reihe:')) return `Reihe ${kurs.reihen?.find((r) => r.id === h.slice(6))?.titel ?? ''}`.trim();
    if (h.startsWith('format:')) return `Format ${formate.find((f) => f.id === h.slice(7))?.name ?? ''}`.trim();
    if (h.startsWith('klausur:')) return kurs.leistungen.find((x) => x.id === h.slice(8))?.name ?? 'vorige Klausur';
    return h === 'curriculum' ? 'Curriculum' : h === 'thema' ? 'Thema einer Stunde' : h;
  };
  const tage = (bs: PlanBlock[]) => bs.map((b) => datumWt(b.datum)).join(', ');
</script>

<div class="raster">
  <div class="links">
    <div class="zeile wrap zw"><h3>Was kommt in der Klausur dran?</h3><span class="klein leise">Level I Grundlagen · II Anwenden · III Weiterdenken</span></div>
    {#if qu.length}
      <div class="zeile wrap quellen">
        <span class="klein leise">Übernehmen aus</span>
        {#each qu as q (q.name)}<button class="pille" aria-expanded={offeneQuelle === q.name} onclick={() => (offeneQuelle = offeneQuelle === q.name ? null : q.name)}>{q.name} · {q.vorschlaege.length}</button>{/each}
      </div>
      {#each qu.filter((q) => q.name === offeneQuelle) as q (q.name)}
        <div class="vorschlaege">
          {#each q.vorschlaege as v (v.text)}<button class="chip" onclick={() => uebernehmen(v)}>+ {v.text}</button>{/each}
          {#if q.vorschlaege.length > 1}<button class="knopf leise mini" onclick={() => alleUebernehmen(q.vorschlaege)}>alle übernehmen</button>{/if}
        </div>
      {/each}
    {/if}
    {#if !inhalte.length}
      <p class="klein leise leerhinweis">Noch kein Stoff. Übernimm oben aus Reihen, Curriculum oder Formaten oder tippe eigene Inhalte ein, z. B. „Eine Grafik beschreiben und auswerten“.</p>
    {/if}
    <ul class="stoff">
      {#each inhalte as i, n (i.id)}
        {@const s = standVon(i.id)}
        <li>
          <span class="lvt" role="group" aria-label="Level">
            {#each [1, 2, 3] as const as lv}<button aria-pressed={i.level === lv} title={LEVEL_TEXT[lv]} onclick={() => { i.level = lv; speichern(); }}>{LEVEL[lv]}</button>{/each}
          </span>
          <input class="eingabe" bind:value={i.text} oninput={speichern} placeholder="z. B. Eine Grafik beschreiben und auswerten" aria-label="Inhalt" />
          <span class="knoepfe">
            <button class="knopf leise mini" onclick={() => schieben(i, -1)} disabled={n === 0} aria-label="nach oben">↑</button>
            <button class="knopf leise mini" onclick={() => entfernen(i)} aria-label="Inhalt entfernen">×</button>
          </span>
          <div class="meta">
            <button class="pille bereich" aria-pressed={i.bereich === 'ueber'} onclick={() => { i.bereich = i.bereich === 'ueber' ? 'fach' : 'ueber'; speichern(); }} title="fachlich oder überfachlich">{i.bereich === 'ueber' ? 'überfachlich' : 'fachlich'}</button>
            <span class="her klein leise">{herkunftText(i.herkunft)}</span>
            <button class="stand klein {s?.art ?? 'ohne'}" aria-expanded={offenStunden === i.id} onclick={() => (offenStunden = offenStunden === i.id ? null : i.id)} title="Stunden wählen">
              {#if !i.text.trim()}–{:else if s?.art === 'behandelt'}✓ behandelt{:else if s?.art === 'geplant'}{tage(s.stunden)} ▾{:else}● noch ohne Stunde ▾{/if}
            </button>
          </div>
          {#if offenStunden === i.id}
            <div class="stunden">
              <span class="klein leise">Auf welche Stunden? Mehrere möglich. Leere Stunde: der Inhalt wird ihr Thema.</span>
              <div class="zeile wrap">
                {#each kommende as b (b.schluessel)}
                  {@const drauf = !!kurs.lernstoff[b.schluessel]?.klausurStoff?.includes(i.id)}
                  <button class="pille" aria-pressed={drauf} onclick={() => stundeUmschalten(i, b.schluessel)}>{datumWt(b.datum)}{b.schluessel.includes('#') ? ` ${b.beginn}` : ''}{b.reihe ? ` · ${b.reihe.titel}` : ''}</button>
                {:else}<span class="klein leise">Keine Stunde mehr vor der Klausur.</span>{/each}
              </div>
            </div>
          {/if}
        </li>
      {/each}
    </ul>
    <div class="zeile wrap">
      <button class="knopf leise" onclick={() => neu('fach')} disabled={inhalte.length >= MAX_PUNKTE}>+ Inhalt</button>
      <button class="knopf leise" onclick={() => neu('ueber')} disabled={inhalte.length >= MAX_PUNKTE}>+ überfachlich</button>
      <span class="klein leise">Höchstens {MAX_PUNKTE} wie die Kann-Liste.</span>
    </div>
  </div>

  <div class="rechts">
    {#if istAn(d.einstellungen, 'kannliste')}
      <div class="box leise-flaeche">
        <div class="zeile zw"><h3>Als Kann-Liste</h3>{#if kann}<span class="marke">verknüpft</span>{/if}</div>
        {#if !kann}
          <p class="klein leise">Gleiche Punkte als „Ich kann …“-Sätze. Ändert sich der Stoff, bietet L.E.O. an, die Kann-Liste nachzuziehen. Umformulieren kannst du dort in Ruhe.</p>
          <button class="knopf haupt" disabled={!st.length} onclick={kannAnlegen}>Kann-Liste aus dem Stoff</button>
        {:else}
          <p class="klein leise">„{kann.titel}“ · {kann.punkte.length} Punkte{kann.runde ? ' · per Link verschickt' : kann.gedruckt ? ` · gedruckt ${datumKurz(kann.gedruckt)}` : ''}</p>
          {#if abwZahl}<p class="klein warnton">Stoff geändert: {[abw!.neu ? `${abw!.neu} neu` : '', abw!.weg ? `${abw!.weg} entfernt` : '', abw!.geaendert ? `${abw!.geaendert} mit anderem Level` : ''].filter(Boolean).join(', ')}.</p>{/if}
          <div class="zeile wrap">
            {#if abwZahl}<button class="knopf haupt" onclick={nachziehen}>Nachziehen</button>{/if}
            <a class="knopf" href="/kannliste/{kurs.id}?l={kann.id}">Kann-Liste öffnen</a>
          </div>
        {/if}
      </div>
    {/if}
    <div class="box">
      <div class="zeile zw"><h3>Auf Stunden verteilen</h3><span class="klein leise">{st.filter((s) => s.art !== 'ohne').length} von {st.length}</span></div>
      <p class="klein leise">Im Reiter Weg ziehen oder antippen, hier je Inhalt über den Stand oder mit einem Klick: jeder Inhalt kommt auf die erste kommende Stunde seiner Reihe bzw. seines Formats.</p>
      <div class="zeile wrap"><button class="knopf" disabled={!st.some((s) => s.art === 'ohne')} onclick={verteilen}>Vorschlag verteilen</button><button class="knopf leise" onclick={onweg}>Zum Weg</button></div>
    </div>
    {#if istAn(d.einstellungen, 'klausur')}
      <div class="box">
        <h3>Für die Vordrucke</h3>
        <p class="klein leise">Geht in Einreichen und Genehmigung der Klausurauswertung.</p>
        <label class="feld"><span>Thema</span><input value={l.klausur?.thema ?? ''} placeholder={vd.thema || 'z. B. Global challenges'} onchange={(e) => angabe('thema', e.currentTarget.value.trim())} /></label>
        <label class="feld"><span>Stoff behandelt in … Unterrichtsstunden</span><input inputmode="numeric" value={l.klausur?.stunden ?? ''} placeholder={vd.stunden || 'je 45 min'} onchange={(e) => angabe('stunden', e.currentTarget.value.trim())} /></label>
        {#if (vd.thema && !l.klausur?.thema) || (vd.stunden && !l.klausur?.stunden)}
          <button class="knopf leise mini" onclick={() => { if (!l.klausur?.thema && vd.thema) angabe('thema', vd.thema); if (!l.klausur?.stunden && vd.stunden) angabe('stunden', vd.stunden); }}>Vorschlag übernehmen</button>
        {/if}
      </div>
    {/if}
  </div>
</div>

<style>
  .raster { display: grid; grid-template-columns: minmax(0, 1.7fr) minmax(260px, 1fr); gap: 16px; align-items: start; margin-top: 6px; }
  h3 { font-size: 15px; margin: 0; font-weight: 650; }
  .zeile { display: flex; gap: 8px; align-items: center; }
  .wrap { flex-wrap: wrap; }
  .zw { justify-content: space-between; }
  .quellen { margin: 10px 0 6px; }
  .vorschlaege { display: flex; flex-wrap: wrap; gap: 6px; padding: 10px; border: 1px dashed var(--leo-linie); border-radius: var(--leo-r-m); background: var(--leo-flaeche-leise); margin-bottom: 6px; }
  .chip { border: 1px solid var(--leo-linie); background: var(--leo-karte); color: var(--leo-tinte); min-height: 34px; text-align: left; }
  .leerhinweis { margin: 8px 0; }
  .stoff { list-style: none; padding: 0; margin: 8px 0 12px; }
  .stoff li { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 4px 8px; align-items: center; padding: 8px 0; border-top: 1px solid var(--leo-linie-fein); }
  .meta { grid-column: 2 / -1; display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
  .lvt { display: inline-flex; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-pill); overflow: hidden; }
  .lvt button { border: 0; background: var(--leo-karte); width: 34px; min-height: 34px; font-size: 12px; font-weight: 650; color: var(--leo-leise); }
  .lvt button[aria-pressed='true'] { background: var(--leo-akzent); color: var(--leo-auf-akzent); }
  .bereich { min-height: 30px; font-size: 12px; padding: 0 10px; }
  .her { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 220px; }
  .stand { border: 0; background: transparent; text-align: left; min-height: 34px; color: var(--leo-tinte); padding: 0 4px; border-radius: 6px; }
  .stand:hover { background: var(--leo-taste); }
  .stand.behandelt { color: var(--leo-akzent); font-weight: 600; }
  .stand.ohne { color: var(--leo-stern-text); font-weight: 600; }
  .knoepfe { display: inline-flex; gap: 4px; }
  .mini { min-height: 32px; min-width: 32px; padding: 0 8px; }
  .stunden { grid-column: 1 / -1; padding: 4px 0 6px 12px; display: flex; flex-direction: column; gap: 6px; }
  .stunden .pille { min-height: 32px; }
  .rechts { display: flex; flex-direction: column; gap: 12px; }
  .box { border: 1px solid var(--leo-linie); border-radius: var(--leo-r-l); padding: 14px 16px; display: flex; flex-direction: column; gap: 8px; }
  .leise-flaeche { background: var(--leo-flaeche-leise); }
  .box p { margin: 0; }
  .box > .mini { align-self: flex-start; }
  .marke { font-size: var(--leo-text-xs); font-weight: 650; color: var(--leo-akzent); background: var(--leo-akzent-hell); border-radius: var(--leo-r-pill); padding: 2px 8px; }
  .warnton { color: var(--leo-stern-text); font-weight: 600; }
  @media (max-width: 1100px) { .raster { grid-template-columns: 1fr; } }
  @media (max-width: 700px) {
    .stoff li input { grid-column: 1 / -1; grid-row: 1; }
    .meta { grid-column: 2 / 3; grid-row: 2; gap: 6px; }
    .knoepfe { grid-column: 3; grid-row: 2; align-self: start; }
    .lvt { align-self: start; }
    .her { display: none; }
  }
</style>
