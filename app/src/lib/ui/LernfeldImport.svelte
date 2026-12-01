<script lang="ts">
  // Lernfeld aus IServ übernehmen (P23, E169): Vorschau mit Blockbedarf gegen freie Blöcke bis Halbjahresende.
  // Abgewählte Sequenzen kommen in den Vorrat (Bausteine), nichts wird ohne „Übernehmen“ gespeichert.
  import type { Daten, Kurs, Material } from '$lib/typen';
  import type { PlanBlock } from '$lib/semester';
  import { alsReihe, schonDa, termineVerteilen, type Lernfeld } from '$lib/curriculum';
  import { speichern, zeige, dateiAblegen } from '$lib/speicher.svelte';
  import { istAn } from '$lib/module';
  import { datumKurz } from '$lib/hilfen';

  let { d, kurs, lf, bloecke, heute, geplantRest, onschliessen }: {
    d: Daten; kurs: Kurs; lf: Lernfeld; bloecke: PlanBlock[]; heute: string; geplantRest: number; onschliessen: () => void;
  } = $props();

  // Freie Blöcke ab heute, nach den schon geplanten Reihen (die neuen kommen ans Ende)
  // svelte-ignore state_referenced_locally
  const frei = bloecke.filter((b) => b.datum >= heute && b.zustand === 'unterricht' && !b.klausur).map((b) => b.datum).slice(geplantRest);
  // svelte-ignore state_referenced_locally
  const vorhanden = [...(kurs.reihen ?? []), ...(kurs.vorrat ?? [])];
  // svelte-ignore state_referenced_locally
  let zeilen = $state(lf.sequenzen.map((s) => ({ s, an: !schonDa(vorhanden, lf, s), bloecke: s.bloecke, da: schonDa(vorhanden, lf, s) })));
  // svelte-ignore state_referenced_locally
  let material = $state(istAn(d.einstellungen, 'ablage'));
  let laeuft = $state(false);

  const gebraucht = $derived(zeilen.filter((z) => z.an).reduce((a, z) => a + z.bloecke, 0));
  const termine = $derived(termineVerteilen(frei, zeilen.map((z) => (z.an ? z.bloecke : 0))));
  const dateienAn = $derived(zeilen.filter((z) => z.an).reduce((a, z) => a + z.s.dateien.length, 0));
  const fehlendeInhalte = $derived(zeilen.filter((z) => z.an).flatMap((z) => z.s.dateien).filter((f) => !lf.inhalte.has(f.id)).length);

  async function uebernehmen() {
    laeuft = true;
    try {
      const basis = Date.now().toString(36);
      const neu = zeilen.map((z, i) => ({ z, r: alsReihe(lf, z.s, `r${basis}${i}`, z.bloecke) }));
      kurs.reihen = [...(kurs.reihen ?? []), ...neu.filter((x) => x.z.an).map((x) => x.r)];
      const zumVorrat = neu.filter((x) => !x.z.an && !x.z.da).map((x) => x.r);
      if (zumVorrat.length) kurs.vorrat = [...(kurs.vorrat ?? []), ...zumVorrat];
      kurs.lernfeldVorlage = lf.vorlage;
      let n = 0;
      if (material) {
        for (const { z, r } of neu) {
          if (!z.an) continue;
          for (const f of z.s.dateien) {
            const inhalt = lf.inhalte.get(f.id);
            if (!inhalt) continue;
            const abgelegt = await dateiAblegen(new File([inhalt as BlobPart], f.name, { type: f.typ }));
            const m: Material = { id: 'm' + basis + n, kursId: kurs.id, ort: 'reihe', reiheId: r.id, titel: f.name.replace(/\.[^.]+$/, '').replace(/_/g, ' '), art: 'datei', datei: abgelegt, erstellt: new Date().toISOString() };
            d.material.push(m);
            n++;
          }
        }
      }
      speichern();
      const an = neu.filter((x) => x.z.an).length;
      zeige(`${an} Sequenz${an === 1 ? '' : 'en'} übernommen${n ? `, ${n} Material${n === 1 ? '' : 'ien'}` : ''}${zumVorrat.length ? `, ${zumVorrat.length} im Vorrat` : ''}`);
      onschliessen();
    } catch (e) {
      zeige((e as Error).message);
    } finally {
      laeuft = false;
    }
  }
</script>

