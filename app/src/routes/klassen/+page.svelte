<script lang="ts">
  import { geraeteKey } from '$lib/edition';
  import Seitenkopf from '$lib/ui/Seitenkopf.svelte';
  import { app, zeige, testklasseWeg } from '$lib/speicher.svelte';
  import { istTestKurs } from '$lib/stundenzeit';
  import { istAn } from '$lib/module';
  import { datumWt, heuteISO, isoDatum, minuten } from '$lib/hilfen';
  import { letzterStand, seitText, verlauf, faelligeMerker } from '$lib/stand';
  import { naechsterBlock } from '$lib/semester';
  import { nachschreibLage } from '$lib/nachschreiben';
  import type { Kurs } from '$lib/typen';
  import { istKA, schluesselText } from '$lib/bildungsgang';

  // Klassenübersicht, neu geordnet am 29.11.2026 (E132): gleich aufgebaute Kacheln in einem festen Raster
  // (höchstens 4 Spalten), Ordnen nach nächster Stunde, Bildungsgang oder Fach, Testklassen abgesetzt ganz unten.
  const d = app.d!;
  const heute = heuteISO();
  // Wo wir stehengeblieben sind (V18): Stand je Klasse auf einen Blick, Antippen klappt den Verlauf auf
  const standAn = $derived(istAn(d.einstellungen, 'stand'));
  const ablageAn = $derived(istAn(d.einstellungen, 'ablage'));
  const nachAn = $derived(istAn(d.einstellungen, 'nachschreiben'));
  let offen = $state<string | null>(null);
  // Testklassen (E126) lassen sich mit zweimal Tippen entfernen, echte Klassen nicht
  let entfernen = $state<string | null>(null);
  async function testWeg(id: string) {
    if (entfernen !== id) { entfernen = id; return; }
    entfernen = null;
    await testklasseWeg(id);
    zeige('Testklasse entfernt. Ein Stand von vorher liegt unter Mehr › Daten und Geräte.');
  }

  // Ordnung je Gerät merken (wie die Ansicht im Stundenplan)
  type Ordnung = 'stunde' | 'gang' | 'fach';
  const MERK = 'leo-klassen-ordnung';
  let ordnung = $state<Ordnung>('stunde');
  try {
    const m = localStorage.getItem(geraeteKey(MERK));
    if (m === 'stunde' || m === 'gang' || m === 'fach') ordnung = m;
  } catch { /* egal */ }
  $effect(() => { try { localStorage.setItem(geraeteKey(MERK), ordnung); } catch { /* egal */ } });
  const ORDNUNGEN: { id: Ordnung; name: string }[] = [
    { id: 'stunde', name: 'Nächste Stunde' },
    { id: 'gang', name: 'Bildungsgang' },
    { id: 'fach', name: 'Fach' }
  ];

  // Nächste Stunde: ist der heutige Block schon vorbei, ab morgen suchen
  const jetzt = new Date();
  const minJetzt = jetzt.getHours() * 60 + jetzt.getMinutes();
  const plusTage = (n: number) => isoDatum(new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate() + n));
  const morgen = plusTage(1);
  const bisSonntag = (7 - jetzt.getDay()) % 7;
  const sonntag = plusTage(bisSonntag);
  const naechsterSonntag = plusTage(bisSonntag + 7);
  function naechste(k: Kurs) {
    const b = naechsterBlock(d, k, heute);
    return b && b.datum === heute && minuten(b.ende) <= minJetzt ? naechsterBlock(d, k, morgen) : b;
  }

  type Zeile = { k: Kurs; nb: ReturnType<typeof naechste>; laeuft: boolean; nach: number };
  const zeilen = $derived.by(() => {
    const ohneTermin = nachAn ? nachschreibLage(d).ohneTermin : [];
    return d.kurse.filter((k) => !k.archiviert).map((k): Zeile => { // beendete Klassen stehen im Archiv (E143)
      const nb = naechste(k);
      const laeuft = !!nb && nb.datum === heute && minuten(nb.beginn) <= minJetzt && minJetzt < minuten(nb.ende);
      return { k, nb, laeuft, nach: ohneTermin.filter((f) => f.kurs.id === k.id).length };
    });
  });
  const kennung = (k: Kurs) => k.klasse || k.name;
  const fachVon = (k: Kurs) => (istTestKurs(k) ? 'Zum Ausprobieren, erfundene Namen' : k.fach);
  const nachKlasse = (a: Zeile, b: Zeile) =>
    kennung(a.k).localeCompare(kennung(b.k), 'de', { numeric: true }) || (a.k.fach ?? '').localeCompare(b.k.fach ?? '', 'de');
  const zeitpunkt = (z: Zeile) => (z.nb ? `${z.nb.datum} ${z.nb.beginn}` : '9999');
  function gruppeStunde(z: Zeile) {
    if (!z.nb) return 'Ohne nächste Stunde';
    if (z.nb.datum === heute) return 'Heute';
    if (z.nb.datum === morgen) return 'Morgen';
    if (z.nb.datum <= sonntag) return 'Diese Woche';
    if (z.nb.datum <= naechsterSonntag) return 'Nächste Woche';
    return 'Später';
  }
  const GANG: Record<string, string> = { OSZ: 'Berufsschule (OSZ)', KA: 'Kaufmännische Assistenz (KA, Doppelqualifikation)', FOS: 'Fachoberschule (FOS)' };
  // KA-Klassen stehen zusammen, egal ob Lernfeld (OSZ) oder FHR-Fach (E213); Reihenfolge OSZ, KA, FOS
  const gangVon = (k: Kurs) => (istKA(k.klasse) ? 'KA' : k.profil === 'FHR' ? 'KA' : k.profil);
  const GANG_REIHE = ['OSZ', 'KA', 'FOS'];

  const gruppen = $derived.by(() => {
    const echt = zeilen.filter((z) => !istTestKurs(z.k));
    const vergleich =
      ordnung === 'stunde' ? (a: Zeile, b: Zeile) => zeitpunkt(a).localeCompare(zeitpunkt(b)) || nachKlasse(a, b)
      : ordnung === 'fach' ? (a: Zeile, b: Zeile) => (a.k.fach ?? '').localeCompare(b.k.fach ?? '', 'de') || nachKlasse(a, b)
      : (a: Zeile, b: Zeile) => GANG_REIHE.indexOf(gangVon(a.k)) - GANG_REIHE.indexOf(gangVon(b.k)) || nachKlasse(a, b); // OSZ, KA, FOS
    const titel = (z: Zeile) => (ordnung === 'stunde' ? gruppeStunde(z) : ordnung === 'fach' ? z.k.fach || 'Ohne Fach' : GANG[gangVon(z.k)] ?? z.k.profil);
    const aus: { titel: string; zeilen: Zeile[] }[] = [];
    for (const z of [...echt].sort(vergleich)) {
      const t = titel(z);
      const g = aus.find((x) => x.titel === t);
      if (g) g.zeilen.push(z); else aus.push({ titel: t, zeilen: [z] });
    }
    return aus;
  });
  const tests = $derived(zeilen.filter((z) => istTestKurs(z.k)));
  const anzahlEcht = $derived(zeilen.length - tests.length);
  // Archiv (E143): unauffällig unten, aber abrufbar
  const archivZahl = $derived.by(() => {
    const halbjahre = d.kurse.reduce((a, k) => a + (k.halbjahre?.length ?? 0), 0);
    const beendet = d.kurse.filter((k) => k.archiviert).length;
    return halbjahre || beendet ? { halbjahre, beendet } : null;
  });

  function wann(z: Zeile) {
    if (!z.nb) return '';
    if (z.laeuft) return 'läuft gerade';
    const tag = z.nb.datum === heute ? 'heute' : z.nb.datum === morgen ? 'morgen' : datumWt(z.nb.datum);
    return `${tag} ${z.nb.beginn}`;
  }
