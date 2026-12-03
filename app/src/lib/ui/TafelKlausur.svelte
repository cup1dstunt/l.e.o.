<script lang="ts">
  // Klausur-Uhr der Tafel-Ansicht in drei Schritten (E183, übernommen aus Konstantins Leo’clock, ersetzt die Einzelseite aus E139):
  // 1) Einrichtung in sechs Kästen, 2) „Vor der Klausur“ mit Uhrzeit, Zeit bis zum geplanten Beginn und den Hinweisen groß,
  // 3) „Arbeitsbeginn“ startet die Arbeitszeit: Uhr (digital oder analog mit Fläche bis zur Abgabe), Restzeit, Hinweise.
  // Gespeichert in einstellungen.klausurUhr (mit Abgleich), damit Einrichtung und laufende Klausur das Schließen überstehen.
  import { untrack } from 'svelte';
  import { app, speichern } from '$lib/speicher.svelte';
  import { HILFSMITTEL, HINWEISE_WAEHREND, KLAUSUR_DAUERN, klausurLesen, klausurNeu, klausurAbgabe, restText, bisBeginn, dauerText,
    uhrzeitLesen, uhrText, heuteUm, hhmm, zeiger, abgabeFlaeche, dreiklang, tonVorbereiten, type KlausurUhr } from '$lib/tafeluhr';

  // wach: Klausur läuft oder Klasse wartet auf den Beginn (keine Sperre, Bildschirm an)
  let { wach = $bindable(false) }: { wach?: boolean } = $props();
  const d = app.d!;
  let k = $state<KlausurUhr>(untrack(() => klausurLesen(d.einstellungen.klausurUhr, { hinweise: d.einstellungen.klausurHinweise, abgabe: d.einstellungen.klausurAbgabe })));
  function merken() { d.einstellungen.klausurUhr = $state.snapshot(k); speichern(); }

  let jetzt = $state(Date.now());
  $effect(() => { const t = setInterval(() => (jetzt = Date.now()), 250); return () => clearInterval(t); });
  const restMs = $derived(k.abgabe ? k.abgabe - jetzt : 0);
  const restSek = $derived(Math.max(0, Math.ceil(restMs / 1000)));
  let geklingelt = untrack(() => !!k.abgabe && k.abgabe <= Date.now());
  $effect(() => { if (k.phase === 'laeuft' && k.abgabe && restSek === 0 && !geklingelt) { geklingelt = true; dreiklang(); } });
  $effect(() => { wach = k.phase === 'vor' || (k.phase === 'laeuft' && restMs > -10 * 60_000); });

  // ---- 1 Wie lange ----
  let dauerFeld = $state(untrack(() => (k.dauer && !KLAUSUR_DAUERN.includes(k.dauer) ? String(k.dauer) : '')));
  let abgabeFeld = $state(untrack(() => k.abgabeUhr));
  let beginnFeld = $state(untrack(() => k.beginnUhr));
  const eigeneDauer = $derived(!!k.dauer && !KLAUSUR_DAUERN.includes(k.dauer));
  function dauerWaehlen(m: number) { k.dauer = m; k.abgabeUhr = ''; dauerFeld = ''; abgabeFeld = ''; merken(); }
  function dauerAusFeld() {
    const roh = dauerFeld.replace(/\s/g, '');
    if (!roh) { if (eigeneDauer) { k.dauer = 0; merken(); } return; }
    const m = Math.round(Number(roh.replace(',', '.')));
    if (!Number.isFinite(m) || m < 1) { dauerFeld = ''; return; }
    k.dauer = Math.min(600, m); dauerFeld = String(k.dauer); k.abgabeUhr = ''; abgabeFeld = ''; merken();
  }
  function abgabeAusFeld() {
    const roh = abgabeFeld.replace(/\s/g, '');
    if (!roh) { if (k.abgabeUhr) { k.abgabeUhr = ''; merken(); } return; }
    const t = uhrzeitLesen(roh);
    if (!t) { fehler = 'Abgabezeit bitte als Uhrzeit eingeben, z. B. 11:45.'; abgabeFeld = k.abgabeUhr; return; }
    k.abgabeUhr = abgabeFeld = uhrText(t); k.dauer = 0; dauerFeld = ''; fehler = ''; merken();
  }
  // ---- 2 Arbeitsbeginn (nur Anzeige) ----
  function beginnAusFeld() {
    const roh = beginnFeld.replace(/\s/g, '');
    if (!roh) { k.beginnUhr = ''; merken(); return; }
    const t = uhrzeitLesen(roh);
    if (!t) { fehler = 'Arbeitsbeginn bitte als Uhrzeit eingeben, z. B. 10:15.'; beginnFeld = k.beginnUhr; return; }
    k.beginnUhr = beginnFeld = uhrText(t); fehler = ''; merken();
  }
  const enter = (fn: () => void) => (e: KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); fn(); (e.currentTarget as HTMLElement).blur(); } };

  // ---- 4 + 5 Auswahl mit eigenem Eintrag ----
  type Liste = 'erlaubt' | 'hinweise';
  const eigene = (l: Liste): 'eigeneHilfsmittel' | 'eigeneHinweise' => (l === 'erlaubt' ? 'eigeneHilfsmittel' : 'eigeneHinweise');
  function umschalten(l: Liste, w: string) {
    const p = k[l].indexOf(w);
    if (p >= 0) { k[l].splice(p, 1); const e = k[eigene(l)].indexOf(w); if (e >= 0) k[eigene(l)].splice(e, 1); } // eigene verschwinden beim Abwählen
    else k[l].push(w);
    merken();
  }
  let frei = $state<Liste | undefined>();
  let freiText = $state('');
  function freiDazu(l: Liste) {
    const t = freiText.trim();
    if (t) { if (!k[eigene(l)].includes(t)) k[eigene(l)].push(t); if (!k[l].includes(t)) k[l].push(t); merken(); }
    freiText = ''; frei = undefined;
  }
  const erlaubtListe = $derived([...HILFSMITTEL, ...k.eigeneHilfsmittel].filter((x) => k.erlaubt.includes(x)));
  const hinweisListe = $derived([...HINWEISE_WAEHREND, ...k.eigeneHinweise].filter((x) => k.hinweise.includes(x)));

  // ---- Weiter, Start, Abbrechen ----
  let fehler = $state('');
  $effect(() => { if (!fehler) return; const t = setTimeout(() => (fehler = ''), 6000); return () => clearTimeout(t); });
  function phase(p: KlausurUhr['phase']) { k.phase = p; fehler = ''; merken(); }
  function weiter() {
    if (k.abgabeUhr && heuteUm(k.abgabeUhr) <= Date.now()) { fehler = `Die Abgabezeit ${k.abgabeUhr} ist heute schon vorbei.`; return; }
    if (!k.dauer && !k.abgabeUhr) { fehler = 'Bitte zuerst wählen, wie lange die Klausur dauert.'; return; }
    tonVorbereiten();
    phase('vor');
  }
  function starten() {
    const ab = klausurAbgabe(k);
    if (!ab) { fehler = 'Die Abgabezeit ist schon vorbei. Bitte in der Einrichtung ändern.'; return; }
    k.abgabe = ab; geklingelt = false; tonVorbereiten();
    phase('laeuft');
  }
  // Erst antippen, dann bestätigen (kein Dialog). Zurück zur Einrichtung, die Zeit wird gelöscht.
  let abbrechenBereit = $state(false);
  $effect(() => { if (!abbrechenBereit) return; const t = setTimeout(() => (abbrechenBereit = false), 8000); return () => clearTimeout(t); });
  function abbrechen() {
    if (!abbrechenBereit) { abbrechenBereit = true; return; }
    abbrechenBereit = false;
    Object.assign(k, { abgabe: 0, dauer: 0, abgabeUhr: '', beginnUhr: '' });
    dauerFeld = abgabeFeld = beginnFeld = '';
    phase('einrichtung');
  }
  function zuruecksetzen() { k = klausurNeu(); dauerFeld = abgabeFeld = beginnFeld = ''; merken(); }

  const uhr = $derived(hhmm(jetzt));
  const ergebnis = $derived(k.dauer ? `${dauerText(k.dauer)} ab „Arbeitsbeginn“${k.beginnUhr ? ` · Abgabe dann etwa ${hhmm(heuteUm(k.beginnUhr) + k.dauer * 60_000)}` : ''}` : k.abgabeUhr ? `Abgabe um ${k.abgabeUhr} Uhr` : '');
  const bis = $derived(k.beginnUhr ? bisBeginn(heuteUm(k.beginnUhr, jetzt), jetzt) : '');
  const z = $derived(zeiger(new Date(jetzt)));
  const flaeche = $derived(k.phase === 'laeuft' ? abgabeFlaeche(jetzt, k.abgabe) : '');
  const striche = Array.from({ length: 60 }, (_, i) => { const w = (i * 6 * Math.PI) / 180, g = i % 5 === 0, r1 = g ? 84 : 89; return { x1: 100 + r1 * Math.sin(w), y1: 100 - r1 * Math.cos(w), x2: 100 + 93 * Math.sin(w), y2: 100 - 93 * Math.cos(w), g }; });
  const zahlen = Array.from({ length: 12 }, (_, i) => { const w = ((i + 1) * 30 * Math.PI) / 180; return { x: 100 + 72 * Math.sin(w), y: 100 - 72 * Math.cos(w), t: i + 1 }; });
