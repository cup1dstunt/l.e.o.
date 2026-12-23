<script lang="ts">
  // Vertretungsblatt (P13, E158): was die Vertretung für eine Stunde braucht, ohne Noten.
  // Drei Wege: Link über den eigenen Server (verschlüsselt, Schlüssel nur im Link), Mail-Entwurf, Drucken bzw. PDF.
  import { page } from '$app/state';
  import { tick } from 'svelte';
  import Seitenkopf from '$lib/ui/Seitenkopf.svelte';
  import { app, speichern, zeige, dienstRufen } from '$lib/speicher.svelte';
  import { schuelerVon, isoDatum } from '$lib/hilfen';
  import { mailLink } from '$lib/nachschreiben';
  import { planFuer } from '$lib/sitzplan';
  import { naechsteStunde, vertretungsBlatt, vertretungsMail, neuerZugang, verschluesseln, vertretungsLink } from '$lib/vertretung';

  const d = app.d!;
  const kurs = $derived(d.kurse.find((k) => k.id === page.params.id));
  const startKurs = d.kurse.find((k) => k.id === page.params.id);
  const vorschlag = startKurs ? naechsteStunde(startKurs, d.stundenplan) : undefined;
  let datum = $state(vorschlag?.datum ?? isoDatum(new Date()));
  let beginn = $state(vorschlag?.beginn ?? '08:00');
  let ende = $state(vorschlag?.ende ?? '09:30');
  let raum = $state(vorschlag?.raum ?? '');
  let aufgabe = $state('');
  let hinweise = $state('');
  let mitSitzplan = $state(true);
  let mitStand = $state(true);
  let arbeitet = $state(false);
  let fehler = $state('');

  const liste = $derived(kurs ? schuelerVon(d, kurs) : []);
  const plan = $derived(kurs ? planFuer(kurs, raum || undefined) : undefined);
  const blatt = $derived(
    kurs ? vertretungsBlatt(d, kurs, liste, { datum, beginn, ende, ...(raum.trim() ? { raum: raum.trim() } : {}) }, { aufgabe, hinweise, mitSitzplan, mitStand }, plan) : undefined
  );
  const gespeichert = $derived(kurs?.vertretungen?.[datum]);
  const link = $derived(gespeichert ? vertretungsLink(gespeichert.basis, gespeichert.id, gespeichert.schluessel) : '');
  const tagLang = $derived(new Date(datum + 'T12:00').toLocaleDateString('de-DE', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' }));
  const mail = $derived(blatt ? vertretungsMail(blatt, link || undefined) : undefined);

  async function mitFehler(f: () => Promise<void>) {
    fehler = '';
    arbeitet = true;
    try { await f(); } catch (e) { fehler = (e as Error).message; } finally { arbeitet = false; }
  }

  /** Link erstellen oder (bei gleichem Tag) mit dem aktuellen Stand neu ablegen; der Link bleibt dann gleich. */
  function teilen() {
    return mitFehler(async () => {
      if (!kurs || !blatt) return;
      if (!blatt.aufgabe) throw new Error('Bitte zuerst die Aufgabe für die Stunde eintragen.');
      const z = gespeichert ?? { ...neuerZugang(), basis: (d.einstellungen.selbstAdresse || location.origin).replace(/\/+$/, ''), erstellt: new Date().toISOString() };
      const g = await verschluesseln(blatt, z.id, z.schluessel);
      await dienstRufen('vertretung/ablegen', { id: z.id, bis: datum, ...g });
      kurs.vertretungen ??= {};
      kurs.vertretungen[datum] = z;
      for (const t of Object.keys(kurs.vertretungen)) if (t < isoDatum(new Date())) delete kurs.vertretungen[t];
      speichern();
      zeige(gespeichert ? 'Blatt aktualisiert, der Link bleibt gleich.' : 'Link erstellt. Er gilt bis zum Ende des Tages.');
    });
  }
  function zurueckziehen() {
    return mitFehler(async () => {
      if (!kurs || !gespeichert) return;
      await dienstRufen('vertretung/loeschen', { id: gespeichert.id }).catch((e: any) => { if (e.status !== 404) throw e; });
      delete kurs.vertretungen![datum];
      speichern();
      zeige('Link zurückgezogen. Er geht nicht mehr.');
    });
  }
  async function kopieren() {
    try { await navigator.clipboard.writeText(link); zeige('Link kopiert.'); } catch { zeige('Kopieren ging nicht. Bitte den Link markieren.'); }
  }
  async function drucken() {
    await tick();
    window.print();
  }
</script>

<svelte:head>
  <title>{kurs?.name ?? 'Klasse'} · Vertretung</title>
  <style>@page { size: A4; margin: 12mm; }</style>
</svelte:head>

{#if !kurs || !blatt}
  <Seitenkopf titel="Klasse nicht gefunden" zurueck={{ href: '/klassen', text: 'Klassen' }} />
{:else}
  <Seitenkopf titel="Vertretung" info="{blatt.klasse} · {blatt.fach}" zurueck={{ href: `/kurs/${kurs.id}`, text: 'Notenbuch' }} klein>
    {#snippet rechts()}
      <button class="knopf" onclick={drucken}>Drucken<span class="lang">&nbsp;/ PDF</span></button>
    {/snippet}
  </Seitenkopf>

  <div class="seite">
    <section class="karte eingabe nicht-drucken">
      <div class="felder">
        <label class="feld"><span>Tag</span><input type="date" bind:value={datum} /></label>
        <label class="feld"><span>von</span><input type="time" bind:value={beginn} /></label>
        <label class="feld"><span>bis</span><input type="time" bind:value={ende} /></label>
        <label class="feld"><span>Raum</span><input bind:value={raum} placeholder="–" /></label>
      </div>
      {#if vorschlag}<p class="klein leise">Vorgeschlagen ist die nächste Stunde der Klasse laut Stundenplan.</p>{/if}
      <label class="feld"><span>Aufgabe für die Stunde</span><textarea rows="4" bind:value={aufgabe} placeholder="z. B. Buch S. 112, Aufgaben 1–3 in Einzelarbeit, Ergebnisse abfotografieren"></textarea></label>
      <label class="feld"><span>Hinweise <span class="leise">(freiwillig)</span></span><textarea rows="2" bind:value={hinweise} placeholder="z. B. Laptops im Schrank hinten, Ali darf früher gehen"></textarea></label>
      <div class="zeile umbruch">
        <label class="zeile schalter"><input type="checkbox" bind:checked={mitSitzplan} /> Sitzplan</label>
        <label class="zeile schalter"><input type="checkbox" bind:checked={mitStand} /> Wo wir stehen</label>
        <span class="klein leise">Noten, Notizen und Fehlzeiten stehen nie auf dem Blatt.</span>
      </div>
    </section>

    <section class="karte teilen nicht-drucken">
      <h2>Weitergeben</h2>
      {#if link}
        <div class="linkzeile"><input readonly value={link} onfocus={(e) => (e.currentTarget as HTMLInputElement).select()} /><button class="knopf" onclick={kopieren}>Kopieren</button></div>
        <p class="klein leise">Gilt bis {tagLang}. Änderungen oben sieht die Vertretung erst nach „Aktualisieren“.</p>
      {:else}
        <p class="klein leise">Der Link öffnet das Blatt am Handy, mit Sitzplan und Namensliste zum Abhaken. Dein Gerät verschlüsselt das Blatt; der Server sieht keine Namen, der Schlüssel steht nur im Link. Nach dem Tag ist der Link weg.</p>
      {/if}
      <div class="zeile umbruch">
        <button class="knopf haupt" onclick={teilen} disabled={arbeitet}>{link ? 'Aktualisieren' : 'Link erstellen'}</button>
        {#if mail}<a class="knopf" href={mailLink('', mail.betreff, mail.text)} title="Öffnet dein Mailprogramm, nichts wird gesendet">Mail-Entwurf{link ? ' mit Link' : ''}</a>{/if}
        {#if link}<button class="knopf" onclick={zurueckziehen} disabled={arbeitet}>Link zurückziehen</button>{/if}
      </div>
      {#if fehler}<p class="fehler klein">{fehler}{fehler.includes('Abgleich') ? '. Ohne Server gehen Mail-Entwurf und PDF trotzdem.' : ''}</p>{/if}
    </section>

    <article class="blatt">
      <header class="bkopf">
        <div><span class="marke">Vertretung</span><h1>{blatt.klasse} · {blatt.fach}</h1><p>{tagLang}, {blatt.beginn}–{blatt.ende}{blatt.raum ? ` · Raum ${blatt.raum}` : ''}</p></div>
        <div class="klein leise rechts">{#if blatt.lehrkraft}{blatt.lehrkraft}<br />{/if}{blatt.schueler.length} Schüler</div>
      </header>
      <section class="teil aufgabe"><h2>Aufgabe für die Stunde</h2><p class="pre">{blatt.aufgabe || 'Noch keine Aufgabe eingetragen.'}</p></section>
      {#if blatt.stand || blatt.hausaufgabe}
        <section class="teil"><h2>Wo wir stehen</h2>{#if blatt.stand}<p>{blatt.stand}</p>{/if}{#if blatt.hausaufgabe}<p><span class="leise">Hausaufgabe zur Stunde:</span> {blatt.hausaufgabe}</p>{/if}</section>
      {/if}
      {#if blatt.hinweise}<section class="teil"><h2>Hinweise</h2><p class="pre">{blatt.hinweise}</p></section>{/if}
      {#if blatt.sitz}
        <section class="teil sitzteil">
          <h2>Sitzplan</h2>
          <!-- svelte-ignore a11y_no_noninteractive_tabindex (EF8: verschiebbarer Bereich muss per Tastatur erreichbar sein) -->
          <div class="sitz" tabindex="0" role="region" aria-label="Sitzplan, seitlich verschiebbar"><div class="raster" style="grid-template-columns:{blatt.sitz.spalten};grid-template-rows:{blatt.sitz.reihen}">
            {#each blatt.sitz.plaetze as p}<div class="platz" class:leer={!p.name} style="grid-column:{p.s};grid-row:{p.r}">{p.name || 'frei'}</div>{/each}
          </div></div>
          <div class="tafel">vorne · Tafel</div>
        </section>
      {/if}
      <section class="teil">
        <h2>Anwesenheit</h2>
        <ul class="namen">{#each blatt.schueler as n}<li><span class="kast"></span>{n}</li>{/each}</ul>
      </section>
    </article>
  </div>
{/if}

<style>
  .seite { padding: 16px 24px 80px; display: flex; flex-direction: column; gap: 14px; max-width: calc(980px * var(--leo-weit, 1)); }
  .eingabe, .teilen { display: flex; flex-direction: column; gap: 10px; }
  .felder { display: grid; grid-template-columns: 1.4fr 1fr 1fr 1fr; gap: 10px; }
  .feld { display: flex; flex-direction: column; gap: 4px; }
  .feld > span { font-size: var(--leo-text-s); color: var(--leo-leise); }
  .feld input, .feld textarea { font: inherit; padding: 8px 10px; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-m); background: var(--leo-karte); color: var(--leo-tinte); min-height: 40px; }
  .feld textarea { resize: vertical; }
  .feld input { min-width: 0; width: 100%; }
  .felder > * { min-width: 0; }
  .umbruch { flex-wrap: wrap; gap: 12px; }
  .schalter input { width: 20px; height: 20px; accent-color: var(--leo-akzent); }
  .teilen h2, .teil h2 { font-size: var(--leo-text-m); margin: 0; }
  .linkzeile { display: flex; gap: 8px; }
  .linkzeile input { flex: 1; min-width: 0; font: inherit; font-size: var(--leo-text-s); padding: 8px 10px; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-m); background: var(--leo-papier); color: var(--leo-tinte); }
  .fehler { color: var(--leo-rot, #b3261e); margin: 0; }
  .blatt { background: var(--leo-karte); border: 1px solid var(--leo-linie); border-radius: var(--leo-r-l); padding: 18px 20px; display: flex; flex-direction: column; gap: 14px; }
  .bkopf { display: flex; justify-content: space-between; gap: 12px; }
  .bkopf h1 { font-size: var(--leo-text-xl); margin: 4px 0 2px; }
  .bkopf p { margin: 0; }
  .rechts { text-align: right; }
  .marke { display: inline-block; font-size: var(--leo-text-xs); font-weight: 650; color: var(--leo-akzent); background: var(--leo-akzent-hell); border-radius: 999px; padding: 2px 10px; }
  .teil { display: flex; flex-direction: column; gap: 6px; }
  .teil p { margin: 0; }
  .aufgabe { background: var(--leo-akzent-hell); border-radius: var(--leo-r-m); padding: 12px 14px; }
  .pre { white-space: pre-wrap; }
  .sitz { overflow-x: auto; }
  .raster { display: grid; min-width: max-content; }
  .platz { border: 1px solid var(--leo-linie); border-radius: 6px; padding: 4px; font-size: var(--leo-text-xs); text-align: center; min-height: 38px; display: flex; align-items: center; justify-content: center; line-height: 1.2; }
  .platz.leer { color: var(--leo-leise); border-style: dashed; }
  .tafel { text-align: center; font-size: var(--leo-text-xs); color: var(--leo-leise); border-top: 3px solid var(--leo-linie); padding-top: 4px; margin-top: 6px; }
  .namen { list-style: none; padding: 0; margin: 0; columns: 2 220px; column-gap: 20px; }
  .namen li { break-inside: avoid; display: flex; align-items: center; gap: 10px; min-height: 30px; border-bottom: 1px solid var(--leo-linie-fein); }
  .kast { width: 14px; height: 14px; border: 1.5px solid var(--leo-leise); border-radius: 3px; flex: none; }
  @media (max-width: 900px) { .seite { padding: 12px 16px 80px; } }
  @media (max-width: 600px) { .felder { grid-template-columns: 1fr 1fr; } }
  @media (max-width: 480px) { .lang { display: none; } }
  @media print {
    :global(nav), :global(.kopf) { display: none !important; }
    :global(main) { margin: 0 !important; padding: 0 !important; }
    :global(body) { background: #fff !important; }
    .nicht-drucken { display: none !important; }
    .seite { padding: 0; max-width: none; }
    .blatt { border: 0; padding: 0; }
    .aufgabe { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .sitzteil { break-inside: avoid; }
  }
</style>
