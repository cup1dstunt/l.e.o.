<script lang="ts">
  // Halbjahresende (E143): Notenschluss-Termin, Stand je Klasse, Zeugnislisten, Halbjahreswechsel mit Archiv.
  import Seitenkopf from '$lib/ui/Seitenkopf.svelte';
  import { app, speichern, zeige, neueId, standVorher } from '$lib/speicher.svelte';
  import { istTestKurs, datumWt, heuteISO } from '$lib/hilfen';
  import { aktiveKurse, mitKonferenz, klassenSchluss, wechselVorschlag, halbjahrAbschliessen, wiederOeffnen, type KlassenSchluss } from '$lib/halbjahr';
  import type { Kurs } from '$lib/typen';

  const d = app.d!;
  const jetzt = new Date();
  const heute = heuteISO();
  const kurse = $derived(aktiveKurse(d).filter((k) => k.schueler.length));
  const echte = $derived(kurse.filter((k) => !istTestKurs(k)));
  const liste = $derived((echte.length ? echte : kurse).map((k) => klassenSchluss(d, k, jetzt)));
  const tests = $derived(echte.length ? kurse.filter(istTestKurs).map((k) => klassenSchluss(d, k, jetzt)) : []);
  const fertig = $derived(liste.filter((x) => x.fertig).length);
  const raumName = $derived(liste[0]?.raum.name ?? '');
  const konfZahl = $derived([...liste, ...tests].filter((x) => mitKonferenz(x.kurs)).length);
  const archivZahl = $derived(d.kurse.reduce((a, k) => a + (k.halbjahre?.length ?? 0), 0));
  const tageBis = $derived(d.einstellungen.notenschluss ? Math.round((new Date(d.einstellungen.notenschluss + 'T12:00').getTime() - new Date(heute + 'T12:00').getTime()) / 864e5) : null);

  // ---------- Halbjahreswechsel ----------
  let wechselOffen = $state(false);
  let wahl = $state<Record<string, { mit: boolean; art: 'weiter' | 'beenden' }>>({});
  function wechselStarten() {
    // Testklassen nur vorgewählt, solange es keine echten gibt
    wahl = Object.fromEntries([...liste, ...tests].map((x) => [x.kurs.id, { mit: !echte.length || !istTestKurs(x.kurs), art: wechselVorschlag(d, x.kurs, x.raum) }]));
    wechselOffen = true;
    sicher = false;
  }
  const gewaehlt = $derived([...liste, ...tests].filter((x) => wahl[x.kurs.id]?.mit));
  const ohneEndnote = $derived(gewaehlt.reduce((a, x) => a + (x.zeilen.length - x.festgelegt), 0));
  let sicher = $state(false);
  async function abschliessen() {
    if (!gewaehlt.length) return;
    if (!sicher) { sicher = true; return; }
    sicher = false;
    await standVorher(); // wiederherstellbar unter Mehr › Daten und Geräte › Stände
    const erledigt: Kurs[] = [];
    for (const x of gewaehlt) {
      halbjahrAbschliessen(d, x.kurs, x.raum, wahl[x.kurs.id].art, neueId, jetzt);
      erledigt.push(x.kurs);
    }
    speichern();
    wechselOffen = false;
    const beendet = gewaehlt.filter((x) => wahl[x.kurs.id].art === 'beenden').length;
    zeige(`${erledigt.length === 1 ? 'Eine Klasse' : `${erledigt.length} Klassen`} abgeschlossen${beendet ? `, ${beendet} beendet` : ''}. Alles steht im Archiv.`, () => {
      for (const k of erledigt) wiederOeffnen(k);
      speichern();
    });
  }
  const artText = (x: KlassenSchluss, art: 'weiter' | 'beenden') =>
    art === wechselVorschlag(d, x.kurs, x.raum) ? (art === 'beenden' ? (x.raum.nr === 2 ? 'Vorschlag: Schuljahr endet' : 'Vorschlag: laut WebUntis keine Stunden mehr') : 'Vorschlag') : '';
</script>

<svelte:head><title>Halbjahresende</title></svelte:head>

