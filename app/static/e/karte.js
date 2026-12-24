// @ts-nocheck – reines Browser-JavaScript: Lernlandkarte auf dem Schülerhandy (E279), geprüft durch tests/lernkarte-link.mjs.
// Die Straße zeigt die Stationen; antippen öffnet die „Ich kann“-Punkte. Jede Änderung wird nach kurzer Pause
// verschlüsselt gesendet: einmal für die Lehrkraft (öffentlicher Schlüssel der Runde) und einmal als eigene Kopie
// (Schlüssel aus dem Link), damit die Kreuze auch auf einem anderen Gerät wieder da sind.
const CSS = `
  .strasse { position: relative; margin: 12px -16px; background: var(--leo-akzent-hell); overflow: hidden; container-type: inline-size; }
  .strasse svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  .strasse path { fill: none; vector-effect: non-scaling-stroke; stroke-linecap: round; }
  .o { position: absolute; width: 0; height: 0; }
  .kn { position: absolute; translate: -50% -50%; width: 48px; height: 48px; border-radius: 50%; border: 4px solid var(--leo-karte); background: var(--leo-karte); color: var(--leo-akzent); font: inherit; font-weight: 700; display: grid; place-items: center; padding: 0; box-shadow: 0 0 0 2px var(--leo-akzent); }
  button.kn { cursor: pointer; }
  .kn.voll { background: var(--leo-akzent); color: var(--leo-auf-akzent); }
  .kn.teil { background: linear-gradient(90deg, var(--leo-akzent) 50%, var(--leo-karte) 50%); color: var(--leo-tinte); }
  .kn.wahl { border-style: dashed; border-color: var(--leo-akzent); box-shadow: none; }
  .kn.schild { background: var(--leo-stern-hell); color: inherit; box-shadow: none; }
  .tx { position: absolute; top: 0; translate: 0 -50%; width: max-content; max-width: 48cqw; background: var(--leo-karte); border: 1px solid var(--leo-linie); border-radius: 10px; padding: 6px 10px; overflow-wrap: anywhere; font: inherit; color: inherit; text-align: left; line-height: 1.3; }
  .o.l .tx { left: 34px; } .o.r .tx { right: 34px; text-align: right; }
  .tx small { display: block; color: var(--leo-leise); font-size: 12px; }
  .blatt { position: fixed; left: 0; right: 0; bottom: 0; max-height: 82vh; overflow-y: auto; background: var(--leo-karte); border-radius: 16px 16px 0 0; box-shadow: 0 -8px 30px rgb(0 0 0 / .25); padding: 16px; z-index: 5; }
  .dunkel { position: fixed; inset: 0; background: rgb(0 0 0 / .3); border: 0; z-index: 4; width: 100%; }
  .blatt h2 button { font: inherit; border: 0; border-radius: 10px; background: var(--leo-akzent); color: var(--leo-auf-akzent); min-height: 44px; padding: 0 16px; }
  .blatt a { display: inline-block; margin: 8px 8px 0 0; color: var(--leo-akzent); }
  .standzeile { position: sticky; bottom: 0; background: var(--leo-papier); padding: 10px 0; font-size: 14px; }
`;
const b64 = (u) => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const roh = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export async function karte({ bogen, hash, token, eigenSchluessel, seite, $, esc, rufen, verschluesseln, fristLang }) {
  document.title = 'Lernlandkarte · L.E.O.';
  document.head.append($(`<style>${CSS}</style>`));
  const zusatz = new TextEncoder().encode(hash);
  const key = eigenSchluessel ? await crypto.subtle.importKey('raw', roh(eigenSchluessel), 'AES-GCM', false, ['encrypt', 'decrypt']).catch(() => null) : null;
  let wahl = {};
  let gelesen = true;
  if (bogen.eigen) {
    try {
      const klar = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: roh(bogen.eigen.iv), additionalData: zusatz }, key, roh(bogen.eigen.geheim));
      wahl = JSON.parse(new TextDecoder().decode(klar)).kann ?? {};
    } catch { gelesen = false; }
  }
  // Ohne die früheren Kreuze würde Speichern sie überschreiben
  if (!key || !gelesen) {
    seite.replaceChildren($(`<section class="karte fehler"><h2>Link unvollständig</h2><p style="margin:0">Bitte öffne den Link genau so, wie er in der Mail steht.</p></section>`));
    return;
  }

  const punkte = bogen.punkte;
  const zu = (id) => punkte.filter((p) => p.stationId === id);
  const ids = new Set(bogen.weg.flatMap((e) => e.stationen.map((s) => s.id)));
  const rest = punkte.filter((p) => !ids.has(p.stationId));
  const weg = bogen.weg.map((e) => ({ ...e, stationen: [...e.stationen] }));
  if (rest.length) weg.push({ titel: 'Außerdem', stationen: [{ id: '', titel: 'Weitere Punkte', art: 'pflicht' }] });
  const punkteVon = (s) => (s.id ? zu(s.id) : rest);
  const zustand = (s) => {
    const p = punkteVon(s);
    if (!p.length) return '';
    if (p.every((x) => wahl[x.id] === 3)) return 'voll';
    return p.some((x) => wahl[x.id] > 1) ? 'teil' : '';
  };

  const stand = $(`<div class="standzeile" role="status"></div>`);
  const zeigeStand = (t) => {
    const n = punkte.filter((p) => wahl[p.id]).length;
    stand.textContent = t ?? `${n} von ${punkte.length} Punkten abgehakt. Du kannst bis ${fristLang(bogen.frist)} ändern.`;
  };
  let uhr, laeuft = Promise.resolve();
  const senden = () => {
    clearTimeout(uhr);
    uhr = undefined;
    laeuft = laeuft.then(async () => {
      try {
        const inhalt = { kann: wahl, fragen: [] };
        const antwort = await verschluesseln(bogen.schluessel, hash, inhalt);
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const geheim = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: zusatz }, key, new TextEncoder().encode(JSON.stringify(inhalt)));
        await rufen('abgeben', { t: token, antwort, eigen: { iv: b64(iv), geheim: b64(geheim) } });
        zeigeStand(`✓ Gespeichert. Du kannst bis ${fristLang(bogen.frist)} ändern.`);
      } catch (e) {
        zeigeStand(`Nicht gespeichert: ${e.message} Tippe einen Punkt noch einmal an.`);
      }
    });
  };
  const merken = () => { zeigeStand('Wird gespeichert …'); clearTimeout(uhr); uhr = setTimeout(senden, 1200); };
  addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && uhr) senden(); });

  const flaeche = $(`<div class="strasse"></div>`);
  const zeichnen = () => {
    const orte = [];
    let nr = 0;
    weg.forEach((e, i) => { orte.push({ e, i }); for (const s of e.stationen) orte.push({ s, nr: ++nr }); });
    orte.forEach((o, i) => { o.x = i % 2 ? 80 : 20; o.y = 56 + i * 100; });
    const hoehe = (orte.at(-1)?.y ?? 0) + 70;
    const d = orte.map((o, i) => {
      if (!i) return `M ${o.x} 0 L ${o.x} ${o.y}`;
      const a = orte[i - 1], m = (a.y + o.y) / 2;
      return `C ${a.x} ${m} ${o.x} ${m} ${o.x} ${o.y}`;
    }).join(' ');
    flaeche.style.height = hoehe + 'px';
    flaeche.replaceChildren($(`<svg viewBox="0 0 100 ${hoehe}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" stroke="var(--leo-karte)" stroke-width="36"/><path d="${d}" stroke="var(--leo-leise)" stroke-width="28"/><path d="${d}" stroke="var(--leo-karte)" stroke-width="2.5" stroke-dasharray="10 10"/></svg>`));
    for (const o of orte) {
      const box = $(`<div class="o ${o.x < 50 ? 'l' : 'r'}" style="left:${o.x}%;top:${o.y}px"></div>`);
      if (o.e) box.append($(`<span class="kn schild">⚑</span>`), $(`<span class="tx"><b>${esc(o.e.titel || `Etappe ${o.i + 1}`)}</b></span>`));
      else {
        const z = zustand(o.s), n = punkteVon(o.s).length;
        const knopf = $(`<button type="button" class="kn ${z} ${o.s.art === 'pflicht' ? '' : 'wahl'}" data-station="${esc(o.s.id)}" aria-label="${esc(o.s.titel)}">${o.nr}</button>`);
        const text = $(`<button type="button" class="tx"><b>${esc(o.s.titel)}</b><small>${[o.s.art === 'wahl' ? 'Wahl' : o.s.art === 'extra' ? 'Extra' : '', z === 'voll' ? 'sicher' : n ? `${punkteVon(o.s).filter((p) => wahl[p.id]).length} von ${n} abgehakt` : ''].filter(Boolean).join(' · ')}</small></button>`);
        knopf.onclick = text.onclick = () => blatt(o.s);
        box.append(knopf, text);
      }
      flaeche.append(box);
    }
  };
  function blatt(s) {
    const zuKnopf = $(`<button type="button">Fertig</button>`);
    const b = $(`<section class="blatt" role="dialog" aria-label="${esc(s.titel)}"><h2>${esc(s.titel)}</h2></section>`);
    b.querySelector('h2').append(zuKnopf);
    const hinten = $(`<button type="button" class="dunkel" aria-label="Schließen" tabindex="-1"></button>`);
    const schliessen = () => { b.remove(); hinten.remove(); removeEventListener('keydown', taste); zeichnen(); if (uhr) senden(); };
    const taste = (e) => { if (e.key === 'Escape') schliessen(); };
    zuKnopf.onclick = hinten.onclick = schliessen;
    addEventListener('keydown', taste);
    const liste = punkteVon(s);
    if (!liste.length) b.append($(`<p class="leise">Hier gibt es nichts abzuhaken.</p>`));
    for (const p of liste) {
      const z = $(`<div class="kann"><p>${esc(p.text)}</p><div class="drei" role="group" aria-label="${esc(p.text)}"></div></div>`);
      const box = z.querySelector('.drei');
      for (const [w, t] of [[1, 'noch nicht'], [2, 'teilweise'], [3, 'sicher']]) {
        const k = $(`<button type="button" aria-pressed="${wahl[p.id] === w}">${t}</button>`);
        k.onclick = () => { wahl[p.id] = w; box.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === k))); merken(); };
        box.append(k);
      }
      b.append(z);
    }
    for (const l of s.links ?? []) if (/^https?:\/\//i.test(l.url)) b.append($(`<a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.titel)} ↗</a>`));
    seite.append(hinten, b);
  }
  zeichnen();
  zeigeStand();
  seite.replaceChildren(
    $(`<p class="marke">L.E.O. · Lernlandkarte</p>`),
    $(`<h1>${esc(bogen.titel)}</h1>`),
    $(`<p class="leise klein" style="margin:0">Tippe eine Station an und hake ab, was du schon kannst. Das ist keine Note.</p>`),
    flaeche,
    stand
  );
}
