<script lang="ts">
  // Schnellnotiz (D8): Knopf auf jeder Seite, kleines Blatt statt Dialog. L.E.O. schlägt das Ziel vor, ein Tipp ändert es.
  // Schüler → Notizen auf der Schülerkarte, Klasse → „Nicht vergessen“ in der nächsten Stunde, sonst Eingang auf Heute.
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { app, speichern, zeige, neueId } from '$lib/speicher.svelte';
  import { istAn } from '$lib/module';
  import { heuteISO, stundenHeute, name } from '$lib/hilfen';
  import { merkerDazu } from '$lib/stand';
  import { schuelerImText, kursAusPfad, vorschlag, type Ziel } from '$lib/schnellnotiz';
  import { schnell, schnellKnopf, schnellZu, schnellBeiseite } from '$lib/schnellnotiz.svelte';

  let { breite = 1200 }: { breite?: number } = $props();
  const d = $derived(app.d!);
  const pfad = $derived(page.url.pathname);
  // Nicht an der Tafel (Schüler sehen mit) und nicht in der Tafel-Ansicht einer Stunde
  const sichtbar = $derived(!pfad.startsWith('/tafel') && !page.url.searchParams.has('tafel'));
  const standAn = $derived(istAn(d.einstellungen, 'stand'));

  let feld = $state<HTMLTextAreaElement>();
  let suche = $state('');
  let gewaehlt = $state<Ziel | null>(null); // null = Vorschlag gilt
  $effect(() => { if (schnell.offen) { gewaehlt = untrack(() => schnell.ziel); mehrere = null; suche = ''; setTimeout(() => feld?.focus(), 30); } });

  const schuelerSeite = $derived(/^\/schueler\/([^/]+)/.exec(pfad)?.[1]);
  const treffer = $derived(schuelerImText(d, schnell.text));
  const laufend = $derived(stundenHeute(d).laeuft?.kursId);
  const seitenKurs = $derived(kursAusPfad(pfad, page.url.searchParams, d.kurse));
  const kursIds = $derived([...new Set([seitenKurs, laufend].filter((x): x is string => !!x))]);
  const vorgeschlagen = $derived(vorschlag(treffer, schuelerSeite));
  const ziel = $derived(gewaehlt ?? vorgeschlagen);
  // M8: dieselbe Notiz für mehrere. Start sind die Namen im Text, jede Person lässt sich an- und abwählen
  // (gleiche Nachnamen erkennt L.E.O. mit, die wählt man ab).
  let mehrere = $state<string[] | null>(null);
  const umschalten = (id: string) => (mehrere = mehrere!.includes(id) ? mehrere!.filter((x) => x !== id) : [...mehrere!, id]);
  const gleich = (a: Ziel, b: Ziel) => a.art === b.art && (a.art === 'eingang' || (b.art !== 'eingang' && a.id === b.id));

  // Schüler-Vorschläge: Treffer im Text, dazu die offene Schülerkarte und was die Suche findet
  const sucheTreffer = $derived.by(() => {
    const q = suche.trim().toLocaleLowerCase('de-DE');
    if (q.length < 2) return [];
    const eigene = new Set(d.kurse.filter((k) => !k.archiviert).flatMap((k) => k.schueler));
    return d.schueler.filter((s) => eigene.has(s.id) && `${s.vorname} ${s.nachname}`.toLocaleLowerCase('de-DE').includes(q)).slice(0, 5);
  });
  const schuelerListe = $derived.by(() => {
    const ids = [...treffer.map((s) => s.id), ...(schuelerSeite ? [schuelerSeite] : []), ...sucheTreffer.map((s) => s.id)];
    if (gewaehlt?.art === 'schueler') ids.push(gewaehlt.id);
    ids.push(...(mehrere ?? []));
    return [...new Set(ids)].map((id) => d.schueler.find((s) => s.id === id)).filter((s) => !!s);
  });
  const klasseVon = (sid: string) => d.kurse.find((k) => !k.archiviert && k.schueler.includes(sid))?.klasse ?? '';
  const kursName = (id: string) => { const k = d.kurse.find((x) => x.id === id); return k ? `${k.klasse} ${k.fach}`.trim() || k.name : ''; };

  // Esc und Tipp daneben behalten den Text als Entwurf (E257), × und „Abbrechen“ verwerfen ihn
  const beiseite = () => schnellBeiseite(gewaehlt, d.eingang?.find((e) => e.id === schnell.eingangId)?.text);
  function sichern() {
    const text = schnell.text.trim();
    if (!text) return;
    const z = ziel;
    if (mehrere) {
      if (!mehrere.length) return;
      for (const id of mehrere) d.notizen.push({ id: neueId(), schuelerId: id, datum: heuteISO(), text });
      zeige(`Notiz bei ${mehrere.length} ${mehrere.length === 1 ? 'Person' : 'Personen'} gespeichert`);
    } else if (z.art === 'schueler') {
      d.notizen.push({ id: neueId(), schuelerId: z.id, datum: heuteISO(), text });
      const s = d.schueler.find((x) => x.id === z.id);
      zeige(`Notiz bei ${s ? name(s) : 'Schüler'} gespeichert`);
    } else if (z.art === 'kurs') {
      const k = d.kurse.find((x) => x.id === z.id);
      if (!k || !merkerDazu(k, text, neueId(), heuteISO())) return;
      zeige(`${kursName(k.id)}: steht in der nächsten Stunde unter „Nicht vergessen“`);
    } else {
      d.eingang = [...(d.eingang ?? []), { id: neueId(), datum: heuteISO(), text }];
      zeige('Im Eingang auf Heute');
    }
    if (schnell.eingangId) d.eingang = (d.eingang ?? []).filter((e) => e.id !== schnell.eingangId);
    speichern();
    schnellZu();
  }
  function taste(e: KeyboardEvent) {
    if (e.key === 'Escape' && schnell.offen) beiseite();
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && schnell.offen) { e.preventDefault(); sichern(); }
  }
  let blatt = $state<HTMLElement>();
  function aussen(e: PointerEvent) { if (schnell.offen && blatt && !blatt.contains(e.target as Node) && !(e.target as HTMLElement).closest('.schnellknopf')) beiseite(); }
  // Am Handy liegt in der Live-Stunde die Werkzeugleiste unten, der Knopf rückt darüber
  const hoeher = $derived(breite < 720 && pfad.startsWith('/stunde/'));
  const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent);
