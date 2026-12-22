<script lang="ts">
  // Nach dem Beenden der Tafel-Ansicht (E176): Auswahl, wohin es weitergeht, statt automatisch auf Heute.
  // Der Bildschirm kann noch geteilt sein, deshalb hier nur Kacheln ohne Daten und ein Hinweis zu Notenbuch und Mündlich.
  // Jede Auswahl ersetzt den Eintrag im Verlauf, damit „Zurück“ im Browser die Tafel nicht wieder öffnet.
  import { goto, replaceState } from '$app/navigation';
  import { page } from '$app/state';
  import { app } from '$lib/speicher.svelte';
  import { stundenHeute, isoDatum } from '$lib/hilfen';
  import { istAn } from '$lib/module';
  import { stundenAdresse } from '$lib/stundenzeit';
  import { sitzung } from '$lib/sitzung.svelte';
  import { untrack } from 'svelte';
  import { LIVE } from '$lib/edition';

  // `zu`: Tafel lag über einer Seite (Live-Stunde), die bleibt mit ihrem Zustand stehen und wird nur freigelegt.
  // `vorTitel`: Name dieser Seite. Ohne `zu` gilt die zuletzt besuchte Seite vor der Tafel (sitzung.vorTafel).
  let { zu, vorTitel, kursName, weiter }: { zu?: () => void; vorTitel?: string; kursName?: string; weiter: () => void } = $props();
  const d = app.d!;

  function ohneTafel() {
    const u = new URL(page.url);
    if (!u.searchParams.has('tafel')) return;
    u.searchParams.delete('tafel');
    replaceState(u, page.state);
  }
  const hin = (pfad: string) => goto(pfad, { replaceState: true });

  const jetzt = new Date();
  const plan = stundenHeute(d, jetzt);
  const s = plan.laeuft;
  const kurs = s?.kursId && istAn(d.einstellungen, 'stunde') ? d.kurse.find((k) => k.id === s.kursId) : undefined;
  const live = kurs && s ? stundenAdresse(kurs.id, { datum: isoDatum(jetzt), beginn: s.beginn }) : undefined;
  type Kachel = { titel: string; text: string; los: () => void; haupt?: boolean };
  // Einmal beim Öffnen festgelegt; die Auswahl ändert sich nicht, solange der Screen steht.
  const kacheln = untrack(() => {
    const hierLive = !!zu && page.url.pathname.startsWith('/stunde/');
    // Kam die Tafel über die Navigation „Tafel“ (…?tafel=1), war die Ansicht davor eine andere Seite.
    const ueberNavigation = page.url.searchParams.has('tafel');

    const k: Kachel[] = [];
    const v0 = sitzung.vorTafel;
    const v = v0 && !(hierLive && v0.pfad.split('?')[0] === page.url.pathname) ? v0 : undefined; // nicht zweimal dieselbe Stunde
    if (zu && !ueberNavigation) k.push({ titel: 'Zurück', text: hierLive && kursName ? `Live-Stunde ${kursName}` : vorTitel || 'Vorherige Ansicht', los: () => zu!(), haupt: true });
    else if (v) k.push({ titel: 'Zurück', text: v.titel, los: () => hin(v.pfad), haupt: true });
    if (hierLive && ueberNavigation) k.push({ titel: 'Live-Stunde', text: kursName || 'Diese Stunde', los: () => { ohneTafel(); zu!(); }, haupt: !v });
    else if (live && !hierLive) k.push({ titel: 'Live-Stunde', text: `${kurs!.name}, läuft gerade`, los: () => hin(live) });
    if (LIVE) k.push({ titel: 'Start', text: 'Alle Werkzeuge', los: () => hin('/') }, { titel: 'Sammlung', text: 'Vorbereitete Aktivitäten', los: () => hin('/planung?reiter=interaktiv') });
    else k.push({ titel: 'Heute', text: 'Startseite mit dem Tagesablauf', los: () => hin('/') });
    if (istAn(d.einstellungen, 'stundenplan')) k.push({ titel: 'Stundenplan', text: 'Woche und Tag', los: () => hin('/stundenplan') });
    return k;
  });
</script>

<div class="ende">
  <h2>Tafel beendet</h2>
  {#if !LIVE}
    <p class="hinweis" role="note">
      Wird der Bildschirm noch auf die Tafel geteilt? Notenbuch und Mündlich erst öffnen, wenn das Bild nicht mehr dort zu sehen ist.
    </p>
  {/if}
  <div class="kacheln">
    {#each kacheln as k}
      <button class="kachel" class:haupt={k.haupt} onclick={k.los}><b>{k.titel}</b><span>{k.text}</span></button>
    {/each}
  </div>
  <button class="knopf leise" onclick={weiter}>Doch weiter an der Tafel</button>
</div>

<style>
  .ende { max-width: 760px; margin: auto; width: 100%; display: flex; flex-direction: column; gap: 18px; padding: 24px 0; }
  h2 { margin: 0; font-size: 28px; }
  .hinweis { margin: 0; padding: 12px 16px; border-radius: 10px; background: var(--leo-stern-hell); border-left: 4px solid var(--leo-stern); font-size: 17px; }
  .kacheln { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; }
  .kachel { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; min-height: 96px; padding: 16px 18px; text-align: left;
    border: 1px solid var(--leo-linie); border-radius: 12px; background: var(--leo-karte); color: inherit; font: inherit; cursor: pointer; }
  .kachel b { font-size: 20px; }
  .kachel span { color: var(--leo-leise); }
  .kachel:hover { border-color: var(--leo-akzent); }
  .kachel.haupt { border: 2px solid var(--leo-akzent); background: var(--leo-akzent-hell); }
  .knopf { align-self: center; }
</style>
