<script lang="ts">
  // Sammlung der Planung (P28, E224, früher Seite Interaktiv E174): Heimat für alles, was Schüler am eigenen Handy machen,
  // dazu „Meine Reihen“. Gestartet wird in der Live-Stunde und an der Tafel; hier wird vorbereitet (nie an der gespiegelten Tafel).
  // Sammlung (Quiz-Wettkämpfe und Leserennen, E181), gemerkte Fragen, Verlauf aller Runden (ohne Namen).
  import MeineReihen from '$lib/ui/MeineReihen.svelte';
  import { istAn } from '$lib/module';
  import { app, speichern, zeige, neueId } from '$lib/speicher.svelte';
  import { neueRunde, rundeKurz, rundeFehlt } from '$lib/wettkampf';
  import RundeEditor from '$lib/ui/RundeEditor.svelte';
  import { datumKurz } from '$lib/hilfen';
  import { MIT_ARTEN, MIT_GRUPPEN, artName, artenAn, artUmschalten, kurzErgebnis, optionen } from '$lib/mitmachen';
  import { exitAuswertung } from '$lib/interaktiv';
  import type { MitRunde, MitVorlage } from '$lib/typen';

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
  // Meine Sammlung (E181): neueste zuerst
  const runden = $derived([...(d.einstellungen.mitRunden ?? [])].sort((a, b) => b.geaendert.localeCompare(a.geaendert)));
  let bearbeitet = $state<MitRunde | null>(null);
  function neu(art: 'quiz' | 'lesen') { bearbeitet = neueRunde(art, neueId()); }
  function fertig(r: MitRunde) {
    const alle = d.einstellungen.mitRunden ?? [];
    d.einstellungen.mitRunden = alle.some((x) => x.id === r.id) ? alle.map((x) => (x.id === r.id ? r : x)) : [r, ...alle];
    speichern();
    bearbeitet = null;
    zeige(`„${r.titel}“ gespeichert. Starten in der Live-Stunde unter Mitmachen.`);
  }
  function kopie(r: MitRunde) {
    const jetzt = new Date().toISOString();
    const k: MitRunde = { ...structuredClone($state.snapshot(r)), id: neueId(), titel: `${r.titel} (Kopie)`.slice(0, 120), erstellt: jetzt, geaendert: jetzt, gelaufen: undefined };
    d.einstellungen.mitRunden = [k, ...(d.einstellungen.mitRunden ?? [])];
    speichern();
    bearbeitet = k;
  }
  function rundeLoeschen(r: MitRunde) {
    const alt = [...(d.einstellungen.mitRunden ?? [])];
    d.einstellungen.mitRunden = alt.filter((x) => x.id !== r.id);
    speichern();
    zeige(`„${r.titel}“ entfernt`, () => { d.einstellungen.mitRunden = alt; speichern(); });
  }
  function top(n: number) { d.einstellungen.mitTop = n; speichern(); }
  function loeschen(v: MitVorlage) {
    const alt = [...vorlagen];
    d.einstellungen.mitVorlagen = vorlagen.filter((x) => x !== v);
    speichern();
    zeige('Frage entfernt', () => { d.einstellungen.mitVorlagen = alt; speichern(); });
  }
</script>

