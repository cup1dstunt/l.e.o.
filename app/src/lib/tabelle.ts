// Kluge Tabellen (E184): Der Rahmen merkt, ob links oder rechts noch Spalten versteckt sind,
// und setzt data-links / data-rechts. Die CSS in app.css zeigt dann einen leisen Schatten an der festen Namensspalte
// bzw. an der festen Spalte rechts, damit man sieht, dass es weitergeht. Ohne Überlauf: kein Schatten, kein Rollbalken-Rätsel.

export function zustand(scrollLeft: number, scrollWidth: number, clientWidth: number) {
  const rest = scrollWidth - clientWidth - scrollLeft;
  return { links: scrollLeft > 1, rechts: rest > 1 };
}

export function tabelle(node: HTMLElement) {
  let bild = 0;
  const pruefen = () => {
    bild = 0;
    const z = zustand(node.scrollLeft, node.scrollWidth, node.clientWidth);
    node.toggleAttribute('data-links', z.links);
    node.toggleAttribute('data-rechts', z.rechts);
  };
  const spaeter = () => { if (!bild) bild = requestAnimationFrame(pruefen); };
  node.addEventListener('scroll', spaeter, { passive: true });
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(spaeter) : null;
  ro?.observe(node);
  const t = node.querySelector('table');
  if (t) ro?.observe(t);
  pruefen();
  return {
    destroy() {
      node.removeEventListener('scroll', spaeter);
      ro?.disconnect();
      if (bild) cancelAnimationFrame(bild);
    }
  };
}
