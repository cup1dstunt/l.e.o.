<script lang="ts">
  // QR-Code als SVG (P15, E166). Immer dunkel auf weiß mit Ruhezone, damit Handykameras ihn auch im dunklen Modus lesen.
  import qrcode from 'qrcode-generator';
  let { text, groesse = 220, titel = 'QR-Code' }: { text: string; groesse?: number | string; titel?: string } = $props();
  const qr = $derived.by(() => {
    const q = qrcode(0, 'M');
    q.addData(text, 'Byte');
    q.make();
    const n = q.getModuleCount();
    let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + 4},${r + 4}h1v1h-1z`;
    return { n: n + 8, d };
  });
</script>

<svg class="qr" viewBox="0 0 {qr.n} {qr.n}" width={groesse} height={groesse} role="img" aria-label={titel} shape-rendering="crispEdges">
  <rect width={qr.n} height={qr.n} fill="#fff" />
  <path d={qr.d} fill="#111" />
</svg>

<style>
  .qr { display: block; border-radius: 8px; max-width: 100%; height: auto; }
</style>