<Seitenkopf titel="Halbjahresende" info={raumName ? `${raumName} · ${fertig} von ${liste.length} Klassen fertig` : ''} zurueck={{ href: '/klassen', text: 'Klassen' }}>
  {#snippet rechts()}
    {#if konfZahl}<a class="knopf leise" href="/halbjahr/konferenz">Konferenz</a>{/if}
    <a class="knopf leise" href="/halbjahr/archiv">Archiv{archivZahl ? ` (${archivZahl})` : ''}</a>
  {/snippet}
</Seitenkopf>

<div class="seite">
  <section class="karte termin">
    <div class="tz">
      <label class="feld"><span>Notenschluss der Schule</span>
        <input type="date" value={d.einstellungen.notenschluss ?? ''} onchange={(e) => { d.einstellungen.notenschluss = e.currentTarget.value || undefined; speichern(); }} /></label>
      <p class="klein">
        {#if tageBis === null}Trag den Termin ein, dann erinnert Heute drei Wochen vorher an offene Klassen.
        {:else if tageBis < 0}Der Notenschluss war am {datumWt(d.einstellungen.notenschluss!)}.
        {:else}<b>{tageBis === 0 ? 'Heute' : tageBis === 1 ? 'Morgen' : `Noch ${tageBis} Tage`}</b> bis {datumWt(d.einstellungen.notenschluss!)} · Die Seite „Heute“ erinnert, solange Klassen offen sind.{/if}
      </p>
    </div>
    <ol class="schritte klein">
      <li><b>Noten festlegen</b> je Klasse: L.E.O. zeigt Rechenweg und Vorschlag, eindeutige übernimmst du mit einem Tipp.</li>
      <li><b>Zeugnisliste</b> kopieren und in die Excel der Schule einfügen oder drucken.</li>
      <li><b>Halbjahr wechseln:</b> Das Notenbuch kommt ins Archiv, das neue Halbjahr beginnt leer.</li>
    </ol>
  </section>

  {#if !liste.length}
    <section class="karte"><p>Noch keine Klassen mit Schülern. Klassen kommen aus WebUntis oder <a href="/import">aus einer Datei</a>.</p></section>
  {/if}

  <div class="raster">
    {#each [...liste, ...tests] as x (x.kurs.id)}
      {@const n = x.zeilen.length}
      <article class="karte klasse" class:fertig={x.fertig} class:test={!!echte.length && istTestKurs(x.kurs)}>
        <div class="kk">
          <div class="kn"><b>{x.kurs.klasse || x.kurs.name}</b><span class="leise klein">{echte.length && istTestKurs(x.kurs) ? 'Testklasse' : x.kurs.fach} · {x.kurs.profil}</span></div>
          <span class="marke" class:ok={x.fertig}>{x.fertig ? 'fertig' : `${x.festgelegt} / ${n}`}</span>
        </div>
        <div class="balken" aria-hidden="true"><i style:width="{n ? (x.festgelegt / n) * 100 : 0}%"></i></div>
        <ul class="punkte klein">
          {#if x.eindeutigOffen}<li><span class="pkt ok"></span>{x.eindeutigOffen} eindeutig, mit einem Tipp übernehmbar</li>{/if}
          {#if x.klaeren}<li><span class="pkt"></span>{x.klaeren} zu klären</li>{/if}
          {#if x.nachschreiben}<li><span class="pkt warn"></span>{x.nachschreiben} mit offenem Nachschreiben</li>{/if}
          {#if x.hoch}<li><span class="pkt warn"></span><a href="/halbjahr/konferenz/{x.kurs.id}">{x.hoch} über 30 % Fehlzeiten (N möglich) · Konferenzblatt ›</a></li>{/if}
          {#if x.leereSpalten.length}<li><span class="pkt"></span>ganz leer: {x.leereSpalten.join(', ')}</li>{/if}
          {#if x.geaendert}<li><span class="pkt stern"></span>{x.geaendert} festgelegt, Rechnung inzwischen anders</li>{/if}
          {#if x.fertig && !x.geaendert && !x.hoch}<li><span class="pkt ok"></span>alle Endnoten festgelegt</li>{/if}
        </ul>
        <div class="knoepfe">
          <a class="knopf" class:haupt={!x.fertig} href="/halbjahr/{x.kurs.id}">{x.fertig ? 'Noten ansehen' : 'Noten festlegen'}</a>
          <a class="knopf" class:haupt={x.fertig} href="/halbjahr/{x.kurs.id}?ansicht=liste">Zeugnisliste</a>
        </div>
      </article>
    {/each}
  </div>

  {#if liste.length}
  <section class="karte wechsel">
    <div class="zeile"><h2 class="raum">Halbjahr wechseln</h2>{#if !wechselOffen}<button class="knopf" onclick={wechselStarten}>Halbjahr abschließen …</button>{/if}</div>
    <p class="klein">Erst nach der Zeugniskonferenz oder wenn alle Noten übertragen sind. Je Klasse kommen Notenbuch, Endnoten, N-Vermerke und der Fehlzeitenstand ins <a href="/halbjahr/archiv">Archiv</a> (lesbar, nicht mehr änderbar). Schüler, Sitzplan, Gewichte, Raster, Planung und Gruppen bleiben. Smileys, Fehlzeiten und Verspätungen behalten ihr Datum.</p>
    {#if wechselOffen}
      <ul class="wahl">
        {#each [...liste, ...tests] as x (x.kurs.id)}
          {@const w = wahl[x.kurs.id]}
          {#if w}
          <li class:aus={!w.mit}>
            <label class="mit"><input type="checkbox" bind:checked={w.mit} /> <b>{x.kurs.klasse || x.kurs.name}</b> <span class="leise klein">{x.kurs.fach} · {x.raum.name}{x.fertig ? '' : ` · ${x.zeilen.length - x.festgelegt} ohne Endnote`}</span></label>
            <div class="seg" role="group" aria-label="Wie geht es weiter">
              <button class="pille" aria-pressed={w.art === 'weiter'} disabled={!w.mit} onclick={() => (w.art = 'weiter')}>Weiterführen</button>
              <button class="pille" aria-pressed={w.art === 'beenden'} disabled={!w.mit} onclick={() => (w.art = 'beenden')}>Beenden</button>
              <span class="klein leise vs">{artText(x, w.art)}</span>
            </div>
          </li>
          {/if}
        {/each}
      </ul>
      <p class="klein leise"><b>Weiterführen:</b> die Klasse beginnt das nächste Halbjahr mit leerem Notenbuch (Klausur 1 und 2, Monatsnoten). <b>Beenden:</b> die Klasse verschwindet aus Heute, Klassen und Stundenplan und steht nur noch im Archiv, dort lässt sie sich zurückholen.</p>
      {#if ohneEndnote}<p class="klein warn">{ohneEndnote === 1 ? 'Ein Schüler hat' : `${ohneEndnote} Schüler haben`} noch keine Endnote. Sie kommen ohne Endnote ins Archiv.</p>{/if}
      <div class="zeile">
        <button class="knopf haupt" disabled={!gewaehlt.length} onclick={abschliessen}>{sicher ? `Wirklich ${gewaehlt.length} ${gewaehlt.length === 1 ? 'Klasse' : 'Klassen'} abschließen?` : `${gewaehlt.length} ${gewaehlt.length === 1 ? 'Klasse' : 'Klassen'} abschließen`}</button>
        <button class="knopf leise" onclick={() => { wechselOffen = false; sicher = false; }}>Abbrechen</button>
      </div>
      <p class="klein leise">Vorher legt L.E.O. einen Stand ab (Mehr › Daten und Geräte). Direkt danach geht auch „Rückgängig“.</p>
    {/if}
  </section>
  {/if}
</div>

<style>
  .seite { padding: 20px 32px 60px; display: flex; flex-direction: column; gap: 16px; max-width: calc(1280px * var(--leo-weit, 1)); }
  p { margin: 0; line-height: 1.5; }
  .termin { display: grid; grid-template-columns: minmax(260px, 340px) 1fr; gap: 24px; align-items: start; }
  .tz { display: flex; flex-direction: column; gap: 8px; }
  .schritte { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 6px; line-height: 1.45; }
  .raster { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 14px; }
  .klasse { display: flex; flex-direction: column; gap: 10px; }
  .klasse.test { opacity: .8; border-style: dashed; }
  .kk { display: flex; align-items: flex-start; gap: 8px; }
  .kn { display: flex; flex-direction: column; flex: 1; min-width: 0; }
  .kn b { font-size: 18px; }
  .kn span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .marke { font-size: var(--leo-text-s); font-weight: 650; padding: 3px 10px; border-radius: var(--leo-r-pill); background: var(--leo-taste); color: var(--leo-leise); white-space: nowrap; }
  .marke.ok { background: var(--leo-akzent-hell); color: var(--leo-akzent); }
  .balken { height: 6px; background: var(--leo-taste); border-radius: 3px; overflow: hidden; }
  .balken i { display: block; height: 100%; background: var(--leo-akzent); border-radius: 3px; }
  .punkte { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; flex: 1; }
  .punkte li { display: flex; align-items: center; gap: 8px; }
  .pkt { width: 8px; height: 8px; border-radius: 50%; background: var(--leo-leise); flex: none; }
  .pkt.ok { background: var(--leo-akzent); }
  .pkt.warn { background: var(--leo-warnung); }
  .pkt.stern { background: var(--leo-stern); }
  .knoepfe { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .knoepfe .knopf { justify-content: center; padding: 0 6px; white-space: nowrap; font-size: 15px; }
  .wechsel { display: flex; flex-direction: column; gap: 10px; }
  .wahl { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
  .wahl li { display: flex; align-items: center; gap: 12px; padding: 10px 0; border-bottom: 1px solid var(--leo-linie-fein); flex-wrap: wrap; }
  .wahl li.aus .mit b { color: var(--leo-leise); }
  .mit { display: flex; align-items: center; gap: 8px; flex: 1; min-width: 240px; }
  .mit input { width: 20px; height: 20px; accent-color: var(--leo-akzent); }
  .seg { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .vs { min-width: 0; }
  @media (max-width: 720px) {
    .seite { padding: 14px 16px 40px; }
    .termin { grid-template-columns: 1fr; gap: 14px; }
  }
</style>
