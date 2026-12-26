<script lang="ts">
  // Aktivitäten als Datei teilen (E242): Dialog zum Herunterladen und zum Öffnen einer Datei.
  // Die ganze Prüfung steht in $lib/teilen (E241). Dieser Dialog ändert nichts, bis „In meine Sammlung übernehmen“ gedrückt wird.
  // Natives <dialog>: Fokus bleibt im Dialog, Escape schließt, danach springt der Fokus zurück zum Auslöser.
  import { onMount, untrack } from 'svelte';
  import { exportieren, lesen, uebernehmen, MAX_DATEI_BYTES, type Vorschau, type Aktivitaet } from '$lib/teilen';
  import { rundeKurz } from '$lib/wettkampf';
  import type { MitRunde } from '$lib/typen';

  type Props =
    | { modus: 'export'; runden: MitRunde[]; start: string[]; zu: () => void }
    | { modus: 'import'; runden: MitRunde[]; zu: () => void; fertig: (neu: MitRunde[]) => void; neueId: () => string };
  let p: Props = $props();

  let dlg: HTMLDialogElement;
  onMount(() => {
    const vorher = document.activeElement as HTMLElement | null; // Fokus kehrt nach dem Schließen zum Auslöser zurück
    dlg.showModal();
    return () => { setTimeout(() => { if (vorher?.isConnected) vorher.focus(); }, 0); };
  });

  // ───── Teilen ─────
  let gewaehlt = $state<string[]>(untrack(() => (p.modus === 'export' ? [...p.start] : [])));
  let mehr = $state(false);
  const auswahl = $derived(p.runden.filter((r) => gewaehlt.includes(r.id)));
  const ergebnis = $derived(p.modus === 'export' && auswahl.length ? exportieren(auswahl) : null);
  let geladen = $state<string | null>(null);
  const kb = (b: number) => (b < 1024 * 100 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1048576).toFixed(1).replace('.', ',')} MB`);
  function herunterladen() {
    if (!ergebnis?.ok) return;
    const blob = new Blob([ergebnis.text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = ergebnis.name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    geladen = ergebnis.name;
  }
  function umschalten(id: string) { gewaehlt = gewaehlt.includes(id) ? gewaehlt.filter((x) => x !== id) : [...gewaehlt, id]; geladen = null; }

  // ───── Öffnen ─────
  let lesefehler = $state<string[]>([]);
  let dateiName = $state('');
  let akt = $state.raw<Aktivitaet[]>([]); // raw: structuredClone verträgt keinen Proxy
  let vorschau = $state.raw<Vorschau[]>([]);
  let nimm = $state<number[]>([]);
  let ignorierteOffen = $state(false);
  let wirdGelesen = $state(false);
  let ziehen = $state(false);
  async function datei(f: File | undefined) {
    lesefehler = []; akt = []; vorschau = []; nimm = []; dateiName = f?.name ?? '';
    if (!f) return;
    if (f.size > MAX_DATEI_BYTES) { lesefehler = [`Die Datei ist zu groß (höchstens ${MAX_DATEI_BYTES / 1048576} MB).`]; return; }
    wirdGelesen = true;
    try {
      const l = lesen(await f.text(), p.runden);
      if (l.ok) { akt = l.aktivitaeten; vorschau = l.vorschau; nimm = l.vorschau.map((_, i) => i); }
      else lesefehler = l.fehler;
    } catch { lesefehler = ['Die Datei konnte nicht gelesen werden.']; }
    wirdGelesen = false;
  }
  function uebernehmenJetzt() {
    if (p.modus !== 'import' || !nimm.length) return;
    const { neu } = uebernehmen(p.runden, akt, nimm, new Date().toISOString(), p.neueId);
    p.fertig(neu);
  }
  const ignoriertGesamt = $derived(vorschau.reduce((s, v) => s + v.ignoriert.length, 0));
  function umNimm(i: number) { nimm = nimm.includes(i) ? nimm.filter((x) => x !== i) : [...nimm, i].sort((a, b) => a - b); }
  const NICHT = ['Rundencodes, Links und Zugangsdaten', 'Namen, Klassen und Gruppen', 'Noten, Antworten und Galerie-Abgaben', 'Wann und wo die Aktivität gelaufen ist', 'Zeitstempel und Arbeitsstände aus Projekten'];
</script>

<dialog bind:this={dlg} class="schweben teilen" aria-labelledby="teilen-titel" oncancel={(e) => { e.preventDefault(); p.zu(); }} data-test="teilen-dialog" data-modus={p.modus}>
  {#if p.modus === 'export'}
    <h2 id="teilen-titel">Als Datei teilen</h2>
    <p class="klein leise">Du bekommst eine Datei, die du selbst per Mail, IServ oder Stick an eine Kollegin schickst. Es wird nichts hochgeladen.</p>

    <ul class="liste" aria-label="Diese Aktivitäten kommen in die Datei">
      {#each p.runden.filter((r) => mehr || gewaehlt.includes(r.id)) as r (r.id)}
        <li>
          <label class="wahl">
            <input type="checkbox" checked={gewaehlt.includes(r.id)} onchange={() => umschalten(r.id)} disabled={gewaehlt.length === 1 && gewaehlt[0] === r.id} />
            <span class="txt"><b class="titel">{r.titel}</b><span class="klein leise">{rundeKurz(r)}</span></span>
          </label>
        </li>
      {/each}
    </ul>
    {#if p.runden.length > 1}
      <button type="button" class="link klein" aria-expanded={mehr} onclick={() => (mehr = !mehr)}>{mehr ? 'Weniger anzeigen' : 'Weitere Aktivitäten in dieselbe Datei legen'}</button>
    {/if}

    {#if ergebnis?.ok}
      <section class="kasten" aria-label="Umfang">
        <h3>Umfang</h3>
        <p><b>{ergebnis.umfang.aktivitaeten}</b> Aktivität{ergebnis.umfang.aktivitaeten === 1 ? '' : 'en'} · <b>{ergebnis.umfang.einheiten}</b> Fragen und Aufgaben{ergebnis.umfang.bilder ? ` · ${ergebnis.umfang.bilder} Bild${ergebnis.umfang.bilder === 1 ? '' : 'er'}` : ''} · {kb(ergebnis.umfang.bytes)}</p>
        <p class:warn={ergebnis.umfang.loesungen}>{ergebnis.umfang.loesungen ? 'Die Datei enthält die richtigen Antworten und Musterlösungen. Gib sie nur an Kolleginnen und Kollegen weiter, nicht an Klassen.' : 'Die Datei enthält keine Lösungen.'}</p>
      </section>
      <section class="kasten" aria-label="Nicht in der Datei">
        <h3>Nicht in der Datei</h3>
        <ul class="punkte klein">{#each NICHT as n}<li>{n}</li>{/each}</ul>
        {#if ergebnis.ausgelassen.length}
          <details>
            <summary class="klein">In deiner Auswahl weggelassen ({ergebnis.ausgelassen.length})</summary>
            <ul class="punkte klein">{#each [...new Set(ergebnis.ausgelassen.map((a) => a.aktivitaet))] as t}<li><b class="titel">{t}</b>: {ergebnis.ausgelassen.filter((a) => a.aktivitaet === t).map((a) => a.was).join('; ')}</li>{/each}</ul>
          </details>
        {/if}
      </section>
      <p class="hinweis" data-test="rechte-hinweis"><b>Bitte prüfen:</b> Selbst geschriebene Texte und eigene Bilder dürfen keine Namen von Schülerinnen und Schülern oder anderen Personen enthalten, und du brauchst die Nutzungsrechte für alles, was du weitergibst.</p>
    {:else if ergebnis}
      <div class="fehler" role="alert"><b>Das lässt sich nicht teilen:</b><ul>{#each ergebnis.fehler as f}<li>{f}</li>{/each}</ul></div>
    {/if}
    {#if geladen}<p class="ok" role="status">Heruntergeladen als <b class="datei">{geladen}</b>. Schicke die Datei jetzt selbst an deine Kollegin. Sie öffnet sie in L.E.O. unter „Aus Datei importieren“.</p>{/if}

    <div class="knoepfe">
      <button type="button" class="knopf haupt" onclick={herunterladen} disabled={!ergebnis?.ok}>Datei herunterladen</button>
      <button type="button" class="knopf leise" onclick={p.zu}>{geladen ? 'Fertig' : 'Abbrechen'}</button>
    </div>
  {:else}
    <h2 id="teilen-titel">Aus Datei importieren</h2>
    <p class="klein leise">Öffne eine Datei, die dir eine Kollegin geschickt hat. Du siehst zuerst eine Vorschau, erst danach wird etwas in deine Sammlung gelegt.</p>

    {#if !vorschau.length}
      <label class="ablage" class:ziehen role="presentation"
        ondragover={(e) => { e.preventDefault(); ziehen = true; }} ondragleave={() => (ziehen = false)}
        ondrop={(e) => { e.preventDefault(); ziehen = false; datei(e.dataTransfer?.files?.[0]); }}>
        <span><b>Datei auswählen</b> oder hierher ziehen</span>
        <span class="klein leise">Endung .json, höchstens {MAX_DATEI_BYTES / 1048576} MB</span>
        <input type="file" accept=".json,application/json" onchange={(e) => datei(e.currentTarget.files?.[0])} data-test="teilen-datei" />
      </label>
      {#if wirdGelesen}<p class="klein leise" role="status">Datei wird geprüft …</p>{/if}
      {#if lesefehler.length}
        <div class="fehler" role="alert"><b>{dateiName ? `„${dateiName}“ ` : ''}lässt sich nicht öffnen.</b> Es wurde nichts geändert.<ul>{#each lesefehler as f}<li>{f}</li>{/each}</ul></div>
      {/if}
    {:else}
      <p class="klein"><b class="datei">{dateiName}</b> · {vorschau.length} Aktivität{vorschau.length === 1 ? '' : 'en'}</p>
      <ul class="liste" aria-label="Vorschau">
        {#each vorschau as v, i (v.nr)}
          <li>
            <label class="wahl">
              <input type="checkbox" checked={nimm.includes(i)} onchange={() => umNimm(i)} />
              <span class="txt">
                <b class="titel">{v.titel}</b>
                <span class="klein leise">{v.formatName} · {v.anzahl}{v.fach ? ` · ${v.fach}` : ''}{v.bilder ? ` · ${v.bilder} Bild${v.bilder === 1 ? '' : 'er'}` : ''}</span>
                {#if v.loesungen}<span class="klein leise">mit Lösungen</span>{/if}
                {#if v.konflikt === 'gleich'}<span class="klein konflikt">Diese Aktivität ist schon in deiner Sammlung. Du bekommst eine zweite Kopie.</span>
                {:else if v.konflikt === 'titel'}<span class="klein konflikt">Ein Titel gleichen Namens ist schon da. Die Kopie bekommt eine Nummer.</span>{/if}
              </span>
            </label>
          </li>
        {/each}
      </ul>
      {#if ignoriertGesamt}
        <button type="button" class="link klein" aria-expanded={ignorierteOffen} onclick={() => (ignorierteOffen = !ignorierteOffen)}>{ignoriertGesamt} Angabe{ignoriertGesamt === 1 ? '' : 'n'} aus der Datei {ignoriertGesamt === 1 ? 'wird' : 'werden'} nicht übernommen</button>
        {#if ignorierteOffen}<ul class="punkte klein">{#each vorschau as v}{#each v.ignoriert as t}<li>{t}</li>{/each}{/each}</ul>{/if}
      {/if}
      <p class="klein leise">Die Kopie gehört dir und lässt sich frei bearbeiten. Nichts wird überschrieben.</p>
    {/if}

    <div class="knoepfe">
      {#if vorschau.length}
        <button type="button" class="knopf haupt" onclick={uebernehmenJetzt} disabled={!nimm.length} data-test="teilen-uebernehmen">In meine Sammlung übernehmen{nimm.length > 1 ? ` (${nimm.length})` : ''}</button>
        <button type="button" class="knopf leise" onclick={() => datei(undefined)}>Andere Datei</button>
      {/if}
      <button type="button" class="knopf leise" onclick={p.zu}>Abbrechen</button>
    </div>
  {/if}
</dialog>

<style>
  .teilen { width: min(620px, calc(100vw - 24px)); max-height: calc(100dvh / var(--lz, 1) - 24px); overflow: auto; padding: 22px 24px; color: var(--leo-tinte); }
  .teilen::backdrop { background: rgba(29, 33, 37, .35); }
  h2 { margin: 0 0 6px; font-size: 20px; }
  h3 { margin: 0 0 6px; font-size: 15px; }
  p { margin: 0 0 8px; }
  .liste { list-style: none; margin: 12px 0 4px; padding: 0; display: flex; flex-direction: column; gap: 6px; }
  .wahl { display: flex; gap: 12px; align-items: flex-start; padding: 10px 12px; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-l); background: var(--leo-karte); cursor: pointer; min-height: 44px; }
  .wahl:has(input:focus-visible) { outline: 2px solid var(--leo-akzent); outline-offset: 2px; }
  .wahl input { flex: none; width: 20px; height: 20px; margin-top: 2px; accent-color: var(--leo-akzent); }
  .txt { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .titel, .datei { overflow-wrap: anywhere; }
  .kasten { margin-top: 14px; padding: 12px 14px; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-l); background: var(--leo-flaeche-leise); }
  .warn { color: var(--leo-tinte); font-weight: 600; }
  .punkte { margin: 0 0 4px; padding-left: 20px; }
  .hinweis { margin-top: 14px; padding: 10px 14px; border-left: 4px solid var(--leo-stern); background: var(--leo-stern-hell); border-radius: var(--leo-r-m); }
  .fehler { margin-top: 14px; padding: 10px 14px; border: 1px solid var(--leo-warn, var(--leo-linie)); border-left: 4px solid var(--leo-warn, var(--leo-stern)); border-radius: var(--leo-r-m); background: var(--leo-karte); }
  .fehler ul { margin: 6px 0 0; padding-left: 20px; }
  .ok { margin-top: 12px; padding: 10px 14px; border-radius: var(--leo-r-m); background: var(--leo-akzent-hell); }
  .konflikt { color: var(--leo-stern-text, var(--leo-tinte)); font-weight: 600; }
  .knoepfe { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 18px; }
  .link { background: none; border: 0; padding: 4px 0; color: var(--leo-akzent); font-weight: 600; min-height: 32px; cursor: pointer; text-align: left; }
  .ablage { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 28px 16px; margin-top: 14px; border: 2px dashed var(--leo-linie); border-radius: var(--leo-r-l); cursor: pointer; text-align: center; position: relative; background: var(--leo-flaeche-leise); }
  .ablage.ziehen, .ablage:hover { border-color: var(--leo-akzent); background: var(--leo-akzent-hell); }
  .ablage:has(input:focus-visible) { outline: 2px solid var(--leo-akzent); outline-offset: 2px; }
  .ablage input { position: absolute; inset: 0; opacity: 0; cursor: pointer; width: 100%; height: 100%; }
  @media (max-width: 720px) { .teilen { padding: 16px; } }
</style>
