<script lang="ts">
  // Vorschau und Browserdruck der Methodenkarten. Liest nur eine Kopie der Planung und schreibt nie zurück:
  // Schließen oder Escape verändert nichts. Gedruckt wird nur nach „Drucken“, nie automatisch.
  import { onMount, mount, unmount } from 'svelte';
  import KartenKarte from './KartenKarte.svelte';
  import KartenBogen from './KartenBogen.svelte';
  import type { MethodenPlan } from '$lib/typen';
  import { methodeName } from '$lib/planungshilfe';
  import { istBlatt, kartenAuswahl, kartenFuerDruck, type Karte, type KartenMethode } from '$lib/methodenkarten';

  let { methode, plan, zu }: { methode: KartenMethode; plan: Partial<MethodenPlan>; zu: () => void } = $props();
  let dlg: HTMLDialogElement;
  const blatt = $derived(istBlatt(methode));
  const ergebnis = $derived(kartenAuswahl(methode, plan));
  let abgewaehlt = $state<string[]>([]);
  let grossWahl = $state(false);
  const gross = $derived(grossWahl || blatt);
  let saetze = $state(1);
  const gewaehlt = $derived(ergebnis.karten.map((k) => k.id).filter((id) => !abgewaehlt.includes(id)));
  const druck = $derived(kartenFuerDruck(ergebnis.karten, gewaehlt, saetze));
  const wort = $derived(({ stationen: 'Stationen', gruppenpuzzle: 'Expertenthemen', rollen: 'Rollen', partnerinterview: 'Fragen', grafiz: 'Blätter', placemat: 'Blätter', operatoren: 'Blätter', klausurreflexion: 'Blätter' } as Record<string, string>)[methode] ?? 'Begriffe');

  function umschalten(id: string) { abgewaehlt = abgewaehlt.includes(id) ? abgewaehlt.filter((x) => x !== id) : [...abgewaehlt, id]; }
  function drucken() { if (druck.length) window.print(); }

  onMount(() => {
    // Escape gehört dem Dialog, auch nach dem Druckfenster (dann hat nichts mehr den Fokus): Das umgebende Stundenblatt bleibt offen.
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); zu(); } };
    // Der Druckbogen hängt direkt am body, damit der Ausdruck alles andere ausblenden kann.
    const bogen = mount(KartenBogen, { target: document.body, props: { get karten() { return druck; }, get gross() { return gross; } } });
    document.body.classList.add('kartendruck');
    const opener = document.activeElement as HTMLElement | null;
    window.addEventListener('keydown', esc, true);
    dlg.showModal();
    return () => {
      window.removeEventListener('keydown', esc, true);
      document.body.classList.remove('kartendruck');
      unmount(bogen);
      if (dlg.open) dlg.close();
      queueMicrotask(() => { if (opener?.isConnected) opener.focus(); }); // Fokus zurück zu „Karten drucken“
    };
  });
</script>



