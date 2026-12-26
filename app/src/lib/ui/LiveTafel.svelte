<script lang="ts">
  // Tafel ohne Klasse in Leo Live (B4, E263): Aufgabe, PDF, Timer und Klausur-Uhr; mit eingefügten Namen auch
  // Namen ziehen und Gruppen; läuft eine Runde oder Methode, stehen ihre Reiter mit da.
  import { ohneKlasse } from '$lib/ohneklasse.svelte';
  import { gebildet } from '$lib/namen.svelte';
  import { neuerStand, ziehe } from '$lib/zufall';
  import { bilden } from '$lib/gruppen';
  import Tafel from './Tafel.svelte';
  import { untrack } from 'svelte';

  let { start, zu }: { start?: 'methode' | 'zufall' | 'gruppen' | 'aufgabe' | 'mitmachen' | 'timer' | 'pdf' | 'klausur'; zu?: () => void } = $props();
  const x = ohneKlasse(); // beim Öffnen festgelegt, wie die Anwesenden in der Live-Stunde
  const mit = x.liste.length > 0;
  const stand = neuerStand(false); // jeder einmal, dann beginnt die Runde neu
  let aktuell = $state<string | undefined>();
  const ziehen = () => (aktuell = ziehe(stand, x.liste.map((s) => s.id), () => 1) ?? undefined);
  const neuBilden = () => {
    gebildet.gruppen = bilden(x.liste.map((s) => ({ id: s.id, geschlecht: s.geschlecht, staerke: null })), { art: 'groesse', zahl: gebildet.je, leistung: false, geschlecht: false });
  };
  // „Gruppen an der Tafel“ soll Gruppen zeigen, nicht erst einen leeren Reiter
  if (untrack(() => start === 'gruppen' && mit && !gebildet.gruppen.length)) neuBilden();
</script>

<Tafel kurs={mit ? x.kurs : undefined} anwesend={x.liste} lernstoff={x.s.lernstoff} kurzVon={x.kurzVon}
  ziehen={mit ? ziehen : undefined} neuBilden={mit ? neuBilden : undefined} gruppen={gebildet.gruppen} {aktuell} {start} {zu} />
