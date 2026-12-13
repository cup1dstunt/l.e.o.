/* Papier und Petrol – kleines Verhalten, ohne Abhängigkeiten (Version 1.1).
   1. Aufgeklappte Kacheln (details.kachel) schließen bei Klick daneben oder mit Esc.
   2. Reiterbänder, die nicht passen, werden zum Wischband: Kante blendet aus, aktiver Reiter rollt ins Bild.
   3. Hinweisleiste: PP.hinweis(text, { rueckgaengig, dauer, art: 'fehler', dauerhaft })
      - zeigt unten eine Leiste, Standard 6 Sekunden; Maus darüber oder Fokus darin hält die Zeit an
      - art 'fehler' oder dauerhaft: true bleibt stehen, bis man sie schließt
      - mehrere Leisten stapeln sich (höchstens 3), eine Leiste mit noch nutzbarer Aktion wird nicht still verdrängt
      Rückgabe: { schliessen() }. Aufrufe aus Version 1.0 funktionieren unverändert. */
(function () {
  // 1 Kacheln
  function schliessen(ausser) {
    document.querySelectorAll('details.kachel[open]').forEach(function (d) { if (d !== ausser && !d.contains(ausser)) d.open = false; });
  }
  document.addEventListener('pointerdown', function (e) {
    var k = e.target.closest && e.target.closest('details.kachel');
    schliessen(k || null);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') schliessen(null); });

  // 2 Reiterbänder
  function band(el) {
    var pruefen = function () {
      var links = el.scrollLeft > 2, rechts = el.scrollWidth - el.clientWidth - el.scrollLeft > 2;
      el.toggleAttribute('data-links', links); el.toggleAttribute('data-rechts', rechts);
    };
    var aktiv = el.querySelector('[aria-current="page"],[aria-selected="true"],[aria-pressed="true"]');
    if (aktiv && el.scrollWidth > el.clientWidth) el.scrollLeft = aktiv.offsetLeft - (el.clientWidth - aktiv.offsetWidth) / 2;
    pruefen();
    el.addEventListener('scroll', pruefen, { passive: true });
    if (window.ResizeObserver) new ResizeObserver(pruefen).observe(el);
    el.addEventListener('focusin', function (e) { if (e.target.scrollIntoView) e.target.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });
  }
  function start() { document.querySelectorAll('.reiterband').forEach(band); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  // 3 Hinweisleiste
  var stapel = null;
  function stapelHolen() {
    if (!stapel || !document.body.contains(stapel)) {
      stapel = document.createElement('div'); stapel.className = 'hinweisstapel';
      stapel.setAttribute('role', 'region'); stapel.setAttribute('aria-label', 'Hinweise');
      document.body.appendChild(stapel);
    }
    return stapel;
  }
  window.PP = window.PP || {};
  window.PP.hinweis = function (text, opt) {
    opt = opt || {};
    var s = stapelHolen();
    var fehler = opt.art === 'fehler';
    var bleibt = fehler || opt.dauerhaft;
    var l = document.createElement('div');
    l.className = 'hinweisleiste' + (fehler ? ' fehler' : '');
    l.setAttribute('role', fehler ? 'alert' : 'status');
    l._aktion = !!opt.rueckgaengig || !!opt.aktion;
    var t = document.createElement('span'); t.textContent = text; l.appendChild(t);
    var zu = function () { l.remove(); clearTimeout(l._uhr); };
    if (opt.rueckgaengig) {
      var k = document.createElement('button'); k.type = 'button'; k.className = 'knopf still'; k.textContent = 'Rückgängig';
      k.onclick = function () { opt.rueckgaengig(); zu(); }; l.appendChild(k);
    }
    if (opt.aktion) {
      var a = document.createElement('button'); a.type = 'button'; a.className = 'knopf still'; a.textContent = opt.aktion.text;
      a.onclick = function () { opt.aktion.los(); zu(); }; l.appendChild(a);
    }
    if (bleibt || opt.rueckgaengig || opt.aktion) {
      var x = document.createElement('button'); x.type = 'button'; x.className = 'knopf still nur-symbol zu'; x.setAttribute('aria-label', 'Hinweis schließen');
      x.innerHTML = '<svg class="sym" aria-hidden="true"><use href="#schliessen"/></svg>'; x.onclick = zu; l.appendChild(x);
    }
    // Ältere Leisten ohne offene Aktion räumen; solche mit Aktion bleiben (höchstens 3 insgesamt)
    Array.prototype.slice.call(s.children).forEach(function (alt) { if (!alt._aktion && !alt.classList.contains('fehler')) alt.remove(); });
    while (s.children.length >= 3) s.firstChild.remove();
    s.appendChild(l);
    if (!bleibt) {
      var rest = opt.dauer || 6000, seit = Date.now();
      var laufen = function () { seit = Date.now(); l._uhr = setTimeout(zu, rest); };
      var anhalten = function () { clearTimeout(l._uhr); rest = Math.max(1500, rest - (Date.now() - seit)); };
      l.addEventListener('pointerenter', anhalten); l.addEventListener('pointerleave', laufen);
      l.addEventListener('focusin', anhalten); l.addEventListener('focusout', function (e) { if (!l.contains(e.relatedTarget)) laufen(); });
      laufen();
    }
    return { schliessen: zu };
  };
})();
