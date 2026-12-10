<script lang="ts">
  import { untrack } from 'svelte';
  import { antwortPunkte, anteilRichtig, faktorText, faktorVon, folieFuerSpiel, gleichMischen, stufeVon, zahlLesen } from '$lib/wettkampf';
  import type { MitRunde, MitVorlage } from '$lib/typen';
  let { folien, stufen, sek, tempo, schliessen }: { folien: MitVorlage[]; stufen: MitRunde['stufen']; sek: number; tempo: boolean; schliessen: () => void } = $props();
  type Phase = 'Level' | 'Einsatz' | 'Frage' | 'Auflösung' | 'Endstand';
  let pos = $state(0);
  let phase = $state<Phase>(untrack(() => stufen?.length ? 'Level' : folien[0].risiko ? 'Einsatz' : 'Frage'));
  function vorbereiten(i: number) {
    return folieFuerSpiel({ folien: $state.snapshot(folien), sek }, i, gleichMischen);
  }
  let f = $state(untrack(() => vorbereiten(0)));
  let punkte = $state(0);
  let gewinn = $state(0);
  let anteil = $state(0);
  let einsatz = $state(0);
  let beginn = $state(Date.now());
  let rest = $state(0);
  let eingabe = $state('');
  let reihe = $state<number[]>([]);
  let zuordnung = $state<number[]>([]);
  const optionen = $derived(f.optionen ?? []);
  const misch = $derived(f.misch ?? optionen.map((_,i) => i));
  const level = $derived(stufeVon(f));
  const faktor = $derived(faktorVon(stufen,level));
  const loesung = $derived(f.art === 'quiz' ? optionen[f.richtig ?? 0] : f.art === 'frei' ? f.muster?.join(' / ') : f.art === 'schaetzen' ? f.richtig?.toLocaleString('de-DE') : f.art === 'zuordnen' ? optionen.map((o,i) => o+' → '+f.kategorien?.[f.loesung?.[i] ?? 0]).join(' · ') : optionen.join(' → '));
  function frage() {
    beginn = Date.now(); rest = f.sek ?? 0;
    phase = 'Frage';
  }
  function aufloesen(wert: string | number | number[]) {
    if (phase !== 'Frage') return;
    const jetzt = new Date().toISOString();
    anteil = anteilRichtig(f,{wert});
    const basis = antwortPunkte({...f,start:new Date(beginn).toISOString()},{wert,zeit:jetzt},tempo);
    const neu = Math.max(0, punkte + Math.round(basis*faktor) + Math.round(einsatz*(2*anteil-1)));
    gewinn = neu-punkte; punkte = neu; phase = 'Auflösung';
  }
  $effect(() => {
    if (phase !== 'Frage' || !f.sek) return;
    const dauer = f.sek, start = beginn;
    rest = dauer;
    const id = setInterval(() => {
      rest = Math.max(0, dauer - Math.floor((Date.now()-start)/1000));
      if (!rest) aufloesen('');
    },250);
    return () => clearInterval(id);
  });
  function weiter() {
    if (pos+1 === folien.length) { phase = 'Endstand'; return; }
    const vorher = level;
    pos++; f = vorbereiten(pos); eingabe = ''; reihe = []; zuordnung = []; einsatz = 0;
    if (stufen?.length && stufeVon(f) !== vorher) phase = 'Level';
    else if (f.risiko) phase = 'Einsatz';
    else frage();
  }
