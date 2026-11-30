<script lang="ts">
  // Tafelbild an die Stunde hängen (E163): am Handy/iPad öffnet sich direkt die Kamera, am PC die Dateiauswahl
  // (z. B. das Bild oder PDF, das die interaktive Tafel per Mail geschickt hat). Große Fotos werden verkleinert,
  // damit Gerät und Abgleich nicht volllaufen. Landet als Material dieser Stunde in der Dateiablage.
  import { app, speichern, zeige, dateiAblegen, neueId } from '$lib/speicher.svelte';
  import { tafelbildTitel, MAX_DATEI } from '$lib/material';
  import type { Kurs } from '$lib/typen';

  let { kurs, datum, text = 'Foto vom Tafelbild', klasse = 'pille' }: { kurs: Kurs; datum: string; text?: string; klasse?: string } = $props();
  const d = app.d!;
  let feld = $state<HTMLInputElement>();
  let laedt = $state(false);

  /** Fotos über 1,5 MB auf höchstens 2400 px lange Seite als JPEG. Klappt das nicht (z. B. HEIC am PC), bleibt das Original. */
  async function verkleinern(f: File): Promise<File> {
    if (!f.type.startsWith('image/') || f.type === 'image/gif' || f.size < 1.5 * 1024 * 1024) return f;
    try {
      const bild = await createImageBitmap(f);
      const s = Math.min(1, 2400 / Math.max(bild.width, bild.height));
      const c = document.createElement('canvas');
      c.width = Math.round(bild.width * s); c.height = Math.round(bild.height * s);
      c.getContext('2d')!.drawImage(bild, 0, 0, c.width, c.height);
      const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.85));
      return blob && blob.size < f.size ? new File([blob], f.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' }) : f;
    } catch { return f; }
  }

  async function ablegen(liste: FileList | null | undefined) {
    const fs = [...(liste ?? [])];
    if (!fs.length) return;
    laedt = true;
    let n = 0;
    try {
      for (const roh of fs) {
        const f = await verkleinern(roh);
        if (f.size > MAX_DATEI) { zeige(`${f.name}: größer als 15 MB`); continue; }
        try {
          const datei = await dateiAblegen(f);
          d.material.push({ id: 'm' + neueId(), kursId: kurs.id, ort: 'stunde', datum, titel: tafelbildTitel(d.material, kurs.id, datum), art: 'datei', datei, erstellt: new Date().toISOString() });
          n++;
        } catch (e) { zeige((e as Error).message); }
      }
    } finally { laedt = false; }
    if (n) { speichern(); zeige(n === 1 ? 'Tafelbild an die Stunde gehängt' : `${n} Tafelbilder an die Stunde gehängt`); }
  }
</script>

<button class={klasse} onclick={() => feld?.click()} disabled={laedt}>{laedt ? 'wird abgelegt …' : text}</button>
<input type="file" accept="image/*,application/pdf" capture="environment" multiple hidden bind:this={feld}
  onchange={(e) => { ablegen(e.currentTarget.files); e.currentTarget.value = ''; }} />
