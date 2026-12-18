<script lang="ts">
  // Ganzseitige Druckblätter der MEDIAN-Vorlagen (eigene Fassung): Grafiz, Placemat, Operatoren, Reflexion nach Klausur.
  // Schwarzweiß, nur Text und Linien. Namensfelder bleiben leer, es werden nie Daten der Klasse eingesetzt.
  import type { Karte } from '$lib/methodenkarten';
  let { k }: { k: Karte } = $props();
  const felder = $derived(Array.from({ length: k.felder ?? 4 }, (_, i) => i + 1));
  const oben = $derived(felder.slice(0, Math.ceil(felder.length / 2)));
  const unten = $derived(felder.slice(Math.ceil(felder.length / 2)));
  const ursachen = ['Flüchtigkeit', 'Wissenslücke', 'Aufgabe nicht verstanden', 'Zeit', 'Anderes'];
  const reihen = $derived(k.zeilen?.length ? k.zeilen : Array.from({ length: k.felder ?? 6 }, () => ({ a: '' })));
</script>

{#if k.art === 'grafiz'}
<article class="karte blatt" data-art="grafiz" aria-label="Grafiz-Blatt">
  <div class="kopfzeile">
    <div class="feld"><span class="etikett">Titel</span><b class="titel">{k.titel}</b></div>
    <div class="feld"><span class="etikett">Name/n</span></div>
  </div>
  {#if k.auftrag}<p class="auftrag"><b>Auftrag</b> {k.auftrag}</p>{/if}
  <div class="mitte">
    <div class="grafik"><span class="etikett">Grafische Umsetzung</span></div>
    <div class="notizen">
      <span class="etikett">Notizen</span>
      <p class="klein">Drei Kernaussagen:</p>
      <ol><li></li><li></li><li></li></ol>
      <p class="klein">Tipps und Hinweise für andere:</p>
    </div>
  </div>
  <div class="zusammen"><span class="etikett">Zusammenfassung in eigenen Worten</span></div>
  {#if k.fussnote}<small class="fuss">{k.fussnote}</small>{/if}
</article>
{:else if k.art === 'placemat'}
<article class="karte blatt" data-art="placemat" aria-label="Placemat-Blatt">
  <div class="kopfzeile einzeln">
    <div class="feld"><span class="etikett">Gruppe / Name/n</span></div>
  </div>
  {#if k.auftrag}<p class="auftrag"><b>Aufgabe</b> {k.auftrag}</p>{/if}
  {#if k.impulse}<p class="auftrag"><b>Impulse</b> {k.impulse}</p>{/if}
  <div class="reihe" style="--n:{oben.length}">{#each oben as n}<div class="aussen"><span class="etikett">Person {n}</span></div>{/each}</div>
  <div class="innen"><span class="etikett">Gemeinsames Ergebnis</span></div>
  {#if unten.length}<div class="reihe" style="--n:{unten.length}">{#each unten as n}<div class="aussen"><span class="etikett">Person {n}</span></div>{/each}</div>{/if}
  <ol class="schritte klein"><li>Jede Person schreibt in das eigene Feld.</li><li>Gemeinsam vergleichen und das Wichtigste in die Mitte schreiben.</li></ol>
  {#if k.fussnote}<small class="fuss">{k.fussnote}</small>{/if}
</article>
{:else if k.art === 'operatoren'}
<article class="karte blatt" data-art="operatoren" aria-label="Operatoren-Tabelle">
  <h3 class="kopfname">Operatoren: Was verlangt die Aufgabe?</h3>
  {#if k.auftrag}<p class="auftrag">{k.auftrag}</p>{/if}
  <table class="tab"><thead><tr><th>Operator</th><th>Das ist zu tun</th></tr></thead>
    <tbody>{#each k.zeilen ?? [] as z}<tr><th scope="row">{z.a}</th><td>{z.b ?? ''}</td></tr>{/each}</tbody></table>
  {#if k.fussnote}<small class="fuss">{k.fussnote}</small>{/if}
</article>
{:else}
<article class="karte blatt" data-art="klausurreflexion" aria-label="Reflexion nach Klausur oder Test">
  <div class="kopfzeile">
    <div class="feld"><span class="etikett">Reflexion nach Klausur oder Test</span></div>
    <div class="feld"><span class="etikett">Name · Datum</span></div>
  </div>
  {#if k.auftrag}<p class="auftrag">{k.auftrag}</p>{/if}
  <div class="kasten"><span class="etikett">1 · Meine Vorbereitung</span>
    <p class="klein">☐ Heft/Notizen durchgearbeitet  ☐ Übungsaufgaben  ☐ Karteikarten oder Quiz  ☐ mit anderen gelernt  ☐ erst kurz vorher begonnen</p>
    <p class="klein">Ich habe etwa ______ Stunden gelernt. Das lief gut / weniger gut:</p></div>
  <div class="kasten"><span class="etikett">2 · Mein Ergebnis</span>
    <p class="klein">Ich hatte mit ______ gerechnet. Ich habe ______ erreicht. Das überrascht mich / überrascht mich nicht, weil:</p></div>
  <div class="kasten wachse"><span class="etikett">3 · Fehleranalyse</span>
    <table class="tab"><thead><tr><th>Aufgabe</th><th>Was ist schiefgelaufen? (Ursache ankreuzen)</th><th>Das mache ich beim nächsten Mal</th></tr></thead>
      <tbody>{#each reihen as z}<tr><th scope="row">{z.a}</th><td class="klein">{#each ursachen as u}☐ {u}&nbsp;&nbsp;{/each}</td><td></td></tr>{/each}</tbody></table></div>
  <div class="kasten"><span class="etikett">4 · Meine drei Ziele bis zur nächsten Klausur</span>
    <ol class="ziele"><li></li><li></li><li></li></ol></div>
  {#if k.fussnote}<small class="fuss">{k.fussnote}</small>{/if}
</article>
{/if}

<style>
  .karte { background: #fff; color: #000; border: 1px solid #000; border-radius: 6px; padding: 10px 12px; line-height: 1.35; overflow-wrap: anywhere; min-width: 0; }
  .blatt { display: flex; flex-direction: column; gap: 8px; min-height: 420px; font-size: 14px; }
  .kopfzeile { display: grid; grid-template-columns: 1.4fr 1fr; gap: 8px; }
  .kopfzeile.einzeln { grid-template-columns: 1fr; }
  .feld, .grafik, .notizen, .zusammen, .kasten, .aussen, .innen { border: 1px solid #000; padding: 6px 8px; min-width: 0; }
  .feld { min-height: 2.6em; }
  .etikett { display: block; font-size: .78em; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; }
  .titel { display: block; font-size: 1.1em; }
  .mitte { flex: 1; display: grid; grid-template-columns: 2fr 1fr; gap: 8px; min-height: 220px; }
  .notizen ol, .ziele { margin: 4px 0 8px; padding-left: 1.4em; } .notizen li, .ziele li { min-height: 2.2em; border-bottom: 1px dotted #000; }
  .klein { margin: 6px 0 0; font-size: .85em; }
  .zusammen { flex: none; min-height: 7em; background-image: repeating-linear-gradient(transparent 0 1.7em, #999 1.7em calc(1.7em + 1px)); }
  .zusammen .etikett { background: #fff; display: inline-block; }
  .auftrag { margin: 0; }
  .fuss { color: #444; }
  .reihe { flex: 1; display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); gap: 8px; min-height: 110px; }
  .innen { flex: 1.3; min-height: 140px; border-width: 2px; }
  .schritte { margin: 0; padding-left: 1.3em; }
  .kopfname { margin: 0; font-size: 1.25em; }
  .tab { width: 100%; border-collapse: collapse; margin-top: 4px; }
  .tab th, .tab td { border: 1px solid #000; padding: 5px 7px; text-align: left; vertical-align: top; font-size: .92em; }
  .tab thead th { font-size: .8em; text-transform: uppercase; letter-spacing: .04em; }
  .tab tbody th { width: 28%; white-space: nowrap; }
  .tab tbody tr { height: 2.6em; }
  .kasten { break-inside: avoid; }
  .kasten.wachse { flex: 1; }
  .kasten .klein { margin: 4px 0 0; }

  @media print {
    .karte { border-radius: 0; break-inside: avoid; page-break-inside: avoid; }
    .blatt { min-height: 255mm; font-size: 11.5pt; }
  }
</style>
