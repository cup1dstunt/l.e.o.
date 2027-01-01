<script lang="ts">
  import Seitenkopf from '$lib/ui/Seitenkopf.svelte';
  import RasterImport from '$lib/ui/RasterImport.svelte';
  // Mündliche Leistungen einrichten (E110): eigene Textbausteine mit Kriterium, eigene Kriterienraster je Fach.
  import { app, speichern, zeige, neueId } from '$lib/speicher.svelte';
  import { BAUSTEINE, STUFEN, bausteineVon } from '$lib/bausteine';
  import { VORLAGEN, alleRaster, rasterKopie, MAX_KRITERIEN } from '$lib/raster';
  import { projektRasterAlle, MEDIAN_VORLAGEN } from '$lib/projekt';
  import type { Raster, RasterKriterium, Stufe } from '$lib/typen';

  const d = app.d!;

  // ---------- Bausteine ----------
  const liste = $derived(bausteineVon(d.einstellungen));
  const kriterienNamen = $derived([...new Set(alleRaster(d).flatMap((r) => r.bereiche.flatMap((b) => b.kriterien.map((k) => k.name))))].sort((a, b) => a.localeCompare(b, 'de')));
  /** Beim ersten Ändern den Startsatz übernehmen, damit eigene Bausteine gespeichert werden. */
  function eigene() {
    d.einstellungen.bausteine ??= BAUSTEINE.map((b) => ({ ...b }));
    return d.einstellungen.bausteine;
  }
  function aendern(i: number, feld: 'text' | 'stufe' | 'kriterium', wert: string) {
    const b = eigene()[i];
    if (feld === 'stufe') b.stufe = Number(wert) as Stufe;
    else if (feld === 'kriterium') { if (wert) b.kriterium = wert; else delete b.kriterium; }
    else b.text = wert;
    speichern();
  }
  let neuText = $state('');
  let neuStufe = $state<Stufe>(3);
  let neuKrit = $state('');
  function hinzu() {
    const t = neuText.trim();
    if (!t) return;
    if (liste.some((b) => b.text === t)) { zeige('Diesen Baustein gibt es schon'); return; }
    eigene().push({ text: t, stufe: neuStufe, ...(neuKrit ? { kriterium: neuKrit } : {}) });
    neuText = '';
    speichern();
  }
  function weg(i: number) {
    const l = eigene();
    const [alt] = l.splice(i, 1);
    speichern();
    zeige(`„${alt.text}“ entfernt`, () => { l.splice(i, 0, alt); speichern(); });
  }
  function startsatz() {
    const alt = d.einstellungen.bausteine;
    delete d.einstellungen.bausteine;
    speichern();
    zeige('Startsatz wiederhergestellt', () => { d.einstellungen.bausteine = alt; speichern(); });
  }

  // ---------- Raster ----------
  let offen = $state<string | null>(null);
  let importOffen = $state(false);
  let importe = $state<ReturnType<typeof RasterImport>>();
  function kopieren(r: Raster) {
    d.einstellungen.raster ??= [];
    const k = rasterKopie(r, neueId());
    d.einstellungen.raster.unshift(k);
    offen = k.id;
    speichern();
    zeige(`„${k.name}“ angelegt, jetzt anpassen`);
  }
  function rasterWeg(r: Raster) {
    const l = d.einstellungen.raster!;
    const i = l.indexOf(r);
    l.splice(i, 1);
    speichern();
    zeige(`„${r.name}“ gelöscht`, () => { l.splice(i, 0, r); speichern(); });
  }
  /** Ich-Sätze für den Schülerbogen (E127). Alle leer = Bogen zeigt die Lehrkrafttexte. */
  function ichText(k: RasterKriterium, i: number, wert: string) {
    const s: [string, string, string, string] = k.selbst ? [...k.selbst] : ['', '', '', ''];
    s[i] = wert;
    if (s.some((t) => t.trim())) k.selbst = s; else delete k.selbst;
    speichern();
  }
  const anzahl = (r: Raster) => r.bereiche.reduce((a, b) => a + b.kriterien.filter((k) => !k.optional).length, 0);
  function kriteriumHinzu(r: Raster, bi: number) {
    r.bereiche[bi].kriterien.push({ id: neueId(), name: 'Neues Kriterium', stufen: ['', '', '', ''] });
    speichern();
  }
  function bereichHinzu(r: Raster) {
    r.bereiche.push({ name: 'Neuer Bereich', gewicht: 1, kriterien: [] }); // gewicht nur aus Kompatibilität (E113)
    speichern();
  }
  const verwendet = (r: Raster) => r.art === 'projekt'
    ? d.kurse.filter((k) => k.projekte?.some((p) => p.rasterId === r.id)).map((k) => k.name)
    : d.kurse.filter((k) => k.muendlich?.rasterId === r.id).map((k) => k.name);
