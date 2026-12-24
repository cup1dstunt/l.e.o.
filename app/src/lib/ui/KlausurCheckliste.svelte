<script lang="ts">
  // Reiter „Checkliste“ der Klausur-Karte (P27, E212): vom Termin bis zur Rückgabe. Punkte mit „auto“ hakt L.E.O.
  // selbst ab, sobald die Daten es zeigen; alles lässt sich auch von Hand abhaken. Eigene Punkte je Klausur oder als
  // Vorlage für alle Klausuren, nicht gebrauchte Punkte ausblenden. Fristen sind Vorschläge relativ zum Termin.
  import type { Daten, Kurs, Leistung } from '$lib/typen';
  import { plusTage, STANDARD_PUNKTE, type Punkt, type ChecklistenGruppe } from '$lib/klausurstoff';
  import { datumWt } from '$lib/hilfen';
  import { speichern, zeige, neueId } from '$lib/speicher.svelte';

  let { d, kurs, l, punkte, heute, onreiter, onassistent }: {
    d: Daten; kurs: Kurs; l: Leistung; punkte: Punkt[]; heute: string; onreiter: (r: 'weg' | 'stoff') => void; onassistent: () => void;
  } = $props();

  const GRUPPEN: { id: ChecklistenGruppe; name: string }[] = [{ id: 'vor', name: 'Vorbereiten' }, { id: 'tag', name: 'Am Klausurtag' }, { id: 'nach', name: 'Danach' }];
  const erledigt = $derived(punkte.filter((p) => p.erledigt).length);
  const tageBis = $derived(l.datum ? Math.round((Date.parse(l.datum) - Date.parse(heute)) / 864e5) : null);
  const bald = (p: Punkt) => !p.erledigt && !!p.faellig && p.faellig <= plusTage(heute, 7);
  let eigenText = $state('');
  let ausgeblendetZeigen = $state(false);
  const vorlage = $derived(d.einstellungen.klausurVorlage);
  const ausgeblendet = $derived([
    ...Object.entries(l.klausur?.haken ?? {}).filter(([, v]) => v === 'aus').map(([id]) => ({ id, wo: 'klausur' as const })),
    ...(vorlage?.aus ?? []).map((id) => ({ id, wo: 'vorlage' as const }))
  ]);
  const name = (id: string) => STANDARD_PUNKTE.find((p) => p.id === id)?.titel ?? l.klausur?.eigene?.find((e) => e.id === id)?.text ?? id.replace(/^v\d+:/, '');

  function haken(p: Punkt) {
    if (p.von === 'auto') return; // ergibt sich aus den Daten
    const h = ((l.klausur ??= {}).haken ??= {});
    if (h[p.id] && h[p.id] !== 'aus') delete h[p.id]; else h[p.id] = heute;
    speichern();
  }
  function ausblenden(p: Punkt) {
    if (p.eigen && l.klausur?.eigene?.some((e) => e.id === p.id)) {
      const alt = l.klausur.eigene;
      l.klausur.eigene = alt.filter((e) => e.id !== p.id);
      speichern();
      zeige(`„${p.titel}“ gelöscht`, () => { l.klausur!.eigene = alt; speichern(); });
      return;
    }
    ((l.klausur ??= {}).haken ??= {})[p.id] = 'aus';
    speichern();
    zeige(`„${p.titel}“ ausgeblendet`, () => { delete l.klausur!.haken![p.id]; speichern(); });
  }
  function zurueckholen(a: { id: string; wo: 'klausur' | 'vorlage' }) {
    if (a.wo === 'klausur') delete l.klausur!.haken![a.id];
    else if (vorlage) vorlage.aus = vorlage.aus.filter((x) => x !== a.id);
    speichern();
  }
  function eigenDazu() {
    const t = eigenText.trim();
    if (!t) return;
    const k = (l.klausur ??= {});
    k.eigene = [...(k.eigene ?? []), { id: 'e' + neueId(), text: t }];
    eigenText = '';
    speichern();
  }
  /** Eigene Punkte und Ausgeblendetes dieser Klausur gelten ab jetzt für alle Klausuren. */
  function alsVorlage() {
    const v = (d.einstellungen.klausurVorlage ??= { aus: [], eigene: [] });
    const eigene = (l.klausur?.eigene ?? []).map((e) => e.text);
    const aus = Object.entries(l.klausur?.haken ?? {}).filter(([id, x]) => x === 'aus' && STANDARD_PUNKTE.some((p) => p.id === id)).map(([id]) => id);
    v.eigene = [...new Set([...v.eigene, ...eigene])];
    v.aus = [...new Set([...v.aus, ...aus])];
    if (l.klausur) {
      // gleiche Punkte nicht doppelt zeigen: diese Klausur nutzt jetzt die Vorlage
      l.klausur.eigene = [];
      for (const id of aus) delete l.klausur.haken![id];
    }
    speichern();
    zeige(`Vorlage gespeichert: ${v.eigene.length} eigene, ${v.aus.length} ausgeblendet`);
  }
  function hinweisUmschalten() {
    const v = (d.einstellungen.klausurVorlage ??= { aus: [], eigene: [] });
    v.hinweis = v.hinweis === false ? undefined : false;
    speichern();
  }
  const zielLink = (p: Punkt): { href?: string; text: string; tun?: () => void } | null => {
    switch (p.ziel) {
      case 'stoff': return { text: 'Stoff', tun: () => onreiter('stoff') };
      case 'weg': return { text: p.id === 'verteilt' ? 'Verteilen' : 'Weg', tun: () => onreiter('weg') };
      case 'assistent': return { text: 'Planen', tun: onassistent };
      case 'kann': { const k = kurs.kannListen?.find((x) => x.leistungId === l.id); return k ? { href: `/kannliste/${kurs.id}?l=${k.id}`, text: 'Kann-Liste' } : { text: 'Anlegen', tun: () => onreiter('stoff') }; }
      case 'notenbuch': return { href: `/kurs/${kurs.id}?spalte=${l.id}`, text: 'Notenbuch' };
      case 'nachschreiben': return { href: '/nachschreiben', text: 'Nachschreiben' };
      case 'auswertung': return { href: `/klausur/${kurs.id}?l=${l.id}`, text: 'Auswertung' };
      case 'tafel': return { href: '/tafel', text: 'Tafel' };
      default: return null;
    }
  };