</script>

<svelte:window onkeydown={taste} onpointerdown={aussen} />

{#if sichtbar}
  {#if !schnell.offen}
    <button class="schnellknopf knopf" class:hoeher onclick={schnellKnopf} title="Schnellnotiz (Strg+Enter speichert)">{schnell.entwurf ? '✎ Entwurf' : '＋ Notiz'}</button>
  {:else}
    <section class="blatt karte" bind:this={blatt} aria-label="Schnellnotiz">
      <div class="zeile"><b class="raum">Schnellnotiz</b>{#if (d.eingang ?? []).length}<span class="klein leise">Eingang {(d.eingang ?? []).length}</span>{/if}<button class="weg" onclick={schnellZu} aria-label="Verwerfen und schließen">×</button></div>
      <textarea class="eingabe" rows="3" bind:this={feld} bind:value={schnell.text} placeholder="Was willst du festhalten? Namen im Text erkennt L.E.O."></textarea>
      <p class="klein leise">Wohin damit?</p>
      <div class="ziele">
        {#each schuelerListe as s (s.id)}
          {@const z = { art: 'schueler', id: s.id } as Ziel}
          <button class="pille" aria-pressed={mehrere ? mehrere.includes(s.id) : gleich(ziel, z)} onclick={() => (mehrere ? umschalten(s.id) : (gewaehlt = z))}>{name(s)}{klasseVon(s.id) ? ` · ${klasseVon(s.id)}` : ''}</button>
        {/each}
        {#if schuelerListe.length > 1 || mehrere}
          <button class="pille" aria-pressed={!!mehrere} onclick={() => (mehrere = mehrere ? null : treffer.map((s) => s.id))}>Für mehrere{mehrere ? ` (${mehrere.length})` : ''}</button>
        {/if}
        {#if standAn}
          {#each kursIds as id (id)}
            {@const z = { art: 'kurs', id } as Ziel}
            <button class="pille" aria-pressed={!mehrere && gleich(ziel, z)} onclick={() => { gewaehlt = z; mehrere = null; }} title="Steht in der nächsten Stunde unter „Nicht vergessen“">{kursName(id)}{id === laufend ? ' (läuft)' : ''} · nächste Stunde</button>
          {/each}
        {/if}
        <button class="pille" aria-pressed={!mehrere && ziel.art === 'eingang'} onclick={() => { gewaehlt = { art: 'eingang' }; mehrere = null; }} title="Auf Heute, später zuordnen">Eingang · später</button>
      </div>
      <input class="eingabe suche" bind:value={suche} placeholder="Anderen Schüler suchen …" aria-label="Schüler suchen" />
      <div class="zeile unten">
        <button class="knopf haupt raum" onclick={sichern} disabled={!schnell.text.trim() || mehrere?.length === 0}>Speichern <kbd class="taste">{mac ? '⌘↵' : 'Strg+↵'}</kbd></button>
        <button class="knopf leise" onclick={schnellZu}>Abbrechen</button>
      </div>
      <p class="klein leise">{mehrere ? 'Landet bei jeder ausgewählten Person unter Notizen. Namen antippen wählt an und ab.' : ziel.art === 'schueler' ? 'Landet auf der Schülerkarte unter Notizen.' : ziel.art === 'kurs' ? 'Erscheint in der nächsten Stunde der Klasse unter „Nicht vergessen“.' : 'Liegt im Eingang auf Heute, bis du ihn zuordnest oder abhakst.'} Diktieren geht über die Tastatur des Geräts.</p>
    </section>
  {/if}
{/if}

<style>
  .schnellknopf {
    position: fixed; right: 24px; bottom: calc(var(--unten, 0px) + 20px); z-index: 40;
    border-radius: var(--leo-r-pill); box-shadow: var(--leo-schatten-pop); min-height: 48px; padding: 0 18px;
  }
  .schnellknopf.hoeher { bottom: calc(var(--unten, 0px) + 96px); }
  .blatt {
    position: fixed; right: 24px; bottom: calc(var(--unten, 0px) + 20px); z-index: 45; width: min(440px, calc(100vw - 32px));
    display: flex; flex-direction: column; gap: 8px; box-shadow: var(--leo-schatten-dialog); padding: 18px;
  }
  .blatt textarea { width: 100%; font-size: 16px; resize: vertical; }
  .blatt p { margin: 0; }
  .ziele { display: flex; flex-wrap: wrap; gap: 6px; }
  .ziele .pille[aria-pressed='true'] { background: var(--leo-akzent-hell); border-color: var(--leo-akzent); font-weight: 600; color: var(--leo-tinte); }
  .suche { font-size: 15px; }
  .unten { gap: 8px; }
  .weg { border: 0; background: none; font-size: 20px; color: var(--leo-leise); min-width: 36px; min-height: 36px; }
  @media (max-width: 720px) {
    .schnellknopf { right: 16px; bottom: calc(var(--unten, 0px) + 14px); }
    .schnellknopf.hoeher { bottom: calc(var(--unten, 0px) + 84px); }
    .blatt { left: 0; right: 0; bottom: var(--unten, 0px); width: auto; border-radius: var(--leo-r-xl) var(--leo-r-xl) 0 0; max-height: calc(100vh - var(--unten, 0px) - 40px); overflow-y: auto; }
  }
  @media print { .schnellknopf, .blatt { display: none; } }
</style>