<dialog bind:this={dlg} class="schweben kdlg" aria-labelledby="kk-titel" oncancel={(e) => { e.preventDefault(); zu(); }} data-test="karten-dialog">
  <h2 id="kk-titel">{blatt ? 'Blatt drucken' : 'Karten drucken'} · {methodeName(methode)}</h2>
  <p class="klein leise">Die Karten entstehen aus deiner Planung. Es wird nichts gespeichert, übertragen oder automatisch gedruckt. Prüfe die Texte, bevor du druckst.</p>

  <div class="steuer">
    {#if !blatt}
    <fieldset class="darst"><legend>Darstellung</legend>
      <label><input type="radio" name="kk-darst" checked={!grossWahl} onchange={() => (grossWahl = false)} /> Kompakt (zwei Spalten)</label>
      <label><input type="radio" name="kk-darst" checked={grossWahl} onchange={() => (grossWahl = true)} /> Groß (eine Karte pro Zeile)</label>
    </fieldset>
    {/if}
    {#if methode === 'rollen' || methode === 'placemat'}
      <label class="satz">{methode === 'placemat' ? 'Blätter drucken' : 'Sätze drucken'}
        <input class="eingabe" type="number" min="1" max="10" bind:value={saetze} onchange={() => { saetze = Math.min(10, Math.max(1, Math.floor(Number(saetze)) || 1)); }} data-test="karten-saetze" />
      </label>
    {/if}
  </div>

  <fieldset class="auswahl"><legend>{wort} ({gewaehlt.length} von {ergebnis.karten.length} gewählt)</legend>
    <div class="alle">
      <button type="button" class="link" onclick={() => (abgewaehlt = [])}>Alle wählen</button>
      <button type="button" class="link" onclick={() => (abgewaehlt = ergebnis.karten.map((k) => k.id))}>Keine wählen</button>
    </div>
    {#each ergebnis.karten as k (k.id)}
      <label class="zeile"><input type="checkbox" checked={!abgewaehlt.includes(k.id)} onchange={() => umschalten(k.id)} /> <span>{k.kopf === 'Rolle' || k.kopf === 'Expertengruppe' || k.kopf === 'Begriff' || k.kopf === 'Frage' || k.kopf === 'Grafiz' || k.kopf === 'Placemat' || k.kopf === 'Operatoren' || k.kopf === 'Reflexion' ? '' : k.kopf + ' · '}{k.titel || (k.art === 'placemat' ? 'Placemat-Blatt' : k.art === 'klausurreflexion' ? 'Reflexionsbogen' : 'Leeres Blatt')}</span></label>
    {/each}
  </fieldset>

  {#each ergebnis.hinweise as h}<p class="hinweis" role="status">{h}</p>{/each}

  <section class="vorschau" class:gross aria-label="Vorschau der Karten" data-test="karten-vorschau">
    {#each druck as k (k.id)}<KartenKarte {k} groesse={gross} />{:else}<p class="leise">Keine Karte gewählt.</p>{/each}
  </section>

  <div class="knoepfe">
    <button type="button" class="knopf haupt" disabled={!druck.length} onclick={drucken} data-test="karten-drucken">Drucken ({druck.length} {druck.length === 1 ? 'Karte' : 'Karten'})</button>
    <button type="button" class="knopf" onclick={zu}>Schließen</button>
  </div>
  <p class="klein leise">Zum Speichern als PDF im Druckfenster deines Browsers „Als PDF speichern“ wählen. Format A4, Ränder: Standard.</p>
</dialog>


<style>
  .kdlg { width: min(960px, 96vw); max-height: 94vh; overflow: auto; padding: 18px; display: grid; gap: 12px; }
  h2 { margin: 0; font-size: 20px; }
  .steuer { display: flex; flex-wrap: wrap; gap: 16px; align-items: end; }
  fieldset { border: 1px solid var(--leo-linie-fein); border-radius: var(--leo-r-m); padding: 8px 12px; margin: 0; min-width: 0; }
  legend { font-weight: 600; font-size: 13px; padding: 0 4px; }
  .darst { display: flex; gap: 14px; flex-wrap: wrap; }
  .darst label, .zeile, .satz { display: flex; gap: 8px; align-items: center; min-height: 44px; cursor: pointer; }
  .satz { gap: 10px; } .satz input { width: 72px; }
  .auswahl { max-height: 200px; overflow: auto; }
  .zeile span { overflow-wrap: anywhere; }
  .alle { display: flex; gap: 14px; }
  .link { background: transparent; border: 0; color: var(--leo-akzent); font-weight: 600; min-height: 44px; cursor: pointer; padding: 0; }
  .hinweis { margin: 0; padding: 8px 10px; border-radius: var(--leo-r-m); background: var(--leo-flaeche-leise); }
  .vorschau { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; background: var(--leo-flaeche-leise); padding: 10px; border-radius: var(--leo-r-m); max-height: 46vh; overflow: auto; }
  .vorschau.gross { grid-template-columns: minmax(0, 1fr); }
  @media (max-width: 640px) { .vorschau { grid-template-columns: minmax(0, 1fr); } }
  .knoepfe { display: flex; gap: 10px; flex-wrap: wrap; }
</style>