</script>

<main class="klausur phase-{k.phase}">
  {#if k.phase === 'einrichtung'}
    <section class="einr">
      <div class="kopf"><h1>Klausur einrichten</h1><span class="uhrklein">{uhr}</span></div>
      <div class="raster">
        <section class="abschnitt">
          <h2><span class="nr">1</span>Wie lange?</h2>
          <p class="unter">Bearbeitungszeit oder Abgabezeit wählen.</p>
          <div class="reihe">
            {#each KLAUSUR_DAUERN as m}<button class="wahl" class:an={k.dauer === m} onclick={() => dauerWaehlen(m)}>{m} min</button>{/each}
          </div>
          <div class="reihe">
            <label class="feldwahl" class:an={eigeneDauer}><input type="text" inputmode="numeric" maxlength="3" bind:value={dauerFeld} placeholder="Eingabe Bearbeitungszeit" aria-label="Eingabe Bearbeitungszeit in Minuten" onkeydown={enter(dauerAusFeld)} onblur={dauerAusFeld} />{#if eigeneDauer}<span>min</span>{/if}</label>
            <span class="oder">oder</span>
            <label class="feldwahl" class:an={!!k.abgabeUhr}><input type="text" inputmode="numeric" maxlength="5" bind:value={abgabeFeld} placeholder="Eingabe Abgabezeit" aria-label="Eingabe Abgabezeit (Uhrzeit)" onkeydown={enter(abgabeAusFeld)} onblur={abgabeAusFeld} />{#if k.abgabeUhr}<span>Uhr</span>{/if}</label>
          </div>
          <p class="ergebnis">{ergebnis}</p>
        </section>

        <section class="abschnitt">
          <h2><span class="nr">2</span>Arbeitsbeginn</h2>
          <p class="unter">Geplante Uhrzeit, nur zur Orientierung beim Ankommen. Es klingelt nichts.</p>
          <div class="reihe">
            <label class="feldwahl" class:an={!!k.beginnUhr}><input type="text" inputmode="numeric" maxlength="5" bind:value={beginnFeld} placeholder="Eingabe Arbeitsbeginn" aria-label="Eingabe Arbeitsbeginn (Uhrzeit)" onkeydown={enter(beginnAusFeld)} onblur={beginnAusFeld} />{#if k.beginnUhr}<span>Uhr</span>{/if}</label>
            {#if k.beginnUhr}<button class="link klein" onclick={() => { beginnFeld = ''; beginnAusFeld(); }}>löschen</button>{/if}
          </div>
          <p class="ergebnis leise-text">Die Arbeitszeit startet erst, wenn du auf „Arbeitsbeginn“ tippst.</p>
        </section>

        <section class="abschnitt">
          <h2><span class="nr">3</span>Vor der Klausur</h2>
          <p class="unter">Wird groß gezeigt, während sich die Klasse organisiert.</p>
          <button class="check" class:an={k.geraete} onclick={() => { k.geraete = !k.geraete; merken(); }}><span class="kasten"></span><span>Alle technischen Geräte (Handy, Smartwatch, Smartglasses) aus und in die Tasche</span></button>
          <div class="check" class:an={k.papier}>
            <button class="checkflaeche" onclick={() => { k.papier = !k.papier; merken(); }}><span class="kasten"></span><span>Mindestens <b>{k.papierZahl}</b> {k.papierZahl === 1 ? 'Blatt' : 'Blätter'} eigenes Papier</span></button>
            <span class="zaehler">
              <button aria-label="Ein Blatt weniger" onclick={() => { k.papierZahl = Math.max(1, k.papierZahl - 1); k.papier = true; merken(); }}>−</button>
              <b>{k.papierZahl}</b>
              <button aria-label="Ein Blatt mehr" onclick={() => { k.papierZahl = Math.min(20, k.papierZahl + 1); k.papier = true; merken(); }}>+</button>
            </span>
          </div>
          <button class="check" class:an={k.rand} onclick={() => { k.rand = !k.rand; merken(); }}><span class="kasten"></span><span>Korrekturrand lassen</span></button>
        </section>

        {#each [{ l: 'erlaubt' as Liste, nr: 4, titel: 'Erlaubte Hilfsmittel', unter: 'Antippen zum Auswählen.', vorgaben: HILFSMITTEL, eig: k.eigeneHilfsmittel, plus: '+ Sonstiges eingeben', ph: 'Sonstiges Material, z. B. Formelsammlung' },
                 { l: 'hinweise' as Liste, nr: 5, titel: 'Hinweise während der Klausur', unter: 'Stehen unter der Restzeit.', vorgaben: HINWEISE_WAEHREND, eig: k.eigeneHinweise, plus: '+ Eigener Hinweis', ph: 'Eigener Hinweis, z. B. Aufgabe 3 ist freiwillig' }] as a (a.l)}
          <section class="abschnitt">
            <h2><span class="nr">{a.nr}</span>{a.titel}</h2>
            <p class="unter">{a.unter}</p>
            <div class="chips">
              {#each [...a.vorgaben, ...a.eig] as w}<button class="chip2" class:an={k[a.l].includes(w)} aria-pressed={k[a.l].includes(w)} onclick={() => umschalten(a.l, w)}>{w}</button>{/each}
              <button class="chip2 frei" onclick={() => { frei = frei === a.l ? undefined : a.l; freiText = ''; }}>{a.plus}</button>
            </div>
            {#if frei === a.l}
              <form class="frei-form" onsubmit={(e) => { e.preventDefault(); freiDazu(a.l); }}>
                <!-- svelte-ignore a11y_autofocus -->
                <input class="eingabe" bind:value={freiText} placeholder={a.ph} aria-label={a.ph} autofocus />
                <button class="knopf" disabled={!freiText.trim()}>Dazu</button>
              </form>
            {/if}
          </section>
        {/each}

        <section class="abschnitt">
          <h2><span class="nr">6</span>Uhr</h2>
          <p class="unter">So wird die Uhrzeit angezeigt.</p>
          <div class="reihe">
            <button class="wahl" class:an={k.anzeige === 'digital'} onclick={() => { k.anzeige = 'digital'; merken(); }}>Digital</button>
            <button class="wahl" class:an={k.anzeige === 'analog'} onclick={() => { k.anzeige = 'analog'; merken(); }}>Analog</button>
          </div>
        </section>
      </div>
      <div class="fuss">
        <button class="knopf leise" onclick={zuruecksetzen}>Zurücksetzen</button>
        <span class="fuss-rechts">{#if fehler}<span class="rot" role="status">{fehler}</span>{/if}<button class="knopf haupt weiter" disabled={!k.dauer && !k.abgabeUhr} onclick={weiter}>Weiter zur Vorbereitung</button></span>
      </div>
    </section>

  {:else if k.phase === 'vor'}
    <section class="vor">
      <div class="vor-kopf">
        <p class="titel">Gleich beginnt die Klausur</p>
        <span class="jetzt">{uhr}</span>
        <div class="beginn">
          {#if k.beginnUhr}
            {#if bis}<span>Arbeitsbeginn um {k.beginnUhr} · noch</span><b>{bis}</b>{:else}<span>Arbeitsbeginn</span><b>{k.beginnUhr} Uhr</b>{/if}
          {/if}
        </div>
      </div>
      <div class="karten" class:ungerade={(+k.geraete + +k.papier + +k.rand + 1) % 2 === 1}>
        {#if k.geraete}<div class="hk"><svg viewBox="0 0 48 48"><rect x="15" y="5" width="18" height="34" rx="3"/><path d="M21 34h6"/><path d="M6 6l36 36"/></svg><p>Alle technischen Geräte aus und in die Tasche<small>Handy, Smartwatch, Smartglasses</small></p></div>{/if}
        {#if k.papier}<div class="hk"><svg viewBox="0 0 48 48"><path d="M12 6h18l8 8v28H12z"/><path d="M30 6v8h8"/><path d="M18 22h14M18 28h14M18 34h9"/></svg><p>Mindestens {k.papierZahl} {k.papierZahl === 1 ? 'Blatt' : 'Blätter'} eigenes Papier</p></div>{/if}
        {#if k.rand}<div class="hk"><svg viewBox="0 0 48 48"><path d="M10 6h28v36H10z"/><path d="M30 6v36" stroke-dasharray="3 3"/><path d="M14 14h12M14 20h12M14 26h12"/></svg><p>Korrekturrand lassen</p></div>{/if}
        <div class="hk"><svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="17"/><path d="M16 24l6 6 11-12"/></svg>
          <p>Erlaubt{#if erlaubtListe.length}<span class="erlaubt">{#each erlaubtListe as x}<span>{x}</span>{/each}</span>{:else}<small>Keine Hilfsmittel</small>{/if}</p></div>
      </div>
      <div class="vor-fuss">
        <button class="knopf leise gross" onclick={() => phase('einrichtung')}>Einrichtung</button>
        <button class="knopf haupt start" onclick={starten}>Arbeitsbeginn<small>{k.dauer ? `${dauerText(k.dauer)} starten` : `Abgabe um ${k.abgabeUhr}`}</small></button>
      </div>
      {#if fehler}<p class="rot mitte" role="status">{fehler}</p>{/if}
    </section>

  {:else}
    <section class="lauf">
      {#if k.anzeige === 'analog'}
        <div class="analog">
          <svg viewBox="0 0 200 200" aria-label="Analoge Uhr, {uhr}">
            <circle cx="100" cy="100" r="97" class="a-blatt" />
            {#if flaeche}<path d={flaeche} class="a-bereich" class:knapp={restSek <= 120} />{/if}
            {#each striche as s}<line x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} class="a-strich" class:gross={s.g} />{/each}
            {#each zahlen as n}<text x={n.x} y={n.y} class="a-zahl" text-anchor="middle" dominant-baseline="central">{n.t}</text>{/each}
            <line x1="100" y1="112" x2="100" y2="52" class="a-stunde" transform="rotate({z.stunde.toFixed(2)} 100 100)" />
            <line x1="100" y1="114" x2="100" y2="26" class="a-minute" transform="rotate({z.minute.toFixed(2)} 100 100)" />
            <line x1="100" y1="118" x2="100" y2="20" class="a-sekunde" transform="rotate({z.sekunde} 100 100)" />
            <circle cx="100" cy="100" r="4.5" class="a-mitte" />
          </svg>
        </div>
      {:else}
        <p class="uhr">{uhr}</p>
      {/if}
      <div class="rest" class:knapp={restSek > 0 && restSek <= 120} class:aus={restSek === 0} class:klein-rest={k.anzeige === 'analog'}>
        <span class="leise">{restSek > 0 ? `Abgabe um ${hhmm(k.abgabe)} · noch` : `${hhmm(k.abgabe)} Uhr`}</span>
        <b>{restText(restMs)}</b>
      </div>
      {#if hinweisListe.length}<ul class="hinweise">{#each hinweisListe as h}<li>{h}</li>{/each}</ul>{/if}
      <button class="knopf {abbrechenBereit ? 'gefahr' : 'leise'}" onclick={abbrechen}>{abbrechenBereit ? 'Wirklich abbrechen?' : 'Klausur abbrechen'}</button>
    </section>
  {/if}
</main>

<style>
  .klausur { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 12px 0; min-height: 0; }
  .phase-einrichtung { justify-content: flex-start; }
  .einr, .vor { width: 100%; max-width: 1600px; }
  .kopf { display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 6px; }
  .kopf h1 { font-size: clamp(22px, 2vw, 32px); margin: 0; }
  .uhrklein { font-size: clamp(22px, 2vw, 32px); font-weight: 800; font-variant-numeric: tabular-nums; }
  .raster { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 460px), 1fr)); gap: 14px; }
  .abschnitt { background: var(--leo-karte); border: 1px solid var(--leo-linie); border-radius: var(--leo-r-xl); padding: 16px 20px 18px; }
  .abschnitt h2 { margin: 0 0 4px; font-size: 18px; display: flex; align-items: center; gap: 10px; }
  .nr { display: inline-flex; align-items: center; justify-content: center; width: 27px; height: 27px; border-radius: 50%; background: var(--leo-akzent); color: var(--leo-auf-akzent); font-size: 15px; flex: none; }
  .unter { margin: 0 0 12px 37px; font-size: 15px; color: var(--leo-leise); }
  .reihe { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .reihe + .reihe { margin-top: 8px; }
  .wahl { min-height: 48px; padding: 0 18px; border-radius: var(--leo-r-m); border: 1.5px solid var(--leo-linie); background: var(--leo-karte); color: var(--leo-tinte); font-size: 17px; font-weight: 600; cursor: pointer; }
  .wahl.an { border-color: var(--leo-akzent); background: var(--leo-akzent-hell); color: var(--leo-akzent); }
  .feldwahl { min-height: 48px; padding: 0 14px; border-radius: var(--leo-r-m); border: 1.5px dashed var(--leo-linie); background: var(--leo-karte); color: var(--leo-leise); font-size: 16px; display: inline-flex; align-items: center; gap: 4px; cursor: text; }
  .feldwahl input { border: 0; background: transparent; padding: 0; min-height: 38px; width: 13.5em; font: inherit; color: var(--leo-tinte); }
  .feldwahl input:focus { outline: none; }
  .feldwahl:focus-within { border-color: var(--leo-akzent); }
  .feldwahl.an { border-style: solid; border-color: var(--leo-akzent); background: var(--leo-akzent-hell); color: var(--leo-akzent); font-weight: 600; }
  .feldwahl.an input { width: 3.3em; color: var(--leo-akzent); font-weight: 600; }
  .oder { color: var(--leo-leise); font-size: 15px; }
  .ergebnis { margin: 14px 0 0; font-size: 16px; color: var(--leo-akzent); font-weight: 600; min-height: 1.3em; }
  .ergebnis.leise-text { color: var(--leo-leise); font-weight: 500; font-size: 15px; }
  .check { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 48px; padding: 6px 14px; border-radius: var(--leo-r-m); border: 1.5px solid var(--leo-linie); background: var(--leo-karte); font: inherit; font-size: 16px; text-align: left; color: var(--leo-tinte); cursor: pointer; }
  .check + .check { margin-top: 8px; }
  .checkflaeche { flex: 1; display: flex; align-items: center; gap: 12px; border: 0; background: none; font: inherit; color: inherit; text-align: left; padding: 0; min-height: 40px; cursor: pointer; }
  .kasten { width: 24px; height: 24px; border-radius: 6px; border: 2px solid var(--leo-linie); flex: none; position: relative; }
  .check.an { border-color: var(--leo-akzent); background: var(--leo-akzent-hell); }
  .check.an .kasten { background: var(--leo-akzent); border-color: var(--leo-akzent); }
  .check.an .kasten::after { content: ''; position: absolute; left: 6px; top: 1px; width: 6px; height: 12px; border: solid var(--leo-auf-akzent); border-width: 0 3px 3px 0; transform: rotate(45deg); }
  .zaehler { display: inline-flex; align-items: center; flex: none; }
  .zaehler button { width: 40px; height: 40px; border-radius: 50%; border: 1.5px solid var(--leo-akzent); background: var(--leo-karte); color: var(--leo-akzent); font-size: 20px; font-weight: 700; padding: 0; cursor: pointer; }
  .zaehler b { width: 2.4em; text-align: center; font-size: 20px; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; }
  .chip2 { min-height: 44px; padding: 0 16px; border-radius: var(--leo-r-pill); border: 1.5px solid var(--leo-linie); background: var(--leo-karte); font-size: 16px; color: var(--leo-tinte); cursor: pointer; }
  .chip2.an { border-color: var(--leo-akzent); background: var(--leo-akzent); color: var(--leo-auf-akzent); font-weight: 600; }
  .chip2.an::before { content: '✓'; margin-right: 7px; }
  .chip2.frei { border-style: dashed; color: var(--leo-leise); }
  .frei-form { display: flex; gap: 8px; margin-top: 10px; }
  .frei-form input { flex: 1; min-width: 0; }
  .fuss { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-top: 14px; flex-wrap: wrap; }
  .fuss-rechts { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; justify-content: flex-end; }
  .weiter { min-height: 56px; padding: 0 36px; font-size: 19px; }
  .rot { color: var(--leo-warnung); font-weight: 600; }
  .mitte { text-align: center; font-size: 19px; }
  .link { background: none; border: 0; padding: 4px 0; color: var(--leo-akzent); font-weight: 600; min-height: 32px; cursor: pointer; }
  .gefahr { background: var(--leo-warnung); border-color: var(--leo-warnung); color: #fff; }
  /* Vor der Klausur */
  .vor-kopf { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; }
  .vor-kopf > * { flex: 1; }
  .titel { font-size: clamp(26px, 2.6vw, 42px); font-weight: 800; margin: 0; }
  .jetzt { flex: none; font-size: clamp(56px, 6.5vw, 112px); font-weight: 800; font-variant-numeric: tabular-nums; line-height: 1; }
  .beginn { text-align: right; }
  .beginn span { display: block; font-size: clamp(18px, 1.6vw, 26px); color: var(--leo-leise); }
  .beginn b { font-size: clamp(32px, 3.4vw, 58px); color: var(--leo-akzent); font-variant-numeric: tabular-nums; line-height: 1.1; }
  .karten { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 18px; }
  .karten.ungerade .hk:last-child { grid-column: 1 / -1; min-height: 0; }
  .hk { background: var(--leo-karte); border: 1px solid var(--leo-linie); border-left: 8px solid var(--leo-akzent); border-radius: var(--leo-r-xl); padding: 28px; min-height: 160px; display: flex; align-items: center; gap: 22px; }
  .hk svg { width: 80px; height: 80px; flex: none; fill: none; stroke: var(--leo-akzent); stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
  .hk p { margin: 0; font-size: clamp(22px, 2.5vw, 44px); font-weight: 700; line-height: 1.2; }
  .hk small { display: block; font-size: .55em; font-weight: 500; color: var(--leo-leise); margin-top: 3px; }
  .erlaubt { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 8px; }
  .erlaubt span { font-size: .72em; font-weight: 700; padding: 5px 18px; border-radius: var(--leo-r-pill); background: var(--leo-akzent-hell); color: var(--leo-akzent); }
  .vor-fuss { display: flex; justify-content: center; align-items: center; gap: 16px; margin-top: 24px; flex-wrap: wrap; }
  .gross { min-height: 56px; padding: 0 28px; font-size: 19px; }
  .start { min-height: 76px; padding: 0 56px; font-size: clamp(22px, 2vw, 32px); border-radius: 16px; gap: 12px; }
  .start small { font-size: .6em; font-weight: 500; opacity: .85; }
  @media (max-width: 700px) { .karten { grid-template-columns: 1fr; } .hk { min-height: 0; padding: 18px; } .hk svg { width: 52px; height: 52px; } .beginn { text-align: left; } }
  /* Arbeitszeit */
  .lauf { display: flex; flex-direction: column; align-items: center; gap: 20px; width: 100%; }
  .uhr { font-size: clamp(80px, 18vw, 220px); font-weight: 800; margin: 0; font-variant-numeric: tabular-nums; line-height: 1; }
  .rest { display: flex; flex-direction: column; align-items: center; gap: 4px; }
  .rest span { font-size: clamp(18px, 2.2vw, 28px); }
  .rest b { font-size: clamp(48px, 9vw, 120px); font-weight: 800; color: var(--leo-akzent); font-variant-numeric: tabular-nums; line-height: 1.05; }
  .rest.klein-rest b { font-size: clamp(40px, 6vw, 88px); }
  .rest.knapp b, .rest.aus b { color: var(--leo-warnung); }
  .hinweise { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; width: min(900px, 100%); }
  .hinweise li { background: var(--leo-karte); border: 1px solid var(--leo-linie); border-left: 6px solid var(--leo-akzent); border-radius: var(--leo-r-xl); padding: 10px 16px; font-size: clamp(18px, 2.6vw, 32px); font-weight: 600; }
  .analog { width: min(46vh, 80vw); aspect-ratio: 1; }
  .analog svg { width: 100%; height: 100%; display: block; overflow: visible; }
  .a-blatt { fill: var(--leo-karte); stroke: var(--leo-linie); stroke-width: 1.5; }
  .a-bereich { fill: var(--leo-akzent); opacity: .16; }
  .a-bereich.knapp { fill: var(--leo-warnung); opacity: .22; }
  .a-strich { stroke: var(--leo-leise); stroke-width: 1; stroke-linecap: round; }
  .a-strich.gross { stroke: var(--leo-tinte); stroke-width: 2.6; }
  .a-zahl { fill: var(--leo-tinte); font-size: 13px; font-weight: 700; }
  .a-stunde { stroke: var(--leo-tinte); stroke-width: 6.5; stroke-linecap: round; }
  .a-minute { stroke: var(--leo-tinte); stroke-width: 4.2; stroke-linecap: round; }
  .a-sekunde { stroke: var(--leo-akzent); stroke-width: 1.6; stroke-linecap: round; }
  .a-mitte { fill: var(--leo-akzent); }
</style>
