// Gruppen an der Tafel so groß wie möglich (E275): vergrößert --gs am Raster, solange alles ohne Scrollen
// auf die Tafel passt und kein Name umbricht. Kleiner als die Grundgröße (1) wird nie.
const MAX = 2.4;

export function einpassen(raster: HTMLElement) {
  const tafel = raster.closest<HTMLElement>('.beamer')!;
  let bild = 0;
  const passt = () => tafel.scrollHeight <= tafel.clientHeight + 1
    && [...raster.querySelectorAll('p')].every((p) => p.scrollWidth <= p.clientWidth + 1);
  const setzen = (s: number) => raster.style.setProperty('--gs', String(s));
  const messen = () => {
    bild = 0;
    raster.classList.add('eine-zeile');
    let unten = 1, oben = MAX;
    for (let i = 0; i < 8; i++) {
      const mitte = (unten + oben) / 2;
      setzen(mitte);
      if (passt()) unten = mitte; else oben = mitte;
    }
    if (tafel.clientWidth < 900) unten = 1; // am Handy bleibt alles wie gewohnt
    setzen(unten);
    if (unten < 1.01) raster.classList.remove('eine-zeile'); // lange Namen dürfen dann umbrechen
  };
  const planen = () => (bild ||= requestAnimationFrame(messen));
  const groesse = new ResizeObserver(planen);
  groesse.observe(tafel);
  const inhalt = new MutationObserver(planen);
  inhalt.observe(raster, { childList: true, subtree: true, characterData: true });
  planen();
  return { destroy() { cancelAnimationFrame(bild); groesse.disconnect(); inhalt.disconnect(); } };
}
