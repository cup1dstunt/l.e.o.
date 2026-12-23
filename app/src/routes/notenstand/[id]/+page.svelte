<script lang="ts">
  // Notenstand zum Mitgeben (P13, I39, E157): ein Zettel je Schüler, 4 auf einem A4-Blatt zum Ausschneiden,
  // dazu je Schüler ein Mail-Entwurf an die Schulmail. Nur eigene Werte, keine Notizen, keine anderen Namen.
  import { page } from '$app/state';
  import { tick } from 'svelte';
  import Seitenkopf from '$lib/ui/Seitenkopf.svelte';
  import { app, zeige } from '$lib/speicher.svelte';
  import { sichtschutz } from '$lib/sichtschutz.svelte';
  import { schuelerVon, namenIn } from '$lib/hilfen';
  import { schulAdresse, mailLink } from '$lib/nachschreiben';
  import { notenstand, notenstandMail, noteText, zahlText } from '$lib/gespraech';

  const d = app.d!;
  const kurs = $derived(d.kurse.find((k) => k.id === page.params.id));
  const fos = $derived(kurs?.profil === 'FOS');
  const liste = $derived(kurs ? schuelerVon(d, kurs) : []);
  const nameVon = $derived(namenIn(liste));
  const nur = page.url.searchParams.get('s');
  let gewaehlt = $state<string[]>(nur ? [nur] : []);
  let alle = $state(!nur);
  let mitGesamt = $state(true);
  const zettel = $derived(kurs ? liste.filter((s) => alle || gewaehlt.includes(s.id)).map((s) => ({ s, ns: notenstand(kurs, s.id) })) : []);
  const heute = new Date().toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });

  function waehlen(id: string) {
    alle = false;
    gewaehlt = gewaehlt.includes(id) ? gewaehlt.filter((x) => x !== id) : [...gewaehlt, id];
  }
  function mail(sid: string) {
    const s = liste.find((x) => x.id === sid);
    if (!s || !kurs) return '';
    const an = s.mailDienst || schulAdresse(s, d.schueler).adresse;
    const m = notenstandMail(kurs, s, notenstand(kurs, sid), mitGesamt, d.einstellungen.lehrkraft ?? '');
    return mailLink(an, m.betreff, m.text);
  }
  async function drucken() {
    // Bei aktivem Sichtschutz kämen die Noten unleserlich aufs Papier
    if (sichtschutz.an) { zeige('Bitte zuerst den Sichtschutz ausschalten.'); return; }
    await tick();
    window.print();
  }
</script>

<svelte:head>
  <title>{kurs?.name ?? 'Klasse'} · Notenstand</title>
  <style>@page { size: A4; margin: 8mm; }</style>
</svelte:head>

