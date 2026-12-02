<script lang="ts">
  // Kategorie Interaktiv (E174): Heimat für alles, was Schüler am eigenen Handy machen. Gestartet wird in der Live-Stunde,
  // hier liegen die gemerkten Fragen und der Verlauf aller Runden (ohne Namen). Stufe 2 bringt die Sammlung mit Quiz-Reihen.
  import Seitenkopf from '$lib/ui/Seitenkopf.svelte';
  import { app, speichern, zeige } from '$lib/speicher.svelte';
  import { datumKurz } from '$lib/hilfen';
  import { MIT_ARTEN, MIT_GRUPPEN, artName, artenAn, artUmschalten, kurzErgebnis, optionen } from '$lib/mitmachen';
  import { exitAuswertung } from '$lib/interaktiv';
  import type { MitVorlage } from '$lib/typen';

  const d = app.d!;
  const vorlagen = $derived(d.einstellungen.mitVorlagen ?? []);
  // Verlauf: alle Stunden mit Mitmachen oder Exit-Ticket, neueste zuerst
  const verlauf = $derived(
    d.kurse.flatMap((k) => Object.entries(k.lernstoff ?? {}).filter(([, l]) => l.mitmachen?.fragen.length || l.exit?.antworten.length)
      .map(([datum, l]) => ({ k, datum, l }))).sort((a, b) => b.datum.localeCompare(a.datum)).slice(0, 60)
  );
  // Welche Arten die Live-Stunde anbietet (E177): weniger Arten = übersichtlichere Karte
  const an = $derived(new Set(artenAn(d.einstellungen.mitArten).map((a) => a.art)));
  function umschalten(art: MitVorlage['art']) {
    d.einstellungen.mitArten = artUmschalten(d.einstellungen.mitArten, art);
    speichern();
  }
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
    <p>Öffne die <b>Live-Stunde</b> einer Klasse. Dort startest du mit der Karte <b>Mitmachen</b> eine Runde: abfragen (Umfrage, Ja/Nein, Skala), üben (Quizfrage, Schätzen, Reihenfolge, Zuordnen), sammeln (Wortwolke, freie Antwort, Fragenbox, Galerie), Stimmung einholen (Verständnis-Ampel, Meinungslinie, Feedback) oder Themen vergeben. Alle scannen den QR-Code an der Tafel oder tippen den Code ein, ohne Konto. Keine Note.</p>
    <p class="klein leise">Standard ist „mit Namen“: Die Schülerinnen und Schüler tippen ihren Namen an, du siehst, wer was geschrieben hat, die Tafel nicht. „Anonym“ ist für ehrliche Rückmeldungen gedacht. Nach „Beenden“ ist auf dem Server nichts mehr, hier bleiben die Ergebnisse ohne Namen.</p>
    <p class="klein leise">Bald hier: Quiz-Reihen mit Punkten und Rangliste, Leserennen, geheime Wahl und eine Sammlung zum Teilen.</p>
  </section>

  <section class="karte" id="arten">
    <h2>Arten in der Live-Stunde <span class="leise klein">· {an.size} von {MIT_ARTEN.length} an</span></h2>
    <p class="klein leise">Was hier an ist, steht auf der Karte „Mitmachen“ gleich zur Wahl. Der Rest liegt dort unter „Weitere Arten“, einen Tipp entfernt. Mindestens eine bleibt an.</p>
    {#each MIT_GRUPPEN as g (g.gruppe)}
      <div class="gruppe">
        <span class="gname">{g.name}</span>
        <div class="arten">
          {#each MIT_ARTEN.filter((a) => a.gruppe === g.gruppe) as a (a.art)}
            <button class="art-k" aria-pressed={an.has(a.art)} onclick={() => umschalten(a.art)}>
              <span class="kopf"><b>{a.name}</b><span class="schalter" aria-hidden="true"></span></span>
              <span class="klein leise">{a.hilfe}</span>
            </button>
          {/each}
        </div>
      </div>
    {/each}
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
  .gruppe { margin-top: 12px; }
  .gname { display: block; font-size: var(--leo-text-s); color: var(--leo-leise); text-transform: uppercase; letter-spacing: .05em; font-weight: 650; margin-bottom: 6px; }
  .arten { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 8px; }
  .art-k { display: flex; flex-direction: column; gap: 4px; text-align: left; font: inherit; color: inherit; background: var(--leo-karte); border: 1px solid var(--leo-linie); border-radius: var(--leo-r-l); padding: 12px 14px; min-height: 76px; cursor: pointer; }
  .art-k[aria-pressed='true'] { border-color: var(--leo-akzent); background: var(--leo-akzent-hell); }
  .art-k[aria-pressed='false'] b { color: var(--leo-leise); }
  .art-k .kopf { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
  .schalter { flex: none; width: 36px; height: 20px; border-radius: 999px; background: var(--leo-linie); position: relative; transition: background .2s; }
  .schalter::after { content: ''; position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 50%; background: var(--leo-karte); transition: left .2s; }
  .art-k[aria-pressed='true'] .schalter { background: var(--leo-akzent); }
  .art-k[aria-pressed='true'] .schalter::after { left: 18px; }
  .link { background: none; border: 0; padding: 4px 0; color: var(--leo-akzent); font-weight: 600; min-height: 32px; cursor: pointer; }
</style>
