<script lang="ts">
  // Ergebnis einer Blitzfrage (E173). `tafel`: groß, ohne Namen, nur Sichtbares. Sonst (Karte der Lehrkraft): klein, mit Namen,
  // ein Tipp auf ein Wort oder eine Antwort zeigt, wer sie geschrieben hat, und blendet sie an der Tafel aus oder wieder ein.
  import { speichern } from '$lib/speicher.svelte';
  import { auswerten, grob, sichtbar, zahl } from '$lib/mitmachen';
  import type { MitAntwort, MitFrage, MitRaum } from '$lib/typen';

  let { raum, frage, tafel = false }: { raum: MitRaum; frage: MitFrage; tafel?: boolean } = $props();
  const e = $derived(auswerten(raum, frage, tafel));
  const verdeckt = $derived(frage.art === 'quiz' && !frage.aufgeloest); // Quiz: Verteilung erst bei der Auflösung
  const buchstabe = (i: number) => String.fromCharCode(65 + i);
  const nameVon = (a: Pick<MitAntwort, 'platz' | 'name'>) => a.name ?? (a.platz >= 0 ? raum.namen[a.platz]?.name : undefined) ?? (raum.anonym ? 'anonym' : '?');
  const werName = (wer: number) => { const a = frage.antworten.find((x) => x.wer === wer); return a ? nameVon(a) : '?'; };
  const ausgeblendet = $derived(frage.antworten.filter((a) => !sichtbar(raum, frage, a)).length);

  let offen = $state<string | null>(null); // aufgeklapptes Wort in der Karte
  function umschalten(a: MitAntwort) {
    const zeigen = !sichtbar(raum, frage, a);
    a.aus = !zeigen;
    if (zeigen) a.ok = true;
    speichern();
  }
  function wortUmschalten(wort: string, aus: boolean) {
    for (const a of frage.antworten) if (Array.isArray(a.wert) && a.wert.some((w) => w.toLowerCase() === wort.toLowerCase())) { a.aus = aus; if (!aus) a.ok = true; }
    speichern();
  }
  // Karte: auch ausgeblendete Wörter zeigen (durchgestrichen), damit man sie zurückholen kann
  const alleWoerter = $derived.by(() => {
    if (tafel || frage.art !== 'wortwolke') return [];
    const m = new Map<string, { wort: string; zahl: number; aus: boolean; grob: boolean; wer: MitAntwort[] }>();
    for (const a of frage.antworten) for (const w of Array.isArray(a.wert) ? a.wert : []) {
      const k = w.toLowerCase();
      const x = m.get(k) ?? { wort: w, zahl: 0, aus: true, grob: grob(w), wer: [] };
      x.zahl++;
      x.wer.push(a);
      if (sichtbar(raum, frage, a)) x.aus = false;
      m.set(k, x);
    }
    return [...m.values()].sort((a, b) => b.zahl - a.zahl || a.wort.localeCompare(b.wort, 'de'));
  });
</script>

