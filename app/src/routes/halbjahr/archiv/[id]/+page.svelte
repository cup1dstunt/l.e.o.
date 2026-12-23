<script lang="ts">
  // Ein abgeschlossenes Halbjahr einer Klasse (E143): Notenbuch zum Lesen, Rechenweg je Schüler, Zeugnisliste.
  // Nichts hier ist änderbar. Gerechnet wird mit demselben Rechenkern wie im Notenbuch.
  import { page } from '$app/state';
  import Seitenkopf from '$lib/ui/Seitenkopf.svelte';
  import { tabelle } from '$lib/tabelle';
  import Rechenweg from '$lib/ui/Rechenweg.svelte';
  import ZeugnisListe from '$lib/ui/ZeugnisListe.svelte';
  import { app } from '$lib/speicher.svelte';
  import { name, datumKurz } from '$lib/hilfen';
  import { rechne, zahl, bestanden, zellSchluessel } from '$lib/rechnen';
  import { archivAlsKurs, prozent } from '$lib/halbjahr';
  import type { Schueler } from '$lib/typen';

  const d = app.d!;
  const kurs = $derived(d.kurse.find((k) => k.id === page.params.id));
  const archiv = $derived(kurs?.halbjahre?.find((a) => a.id === page.url.searchParams.get('hj')) ?? kurs?.halbjahre?.[0]);
  const alt = $derived(kurs && archiv ? archivAlsKurs(kurs, archiv) : null);
  const schueler = $derived((archiv?.schueler ?? []).map((id) => d.schueler.find((s) => s.id === id)).filter((s): s is Schueler => !!s).sort((a, b) => a.nachname.localeCompare(b.nachname, 'de')));
  const fos = $derived(archiv?.profil === 'FOS');
  let ansicht = $state<'noten' | 'liste'>('noten');
  let offen = $state<Schueler | null>(null);
  const zelle = (lid: string, sid: string) => {
    const z = archiv?.zellen[zellSchluessel(lid, sid)];
    return z?.status ?? (z?.wert !== undefined ? String(z.wert) : '');
  };
  const gruppen = [['klausuren', 'Klausuren'], ['mitarbeit', 'Mündlich'], ['sl', 'Tests und Sonstiges']] as const;
</script>

<svelte:head><title>{kurs?.name ?? 'Archiv'} · {archiv?.name ?? ''}</title></svelte:head>

