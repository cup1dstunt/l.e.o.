<script lang="ts">
  // Selbst- und Partnereinschätzung eines Projekts (E295): Links je Mitglied, Mails, Antworten holen.
  import { untrack } from 'svelte';
  import { app, abgleich, speichern, zeige, dienstRufen } from '$lib/speicher.svelte';
  import { name, datumKurz, heuteISO } from '$lib/hilfen';
  import { schulAdresse, mailLink } from '$lib/nachschreiben';
  import { neueRundenId, schluesselpaar, fristIn, fristText, type GeheimeAntwort } from '$lib/selbst';
  import {
    peerRunde, peerGruppen, peerKriterien, peerUebernehmen, peerZahlen, peerVeraltet, peerMail,
    PEER_MAIL, PEER_ERINNERUNG, PEER_PLATZHALTER
  } from '$lib/peer';
  import type { Kurs, Projekt, Raster, Schueler } from '$lib/typen';

  let { kurs, projekt, raster, kn }: { kurs: Kurs; projekt: Projekt; raster: Raster; kn: (id: string) => string } = $props();
  const d = app.d!;

  const runde = $derived(projekt.peer);
  const zahlen = $derived(runde ? peerZahlen(runde) : null);
  const heute = heuteISO();
  const vorbei = $derived(!!runde && heute > runde.frist);
  const offen = $derived(!!runde && !runde.beendet && !vorbei);
  const mitglieder = $derived(
    Object.keys(runde?.links ?? {}).map((id) => d.schueler.find((s) => s.id === id)).filter((s): s is Schueler => !!s)
      .sort((a, b) => a.nachname.localeCompare(b.nachname, 'de'))
  );
  const anzahl = $derived(peerGruppen(projekt).reduce((a, g) => a + g.mitglieder.length, 0));
  const basis = $derived((d.einstellungen.selbstAdresse || (typeof location === 'undefined' ? '' : location.origin)).replace(/\/+$/, ''));

  let auf = $state(false);
  let fristTage = $state(7);
  let arbeitet = $state(false);
  let fehler = $state('');
  let listeOffen = $state(false);
  let textOffen = $state(false);
  let textArt = $state<'einladung' | 'erinnerung'>('einladung');
  let frage = $state<'beenden' | 'neu' | null>(null);

  async function mitFehler(f: () => Promise<void>) {
    fehler = '';
    arbeitet = true;
    try { await f(); } catch (e) { fehler = (e as Error).message; } finally { arbeitet = false; }
  }

  function erstellen() {
    return mitFehler(async () => {
      const ziel = projekt;
      const alt = ziel.peer;
      const neu = await peerRunde(
        { id: neueRundenId(), titel: ziel.titel, frist: fristIn(fristTage), basis, kurs, p: ziel, raster, paar: await schluesselpaar() }, kn
      );
      await dienstRufen('selbst/runde', { id: neu.runde.id, bogen: neu.bogen, links: neu.hashes });
      if (alt && !alt.beendet) await dienstRufen('selbst/beenden', { id: alt.id }).catch(() => {});
      ziel.peer = neu.runde;
      speichern();
      frage = null;
      zeige(`${neu.hashes.length} Links erstellt. Jetzt die Mails öffnen.`);
    });
  }

  function holen(still = false) {
    return mitFehler(async () => {
      const r = projekt.peer!;
      let a: { antworten: Record<string, { antwort: GeheimeAntwort; abgegeben: string }> };
      try {
        a = await dienstRufen('selbst/antworten', { id: r.id });
      } catch (e: any) {
        if (e.status === 404) { r.beendet ??= new Date().toISOString(); speichern(); throw new Error('Die Runde ist auf dem Server nicht mehr da. Die geholten Antworten bleiben hier.'); }
        throw e;
      }
      const neu = await peerUebernehmen(r, a.antworten);
      r.geholt = new Date().toISOString();
      speichern();
      if (!still || neu) zeige(neu ? `${neu} neue Einschätzung${neu === 1 ? '' : 'en'}` : 'Keine neuen Antworten');
    });
  }

  function beenden() {
    return mitFehler(async () => {
      const r = projekt.peer!;
      await dienstRufen('selbst/beenden', { id: r.id }).catch((e: any) => { if (e.status !== 404) throw e; });
      r.beendet = new Date().toISOString();
      frage = null;
      speichern();
      zeige('Runde beendet. Auf dem Server ist nichts mehr, die Antworten bleiben hier.');
    });
  }

  // Beim Öffnen des Projekts einmal still nachsehen
  let geholtFuer = '';
  $effect(() => {
    const r = runde;
    if (!r || r.beendet || !abgleich.verbunden || geholtFuer === r.id) return;
    geholtFuer = r.id;
    untrack(() => holen(true));
  });

  // ---------- Mails ----------
  const vorlagen = $derived({ einladung: d.einstellungen.peerMail ?? PEER_MAIL, erinnerung: d.einstellungen.peerErinnerung ?? PEER_ERINNERUNG });
  function mailFuer(s: Schueler, art: 'einladung' | 'erinnerung') {
    const m = peerMail(vorlagen[art], projekt, kurs, s);
    const an = schulAdresse(s, d.schueler);
    return { ...m, an, href: mailLink(an.adresse, m.betreff, m.text) };
  }
  function gesendet(s: Schueler, art: 'einladung' | 'erinnerung') {
    const l = projekt.peer?.links[s.id];
    if (!l) return;
    if (art === 'einladung') l.mail = new Date().toISOString(); else l.erinnert = new Date().toISOString();
    speichern();
  }
  async function kopieren(s: Schueler, art: 'einladung' | 'erinnerung') {
    const m = mailFuer(s, art);
    try {
      await navigator.clipboard.writeText(`An: ${m.an.adresse}\nBetreff: ${m.betreff}\n\n${m.text}`);
      gesendet(s, art);
      zeige('Mail kopiert, zum Einfügen in IServ');
    } catch { zeige('Kopieren ging nicht, bitte „Mail öffnen“ nutzen'); }
  }
  // Erst alle Einladungen, danach Erinnerungen an die Fehlenden (höchstens eine am Tag)
  const naechste = $derived.by(() => {
    if (!runde || !offen) return null;
    const ohne = mitglieder.find((s) => !runde.links[s.id].mail && !runde.antworten[s.id]);
    if (ohne) return { s: ohne, art: 'einladung' as const };
    const fehlt = mitglieder.find((s) => !runde.antworten[s.id] && !runde.links[s.id].erinnert?.startsWith(new Date().toISOString().slice(0, 10)));
    return fehlt ? { s: fehlt, art: 'erinnerung' as const } : null;
  });

  function vorlageAendern(feld: 'betreff' | 'text', wert: string) {
    if (textArt === 'einladung') d.einstellungen.peerMail = { ...vorlagen.einladung, [feld]: wert };
    else d.einstellungen.peerErinnerung = { ...vorlagen.erinnerung, [feld]: wert };
    speichern();
  }
  function vorlageZurueck() {
    if (textArt === 'einladung') delete d.einstellungen.peerMail; else delete d.einstellungen.peerErinnerung;
    speichern();
  }
  const eigeneVorlage = $derived(textArt === 'einladung' ? !!d.einstellungen.peerMail : !!d.einstellungen.peerErinnerung);
