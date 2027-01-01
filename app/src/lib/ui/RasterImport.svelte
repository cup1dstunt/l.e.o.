<script lang="ts">
  // Raster aus Word/PDF (FB7d, E328): Knopf, Datei im Gerät lesen, Entwurf prüfen. Gespeichert wird erst auf Knopfdruck.
  import { app, speichern, zeige, neueId } from '$lib/speicher.svelte';
  import { MAX_KRITERIEN } from '$lib/raster';
  import { tabellenAusDocx, tabelleAusPositionen, entwurfAusTabellen, type EntwurfKriterium, type Tabelle } from '$lib/rasterimport';

  let { offen = $bindable(false) }: { offen?: boolean } = $props();
  const d = app.d!;
  let feld = $state<HTMLInputElement>();
  let datei = $state('');
  let name = $state('');
  let kriterien = $state<EntwurfKriterium[]>([]);
  let stufenZahl = $state(0);
  let hinweise = $state<string[]>([]);
  export function waehlen() { feld?.click(); }

  async function tabellenAusPdf(b: Uint8Array): Promise<Tabelle[]> {
    const [m, w] = await Promise.all([import('pdfjs-dist/legacy/build/pdf.mjs'), import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')]);
    m.GlobalWorkerOptions.workerSrc = w.default;
    const doc = await m.getDocument({ data: b }).promise;
    const tabellen: Tabelle[] = [];
    for (let n = 1; n <= Math.min(doc.numPages, 5); n++) {
      const inhalt = await (await doc.getPage(n)).getTextContent();
      tabellen.push(tabelleAusPositionen(inhalt.items.flatMap((x) => ('str' in x ? [{ x: x.transform[4], y: x.transform[5], breite: x.width, hoehe: x.height, text: x.str }] : []))));
    }
    await doc.loadingTask.destroy();
    return tabellen;
  }

  async function lesen() {
    const f = feld?.files?.[0];
    if (!f) return;
    try {
      if (f.size > 10 * 1024 * 1024) throw new Error('Die Datei ist größer als 10 MB.');
      const b = new Uint8Array(await f.arrayBuffer());
      const pdf = /\.pdf$/i.test(f.name) || new TextDecoder().decode(b.subarray(0, 4)) === '%PDF';
      const e = entwurfAusTabellen(pdf ? await tabellenAusPdf(b) : await tabellenAusDocx(b));
      datei = f.name;
      name = f.name.replace(/\.(docx|pdf)$/i, '').replace(/_+/g, ' ');
      kriterien = e.kriterien;
      stufenZahl = e.stufenZahl;
      hinweise = pdf ? [...e.hinweise, 'Aus einem PDF ist die Aufteilung geschätzt. Bitte jede Zelle prüfen.'] : e.hinweise;
      offen = true;
    } catch (e) {
      zeige((e as Error).message);
    } finally {
      if (feld) feld.value = '';
    }
  }

  function sichern() {
    if (!name.trim() || !kriterien.length || kriterien.length > MAX_KRITERIEN) return;
    (d.einstellungen.raster ??= []).unshift({
      id: neueId(), name: name.trim(), fach: '',
      bereiche: [{ name: 'Kriterien', gewicht: 1, kriterien: kriterien.map((k) => ({
        id: neueId(), name: k.name.trim() || 'Kriterium', stufen: [...k.stufen] as [string, string, string, string], ...(k.gewicht !== 1 ? { gewicht: k.gewicht } : {})
      })) }]
    });
    speichern();
    zeige(`„${name.trim()}“ gespeichert. Wähle es im Reiter „Mündlich“ der Klasse.`);
    offen = false;
  }
</script>

<input bind:this={feld} type="file" accept=".docx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden onchange={lesen} />

{#if offen}
  <section class="karte">
    <div class="zeile wrap">
      <div class="raum"><b>{datei}</b><div class="klein leise">Tabelle erkannt: {kriterien.length} Kriterien, {stufenZahl} Stufen. Bitte prüfen und ändern.</div></div>
      <button class="knopf leise" onclick={() => feld?.click()}>Andere Datei</button>
      <button class="knopf leise" onclick={() => (offen = false)}>Verwerfen</button>
      <button class="knopf haupt" disabled={!name.trim() || !kriterien.length || kriterien.length > MAX_KRITERIEN} onclick={sichern}>Als neues Raster speichern</button>
    </div>
    <label class="feld"><span>Name des Rasters</span><input bind:value={name} /></label>
    {#each hinweise as h}<p class="klein warnung">{h}</p>{/each}
    {#if kriterien.length > MAX_KRITERIEN}<p class="klein warnung" role="alert">Ein Raster hat höchstens {MAX_KRITERIEN} Kriterien. Entferne {kriterien.length - MAX_KRITERIEN}.</p>{/if}
  </section>
  {#each kriterien as k, i (i)}
    <section class="karte">
      <div class="zeile">
        <input class="eingabe raum" bind:value={k.name} aria-label="Kriterium" />
        <label class="klein">Gewicht <input class="eingabe gew" type="number" min="0" step="0.5" value={k.gewicht} oninput={(e) => { k.gewicht = Number(e.currentTarget.value) || 0; delete k.gewichtFehlt; }} /></label>
        <button class="x" onclick={() => kriterien.splice(i, 1)} aria-label="Kriterium entfernen">×</button>
      </div>
      <div class="stufen">
        {#each [4, 3, 2, 1] as st, s}
          <label class="klein leise">Stufe {st}<textarea class="eingabe" rows="3" bind:value={k.stufen[s]}></textarea></label>
        {/each}
      </div>
      {#if k.gewichtFehlt}<p class="klein warnung">Gewicht stand nicht in der Datei, bitte prüfen.</p>{/if}
    </section>
  {/each}
{/if}

<style>
  .warnung { color: var(--leo-warnung); }
  .gew { width: 5em; }
  .stufen { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 8px; margin-top: 8px; }
  .stufen textarea { width: 100%; }
</style>
