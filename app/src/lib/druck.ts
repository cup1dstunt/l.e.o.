// Kurzer Tipp = sofort bewerten, Doppeltipp/Doppelklick oder langes Drücken = Fenster öffnen (E66, E73b, E153)
/** Abstand, in dem zwei Tipps als Doppeltipp gelten */
export const DOPPEL_MS = 400;

export function druck(node: HTMLElement, opt: { kurz: () => void; lang: () => void }) {
  let o = opt;
  let t: ReturnType<typeof setTimeout> | undefined;
  let langAusgeloest = false;
  const start = (e: PointerEvent) => {
    if (e.button !== 0) return;
    langAusgeloest = false;
    clearTimeout(t);
    t = setTimeout(() => {
      langAusgeloest = true;
      navigator.vibrate?.(15);
      o.lang();
    }, 480);
  };
  const stopp = () => clearTimeout(t);
  // Doppeltippen selbst erkennen (30.11.2026): Safari auf dem iPad löst `dblclick` bei Fingertipps nicht zuverlässig aus,
  // etwa wenn sich zwischen den Tipps etwas auf der Seite ändert (Hinweisleiste, Smiley wird gefüllt).
  let letzterKlick = 0;
  let doppelOffen = false; // zweiter Klick schon als Doppeltipp behandelt: das folgende `dblclick` nicht nochmal
  const klick = (e: MouseEvent) => {
    if (langAusgeloest) {
      langAusgeloest = false;
      e.preventDefault();
      return;
    }
    const jetzt = Date.now();
    if (jetzt - letzterKlick < DOPPEL_MS) {
      letzterKlick = 0;
      doppelOffen = true;
      setTimeout(() => (doppelOffen = false), DOPPEL_MS);
      e.preventDefault();
      o.lang();
      return;
    }
    letzterKlick = jetzt;
    o.kurz();
  };
  const doppel = (e: MouseEvent) => {
    e.preventDefault();
    if (doppelOffen) return; // schon über die beiden Klicks erkannt
    o.lang();
  };
  const menue = (e: Event) => e.preventDefault();
  node.addEventListener('pointerdown', start);
  node.addEventListener('pointerup', stopp);
  node.addEventListener('pointerleave', stopp);
  node.addEventListener('pointercancel', stopp);
  node.addEventListener('click', klick);
  node.addEventListener('dblclick', doppel);
  node.addEventListener('contextmenu', menue);
  return {
    update(n: typeof opt) { o = n; },
    destroy() {
      node.removeEventListener('pointerdown', start);
      node.removeEventListener('pointerup', stopp);
      node.removeEventListener('pointerleave', stopp);
      node.removeEventListener('pointercancel', stopp);
      node.removeEventListener('click', klick);
      node.removeEventListener('dblclick', doppel);
      node.removeEventListener('contextmenu', menue);
    }
  };
}
