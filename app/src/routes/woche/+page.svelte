<script lang="ts">
  // Wochenrückblick (PB11, E163): was diese Woche erfasst wurde, wer ohne mündlichen Eintrag blieb,
  // welche Notenspalten der Woche Lücken haben und was beim Nachschreiben offen ist. Nur lesen, nichts zu tun.
  import Seitenkopf from '$lib/ui/Seitenkopf.svelte';
  import { app } from '$lib/speicher.svelte';
  import { istAn, type ModulId } from '$lib/module';
  import { heuteISO, datumKurz, kurznameIn } from '$lib/hilfen';
  import { wochenRueckblick, fehltText, montagVon } from '$lib/alltag';
  import { nachschreibLage } from '$lib/nachschreiben';
  import { istTestKurs } from '$lib/stundenzeit';

  const d = app.d!;
  const heute = heuteISO();
  let versatz = $state(0); // 0 = diese Woche, -1 = letzte
  // Letzte Woche: bis zu ihrem Sonntag, damit alle Leistungen der Woche zählen
  const tag = $derived(versatz === 0 ? heute : new Date(Date.parse(montagVon(heute) + 'T12:00') - 864e5).toISOString().slice(0, 10));
  const echte = $derived(d.kurse.some((k) => !istTestKurs(k)) ? { ...d, kurse: d.kurse.filter((k) => !istTestKurs(k)) } : d);
  const w = $derived(wochenRueckblick(echte, tag));
  const kurs = (id: string) => d.kurse.find((k) => k.id === id)!;
  const kurz = (kursId: string) => {
    const k = kurs(kursId);
    const alle = d.schueler.filter((s) => k.schueler.includes(s.id));
    const kn = kurznameIn(alle, d.einstellungen.kurzname);
    return (sid: string) => { const s = alle.find((x) => x.id === sid); return s ? kn(s) : '?'; };
  };
  const nach = $derived(nachschreibLage(d));
  const luecken = $derived(w.klassen.flatMap((k) => k.leistungen.filter((l) => l.fehlen).map((l) => ({ k, l }))));
  const an = (m: ModulId) => istAn(d.einstellungen, m);
</script>

<svelte:head><title>Wochenrückblick</title></svelte:head>

<Seitenkopf titel="Wochenrückblick" info="{datumKurz(w.von)} bis {datumKurz(w.bis)}" zurueck={{ href: '/', text: 'Heute' }}>
  {#snippet rechts()}
    <button class="pille" aria-pressed={versatz === -1} onclick={() => (versatz = -1)}>Letzte Woche</button>
    <button class="pille" aria-pressed={versatz === 0} onclick={() => (versatz = 0)}>Diese Woche</button>
  {/snippet}
</Seitenkopf>

<div class="seite">
  <section class="karte">
    <h2>Erfasst</h2>
    <div class="zahlen">
      {#if an('muendlich')}<div><b class="zahl">{w.muendlich}</b><span class="klein leise">mündliche Bewertungen</span></div>{/if}
      <div><b class="zahl">{w.fehlt}</b><span class="klein leise">Fehlzeiten selbst erfasst</span></div>
      <div><b class="zahl">{w.spaet}</b><span class="klein leise">Verspätungen</span></div>
      {#if an('stand')}<div><b class="zahl">{w.staende}</b><span class="klein leise">Stände fürs nächste Mal</span></div>{/if}
    </div>
    {#if !w.klassen.length}<p class="leise">In dieser Woche ist noch nichts erfasst.</p>{/if}
  </section>

  {#if an('muendlich')}
  <section class="karte">
    <h2>Ohne mündlichen Eintrag</h2>
    <p class="klein leise">Nur Klassen, in denen du diese Woche mündlich bewertet hast.</p>
    {#if !w.klassen.some((k) => k.muendlich)}<p class="leise">Diese Woche noch keine mündlichen Bewertungen.</p>{/if}
    <ul class="liste">
      {#each w.klassen.filter((k) => k.muendlich) as k (k.kursId)}
        {@const kn = kurz(k.kursId)}
        <li>
          <a class="raum" href="/kurs/{k.kursId}">{kurs(k.kursId).klasse} {kurs(k.kursId).fach}</a>
          {#if k.ohneMuendlich.length}
            <span class="klein gold">{k.ohneMuendlich.length} ohne Eintrag</span>
            <span class="klein namen">{k.ohneMuendlich.map(kn).join(', ')}</span>
          {:else}<span class="klein gruen">alle bewertet</span>{/if}
        </li>
      {/each}
    </ul>
  </section>
  {/if}

  <section class="karte">
    <h2>Noten dieser Woche</h2>
    {#if !w.klassen.some((k) => k.leistungen.length)}<p class="leise">Keine Leistung mit Datum in dieser Woche.</p>{/if}
    <ul class="liste">
      {#each w.klassen.flatMap((k) => k.leistungen.map((l) => ({ k, l }))) as x (x.l.id)}
        <li>
          <a class="raum" href="/kurs/{x.k.kursId}?spalte={x.l.id}">{kurs(x.k.kursId).klasse} {kurs(x.k.kursId).fach} · {x.l.name}</a>
          {#if x.l.fehlen}<span class="klein gold">{fehltText(x.l.fehlen)}</span>{:else}<span class="klein gruen">vollständig</span>{/if}
        </li>
      {/each}
    </ul>
    {#if luecken.length}<p class="klein leise">Ein Tipp springt ins erste leere Feld. Wer am Tag fehlte, zählt nicht als Lücke.</p>{/if}
  </section>

  {#if an('nachschreiben')}
  <section class="karte">
    <a class="titelzeile" href="/nachschreiben"><h2 class="raum">Nachschreiben</h2><span class="klein">öffnen ›</span></a>
    <p>{#if nach.ohneTermin.length}<b class="gold">{nach.ohneTermin.length}</b> ohne Termin{#each [...new Set(nach.ohneTermin.map((f) => f.kurs.klasse))] as kl, i}{i ? ', ' : ' · '}{kl}{/each}{:else}<span class="leise">Alle Fälle haben einen Termin.</span>{/if}</p>
  </section>
  {/if}
</div>

<style>
  .seite { padding: 20px 32px 40px; max-width: calc(1100px * var(--leo-weit, 1)); display: grid; grid-template-columns: 1fr 1fr; gap: 16px; align-items: start; }
  @media (max-width: 900px) { .seite { grid-template-columns: 1fr; padding: 16px; } }
  .zahlen { display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 8px; margin-top: 10px; }
  .zahlen div { display: flex; flex-direction: column; }
  .zahlen b { font-size: 26px; font-weight: 750; }
  .liste { list-style: none; padding: 0; margin: 10px 0 0; }
  .liste li { display: flex; gap: 6px 12px; align-items: baseline; flex-wrap: wrap; padding: 10px 0; border-top: 1px dashed var(--leo-linie); }
  .liste li:first-child { border-top: 0; }
  .liste a { text-decoration: none; color: var(--leo-tinte); font-weight: 600; }
  .namen { flex-basis: 100%; color: var(--leo-leise); }
  .gold { color: #8a6200; font-weight: 600; }
  .gruen { color: var(--leo-akzent); font-weight: 600; }
  .titelzeile { display: flex; align-items: baseline; gap: 8px; text-decoration: none; color: inherit; }
  .titelzeile .klein { color: var(--leo-akzent); }
  p { margin: 6px 0 0; }
</style>