{#if !kurs}
  <Seitenkopf titel="Klasse nicht gefunden" zurueck={{ href: '/klassen', text: 'Klassen' }} />
{:else}
  <Seitenkopf titel="Notenstand zum Mitgeben" info="{kurs.klasse || kurs.name} · {kurs.fach} · Stand {heute}" zurueck={{ href: `/kurs/${kurs.id}`, text: 'Notenbuch' }} klein>
    {#snippet rechts()}
      <button class="knopf haupt" onclick={drucken} disabled={!zettel.length}>Drucken<span class="lang">&nbsp;({zettel.length} {zettel.length === 1 ? 'Zettel' : 'Zettel'})</span></button>
    {/snippet}
  </Seitenkopf>

  <div class="seite">
    <section class="karte wahl nicht-drucken">
      <div class="zeile umbruch">
        <button class="pille" aria-pressed={alle} onclick={() => { alle = true; gewaehlt = []; }}>Ganze Klasse <b>{liste.length}</b></button>
        <button class="pille" aria-pressed={!alle} onclick={() => (alle = false)}>Auswahl <b>{gewaehlt.length}</b></button>
        <span class="raum"></span>
        <label class="zeile schalter"><input type="checkbox" bind:checked={mitGesamt} /> Gesamtnote zeigen</label>
      </div>
      <ul class="sl">
        {#each liste as s (s.id)}
          <li>
            <label class="zeile"><input type="checkbox" checked={alle || gewaehlt.includes(s.id)} onchange={() => waehlen(s.id)} /> {nameVon(s)}</label>
            <a class="pille klein" href={mail(s.id)} title="Öffnet dein Mailprogramm mit dem Entwurf, nichts wird gesendet">Mail-Entwurf</a>
          </li>
        {/each}
      </ul>
      <p class="klein leise">Der Mail-Entwurf geht an die Schulmail und öffnet sich in deinem Mailprogramm; gesendet wird erst, wenn du dort auf Senden tippst. Notizen und Werte anderer stehen nirgends drauf.</p>
    </section>

    <div class="zettelraster">
      {#each zettel as { s, ns } (s.id)}
        {@const n = noteText(ns, fos)}
        <article class="zettel">
          <header>
            <div><b>{s.vorname} {s.nachname}</b><span class="klein leise">{kurs.klasse || kurs.name} · {kurs.fach}</span></div>
            <span class="klein leise">Stand {heute}</span>
          </header>
          <table>
            <tbody>
              {#each ns.klausuren as p}<tr><td>{p.name}</td><td class="w"><span class="sensibel">{p.anzeige}</span></td></tr>{/each}
              <tr><td>Mündliche Leistungen <span class="leise">Ø</span></td><td class="w"><span class="sensibel">{zahlText(ns.erg.mitarbeit, fos)}</span></td></tr>
              {#if ns.tests.length}
                <tr><td>Tests und Sonstiges <span class="leise">Ø</span><div class="einzeln sensibel">{ns.tests.map((p) => `${p.name} ${p.anzeige}`).join(' · ')}</div></td><td class="w"><span class="sensibel">{zahlText(ns.erg.sl, fos)}</span></td></tr>
              {/if}
            </tbody>
          </table>
          {#if mitGesamt}
            <div class="gesamt"><span>{n.vorlaeufig ? 'Vorläufige Gesamtnote' : 'Endnote'}</span><b class="zahl sensibel">{n.text}</b></div>
          {/if}
          <footer class="klein leise">{fos ? 'Notenpunkte' : 'Noten'} · {n.vorlaeufig ? 'Zwischenstand, keine Zeugnisnote' : 'festgelegt'}{d.einstellungen.lehrkraft ? ` · ${d.einstellungen.lehrkraft}` : ''}</footer>
        </article>
      {:else}
        <p class="karte leise nicht-drucken">Niemand ausgewählt.</p>
      {/each}
    </div>
  </div>
{/if}

<style>
  .seite { padding: 16px 24px 80px; display: flex; flex-direction: column; gap: 14px; max-width: calc(1180px * var(--leo-weit, 1)); }
  .umbruch { flex-wrap: wrap; }
  .schalter input, .sl input { width: 20px; height: 20px; accent-color: var(--leo-akzent); }
  .sl { list-style: none; padding: 0; margin: 12px 0 8px; display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 4px 16px; }
  .sl li { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 40px; border-bottom: 1px solid var(--leo-linie-fein); }
  .sl .pille { min-height: 30px; padding: 0 10px; }
  .zettelraster { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
  .zettel { background: var(--leo-karte); border: 1px dashed var(--leo-linie); border-radius: var(--leo-r-l); padding: 16px 18px; display: flex; flex-direction: column; gap: 10px; }
  .zettel header { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; }
  .zettel header div { display: flex; flex-direction: column; }
  .zettel header b { font-size: var(--leo-text-m); }
  .zettel table { width: 100%; border-collapse: collapse; }
  .zettel td { padding: 5px 0; border-bottom: 1px solid var(--leo-linie-fein); vertical-align: top; }
  .zettel td.w { text-align: right; font-weight: 650; font-variant-numeric: tabular-nums; width: 64px; }
  .einzeln { font-size: var(--leo-text-xs); color: var(--leo-leise); margin-top: 2px; }
  .gesamt { display: flex; justify-content: space-between; align-items: center; background: var(--leo-akzent-hell); color: var(--leo-akzent); border-radius: var(--leo-r-m); padding: 8px 12px; }
  .gesamt b { font-size: var(--leo-text-xl); }
  .zettel footer { margin-top: auto; }
  @media (max-width: 900px) { .seite { padding: 12px 16px 80px; } }
  @media (max-width: 700px) { .zettelraster { grid-template-columns: minmax(0, 1fr); } }
  @media (max-width: 480px) { .lang { display: none; } }
  @media print {
    :global(nav), :global(.kopf) { display: none !important; }
    :global(main) { margin: 0 !important; padding: 0 !important; }
    :global(body) { background: #fff !important; }
    .nicht-drucken { display: none !important; }
    .seite { padding: 0; max-width: none; }
    .zettelraster { grid-template-columns: 1fr 1fr; gap: 0; }
    .zettel { height: 138mm; border-radius: 0; border: 0; border-right: .4pt dashed #999; border-bottom: .4pt dashed #999; break-inside: avoid; padding: 8mm; }
    .zettel:nth-child(2n) { border-right: 0; }
    .zettel:nth-child(4n + 3), .zettel:nth-child(4n + 4) { border-bottom: 0; }
    .zettel:nth-child(4n + 1):not(:first-child) { break-before: page; }
    .gesamt { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  }
</style>