{#if !kurs || !archiv || !alt}
  <Seitenkopf titel="Nicht im Archiv" zurueck={{ href: '/halbjahr/archiv', text: 'Archiv' }} />
{:else}
  <Seitenkopf titel={kurs.name} info="{archiv.name} · abgeschlossen {datumKurz(archiv.abgeschlossen.slice(0, 10))} · nur lesen" zurueck={{ href: '/halbjahr/archiv', text: 'Archiv' }} klein>
    {#snippet unten()}
      <nav class="reiter" aria-label="Ansicht">
        <button class:aktiv={ansicht === 'noten'} onclick={() => (ansicht = 'noten')}>Notenbuch</button>
        <button class:aktiv={ansicht === 'liste'} onclick={() => (ansicht = 'liste')}>Zeugnisliste</button>
      </nav>
    {/snippet}
  </Seitenkopf>

  <div class="seite">
    {#if ansicht === 'liste'}
      <ZeugnisListe {kurs} {archiv} titel="{kurs.name} · {archiv.name}" />
    {:else}
      {#if (kurs.halbjahre?.length ?? 0) > 1}
        <div class="zeile hjwahl">
          {#each kurs.halbjahre ?? [] as a (a.id)}<a class="pille" class:an={a.id === archiv.id} aria-current={a.id === archiv.id ? "page" : undefined} href="?hj={a.id}">{a.name}</a>{/each}
        </div>
      {/if}
      <div class="karte tabwrap tabrahmen" use:tabelle>
        <table class="zahl">
          <thead>
            <tr>
              <th class="name fest">Schüler ({schueler.length})</th>
              {#each gruppen as [g, t]}
                {@const ls = archiv.leistungen.filter((l) => l.gruppe === g)}
                {#if ls.length}<th colspan={ls.length} class="gk">{t}</th>{/if}
              {/each}
              <th>Gesamt</th><th>Endnote</th><th>Fehlz.</th>
            </tr>
            <tr>
              <th class="name fest"></th>
              {#each gruppen as [g]}
                {#each archiv.leistungen.filter((l) => l.gruppe === g) as l (l.id)}<th class="sp">{l.name}</th>{/each}
              {/each}
              <th></th><th></th><th></th>
            </tr>
          </thead>
          <tbody>
            {#each schueler as s (s.id)}
              {@const e = rechne(alt, s.id)}
              <tr>
                <th class="name fest"><button onclick={() => (offen = s)}>{name(s)}</button></th>
                {#each gruppen as [g]}
                  {#each archiv.leistungen.filter((l) => l.gruppe === g) as l (l.id)}<td class:leise={!zelle(l.id, s.id)}>{zelle(l.id, s.id) || '·'}</td>{/each}
                {/each}
                <td class="ber" class:warn={e.gesamt !== null && !bestanden(archiv.profil, e.gesamt)}>{e.gesamt === null ? '–' : fos || Number.isInteger(e.gesamt) ? e.gesamt : zahl(e.gesamt)}</td>
                <td class="end">{archiv.nVermerk?.[s.id] ? 'N' : archiv.endnoten[s.id] ?? '–'}</td>
                <td class="klein">{prozent(archiv.fehl?.[s.id]?.quote ?? null)}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      <p class="klein leise">Stand beim Abschluss des Halbjahres. Ein Klick auf den Namen zeigt den Rechenweg. Ändern geht hier nicht mehr; Smileys, Fehlzeiten und Verspätungen findest du weiter in der Schülerkarte.</p>
    {/if}
  </div>

  {#if offen}
    {@const s = offen}
    <div class="hintergrund" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) offen = null; }}>
      <div class="dialog schweben" role="dialog" aria-label="Rechenweg">
        <div class="zeile"><h2 class="raum">{name(s)}</h2><span class="klein leise">{archiv.name}</span></div>
        <p class="klein leise">Endnote {archiv.nVermerk?.[s.id] ? 'N (Konferenz)' : archiv.endnoten[s.id] ?? 'nicht festgelegt'}</p>
        <Rechenweg erg={rechne(alt, s.id)} profil={archiv.profil} offen={['gesamt']} />
        <div class="zeile ende"><span class="raum"></span><button class="knopf haupt" onclick={() => (offen = null)}>Schließen</button></div>
      </div>
    </div>
  {/if}
{/if}

<style>
  .reiter { display: flex; gap: 28px; margin-top: 6px; }
  .reiter button { padding: 10px 2px 12px; background: none; border: 0; color: var(--leo-leise); border-bottom: 3px solid transparent; white-space: nowrap; }
  .reiter button.aktiv { color: var(--leo-tinte); font-weight: 700; border-color: var(--leo-akzent); }
  .seite { padding: 18px 32px 80px; display: flex; flex-direction: column; gap: 12px; max-width: calc(1280px * var(--leo-weit, 1)); }
  .hjwahl { flex-wrap: wrap; gap: 6px; }
  .hjwahl .an { border-color: var(--leo-akzent); background: var(--leo-akzent-hell); color: var(--leo-akzent); }
  .tabwrap { padding: 0; overflow: auto; }
  table { border-collapse: separate; border-spacing: 0; font-size: 14px; }
  th, td { padding: 7px 8px; border-bottom: 1px solid var(--leo-linie-fein); border-right: 1px solid var(--leo-linie-fein); text-align: center; white-space: nowrap; }
  thead th { background: var(--leo-flaeche-leise); font-weight: 600; font-size: 13px; }
  .gk { color: var(--leo-leise); }
  .sp { font-weight: 500; }
  th.name { text-align: left; background: var(--leo-karte); }
  thead th.name { background: var(--leo-flaeche-leise); }
  th.name button { background: none; border: 0; padding: 0; color: var(--leo-akzent); font-weight: 600; text-align: left; }
  .ber { color: var(--leo-berechnet); font-weight: 600; }
  .end { font-weight: 700; font-size: 15px; }
  .warn { color: var(--leo-warnung); }
  p { margin: 0; line-height: 1.5; }
  .ende { margin-top: 12px; }
  @media (max-width: 720px) { .seite { padding: 12px 16px 60px; } .reiter { gap: 22px; margin-top: 2px; } }
</style>