</script>

<svelte:head><title>Klassen</title></svelte:head>

<Seitenkopf titel="Klassen" info={anzahlEcht ? `${anzahlEcht} ${anzahlEcht === 1 ? 'Klasse' : 'Klassen'}` : ''}>
  {#snippet rechts()}
    {#if istAn(d.einstellungen, 'import')}<a class="knopf leise" href="/import">Aus Datei übernehmen</a>{/if}
    {#if istAn(d.einstellungen, 'statistik')}<a class="knopf leise" href="/auswertung">Klassen vergleichen</a>{/if}
    <a class="knopf leise" href="/halbjahr">Halbjahresende</a>
  {/snippet}
</Seitenkopf>

<div class="seite">
  {#if !d.kurse.length}
    <section class="karte leer"><p>Noch keine Klassen. Unter <a href="/mehr/anmeldungen">Mehr › WebUntis und IServ</a> holst du sie aus deinem Stundenplan. Oder du <a href="/import">legst eine Klasse an bzw. übernimmst sie aus einer Datei</a> (UPZ, Excel, iDoceo).</p></section>
  {/if}
  {#if anzahlEcht > 1}
    <div class="ordnen" role="group" aria-label="Klassen ordnen nach">
      <span class="klein leise">Ordnen nach</span>
      {#each ORDNUNGEN as o (o.id)}
        <button class="pille" aria-pressed={ordnung === o.id} onclick={() => (ordnung = o.id)}>{o.name}</button>
      {/each}
    </div>
  {/if}

  {#each gruppen as g (g.titel)}
    <section class="gruppe" aria-label={g.titel}>
      {#if gruppen.length > 1 || ordnung !== 'stunde'}<h2 class="gruppentitel">{g.titel} <span class="leise">{g.zeilen.length}</span></h2>{/if}
      <div class="raster">
        {#each g.zeilen as z (z.k.id)}{@render kachel(z)}{/each}
      </div>
    </section>
  {/each}

  {#if tests.length}
    <section class="gruppe test" class:allein={!anzahlEcht} aria-label="Zum Ausprobieren">
      <h2 class="gruppentitel">Zum Ausprobieren <span class="leise">zählt nicht zu deinen Klassen</span></h2>
      <div class="raster">
        {#each tests as z (z.k.id)}{@render kachel(z)}{/each}
      </div>
    </section>
  {/if}
  {#if archivZahl}
    <p class="archiv klein leise">Früher: {archivZahl.halbjahre} {archivZahl.halbjahre === 1 ? 'abgeschlossenes Halbjahr' : 'abgeschlossene Halbjahre'}{archivZahl.beendet ? `, ${archivZahl.beendet} beendete ${archivZahl.beendet === 1 ? 'Klasse' : 'Klassen'}` : ''} · <a href="/halbjahr/archiv">Archiv öffnen</a></p>
  {/if}
</div>

{#snippet kachel(z: Zeile)}
  {@const k = z.k}
  <article class="karte kachel" class:testkachel={istTestKurs(k)}>
    <a class="titel" href="/kurs/{k.id}" title="{k.name}: Notenbuch öffnen">
      <span class="kennung">{kennung(k)}{#if istTestKurs(k)} <span class="testmarke">Test</span>{/if}</span>
      {#if z.nb}<span class="wann" class:jetzt={z.nb.datum === heute}>{wann(z)}</span>{/if}
      {#if fachVon(k)}<span class="fach">{fachVon(k)}</span>{/if}
    </a>
    <p class="meta klein leise">{k.schueler.length} Schüler · Raum {k.raum} · {schluesselText(k)}</p>
    {#if z.nach}
      <div class="marken"><a class="marke" href="/nachschreiben">{z.nach} Nachschreiber ohne Termin</a></div>
    {/if}
    {#if standAn}
      {@const v = letzterStand(k)}
      {@const mk = faelligeMerker(k, '9999-12-31')}
      <button class="stand" aria-expanded={offen === k.id} onclick={() => (offen = offen === k.id ? null : k.id)}>
        <span class="klein leise standkopf"><span>Wo wir stehengeblieben sind{v ? ` · ${seitText(v.datum, heute)}` : ''}</span><span class="mehr">{offen === k.id ? 'Verlauf zu' : 'Verlauf'}</span></span>
        <span class="standtext" class:leise={!v}>{v?.text ?? 'Noch kein Stand eingetragen'}</span>
        {#if mk.length}<span class="klein merker"><span class="leise">Nicht vergessen:</span> {mk.map((m) => m.text).join(' · ')}</span>{/if}
      </button>
      {#if offen === k.id}
        {@const vl = verlauf(k, ablageAn ? d.material : [], heute, 8)}
        <ol class="verlauf">
          {#each vl as e (e.datum)}
            <li><b class="klein">{datumWt(e.datum)}</b>
              <span>{#if e.stand}{e.stand}{:else if e.thema}<span class="leise">Thema:</span> {e.thema}{/if}</span>
              {#if e.stand && e.thema}<span class="klein leise">Thema: {e.thema}</span>{/if}
              {#if e.hausaufgabe}<span class="klein leise">HA: {e.hausaufgabe}</span>{/if}
              {#if e.gezeigt.length}<span class="klein leise">Gezeigt: {e.gezeigt.join(', ')}</span>{/if}
            </li>
          {:else}
            <li class="leise klein">Noch nichts eingetragen. Der Stand kommt aus der Live-Stunde oder dem Nachtrag auf Heute.</li>
          {/each}
        </ol>
      {/if}
    {/if}
    <div class="knoepfe">
      <a class="knopf haupt" href="/kurs/{k.id}">Notenbuch</a>
      {#if istAn(d.einstellungen, 'stunde')}<a class="knopf leise" href="/stunde/{k.id}">Stunde</a>{/if}
      {#if istAn(d.einstellungen, 'planung')}<a class="knopf leise" href="/planung/{k.id}">Planung</a>{/if}
    </div>
    {#if istTestKurs(k)}<button class="weg tipp" onclick={() => testWeg(k.id)}>{entfernen === k.id ? 'Wirklich entfernen' : 'Testklasse entfernen'}</button>{/if}
  </article>
{/snippet}

<style>
  .seite { padding: 24px 32px; max-width: 1640px; }
  .leer { margin-top: 18px; }
  .archiv { margin-top: var(--leo-a6); }
  .ordnen { display: flex; align-items: center; flex-wrap: wrap; gap: var(--leo-a2); margin-top: var(--leo-a4); }
  .ordnen .klein { margin-right: var(--leo-a1); }

  .gruppe { margin-top: var(--leo-a5); }
  .gruppentitel { margin: 0 0 var(--leo-a3); font-size: var(--leo-text-m); font-weight: 600; display: flex; gap: 8px; align-items: baseline; }
  .gruppentitel .leise { font-weight: 500; }
  .test { padding-top: var(--leo-a5); border-top: 1px solid var(--leo-linie); margin-top: var(--leo-a6); }
  .test.allein { padding-top: 0; border-top: 0; margin-top: var(--leo-a2); }

  /* Festes Raster: gleich breite Spalten, höchstens 4; Kacheln einer Zeile gleich hoch */
  .raster { display: grid; gap: 16px; grid-template-columns: repeat(auto-fill, minmax(max(300px, calc((100% - 3 * 16px) / 4)), 1fr)); align-items: stretch; }
  .kachel { display: flex; flex-direction: column; gap: 10px; padding: var(--leo-a4) 20px; min-width: 0; }
  .kachel p { margin: 0; }
  .testkachel { border-style: dashed; background: var(--leo-flaeche-leise); }

  .titel { display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: 10px; row-gap: 2px; text-decoration: none; color: var(--leo-tinte); border-radius: var(--leo-r-s); }
  .titel:hover .kennung { color: var(--leo-akzent); }
  .kennung { font-size: var(--leo-text-xl); font-weight: 700; line-height: 1.2; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .fach { grid-column: 1 / -1; font-size: var(--leo-text-l); font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .wann { align-self: center; font-size: var(--leo-text-s); font-weight: 600; padding: 3px 10px; border-radius: var(--leo-r-pill); background: var(--leo-taste); color: var(--leo-leise); white-space: nowrap; }
  .wann.jetzt { background: var(--leo-akzent-hell); color: var(--leo-akzent); }
  .testmarke { font-size: var(--leo-text-s); font-weight: 600; padding: 2px 8px; border-radius: 99px; background: var(--leo-stern-hell); color: var(--leo-stern); vertical-align: middle; }

  .marken { display: flex; flex-wrap: wrap; gap: 6px; }
  .marke { font-size: var(--leo-text-s); font-weight: 600; padding: 3px 10px; border-radius: var(--leo-r-pill); background: var(--leo-warnung-hell); color: var(--leo-warnung); text-decoration: none; }
  @media (pointer: coarse) { a.marke { display: inline-flex; align-items: center; min-height: 44px; } }

  .stand { text-align: left; display: flex; flex-direction: column; gap: 3px; background: var(--leo-flaeche-leise); border: 1px solid var(--leo-linie-fein); border-radius: var(--leo-r-m); padding: 10px 14px; color: var(--leo-tinte); cursor: pointer; font: inherit; }
  .stand:hover, .stand[aria-expanded='true'] { border-color: var(--leo-akzent); }
  .standkopf { display: flex; justify-content: space-between; gap: 8px; }
  .mehr { color: var(--leo-akzent); white-space: nowrap; }
  .standtext, .merker { display: -webkit-box; -webkit-box-orient: vertical; overflow: hidden; }
  .standtext { -webkit-line-clamp: 2; line-clamp: 2; }
  .merker { -webkit-line-clamp: 1; line-clamp: 1; }
  .stand[aria-expanded='true'] .standtext, .stand[aria-expanded='true'] .merker { -webkit-line-clamp: unset; line-clamp: unset; }
  .verlauf { list-style: none; margin: 0; padding: 0 0 0 12px; border-left: 2px solid var(--leo-linie); display: flex; flex-direction: column; gap: 10px; }
  .verlauf li { display: flex; flex-direction: column; gap: 1px; }

  /* Knöpfe immer unten und in einer Zeile, gleich breit */
  .knoepfe { margin-top: auto; display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 8px; padding-top: 4px; }
  .knoepfe .knopf { justify-content: center; padding: 0 8px; min-height: var(--leo-ziel-touch); }
  /* Entfernen leise und klein (UI-Runde 01.12.): nicht so laut wie die Knöpfe zum Arbeiten */
  .weg { align-self: center; background: none; border: 0; color: var(--leo-leise); font-size: var(--leo-text-s); text-decoration: underline; padding: 6px 8px; }
  .weg:hover { color: var(--leo-warnung); }

  @media (max-width: 720px) {
    .seite { padding: 16px; }
    .raster { grid-template-columns: 1fr; }
    .ordnen > .klein { display: none; }
  }
  /* Nur große Desktopfenster. Entscheidend ist die Breite nach Zoom und Skalierung. */
  @media (min-width: 1921px) {
    .seite { max-width: 3520px; margin-inline: auto; }
    .raster { grid-template-columns: repeat(auto-fill, minmax(360px, 1fr)); }
  }
</style>
