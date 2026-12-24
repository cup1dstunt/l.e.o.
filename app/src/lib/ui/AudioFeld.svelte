<script lang="ts">
  // Eigene Ansage (E287): am Gerät einsprechen oder eine Audiodatei wählen. Liegt verschlüsselt in der Dateiablage.
  import { dateiAblegen, dateiHolen } from '$lib/speicher.svelte';
  import { zeige } from '$lib/hinweis.svelte';
  import type { Schreibaufgabe } from '$lib/schreibaufgabe';

  let { audio = $bindable(), laeuft = $bindable(false) }: { audio?: Schreibaufgabe['audio']; laeuft?: boolean } = $props();
  const MAX_SEKUNDEN = 120;
  const kannAufnehmen = typeof window !== 'undefined' && 'MediaRecorder' in window && !!navigator.mediaDevices?.getUserMedia;
  let rekorder: MediaRecorder | null = null;
  let sekunden = $state(0);
  let url = $state('');
  let weg = false;
  let feld = $state<HTMLInputElement>();

  $effect(() => {
    const a = audio;
    let neu = '';
    let alt = false;
    url = '';
    if (a) dateiHolen(a.id, a.typ).then((b) => { if (!alt) url = neu = URL.createObjectURL(b); }).catch(() => {});
    return () => { alt = true; if (neu) URL.revokeObjectURL(neu); };
  });
  $effect(() => () => { weg = true; rekorder?.stop(); });

  async function ablegen(f: File) {
    try { audio = await dateiAblegen(f); }
    catch (e) { zeige((e as Error).message); }
  }
  async function aufnehmen() {
    let strom: MediaStream;
    try { strom = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch { zeige('Kein Zugriff aufs Mikrofon. Erlaube ihn im Browser oder wähle eine Datei.'); return; }
    if (weg) { strom.getTracks().forEach((t) => t.stop()); return; }
    const teile: Blob[] = [];
    const r = new MediaRecorder(strom);
    let uhr: ReturnType<typeof setInterval>;
    r.ondataavailable = (e) => teile.push(e.data);
    r.onstop = () => {
      clearInterval(uhr);
      strom.getTracks().forEach((t) => t.stop());
      rekorder = null;
      laeuft = false;
      if (weg) return;
      const typ = (r.mimeType || 'audio/webm').split(';')[0];
      ablegen(new File(teile, `Ansage.${typ.includes('mp4') ? 'm4a' : typ.includes('ogg') ? 'ogg' : 'webm'}`, { type: typ }));
    };
    rekorder = r;
    sekunden = 0;
    laeuft = true;
    r.start();
    uhr = setInterval(() => { if (++sekunden >= MAX_SEKUNDEN) r.stop(); }, 1000);
  }
  function gewaehlt(e: Event & { currentTarget: HTMLInputElement }) {
    const f = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!f) return;
    if (!f.type.startsWith('audio/')) { zeige('Das ist keine Audiodatei (zum Beispiel MP3, M4A oder WAV).'); return; }
    ablegen(f);
  }
</script>

<div class="audio" role="group" aria-label="Eigene Aufnahme">
  <span class="klein"><b>Eigene Aufnahme</b> (optional, ersetzt die Computerstimme)</span>
  {#if laeuft}
    <div class="zeile wrap"><button type="button" class="knopf haupt" onclick={() => rekorder?.stop()}>Aufnahme beenden</button><span class="klein" role="status">Aufnahme läuft, {sekunden} s</span></div>
  {:else}
    <div class="zeile wrap">
      {#if kannAufnehmen}<button type="button" class="chip" onclick={aufnehmen}>{audio ? 'Neu einsprechen' : 'Einsprechen'}</button>{/if}
      <button type="button" class="chip" onclick={() => feld?.click()}>Audiodatei wählen</button>
      <input type="file" accept="audio/*" hidden bind:this={feld} onchange={gewaehlt} />
      {#if audio}<button type="button" class="link klein" onclick={() => (audio = undefined)}>Aufnahme entfernen</button>{/if}
    </div>
    {#if audio}
      <span class="klein leise">{audio.name}</span>
      {#if url}<audio controls src={url}></audio>{/if}
    {/if}
  {/if}
</div>

<style>
  .audio { display: grid; gap: 6px; }
  audio { width: 100%; max-width: 420px; }
</style>