{#if e.art === 'balken'}
  {#if verdeckt && tafel}
    <div class="warte"><b>{e.anzahl}</b> Antwort{e.anzahl === 1 ? '' : 'en'}</div>
    <ol class="optionen gross">{#each e.balken as b, i}<li><span class="bu">{buchstabe(i)}</span>{b.text}</li>{/each}</ol>
  {:else}
    <div class="balken" class:gross={tafel}>
      {#each e.balken as b, i}
        <div class="b" class:richtig={frage.aufgeloest && b.richtig} class:falsch={frage.aufgeloest && b.richtig === false}>
          <span class="t">{#if frage.art === 'umfrage' || frage.art === 'quiz'}<span class="bu">{buchstabe(i)}</span>{/if}{b.text}{#if frage.aufgeloest && b.richtig} ✓{/if}</span>
          <span class="spur"><span class="voll" style:width="{b.anteil * 100}%"></span></span>
          <span class="z">{b.zahl}</span>
        </div>
      {/each}
    </div>
    {#if e.schnitt !== undefined}<p class="mitte">Durchschnitt <b>{zahl(e.schnitt)}</b></p>{/if}
    {#if frage.aufgeloest && e.richtigAnteil !== undefined}<p class="mitte"><b>{Math.round(e.richtigAnteil * 100)} %</b> richtig</p>{/if}
    {#if !tafel && !raum.anonym && frage.antworten.length}
      <details class="wer"><summary class="klein">Wer hat was?</summary>
        {#each e.balken as b, i}{#if b.zahl}<p class="klein"><b>{frage.art === 'umfrage' || frage.art === 'quiz' ? buchstabe(i) : b.text}:</b> {frage.antworten.filter((a) => a.wert === i).map(nameVon).join(', ')}</p>{/if}{/each}
      </details>
    {/if}
  {/if}
{:else if e.art === 'woerter'}
  {#if tafel}
    <div class="wolke">
      {#each e.woerter as w, i}<span class="w g{w.groesse} f{i % 4}">{w.wort}</span>{/each}
      {#if !e.woerter.length}<span class="leer">Noch keine Wörter.</span>{/if}
    </div>
  {:else}
    <div class="chips">
      {#each alleWoerter as w}
        <button class="chip" class:aus={w.aus} class:grob={w.grob} aria-expanded={offen === w.wort} onclick={() => (offen = offen === w.wort ? null : w.wort)}>{w.wort} <b>{w.zahl}</b></button>
      {/each}
      {#if !alleWoerter.length}<span class="klein leise">Noch keine Wörter.</span>{/if}
    </div>
    {#each alleWoerter.filter((w) => w.wort === offen) as w}
      <div class="wernotiz">
        <span class="raum">„{w.wort}“ von {[...new Set(w.wer.map(nameVon))].join(', ')}{w.grob && w.aus ? ' · grobes Wort, an der Tafel verborgen' : ''}</span>
        <button class="pille" onclick={() => wortUmschalten(w.wort, !w.aus)}>{w.aus ? 'An der Tafel zeigen' : 'Ausblenden'}</button>
      </div>
    {/each}
  {/if}
{:else if e.art === 'zahlen'}
  {#if e.zahlen.length}
    {@const span = (e.max! - e.min!) || 1}
    {@const lo = Math.min(e.min!, frage.aufgeloest && frage.richtig !== undefined ? frage.richtig : e.min!)}
    {@const hi = Math.max(e.max!, frage.aufgeloest && frage.richtig !== undefined ? frage.richtig : e.max!)}
    {@const pos = (x: number) => (hi === lo ? 50 : ((x - lo) / (hi - lo)) * 100)}
    <div class="strahl" class:gross={tafel}>
      {#each e.zahlen as z}<i style:left="{pos(z)}%"></i>{/each}
      {#if frage.aufgeloest && frage.richtig !== undefined}<b class="ziel" style:left="{pos(frage.richtig)}%"><span>{zahl(frage.richtig)}</span></b>{/if}
    </div>
    <p class="mitte">von {zahl(e.min!)} bis {zahl(e.max!)} · Mitte <b>{zahl(e.mitte!)}</b>{#if frage.aufgeloest && e.naechste !== undefined} · am nächsten dran: {zahl(e.naechste)} daneben{/if}</p>
    {#if span && !tafel && !raum.anonym}
      <details class="wer"><summary class="klein">Wer hat was?</summary>
        <p class="klein">{[...frage.antworten].sort((a, b) => Number(a.wert) - Number(b.wert)).map((a) => `${nameVon(a)} ${zahl(Number(a.wert))}`).join(' · ')}</p>
      </details>
    {/if}
  {:else}<p class="leer">Noch keine Zahlen.</p>{/if}
{:else}
  {#if tafel}
    <div class="karten">
      {#each e.texte.slice(0, 30) as t}<div class="k">{t.text}</div>{/each}
      {#if !e.texte.length}<p class="leer">{raum.anonym && !frage.freigegeben && frage.antworten.length ? 'Die Antworten erscheinen, wenn deine Lehrkraft sie freigibt.' : 'Noch keine Antworten.'}</p>{/if}
    </div>
  {:else}
    <ul class="texte">
      {#each frage.antworten as a}
        {@const zu = sichtbar(raum, frage, a)}
        <li class:aus={!zu}><span class="raum">{String(a.wert)} <span class="leise">· {nameVon(a)}</span></span>
          <button class="link klein" onclick={() => umschalten(a)}>{zu ? 'Ausblenden' : 'Zeigen'}</button></li>
      {/each}
      {#if !frage.antworten.length}<li class="leise klein">Noch keine Antworten.</li>{/if}
    </ul>
  {/if}
{/if}
{#if tafel && ausgeblendet && (frage.art === 'wortwolke' || frage.art === 'frei') && !(raum.anonym && frage.art === 'frei' && !frage.freigegeben)}
  <p class="fuss">{ausgeblendet} ausgeblendet</p>
{/if}

<style>
  .balken { display: flex; flex-direction: column; gap: 8px; margin: 8px 0; }
  .b { display: grid; grid-template-columns: minmax(80px, 38%) 1fr 34px; gap: 10px; align-items: center; }
  .t { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .spur { height: 14px; background: var(--leo-taste); border-radius: 999px; overflow: hidden; }
  .voll { display: block; height: 100%; background: var(--leo-akzent); border-radius: 999px; transition: width .4s; }
  .z { font-weight: 700; text-align: right; font-variant-numeric: tabular-nums; }
  .b.falsch .voll { background: color-mix(in srgb, var(--leo-akzent) 30%, var(--leo-taste)); }
  .b.falsch .t { color: var(--leo-leise); }
  .b.richtig .t { font-weight: 750; color: var(--leo-akzent); }
  .bu { display: inline-grid; place-items: center; width: 1.6em; height: 1.6em; border-radius: 6px; background: var(--leo-akzent-hell); color: var(--leo-akzent); font-weight: 800; margin-right: .5em; font-size: .85em; }
  .gross .b { grid-template-columns: minmax(200px, 36%) 1fr 70px; gap: 22px; font-size: 30px; }
  .gross .spur { height: 34px; }
  .gross { gap: 18px; }
  .optionen { list-style: none; padding: 0; margin: 10px 0; display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
  .optionen.gross li { background: var(--leo-karte); border: 1px solid var(--leo-linie); border-radius: 14px; padding: 20px 24px; font-size: 32px; font-weight: 600; }
  .warte { font-size: 28px; margin: 6px 0 16px; color: var(--leo-leise); }
  .warte b { color: var(--leo-akzent); font-size: 44px; }
  .mitte { margin: 8px 0 0; }
  .wer { margin-top: 8px; }
  .wer p { margin: 4px 0; }
  .wolke { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; align-content: center; gap: 6px 26px; min-height: 360px; padding: 20px; background: var(--leo-karte); border: 1px solid var(--leo-linie); border-radius: var(--leo-r-l); }
  .w { font-weight: 750; line-height: 1.05; color: var(--leo-akzent); }
  .w.f1 { color: var(--leo-tinte); } .w.f2 { color: var(--leo-stern); } .w.f3 { color: var(--leo-berechnet); }
  .g1 { font-size: 28px; } .g2 { font-size: 40px; } .g3 { font-size: 56px; } .g4 { font-size: 74px; } .g5 { font-size: 96px; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0; }
  .chip.aus { text-decoration: line-through; color: var(--leo-leise); }
  .chip.grob { border-color: var(--leo-warnung); }
  .chip[aria-expanded='true'] { background: var(--leo-akzent-hell); border-color: var(--leo-akzent); }
  .wernotiz { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; background: var(--leo-stern-hell); border-radius: var(--leo-r-m); padding: 8px 12px; font-size: 14px; }
  .strahl { position: relative; height: 28px; margin: 20px 10px 8px; border-bottom: 2px solid var(--leo-linie); }
  .strahl i { position: absolute; bottom: 4px; width: 12px; height: 12px; margin-left: -6px; border-radius: 50%; background: color-mix(in srgb, var(--leo-akzent) 60%, transparent); }
  .strahl .ziel { position: absolute; bottom: -6px; height: 40px; width: 3px; margin-left: -1px; background: var(--leo-stern); }
  .strahl .ziel span { position: absolute; top: -22px; left: 50%; transform: translateX(-50%); color: var(--leo-stern); font-weight: 800; white-space: nowrap; }
  .strahl.gross { height: 60px; margin: 60px 20px 16px; }
  .strahl.gross i { width: 22px; height: 22px; margin-left: -11px; }
  .strahl.gross .ziel { height: 80px; }
  .strahl.gross .ziel span { top: -40px; font-size: 30px; }
  .karten { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 14px; }
  .karten .k { background: var(--leo-karte); border: 1px solid var(--leo-linie); border-radius: var(--leo-r-l); padding: 16px 18px; font-size: 22px; }
  .texte { list-style: none; padding: 0; margin: 8px 0; display: flex; flex-direction: column; gap: 6px; }
  .texte li { display: flex; gap: 8px; align-items: baseline; border-bottom: 1px solid var(--leo-linie-fein); padding-bottom: 6px; }
  .texte li.aus .raum { text-decoration: line-through; color: var(--leo-leise); }
  .link { background: none; border: 0; padding: 4px 0; color: var(--leo-akzent); font-weight: 600; min-height: 32px; cursor: pointer; }
  .leer { color: var(--leo-leise); }
  .fuss { color: var(--leo-leise); margin: 10px 0 0; }
</style>