</script>
<section class="karte probe" aria-label="Probespiel">
  <header><b>Probespiel</b><button class="knopf" onclick={schliessen}>Zurück zum Studio</button></header>
  {#if phase === 'Level'}
    <small>Level {level} von {stufen?.length}</small><h2>{stufen?.[level-1]?.name || 'Level '+level}</h2><p>Punkte {faktorText(faktor)}</p>
    <button class="knopf haupt" onclick={() => f.risiko ? phase='Einsatz' : frage()}>Level starten</button>
  {:else if phase === 'Einsatz'}
    <h2>Risiko-Frage</h2><p>Wie viel setzt du von deinen {punkte} Punkten?</p>
    <div class="wahl">{#each [0,25,50] as x}<button class="knopf" onclick={() => { einsatz=Math.round(punkte*x/100); frage(); }}>{x} %</button>{/each}</div>
  {:else if phase === 'Endstand'}<small>Endstand</small><h2>{punkte.toLocaleString('de-DE')} Punkte</h2><p>{folien.length} Fragen gespielt</p><button class="knopf haupt" onclick={schliessen}>Probe beenden</button>
  {:else}
    <small>Frage {pos+1} von {folien.length} · Level {level}{phase === 'Frage' && f.sek ? ' · '+rest+' s' : ''}</small>
    <h2>{f.text}</h2>
    {#if phase === 'Auflösung'}<h3>Auflösung</h3><p>{loesung}</p><p>{Math.round(anteil*100)} % richtig · {gewinn >= 0 ? '+' : ''}{gewinn} Punkte</p><button class="knopf haupt" onclick={weiter}>{pos+1 === folien.length ? 'Endstand anzeigen' : 'Nächste Frage'}</button>
    {:else if f.art === 'quiz'}<div class="kacheln">{#each optionen as o,i}<button class="knopf" onclick={() => aufloesen(i)}><b>{String.fromCharCode(65+i)}</b>{o}</button>{/each}</div>
    {:else if f.art === 'reihenfolge'}
      <p>Tippe die Schritte in der richtigen Reihenfolge an.</p>
      <div class="wahl">{#each misch as j,i}<button class="knopf" disabled={reihe.includes(i)} onclick={() => reihe.push(i)}>{optionen[j]}</button>{/each}</div>
      <p>{reihe.map(i => optionen[misch[i]]).join(' → ')}</p><button class="knopf" disabled={!reihe.length} onclick={() => reihe.pop()}>Letzten Schritt zurück</button>
      <button class="knopf haupt" disabled={reihe.length !== misch.length} onclick={() => aufloesen(reihe)}>Antwort abgeben</button>
    {:else if f.art === 'zuordnen'}
      {#each misch as j,i}<div class="wahl"><b>{optionen[j]}</b>{#each f.kategorien ?? [] as k,n}<button class="chip" aria-pressed={zuordnung[i] === n} onclick={() => zuordnung[i]=n}>{k}</button>{/each}</div>{/each}
      <button class="knopf haupt" disabled={!misch.every((_,i) => zuordnung[i] !== undefined)} onclick={() => aufloesen(zuordnung)}>Antwort abgeben</button>
    {:else}
      <label>{f.art === 'schaetzen' ? 'Deine Schätzung' : 'Deine Antwort'}<input class="eingabe" bind:value={eingabe} inputmode={f.art === 'schaetzen' ? 'decimal' : 'text'} /></label>
      <button class="knopf haupt" disabled={f.art === 'schaetzen' ? zahlLesen(eingabe) === undefined : !eingabe.trim()} onclick={() => aufloesen(f.art === 'schaetzen' ? zahlLesen(eingabe)! : eingabe)}>Antwort abgeben</button>
    {/if}
  {/if}
</section>
<style>
  .probe {max-width:980px;margin:auto;width:100%;text-align:center;padding:clamp(16px,4vw,48px)}
  header,.wahl {display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  header {justify-content:space-between;margin-bottom:32px}
  .wahl {justify-content:center;margin:14px 0}
  h2 {font-size:clamp(1.7rem,4vw,3rem);line-height:1.15}
  small {color:var(--leo-leise)}
  .kacheln {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:12px}
  .kacheln button {min-height:84px;font-size:1.15rem;gap:12px;white-space:normal}
  button,input {min-height:44px}
  label {display:grid;gap:6px;max-width:420px;margin:12px auto}
  [aria-pressed=true] {background:var(--leo-akzent);color:var(--leo-auf-akzent)}
</style>
