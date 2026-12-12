/* Papier und Petrol – kleines Verhalten, ohne Abhängigkeiten.
   1. Aufgeklappte Kacheln (details.kachel) schließen bei Klick daneben oder mit Esc.
   2. Hinweisleiste: PP.hinweis('Gespeichert', { rueckgaengig: () => … }) zeigt unten eine Leiste für 6 Sekunden. */
(function () {
  function schliessen(ausser) {
    document.querySelectorAll('details.kachel[open]').forEach(function (d) { if (d !== ausser && !d.contains(ausser)) d.open = false; });
  }
  document.addEventListener('pointerdown', function (e) {
    var k = e.target.closest && e.target.closest('details.kachel');
    schliessen(k || null);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') schliessen(null); });

  var aktuell = null;
  window.PP = window.PP || {};
  window.PP.hinweis = function (text, opt) {
    opt = opt || {};
    if (aktuell) aktuell.remove();
    var l = document.createElement('div');
    l.className = 'hinweisleiste'; l.setAttribute('role', 'status');
    var t = document.createElement('span'); t.textContent = text; l.appendChild(t);
    if (opt.rueckgaengig) {
      var k = document.createElement('button'); k.type = 'button'; k.className = 'knopf still'; k.textContent = 'Rückgängig';
      k.onclick = function () { opt.rueckgaengig(); l.remove(); }; l.appendChild(k);
    }
    document.body.appendChild(l); aktuell = l;
    setTimeout(function () { if (aktuell === l) { l.remove(); aktuell = null; } }, opt.dauer || 6000);
  };
})();
