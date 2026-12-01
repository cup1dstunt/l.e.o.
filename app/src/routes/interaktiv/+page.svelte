<script lang="ts">
  // Kategorie Interaktiv (E173): Heimat für alles, was Schüler am eigenen Handy machen. Gestartet wird in der Live-Stunde,
  // hier liegen die gemerkten Fragen und der Verlauf aller Runden (ohne Namen). Stufe 2 bringt die Sammlung mit Quiz-Reihen.
  import Seitenkopf from '$lib/ui/Seitenkopf.svelte';
  import { app, speichern, zeige } from '$lib/speicher.svelte';
  import { datumKurz } from '$lib/hilfen';
  import { artName, kurzErgebnis, optionen } from '$lib/mitmachen';
  import { exitAuswertung } from '$lib/interaktiv';
  import type { MitVorlage } from '$lib/typen';

  const d = app.d!;
  const vorlagen = $derived(d.einstellungen.mitVorlagen ?? []);
  // Verlauf: alle Stunden mit Mitmachen oder Exit-Ticket, neueste zuerst
  const verlauf = $derived(
    d.kurse.flatMap((k) => Object.entries(k.lernstoff ?? {}).filter(([, l]) => l.mitmachen?.fragen.length || l.exit?.antworten.length)
      .map(([datum, l]) => ({ k, datum, l }))).sort((a, b) => b.datum.localeCompare(a.datum)).slice(0, 60)
  );
  function loeschen(v: MitVorlage) {
    const alt = [...vorlagen];
    d.einstellungen.mitVorlagen = vorlagen.filter((x) => x !== v);
    speichern();
    zeige('Frage entfernt', () => { d.einstellungen.mitVorlagen = alt; speichern(); });
  }
</script>

<svelte:head><title>Interaktiv</title></svelte:head>

<Seitenkopf titel="Interaktiv" info="Mitmachen am Handy, Exit-Tickets, Methoden" />

<div class="seite">
  <section class="karte">
    <h2>So geht es</h2>
    <p>Öffne die <b>Live-Stunde</b> einer Klasse. Dort startest du mit der Karte <b>Mitmachen</b> eine Blitzfrage: Umfrage, Ja/Nein, Skala, Wortwolke, freie Antwort, Schätzen oder Quizfrage. Alle scannen den QR-Code an der Tafel oder tippen den Code ein, ohne Konto. Keine Note.</p>
    <p class="klein leise">Standard ist „mit Namen“: Die Schülerinnen und Schüler tippen ihren Namen an, du siehst, wer was geschrieben hat, die Tafel nicht. „Anonym“ ist für ehrliche Rückmeldungen gedacht. Nach „Beenden“ ist auf dem Server nichts mehr, hier bleiben die Ergebnisse ohne Namen.</p>
    <p class="klein leise">Bald hier: Quiz-Reihen mit Punkten und Rangliste, Leserennen, geheime Wahl und eine Sammlung zum Teilen.</p>
  </section>

  <section class="karte">
    <h2>Gemerkte Fragen <span class="leise klein">· {vorlagen.length}</span></h2>
    {#if vorlagen.length}
      {#each vorlagen as v}
        <div class="zeile z">
          <span class="art klein">{artName(v.art)}</span>
          <span class="raum">{v.text}{#if v.optionen}<span class="klein leise"> · {optionen(v).join(' / ')}</span>{/if}</span>
          <button class="link klein" onclick={() => loeschen(v)}>Entfernen</button>
        </div>
      {/each}
      <p class="klein leise">Laden kannst du sie in der Live-Stunde unter „Gemerkte Fragen“.</p>
    {:else}<p class="klein leise">Noch keine. In der Live-Stunde „Für später merken“ antippen.</p>{/if}
  </section>

  <section class="karte">
    <h2>Verlauf</h2>
    {#each verlauf as { k, datum, l }}
      <details>
        <summary><b>{datumKurz(datum)}</b> · {k.klasse} {k.fach} <span class="klein leise">· {(l.mitmachen?.fragen.length ?? 0)} Frage{l.mitmachen?.fragen.length === 1 ? '' : 'n'}{l.exit?.antworten.length ? ` · Exit-Ticket ${l.exit.antworten.length}` : ''}</span></summary>
        {#each l.mitmachen?.fragen ?? [] as f}
          <div class="zeile z"><span class="art klein">{artName(f.art)}</span><span class="raum">{f.text}</span><span class="klein leise">{kurzErgebnis(l.mitmachen!, f)}</span></div>
        {/each}
        {#if l.exit?.antworten.length}
          {@const a = exitAuswertung(l.exit)}
          <div class="zeile z"><span class="art klein">Exit-Ticket</span><span class="raum">{l.exit.fragen.join(' · ')}</span><span class="klein leise">{a.anzahl} Antworten</span></div>
        {/if}
      </details>
    {:else}<p class="klein leise">Noch keine Runden.</p>{/each}
  </section>
</div>

<style>
  .seite { display: flex; flex-direction: column; gap: 16px; padding: 16px; max-width: 960px; }
  h2 { margin: 0 0 8px; font-size: 17px; }
  p { margin: 0 0 8px; }
  .z { gap: 12px; padding: 8px 0; border-bottom: 1px solid var(--leo-linie-fein); align-items: baseline; }
  .art { flex: none; width: 96px; color: var(--leo-leise); }
  details { border-bottom: 1px solid var(--leo-linie-fein); padding: 8px 0; }
  summary { cursor: pointer; min-height: 32px; }
  .link { background: none; border: 0; padding: 4px 0; color: var(--leo-akzent); font-weight: 600; min-height: 32px; cursor: pointer; }
</style>
