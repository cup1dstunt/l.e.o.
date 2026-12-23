<script lang="ts">
  // Assistent Notenschluss (E143, Backlog P5/I13): Schüler für Schüler die Endnote festlegen, mit Rechenweg,
  // offenen Punkten und dem Hinweis bei über 30 % Fehlzeiten. Klausuren : AT bleibt fest 50 : 50 (E83).
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import Seitenkopf from '$lib/ui/Seitenkopf.svelte';
  import { istAn } from '$lib/module';
  import Rechenweg from '$lib/ui/Rechenweg.svelte';
  import ZeugnisListe from '$lib/ui/ZeugnisListe.svelte';
  import { app, speichern, zeige } from '$lib/speicher.svelte';
  import { name, datumWt } from '$lib/hilfen';
  import { SKALA, bestanden, zahl } from '$lib/rechnen';
  import { endProfil } from '$lib/bildungsgang';
  import { knappDavor } from '$lib/auswertung';
  import { klassenSchluss, eindeutigeUebernehmen, mitKonferenz, prozent, type SchuelerSchluss } from '$lib/halbjahr';

  const d = app.d!;
  const kurs = $derived(d.kurse.find((k) => k.id === page.params.id));
  const lage = $derived(kurs ? klassenSchluss(d, kurs) : null);
  const ansicht = $derived(page.url.searchParams.get('ansicht') === 'liste' ? 'liste' : 'festlegen');
  const fos = $derived(kurs?.profil === 'FOS');
  const skala = $derived(kurs ? SKALA[endProfil(kurs)] : SKALA.OSZ); // Endnote: KA mit Punkten in Noten 1–6 (E213)

  type Filter = 'alle' | 'offen' | 'klaeren';
  let filter = $state<Filter>('alle');
  const sichtbar = $derived((lage?.zeilen ?? []).filter((z) => filter === 'alle' || (filter === 'offen' ? z.endnote === undefined : z.endnote === undefined && !z.eindeutig)));
  let wahlId = $state<string | null>(null);
  const aktuell = $derived(lage?.zeilen.find((z) => z.s.id === wahlId) ?? sichtbar[0] ?? lage?.zeilen[0]);
  const knapp = $derived(kurs && aktuell ? knappDavor(kurs, [aktuell.s.id])[0] : undefined);
  const pos = $derived(aktuell ? sichtbar.indexOf(aktuell) : -1);

  function gehe(dx: number) {
    const i = pos + dx;
    if (i >= 0 && i < sichtbar.length) wahlId = sichtbar[i].s.id;
  }
  /** Nächster ohne Endnote nach dem aktuellen (sonst bleibt die Auswahl). */
  function weiterZumOffenen(nach: SchuelerSchluss) {
    const alle = lage!.zeilen;
    const i = alle.indexOf(nach);
    const n = [...alle.slice(i + 1), ...alle.slice(0, i)].find((z) => z.endnote === undefined && z.s.id !== nach.s.id && kurs!.endnoten[z.s.id] === undefined);
    if (n) wahlId = n.s.id;
  }
  function festlegen(z: SchuelerSchluss, w: number | null) {
    if (!kurs) return;
    const vorher = kurs.endnoten[z.s.id];
    if (w === null) delete kurs.endnoten[z.s.id]; else kurs.endnoten[z.s.id] = w;
    speichern();
    if (w !== null && vorher === undefined) weiterZumOffenen(z);
  }
  function alleEindeutigen() {
    if (!kurs || !lage) return;
    const ids = eindeutigeUebernehmen(kurs, lage.zeilen);
    if (!ids.length) return;
    speichern();
    zeige(`${ids.length} ${ids.length === 1 ? 'Vorschlag' : 'Vorschläge'} übernommen`, () => { for (const id of ids) delete kurs.endnoten[id]; speichern(); });
  }
  function nUmschalten(z: SchuelerSchluss) {
    if (!kurs) return;
    const nv = (kurs.nVermerk ??= {});
    if (nv[z.s.id]) delete nv[z.s.id]; else nv[z.s.id] = true;
    speichern();
  }
  function konferenzSetzen(an: boolean) {
    if (!kurs) return;
    kurs.konferenz = an;
    speichern();
  }
  const note = (z: SchuelerSchluss) => (z.erg.gesamt === null ? '–' : fos || Number.isInteger(z.erg.gesamt) ? String(z.erg.gesamt) : zahl(z.erg.gesamt));
  const kurzStatus = (z: SchuelerSchluss) =>
    z.n ? 'N (Konferenz)' : z.endnote !== undefined ? `festgelegt ${z.endnote}` : z.eindeutig ? `Vorschlag ${z.vorschlag[0]}` : z.offen[0] ?? 'klären';
  function ansichtWechseln(a: 'festlegen' | 'liste') {
    goto(a === 'liste' ? `?ansicht=liste` : '?', { replaceState: true, noScroll: true, keepFocus: true });
  }
  function taste(e: KeyboardEvent) {
    if (ansicht !== 'festlegen' || (e.target as HTMLElement)?.closest('input, textarea, select')) return;
    if (e.key === 'ArrowDown' || e.key === 'j') { e.preventDefault(); gehe(1); }
    else if (e.key === 'ArrowUp' || e.key === 'k') { e.preventDefault(); gehe(-1); }
    else if (e.key === 'Enter' && aktuell?.eindeutig && aktuell.endnote === undefined) { e.preventDefault(); festlegen(aktuell, aktuell.vorschlag[0]); }
  }