<div class="hintergrund" role="presentation" onclick={(e) => e.target === e.currentTarget && !laeuft && onschliessen()}>
  <div class="schweben dialog breit" role="dialog" aria-modal="true" aria-label="Lernfeld aus IServ übernehmen">
    <div class="zeile"><span class="klein leise raum">LERNFELD AUS ISERV ÜBERNEHMEN · VORSCHAU</span><button class="knopf leise mini" onclick={onschliessen} aria-label="Schließen">×</button></div>
    <h2>{lf.titel}{lf.kuerzel ? ` (${lf.kuerzel})` : ''}</h2>
    <p class="klein leise">{lf.sequenzen.length} Sequenzen · {lf.stunden} Std. · {lf.sequenzen.reduce((a, s) => a + s.dateien.length, 0)} Materialien · Vorlage „{lf.vorlage.titel}“</p>
    <div class="ampel" class:gelb={gebraucht > frei.length}>
      <span class="punkt"></span>
      {#if gebraucht > frei.length}Gewählt sind {gebraucht} Blöcke, frei sind bis zum Halbjahresende {frei.length}. Sequenzen kürzen oder abwählen, abgewählte kommen in den Vorrat.
      {:else}Passt: {gebraucht} von {frei.length} freien Blöcken bis zum Halbjahresende{frei.length - gebraucht ? `, ${frei.length - gebraucht} bleiben frei` : ''}.{/if}
    </div>
    <div class="liste">
      <div class="z kopf klein leise"><span></span><span>Nr.</span><span>Sequenz</span><span>Blöcke</span><span>Termine</span><span>Mat.</span></div>
      {#each zeilen as z, i}
        {@const t = termine[i]}
        <div class="z" class:aus={!z.an}>
          <button class="cb" class:an={z.an} aria-pressed={z.an} onclick={() => (z.an = !z.an)} aria-label="{z.s.titel} {z.an ? 'abwählen' : 'wählen'}">{z.an ? '✓' : ''}</button>
          <span class="zahl leise">{z.s.nr}</span>
          <span class="name"><b>{z.s.titel}</b>{#if z.da}<span class="klein leise">schon in der Planung</span>{:else if !z.an}<span class="klein leise">→ Vorrat</span>{/if}</span>
          <span class="zaehler">
            <button class="knopf leise mini" onclick={() => (z.bloecke = Math.max(1, z.bloecke - 1))} aria-label="einen Block weniger">−</button>
            <b class="zahl">{z.bloecke}</b>
            <button class="knopf leise mini" onclick={() => z.bloecke++} aria-label="einen Block mehr">+</button>
          </span>
          <span class="klein zahl" class:warn={z.an && !t}>{z.an ? (t ? (t.von === t.bis ? datumKurz(t.von) : `${datumKurz(t.von)}–${datumKurz(t.bis)}`) : 'kein Platz') : ''}</span>
          <span class="klein leise">{z.s.dateien.length || '–'}</span>
        </div>
      {/each}
    </div>
    {#if istAn(d.einstellungen, 'ablage') && dateienAn}
      <label class="zeile klein"><input type="checkbox" bind:checked={material} /> {dateienAn} Materialien in die Dateiablage der Reihen legen{fehlendeInhalte ? ` (${fehlendeInhalte} fehlen in der Datei)` : ''}</label>
    {/if}
    <div class="fuss">
      <span class="klein leise raum">Noch nichts gespeichert. Die Felder des Curriculums (Szenario, Kompetenzen, Hinweise) stehen danach an jeder Reihe; deine Änderungen bleiben bei einem neuen Import erhalten.</span>
      <button class="knopf leise" onclick={onschliessen} disabled={laeuft}>Abbrechen</button>
      <button class="knopf haupt" onclick={uebernehmen} disabled={laeuft || !zeilen.some((z) => z.an)}>{laeuft ? 'Übernehme …' : `${gebraucht} Blöcke übernehmen`}</button>
    </div>
  </div>
</div>

<style>
  .breit { width: min(980px, 100%); display: flex; flex-direction: column; gap: 8px; }
  h2 { font-size: 20px; }
  p { margin: 0; }
  .ampel { display: flex; align-items: center; gap: 10px; padding: 10px 14px; border-radius: var(--leo-r-m); font-weight: 600; background: var(--leo-akzent-hell); color: var(--leo-akzent); }
  .ampel.gelb { background: var(--leo-stern-hell); color: color-mix(in srgb, var(--leo-stern) 60%, var(--leo-tinte)); }
  .punkt { width: 10px; height: 10px; border-radius: 50%; background: currentColor; flex: none; }
  .z { display: grid; grid-template-columns: 32px 44px 1fr auto 120px 40px; gap: 10px; align-items: center; padding: 6px 0; border-top: 1px solid var(--leo-linie-fein); }
  .z.kopf { border-top: 0; }
  .z.aus .name { opacity: .55; }
  .name { display: flex; flex-direction: column; min-width: 0; }
  .cb { width: 26px; height: 26px; border-radius: 7px; border: 2px solid var(--leo-linie); background: var(--leo-karte); color: var(--leo-auf-akzent); font-size: 14px; display: grid; place-items: center; padding: 0; }
  .cb.an { background: var(--leo-akzent); border-color: var(--leo-akzent); }
  .zaehler { display: inline-flex; align-items: center; gap: 6px; }
  .zaehler b { min-width: 22px; text-align: center; }
  .mini { min-height: 32px; min-width: 32px; padding: 0 8px; }
  .fuss { display: flex; align-items: center; gap: 8px; margin-top: 10px; flex-wrap: wrap; }
  @media (max-width: 700px) {
    .z { grid-template-columns: 30px 1fr auto; }
    .z > :nth-child(2), .z > :nth-child(6), .z.kopf { display: none; }
    .z > :nth-child(5) { grid-column: 2 / -1; }
  }
</style>
