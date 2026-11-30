<script lang="ts">
  // Zeugnisliste (E143, Backlog P3/Q13): Endnoten einer Klasse zum Abschreiben, Kopieren in die Excel der Schule oder Drucken.
  // Nur für die eigene Lehrkraft, L.E.O. teilt nichts (E29, E33). Die genaue Form der Schul-Excel folgt, sobald sie vorliegt.
  import type { HalbjahrArchiv, Kurs } from '$lib/typen';
  import { app, speichern, zeige } from '$lib/speicher.svelte';
  import { zeugnisZeilen, zeugnisText, prozent, archivAlsKurs, type Reihe, type ZeugnisZeile } from '$lib/halbjahr';
  import { heuteISO, datumKurz } from '$lib/hilfen';
  import { rechne, zahl, bestanden } from '$lib/rechnen';
  import Rechenweg from '$lib/ui/Rechenweg.svelte';

  let { kurs, archiv, titel }: { kurs: Kurs; archiv?: HalbjahrArchiv; titel: string } = $props();
  const d = app.d!;
  const wahl = $derived(d.einstellungen.zeugnisListe ?? { reihe: 'nachname' as Reihe, spalten: 'alle' as const });
  const zeilen = $derived(zeugnisZeilen(d, kurs, archiv, wahl.reihe));
  const fos = $derived((archiv?.profil ?? kurs.profil) === 'FOS');
  const fehlt = $derived(zeilen.filter((z) => z.note === '').length);

  // Name antippen: Schülerkarte als Kachel über der Liste (nur lesen), mit Weg zur ganzen Karte
  const quelle = $derived(archiv ? archivAlsKurs(kurs, archiv) : kurs);
  let offen = $state<ZeugnisZeile | null>(null);
  const erg = $derived(offen ? rechne(quelle, offen.sid) : null);
  // Gesamt wie im Rechenweg darunter (FOS ganze Punkte, OSZ zwei Stellen); die Teile stehen im Rechenweg
  const wertText = (x: number | null) => (x === null ? '–' : fos || Number.isInteger(x) ? String(x) : zahl(x));
  const warnWert = (x: number | null) => x !== null && !bestanden(quelle.profil, x);
  function tasten(e: KeyboardEvent) {
    if (!offen) return;
    if (e.key === 'Escape') offen = null;
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const i = zeilen.findIndex((z) => z.sid === offen!.sid) + (e.key === 'ArrowDown' ? 1 : -1);
      if (zeilen[i]) { offen = zeilen[i]; e.preventDefault(); }
    }
  }

  function reiheSetzen(r: Reihe) {
    d.einstellungen.zeugnisListe = { ...wahl, reihe: r };
    speichern();
  }
  async function kopieren(spalten: 'alle' | 'noten') {
    const text = zeugnisText(zeilen, spalten, fos);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Ohne Freigabe für die Zwischenablage (http, ältere Browser): über ein verstecktes Feld
      const t = document.createElement('textarea');
      t.value = text;
      t.style.position = 'fixed';
      t.style.opacity = '0';
      document.body.appendChild(t);
      t.select();
      const ok = document.execCommand('copy');
      t.remove();
      if (!ok) { zeige('Kopieren ging nicht. Bitte die Tabelle markieren und mit Strg+C kopieren.'); return; }
    }
    d.einstellungen.zeugnisListe = { ...wahl, spalten };
    speichern();
    zeige(spalten === 'noten'
      ? `${zeilen.length} Noten kopiert. In Excel die erste Notenzelle anklicken und einfügen (Strg+V).`
      : 'Tabelle kopiert. In Excel eine Zelle anklicken und einfügen (Strg+V), die Spalten bleiben getrennt.');
  }
</script>

<svelte:window onkeydown={tasten} />