</script>

<svelte:window onkeydown={taste} />
<svelte:head><title>{kurs?.name ?? 'Klasse'} · Notenschluss</title></svelte:head>

{#if !kurs || !lage}
  <Seitenkopf titel="Klasse nicht gefunden" zurueck={{ href: '/halbjahr', text: 'Halbjahresende' }} />
{:else}
  <Seitenkopf titel={kurs.klasse || kurs.name} info="{kurs.fach} · {lage.raum.name} · {lage.festgelegt} von {lage.zeilen.length} festgelegt" zurueck={{ href: '/halbjahr', text: 'Halbjahresende' }} klein>
    {#snippet rechts()}
      {#if ansicht === 'festlegen' && lage.eindeutigOffen}<button class="knopf haupt" onclick={alleEindeutigen}>{lage.eindeutigOffen} eindeutige <span class="lang">übernehmen</span></button>{/if}
      <a class="knopf leise" href="/kurs/{kurs.id}">Notenbuch</a>
    {/snippet}
    {#snippet unten()}
      <nav class="reiter" aria-label="Ansicht">
        <a href="?" class:aktiv={ansicht === 'festlegen'} onclick={(e) => { e.preventDefault(); ansichtWechseln('festlegen'); }}>Noten festlegen</a>
        <a href="?ansicht=liste" class:aktiv={ansicht === 'liste'} onclick={(e) => { e.preventDefault(); ansichtWechseln('liste'); }}>Zeugnisliste</a>
      </nav>
    {/snippet}
  </Seitenkopf>

  {#if ansicht === 'liste'}
    <div class="seite eng">
      <ZeugnisListe {kurs} titel="{kurs.name} · {lage.raum.name}" />
    </div>
  {:else}
    <div class="seite">
      <aside class="karte liste">
        <div class="filter" role="group" aria-label="Filter">
          <button class="pille" aria-pressed={filter === 'alle'} onclick={() => (filter = 'alle')}>Alle <b>{lage.zeilen.length}</b></button>
          <button class="pille" aria-pressed={filter === 'offen'} onclick={() => (filter = 'offen')}>Offen <b>{lage.zeilen.length - lage.festgelegt}</b></button>
          <button class="pille" aria-pressed={filter === 'klaeren'} onclick={() => (filter = 'klaeren')}>Klären <b>{lage.klaeren}</b></button>
        </div>
        <ul>
          {#each sichtbar as z (z.s.id)}
            <li>
              <button class="zl" class:an={z === aktuell} onclick={() => (wahlId = z.s.id)}>
                <span class="sym" class:ok={z.endnote !== undefined && !z.geaendert} class:frage={z.endnote === undefined && !z.eindeutig} class:stern={z.geaendert} aria-hidden="true">{z.endnote !== undefined ? (z.geaendert ? '★' : '✓') : z.eindeutig ? '•' : '?'}</span>
                <span class="zn"><span class="nm"><b>{z.s.nachname}</b>, {z.s.vorname}{#if z.fz.hoch}<span class="fzm" title="über 30 % Fehlzeiten">über 30 %</span>{/if}</span><span class="klein leise">{kurzStatus(z)}</span></span>
                <span class="zw zahl sensibel" class:warn={z.erg.gesamt !== null && !bestanden(kurs.profil, z.erg.gesamt)}>{z.endnote ?? note(z)}</span>
              </button>
            </li>
          {/each}
          {#if !sichtbar.length}<li class="leer klein leise">Hier ist nichts mehr offen.</li>{/if}
        </ul>
        <p class="klein leise tipp">PC: Pfeiltasten wechseln, Enter übernimmt einen eindeutigen Vorschlag.</p>
      </aside>

      {#if aktuell}
        {@const z = aktuell}
        <section class="karte detail">
          <div class="dk">
            <div class="dn">
              <h2>{name(z.s)}{#if z.s.nta}&nbsp;<span class="nta" title={z.s.nta}>N</span>{/if}</h2>
              <span class="klein leise">{pos + 1} von {sichtbar.length}{z.vorher ? ` · ${z.vorher.name}: ${z.vorher.n ? 'N' : z.vorher.note ?? 'ohne Endnote'}` : ''}</span>
            </div>
            <div class="nav">
              <button class="knopf leise" disabled={pos <= 0} onclick={() => gehe(-1)} aria-label="Vorheriger Schüler">‹</button>
              <button class="knopf leise" disabled={pos < 0 || pos >= sichtbar.length - 1} onclick={() => gehe(1)} aria-label="Nächster Schüler">›</button>
            </div>
          </div>

          <div class="kacheln">
            <div class="kachel">
              <span class="klein leise">Gesamt{fos ? ' (NP)' : ''}</span>
              <b class="gross zahl sensibel" class:warn={z.erg.gesamt !== null && !bestanden(kurs.profil, z.erg.gesamt)}>{note(z)}</b>
              <span class="klein leise">{fos ? `ungerundet ${zahl(z.erg.gesamtExakt)}` : z.vorschlag.length ? `Vorschlag ${z.vorschlag.join(' oder ')}` : 'noch kein Vorschlag'}</span>
            </div>
            <div class="kachel" class:festgelegt={z.endnote !== undefined}>
              <span class="klein leise">Endnote</span>
              <b class="gross zahl">{z.n ? 'N' : z.endnote ?? '–'}</b>
              <span class="klein" class:leise={!z.geaendert} class:sternfarbe={z.geaendert}>{z.geaendert ? '★ Rechnung ergibt inzwischen ' + z.vorschlag.join(' oder ') : z.endnote !== undefined ? 'festgelegt' : 'noch nicht festgelegt'}</span>
            </div>
            <div class="kachel" class:hoch={z.fz.hoch}>
              <span class="klein leise">Fehlzeiten</span>
              <b class="gross zahl">{prozent(z.fz.quote)}</b>
              <span class="klein leise" title="auch entschuldigte Stunden, Verspätungen zählen nicht">{z.fz.stunden} von {z.fz.gehalten} Std.</span>
            </div>
          </div>

          {#if knapp}<p class="klein sensibel"><b>Knapp an {knapp.ziel.endsWith('NP') ? '' : 'der '}{knapp.ziel}:</b> {knapp.text}</p>{/if}

          {#if z.fz.hoch || z.n}
            <div class="hinweis n">
              <p><b>Über 30 % Fehlzeiten:</b> Im Zeugnis ist „N“ möglich. Das entscheidet die Zeugniskonferenz, nicht L.E.O. Leg die Note trotzdem fest, sie bleibt für die Konferenz sichtbar.</p>
              <label class="zeile schalter"><input type="checkbox" checked={z.n} onchange={() => nUmschalten(z)} /> Konferenz hat „N“ beschlossen (Zeugnisliste zeigt N)</label>
              <span class="zeile klein"><a href="/halbjahr/konferenz/{kurs.id}?s={z.s.id}">Konferenzblatt ›</a>{#if istAn(d.einstellungen, 'anwesenheit')}<a href="/anwesenheit/{kurs.id}">Fehlzeiten der Klasse ›</a>{/if}</span>
            </div>
          {/if}

          {#if lage.leereSpalten.length && z.endnote === undefined}<p class="klein leise">Ganz leer in dieser Klasse: {lage.leereSpalten.join(', ')}. Zählt nicht, bis jemand eine Note hat.</p>{/if}
          {#if z.offen.length && z.endnote === undefined}
            <ul class="offen klein">
              {#each z.offen as o}<li>{o}</li>{/each}
            </ul>
          {/if}
          {#each z.sterne as st}<p class="klein"><span class="sternfarbe">★</span> {st.leistung}: {st.text}</p>{/each}

          <div class="festlegen">
            <p class="klein leise">Endnote festlegen{z.vorschlag.length > 1 ? ' (genau ,50: du entscheidest)' : ''}</p>
            <div class="tasten">
              {#each skala.werte as w}
                <button class="taste" class:vorschlag={z.vorschlag.includes(w)} class:an={z.endnote === w} class:rot={!bestanden(endProfil(kurs), w)} onclick={() => festlegen(z, w)}>{w}</button>
              {/each}
            </div>
            <div class="zeile">
              {#if z.endnote === undefined && z.vorschlag.length === 1}<button class="knopf haupt" onclick={() => festlegen(z, z.vorschlag[0])}>Vorschlag {z.vorschlag[0]} übernehmen</button>{/if}
              {#if z.endnote !== undefined}<button class="knopf leise" onclick={() => festlegen(z, null)}>Festlegung aufheben</button>{/if}
              <span class="raum"></span>
              <a class="klein" href="/schueler/{z.s.id}?kurs={kurs.id}">Schülerkarte ›</a>
            </div>
          </div>

          <details class="rw" open>
            <summary class="klein">Rechenweg</summary>
            {#key z.s.id}<Rechenweg erg={z.erg} profil={kurs.profil} offen={['gesamt']} />{/key}
          </details>
        </section>
      {/if}

      <section class="karte einst">
        <label class="zeile schalter"><input type="checkbox" checked={mitKonferenz(kurs)} onchange={(e) => konferenzSetzen(e.currentTarget.checked)} /> 30-%-Regel mit Zeugniskonferenz in dieser Klasse</label>
        <p class="klein leise">Gilt in FOS- und KA-Klassen (E134), in den anderen OSZ-Klassen nicht. {kurs.konferenz === undefined ? `Hier voreingestellt nach ${kurs.profil === 'FOS' ? 'FOS-Profil' : 'Klassenname'}.` : 'Von dir eingestellt.'}{d.einstellungen.notenschluss ? ` Notenschluss ${datumWt(d.einstellungen.notenschluss)}.` : ''}</p>
      </section>
    </div>
  {/if}
{/if}

<style>
  .reiter { display: flex; gap: 28px; margin-top: 6px; }
  .reiter a { padding: 10px 2px 12px; text-decoration: none; color: var(--leo-leise); border-bottom: 3px solid transparent; white-space: nowrap; }
  .reiter a.aktiv { color: var(--leo-tinte); font-weight: 700; border-color: var(--leo-akzent); }
  .seite { padding: 18px 32px 80px; display: grid; grid-template-columns: minmax(260px, 340px) minmax(0, 1fr); gap: 16px; align-items: start; max-width: 1280px; }
  .seite.eng { display: block; max-width: 1100px; }
  p { margin: 0; line-height: 1.5; }
  .liste { padding: 12px 8px; position: sticky; top: 140px; max-height: calc(100dvh - 160px); display: flex; flex-direction: column; }
  .filter { display: flex; gap: 6px; padding: 0 6px 10px; flex-wrap: wrap; }
  .liste ul { list-style: none; margin: 0; padding: 0; overflow: auto; flex: 1; }
  .zl { display: grid; grid-template-columns: 22px minmax(0, 1fr) auto; gap: 8px; align-items: center; width: 100%; padding: 8px 10px; border: 0; background: none; border-radius: var(--leo-r-m); text-align: left; min-height: 48px; }
  .zl.an { background: var(--leo-akzent-hell); }
  .zn { display: flex; flex-direction: column; min-width: 0; }
  .nm { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .zn > span.klein { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .zw { font-weight: 700; font-size: 16px; color: var(--leo-berechnet); }
  .sym { display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; font-size: 12px; font-weight: 700; background: var(--leo-taste); color: var(--leo-leise); }
  .sym.ok { background: var(--leo-akzent); color: var(--leo-auf-akzent); }
  .sym.frage { background: var(--leo-warnung-hell); color: var(--leo-warnung); }
  .sym.stern { background: var(--leo-stern-hell); color: var(--leo-stern); }
  .fzm { display: inline-block; margin-left: 6px; font-size: 11px; font-weight: 700; color: var(--leo-warnung); }
  .leer { padding: 12px; }
  .tipp { padding: 8px 10px 0; }
  .detail { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
  .dk { display: flex; align-items: flex-start; gap: 12px; }
  .dn { flex: 1; display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .nav { display: flex; gap: 6px; }
  .nav .knopf { min-width: 46px; justify-content: center; font-size: 20px; }
  .kacheln { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
  .kachel { border: 1px solid var(--leo-linie); border-radius: var(--leo-r-l); padding: 10px 14px; display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .kachel.festgelegt { border-color: var(--leo-akzent); }
  .kachel.hoch { border-color: var(--leo-warnung); background: var(--leo-warnung-hell); }
  .gross { font-size: 30px; line-height: 1.15; color: var(--leo-tinte); }
  .warn { color: var(--leo-warnung); }
  .sternfarbe { color: var(--leo-stern); }
  .hinweis.n { border-left: 4px solid var(--leo-warnung); background: var(--leo-warnung-hell); border-radius: var(--leo-r-m); padding: 10px 14px; display: flex; flex-direction: column; gap: 8px; }
  .offen { margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 3px; color: var(--leo-warnung); }
  .festlegen { display: flex; flex-direction: column; gap: 8px; }
  .tasten { display: flex; flex-wrap: wrap; gap: 6px; }
  .taste { min-width: 46px; height: 46px; border-radius: var(--leo-r-m); border: 0; background: var(--leo-taste); font-weight: 700; font-size: 16px; padding: 0 10px; font-variant-numeric: tabular-nums; }
  .taste.rot { color: var(--leo-warnung); }
  .taste.an { background: var(--leo-akzent); color: var(--leo-auf-akzent); }
  .taste.vorschlag { outline: 2px solid var(--leo-akzent); }
  .zeile { flex-wrap: wrap; }
  .rw summary { cursor: pointer; color: var(--leo-leise); margin-bottom: 8px; }
  .schalter { gap: 10px; }
  .schalter input { width: 20px; height: 20px; accent-color: var(--leo-akzent); flex: none; }
  .einst { grid-column: 2; display: flex; flex-direction: column; gap: 6px; }
  @media (max-width: 900px) {
    .seite { grid-template-columns: minmax(0, 1fr); padding: 12px 16px 60px; }
    .liste { position: static; max-height: 260px; order: 2; }
    .detail { order: 1; }
    .einst { grid-column: auto; order: 3; }
    .kacheln { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
    .kachel { padding: 8px 10px; }
    .gross { font-size: 24px; }
  }
  @media (max-width: 480px) {
    .lang { display: none; }
    .kachel .klein { font-size: 11px; }
    .reiter { gap: 22px; margin-top: 2px; }
  }
  @media print {
    :global(nav), :global(.kopf) { display: none !important; }
  }
</style>
