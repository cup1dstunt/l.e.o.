<script lang="ts">
  // Testseite für den Entwicklungstest (E251): Fragenkatalog zum Abhaken, Fehler direkt melden, Zusammenfassung kopieren.
  // Der Stand liegt in `einstellungen.testStand` (nur Test, keine Namen, keine Schülerdaten).
  import Seitenkopf from '$lib/ui/Seitenkopf.svelte';
  import { app, speichern, zeige } from '$lib/speicher.svelte';
  import { version } from '$lib/version';
  import { KATALOG, teststand, zusammenfassung, fruehereEintraege, type TestStatus } from '$lib/testkatalog';

  const d = app.d!;
  const stand = $derived(teststand(d.einstellungen));
  const frueher = $derived(fruehereEintraege(d.einstellungen));
  const feedbackAn = $derived(!!d.einstellungen.feedbackDev);
  let offen = $state<string | null>(KATALOG[0]?.id ?? null);
  let nurOffene = $state(false);

  function setzen(id: string, s: TestStatus) {
    const t = (d.einstellungen.testStand ??= {});
    // Zweiter Tipp auf denselben Status nimmt ihn zurück
    if (t[id]?.s === s) delete t[id];
    else t[id] = { s, n: t[id]?.n, t: new Date().toISOString() };
    speichern();
  }
  function notiz(id: string, text: string) {
    const t = (d.einstellungen.testStand ??= {});
    const s = t[id]?.s;
    // Ohne Status und ohne Text bleibt kein Eintrag zurück; eine Notiz allein lässt den Punkt offen
    if (!s && !text.trim()) delete t[id];
    else t[id] = { s, n: text.trim() || undefined, t: new Date().toISOString() };
    speichern();
  }
  function feedbackOeffnen() {
    if (!feedbackAn) { d.einstellungen.feedbackDev = true; speichern(); }
    // Der Feedback-Kern hört auf Strg+Umschalt+F. Kurz warten, bis er nach dem Einschalten aktiv ist.
    setTimeout(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F', code: 'KeyF', ctrlKey: true, shiftKey: true, bubbles: true })), feedbackAn ? 0 : 400);
  }
  async function kopieren() {
    const text = zusammenfassung(d.einstellungen, version);
    try { await navigator.clipboard.writeText(text); zeige('Zusammenfassung kopiert'); }
    catch { zeige('Kopieren nicht möglich. Bitte „Als Datei“ nehmen.'); }
  }
  function alsDatei() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([zusammenfassung(d.einstellungen, version)], { type: 'text/plain;charset=utf-8' }));
    a.download = `leo-testlauf-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function zuruecksetzen() {
    d.einstellungen.testStand = {};
    speichern();
    zeige('Testlauf zurückgesetzt');
  }
  const zeichen = (s: TestStatus | undefined) => (s === 'ok' ? '✓' : s === 'fehler' ? '!' : s === 'skip' ? '–' : '○');
</script>

<svelte:head><title>Testseite</title></svelte:head>
<Seitenkopf titel="Testseite" info="Entwicklungstest, Version {version}" zurueck={{ href: '/mehr#hilfe', text: 'Mehr' }} />

<div class="test">
  <section class="karte">
    <p class="ftext">{stand.ok + stand.fehler + stand.skip} von {stand.gesamt} erledigt · {stand.ok} passt · {stand.fehler} Fehler · {stand.skip} übersprungen</p>
    <div class="balken" role="img" aria-label="Fortschritt"><span style:width="{(100 * (stand.gesamt - stand.offen)) / stand.gesamt}%"></span></div>
    <div class="zeile wrap">
      <button class="knopf haupt" onclick={feedbackOeffnen}>{feedbackAn ? 'Fehler oder Idee melden' : 'Feedback-Knopf einschalten und öffnen'}</button>
      <button class="knopf" onclick={kopieren}>Zusammenfassung kopieren</button>
      <button class="knopf leise" onclick={alsDatei}>Als Datei</button>
    </div>
    <p class="klein leise">Die Zusammenfassung enthält nur Titel, Status und deine Notizen, keine Namen und keine Zugangsdaten. Befunde, die mehr als eine Notiz brauchen, meldest du mit dem Feedback-Knopf (Strg+Umschalt+F), dort geht auch ein Bild.</p>
    <label class="zeile schalter klein"><input type="checkbox" bind:checked={nurOffene} /> <span>Nur offene Punkte zeigen</span></label>
  </section>

  {#each KATALOG as g (g.id)}
    {@const punkte = g.punkte.filter((p) => !nurOffene || !d.einstellungen.testStand?.[p.id]?.s)}
    {#if punkte.length}
      <section class="gruppe">
        <button class="kopf" aria-expanded={offen === g.id} onclick={() => (offen = offen === g.id ? null : g.id)}>
          <span>{g.titel}</span>
          <span class="klein leise">{g.punkte.filter((p) => d.einstellungen.testStand?.[p.id]?.s).length}/{g.punkte.length}</span>
        </button>
        {#if offen === g.id}
          {#if g.vorab}<p class="klein leise">{g.vorab}</p>{/if}
          {#each punkte as p (p.id)}
            {@const x = d.einstellungen.testStand?.[p.id]}
            <article class="punkt" data-status={x?.s ?? 'offen'}>
              <h3><span class="zk" aria-hidden="true">{zeichen(x?.s)}</span> {p.titel}{#if p.handy} <span class="etikett">mit Handy</span>{/if}</h3>
              <p class="klein"><b>Tu:</b> {p.tue}</p>
              <p class="klein"><b>Erwartet:</b> {p.erwartet}</p>
              <div class="zeile wrap">
                <button class="chip" aria-pressed={x?.s === 'ok'} onclick={() => setzen(p.id, 'ok')}>Passt</button>
                <button class="chip fehler" aria-pressed={x?.s === 'fehler'} onclick={() => setzen(p.id, 'fehler')}>Fehler</button>
                <button class="chip" aria-pressed={x?.s === 'skip'} onclick={() => setzen(p.id, 'skip')}>Überspringen</button>
              </div>
              <input class="notiz" type="text" maxlength="400" placeholder="Notiz (optional)" aria-label="Notiz zu {p.titel}" value={x?.n ?? ''} onchange={(e) => notiz(p.id, e.currentTarget.value)} />
            </article>
          {/each}
        {/if}
      </section>
    {/if}
  {/each}

  {#if frueher.length}
    <details class="gruppe">
      <summary class="kopf">Deine Einträge zu gestrichenen Punkten ({frueher.length})</summary>
      <ul class="klein">
        {#each frueher as p (p.id)}<li><span aria-hidden="true">{zeichen(p.s)}</span> {p.titel}: {p.s === 'ok' ? 'passt' : p.s === 'fehler' ? 'Fehler' : p.s === 'skip' ? 'übersprungen' : 'nur Notiz'}{p.n ? ` – ${p.n}` : ''}</li>{/each}
      </ul>
      <p class="klein leise">Sie stehen auch in der Zusammenfassung.</p>
    </details>
  {/if}

  <p class="klein leise">Zurücksetzen löscht nur diesen Testlauf. <button class="link klein" onclick={zuruecksetzen}>Testlauf zurücksetzen</button></p>
</div>

<style>
  .test { display: grid; gap: 12px; max-width: 760px; padding: 0 16px 48px; }
  .balken { height: 8px; border-radius: 4px; background: var(--rand, #d9d4c7); overflow: hidden; margin: 8px 0 12px; }
  .balken span { display: block; height: 100%; background: var(--petrol, #1f6f6b); }
  .wrap { flex-wrap: wrap; gap: 8px; }
  .gruppe { border: 1px solid var(--rand, #d9d4c7); border-radius: 10px; padding: 4px 12px 8px; background: var(--papier, #fff); }
  .kopf { all: unset; box-sizing: border-box; display: flex; justify-content: space-between; align-items: center; width: 100%; min-height: 44px; font-weight: 600; cursor: pointer; }
  .kopf:focus-visible { outline: 2px solid var(--petrol, #1f6f6b); outline-offset: 2px; }
  .punkt { border-top: 1px solid var(--rand, #d9d4c7); padding: 10px 0; }
  .punkt h3 { margin: 0 0 4px; font-size: 1rem; }
  .punkt p { margin: 2px 0; }
  .zk { display: inline-block; width: 1.2em; text-align: center; }
  .punkt[data-status='ok'] .zk { color: var(--petrol, #1f6f6b); }
  .punkt[data-status='fehler'] .zk { color: #b3261e; font-weight: 700; }
  .etikett { font-size: 0.75rem; padding: 1px 6px; border-radius: 8px; border: 1px solid var(--rand, #d9d4c7); font-weight: 400; }
  .notiz { width: 100%; margin-top: 8px; box-sizing: border-box; min-height: 40px; }
</style>
