<script lang="ts">
  // Für die Person, die den Briefkasten betreut (E265): LUSD-Export wählen, klassen.json herunterladen, auf den Server legen.
  import { mappeAusDatei, blattZeilen, istZip, istOle, textDekodieren } from '$lib/xlsx';
  import { tabelleLesen } from '$lib/tabellenwerte';
  import { klassenAus, DATEINAME, type Ergebnis } from '$lib/klassenlisten';
  import { heuteISO } from '$lib/hilfen';

  let ergebnis = $state.raw<Ergebnis | null>(null);
  let fehler = $state('');

  async function lesen(e: Event) {
    const feld = e.currentTarget as HTMLInputElement;
    const f = feld.files?.[0];
    feld.value = '';
    if (!f) return;
    fehler = ''; ergebnis = null;
    try {
      const b = new Uint8Array(await f.arrayBuffer());
      let zeilen: Record<string, string>[];
      if (!istZip(b) && !istOle(b) && !/\.xlsx?$/i.test(f.name)) zeilen = tabelleLesen(textDekodieren(b));
      else {
        const m = await mappeAusDatei(b, f.name);
        if ('fehler' in m) { fehler = m.fehler; return; }
        zeilen = m.blaetter[0] ? blattZeilen(m.blaetter[0]) : [];
      }
      const r = klassenAus(zeilen, heuteISO());
      if ('fehler' in r) fehler = r.fehler; else ergebnis = r;
    } catch { fehler = 'Die Datei ließ sich nicht lesen.'; }
  }
  function laden() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(ergebnis!.datei)], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: DATEINAME });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
</script>

<details data-test="klassendatei">
  <summary>Klassenlisten für den Briefkasten vorbereiten</summary>
  <p class="klein leise">Nur für die Person, die den Briefkasten betreut. Wähle den LUSD-Export (.xlsx oder .csv). Die Datei wird nur hier im Browser gelesen. In <code>{DATEINAME}</code> stehen nur Klasse, Vorname und Nachname.</p>
  <label class="klein">LUSD-Export<input type="file" accept=".csv,.txt,.xlsx" onchange={lesen} /></label>
  {#if ergebnis}
    {@const r = ergebnis}
    <p class="klein" role="status"><b>{r.datei.klassen.length} {r.datei.klassen.length === 1 ? 'Klasse' : 'Klassen'}, {r.anzahl} {r.anzahl === 1 ? 'Person' : 'Personen'}.</b>
      {#if r.abgegangen} {r.abgegangen} mit erreichtem Abgang weggelassen.{/if}
      {#if r.ohneName} {r.ohneName} Zeilen ohne Namen weggelassen.{/if}
      {#if r.ohneKlasse} {r.ohneKlasse} Zeilen ohne Klasse weggelassen.{/if}</p>
    <p class="klein leise">{r.datei.klassen.map((k) => `${k.name} (${k.namen.length})`).join(', ')}</p>
    <div><button class="knopf" type="button" onclick={laden}>{DATEINAME} herunterladen</button></div>
    <p class="klein leise">Danach auf dem Schulserver in den Ordner <code>klassen</code> neben <code>docker-compose.yml</code> legen. Ein Neustart ist nicht nötig. Die heruntergeladene Datei anschließend vom Rechner löschen.</p>
  {/if}
  {#if fehler}<p class="klein warn-text" role="alert">{fehler}</p>{/if}
</details>

<style>
  details { margin-top: 12px; }
  summary { cursor: pointer; }
  label { display: grid; gap: 4px; }
</style>