</script>

{#snippet rasterBlock(r: Raster)}
      {@const v = verwendet(r)}
      <div class="raster">
        <div class="zeile wrap">
          <button class="knopf leise kopf raum" aria-expanded={offen === r.id} onclick={() => (offen = offen === r.id ? null : r.id)}>
            {offen === r.id ? '▾' : '▸'} <b>{r.name}</b> <span class="klein leise">{r.fach || 'fachübergreifend'} · {anzahl(r)} Kriterien{r.vorlage ? ' · Vorlage' : ''}{v.length ? ` · in ${v.join(', ')}` : ''}</span>
          </button>
          <button class="knopf leise" onclick={() => kopieren(r)}>Kopieren</button>
          {#if !r.vorlage}<button class="knopf leise warn" onclick={() => rasterWeg(r)}>Löschen</button>{/if}
        </div>
        {#if offen === r.id}
          {#if r.vorlage}
            {#each r.bereiche as b}
              <h3>{b.name}</h3>
              {#if r.art === 'projekt'}<p class="klein leise">{b.einzeln ? 'je Person (Arbeitsweise)' : 'einmal für die Gruppe (Handlungsprodukt)'}</p>{/if}<ul class="klein">{#each b.kriterien as k}<li><b>{k.name}{k.optional ? ' (optional)' : ''}{(k.gewicht ?? 1) !== 1 ? ` ×${k.gewicht}` : ''}:</b> {k.stufen.join(' | ')}</li>{/each}</ul>
            {/each}
            <p class="klein leise">Vorlagen sind fest. Zum Ändern kopieren.</p>
          {:else}
            <div class="zeile wrap">
              <label class="feld raum"><span>Name</span><input bind:value={r.name} oninput={speichern} /></label>
              <label class="feld"><span>Fach (leer = fachübergreifend)</span><input bind:value={r.fach} oninput={speichern} /></label>
            </div>
            {#each r.bereiche as b, bi}
              <div class="bereich">
                <div class="zeile wrap">
                  <label class="feld raum"><span>Bereich</span><input bind:value={b.name} oninput={speichern} /></label>
                  {#if r.art === 'projekt'}<label class="klein opt"><input type="checkbox" checked={!!b.einzeln} onchange={(e) => { if ((e.currentTarget as HTMLInputElement).checked) b.einzeln = true; else delete b.einzeln; speichern(); }} /> je Person bewerten (Arbeitsweise)</label>{/if}
                  <button class="x" onclick={() => { r.bereiche.splice(bi, 1); speichern(); }} aria-label="Bereich entfernen">×</button>
                </div>
                {#each b.kriterien as k, ki (k.id)}
                  <div class="krit">
                    <div class="zeile"><input class="eingabe raum" bind:value={k.name} oninput={speichern} aria-label="Kriterium" />
                      <label class="feld gew"><span>Gewicht</span><input type="number" min="0" max="5" step="0.5" value={k.gewicht ?? 1} oninput={(e) => { k.gewicht = Number((e.currentTarget as HTMLInputElement).value) || 0; speichern(); }} /></label>
                      {#if r.art !== 'projekt'}<label class="klein opt"><input type="checkbox" checked={!!k.optional} onchange={(e) => { if ((e.currentTarget as HTMLInputElement).checked) k.optional = true; else delete k.optional; speichern(); }} /> optional (je Klasse zuschalten)</label>{/if}<button class="x" onclick={() => { b.kriterien.splice(ki, 1); speichern(); }} aria-label="Kriterium entfernen">×</button></div>
                    <div class="stufen">
                      {#each [4, 3, 2, 1] as st, i}
                        <label class="feld"><span>Stufe {st}</span><textarea rows="2" bind:value={k.stufen[i]} oninput={speichern}></textarea></label>
                      {/each}
                    </div>
                    {#if r.art !== 'projekt'}
                      <details class="ich">
                        <summary class="klein leise">Ich-Form für die Selbsteinschätzung{k.selbst?.some(Boolean) ? '' : ' (leer: Schüler sehen die Texte oben)'}</summary>
                        <div class="stufen">
                          {#each [4, 3, 2, 1] as st, i}
                            <label class="feld"><span>Stufe {st}, Ich-Form</span><textarea rows="2" value={k.selbst?.[i] ?? ''} oninput={(e) => ichText(k, i, (e.currentTarget as HTMLTextAreaElement).value)}></textarea></label>
                          {/each}
                        </div>
                      </details>
                    {/if}
                  </div>
                {/each}
                <button class="knopf leise" disabled={anzahl(r) >= MAX_KRITERIEN} onclick={() => kriteriumHinzu(r, bi)}>+ Kriterium</button>
              </div>
            {/each}
            <button class="knopf leise" onclick={() => bereichHinzu(r)}>+ Bereich</button>
            <p class="klein leise">Höchstens {MAX_KRITERIEN} feste Kriterien, damit eine Einschätzung etwa 10 Sekunden dauert. Optionale (z. B. Hausaufgaben) zählen nicht mit.</p>
          {/if}
        {/if}
      </div>
    {/snippet}

<svelte:head><title>Mündliche Leistungen einrichten</title></svelte:head>

<Seitenkopf titel={importOffen ? 'Raster übernehmen' : 'Mündliche Leistungen einrichten'} info="Textbausteine und Raster" zurueck={{ href: '/mehr#module', text: 'Mehr' }} />

<div class="seite" class:import={importOffen}>

  <RasterImport bind:this={importe} bind:offen={importOffen} />

  <!-- Aus Mehr › Darstellung hierher verlegt (Mehr-Menü 08.12.2026) -->
  <section class="karte">
    <label class="zeile schalter"><input type="checkbox" bind:checked={d.einstellungen.stundenendeHinweis} onchange={speichern} /> Am Ende der Stunde zeigen, wer noch keine mündliche Bewertung hat</label>
  </section>

  <section class="karte">
    <div class="zeile"><h2 class="raum">Textbausteine</h2>{#if d.einstellungen.bausteine}<button class="knopf leise" onclick={startsatz}>Startsatz wiederherstellen</button>{/if}</div>
    <p class="klein leise">Bausteine erscheinen in der Live-Stunde beim Smiley. Mit einem Kriterium stehen sie im Raster als Beleg beim passenden Kriterium. Umbenennen ändert alte Einträge nicht.</p>
    <table>
      <thead><tr><th>Text</th><th>Stufe</th><th>Kriterium</th><th></th></tr></thead>
      <tbody>
        {#each liste as b, i (i + b.text)}
          <tr>
            <td><input class="eingabe" value={b.text} onchange={(e) => aendern(i, 'text', (e.currentTarget as HTMLInputElement).value)} aria-label="Text" /></td>
            <td><select class="eingabe" value={String(b.stufe)} onchange={(e) => aendern(i, 'stufe', (e.currentTarget as HTMLSelectElement).value)} aria-label="Stufe">
              {#each STUFEN as st}<option value={String(st.stufe)}>{st.stufe} {st.name}</option>{/each}</select></td>
            <td><select class="eingabe" value={b.kriterium ?? ''} onchange={(e) => aendern(i, 'kriterium', (e.currentTarget as HTMLSelectElement).value)} aria-label="Kriterium">
              <option value="">keins</option>{#each kriterienNamen as k}<option value={k}>{k}</option>{/each}</select></td>
            <td><button class="x" onclick={() => weg(i)} aria-label="entfernen">×</button></td>
          </tr>
        {/each}
        <tr class="neu">
          <td><input class="eingabe" placeholder="Neuer Baustein" bind:value={neuText} onkeydown={(e) => e.key === 'Enter' && hinzu()} /></td>
          <td><select class="eingabe" bind:value={neuStufe} aria-label="Stufe">{#each STUFEN as st}<option value={st.stufe}>{st.stufe} {st.name}</option>{/each}</select></td>
          <td><select class="eingabe" bind:value={neuKrit} aria-label="Kriterium"><option value="">keins</option>{#each kriterienNamen as k}<option value={k}>{k}</option>{/each}</select></td>
          <td><button class="knopf" onclick={hinzu} disabled={!neuText.trim()}>+</button></td>
        </tr>
      </tbody>
    </table>
  </section>

  <section class="karte">
    <h2>Kriterienraster</h2>
    <div class="zeile wrap imp">
      <button class="knopf haupt" onclick={() => importe?.waehlen()}>Aus Word oder PDF übernehmen</button>
      <span class="klein leise">Die Datei bleibt auf diesem Gerät. Du prüfst alles vor dem Speichern.</span>
    </div>
    <p class="klein leise">Jedes Fach hat eigene Kriterien. Das Gewicht hier ist der Standard; je Klasse änderst du es im Reiter „Mündlich“ mit Klick auf „Vorschlag“. Vorlagen kopierst du und passt sie an; welches Raster eine Klasse nutzt, wählst du im Reiter „Mündlich“ der Klasse. Die Stufentexte beschreiben den Schüler aus Sicht der Lehrkraft. Für die Selbsteinschätzung hat jedes Kriterium eigene Sätze in Ich-Form (aufklappen unter den Stufen).</p>
    {#each alleRaster(d) as r (r.id)}{@render rasterBlock(r)}{/each}
    <p class="klein leise">Eingebaut: {VORLAGEN.map((r) => r.name).join(', ')}.</p>
  </section>

  <section class="karte" id="projektraster">
    <h2>Projektraster für die Gruppenarbeit</h2>
    <p class="klein leise">Damit bewertest du im Reiter „Gruppenarbeit“ Handlungsprodukt (einmal je Gruppe) und Arbeitsweise (je Person, mit der Beteiligung). Bereiche mit „je Person bewerten“ zählen zur Arbeitsweise, den Anteil legst du im Projekt fest. Vorlagen kopieren und anpassen; welches Raster ein Projekt nutzt, wählst du im Projekt.</p>
    {#each projektRasterAlle(d).filter((r) => !(r.vorlage && r.herkunft)) as r (r.id)}{@render rasterBlock(r)}{/each}
    <details class="median">
      <summary><b>Weitere Vorlagen nach MEDIAN</b> <span class="klein leise">{MEDIAN_VORLAGEN.map((r) => r.name).join(', ')}</span></summary>
      <p class="klein leise">Angelehnt an die Bewertungsmatrizen im MEDIAN-Methodenhandbuch, auf höchstens 5 Kriterien mit 4 Stufen verdichtet. Nur Anregung: zum Anpassen kopieren. Bereiche „je Person“ bewertest du für jedes Mitglied einzeln; bei „Präsentation mit Beobachtern“ ist das alles, die Gruppe kann dann auch aus einer Person bestehen.</p>
      {#each MEDIAN_VORLAGEN as r (r.id)}{@render rasterBlock(r)}{/each}
    </details>
  </section>
</div>

<style>
  .imp { margin: 10px 0; }
  /* Beim Prüfen eines übernommenen Rasters steht nur der Entwurf auf der Seite */
  .seite.import > section { display: none; }
  .median { border-top: 1px solid var(--leo-linie-fein); padding-top: 10px; }
  .median summary { cursor: pointer; min-height: 40px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .seite { padding: 24px 32px; max-width: 980px; display: flex; flex-direction: column; gap: 16px; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; font-size: var(--leo-text-s); color: var(--leo-leise); font-weight: 600; padding: 6px 4px; }
  td { padding: 4px; vertical-align: middle; }
  td:first-child { width: 45%; }
  td .eingabe { width: 100%; box-sizing: border-box; }
  td select.eingabe { min-height: 40px; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-m); background: var(--leo-karte); padding: 0 8px; font: inherit; color: inherit; }
  .x { border: 0; background: none; font-size: 20px; color: var(--leo-leise); cursor: pointer; min-width: 36px; min-height: 36px; }
  .raster { border-top: 1px solid var(--leo-linie-fein); padding: 10px 0; }
  .kopf { justify-content: flex-start; text-align: left; gap: 6px; }
  .wrap { flex-wrap: wrap; align-items: flex-end; }
  .bereich { border-left: 3px solid var(--leo-akzent-hell); padding: 8px 0 8px 12px; margin: 10px 0; display: flex; flex-direction: column; gap: 8px; }
  .gew input { width: 80px; }
  .krit { background: var(--leo-flaeche-leise); border-radius: var(--leo-r-m); padding: 8px; display: flex; flex-direction: column; gap: 6px; }
  .stufen { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
  .ich summary { cursor: pointer; padding: 4px 0; }
  .ich .stufen { margin-top: 6px; }
  h3 { font-size: var(--leo-text-s); color: var(--leo-leise); margin: 10px 0 4px; }
  ul { margin: 0; padding-left: 18px; line-height: 1.5; }
  .opt { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; color: var(--leo-leise); }
  .warn { color: var(--leo-warnung); }
  @media (max-width: 720px) { .seite { padding: 16px; } .stufen { grid-template-columns: 1fr 1fr; } td:first-child { width: auto; } }
  .schalter { gap: var(--leo-a2); align-items: center; }
  .schalter input { width: 20px; height: 20px; accent-color: var(--leo-akzent); }
</style>
