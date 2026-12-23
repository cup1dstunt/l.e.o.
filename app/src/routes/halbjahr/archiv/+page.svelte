<script lang="ts">
  // Archiv (E143): abgeschlossene Halbjahre und beendete Klassen. Unauffällig, aber jederzeit abrufbar.
  import Seitenkopf from '$lib/ui/Seitenkopf.svelte';
  import { app, speichern, zeige } from '$lib/speicher.svelte';
  import { zurueckholen } from '$lib/halbjahr';
  import { datumKurz, isoDatum } from '$lib/hilfen';
  import type { Kurs } from '$lib/typen';

  const d = app.d!;
  // Nach Halbjahr gruppiert, neuestes zuerst
  const gruppen = $derived.by(() => {
    const m = new Map<string, { name: string; eintraege: { k: Kurs; hj: string; festgelegt: number; anzahl: number; abgeschlossen: string }[] }>();
    for (const k of d.kurse) for (const a of k.halbjahre ?? []) {
      const g = m.get(a.id) ?? { name: a.name, eintraege: [] };
      g.eintraege.push({ k, hj: a.id, festgelegt: Object.keys(a.endnoten).length, anzahl: a.schueler.length, abgeschlossen: a.abgeschlossen });
      m.set(a.id, g);
    }
    return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([id, g]) => ({ id, ...g, eintraege: g.eintraege.sort((x, y) => (x.k.klasse || x.k.name).localeCompare(y.k.klasse || y.k.name, 'de', { numeric: true })) }));
  });
  const beendet = $derived(d.kurse.filter((k) => k.archiviert));
  function holen(k: Kurs) {
    zurueckholen(k);
    speichern();
    zeige(`${k.name} ist wieder bei den Klassen`, () => { k.archiviert = isoDatum(new Date()); speichern(); });
  }
</script>

<svelte:head><title>Archiv</title></svelte:head>

<Seitenkopf titel="Archiv" info="Abgeschlossene Halbjahre, nur zum Lesen" zurueck={{ href: '/halbjahr', text: 'Halbjahresende' }} />

<div class="seite">
  {#if !gruppen.length && !beendet.length}
    <section class="karte"><p>Noch nichts im Archiv. Unter <a href="/halbjahr">Halbjahresende</a> schließt du ein Halbjahr ab, dann steht es hier.</p></section>
  {/if}
  {#each gruppen as g (g.id)}
    <section class="karte">
      <h2>{g.name}</h2>
      <ul class="liste">
        {#each g.eintraege as e (e.k.id + e.hj)}
          <li>
            <a href="/halbjahr/archiv/{e.k.id}?hj={e.hj}">
              <span class="kn"><b>{e.k.klasse || e.k.name}</b> <span class="leise">{e.k.fach}</span>{#if e.k.archiviert}<span class="marke">beendet</span>{/if}</span>
              <span class="klein leise">{e.festgelegt} von {e.anzahl} Endnoten · abgeschlossen {datumKurz(e.abgeschlossen.slice(0, 10))}</span>
            </a>
          </li>
        {/each}
      </ul>
    </section>
  {/each}

  {#if beendet.length}
    <section class="karte">
      <h2>Beendete Klassen</h2>
      <p class="klein leise">Sie erscheinen nicht mehr auf Heute, bei den Klassen und im Stundenplan. Versehentlich beendet? Zurückholen geht jederzeit.</p>
      <ul class="liste">
        {#each beendet as k (k.id)}
          <li class="zeile">
            <span class="raum"><b>{k.klasse || k.name}</b> <span class="leise">{k.fach} · beendet {datumKurz(k.archiviert!)}</span></span>
            <button class="knopf leise" onclick={() => holen(k)}>Zurückholen</button>
          </li>
        {/each}
      </ul>
    </section>
  {/if}
</div>

<style>
  .seite { padding: 20px 32px 60px; display: flex; flex-direction: column; gap: 16px; max-width: calc(900px * var(--leo-weit, 1)); }
  p { margin: 6px 0 0; line-height: 1.5; }
  .liste { list-style: none; margin: 10px 0 0; padding: 0; }
  .liste li { border-top: 1px solid var(--leo-linie-fein); }
  .liste li.zeile { padding: 10px 0; flex-wrap: wrap; }
  .liste a { display: flex; flex-direction: column; gap: 2px; padding: 10px 4px; text-decoration: none; color: inherit; }
  .liste a:hover { background: var(--leo-flaeche-leise); }
  .kn b { font-size: 16px; }
  .marke { margin-left: 8px; font-size: 12px; font-weight: 650; padding: 2px 8px; border-radius: var(--leo-r-pill); background: var(--leo-taste); color: var(--leo-leise); }
  @media (max-width: 720px) { .seite { padding: 14px 16px 40px; } }
</style>
