<script lang="ts">
  import { geraeteKey } from '$lib/edition';
  // Live-Stunde: „Wo wir stehengeblieben sind“ bzw. „Heute geplant“ über der Klasse (V18, E153).
  // Aus der Live-Stunde ausgelagert (EF11); Ein- und Ausklappen merkt sich das Gerät je Klasse und Stunde.
  import type { Kurs, Merker } from '$lib/typen';
  import type { letzteStunde, verlauf } from '$lib/stand';
  import type { blockAm } from '$lib/semester';
  import type { zuletztGezeigt } from '$lib/material';
  import { seitText } from '$lib/stand';
  import { ablaufLesen } from '$lib/ablauf';
  import { reiheText } from '$lib/semester';
  import { datumKurz, datumWt } from '$lib/hilfen';
  import { stoffDerStunde } from '$lib/klausurstoff';
  import { taetigkeitName, methodeName } from '$lib/planungshilfe';

  type Material = NonNullable<ReturnType<typeof zuletztGezeigt>>['material'][number];
  let { haKontrolle, materialZahl, zeigMaterial, kurs, sk, heute, standAn, vorher, davor, merkerJetzt, block, lernstoff, zuletzt, onabhaken, onwiederoeffnen }: {
    haKontrolle?: () => void;
    materialZahl: number;
    zeigMaterial: () => void;
    kurs: Kurs;
    sk: string;
    heute: string;
    standAn: boolean;
    vorher: ReturnType<typeof letzteStunde>;
    davor: ReturnType<typeof verlauf>;
    merkerJetzt: Merker[];
    block: ReturnType<typeof blockAm> | undefined;
    lernstoff: Kurs['lernstoff'][string] | undefined;
    zuletzt: ReturnType<typeof zuletztGezeigt>;
    onabhaken: (m: Merker) => void;
    onwiederoeffnen: (m: Material) => void;
  } = $props();

  let davorZeigen = $state(false);
  let davorFuer = '';
  $effect.pre(() => {
    if (davorFuer !== kurs.id + sk) { davorFuer = kurs.id + sk; davorZeigen = false; }
  });
  const standZuSchluessel = $derived(`leo-stand-zu-${kurs.id}-${sk}`);
  let standZu = $state(false);
  $effect(() => { try { standZu = localStorage.getItem(geraeteKey(standZuSchluessel)) === '1'; } catch { standZu = false; } });
  function standKlappen() {
    standZu = !standZu;
    try { if (standZu) localStorage.setItem(geraeteKey(standZuSchluessel), '1'); else localStorage.removeItem(geraeteKey(standZuSchluessel)); } catch { /* privat */ }
  }
</script>