{#if bearbeitet?.art === 'quiz'}
  <div class="arbeitsplatz">{#key bearbeitet.id}<RundeEditor runde={bearbeitet} {fertig} abbrechen={() => bearbeitet = null} />{/key}</div>
{:else}
<div class="seite">
  {#if istAn(d.einstellungen, 'planung')}<MeineReihen />{/if}
  {#if istAn(d.einstellungen, 'interaktiv')}
  <section class="karte">
    <h2>Mitmachen: so geht es</h2>
    <p>Starte in der <b>Live-Stunde</b> einer Klasse mit der Karte <b>Mitmachen</b> eine Runde. Alle scannen den QR-Code an der Tafel, ohne Konto und ohne Note.</p>
    <details class="mehr-text">
      <summary class="klein">Was es alles gibt und wie das mit Namen ist</summary>
      <p class="klein">Abfragen (Umfrage, Ja/Nein, Skala), üben (Quizfrage, Schätzen, Reihenfolge, Zuordnen), sammeln (Wortwolke, freie Antwort, Fragenbox, Galerie), Stimmung einholen (Verständnis-Ampel, Meinungslinie, Feedback) oder Themen vergeben. Statt des QR-Codes geht auch der Code zum Abtippen.</p>
      <p class="klein">Standard ist „mit Namen“: Die Schülerinnen und Schüler tippen ihren Namen an, du siehst, wer was geschrieben hat, die Tafel nicht. „Anonym“ ist für ehrliche Rückmeldungen gedacht. Nach „Beenden“ ist auf dem Server nichts mehr, hier bleiben die Ergebnisse ohne Namen.</p>
      <p class="klein leise">Alles ist voreingestellt, hier änderst du nur, was du anders haben willst. Hierher kommst du über Planung › Sammlung oder in der Live-Stunde über „Interaktiv einstellen“. An eine geplante Stunde hängst du Quiz und Fragen im Stundenblatt.</p>
    </details>
  </section>

  <section class="karte" id="sammlung">
    <h2>Meine Sammlung <span class="leise klein">· {runden.length}</span></h2>
    <p class="klein leise">Vorbereitete Runden mit Punkten und Rangliste. Gestartet wird in der Live-Stunde unter <b>Mitmachen</b>. Keine Note, Ergebnisse bleiben ohne Namen.</p>
    <div class="neu">
      <button class="neu-k" onclick={() => neu('quiz')}><b>Neues Quiz</b><span class="klein leise">Alle im Takt der Tafel, Frage für Frage mit Zeit. Danach Auflösung und Zwischenstand.</span></button>
      <button class="neu-k" onclick={() => neu('lesen')}><b>Neues Leserennen</b><span class="klein leise">Englischer Text am Handy, Aufgaben im eigenen Tempo, einzeln oder in Teams. Die Tafel zeigt den Fortschritt.</span></button>
    </div>
    {#if bearbeitet}
      {#key bearbeitet.id}<RundeEditor runde={bearbeitet} {fertig} abbrechen={() => (bearbeitet = null)} />{/key}
    {/if}
    {#each runden as r (r.id)}
      {@const fehlt = rundeFehlt(r)}
      {@const g = r.gelaufen?.[0]}
      <div class="runde">
        <span class="typ" class:lesen={r.art === 'lesen'}>{r.art === 'quiz' ? 'Quiz' : 'Lesen'}</span>
        <span class="raum"><b>{r.titel}</b><br /><span class="klein leise">{rundeKurz(r)}{#if g} · lief {datumKurz(g.datum)} in {g.klasse}{#if g.anteil !== undefined}, {Math.round(g.anteil * 100)} % richtig{/if}{:else if fehlt} · {fehlt}{/if}</span></span>
        <button class="link klein" onclick={() => (bearbeitet = r)}>Bearbeiten</button>
        <button class="link klein" onclick={() => kopie(r)}>Kopie</button>
        <button class="link klein" onclick={() => rundeLoeschen(r)}>Entfernen</button>
      </div>
    {:else}
      {#if !bearbeitet}<p class="klein leise">Noch leer. Lege ein Quiz im Baukasten oder ein Leserennen mit Text und Aufgaben an.</p>{/if}
    {/each}
    <div class="zeile klein wrap topwahl"><span class="leise">Rangliste an der Tafel</span>{#each [3, 5, 10] as n}<button class="chip" aria-pressed={(d.einstellungen.mitTop ?? 5) === n} onclick={() => top(n)}>erste {n}</button>{/each}<span class="leise">· alle anderen sehen ihren Platz nur am eigenen Handy</span></div>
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
  {/if}
</div>
{/if}

<style>
  .arbeitsplatz {min-width:0}
  .seite { display: flex; flex-direction: column; gap: 16px; max-width: 1040px; }
  h2 { margin: 0 0 8px; font-size: 17px; }
  p { margin: 0 0 8px; }
  .z { gap: 12px; padding: 8px 0; border-bottom: 1px solid var(--leo-linie-fein); align-items: baseline; }
  .art { flex: none; width: 96px; color: var(--leo-leise); }
  details { border-bottom: 1px solid var(--leo-linie-fein); padding: 8px 0; }
  summary { cursor: pointer; min-height: 32px; }
  .mehr-text summary { color: var(--leo-akzent); font-weight: 600; padding: 12px 0; }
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
  .neu { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 8px; margin: 8px 0 12px; }
  .neu-k { display: flex; flex-direction: column; gap: 4px; text-align: left; font: inherit; color: inherit; background: var(--leo-flaeche-leise); border: 1px dashed var(--leo-linie); border-radius: var(--leo-r-l); padding: 12px 14px; min-height: 76px; cursor: pointer; }
  .neu-k b { color: var(--leo-akzent); }
  .runde { display: flex; align-items: center; gap: 12px; padding: 10px 0; border-bottom: 1px solid var(--leo-linie-fein); flex-wrap: wrap; }
  .runde .raum { min-width: 200px; }
  .typ { flex: none; font-size: 12px; font-weight: 700; padding: 3px 8px; border-radius: var(--leo-r-pill); background: var(--leo-akzent-hell); color: var(--leo-akzent); }
  .typ.lesen { background: var(--leo-stern-hell); color: var(--leo-stern); }
  .topwahl { margin-top: 12px; gap: 6px; flex-wrap: wrap; }
  .chip[aria-pressed='true'] { background: var(--leo-akzent); border-color: var(--leo-akzent); color: var(--leo-auf-akzent); }
  .wrap { flex-wrap: wrap; }
  .link { background: none; border: 0; padding: 4px 0; color: var(--leo-akzent); font-weight: 600; min-height: 32px; cursor: pointer; }
</style>
