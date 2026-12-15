<script lang="ts">
  import type { Daten, UntisStand } from '$lib/typen';
  import { klassenTeile } from '$lib/untisimport/zusammenfuehren';
  let { d, check, tagWaehlen }: { tagWaehlen:(datum:string)=>void; d:Daten; check:NonNullable<UntisStand['datencheck']> } = $props();
  const norm = (s:string) => s.toLowerCase().replace(/\s+/g,'');
  const zeilen = $derived.by(() => {
    const personen = new Map(d.schueler.map(s => [s.id,s]));
    return check.klassen.map(k => {
      const ids = new Set<string>();
      for (const kurs of d.kurse) {
        if (!kurs.untis || kurs.archiviert) continue;
        const teile = klassenTeile(kurs.klasse).map(norm);
        if (!teile.includes(norm(k.klasse))) continue;
        for (const id of kurs.schueler) {
          const s = personen.get(id);
          if (s && (teile.length === 1 || norm(s.klasse ?? '') === norm(k.klasse))) ids.add(id);
        }
      }
      const liste = [...ids].map(id => personen.get(id)!);
      const luecken = liste.filter(s => !s.geburt || !s.untisId || !s.klasseSicher);
      return { ...k, lokal: ids.size, luecken };
    });
  });
  const pruefen = $derived(zeilen.filter(k => k.gemeldet === null || k.gemeldet !== k.lokal || k.luecken.length > 0).length);
</script>

<details class="check">
  <summary>
    <b>WebUntis-Datencheck</b>
    <span>{check.kurz ? 'Kurzabgleich' : 'Vollabgleich'} ab {check.ab.split('-').reverse().join('.')} · {pruefen} von {zeilen.length} Klassen prüfen</span>
  </summary>
  {#if check.warnungen.length}
    <p><b>Mit Bestätigung übernommen</b></p>
    {#each check.warnungen as w}<p class="warn">{w}</p>{/each}
  {/if}
  <h3>Klassenlisten</h3>
  <p>Vergleiche den letzten WebUntis-Bericht mit den aktuell gespeicherten Personen deiner Fachkurse. Öffne eine Klasse für fehlende Angaben.</p>
  {#each zeilen as k}
    <details class="reihe">
      <summary><b>{k.klasse}</b><span>{k.lokal} in L.E.O. · {k.gemeldet === null ? 'Kein nutzbarer Bericht' : k.gemeldet + ' im Bericht'} · {k.luecken.length} mit Datenlücken</span></summary>
      {#if k.gemeldet !== null}
        <p>Beim Abruf waren {k.vorher} Personen bekannt. Im Bericht waren {k.neu} weitere enthalten und {k.weg} bisherige fehlten.</p>
      {:else}
        <p>Die Vollständigkeit lässt sich nur mit einer Klassenliste prüfen. Lies bei Bedarf unten einen Export ein.</p>
      {/if}
      {#each k.luecken as s}
        <div class="person sensibel"><b>{s.nachname}, {s.vorname}</b>
          <span>{[!s.geburt && 'Geburtsdatum fehlt', !s.untisId && 'WebUntis-ID fehlt', !s.klasseSicher && 'Klasse unbestätigt'].filter(Boolean).join(' · ')}</span>
        </div>
      {/each}
    </details>
  {:else}
    <p>Keine Fachkurse im Abruf.</p>
  {/each}
  <h3>Klassenwechsel laut Bericht</h3>
  {#each check.wechsel as w}<p>{w.weg} · {w.anzahl}</p>
  {:else}<p>Keine Änderung einer zuvor bestätigten Klasse erkannt.</p>{/each}
  <h3>Klassenbuch und Stundenplan</h3>
  <div class="zahlen">
    <div><b>{check.unklar}</b>Einträge mit eigener Kennung ohne eindeutige Person</div>
    <div><b>{check.ohnePlan}</b>Einträge mit eigener Kennung außerhalb eigener Stunden</div>
    <div><b>{check.ohneStunde ?? '–'}</b>Fehlzeiten ohne passenden Termin oder bei Ausfall</div>
    <div><b>{check.planLuecken}</b>Nicht abrufbare Klassenpläne</div>
  </div>
  <p>{#if check.weg}{check.weg} von {check.vorher} bisherigen Fehlzeiteinträgen fehlen im Abruf. Auch verschobene Stunden können das erklären.{:else if check.vorher}Alle bisherigen Fehlzeiteinträge im Zeitraum ließen sich zuordnen.{:else}Für diesen Zeitraum gab es noch keine Fehlzeiteinträge zum Vergleich.{/if}</p>
  {#if check.ohnePlan || check.unklar || check.ohneStunde || check.planLuecken}
    {#if check.prueftage?.length}
      <details>
        <summary>Zur Tagesprüfung · {check.prueftage.length} {check.prueftage.length === 1 ? 'Tag' : 'Tage'}</summary>
        <div class="zeile wrap">
          {#each check.prueftage as datum}
            <button type="button" class="pille" onclick={() => tagWaehlen(datum)}>{datum.split('-').reverse().join('.')}</button>
          {/each}
        </div>
      </details>
    {/if}
    <p>Prüfe betroffene Tage in WebUntis. Als Klassenleitung kannst du auch ganztägige Fehlzeiten für Stunden anderer Lehrkräfte eingetragen haben.</p>
  {/if}
</details>

<style>
  .check { padding:14px; border:1px solid var(--leo-linie); border-radius:var(--leo-r-m); background:var(--leo-karte); font-size:14px; margin-block:12px }
  summary { cursor:pointer; padding:6px; color:var(--leo-akzent) }
  summary span { display:inline-block; margin-left:12px; color:var(--leo-tinte); line-height:1.55 }
  .reihe { border-top:1px solid var(--leo-linie-fein); padding-block:5px }
  .person { display:flex; flex-wrap:wrap; gap:4px 16px; padding:6px 12px }
  h3 { margin:20px 0 6px }
  p { line-height:1.5; margin:6px 0 10px }
  .zahlen { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:8px }
  .zahlen div { padding:12px; border-radius:var(--leo-r-m); background:var(--leo-akzent-hell) }
  .zahlen b { display:block; font-size:21px }
  .warn { color:var(--leo-warnung) }
  @media(max-width:1100px) { .zahlen { grid-template-columns:repeat(2,minmax(0,1fr)) } }
  @media(max-width:520px) { .zahlen { grid-template-columns:1fr } }
</style>
