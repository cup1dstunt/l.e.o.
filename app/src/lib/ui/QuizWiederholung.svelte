<script lang="ts">
  import { app, neueId, speichern, zeige } from '$lib/speicher.svelte';
  import { datumWt, heuteISO } from '$lib/hilfen';
  import { istAn } from '$lib/module';
  import { halbjahre, semesterPlan } from '$lib/semester';
  import { pruefungAm } from '$lib/planung';
  import { anhaengen, phasenNamen } from '$lib/mitvorbereiten';
  import { fragenStand, vorschlag, wiederholungsquiz } from '$lib/wiederholung';
  import type { Kurs, MitRaum } from '$lib/typen';

  let { kurs, raum }: { kurs: Kurs; raum: MitRaum } = $props();
  const d = app.d!;
  const fragen = $derived(fragenStand(raum));
  let offen = $state(false);
  let grenze = $state(60);
  let auswahl = $state<number[]>([]);
  let gespeichert = $state('');
  let anTermin = $state(false);

  function waehlen(prozent: number) {
    grenze = prozent;
    auswahl = vorschlag(fragen, grenze);
  }

  function naechsteStunde() {
    if (kurs.archiviert || !istAn(d.einstellungen, 'planung')) return;
    const jetzt = new Date();
    const heute = heuteISO();
    const uhr = jetzt.toTimeString().slice(0, 5);
    const quelle = Object.keys(kurs.lernstoff).find(s => kurs.lernstoff[s].mitmachen?.id === raum.id);
    for (const hj of halbjahre(d)) {
      if (hj.bis < heute) continue;
      const termin = semesterPlan(d, kurs, hj, heute).bloecke.find(b =>
        b.zustand === 'unterricht' && !pruefungAm(b) && b.schluessel !== quelle &&
        (b.datum > heute || (b.datum === heute && b.beginn > uhr)));
      if (termin) return termin;
    }
  }
  const termin = $derived(offen ? naechsteStunde() : undefined);

  function erstellen() {
    if (!raum.wettkampf || !auswahl.length || d.einstellungen.mitRunden?.some(r => r.id === gespeichert)) return;
    const ziel = anTermin ? naechsteStunde() : undefined;
    if (anTermin && (!ziel || ziel.schluessel !== termin?.schluessel)) {
      anTermin = false;
      zeige('Der Termin hat sich geändert. Bitte prüfe die nächste Stunde erneut.');
      return;
    }
    const r = wiederholungsquiz($state.snapshot(raum.wettkampf), auswahl, kurs.fach, neueId());
    d.einstellungen.mitRunden = [r, ...(d.einstellungen.mitRunden ?? [])];
    if (ziel) {
      kurs.lernstoff[ziel.schluessel] ??= { text: '', hausaufgabe: '' };
      const l = kurs.lernstoff[ziel.schluessel];
      anhaengen(l, r.id, phasenNamen(l)[0]);
    }
    speichern();
    gespeichert = r.id;
    zeige(ziel ? 'Wiederholungsquiz gespeichert und an die Stunde gehängt.' : 'Wiederholungsquiz gespeichert.');
  }
</script>

{#if fragen.length}
  <section class="wiederholung" aria-label="Wiederholungsquiz">
    <button class="knopf" aria-expanded={offen} onclick={() => {
      offen = !offen;
      if (offen && !auswahl.length) waehlen(grenze);
    }}>Wiederholungsquiz · {raum.wettkampf?.titel}</button>
    {#if offen}
      {#if gespeichert && d.einstellungen.mitRunden?.some(r => r.id === gespeichert)}
        <p>Gespeichert · {auswahl.length} {auswahl.length === 1 ? 'Frage' : 'Fragen'}</p>
        <a class="knopf" href={'/planung?reiter=interaktiv&id=' + encodeURIComponent(gespeichert)}>Quiz bearbeiten oder ergänzen</a>
      {:else}
        <div class="wahl" role="group" aria-label="Vorauswahl">
          <span>Weniger als</span>
          {#each [50, 60, 70, 80] as n}
            <button class="chip" aria-pressed={grenze === n} onclick={() => waehlen(n)}>{n} %</button>
          {/each}
        </div>
        <p class="klein leise">Anteil richtig je Frage, mit Teilpunkten. Nur abgegebene Antworten zählen. Du kannst die Auswahl ändern.</p>
        <div class="fragen">
          {#each fragen as f (f.pos)}
            <label>
              <input type="checkbox" value={f.pos} bind:group={auswahl} />
              <span>{f.pos + 1}. {f.text}</span>
              <span class="zahl">{f.anteil === null ? '–' : Math.round(f.anteil * 100) + ' %'}<br />
                <small class="klein leise">{f.anzahl} {f.anzahl === 1 ? 'Antwort' : 'Antworten'}</small>
              </span>
            </label>
          {/each}
        </div>
        {#if termin}
          <label><input type="checkbox" bind:checked={anTermin}/> An nächste Stunde hängen · {kurs.klasse} · {datumWt(termin.datum)} um {termin.beginn} Uhr</label>
        {:else}
          <p class="klein leise">Kein passender Termin verfügbar. Du kannst das Quiz später anhängen.</p>
        {/if}
        <button class="knopf haupt" disabled={!auswahl.length} onclick={erstellen}>Wiederholungsquiz erstellen ({auswahl.length})</button>
      {/if}
    {/if}
  </section>
{/if}

<style>
  .wiederholung { margin-block: 12px; min-width: 0; overflow-wrap: anywhere; }
  .wahl, label { display: flex; align-items: center; gap: 8px; min-height: var(--leo-ziel-touch); }
  .wahl { flex-wrap: wrap; margin-top: 12px; }
  .fragen { max-height: 36vh; overflow: auto; margin-block: 8px; }
  .fragen label { padding: 8px; border-bottom: 1px solid var(--leo-linie-fein); cursor: pointer; }
  label:has(input:checked) { background: var(--leo-akzent-hell); }
  input { accent-color: var(--leo-akzent); flex: none; }
  .zahl { margin-left: auto; text-align: right; white-space: nowrap; }
  .knopf { white-space: normal; max-width: 100%; height: auto; min-height: var(--leo-ziel-touch); }
  .haupt { margin-top: 8px; }
</style>