{#if standAn && (vorher || merkerJetzt.length)}
  {@const letzte = vorher && kurs.lernstoff[vorher.datum]}
  {@const stand = letzte?.phasenstand}
  {@const jetzt = ablaufLesen(lernstoff?.ablauf)}
  <div class="stehen" class:eingeklappt={standZu}>
    <div class="zeile wrap stehkopf">
      <b>Weiter, wo wir waren</b>
      <button class="klapp" aria-expanded={!standZu} onclick={standKlappen}>{standZu ? 'aufklappen' : 'einklappen'}</button>
      {#if vorher}<span class="leise klein">{datumWt(vorher.standDatum)} · {seitText(vorher.standDatum, heute)}{letzte?.geschafft === 'teil' && vorher.datum === vorher.standDatum ? ' · teilweise geschafft' : ''}</span>{/if}
      {#if davor.length}<button class="pille klein" aria-pressed={davorZeigen} onclick={() => (davorZeigen = !davorZeigen)}>{davorZeigen ? 'davor ausblenden' : `Lange Pause · ${davor.length === 1 ? 'die Stunde' : `${davor.length} Stunden`} davor`}</button>{/if}
    </div>
    <div class="weiter">
    <div>
    {#if vorher?.stand}<p class="standtext">{vorher.stand}</p>
    {:else if vorher?.thema}<p><span class="leise">Thema:</span> {vorher.thema}</p>{/if}
    {#if stand}
      <div class="zeile wrap klein">
        {#each stand.erledigt as titel}<span class="erledigt">✓ {titel}</span>{/each}
        {#if stand.offen.length}<span>Offen: {stand.offen.join(' · ')}{stand.ziel === sk && stand.offen.every((t, i) => jetzt[i]?.titel === t) ? ' · steht heute vorn' : ''}</span>{/if}
      </div>
    {/if}
    </div>
    <div>
    {#if vorher?.hausaufgabe}<p class="klein"><span class="leise">Hausaufgabe bis heute{vorher.datum !== vorher.standDatum ? ` (aufgegeben ${datumKurz(vorher.datum)})` : ''}:</span> {vorher.hausaufgabe}</p>{/if}
    {#if merkerJetzt.length}
      <div class="merker" role="group" aria-label="Nicht vergessen">
        <span class="klein leise">Nicht vergessen:</span>
        {#each merkerJetzt as m (m.id)}<button class="chip merk" onclick={() => onabhaken(m)} title="Antippen, wenn erledigt"><span class="kasten" aria-hidden="true"></span>{m.text}</button>{/each}
      </div>
    {/if}
    {#if block && (reiheText(block) || lernstoff?.text)}<p class="klein"><span class="leise">Heute geplant:</span> {lernstoff?.text && block.reihe ? lernstoff.text + ' · Block ' + block.nr + ' von ' + block.reihe.bloecke : reiheText(block) || lernstoff?.text}</p>{/if}
    <div class="zeile wrap">
      {#if haKontrolle && vorher?.hausaufgabe}<button class="knopf" onclick={haKontrolle}>Hausaufgabe kontrollieren</button>{/if}
      {#if materialZahl}<button class="knopf leise" onclick={zeigMaterial}>Material ({materialZahl})</button>{/if}
    </div>
    </div>
    </div>
    {#if zuletzt}<p class="klein zuletzt"><span class="leise">Zuletzt gezeigt ({datumKurz(zuletzt.datum)}):</span> {#each zuletzt.material as m}<button class="pille" onclick={() => onwiederoeffnen(m)}>{m.titel}</button>{/each}</p>{/if}
    {#if davorZeigen}
      <ol class="davor">
        {#each davor as v (v.datum)}
          <li><b class="klein">{datumWt(v.datum)}</b> <span>{v.stand || v.thema || 'ohne Eintrag'}</span>{#if v.hausaufgabe}<span class="klein leise"> · HA: {v.hausaufgabe}</span>{/if}{#if v.gezeigt.length}<span class="klein leise"> · gezeigt: {v.gezeigt.join(', ')}</span>{/if}</li>
        {/each}
      </ol>
    {/if}
  </div>
{:else if block && reiheText(block)}
  <div class="stehen geplant"><b>Heute geplant</b> <span class="leise klein">{reiheText(block)}</span>{#if lernstoff?.text}<p>{lernstoff.text}</p>{/if}{#if lernstoff?.methoden?.length || lernstoff?.taetigkeiten?.length}<p class="klein leise">{[...(lernstoff.taetigkeiten ?? []).map(taetigkeitName), ...(lernstoff.methoden ?? []).map(methodeName)].join(' · ')}</p>{/if}{#if kurs && stoffDerStunde(kurs, lernstoff).length}<p class="klein"><span class="leise">Klausurstoff:</span> {stoffDerStunde(kurs, lernstoff).map((x) => x.text).join(' · ')}</p>{/if}</div>
{/if}

<style>
  .stehen { background: var(--leo-stern-hell); border: 1px solid color-mix(in srgb, var(--leo-stern) 40%, var(--leo-stern-hell)); border-radius: var(--leo-r-l); padding: 12px 18px; }
  .stehen p { margin: 4px 0 0; font-size: 15px; }
  .zuletzt { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 6px 0 0; }
  .stehkopf { gap: 10px; }
  .klapp { order: 9; margin-left: auto; background: none; border: 0; color: var(--leo-akzent); font: inherit; font-size: var(--leo-text-s); font-weight: 600; padding: 6px 4px; min-height: 32px; cursor: pointer; }
  /* Eingeklappt: nur Kopf und eine Zeile Stand */
  .weiter { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr)); gap:10px; overflow-wrap:anywhere; }
  .weiter .zeile { margin-top:6px; gap:6px; }
  .erledigt { border-radius:14px; padding:4px 9px; background:var(--leo-akzent-hell); }
  .stehen.eingeklappt > :not(.stehkopf):not(.weiter), .eingeklappt .weiter > :last-child, .eingeklappt .weiter > :first-child > :not(.standtext) { display: none; }
  .stehen.eingeklappt .standtext { margin: 2px 0 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .standtext { font-weight: 600; }
  .merker { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 8px 0 0; }
  .merk { background: var(--leo-karte); border-color: #ecd28a; }
  .kasten { width: 14px; height: 14px; border: 2px solid var(--leo-leise); border-radius: 3px; display: inline-block; }
  .merk:hover .kasten { border-color: var(--leo-akzent); background: var(--leo-akzent-hell); }
  .davor { margin: 10px 0 0; padding: 8px 0 0 18px; border-top: 1px dashed #ecd28a; display: flex; flex-direction: column; gap: 4px; }
  .stehen.geplant { background: var(--leo-flaeche-leise); border-color: var(--leo-linie-fein); }
</style>
