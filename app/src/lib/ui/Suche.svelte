<script lang="ts">
  // Suche mit Strg+K / ⌘K (E90): Schüler, Klassen, Seiten, Inhalte und Schnellaktionen.
  // Aufgabensuche (E232): Tätigkeiten stehen als Gruppe „Aufgaben“ oben. Braucht eine Aufgabe eine Klasse oder einen
  // Nachschreibefall, wählt man ihn in derselben Liste (Escape führt zurück zur Eingabe). Öffnen schreibt keine Daten.
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { untrack } from 'svelte';
  import { app, zeige } from '$lib/speicher.svelte';
  import { sichtschutz, sichtschutzUmschalten } from '$lib/sichtschutz.svelte';
  import { schnell } from '$lib/schnellnotiz.svelte';
  import { suchen, type SuchTreffer } from '$lib/suche';
  import { AUFGABEN, aufgabeZiel, klassenWahl, type Aufgabe } from '$lib/aufgaben';
  import { nachschreibLage } from '$lib/nachschreiben';
  import { heuteISO, name } from '$lib/hilfen';

  let { offen = $bindable() }: { offen: boolean } = $props();
  let q = $state('');
  let aktiv = $state(0);
  let feld = $state<HTMLInputElement>();
  let wahlFuer = $state<Aufgabe | null>(null); // Aufgabe wartet auf Klasse oder Fall
  $effect(() => { if (offen) { q = ''; aktiv = 0; wahlFuer = null; } });
  // Die Suche wechselt zwischen Texteingabe und Auswahl. Fokus direkt nach dem DOM-Wechsel setzen.
  $effect(() => { if (offen && feld) feld.focus(); });

  // Zuletzt genutzte Klassen: nur im Arbeitsspeicher dieser Sitzung, wird nicht gespeichert
  let zuletzt = $state<string[]>([]);
  const offeneKlasse = $derived.by(() => {
    const id = page.params?.id ?? page.url.searchParams.get('kurs') ?? '';
    return app.d?.kurse.find((k) => k.id === id && !k.archiviert)?.id ?? '';
  });
  $effect(() => { const id = offeneKlasse; if (id) untrack(() => { if (zuletzt[0] !== id) zuletzt = [id, ...zuletzt.filter((x) => x !== id)].slice(0, 5); }); });

  const treffer = $derived(app.d ? suchen(app.d, q, { sichtschutzAn: sichtschutz.an }) : []);
  type Wahl = { text: string; neben: string; href: string };
  const wahl = $derived.by((): Wahl[] => {
    const d = app.d;
    if (!wahlFuer || !d) return [];
    if (wahlFuer.kontext === 'fall') {
      return nachschreibLage(d).ohneTermin.map((f) => ({ text: name(f.schueler), neben: `${f.leistung.name} · ${f.kurs.klasse || f.kurs.name} · ${f.kurs.fach}`, href: `/nachschreiben?fall=${encodeURIComponent(f.key)}` }));
    }
    const a = wahlFuer;
    return klassenWahl(d.kurse, zuletzt).map((k) => ({ text: k.text, neben: k.neben, href: aufgabeZiel(a, d, k.id, heuteISO()) }));
  });
  const liste = $derived<(SuchTreffer | Wahl)[]>(wahlFuer ? wahl : treffer);

  function gehe(href: string) { offen = false; goto(href); }

  function ausfuehren(item: SuchTreffer) {
    if (item.aufgabe && app.d) {
      const a = AUFGABEN.find((x) => x.id === item.aufgabe!.id)!;
      if (a.kontext === 'klasse') {
        if (offeneKlasse) return gehe(aufgabeZiel(a, app.d, offeneKlasse, heuteISO()));
        if (!app.d.kurse.some((k) => !k.archiviert)) { gehe('/klassen'); zeige('Lege zuerst eine Klasse an.'); return; }
      }
      if (a.kontext === 'fall') {
        const faelle = nachschreibLage(app.d).ohneTermin;
        if (faelle.length === 0) {
          gehe('/nachschreiben');
          zeige('Gerade wartet niemand auf einen Nachschreibetermin. Ein Fall entsteht, wenn bei einer Klausur jemand fehlt.');
          return;
        }
        if (faelle.length === 1) return gehe(`/nachschreiben?fall=${encodeURIComponent(faelle[0].key)}`);
      }
      wahlFuer = a;
      aktiv = 0;
      return;
    }
    offen = false;
    if (item.aktion) {
      if (item.aktion.art === 'sichtschutz') {
        sichtschutzUmschalten();
      } else if (item.aktion.art === 'notiz') {
        schnell.text = item.aktion.text;
        schnell.offen = true;
      }
      return;
    }
    if (item.href) goto(item.href);
  }
  function waehlen(item: SuchTreffer | Wahl) {
    if (wahlFuer) gehe((item as Wahl).href);
    else ausfuehren(item as SuchTreffer);
  }
  function zurueck() { wahlFuer = null; aktiv = 0; }

  function taste(e: KeyboardEvent) {
    if (e.key === 'ArrowDown') { aktiv = Math.min(liste.length - 1, aktiv + 1); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { aktiv = Math.max(0, aktiv - 1); e.preventDefault(); }
    else if (e.key === 'Enter' && liste[aktiv]) { e.preventDefault(); waehlen(liste[aktiv]); }
    else if (e.key === 'Escape') { e.preventDefault(); if (wahlFuer) zurueck(); else offen = false; }
  }
  const gruppeVon = (x: SuchTreffer | Wahl) => ('gruppe' in x ? x.gruppe : undefined);
</script>

{#if offen}
  <div class="hintergrund oben" role="presentation" onclick={(e) => e.target === e.currentTarget && (offen = false)}>
    <div class="schweben suche" role="dialog" aria-label="Suche">
      {#if wahlFuer}
        <div class="wahlkopf">
          <button class="knopf" onclick={zurueck}>← Zurück</button>
          <b>{wahlFuer.text}</b><span class="leise klein">{wahlFuer.kontext === 'fall' ? 'Wer schreibt nach?' : 'Für welche Klasse?'}</span>
        </div>
        <input class="eingabe nurtaste" bind:this={feld} onkeydown={taste} readonly aria-label="Auswahl: Pfeiltasten wählen, Enter öffnet, Escape führt zurück" value={wahlFuer.kontext === 'fall' ? 'Fall wählen …' : 'Klasse wählen …'} />
      {:else}
        <input class="eingabe" bind:this={feld} bind:value={q} oninput={() => (aktiv = 0)} onkeydown={taste} placeholder="Schüler, Klasse, Stoff oder Tätigkeit wie „quiz erstellen“ …" />
      {/if}
      <ul>
        {#each liste as t, i}
          {#if i === 0 && gruppeVon(t)}<li class="gruppe klein leise">Aufgaben</li>{/if}
          {#if i > 0 && gruppeVon(liste[i - 1]) && !gruppeVon(t)}<li class="gruppe klein leise">Weitere Treffer</li>{/if}
          <li><button class:sensibel-mehr={!!wahlFuer || ('href' in t && t.href?.startsWith('/schueler/')) || ('sensibelMehr' in t && t.sensibelMehr)} class:aktiv={i === aktiv} data-test={gruppeVon(t) ? 'aufgabe' : wahlFuer ? 'wahl' : undefined} onmouseenter={() => (aktiv = i)} onclick={() => waehlen(t)}><b class:sensibel={'sensibel' in t && t.sensibel} class:sensibel-mehr={'sensibelMehr' in t && t.sensibelMehr}>{t.text}</b><span class="leise klein">{t.neben}</span></button></li>
        {/each}
        {#if liste.length === 0}<li class="leise klein leer">{wahlFuer ? 'Keine Auswahl möglich.' : 'Nichts gefunden.'}</li>{/if}
      </ul>
      <p class="klein leise"><kbd class="taste">↑</kbd> <kbd class="taste">↓</kbd> wählen · <kbd class="taste">Enter</kbd> öffnen · <kbd class="taste">Esc</kbd> {wahlFuer ? 'zurück' : 'schließen'} · Tipps: „quiz erstellen“, „notiz …“, „sichtschutz“</p>
    </div>
  </div>
{/if}

<style>
  .oben { place-items: start center; padding-top: 12vh; }
  .suche { width: min(560px, 100%); padding: 12px; }
  .suche > input { width: 100%; font-size: 16px; min-height: 48px; }
  .nurtaste { color: var(--leo-leise); cursor: default; }
  .wahlkopf { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; flex-wrap: wrap; }
  ul { list-style: none; padding: 0; margin: 8px 0; max-height: 50vh; overflow: auto; }
  li button { width: 100%; display: flex; justify-content: space-between; gap: 12px; background: none; border: 0; padding: 10px 12px; border-radius: var(--leo-r-m); text-align: left; }
  li button.aktiv { background: var(--leo-akzent-hell); }
  .gruppe { padding: 8px 12px 2px; font-weight: 600; }
  .leer { padding: 10px 12px; }
  p { margin: 4px 8px; }
</style>
