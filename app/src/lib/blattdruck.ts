// Eine schlichte Tabelle als eigenes Blatt drucken (oder als PDF sichern). Nur Text, keine Navigation.

export function druckeTabelle(titel: string, hinweis: string, kopf: string[], zeilen: string[][]) {
  const blatt = document.createElement('div');
  blatt.className = 'kartendruck-wurzel druckblatt';
  const neu = (art: string, text?: string, in_: HTMLElement = blatt) => {
    const e = document.createElement(art);
    if (text !== undefined) e.textContent = text;
    in_.append(e);
    return e;
  };
  neu('h1', titel);
  neu('p', hinweis);
  const tabelle = neu('table');
  const k = neu('tr', undefined, neu('thead', undefined, tabelle));
  kopf.forEach((t) => neu('th', t, k));
  const rumpf = neu('tbody', undefined, tabelle);
  for (const z of zeilen) {
    const tr = neu('tr', undefined, rumpf);
    z.forEach((t) => neu('td', t, tr));
  }
  const weg = () => { blatt.remove(); document.body.classList.remove('kartendruck'); };
  document.body.append(blatt);
  document.body.classList.add('kartendruck');
  addEventListener('afterprint', weg, { once: true });
  print();
}