</script>

<div class="zeile wrap zw kopf">
  <div class="fort"><div class="balken"><i style="width: {punkte.length ? (erledigt / punkte.length) * 100 : 0}%"></i></div>{erledigt} von {punkte.length} erledigt{tageBis !== null && tageBis > 0 ? ` · noch ${tageBis} Tage` : ''}</div>
  <span class="klein leise"><span class="auto">auto</span> hakt L.E.O. selbst ab. Den Rest hakst du ab.</span>
</div>

{#each GRUPPEN as g (g.id)}
  {@const ps = punkte.filter((p) => p.gruppe === g.id)}
  {#if ps.length}
    <h3 class="klein">{g.name}</h3>
    <ul>
      {#each ps as p (p.id)}
        {@const z = zielLink(p)}
        <li class:erledigt={p.erledigt}>
          <button class="box" class:an={p.erledigt} class:halb={!p.erledigt && (p.teil ?? 0) > 0} disabled={p.von === 'auto'} onclick={() => haken(p)}
            aria-label="{p.titel} {p.erledigt ? 'erledigt' : 'offen'}" title={p.von === 'auto' ? 'von L.E.O. erkannt' : p.erledigt ? 'Haken entfernen' : 'abhaken'}>{p.erledigt ? '✓' : ''}</button>
          <div class="text"><b>{p.titel}</b>{#if p.unter}<span class="klein leise">{p.unter}</span>{/if}</div>
          <span class="rechts">
            {#if p.auto}<span class="auto">auto</span>{/if}
            {#if p.erledigt}<span class="klein leise">{p.von === 'hand' ? 'von Hand' : 'erledigt'}</span>
            {:else if p.faellig}<span class="frist klein" class:bald={bald(p)}>bis {datumWt(p.faellig)}</span>{/if}
            {#if z && !p.erledigt}
              {#if z.href}<a class="knopf mini" href={z.href}>{z.text}</a>{:else}<button class="knopf mini" onclick={z.tun}>{z.text}</button>{/if}
            {/if}
            {#if p.id !== 'termin'}<button class="weg" onclick={() => ausblenden(p)} aria-label="{p.titel} {p.eigen ? 'löschen' : 'ausblenden'}" title={p.eigen ? 'löschen' : 'für diese Klausur ausblenden'}>×</button>{/if}
          </span>
        </li>
      {/each}
    </ul>
  {/if}
{/each}

<div class="zeile wrap unten">
  <input class="eingabe" bind:value={eigenText} placeholder="Eigener Punkt, z. B. Kopien machen" onkeydown={(e) => e.key === 'Enter' && eigenDazu()} aria-label="Eigener Punkt" />
  <button class="knopf leise" disabled={!eigenText.trim()} onclick={eigenDazu}>+ Punkt</button>
  <button class="knopf leise" onclick={alsVorlage} title="Eigene Punkte und Ausgeblendetes gelten dann für jede Klausur">Als meine Vorlage für alle Klausuren</button>
  {#if ausgeblendet.length}<button class="pille" aria-expanded={ausgeblendetZeigen} onclick={() => (ausgeblendetZeigen = !ausgeblendetZeigen)}>{ausgeblendet.length} ausgeblendet</button>{/if}
  <label class="klein leise schalter"><input type="checkbox" checked={vorlage?.hinweis !== false} onchange={hinweisUmschalten} /> Fällige Punkte auf Heute zeigen</label>
</div>
{#if ausgeblendetZeigen}
  <div class="zeile wrap">
    {#each ausgeblendet as a (a.wo + a.id)}<button class="chip" onclick={() => zurueckholen(a)}>↺ {name(a.id)}{a.wo === 'vorlage' ? ' (Vorlage)' : ''}</button>{/each}
  </div>
{/if}

<style>
  .zeile { display: flex; gap: 8px; align-items: center; }
  .wrap { flex-wrap: wrap; }
  .zw { justify-content: space-between; }
  .kopf { margin: 6px 0 4px; }
  .fort { display: flex; align-items: center; gap: 10px; font-size: 13px; color: var(--leo-leise); }
  .balken { width: 200px; height: 8px; border-radius: 4px; background: var(--leo-linie-fein); overflow: hidden; }
  .balken i { display: block; height: 100%; background: var(--leo-akzent); }
  h3 { margin: 14px 0 2px; font-weight: 650; color: var(--leo-leise); }
  ul { list-style: none; padding: 0; margin: 0; }
  li { display: grid; grid-template-columns: 34px minmax(0, 1fr) auto; gap: 12px; align-items: center; padding: 9px 2px; border-top: 1px solid var(--leo-linie-fein); }
  .box { width: 30px; height: 30px; border-radius: 8px; border: 2px solid var(--leo-linie); background: var(--leo-karte); color: var(--leo-auf-akzent); font-weight: 700; padding: 0; }
  .box.an { background: var(--leo-akzent); border-color: var(--leo-akzent); }
  .box.halb { border-color: var(--leo-akzent); background: linear-gradient(90deg, var(--leo-akzent-hell) 60%, var(--leo-karte) 60%); }
  .box:disabled { opacity: 1; cursor: default; }
  .text { display: flex; flex-direction: column; min-width: 0; }
  .text b { font-weight: 600; }
  .erledigt .text b { color: var(--leo-leise); }
  .rechts { display: inline-flex; gap: 8px; align-items: center; flex-wrap: wrap; justify-content: flex-end; }
  .auto { font-size: var(--leo-text-xs); color: var(--leo-akzent); background: var(--leo-akzent-hell); border-radius: var(--leo-r-pill); padding: 2px 8px; font-weight: 600; }
  .frist { color: var(--leo-leise); white-space: nowrap; }
  .frist.bald { color: var(--leo-stern-text); background: var(--leo-stern-hell); font-weight: 650; padding: 3px 9px; border-radius: var(--leo-r-pill); }
  .mini { min-height: 32px; padding: 0 12px; }
  .weg { border: 0; background: transparent; color: var(--leo-leise); min-width: 32px; min-height: 32px; border-radius: 6px; }
  .weg:hover { background: var(--leo-taste); }
  .unten { margin-top: 14px; }
  .unten input.eingabe { flex: 1; min-width: 200px; }
  .chip { border: 1px solid var(--leo-linie); background: var(--leo-karte); min-height: 32px; }
  .schalter { display: inline-flex; gap: 6px; align-items: center; }
  @media (max-width: 700px) {
    li { grid-template-columns: 30px minmax(0, 1fr); }
    .rechts { grid-column: 2; justify-content: flex-start; }
    .balken { width: 120px; }
  }
</style>
