<script lang="ts">
  // Druckbogen: hängt direkt am body (siehe MethodenKarten.svelte), am Bildschirm unsichtbar.
  import { istBlatt, type Karte } from '$lib/methodenkarten';
  import KartenKarte from './KartenKarte.svelte';
  // Schnittmarken als Rahmenlinien statt Hintergrund: Sie erscheinen auch, wenn der Browser keine Hintergründe druckt.
  const MARKEN = ['ol h', 'ol v', 'or h', 'or v', 'ul h', 'ul v', 'ur h', 'ur v'];
  let { karten, gross }: { karten: Karte[]; gross: boolean } = $props();
</script>

<div class="kartendruck-wurzel" data-test="karten-druck">
  <section class="bogen" class:gross={gross || karten.some((k) => istBlatt(k.art))}>
    {#each karten as k (k.id)}<div class="zelle">{#each MARKEN as m}<i class="m {m}" aria-hidden="true"></i>{/each}<KartenKarte {k} groesse={gross || istBlatt(k.art)} /></div>{/each}
  </section>
</div>

<style>
  .kartendruck-wurzel { display: none; }
  @media print {
    .kartendruck-wurzel { display: block; }
    .bogen { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0; }
    .bogen.gross { grid-template-columns: minmax(0, 1fr); }
    /* Dezente Schnittmarken: kurze Striche außerhalb der Ecken jeder Karte */
    .zelle {
      padding: 5mm; break-inside: avoid; page-break-inside: avoid;
      position: relative;
    }
    .m { position: absolute; border: 0 solid #555; }
    .m.h { width: 2.5mm; border-top-width: .25mm; }
    .m.v { height: 2.5mm; border-left-width: .25mm; }
    .m.ol.h, .m.or.h { top: 5mm; } .m.ol.v, .m.or.v { top: 1.5mm; }
    .m.ul.h, .m.ur.h { bottom: 5mm; } .m.ul.v, .m.ur.v { bottom: 1.5mm; }
    .m.ol.h, .m.ul.h { left: 1.5mm; } .m.ol.v, .m.ul.v { left: 5mm; }
    .m.or.h, .m.ur.h { right: 1.5mm; } .m.or.v, .m.ur.v { right: 5mm; }
  }
</style>
