<script lang="ts">
  // Zeugnisliste (E143, Backlog P3/Q13): Endnoten einer Klasse zum Abschreiben, Kopieren in die Excel der Schule oder Drucken.
  // Nur für die eigene Lehrkraft, L.E.O. teilt nichts (E29, E33). Die genaue Form der Schul-Excel folgt, sobald sie vorliegt.
  import type { HalbjahrArchiv, Kurs } from '$lib/typen';
  import { app, speichern, zeige } from '$lib/speicher.svelte';
  import { zeugnisZeilen, zeugnisText, prozent, archivAlsKurs, type Reihe, type ZeugnisZeile } from '$lib/halbjahr';
  import { heuteISO, datumKurz } from '$lib/hilfen';
  import { rechne, zahl, bestanden } from '$lib/rechnen';
  import Rechenweg from '$lib/ui/Rechenweg.svelte';
  import { mappeAusDatei } from '$lib/xlsx';
  import { zeugnisInNoten } from '$lib/bildungsgang';
  import { schulExcelLesen, wahlBilden, excelSpalte, excelSpaltenText, ohneExcel, zielZelle, type ExcelNote } from '$lib/schulexcel';

  let { kurs, archiv, titel }: { kurs: Kurs; archiv?: HalbjahrArchiv; titel: string } = $props();
  const d = app.d!;
  const wahl = $derived(d.einstellungen.zeugnisListe ?? { reihe: 'nachname' as Reihe, spalten: 'alle' as const });
  const zeilen = $derived(zeugnisZeilen(d, kurs, archiv, wahl.reihe));
  // Halbjahresnote in Punkten nur in FOS-Klassen; KA-Klassen mit Punkten geben Noten 1–6 (E213)
  const fos = $derived(!zeugnisInNoten({ klasse: kurs.klasse, profil: archiv?.profil ?? kurs.profil }));
  const rechenFos = $derived((archiv?.profil ?? kurs.profil) === 'FOS');
  const fehlt = $derived(zeilen.filter((z) => z.note === '').length);

  // Name antippen: Schülerkarte als Kachel über der Liste (nur lesen), mit Weg zur ganzen Karte
  const quelle = $derived(archiv ? archivAlsKurs(kurs, archiv) : kurs);
  let offen = $state<ZeugnisZeile | null>(null);
  const erg = $derived(offen ? rechne(quelle, offen.sid) : null);
  // Gesamt wie im Rechenweg darunter (FOS ganze Punkte, OSZ zwei Stellen); die Teile stehen im Rechenweg
  const wertText = (x: number | null) => (x === null ? '–' : rechenFos || Number.isInteger(x) ? String(x) : zahl(x));
  const warnWert = (x: number | null) => x !== null && !bestanden(quelle.profil, x);
  function tasten(e: KeyboardEvent) {
    if (!offen) return;
    if (e.key === 'Escape') offen = null;
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const i = zeilen.findIndex((z) => z.sid === offen!.sid) + (e.key === 'ArrowDown' ? 1 : -1);
      if (zeilen[i]) { offen = zeilen[i]; e.preventDefault(); }
    }
  }

  // ---------- Schul-Excel (P3, E170) ----------
  // Die Datei wird nur im Gerät gelesen (Werte, keine Makros) und nicht gespeichert; gemerkt wird nur die Zuordnung.
  const sx = $derived(kurs.schulExcel);
  let eingabe = $state<HTMLInputElement>();
  let liest = $state(false);
  let ansichtWahl = $state<'liste' | 'excel' | null>(null);
  const ansicht = $derived(ansichtWahl ?? (kurs.schulExcel ? 'excel' : 'liste'));
  const exNoten = $derived.by(() => {
    const ids = archiv?.schueler ?? kurs.schueler;
    const end = archiv?.endnoten ?? kurs.endnoten;
    const nv = archiv ? archiv.nVermerk : kurs.nVermerk;
    return new Map<string, ExcelNote>(ids.map((id) => [id, { note: end[id] !== undefined ? String(end[id]) : '', n: !!nv?.[id] }]));
  });
  const nameVon = (sid: string) => { const s = d.schueler.find((x) => x.id === sid); return s ? `${s.nachname}, ${s.vorname}` : '?'; };
  const exZeilen = $derived(sx ? excelSpalte(sx, exNoten, nameVon) : []);
  const exOhne = $derived(sx ? ohneExcel(sx, archiv?.schueler ?? kurs.schueler) : []);
  const fachblatt = $derived(sx?.faecher.find((f) => f.blatt === sx.blatt));
  const profilPasst = $derived(!sx || (sx.bildungsgang === 'F') === fos);

  async function excelLesen() {
    const f = eingabe?.files?.[0];
    if (!f) return;
    liest = true;
    try {
      const m = await mappeAusDatei(new Uint8Array(await f.arrayBuffer()), f.name);
      if ('fehler' in m) { zeige(m.fehler); return; }
      const x = schulExcelLesen(m);
      if ('fehler' in x) { zeige(x.fehler); return; }
      const ids = archiv?.schueler ?? kurs.schueler;
      const sch = ids.map((id) => d.schueler.find((s) => s.id === id)).filter((s) => !!s);
      kurs.schulExcel = wahlBilden(x, f.name, kurs, sch, kurs.schulExcel);
      speichern();
      const n = kurs.schulExcel.reihe.filter(Boolean).length;
      ansichtWahl = 'excel';
      zeige(`Schul-Excel gelesen: ${n} von ${ids.length} Schülern zugeordnet.`);
    } finally {
      liest = false;
      if (eingabe) eingabe.value = '';
    }
  }
  function exSetzen(teil: { blatt?: string; hj?: number }) {
    if (!kurs.schulExcel) return;
    kurs.schulExcel = { ...kurs.schulExcel, ...teil };
    speichern();
  }
  async function inZwischenablage(text: string): Promise<boolean> {
    try { await navigator.clipboard.writeText(text); return true; } catch {
      const t = document.createElement('textarea');
      t.value = text; t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select();
      const ok = document.execCommand('copy'); t.remove();
      return ok;
    }
  }
  async function excelKopieren() {
    if (!sx) return;
    if (!(await inZwischenablage(excelSpaltenText(exZeilen)))) { zeige('Kopieren ging nicht. Bitte die Werte von Hand übertragen.'); return; }
    zeige(`Kopiert. In der Schul-Excel Blatt „${sx.blatt.trim()}“, Zelle ${zielZelle(sx.hj)} anklicken und einfügen (Strg+V).`);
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
    <div class="pillen" role="group" aria-label="Ansicht">
      <button class="pille" aria-pressed={ansicht === 'liste'} onclick={() => (ansichtWahl = 'liste')}>Liste</button>
      <button class="pille" aria-pressed={ansicht === 'excel'} onclick={() => (ansichtWahl = 'excel')}>Schul-Excel</button>
    </div>
    {#if ansicht === 'liste'}
      <div class="pillen" role="group" aria-label="Reihenfolge">
        <span class="klein leise">Reihenfolge</span>
        <button class="pille" aria-pressed={wahl.reihe === 'nachname'} onclick={() => reiheSetzen('nachname')}>Nachname</button>
        <button class="pille" aria-pressed={wahl.reihe === 'vorname'} onclick={() => reiheSetzen('vorname')}>Vorname</button>
      </div>
      <span class="raum"></span>
      <button class="knopf haupt" onclick={() => kopieren('noten')}>Nur Noten kopieren</button>
      <button class="knopf" onclick={() => kopieren('alle')}>Ganze Tabelle kopieren</button>
      <button class="knopf leise" onclick={() => window.print()}>Drucken</button>
    {/if}
  </div>
  {#if fehlt}<p class="klein warn nicht-drucken">{fehlt === 1 ? 'Eine Endnote fehlt' : `${fehlt} Endnoten fehlen`} noch. Beim Kopieren bleibt die Zelle leer.</p>{/if}
  {#if ansicht === 'excel'}
  <div class="sx nicht-drucken">
    <input type="file" accept=".xlsm,.xlsx,application/vnd.ms-excel.sheet.macroEnabled.12,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" bind:this={eingabe} onchange={excelLesen} hidden />
    {#if !sx}
      <div class="zeile">
        <span class="raum klein leise">Wähle die Notentabelle der Schule für diese Klasse (.xlsm mit Blatt „Namen“). L.E.O. ordnet die Noten genau den Zeilen dort zu. Die Datei wird nur in diesem Gerät gelesen, nichts wird hochgeladen, geteilt oder in die Datei geschrieben.</span>
        <button class="knopf" disabled={liest} onclick={() => eingabe?.click()}>{liest ? 'Liest …' : 'Schul-Excel wählen'}</button>
      </div>
    {:else}
      <div class="zeile sx-kopf">
        <b>Schul-Excel</b>
        <span class="klein leise">{sx.datei}</span>
        <span class="raum"></span>
        <button class="knopf leise" disabled={liest} onclick={() => eingabe?.click()}>Neu einlesen</button>
      </div>
      <div class="zeile sx-wahl">
        <label class="klein">Blatt
          <select class="eingabe kl" value={sx.blatt} onchange={(e) => exSetzen({ blatt: (e.currentTarget as HTMLSelectElement).value })}>
            {#each sx.faecher as f (f.blatt)}<option value={f.blatt}>{f.kuerzel}{f.zeugnis !== f.kuerzel ? ` · ${f.zeugnis}` : ''}</option>{/each}
          </select>
        </label>
        <div class="pillen" role="group" aria-label="Halbjahr der Ausbildung">
          <span class="klein leise">Halbjahr</span>
          {#each Array.from({ length: sx.halbjahre }, (_, i) => i + 1) as h (h)}
            <button class="pille" aria-pressed={sx.hj === h} onclick={() => exSetzen({ hj: h })}>{h}.</button>
          {/each}
        </div>
        <span class="raum"></span>
        <button class="knopf haupt" onclick={excelKopieren}>Für Schul-Excel kopieren</button>
      </div>
      <p class="klein">Einfügen in Blatt <b>{sx.blatt.trim()}</b>{fachblatt && fachblatt.zeugnis !== fachblatt.kuerzel ? ` (${fachblatt.zeugnis})` : ''}, Zelle <b>{zielZelle(sx.hj)}</b>. Das füllt „Note“ und „min.70%“ des {sx.hj}. Halbjahres; N bei „min.70%“ kommt aus dem Konferenzbeschluss.</p>
      {#if !profilPasst}<p class="klein warn">Die Excel ist {sx.bildungsgang === 'F' ? 'eine FOS-Tabelle (0–15 Punkte)' : 'keine FOS-Tabelle (Noten 1–6)'}, die Klasse gibt aber {fos ? 'Punkte 0–15' : 'Noten 1–6'}. Bitte die Datei prüfen.</p>{/if}
      {#if exOhne.length}<p class="klein warn">Nicht in der Excel gefunden: {exOhne.map(nameVon).join('; ')}. Diese Noten bitte von Hand eintragen.</p>{/if}
      <div class="tabwrap">
        <table class="zahl">
          <thead><tr><th class="nr">Zeile</th><th class="links">Name</th><th>{sx.bildungsgang === 'F' ? 'Punkte' : 'Note'}</th><th>min.70%</th><th class="links hw">Hinweis</th></tr></thead>
          <tbody>
            {#each exZeilen as z (z.zeile)}
              <tr class:fremd={!z.sid}>
                <td class="nr leise">{z.zeile}</td>
                <td class="links">{z.name || '–'}</td>
                <td class="note sensibel" class:leer={z.note === ''}>{z.note || '–'}</td>
                <td class="note n">{z.min70}</td>
                <td class="links klein hw" class:warn={!!z.hinweis && z.hinweis !== 'verlassen (laut Excel)'}>{z.hinweis}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  </div>
  {:else}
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
            <td class="note sensibel" class:leer={z.note === ''} class:n={z.note === 'N'}>{z.note || '–'}</td>
            <td>{prozent(z.quote)}</td>
            <td class="links klein hw" class:warn={z.hinweis.startsWith('über') || z.hinweis.startsWith('N ')}>{z.hinweis}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  <p class="klein leise nicht-drucken">„Nur Noten“ legt die Noten in dieser Reihenfolge untereinander in die Zwischenablage, passend für eine vorhandene Notenspalte. Für die Notentabelle der Schule: Ansicht „Schul-Excel“. Fehlzeiten: Anteil der gehaltenen Stunden{archiv ? ' beim Abschluss des Halbjahres' : ' in diesem Halbjahr'}, auch entschuldigt, Verspätungen zählen nicht.</p>
  {/if}
</section>

{#if offen && erg}
  {@const z = offen}
  <div class="hintergrund nicht-drucken" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) offen = null; }}>
    <div class="dialog schweben sk" role="dialog" aria-label="Schülerkarte {z.vorname} {z.nachname}">
      <div class="zeile"><h2 class="raum">{z.vorname} {z.nachname}</h2><span class="klein leise">{titel}</span></div>
      <div class="kacheln">
        <div class="kachel"><span class="klein leise">Gesamt</span><b class="ber sensibel" class:warn={warnWert(erg.gesamt)}>{wertText(erg.gesamt)}</b></div>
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
  .sx { display: flex; flex-direction: column; gap: 10px; }
  .sx .zeile { flex-wrap: wrap; gap: 8px; }
  .sx-wahl label { display: flex; align-items: center; gap: 6px; }
  .sx-wahl select { border: 1px solid var(--leo-linie); border-radius: var(--leo-r-s); background: var(--leo-karte); padding: 6px 8px; max-width: 100%; }
  .sx-wahl .pillen { flex-wrap: wrap; }
  tr.fremd td { color: var(--leo-leise); }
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
