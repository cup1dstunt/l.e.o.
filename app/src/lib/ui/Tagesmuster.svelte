<script lang="ts">
  import type { fehlzeitenansicht } from '$lib/fehlzeitenansicht';
  import { LUECKE_TEXT, MINDESTWERTE } from '$lib/fehlzeitmuster';
  let { bild }: { bild: NonNullable<ReturnType<typeof fehlzeitenansicht>> } = $props();
  const zahl = (n:number) => n.toLocaleString('de-DE',{maximumFractionDigits:1});
  const quote = (n:number) => zahl(n*100)+' %';
  const datum = (s:string) => s.split('-').reverse().join('.');
  const kurz = (s:string) => datum(s).slice(0,6);
  const grund = (codes:(keyof typeof LUECKE_TEXT)[]) => codes.map(c=>LUECKE_TEXT[c]).join(' · ');
  const einheit = $derived(bild.team ? 'Personenstunden' : 'Stunden');
  let markiert = $state('');
  const auswahl = $derived(bild.verlauf.find(w=>w.von===markiert) ?? bild.verlauf.at(-1));
</script>

<div class="zeitraum">
  <b>{datum(bild.von)} – {datum(bild.bis)}</b>
  {#if bild.vorher && bild.karten.some(k=>k.wert.vorher.status !== 'unbekannt')}
    <span>Vergleich mit {datum(bild.vorher.von)} – {datum(bild.vorher.bis)}</span>
  {/if}
</div>
{#if bild.karten[0].wert.jetzt.status === 'unbekannt'}
  <p>{grund(bild.karten[0].wert.jetzt.datenluecken)}</p>
{:else if !bild.raster}
  <p>Für diese Auswahl liegt kein auswertbarer Unterricht vor.</p>
{:else}
  <div class="karten" data-test="tagesmuster">
    {#each bild.karten as karte}
      {@const {jetzt,vorher,veraenderungProzentpunkte:pp} = karte.wert}
      <section>
        <h4>{karte.titel}</h4>
        <div class="wert">
          <strong>{jetzt.quote === null ? '–' : quote(jetzt.quote)}</strong>
          <span>{jetzt.nenner ? jetzt.zaehler+' / '+jetzt.nenner+' '+einheit : 'Keine passenden Stunden'}</span>
        </div>
        {#if jetzt.quote !== null}
          <div class="spur" aria-hidden="true"><i style:width={jetzt.quote*100+'%'}></i></div>
          {#if pp !== null && vorher.quote !== null}
            {@const delta = Math.round(pp*10)/10}
            <small>Vorher {quote(vorher.quote)} · {delta === 0 ? 'unverändert' : (delta>0?'+':'')+zahl(delta)+' Prozentpunkte'}</small>
          {:else}
            <small>Kein Vergleich · {grund(vorher.datenluecken)}</small>
          {/if}
        {:else if jetzt.nenner}
          <small>{grund(jetzt.datenluecken)}</small>
        {/if}
      </section>
    {/each}
  </div>
  <div class="wochenkopf">
    <h4>Fehlstunden im Zeitverlauf</h4>
    <span aria-live="polite">
      {#if auswahl}
        {kurz(auswahl.von)} – {kurz(auswahl.bis)} · {auswahl.soll ? auswahl.fehl+' / '+auswahl.soll+' '+einheit : 'Kein Unterricht'}
      {/if}
    </span>
  </div>
  <div class="scroll">
    <div class="wochen">
      {#each bild.verlauf as w}
        {@const q = w.soll ? w.fehl/w.soll : null}
        <button type="button" aria-pressed={auswahl === w} onclick={()=>markiert=w.von}
          aria-label={datum(w.von)+' bis '+datum(w.bis)+', '+(q===null?'kein Unterricht':w.fehl+' von '+w.soll+' '+einheit+', '+quote(q))}>
          <b>{q===null?'–':quote(q)}</b>
          <span class="skala" class:leer={q===null}>{#if q!==null}<i style:height={q*100+'%'}></i>{/if}</span>
          <span>{kurz(w.von)}</span>
        </button>
      {/each}
    </div>
  </div>
  <details>
    <summary>Wie werden die Werte berechnet?</summary>
    <p>Am Anfang und Ende zählt jeweils der erste oder letzte Unterrichtsblock des Schultags, auch bei Fachauswahl. „Isoliert“ zählt eine einzelne fehlende Unterrichtseinheit zwischen zwei Blöcken ohne eingetragene Fehlzeit. Die Basis dafür sind alle Stunden der Auswahl.</p>
    <p>Für die drei Kennzahlen braucht es je Zeitraum mindestens {MINDESTWERTE.nenner} {einheit} an {MINDESTWERTE.schultage} Tagen{bild.team ? ' und '+MINDESTWERTE.personen+' Personen' : ''}. Verspätungen zählen separat. Die Angaben lassen keine Rückschlüsse auf Gründe zu.</p>
    <p>Die Balken zeigen je sieben Kalendertage ab dem angezeigten Datum. Der erste Abschnitt kann kürzer sein. Eine Lücke bedeutet keinen Unterricht. Der Abgleichstag und der heutige Tag bleiben außen vor.</p>
  </details>
{/if}

<style>
  .zeitraum,.wochenkopf,.wert {display:flex; flex-wrap:wrap; align-items:baseline; gap:5px 12px}
  .zeitraum,.wochenkopf {justify-content:space-between; margin:14px 0 10px}
  .zeitraum span,.wochenkopf span,.wert span,small {font-size:13px; color:var(--leo-leise)}
  .karten {display:grid; grid-template-columns:repeat(auto-fit,minmax(min(224px,100%),1fr)); gap:10px}
  section {padding:14px; background:var(--leo-karte); border:1px solid var(--leo-linie); border-radius:var(--leo-r-m)}
  h4 {font-size:15px; margin:0; color:var(--leo-tinte)}
  .wert {margin:8px 0}
  strong {font-size:24px; color:var(--leo-akzent)}
  .spur {height:6px; background:var(--leo-linie-fein); border-radius:6px; margin:8px 0; overflow:hidden}
  i {display:block; background:var(--leo-akzent); height:100%; border-radius:4px}
  .scroll {overflow-x:auto; padding:3px; margin:0 -3px}
  .wochen {display:flex; gap:6px}
  button {flex:1 0 68px; min-width:68px; font:inherit; font-size:12px; color:inherit; background:var(--leo-karte); border:1px solid var(--leo-linie); padding:7px 3px; border-radius:var(--leo-r-m); cursor:pointer}
  button[aria-pressed=true], button:hover {border-color:var(--leo-akzent); background:var(--leo-akzent-hell)}
  button:focus-visible {outline:2px solid var(--leo-akzent)}
  .skala {display:flex; align-items:flex-end; background:var(--leo-linie-fein); height:66px; width:54%; max-width:76px; margin:6px auto; border-radius:4px}
  .skala i {width:100%}
  .leer {background:transparent}
  summary {cursor:pointer; color:var(--leo-akzent); padding:12px 0; font-size:14px}
  p {font-size:14px; line-height:1.5; margin:0 0 10px}
</style>
