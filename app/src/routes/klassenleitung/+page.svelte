<script lang="ts">
  import { sichtschutz } from '$lib/sichtschutz.svelte';
  import { druckeTabelle } from '$lib/blattdruck';
  import Fehltermine from '$lib/ui/Fehltermine.svelte';
  import { fehltermine, prueftage } from '$lib/fehltermine';
  import { freiBerlin } from '$lib/ferien';
  import Klassenvergleich from '$lib/ui/Klassenvergleich.svelte';
  import { klassenvergleich, vergleichHindernis, prozent, unterschied } from '$lib/klassenvergleich';
  import { tick } from 'svelte';
  import Gespraechsbericht from '$lib/ui/Gespraechsbericht.svelte';
  import { gespraechId } from '$lib/gespraechsbericht';
  import type { LeitungGespraech } from '$lib/typen';
  import KlassenzeitenDialog from '$lib/ui/Klassenzeiten.svelte';
  import { klassenstand, zeitId } from '$lib/klassenzeiten';
  import type { Klassenzeiten } from '$lib/typen';
  import Klassenplan from '$lib/ui/Klassenplan.svelte';
  import { isoDatum } from '$lib/hilfen';
  // Klassenleitung (E179): alles über die eigene Klasse aus WebUntis, über alle Fächer. KEINE Noten (E29).
  // Mehrere Klassen: Reiter oben. Kacheln klappen auf (Rechenweg, konkrete Tage), Zeilen der Tabelle ebenso.
  // Nur lesen: E/UE setzt die Klassenleitung weiter in WebUntis, L.E.O. zeigt nur, was offen ist und wann die Frist abläuft.
  import { page } from '$app/state';
  import { tabelle } from '$lib/tabelle';
  import { goto } from '$app/navigation';
  import Seitenkopf from '$lib/ui/Seitenkopf.svelte';
  import FehlzeitenMuster from '$lib/ui/FehlzeitenMuster.svelte';
  import WahlKarte from '$lib/ui/WahlKarte.svelte';
  import LeitungHand from '$lib/ui/LeitungHand.svelte';
  import { app, speichern, zeige } from '$lib/speicher.svelte';
  import { leitungKlassen, ohneAusgeblendete, ausSchluessel, zahlen, offeneTage, wochentage, quoteStufe, tageVon, ntaSchluessel, fristTage, listeAusExport, klasseNorm, LISTE_MAX, leitungSortieren, fehlprofil, type LeitungSpalte, type SchuelerZahlen } from '$lib/klassenleitung';
  import { mappeAusDatei, blattZeilen } from '$lib/xlsx';
  import { spaltenErkennen, zeileLesen } from '$lib/stammdaten';
  import type { LeitungKlasse, LeitungSchueler } from '$lib/typen';

  const d = app.d!;
  const e = $derived(d.einstellungen);
  const klassen = $derived(leitungKlassen(e));
  const gewaehlt = $derived(klassen.find((x) => klasseNorm(x.name) === klasseNorm(page.url.searchParams.get('k') ?? '')) ?? klassen[0]);
  const roh = $derived(gewaehlt?.k);
  // Von Hand ausgeblendete Schüler (E186) fallen überall auf der Seite raus, auch in der Wahl
  // E206: dazu Schüler, die laut LUSD-/WebUntis-Export sicher in einer anderen Klasse sind
  const original = $derived(roh ? ohneAusgeblendete(roh, e.leitungAus, d.schueler) : undefined);
  const schule = $derived(e.untis?.schule ?? '');
  const zeitKey = $derived(original ? zeitId(schule,original) : '');
  const zeiten = $derived(e.leitungZeiten?.[zeitKey]);
  const k = $derived(original && klassenstand(original,zeiten,e.leitung?.abgerufen ?? '',roh?.schueler));
  function zeitenSpeichern(wert?: Klassenzeiten) {
    const key = zeitKey;
    const alt = $state.snapshot(e.leitungZeiten?.[key]);
    const neu = {...e.leitungZeiten};
    if (wert) neu[key] = wert;
    else delete neu[key];
    e.leitungZeiten = neu;
    filter = 'alle';
    speichern();
    // Zurücksetzen ohne Nachfrage, dafür mit „Rückgängig“ (DESIGN 1: nichts unterbricht)
    if (!wert && alt) zeige('Zeiträume zurückgesetzt', () => { e.leitungZeiten = {...e.leitungZeiten, [key]: alt}; speichern(); });
  }
  const ausgeblendet = $derived(roh ? roh.schueler.filter((s) => (e.leitungAus?.[klasseNorm(roh.name)] ?? []).includes(ausSchluessel(s))) : []);
  let ausZeigen = $state(false);
  function ausblenden(s: LeitungSchueler, weg: boolean) {
    if (!roh) return;
    const n = klasseNorm(roh.name);
    const alt = e.leitungAus?.[n] ?? [];
    const neu = weg ? [...new Set([...alt, ausSchluessel(s)])] : alt.filter((x) => x !== ausSchluessel(s));
    e.leitungAus = { ...(e.leitungAus ?? {}), [n]: neu };
    filtern('alle');
    speichern();
    zeige(sichtschutz.an ? (weg ? 'Person ausgeblendet' : 'Person wieder in der Klasse') : weg ? `${s.vorname} ${s.nachname} ausgeblendet` : `${s.vorname} ${s.nachname} wieder in der Klasse`);
  }
  const heute = isoDatum(new Date());
  const vor28 = isoDatum(new Date(Date.now() - 28 * 864e5));

  const liste = $derived(k ? zahlen(k, e.leitungNta) : []);
  const offen = $derived(original ? offeneTage(original, heute) : []);
  const abgelaufen = $derived(offen.filter((t) => t.abgelaufen).length);
  const ueber30 = $derived(liste.filter((z) => z.quote !== null && z.quote >= 0.3));
  const ab20 = $derived(liste.filter((z) => z.quote !== null && z.quote >= 0.2 && z.quote < 0.3));
  const versp = $derived(k?.versp ?? []);
  const tage = $derived(wochentage(versp));
  const maxTag = $derived(Math.max(1, ...tage.map((t) => t.anzahl)));
  const eintraege = $derived(k?.eintraege ?? []);
  const neueEintraege = $derived(eintraege.filter((x) => x.datum >= vor28));
  const ntaListe = $derived(liste.filter((z) => z.nta));
  const nameVon = (id: number) => { const s = k?.schueler.find((x) => x.untisId === id); return s ? `${s.nachname}, ${s.vorname}` : 'unbekannt'; };
  const dt = (iso: string, mitTag = true) => new Date(iso + 'T12:00').toLocaleDateString('de-DE', { ...(mitTag ? { weekday: 'short' } : {}), day: '2-digit', month: '2-digit' });
  const pr = (q: number | null) => (q === null ? '–' : (q * 100).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' %');
  // F7: Die angezeigte Liste (mit Filter und Sortierung) als eigenes Blatt
  function fehlzeitenDrucken() {
    if (!k) return;
    const quote = (z: (typeof sortiert)[number]) => z.s.untisId && z.quote !== null && (k.auswertung ? k.auswertung.soll[z.s.untisId] && !k.auswertung.gesperrt.includes(z.s.untisId) : belastbar) ? pr(z.quote) : '–';
    druckeTabelle(`Fehlzeiten ${k.name}`, `Stand ${new Date().toLocaleDateString('de-DE')}, ${sortiert.length} von ${liste.length} Schüler:innen, alle Fächer, Stunden aus WebUntis. Vertraulich.`,
      ['Name', 'Quote', 'Fehlstunden', 'entsch.', 'unentsch.', 'offen', 'Verspätungen', 'Minuten'],
      sortiert.map((z) => [`${z.s.nachname}, ${z.s.vorname}`, quote(z), ...[z.fehl, z.e, z.ue, z.offen, z.versp, z.minuten].map(String)]));
  }
  const belastbar = $derived(!!k?.gehalten && !k.teilstand && !k.planFehlt && !k.auswertung?.gesperrt.length && (!k.auswertung || Object.values(k.auswertung.soll).some(n=>n>0)));
  // E272: drei Reiter statt einer langen Seite (CL-08). „Übersicht“ und „Organisation“ bleiben beim Wechsel erhalten
  // (ungespeicherter Bericht, laufende Wahl), die Statistik wird erst beim Öffnen gerechnet.
  const BEREICHE = [['uebersicht', 'Übersicht'], ['statistik', 'Statistik'], ['organisation', 'Organisation']] as const;
  let bereich = $state<(typeof BEREICHE)[number][0]>('uebersicht');
  const zeitpunkt = $derived(k?.planFehlt ? k.letzterPlan : e.leitung?.abgerufen);
  const stand = $derived(zeitpunkt ? new Date(zeitpunkt).toLocaleString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');

  // Kacheln klappen auf; ein Klick außerhalb schließt (wie überall in L.E.O.)
  let offenKachel = $state<'' | 'offen' | 'quote' | 'versp' | 'eintraege'>('');
  const umschalten = (x: typeof offenKachel) => (offenKachel = offenKachel === x ? '' : x);
  const spalten: [LeitungSpalte, string][] = [
    ['name', 'Name'], ['quote', 'Quote'], ['fehl', 'Fehlstd.'], ['e', 'E'], ['ue', 'UE'],
    ['offen', 'offen'], ['versp', 'Verspät.'], ['minuten', 'Min.'], ['eintraege', 'Einträge']
  ];
  let sortierung = $state<LeitungSpalte>('name');
  let aufsteigend = $state(true);
  function sortieren(spalte: LeitungSpalte) {
    aufsteigend = spalte === sortierung ? !aufsteigend : spalte === 'name';
    sortierung = spalte;
  }
  let filter = $state('alle');
  const vergleich = $derived(k && klassenvergleich(k,zeitpunkt ?? '',liste));
  const frei = $derived(k?.von && k.bis ? freiBerlin(k.von,k.bis,e.ferienBerlin,e.ferien) : []);
  const pruefungen = $derived(k ? prueftage(k,d.kurse,d.termine ?? []) : new Set<string>());
  const muster = $derived(k && fehltermine(k,zeitpunkt ?? '',frei,pruefungen));
  const musterfilter = $derived(muster?.gruppen.find(g=>g.id===filter));
  const auswahl = $derived(vergleich && [...vergleich.anteile,...vergleich.verlauf].find(g=>g.id===filter));
  const zeitfilter = $derived(vergleich?.verlauf.some(g=>g.id===filter));
  $effect(()=>{
    if (!muster && ['serien','ferienrand','prueftag','pruefrand'].includes(filter)) filtern('alle');
    if (!vergleich && ['bis10','10bis20','20bis30','anstieg','gleich','rueckgang'].includes(filter)) filtern('alle');
  });
  function filtern(id:string) {
    filter = id;
    aufgeklappt = '';
  }
  const sortiert = $derived(leitungSortieren(liste.filter(z=>{
    if (musterfilter) return musterfilter.ereignisse.has(z.s.untisId);
    if (auswahl) return auswahl.ids.has(z.s.untisId);
    if (filter==='offen') return z.offen>0;
    if (filter==='ue') return z.ue>0;
    if (filter==='versp') return z.versp>0;
    if (filter==='20' || filter==='30') return belastbar && !!z.s.untisId && z.quote !== null && z.quote>=Number(filter)/100;
    return true;
  }), sortierung, aufsteigend));
  let aufgeklappt = $state<string>('');
  const zeilenId = (s: LeitungSchueler) => `${s.untisId}|${s.nachname}|${s.vorname}`;

  const termine = $derived(liste.map(({s}) => ({
    s, datum: k && e.leitungGespraeche?.[gespraechId(schule,k,s.untisId)]?.wieder || ''
  })).filter(x=>x.datum).sort((a,b)=>a.datum.localeCompare(b.datum)));
  async function zeigen(s: LeitungSchueler) {
    filter = 'alle';
    aufgeklappt = zeilenId(s);
    await tick();
    document.querySelector<HTMLButtonElement>('.unter .knopf')?.focus();
  }
  function sichern(id: string, wert?: LeitungGespraech) {
    if (!id) return;
    const alt = $state.snapshot(e.leitungGespraeche?.[id]);
    const neu = {...e.leitungGespraeche};
    if (wert) neu[id] = wert;
    else delete neu[id];
    e.leitungGespraeche = neu;
    speichern();
    if (wert) zeige('Gespräch gespeichert');
    else zeige('Gespräch gelöscht', alt && (() => { e.leitungGespraeche = {...e.leitungGespraeche, [id]: alt}; speichern(); }));
  }

  // Nachteilsausgleich bearbeiten: gilt in L.E.O. auch für eigene Kurse mit diesem Schüler
  let ntaBearbeiten = $state<string>('');
  let ntaText = $state('');
  function ntaStart(z: SchuelerZahlen) { ntaBearbeiten = zeilenId(z.s); ntaText = z.nta; }
  function ntaSpeichern(s: LeitungSchueler) {
    if (!k) return;
    const t = ntaText.trim().slice(0, 200);
    e.leitungNta = { ...(e.leitungNta ?? {}), [ntaSchluessel(k, s)]: t };
    let n = 0;
    for (const x of d.schueler) if (s.untisId && x.untisId === s.untisId) { if (t) x.nta = t; else delete x.nta; n++; }
    ntaBearbeiten = '';
    speichern();
    zeige(t ? `Nachteilsausgleich gespeichert${n ? ', auch in deinen Kursen' : ''}` : 'Nachteilsausgleich entfernt');
  }
  // Schüler ohne Nachteilsausgleich zum Antippen (NTA hinzufügen)
  let ntaNeu = $state(false);

  // Klassenliste aus dem Export (Stammdaten › Schüler › Bericht › CSV), wenn sie nur aus dem Klassenbuch abgeleitet ist
  async function exportEinlesen(ev: Event) {
    const f = (ev.currentTarget as HTMLInputElement).files?.[0];
    if (!f || !roh) return;
    const k = roh;
    // E206: auch .xlsx, z. B. der LUSD-Export der ganzen Schule; Zeilen anderer Klassen fallen über die Klassenspalte raus
    const m = await mappeAusDatei(new Uint8Array(await f.arrayBuffer()), f.name);
    if ('fehler' in m) { zeige(m.fehler); return; }
    const zeilen = m.blaetter[0] ? blattZeilen(m.blaetter[0]) : [];
    const zu = spaltenErkennen(Object.keys(zeilen[0] ?? {}));
    if (!zu.nachname || !zu.vorname) { zeige('Spalten Nachname und Vorname nicht gefunden. Bitte den LUSD-Export oder den WebUntis-Bericht (CSV) nehmen.'); return; }
    if (!zu.klasse && zeilen.length > LISTE_MAX) { zeige('Die Datei hat keine Spalte „Klasse“ und mehr Zeilen als eine Klasse. Bitte eine Datei mit Klassenspalte oder nur mit deiner Klasse nehmen.'); return; }
    const neu = listeAusExport(zeilen.map((r) => zeileLesen(r, zu)), k.name);
    if (!neu.length) { zeige(`Keine Schüler der Klasse ${k.name} in der Datei.`); return; }
    // Nummern aus dem Klassenbuch behalten, wenn der Export keine hat
    for (const s of neu) if (!s.untisId) s.untisId = k.schueler.find((x) => x.nachname === s.nachname && x.vorname === s.vorname)?.untisId ?? 0;
    k.schueler = neu;
    k.liste = 'export';
    k.vonHand = true; // bleibt beim Abgleich (E186)
    speichern();
    zeige(`${neu.length} Schüler übernommen. Fehlzeiten ordnet der nächste WebUntis-Abgleich zu.`);
    (ev.currentTarget as HTMLInputElement).value = '';
  }

  function reiter(name: string) { filter = 'alle'; aufgeklappt = ''; goto(`/klassenleitung?k=${encodeURIComponent(name)}`, { replaceState: true, noScroll: true, keepFocus: true }); }
</script>

{#snippet statistik(klasse: LeitungKlasse, person?: number)}
  {@const profil = fehlprofil(klasse, person)}
  <div class="profil sensibel">
    <p class="klein leise">{#if klasse.von && klasse.bis}Halbjahr {dt(klasse.von, false)} – {dt(klasse.bis, false)} · {/if}Stand {stand || 'unbekannt'}</p>
    <div class="kennwerte">
      <div><small>Fehlzeitenquote</small><strong>{profil.gesamt?.quote == null ? '–' : pr(profil.gesamt.quote)}</strong></div>
      <div><small>Fehlstunden</small><strong>{profil.gesamt?.fehl ?? 0}{profil.unsicher ? '' : ' / ' + profil.gesamt.soll}</strong></div>
      {#if person !== undefined}
        <div><small>Fehltage</small><strong>{profil.fehltage}</strong></div>
        <div><small>Davon ganztägig</small><strong>{profil.unsicher ? '–' : profil.ganz}</strong></div>
      {:else}
        <div><small>Mit WebUntis-ID</small><strong>{profil.anzahl} / {klasse.schueler.length}</strong></div>
      {/if}
    </div>
    {#if klasse.auswertung && profil.unsicher}
      <p class="klein">Keine belegbare Stundenbasis für diesen Zeitraum. Bitte Zugehörigkeit und Abgleich prüfen.</p>
    {:else if profil.unsicher}
      <p class="klein">Für verlässliche Detailquoten werden ein vollständiger WebUntis-Abgleich und passende Schüler-IDs benötigt.{person === undefined ? ' Für die Klasse ist außerdem die vollständige Klassenliste erforderlich.' : ''}</p>
    {:else}
      {#if klasse.auswertung}
        <p class="klein leise">Bestätigte Zugehörigkeit bis {klasse.auswertung.bis.split('-').reverse().join('.')} · {person === undefined ? 'Unterrichtsstunden je Person addiert' : klasse.auswertung.zeiten[person].map(z=>dt(z.von,false)+' – '+dt(z.bis,false)).join(', ')}</p>
      {:else}
      <p class="klein leise">Basis · {person === undefined ? 'Gehaltene Stunden × Personen der Klassenliste' : 'Gehaltene Stunden der Klasse'} im Halbjahr bis zum Abgleich. Individuelle Ein- und Austrittsdaten sind nicht berücksichtigt. Verspätungen zählen separat.</p>
      {/if}
      {#if profil.fachUnklar}<p class="klein">Fachquoten fehlen, weil Unterricht nicht eindeutig einem Fach zugeordnet ist.</p>{/if}
    {/if}
    {#if !profil.unsicher}
      {#key klasse}<FehlzeitenMuster vergleichExtern={person!==undefined && !!vergleich?.fenster} {klasse} {person} abgerufen={zeitpunkt ?? ''} />{/key}
    {/if}
    {#each [{ titel: 'Fächer', daten: profil.faecher }, { titel: 'Wochentage', daten: profil.woche }, { titel: 'Unterrichtsbeginn je Block', daten: profil.beginn }, { titel: 'Monatsverlauf', daten: profil.monate }] as bereich, index}
      <details open={index === 0} class="auswertung">
        <summary>{bereich.titel}</summary>
        <div class="profilzeile klein leise"><span>Bereich</span><span>Fehlstd. / Basis</span><span>UE</span><span>Offen</span><span>Quote</span></div>
        {#each bereich.daten as punkt}
          <div class="profilzeile">
            <span>{punkt.name}</span><span>{punkt.fehl} / {punkt.quote === null ? '–' : punkt.soll}</span>
            <span>{punkt.ue}</span><span>{punkt.offen}</span>
            <span>{punkt.quote === null ? '–' : pr(punkt.quote)}</span>
            {#if punkt.quote !== null}<i aria-hidden="true" style:width={punkt.quote * 100 + '%'}></i>{/if}
          </div>
        {:else}<p class="klein leise">Noch keine Daten vorhanden.</p>{/each}
      </details>
    {/each}
  </div>
{/snippet}

<svelte:head><title>Klassenleitung</title></svelte:head>

<svelte:window onclick={(ev) => { if (offenKachel && !(ev.target as HTMLElement).closest('.kacheln, .detail')) offenKachel = ''; }} />

<Seitenkopf titel={k ? `Klassenleitung ${k.name}` : 'Klassenleitung'} info={k ? `${k.schueler.length} Schüler:innen · alle Fächer · keine Noten${stand ? ` · Stand ${stand}` : ''}` : 'Deine Klasse aus WebUntis, ohne Noten'} />

<div class="seite">
  {#if klassen.length > 1}
    <nav class="reiter" aria-label="Klassen">
      {#each klassen as x (x.name)}<button type="button" class:aktiv={x === gewaehlt} aria-current={x === gewaehlt ? 'page' : undefined} onclick={() => reiter(x.name)}>{x.name}</button>{/each}
    </nav>
  {/if}

  {#if !klassen.length}
    <section class="karte">
      <h2>Keine Klassenleitung hinterlegt</h2>
      <p class="klein leise">Wenn WebUntis dir keine Klasse zuordnet, kannst du sie hier eintragen.</p>
      <LeitungHand />
    </section>
  {:else if !k}
    <section class="karte">
      <h2>{gewaehlt?.name}: noch kein Abruf</h2>
      <p class="klein">Die Daten kommen mit dem nächsten WebUntis-Abgleich. <a href="/mehr/webuntis">Mehr › WebUntis › Jetzt abgleichen</a></p>
    </section>
  {:else}
    <div class="kopfzeile">
      <span class="pille ruhig">{k.quelle === 'untis' ? 'Klassenleitung laut WebUntis ✓' : 'Klassenleitung von Hand eingetragen'}</span>
      {#if k.liste === 'klassenbuch'}
        <span class="hinweis klein">Die Liste aus dem Klassenbuch ist unvollständig und kann Personen aus anderen Klassen enthalten. Prüfe sie mit einem Export aus LUSD oder WebUntis.
          <label class="link">Klassenliste einlesen<input type="file" accept=".xlsx,.csv,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onchange={exportEinlesen} hidden /></label> Um eine falsche Zuordnung zu entfernen, öffne die Zeile und wähle „Gehört nicht zu {k.name}“.</span>
      {/if}
      {#if !k.klasseId}<span class="hinweis klein warn">Klasse „{k.name}“ in WebUntis nicht gefunden. Schreibweise prüfen unter <a href="/mehr#module">Mehr › Module › Klassenleitung</a>.</span>{/if}
    </div>

    {#if k.planFehlt}
      <p class="hinweis warn" role="status">WebUntis hat keinen Klassenplan geliefert. {k.letzterPlan ? 'Die Daten stammen vom ' + new Date(k.letzterPlan).toLocaleString('de-DE') + '.' : 'Fehlzeiten sind nicht auswertbar.'} Bitte vollständig abgleichen.</p>
    {:else if k.teilstand}
      <p class="hinweis">Der kurze Abgleich deckt nur einen Teil des Zeitraums ab. Für Fehlquoten bitte vollständig abgleichen.</p>
    {/if}
    {#if k.planFehlt && !k.letzterPlan}
      {#key k.name}<Klassenplan klasse={original ?? k} {heute} />{/key}
    {:else}
    <nav class="bereiche" aria-label="Bereiche der Klassenleitung">
      {#each BEREICHE as [id, titel] (id)}<button type="button" class:aktiv={bereich === id} aria-current={bereich === id ? 'page' : undefined} onclick={() => { bereich = id; offenKachel = ''; }}>{titel}</button>{/each}
    </nav>
    <div class="bereich" hidden={bereich !== 'uebersicht'}>
    <div class="kacheln">
      <button type="button" class="karte kachel" aria-expanded={offenKachel === 'offen'} onclick={() => umschalten('offen')}>
        <span class="ueber">Offene Entschuldigungen</span>
        <b class="zahl gross" class:stern={offen.length > 0}>{offen.length} {offen.length === 1 ? 'Tag' : 'Tage'}</b>
        <span class="klein leise">{abgelaufen ? `${abgelaufen} Frist abgelaufen` : 'keine Frist abgelaufen'} ({profil(k)} {fristTage(k.name)} Tage) · eintragen in WebUntis</span>
      </button>
      <button type="button" class="karte kachel" aria-expanded={offenKachel === 'quote'} onclick={() => umschalten('quote')}>
        <span class="ueber">Fehlzeiten-Quote</span>
        <b class="zahl gross">{belastbar ? ueber30.length : '–'} <span class="mittel" class:warn={belastbar && ueber30.length > 0}>ab 30 %</span></b>
        <span class="klein leise">{belastbar ? ab20.length + ' zwischen 20 und 30 % · ' + (k.auswertung ? 'individuelle Zeiträume' : k.gehalten + ' gehaltene Stunden') : k.auswertung ? 'Zugehörigkeit und Datenstand prüfen' : 'Vollständiger Abgleich erforderlich'}</span>
      </button>
      <button type="button" class="karte kachel" aria-expanded={offenKachel === 'versp'} onclick={() => umschalten('versp')}>
        <span class="ueber">Verspätungen</span>
        <b class="zahl gross">{versp.length}</b>
        <span class="klein leise">Σ {versp.reduce((a, v) => a + v.minuten, 0)} Min · zählen nicht zu Fehlzeiten</span>
        <span class="tage" aria-hidden="true">{#each tage as t}<span style:height="{Math.max(6, (t.anzahl / maxTag) * 100)}%"><i>{t.tag}</i></span>{/each}</span>
      </button>
      <button type="button" class="karte kachel" aria-expanded={offenKachel === 'eintraege'} onclick={() => umschalten('eintraege')}>
        <span class="ueber">Klassenbuch&shy;einträge</span>
        {#if k.eintraege}
          <b class="zahl gross">{eintraege.length}</b>
          <span class="klein leise">{neueEintraege.length} in den letzten 4 Wochen</span>
        {:else}
          <b class="gross leise">–</b>
          <span class="klein leise">Nicht abrufbar · Verbindung prüfen</span>
        {/if}
      </button>
    </div>

    {#if offenKachel}
      <section class="karte detail sensibel-mehr" aria-live="polite">
        {#if offenKachel === 'offen'}
          <h3>Offene Tage, älteste und abgelaufene zuerst</h3>
          {#if offen.length}
            <ul class="liste">{#each offen as t (t.untisId + t.datum)}<li><span>{nameVon(t.untisId)}</span><span>{dt(t.datum)} · {t.stunden} Std.</span><span class:warn={t.abgelaufen}>{t.abgelaufen ? 'Frist abgelaufen' : 'Frist bis'} {dt(t.frist, false)}</span></li>{/each}</ul>
          {:else}<p class="klein leise">Alles entschieden.</p>{/if}
          <p class="klein leise">Entschuldigt oder unentschuldigt trägst du weiter in WebUntis ein. L.E.O. liest nur und zeigt die Änderung beim nächsten Abgleich.</p>
        {:else if offenKachel === 'quote'}
          {#if !belastbar}<p>Keine vollständige Berechnungsgrundlage.</p>{:else}
          <h3>Rechenweg</h3>
          {#if k.auswertung}
            <p class="klein">Die Quote teilt alle Fehlstunden durch die Unterrichtsstunden innerhalb der bestätigten Zeiträume. Verspätungen zählen separat.</p>
          {:else}
          <p class="klein">Quote = Fehlstunden (entschuldigt, unentschuldigt und offen) ÷ gehaltene Stunden der Klasse bis heute. Gehalten: {k.gehalten} von {k.geplant} geplanten Stunden im Halbjahr, alle Fächer, ohne Ausfall, Teilungsgruppen einmal gezählt. Verspätungen zählen nicht.</p>
          <p class="klein leise">Wie viel Spielraum bis 30 % bleibt: 30 % von {k.geplant} = {Math.floor(k.geplant * 0.3)} Stunden im ganzen Halbjahr.</p>
          {/if}
          <ul class="liste">{#each [...liste].filter((z) => z.quote !== null && z.quote >= 0.15).sort((a, b) => (b.quote ?? 0) - (a.quote ?? 0)) as z (zeilenId(z.s))}<li><span>{z.s.nachname}, {z.s.vorname}</span><span>{z.fehl} von {k.auswertung?.soll[z.s.untisId] ?? k.gehalten} Std.</span><b class:warn={(z.quote ?? 0) >= 0.3}>{pr(z.quote)}</b></li>{/each}</ul>
          {/if}
        {:else if offenKachel === 'versp'}
          <h3>Verspätungen je Wochentag</h3>
          <ul class="liste">{#each tage as t}<li><span>{t.tag}</span><span>{t.anzahl}×</span><span>{t.minuten} Min</span></li>{/each}</ul>
          <h3>Am häufigsten</h3>
          <ul class="liste">{#each [...liste].filter((z) => z.versp).sort((a, b) => b.versp - a.versp).slice(0, 8) as z (zeilenId(z.s))}<li><span>{z.s.nachname}, {z.s.vorname}</span><span>{z.versp}×</span><span>Σ {z.minuten} Min</span></li>{/each}</ul>
          <p class="klein leise">Die Minuten sind so genau wie der Zeitpunkt des Eintrags in WebUntis. Auf dem Zeugnis steht nur die Anzahl.</p>
        {:else}
          <h3>Klassenbucheinträge, neueste zuerst</h3>
          {#if eintraege.length}
            <ul class="liste eintr">{#each eintraege as x, i (i)}<li><span>{nameVon(x.untisId)}</span><span>{dt(x.datum)}{x.fach ? ` · ${x.fach}` : ''}</span><span>{#if x.art}<span class="chip klein">{x.art}</span> {/if}{x.text}</span></li>{/each}</ul>
          {:else}<p class="klein leise">{k.eintraege ? 'Keine Einträge im Halbjahr.' : 'Einträge holt L.E.O. nur beim Abgleich von Hand (Mehr › WebUntis). Kommen auch dann keine, zeigt der Verbindungstest dort, ob das Recht fehlt.'}</p>{/if}
        {/if}
      </section>
    {/if}

    {#if termine.length}
      <section class="karte sensibel">
        <h3 class="ueber">Wiedervorlagen im Halbjahr</h3>
        <div class="zeile wrap">
          {#each termine as t}
            <button type="button" class="pille" onclick={()=>zeigen(t.s)}>
              {t.datum <= heute ? 'Fällig · ' : ''}{t.datum.split('-').reverse().join('.')} · {t.s.nachname}, {t.s.vorname}
            </button>
          {/each}
        </div>
      </section>
    {/if}
    <section class="karte tabelle-karte">
        <h3 class="ueber">Schüler:innen · alle Fächer</h3>
        {#if vergleich}
          <Klassenvergleich daten={vergleich} {filter} waehlen={filtern} />
        {:else}
          <p class="klein leise sensibel">{vergleichHindernis(k)}</p>
        {/if}
        {#if muster}
          <Fehltermine daten={muster} {filter} waehlen={filtern} />
        {/if}
        <div class="zeile wrap auswahl sensibel">
          <select class="eingabe" aria-label="Schülerliste filtern" bind:value={filter} onchange={()=>aufgeklappt=''}>
            <option value="alle">Alle anzeigen</option>
            <option value="offen">Offene Fehlstunden</option>
            <option value="ue">Unentschuldigte Fehlstunden</option>
            <option value="versp">Mit Verspätungen</option>
            {#if vergleich}
              {#each vergleich.anteile.slice(0,3) as gruppe}
                <option value={gruppe.id}>{gruppe.titel} Fehlquote</option>
              {/each}
              {#each vergleich.verlauf as gruppe}
                <option value={gruppe.id} disabled={!gruppe.ids.size}>Fehlquote · {gruppe.titel}</option>
              {/each}
            {/if}
            {#each muster?.gruppen ?? [] as g}
              <option value={g.id} disabled={!g.ereignisse.size}>{g.titel}</option>
            {/each}
            <option value="20" disabled={!belastbar}>Ab 20 % Fehlquote</option>
            <option value="30" disabled={!belastbar}>Ab 30 % Fehlquote</option>
          </select>
          <span class="klein" role="status">{sortiert.length} von {liste.length}</span>
          {#if filter!=='alle'}<button type="button" class="pille" onclick={()=>filtern('alle')}>Zurücksetzen</button>{/if}
          {#if !sichtschutz.an}<button type="button" class="pille" onclick={fehlzeitenDrucken}>Fehlzeiten drucken oder als PDF</button>{/if}
        </div>
        <div class="tabelle fest1" use:tabelle>
          <table>
            <thead><tr>
              {#each spalten as [spalte, titel]}
                <th scope="col" class:r={spalte !== 'name' && spalte !== 'quote'}
                  aria-sort={sortierung === spalte ? (aufsteigend ? 'ascending' : 'descending') : undefined}>
                  <button class="sort" type="button" onclick={() => sortieren(spalte)}>
                    {titel}<span aria-hidden="true">{sortierung === spalte ? (aufsteigend ? '↑' : '↓') : '↕'}</span>
                  </button>
                </th>
              {/each}
            </tr></thead>
            <tbody>
              {#each sortiert as z (zeilenId(z.s))}
                {@const id = zeilenId(z.s)}
                {@const verlauf = zeitfilter ? vergleich?.werte.get(z.s.untisId) : undefined}
                <tr class="zeile-klick sensibel-mehr" class:auf={aufgeklappt === id} onclick={() => (aufgeklappt = aufgeklappt === id ? '' : id)}>
                  <td><button class="nm link" aria-expanded={aufgeklappt === id} onclick={(ev) => { ev.stopPropagation(); aufgeklappt = aufgeklappt === id ? '' : id; }}>{z.s.nachname}, {z.s.vorname}</button>{#if z.nta}<span class="nta" title={sichtschutz.an ? undefined : z.nta}>N</span>{/if}
                    {#if verlauf}
                      <small class="entwicklung sensibel">{prozent(verlauf.davor.quote)} → {prozent(verlauf.zuletzt.quote)} · {unterschied(verlauf.punkte)}</small>
                    {/if}
                  </td>
                  <td class="quote">{#if z.s.untisId && z.quote !== null && (k.auswertung ? k.auswertung.soll[z.s.untisId] && !k.auswertung.gesperrt.includes(z.s.untisId) : belastbar)}<span class="bal {quoteStufe(z.quote)}"><i style:width="{Math.min(100, (z.quote / 0.3) * 100)}%"></i></span><span class:warn={z.quote >= 0.3} class:fett={z.quote >= 0.3}>{pr(z.quote)}</span>{:else}–{/if}</td><td class="r zahl">{z.fehl}</td>
                  <td class="r zahl">{z.e}</td><td class="r zahl" class:warn={z.ue > 0}>{z.ue}</td><td class="r zahl">{z.offen}</td><td class="r zahl">{z.versp}</td><td class="r zahl">{z.minuten}</td><td class="r zahl">{z.eintraege}</td>
                </tr>
                {#if aufgeklappt === id}
                  {@const schluessel = gespraechId(schule,k,z.s.untisId)}
                  <tr class="unter"><td colspan={spalten.length}>
                    <div class="sensibel-mehr">
                    <h3 class="sensibel">{z.s.vorname} {z.s.nachname} · Fehlzeiten</h3>
                    {#if vergleich?.fenster}
                      {@const werte = vergleich.werte.get(z.s.untisId)}
                      {#if werte}
                        <div class="vergleichswerte sensibel">
                          {#each [werte.davor,werte.zuletzt] as wert,i}
                            {@const zeit = i ? vergleich.fenster.zuletzt : vergleich.fenster.davor}
                            <div><small>{i?'Zuletzt':'Davor'} · {dt(zeit.von,false)} – {dt(zeit.bis,false)}</small>
                              <div><b>{prozent(wert.quote)}</b> · {wert.fehl} / {wert.soll} Stunden</div>
                            </div>
                          {/each}
                          <strong>{unterschied(werte.punkte)}</strong>
                        </div>
                      {:else}
                        <p class="klein leise">Zu wenige Unterrichtsstunden oder Unterrichtstage für den Vergleich der beiden Zeiträume.</p>
                      {/if}
                    {/if}
                    {#if z.s.untisId}
                      {@const einzeln = fehltermine(k,zeitpunkt ?? '',frei,pruefungen,z.s.untisId)}
                      {#if einzeln && einzeln.gruppen.some(g=>g.ereignisse.size)}
                        <Fehltermine daten={einzeln} person={z.s.untisId} />
                      {/if}
                    {/if}
                    {#if schluessel}
                      {#key schluessel}
                        <Gespraechsbericht klasse={k} person={z.s.untisId} stand={zeitpunkt ?? ''}
                          eintrag={e.leitungGespraeche?.[schluessel]} sichern={wert=>sichern(schluessel,wert)} />
                      {/key}
                    {/if}
                    {#if z.s.untisId}{@render statistik(k, z.s.untisId)}{:else}<p>WebUntis-ID fehlt. Noch keine Zuordnung möglich.</p>{/if}
                    <h4>Einzelereignisse</h4>
                    {#if tageVon(original ?? k, z.s.untisId).length}
                      {@const t = tageVon(original ?? k, z.s.untisId)}
                      <ul class="tage-liste">
                        {#each t as tag (tag.datum)}
                          <li><b>{dt(tag.datum)}</b>
                            {#each tag.fehl as f}<span class="kennz" class:ue={f.status === 'UE'}>{f.status === 'offen' ? '?' : f.status}</span> {f.beginn} {f.fach ?? ''}{f.grund ? ` (${f.grund})` : ''} · {/each}
                            {#each tag.versp as v}<span class="kennz">V</span> {v.beginn} {v.fach ?? ''} +{v.minuten} Min · {/each}
                            {#each tag.eintraege as x}<span class="chip klein">{x.art || 'Eintrag'}</span> {x.text} {/each}
                          </li>
                        {/each}
                      </ul>
                    {:else}<p class="klein leise">Keine Fehlzeiten, Verspätungen oder Einträge im Halbjahr.</p>{/if}
                    </div>
                    <div class="zeile unten-zeile">
                      {#if z.s.geburt}<span class="klein leise sensibel-mehr">Geboren {z.s.geburt.split('-').reverse().join('.')}</span>{/if}
                      <button type="button" class="link klein" onclick={(ev) => { ev.stopPropagation(); ausblenden(z.s, true); }}>Gehört nicht zu {k.name}</button>
                    </div>
                  </td></tr>
                {/if}
              {/each}
            </tbody>
          </table>
        </div>
        {#if liste.length && !sortiert.length}<p class="klein sensibel">Keine Treffer für diesen Filter.</p>{/if}
        {#if ausgeblendet.length}
          <p class="klein leise">{ausgeblendet.length} von dir ausgeblendet. <button type="button" class="link" onclick={() => (ausZeigen = !ausZeigen)}>{ausZeigen ? 'Zuklappen' : 'Zeigen'}</button></p>
          {#if ausZeigen}<div class="zeile wrap neu sensibel-mehr">{#each ausgeblendet as s (ausSchluessel(s))}<button class="pille" type="button" onclick={() => ausblenden(s, false)}>{s.nachname}, {s.vorname} · zurückholen</button>{/each}</div>{/if}
        {/if}
        {#if !liste.length}<p class="klein leise">Noch keine Schüler bekannt. Klassenliste einlesen: LUSD-Export (.xlsx, ganze Schule geht auch) oder WebUntis › Stammdaten › Schüler › Klasse {k.name} › Bericht › CSV. <label class="link">Datei wählen<input type="file" accept=".xlsx,.csv,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onchange={exportEinlesen} hidden /></label></p>{/if}
      </section>
    </div>

    {#if bereich === 'statistik'}
    <div class="bereich">
    {#key k.name}<Klassenplan klasse={original ?? k} {heute} />{/key}
    <section class="karte">
      <h3 class="ueber">Fehlzeiten der Klasse · Tagesmuster, Verlauf und Fächer</h3>
      {@render statistik(k)}
    </section>
    <section class="karte">
      {#key [zeitKey, k.schueler.map(s=>s.untisId).join(',')].join('|')}
        <KlassenzeitenDialog klasse={original ?? k} {zeiten} speichern={zeitenSpeichern} />
      {/key}
      {#if k.auswertung}
        {#if k.auswertung.bis}
          <p class="klein">Statistik bis {k.auswertung.bis.split('-').reverse().join('.')} · Der Abrufstag bleibt offen. Der Klassenplan und die Entschuldigungsfristen bleiben aktuell.</p>
        {/if}
        {#each k.auswertung.hinweise as hinweis}<p class="klein warn sensibel">{hinweis}</p>{/each}
      {/if}
    </section>
    </div>
    {/if}

    <div class="bereich organisation" hidden={bereich !== 'organisation'}>
        <WahlKarte klasse={k.name} schueler={k.schueler} />

        <section class="karte">
          <h3 class="ueber">Nachteilsausgleich</h3>
          {#each ntaListe as z (zeilenId(z.s))}
            <div class="nta-zeile sensibel-mehr">
              {#if ntaBearbeiten === zeilenId(z.s)}
                <form class="zeile" onsubmit={(ev) => { ev.preventDefault(); ntaSpeichern(z.s); }}><span class="nm">{z.s.nachname}, {z.s.vorname}</span><input class="eingabe raum" bind:value={ntaText} placeholder="z. B. +25 % Zeit" /><button class="knopf leise" type="submit">OK</button></form>
              {:else}
                <button type="button" class="link-zeile" onclick={() => ntaStart(z)}><span>{z.s.nachname}, {z.s.vorname}</span><span class="chip klein">{z.nta}</span></button>
              {/if}
            </div>
          {:else}<p class="klein leise">Kein Nachteilsausgleich eingetragen.</p>{/each}
          {#each liste.filter((z) => !z.nta && ntaBearbeiten === zeilenId(z.s)) as z (zeilenId(z.s))}
            <form class="zeile nta-zeile sensibel-mehr" onsubmit={(ev) => { ev.preventDefault(); ntaSpeichern(z.s); }}><span class="nm">{z.s.nachname}, {z.s.vorname}</span><input class="eingabe raum" bind:value={ntaText} placeholder="z. B. +25 % Zeit" /><button class="knopf leise" type="submit">OK</button></form>
          {/each}
          {#if ntaNeu}
            <div class="zeile wrap neu sensibel-mehr">{#each liste.filter((z) => !z.nta) as z (zeilenId(z.s))}<button class="pille" type="button" onclick={() => { ntaStart(z); ntaNeu = false; }}>{z.s.nachname}, {z.s.vorname}</button>{/each}</div>
          {:else}
            <button class="link klein" type="button" onclick={() => (ntaNeu = true)}>+ Nachteilsausgleich eintragen</button>
          {/if}
          <p class="klein leise">Aus dem WebUntis-Export oder hier eingetragen. Gilt in L.E.O. auch für deine eigenen Klassen mit diesen Schüler:innen (E36).</p>
        </section>

        {#if eintraege.length}
          <section class="karte">
            <h3 class="ueber">Zuletzt im Klassenbuch</h3>
            {#each eintraege.slice(0, 3) as x, i (i)}<div class="nta-zeile klein sensibel-mehr">{#if x.art}<span class="chip klein">{x.art}</span> {/if}{nameVon(x.untisId)} · {dt(x.datum)}{x.fach ? ` · ${x.fach}` : ''}</div>{/each}
          </section>
        {/if}
    </div>
    {/if}
  {/if}
</div>

<script module lang="ts">
  const profil = (k: { name: string }) => (/FOS/i.test(k.name) ? 'FOS' : 'Berufsschule');
</script>

<style>
  .seite { padding: 20px 32px 40px; display: flex; flex-direction: column; gap: 14px; max-width: 1400px; }
  .reiter { display: flex; gap: 6px; flex-wrap: wrap; }
  .reiter button { min-height: 40px; padding: 0 16px; border-radius: var(--leo-r-pill); border: 1px solid var(--leo-linie); background: var(--leo-karte); color: var(--leo-leise); font-weight: 600; }
  .reiter button.aktiv { background: var(--leo-akzent-hell); border-color: var(--leo-akzent); color: var(--leo-akzent); }
  .kopfzeile { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
  .ruhig { background: var(--leo-akzent-hell); color: var(--leo-akzent); border-color: transparent; font-weight: 600; }
  .hinweis { background: var(--leo-stern-hell); padding: 6px 12px; border-radius: var(--leo-r-m); }
  label.link, button.link { color: var(--leo-akzent); text-decoration: underline; cursor: pointer; background: none; border: 0; padding: 0; }
  .kacheln { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
  .kachel { text-align: left; display: flex; flex-direction: column; gap: 4px; padding: 14px 16px; cursor: pointer; min-height: 120px; }
  .kachel[aria-expanded='true'] { border: 2px solid var(--leo-akzent); padding: 13px 15px; }
  .ueber { margin: 0 0 4px; font-size: 12px; text-transform: uppercase; letter-spacing: .06em; color: var(--leo-leise); font-weight: 600; }
  .gross { font-size: 28px; font-weight: 700; line-height: 1.1; }
  .mittel { font-size: 15px; }
  .stern { color: var(--leo-stern); }
  .tage { display: flex; gap: 6px; align-items: flex-end; height: 44px; margin: 6px 0 16px; }
  .tage > span { flex: 1; background: var(--leo-akzent); opacity: .75; border-radius: 3px 3px 0 0; position: relative; }
  .tage i { position: absolute; bottom: -17px; left: 0; right: 0; text-align: center; font-size: var(--leo-text-xs); font-style: normal; color: var(--leo-leise); }
  .detail h3 { margin: 0 0 8px; font-size: var(--leo-text-m); }
  .detail p { margin: 8px 0 0; line-height: 1.5; }
  .liste { list-style: none; margin: 0 0 8px; padding: 0; }
  .liste li { display: grid; grid-template-columns: minmax(0, 1.4fr) 1fr 1fr; gap: 10px; padding: 7px 0; border-bottom: 1px solid var(--leo-linie-fein); }
  .eintr li { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 2fr); }
  .bereiche { display: flex; gap: 4px; border-bottom: 1px solid var(--leo-linie); overflow-x: auto; }
  .bereiche button { min-height: 44px; padding: 0 16px; background: none; border: 0; border-bottom: 3px solid transparent; font: inherit; font-weight: 600; color: var(--leo-leise); cursor: pointer; }
  .bereiche button.aktiv { color: var(--leo-akzent); border-bottom-color: var(--leo-akzent); }
  .bereich { display: flex; flex-direction: column; gap: 14px; }
  .bereich[hidden] { display: none; }
  .organisation { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr)); align-items: start; }
  .auswahl { margin:8px 0; gap:8px }
  .auswahl select { width:auto; max-width:100%; min-height:44px }
  .bereich > *, .seite > *, .profil { min-width:0 }
  .tabelle-karte { container-type:inline-size }
  .tabelle { overflow-x:auto; max-width:100% }
  @container (max-width:760px) {
    .bal { display:none }
    th,td { padding-inline:5px }
    .unter .profil { max-width:calc(100cqi - 12px) }
  }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; font-size: 12px; color: var(--leo-leise); font-weight: 600; padding: 8px; background: var(--leo-flaeche-leise); border-bottom: 1px solid var(--leo-linie); white-space: nowrap; }
  td { padding: 9px 8px; border-bottom: 1px solid var(--leo-linie-fein); }
  .r { text-align: right; }
  .sort { background: none; border: 0; padding: 0; font-weight: 600; color: var(--leo-leise); }
  .sort { cursor: pointer; min-height: 28px; font-size: inherit; }
  .sort span { margin-left: 3px; }
  th[aria-sort] .sort, .sort:hover { color: var(--leo-akzent); text-decoration: underline; }
  .zeile-klick { cursor: pointer; }
  .zeile-klick:hover td, .zeile-klick.auf td { background: var(--leo-auswahl); }
  .nm { margin-right: 6px; }
  .entwicklung { display:block; font-size:12px; color:var(--leo-leise); white-space:normal; min-width:140px }
  .vergleichswerte { display:flex; flex-wrap:wrap; gap:10px 24px; align-items:center; font-variant-numeric:tabular-nums; margin:10px 0; white-space:normal; max-width:calc(100cqi - 18px) }
  .quote { white-space: nowrap; }
  .bal { display: inline-block; width: 84px; height: 8px; border-radius: 4px; background: var(--leo-taste); vertical-align: middle; margin-right: 8px; overflow: hidden; }
  .bal i { display: block; height: 100%; background: var(--leo-akzent); border-radius: 4px; }
  .bal.hoch i { background: var(--leo-stern); }
  .bal.n i { background: var(--leo-warnung); }
  .fett { font-weight: 700; }
  .profil { margin: 12px 0; white-space: normal; font-variant-numeric: tabular-nums; }
  .kennwerte { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 8px; }
  .kennwerte div { background: var(--leo-akzent-hell); padding: 12px; border-radius: var(--leo-r-m); }
  .kennwerte strong { display: block; font-size: 19px; margin-top: 4px; }
  .auswertung summary { padding: 10px 0; font-weight: 650; color: var(--leo-akzent); cursor: pointer; }
  .auswertung { border-top: 1px solid var(--leo-linie); overflow-x: auto; }
  .profilzeile { display:grid; grid-template-columns: minmax(120px, 2fr) minmax(112px, 1fr) 48px 56px 70px; text-align:right; padding: 8px 0; gap: 8px; position: relative; min-width: 448px; }
  .profilzeile span:first-child { text-align:left; overflow-wrap:anywhere; }
  .profilzeile i { position:absolute; bottom:0; height:3px; border-radius:2px; background:var(--leo-akzent); }
  .unter td { background: var(--leo-flaeche-leise); }
  .tage-liste { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; font-size: var(--leo-text-s); }
  .tage-liste b { display: inline-block; min-width: 72px; }
  .unten-zeile { justify-content: space-between; gap: 12px; margin-top: 8px; flex-wrap: wrap; }
  .nta-zeile { padding: 7px 0; border-bottom: 1px solid var(--leo-linie-fein); }
  .link-zeile { display: flex; justify-content: space-between; gap: 8px; width: 100%; background: none; border: 0; padding: 0; text-align: left; }
  .neu { margin: 8px 0; max-height: 180px; overflow: auto; }
  .organisation p { margin: 8px 0 0; }
  @media (max-width: 1100px) { .kacheln { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  @media (max-width: 720px) { .seite { padding: 12px 16px 96px; } .gross { font-size: 24px; } .liste li { grid-template-columns: 1fr; gap: 2px; } .bal { display: none; } th, td { padding-left: 5px; padding-right: 5px; } }
  /* Nur große Desktopfenster. Entscheidend ist die Breite nach Zoom und Skalierung. */
  @media (min-width: 1921px) {
    /* E272: mit Reitern steht nichts mehr nebeneinander, darum nicht mehr auf die volle Breite ziehen */
    .seite { max-width: 1800px; margin-inline: auto; }
  }
</style>
