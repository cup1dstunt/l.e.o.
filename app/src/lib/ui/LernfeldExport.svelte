<script lang="ts">
  // Gelaufene Planung als Lernfeld für das schulinterne Curriculum in IServ (P26, E169). Vorschau: Reihen wählen,
  // Titel setzen, Material und Lösungen mitgeben oder nicht. Notizen „Wo wir stehengeblieben sind“ gehen nie mit.
  import type { Daten, Kurs } from '$lib/typen';
  import type { PlanBlock } from '$lib/semester';
  import { lernfeldExport, exportZip, type ExportReihe } from '$lib/curriculum';
  import { methodeName } from '$lib/planungshilfe';
  import { dateiHolen, zeige } from '$lib/speicher.svelte';

  let { d, kurs, bloecke, heute, onschliessen }: { d: Daten; kurs: Kurs; bloecke: PlanBlock[]; heute: string; onschliessen: () => void } = $props();

  // svelte-ignore state_referenced_locally
  const reihen = (kurs.reihen ?? []).filter((r) => !r.puffer);
  const gehalten = (id: string) => bloecke.filter((b) => b.reihe?.id === id && b.zustand === 'unterricht' && b.datum < heute);
  let wahl = $state(Object.fromEntries(reihen.map((r) => [r.id, gehalten(r.id).length > 0])) as Record<string, boolean>);
  const herkunft = reihen.find((r) => r.herkunft)?.herkunft;
  // svelte-ignore state_referenced_locally
  let titel = $state(herkunft?.lernfeld ?? `${kurs.fach} ${kurs.klasse}`.trim());
  let kuerzel = $state(herkunft?.kuerzel ?? '');
  let mitMaterial = $state(true);
  let mitLoesung = $state(false);
  let laeuft = $state(false);

  function materialDer(id: string, tage: Set<string>) {
    return d.material.filter((m) => m.kursId === kurs.id && m.art === 'datei' && m.datei && (mitLoesung || !m.loesung)
      && ((m.ort === 'reihe' && m.reiheId === id) || (m.ort === 'stunde' && m.datum && tage.has(m.datum))));
  }
  const auswahl = $derived(reihen.filter((r) => wahl[r.id]));
  const anzahlMaterial = $derived(mitMaterial ? auswahl.reduce((a, r) => a + materialDer(r.id, new Set(gehalten(r.id).map((b) => b.datum))).length, 0) : 0);

  async function exportieren() {
    laeuft = true;
    try {
      const ex: ExportReihe[] = auswahl.map((r) => {
        const bl = gehalten(r.id).filter((b, i, l) => l.findIndex((x) => x.datum === b.datum) === i); // ein Eintrag je Tag
        return {
          reihe: r,
          bloecke: bl.map((b) => {
            const e = kurs.lernstoff[b.datum];
            const tag = gehalten(r.id).filter((x) => x.datum === b.datum);
            return { datum: b.datum, bloecke: tag.length, einheiten: tag.reduce((a, x) => a + x.einheiten, 0), thema: e?.text ?? '', methoden: (e?.methoden ?? []).map(methodeName), ablauf: e?.ablauf };
          }),
          kann: (kurs.kannListen ?? []).find((k) => k.reiheId === r.id),
          material: mitMaterial ? materialDer(r.id, new Set(bl.map((b) => b.datum))) : []
        };
      });
      const { json, dateien } = lernfeldExport({ titel: titel.trim() || 'Lernfeld', kuerzel: kuerzel.trim(), vorlage: kurs.lernfeldVorlage, reihen: ex, uuid: () => crypto.randomUUID() });
      const inhalte: [number, Uint8Array][] = [];
      let fehlt = 0;
      for (const x of dateien) {
        try { inhalte.push([x.id, new Uint8Array(await (await dateiHolen(x.material.datei!.id, x.material.datei!.typ)).arrayBuffer())]); }
        catch { fehlt++; }
      }
      const zip = exportZip(json, inhalte);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([zip as BlobPart], { type: 'application/zip' }));
      a.download = `Export vom Fach ${titel.trim() || 'Lernfeld'}.zip`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      zeige(`Lernfeld gespeichert: ${ex.length} Sequenzen${inhalte.length ? `, ${inhalte.length} Dateien` : ''}${fehlt ? ` (${fehlt} Dateien nicht auf diesem Gerät)` : ''}`);
      onschliessen();
    } catch (e) {
      zeige((e as Error).message);
    } finally {
      laeuft = false;
    }
  }
</script>

<div class="hintergrund" role="presentation" onclick={(e) => e.target === e.currentTarget && !laeuft && onschliessen()}>
  <div class="schweben dialog breit" role="dialog" aria-modal="true" aria-label="Als Lernfeld exportieren">
    <div class="zeile"><h2 class="raum">Als Lernfeld für IServ exportieren</h2><button class="knopf leise mini" onclick={onschliessen} aria-label="Schließen">×</button></div>
    <p class="klein leise">Aus dem, was wirklich gelaufen ist: echte Stundenzahl, Themen, Ablauf und Methoden je Block, Kann-Listen als Kompetenzen. Die Datei lässt sich im Curriculum-Modul von IServ importieren.</p>
    <div class="zeile wrap">
      <label class="feld raum"><span>Titel des Lernfelds</span><input class="eingabe" bind:value={titel} /></label>
      <label class="feld"><span>Kürzel</span><input class="eingabe kurz" bind:value={kuerzel} placeholder="z. B. MPR" /></label>
    </div>
    <div class="liste">
      {#each reihen as r (r.id)}
        {@const n = gehalten(r.id).length}
        <label class="z">
          <input type="checkbox" bind:checked={wahl[r.id]} />
          <span class="raum"><b>{r.titel || 'Reihe ohne Titel'}</b> <span class="klein leise">{n ? `${n} von ${r.bloecke} Blöcken gehalten` : 'noch nicht gehalten, geht als Plan mit'}{r.herkunft ? ' · aus dem Curriculum' : ''}</span></span>
        </label>
      {/each}
      {#if !reihen.length}<p class="klein leise">Noch keine Reihen in der Planung.</p>{/if}
    </div>
    <label class="zeile klein"><input type="checkbox" bind:checked={mitMaterial} /> Material aus der Dateiablage mitgeben{mitMaterial ? ` (${anzahlMaterial})` : ''}</label>
    {#if mitMaterial}<label class="zeile klein"><input type="checkbox" bind:checked={mitLoesung} /> auch Lösungen und Erwartungshorizonte</label>{/if}
    <p class="klein leise">Nicht im Export: Schüler, Noten, Anwesenheit und deine Notizen „Wo wir stehengeblieben sind“. Bitte vor dem Hochladen in IServ einmal in die Themen schauen, ob dort Namen stehen.</p>
    <div class="fuss"><button class="knopf leise" onclick={onschliessen} disabled={laeuft}>Abbrechen</button><button class="knopf haupt" onclick={exportieren} disabled={laeuft || !auswahl.length}>{laeuft ? 'Packe …' : `${auswahl.length} Sequenzen exportieren`}</button></div>
  </div>
</div>

<style>
  .breit { width: min(720px, 100%); display: flex; flex-direction: column; gap: 10px; }
  p { margin: 0; }
  .kurz { width: 110px; }
  .z { display: flex; gap: 10px; align-items: center; padding: 8px 0; border-top: 1px solid var(--leo-linie-fein); }
  .mini { min-height: 32px; min-width: 32px; padding: 0 8px; }
  .fuss { display: flex; justify-content: flex-end; gap: 8px; }
</style>
