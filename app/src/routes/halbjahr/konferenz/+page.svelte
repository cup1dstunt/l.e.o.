<script lang="ts">
  // Konferenzvorbereitung (P4, E144): alle FOS- und KA-Klassen mit Zeugniskonferenz (E134) auf einen Blick,
  // wer über 30 % Fehlzeiten liegt und wer knapp davor ist. Von hier geht es in die Klasse mit den Blättern.
  import Seitenkopf from '$lib/ui/Seitenkopf.svelte';
  import { app } from '$lib/speicher.svelte';
  import { datumWt, heuteISO, istTestKurs, isoDatum } from '$lib/hilfen';
  import { konferenzKlassen } from '$lib/konferenz';
  import { aktiveKurse, mitKonferenz } from '$lib/halbjahr';

  const d = app.d!;
  const jetzt = new Date();
  const heute = heuteISO();
  const liste = $derived(konferenzKlassen(d, jetzt));
  const ohne = $derived(aktiveKurse(d).filter((k) => k.schueler.length && !mitKonferenz(k) && !(liste.length && istTestKurs(k))));
  const drueber = $derived(liste.reduce((a, k) => a + k.drueber, 0));
  // Nächste Konferenz laut Kalender (eigene Termine oder IServ), höchstens acht Wochen voraus
  const termin = $derived(d.termine.filter((t) => t.art === 'konferenz' && t.datum >= heute && t.datum <= isoPlus(56)).sort((a, b) => a.datum.localeCompare(b.datum))[0]);
  function isoPlus(n: number) { const t = new Date(); t.setDate(t.getDate() + n); return isoDatum(t); }
  const p = (x: number | null) => (x === null ? '–' : `${Math.round(x * 100)} %`);
</script>

<svelte:head><title>Konferenz</title></svelte:head>

<Seitenkopf titel="Konferenz" info={liste.length ? `${liste[0].raum.name} · ${drueber} über 30 % in ${liste.length} ${liste.length === 1 ? 'Klasse' : 'Klassen'}` : ''} zurueck={{ href: '/halbjahr', text: 'Halbjahresende' }} />

<div class="seite">
  <section class="karte info">
    <p>Für die Zeugniskonferenz in <b>FOS- und KA-Klassen</b>: Wer über 30 % gefehlt hat (auch entschuldigt, Verspätungen zählen nicht), bekommt ein ausführliches Blatt mit Fehlzeiten nach Monat und Wochentag, Verspätungen, Leistungen und Notizen. Ausdrucken oder am Gerät zeigen. Entscheiden tut die Konferenz, L.E.O. setzt nie selbst „N“.</p>
    {#if termin}<p class="klein"><b>Nächste Konferenz laut Kalender:</b> {datumWt(termin.datum)}{termin.beginn ? `, ${termin.beginn} Uhr` : ''} · {termin.titel}</p>{/if}
  </section>

  {#if !liste.length}
    <section class="karte"><p>Keine Klasse mit Zeugniskonferenz. Die 30-%-Regel gilt in FOS-Klassen und in Klassen, deren Name mit „KA“ beginnt. Im <a href="/halbjahr">Notenschluss</a> einer Klasse lässt sie sich einschalten.</p></section>
  {/if}

  <div class="raster">
    {#each liste as k (k.kurs.id)}
      {@const top = k.zeilen.filter((z) => z.lage === 'drueber').slice(0, 4)}
      <a class="karte klasse" href="/halbjahr/konferenz/{k.kurs.id}" class:ruhig={!k.drueber && !k.knapp}>
        <div class="kk">
          <div class="kn"><b>{k.kurs.klasse || k.kurs.name}</b><span class="leise klein">{k.kurs.fach} · {k.kurs.profil}{liste.length && istTestKurs(k.kurs) ? ' · Testklasse' : ''}</span></div>
          <span class="marke" class:warn={k.drueber > 0}>{k.drueber ? `${k.drueber} über 30 %` : 'niemand über 30 %'}</span>
        </div>
        {#if top.length}
          <ul class="namen klein">
            {#each top as z (z.s.id)}<li><span>{z.s.nachname}, {z.s.vorname}</span><b class="zahl warn">{p(z.fz.quote)}</b><span class="leise">{z.n ? 'N beschlossen' : ''}</span></li>{/each}
            {#if k.drueber > top.length}<li class="leise">und {k.drueber - top.length} weitere</li>{/if}
          </ul>
        {/if}
        <p class="klein leise">{k.knapp ? `${k.knapp} knapp (ab 25 % oder höchstens 4 Std. bis 30 %)` : 'Niemand knapp davor.'}{k.offenTage ? ` · ${k.offenTage} Fehltage noch ohne E/UE` : ''}</p>
        <span class="weiter klein">Übersicht und Blätter ›</span>
      </a>
    {/each}
  </div>

  {#if ohne.length}
    <p class="klein leise">Ohne Zeugniskonferenz (OSZ, E134), Übersicht trotzdem lesbar: {#each ohne as k, i (k.id)}{i ? ', ' : ''}<a href="/halbjahr/konferenz/{k.id}">{k.klasse || k.name}</a>{/each}</p>
  {/if}
</div>

<style>
  .seite { padding: 20px 32px 60px; display: flex; flex-direction: column; gap: 16px; max-width: calc(1280px * var(--leo-weit, 1)); }
  p { margin: 0; line-height: 1.5; }
  .info { display: flex; flex-direction: column; gap: 8px; }
  .raster { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 14px; }
  .klasse { display: flex; flex-direction: column; gap: 10px; text-decoration: none; color: inherit; }
  .klasse:hover { border-color: var(--leo-akzent); }
  .klasse.ruhig { opacity: .85; }
  .kk { display: flex; align-items: flex-start; gap: 8px; }
  .kn { display: flex; flex-direction: column; flex: 1; min-width: 0; }
  .kn b { font-size: 18px; }
  .marke { font-size: var(--leo-text-s); font-weight: 650; padding: 3px 10px; border-radius: var(--leo-r-pill); background: var(--leo-akzent-hell); color: var(--leo-akzent); white-space: nowrap; }
  .marke.warn { background: var(--leo-warnung-hell); color: var(--leo-warnung); }
  .namen { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
  .namen li { display: grid; grid-template-columns: minmax(0, 1fr) 44px auto; gap: 8px; }
  .namen li span:first-child { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .namen b { text-align: right; }
  .weiter { color: var(--leo-akzent); font-weight: 600; margin-top: auto; }
  @media (max-width: 720px) { .seite { padding: 14px 16px 40px; } }
</style>