</script>

<section class="karte peer" data-test="peer">
  <button class="kopf" aria-expanded={auf} onclick={() => (auf = !auf)}>
    <span class="raum"><b>Selbst- und Partnereinschätzung</b></span>
    <span class="klein leise">
      {#if runde && zahlen}{zahlen.zurueck} von {zahlen.gesamt} zurück · {runde.beendet ? 'beendet' : vorbei ? 'Frist vorbei' : `bis ${fristText(runde.frist)}`}{:else}per Link{/if}
      {auf ? '▴' : '▾'}
    </span>
  </button>
  {#if auf}
    {#if !runde}
      <p class="klein leise">Jedes Mitglied bekommt einen eigenen Link per Mail und schätzt sich und die anderen der Gruppe ein: {peerKriterien(raster).map((k) => k.name).join(', ')}. Du siehst das neben deinen Stufen, die Note ändert es nicht. Der Server kann weder Namen noch Antworten lesen.</p>
      {#if !abgleich.verbunden}
        <p class="klein warn-text">Dafür muss dieses Gerät mit deinem Server verbunden sein, denn die Schüler öffnen den Bogen dort. <a href="/mehr#abgleich">Mehr › Daten und Geräte</a></p>
      {/if}
      <div class="zeile wrap">
        {@render fristWahl()}
        <div class="raum"></div>
        <button class="knopf haupt" disabled={arbeitet || !abgleich.verbunden || !anzahl} onclick={erstellen}>{arbeitet ? 'Erstelle …' : `Links für ${anzahl} erstellen`}</button>
      </div>
    {:else}
      {#if peerVeraltet(runde, projekt)}
        <p class="klein warn-text">Die Gruppen haben sich seit dem Start geändert. Die Links zeigen noch die alte Einteilung.</p>
      {/if}
      <div class="zeile wrap">
        {#if naechste}
          <a class="knopf haupt" href={mailFuer(naechste.s, naechste.art).href} onclick={() => gesendet(naechste.s, naechste.art)}>
            {naechste.art === 'einladung' ? 'Nächste Mail öffnen' : 'Erinnerung'} · {name(naechste.s)}
          </a>
        {/if}
        <div class="raum"></div>
        {#if !runde.beendet}<button class="knopf leise" disabled={arbeitet || !abgleich.verbunden} onclick={() => holen()}>{arbeitet ? 'Hole …' : 'Antworten holen'}</button>{/if}
      </div>
      {#if runde.geholt}<p class="klein leise">Zuletzt geholt am {datumKurz(runde.geholt.slice(0, 10))}. Die Ergebnisse stehen bei den Mitgliedern der Gruppe.</p>{/if}

      <button class="aufklapp" aria-expanded={listeOffen} onclick={() => (listeOffen = !listeOffen)}><b class="raum">Alle Mitglieder</b><span class="klein leise">{listeOffen ? '▴' : '▾'}</span></button>
      {#if listeOffen}
        <ul class="sliste">
          {#each mitglieder as s (s.id)}
            {@const l = runde.links[s.id]}
            {@const a = runde.antworten[s.id]}
            <li>
              <span class="raum"><b>{name(s)}</b>
                <span class="klein leise block">{a ? `abgegeben ${datumKurz(a.zeit.slice(0, 10))}` : l.erinnert ? `erinnert ${datumKurz(l.erinnert.slice(0, 10))}` : l.mail ? `Mail ${datumKurz(l.mail.slice(0, 10))}` : 'noch keine Mail'}</span></span>
              {#if a}<span class="marke ok">✓</span>
              {:else if offen}
                {@const art = l.mail ? 'erinnerung' : 'einladung'}
                <a class="knopf leise klein" href={mailFuer(s, art).href} onclick={() => gesendet(s, art)}>{art === 'einladung' ? 'Mail' : 'Erinnern'}</a>
                <button class="knopf leise klein" onclick={() => kopieren(s, art)}>kopieren</button>
              {/if}
            </li>
          {/each}
        </ul>
      {/if}
    {/if}

    <button class="aufklapp" aria-expanded={textOffen} onclick={() => (textOffen = !textOffen)}><b class="raum">Mailtext</b><span class="klein leise">{d.einstellungen.peerMail || d.einstellungen.peerErinnerung ? 'eigene Vorlage' : 'Standard'} {textOffen ? '▴' : '▾'}</span></button>
    {#if textOffen}
      <div class="mailtext">
        <div class="zeile">
          <button class="pille" aria-pressed={textArt === 'einladung'} onclick={() => (textArt = 'einladung')}>Einladung</button>
          <button class="pille" aria-pressed={textArt === 'erinnerung'} onclick={() => (textArt = 'erinnerung')}>Erinnerung</button>
        </div>
        {#key textArt}
          <label class="feld"><span>Betreff</span><input value={vorlagen[textArt].betreff} onchange={(e) => vorlageAendern('betreff', e.currentTarget.value)} /></label>
          <label class="feld"><span>Text</span><textarea rows="9" value={vorlagen[textArt].text} onchange={(e) => vorlageAendern('text', e.currentTarget.value)}></textarea></label>
        {/key}
        <p class="klein leise">Platzhalter: {PEER_PLATZHALTER.map((p) => `{${p}}`).join(' ')}. Jede Mail öffnet sich als Entwurf in deinem Mailprogramm.</p>
        {#if eigeneVorlage}<button class="knopf leise klein" onclick={vorlageZurueck}>Standard wiederherstellen</button>{/if}
      </div>
    {/if}

    {#if runde}
      <div class="zeile wrap">
        {#if frage === 'beenden'}
          <span class="klein">Die Links funktionieren dann nicht mehr. Geholte Antworten bleiben hier.</span>
          <button class="knopf leise warn" disabled={arbeitet} onclick={beenden}>Ja, beenden</button>
          <button class="knopf leise" onclick={() => (frage = null)}>Abbrechen</button>
        {:else if frage === 'neu'}
          <span class="klein">Neue Links für die jetzigen Gruppen. Die alten Links und die geholten Antworten ({zahlen?.zurueck}) werden verworfen.</span>
          {@render fristWahl()}
          <button class="knopf leise warn" disabled={arbeitet || !abgleich.verbunden || !anzahl} onclick={erstellen}>Ja, neu starten</button>
          <button class="knopf leise" onclick={() => (frage = null)}>Abbrechen</button>
        {:else}
          {#if !runde.beendet}<button class="knopf leise" onclick={() => (frage = 'beenden')}>Runde beenden …</button>{/if}
          <button class="knopf leise" onclick={() => (frage = 'neu')}>Neue Runde …</button>
        {/if}
      </div>
    {/if}
    {#if fehler}<p class="klein warn-text" role="status">{fehler}</p>{/if}
  {/if}
</section>

{#snippet fristWahl()}
  <div class="feld"><span>Zeit zum Ausfüllen</span>
    <div class="zeile">{#each [[3, '3 Tage'], [7, '1 Woche'], [14, '2 Wochen']] as [n, t]}<button class="pille" aria-pressed={fristTage === n} onclick={() => (fristTage = n as number)}>{t}</button>{/each}</div>
  </div>
{/snippet}

<style>
  .peer { display: flex; flex-direction: column; gap: 10px; }
  .peer p { margin: 0; }
  .kopf, .aufklapp { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 40px; background: none; border: 0; padding: 0; font: inherit; color: inherit; text-align: left; cursor: pointer; }
  .wrap { flex-wrap: wrap; gap: 10px; }
  .sliste { list-style: none; margin: 0; padding: 0; }
  .sliste li { display: flex; align-items: center; gap: 8px; padding: 6px 0; border-top: 1px solid var(--leo-linie-fein); }
  .block { display: block; }
  .mailtext { display: flex; flex-direction: column; gap: 8px; }
</style>
