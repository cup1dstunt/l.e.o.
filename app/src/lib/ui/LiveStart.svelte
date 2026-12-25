<script lang="ts">
  // Startseite von Leo Live (B4, E263): große Kacheln, der häufigste Weg zuerst.
  import { app, mitBereit } from '$lib/speicher.svelte';
  import { codeZeigen } from '$lib/mitmachen';
  import Seitenkopf from './Seitenkopf.svelte';

  const raum = $derived(app.d?.einstellungen.schnellstart?.lernstoff.mitmachen);
  const laeuft = $derived(!!raum && !raum.beendet);
  const sammlung = $derived(app.d?.einstellungen.mitRunden?.length ?? 0);
  const kacheln = $derived([
    { href: '/schnellstart', titel: laeuft ? 'Zur laufenden Runde' : 'Jetzt starten', text: laeuft ? `Code ${codeZeigen(raum!.code)}` : 'Frage, Quiz oder Umfrage, alle antworten am Handy', haupt: true },
    { href: '/planung?reiter=interaktiv', titel: 'Sammlung', text: sammlung ? `${sammlung} vorbereitet, Neues anlegen oder importieren` : 'Quiz, Leserennen und Abläufe vorbereiten' },
    { href: '/geschichte', titel: 'Entscheidungsgeschichte', text: 'Die Klasse wählt, wie es weitergeht' },
    { href: '/schreibtrainer', titel: 'Schreibtrainer', text: 'Argument, Outline, Mediation, Hören und Schreiben' },
    { href: '/sprechkarten', titel: 'Sprechkarten', text: '60 Sekunden, Small Talk, Vier Gruppen, Kettengeschichte' },
    { href: '/methoden', titel: 'Methoden', text: 'Gruppenpuzzle, Placemat, Stationen, Karten drucken' },
    { href: '/gruppen', titel: 'Zufall und Gruppen', text: 'Namen ziehen, Gruppen bilden' },
    { href: '/tafel', titel: 'Tafel', text: 'Aufgabe, PDF, Timer, Klausur-Uhr' }
  ]);
</script>

<svelte:head><title>Leo Live</title></svelte:head>

<Seitenkopf titel="Start" info="Mitmachen und Methoden" />

<div class="seite start">
  <img src="/live/wortmarke.svg" alt="L.E.O. Live" class="marke hell" />
  <img src="/live/wortmarke-dunkel.svg" alt="L.E.O. Live" class="marke dunkel" />
  <nav class="kacheln" aria-label="Was möchtest du tun?">
    {#each kacheln as k (k.href)}
      <a class="kachel" class:haupt={k.haupt} href={k.href}><b>{k.titel}</b><span>{k.text}</span></a>
    {/each}
  </nav>
  {#if !mitBereit()}
    <p class="karte klein">Damit Handys mitmachen können, trage einmal den Schulcode ein. <a href="/mehr#briefkasten">Zum Schul-Briefkasten</a>. Tafel, Methoden und Gruppen gehen auch ohne.</p>
  {/if}
</div>

<style>
  .start { padding: 20px 32px 40px; display: grid; gap: 16px; align-content: start; grid-template-columns: minmax(0, 1fr); max-width: 900px; }
  @media (max-width: 900px) { .start { padding: 16px; } }
  .marke { height: 56px; width: auto; max-width: 100%; justify-self: start; }
  .kacheln { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 12px; }
  .kachel { display: flex; flex-direction: column; gap: 4px; min-height: 108px; padding: 16px 18px; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-l); background: var(--leo-karte); color: var(--leo-tinte); text-decoration: none; }
  .kachel b { font-size: var(--leo-text-l); }
  .kachel span { color: var(--leo-leise); line-height: 1.4; }
  .kachel:hover { border-color: var(--leo-akzent); }
  .kachel.haupt { grid-column: 1 / -1; border: 2px solid var(--leo-akzent); background: var(--leo-akzent-hell); }
  .dunkel { display: none; }
  :global(:root[data-theme='dunkel']) .dunkel { display: block; }
  :global(:root[data-theme='dunkel']) .hell { display: none; }
  @media (prefers-color-scheme: dark) {
    :global(:root:not([data-theme='hell'])) .dunkel { display: block; }
    :global(:root:not([data-theme='hell'])) .hell { display: none; }
  }
</style>