<section class="karte zl">
  <div class="zeile kopfzeile nicht-drucken">
    <div class="pillen" role="group" aria-label="Reihenfolge">
      <span class="klein leise">Reihenfolge</span>
      <button class="pille" aria-pressed={wahl.reihe === 'nachname'} onclick={() => reiheSetzen('nachname')}>Nachname</button>
      <button class="pille" aria-pressed={wahl.reihe === 'vorname'} onclick={() => reiheSetzen('vorname')}>Vorname</button>
    </div>
    <span class="raum"></span>
    <button class="knopf haupt" onclick={() => kopieren('noten')}>Nur Noten kopieren</button>
    <button class="knopf" onclick={() => kopieren('alle')}>Ganze Tabelle kopieren</button>
    <button class="knopf leise" onclick={() => window.print()}>Drucken</button>
  </div>
  {#if fehlt}<p class="klein warn nicht-drucken">{fehlt === 1 ? 'Eine Endnote fehlt' : `${fehlt} Endnoten fehlen`} noch. Beim Kopieren bleibt die Zelle leer.</p>{/if}
  <p class="nur-drucken klein">{titel} · Stand {datumKurz(heuteISO())} · nur für die eigene Lehrkraft</p>
  <div class="tabwrap">
    <table class="zahl">
      <thead><tr><th class="nr">Nr.</th><th class="links">Nachname</th><th class="links">Vorname</th><th>{fos ? 'Punkte' : 'Note'}</th><th>Fehlz.</th><th class="links hw">Hinweis</th></tr></thead>
      <tbody>
        {#each zeilen as z (z.nr)}
          <tr>
            <td class="nr leise">{z.nr}</td>
            <td class="links"><button class="nm" onclick={() => (offen = z)}>{z.nachname}</button>{#if z.hinweis}<span class="hw-mobil klein" class:warn={z.hinweis.startsWith('über') || z.hinweis.startsWith('N ')}>{z.hinweis}</span>{/if}</td>
            <td class="links"><button class="nm" onclick={() => (offen = z)}>{z.vorname}</button></td>
            <td class="note" class:leer={z.note === ''} class:n={z.note === 'N'}>{z.note || '–'}</td>
            <td>{prozent(z.quote)}</td>
            <td class="links klein hw" class:warn={z.hinweis.startsWith('über') || z.hinweis.startsWith('N ')}>{z.hinweis}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  <p class="klein leise nicht-drucken">„Nur Noten“ legt die Noten in dieser Reihenfolge untereinander in die Zwischenablage, passend für eine vorhandene Notenspalte. Die genaue Form der Schul-Excel übernimmt L.E.O., sobald die Vorlage da ist. Fehlzeiten: Anteil der gehaltenen Stunden{archiv ? ' beim Abschluss des Halbjahres' : ' in diesem Halbjahr'}, auch entschuldigt, Verspätungen zählen nicht.</p>
</section>

{#if offen && erg}
  {@const z = offen}
  <div class="hintergrund nicht-drucken" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) offen = null; }}>
    <div class="dialog schweben sk" role="dialog" aria-label="Schülerkarte {z.vorname} {z.nachname}">
      <div class="zeile"><h2 class="raum">{z.vorname} {z.nachname}</h2><span class="klein leise">{titel}</span></div>
      <div class="kacheln">
        <div class="kachel"><span class="klein leise">Gesamt</span><b class="ber" class:warn={warnWert(erg.gesamt)}>{wertText(erg.gesamt)}</b></div>
        <div class="kachel"><span class="klein leise">Endnote</span><b class:n={z.note === 'N'}>{z.note || '–'}</b></div>
        <div class="kachel"><span class="klein leise">Fehlzeiten</span><b>{prozent(z.quote) || '–'}</b></div>
      </div>
      {#if z.hinweis}<p class="klein" class:warn={z.hinweis.startsWith('über') || z.hinweis.startsWith('N ')}>{z.hinweis}</p>{/if}
      <Rechenweg {erg} profil={quelle.profil} />
      <div class="zeile ende">
        <a class="knopf" href="/schueler/{z.sid}?kurs={kurs.id}">Ganze Schülerkarte</a>
        <span class="raum"></span>
        <button class="knopf haupt" onclick={() => (offen = null)}>Schließen</button>
      </div>
      <p class="klein leise tipp">↑/↓ blättert durch die Liste.</p>
    </div>
  </div>
{/if}

<style>
  .zl { display: flex; flex-direction: column; gap: 12px; }
  .kopfzeile { flex-wrap: wrap; gap: 8px; }
  .pillen { display: flex; align-items: center; gap: 6px; }
  .pillen .klein { margin-right: 4px; }
  .tabwrap { overflow-x: auto; }
  table { border-collapse: collapse; width: 100%; font-size: 14px; }
  th, td { padding: 8px 10px; border-bottom: 1px solid var(--leo-linie-fein); text-align: center; white-space: nowrap; }
  th { font-weight: 600; color: var(--leo-leise); font-size: var(--leo-text-s); background: var(--leo-flaeche-leise); }
  .links { text-align: left; }
  td.klein.links { white-space: normal; min-width: 200px; }
  .nr { width: 44px; }
  .note { font-weight: 700; font-size: 16px; }
  .note.leer { color: var(--leo-leise); font-weight: 400; }
  .note.n { color: var(--leo-warnung); }
  p { margin: 0; line-height: 1.5; }
  .hw-mobil { display: none; }
  button.nm { background: none; border: 0; padding: 0; font: inherit; color: var(--leo-akzent); font-weight: 600; text-align: left; cursor: pointer; }
  button.nm:hover { text-decoration: underline; }
  .sk { display: flex; flex-direction: column; gap: 12px; }
  .sk h2 { margin: 0; }
  .kacheln { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .kachel { border: 1px solid var(--leo-linie); border-radius: var(--leo-r-m); background: var(--leo-karte); padding: 10px 12px; display: flex; flex-direction: column; gap: 2px; }
  .kachel b { font-size: 20px; }
  .kachel b.ber { color: var(--leo-berechnet); }
  .kachel b.warn, .kachel b.n { color: var(--leo-warnung); }
  .ende { gap: 8px; }
  .tipp { text-align: right; }
  .nur-drucken { display: none; }
  @media print {
    .nicht-drucken { display: none !important; }
    button.nm { color: inherit; font-weight: 400; }
    .nur-drucken { display: block; }
    .zl { border: 0; padding: 0; }
  }
  @media (max-width: 720px) {
    .kopfzeile .raum { display: none; }
    .kopfzeile .knopf { flex: 1 1 auto; justify-content: center; }
    th, td { padding: 7px 6px; }
    .hw { display: none; }
    .nr { width: 28px; }
    .hw-mobil { display: block; white-space: normal; color: var(--leo-leise); max-width: 46vw; }
    .hw-mobil.warn { color: var(--leo-warnung); }
    .tipp { display: none; }
  }
</style>
