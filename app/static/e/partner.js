// @ts-nocheck – reines Browser-JavaScript: Selbst- und Partnereinschätzung auf dem Schülerhandy (E295), geprüft durch
// tests/peer.mjs. Die Vornamen der eigenen Gruppe kommen verschlüsselt, der Schlüssel steht nur im Link hinter ~.
const roh = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function gruppeLesen(bogen, token, schluessel) {
  const key = await crypto.subtle.importKey('raw', roh(schluessel), 'AES-GCM', false, ['decrypt']);
  const zusatz = new TextEncoder().encode(token.split('.')[0]);
  for (const g of bogen.gruppen) {
    try { return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: roh(g.iv), additionalData: zusatz }, key, roh(g.geheim)))); }
    catch { /* Gruppe der anderen */ }
  }
  throw new Error('keine Gruppe');
}

export async function partner({ bogen, hash, token, eigenSchluessel, stelle, seite, $, esc, rufen, verschluesseln, fristLang, meldung, fertig }) {
  document.title = 'Einschätzung zur Gruppenarbeit · L.E.O.';
  const marke = () => $(`<p class="marke">L.E.O. · Gruppenarbeit</p>`);
  let gruppe;
  try { gruppe = await gruppeLesen(bogen, token, eigenSchluessel); }
  catch { return meldung('Link unvollständig', 'Bitte öffne den Link genau so, wie er in der Mail steht. Manchmal hilft es, ihn zu kopieren und in den Browser einzufügen.'); }
  const ich = Number(stelle);
  // Du zuerst, dann die anderen
  const reihe = gruppe.namen.map((_, i) => i).sort((a, b) => (a === ich ? -1 : b === ich ? 1 : a - b));
  const werte = gruppe.namen.map(() => ({}));
  const n = bogen.kriterien.length * gruppe.namen.length;
  let gewaehlt = 0;
  const knopf = $(`<button class="los" disabled>Abschicken</button>`);
  const stand = $(`<span class="stand">0 von ${n}</span>`);
  const teile = [
    marke(),
    $(`<h1>${esc(bogen.titel)}</h1>`),
    $(`<p class="leise klein" style="margin:0">Gruppe ${esc(gruppe.gruppe)} · bis ${esc(fristLang(bogen.frist))}</p>`),
    $(`<section class="karte hinweis klein">Schätze dich selbst und alle aus deiner Gruppe ein. Denk an die ganze Zeit des Projekts und bleib fair. Deine Gruppe sieht nicht, was du ankreuzt, deine Lehrkraft schon. Das ist <b>keine Note</b>. Du kannst nur einmal abschicken.</section>`)
  ];
  for (const i of reihe) {
    const wer = i === ich ? 'Du selbst' : gruppe.namen[i];
    const karte = $(`<section class="karte"><h2>${esc(wer)}</h2></section>`);
    for (const k of bogen.kriterien) {
      const z = $(`<div class="kann"><p><b>${esc(k.name)}</b></p><div class="wahl" role="group" aria-label="${esc(wer)}: ${esc(k.name)}"></div></div>`);
      const box = z.querySelector('.wahl');
      [4, 3, 2, 1].forEach((st, j) => {
        const b = $(`<button type="button" aria-pressed="false">${esc(k.stufen[j])}</button>`);
        b.onclick = () => {
          if (!werte[i][k.id]) gewaehlt++;
          werte[i][k.id] = st;
          box.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
          stand.textContent = `${gewaehlt} von ${n}`;
          knopf.disabled = gewaehlt < n;
        };
        box.append(b);
      });
      karte.append(z);
    }
    teile.push(karte);
  }
  const kommentar = $(`<textarea maxlength="500" placeholder="Zum Beispiel: Wer hat was gemacht? Was lief schwierig?"></textarea>`);
  const kk = $(`<section class="karte"><h2>Willst du deiner Lehrkraft noch etwas sagen? <span class="nr">freiwillig</span></h2></section>`);
  kk.append(kommentar);
  const fuss = $(`<div class="fuss"></div>`);
  fuss.append(knopf, stand);
  seite.replaceChildren(...teile, kk, fuss);
  let fehlerkarte;
  knopf.onclick = async () => {
    knopf.disabled = true; knopf.textContent = 'Wird gesendet …';
    fehlerkarte?.remove();
    try {
      const antwort = await verschluesseln(bogen.schluessel, hash, { werte, kommentar: kommentar.value.trim().slice(0, 500) });
      await rufen('abgeben', { t: token, antwort });
      fertig();
    } catch (e) {
      if (e.status === 409) return meldung('Schon abgegeben', e.message, 'hinweis');
      knopf.textContent = 'Noch einmal versuchen'; knopf.disabled = false;
      fehlerkarte = $(`<section class="karte fehler klein">${esc(e.message)}</section>`);
      fuss.before(fehlerkarte);
    }
  };
}
