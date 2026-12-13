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

/* Ergänzungen 1.1.1. Menüs werden per ID zugeordnet. */
(() => {
  let menu, ausloeser, tipp, anker;
  function platzieren(el, ziel, punkt) {
    const r = ziel.getBoundingClientRect();
    // Tooltips in der senkrechten Leiste (oder mit data-tipp-seite="rechts") stehen rechts daneben, damit sie keinen Nachbarpunkt verdecken.
    if (!punkt && el.classList.contains('pp-tipp') && ziel.closest('[data-tipp-seite="rechts"], .leiste') && r.right + 8 + el.offsetWidth <= innerWidth - 8 && r.height < innerHeight / 2 && r.width < innerWidth / 2) {
      el.style.left = (r.right + 8) + 'px';
      el.style.top = Math.max(8, Math.min(r.top + (r.height - el.offsetHeight) / 2, innerHeight - el.offsetHeight - 8)) + 'px';
      return;
    }
    const x = punkt ? punkt.x : r.right - el.offsetWidth;
    const oben = punkt ? punkt.y : r.top;
    const unten = punkt ? punkt.y : r.bottom;
    const y = unten + 6 + el.offsetHeight <= innerHeight - 8 ? unten + 6 : oben - el.offsetHeight - 6;
    el.style.left = Math.max(8, Math.min(x,innerWidth-el.offsetWidth-8))+'px';
    el.style.top = Math.max(8, Math.min(y,innerHeight-el.offsetHeight-8))+'px';
  }
  function weg() {
    tipp?.remove(); tipp = anker = null;
  }
  function zeigen(ziel) {
    if (!ziel?.dataset.tipp || menu || anker === ziel) return;
    weg();
    anker = ziel;
    tipp = document.createElement('div');
    tipp.className='pp-tipp';
    tipp.setAttribute('role','tooltip');
    tipp.textContent=ziel.dataset.tipp;
    document.body.append(tipp);
    platzieren(tipp,ziel);
  }
  function schliessen(fokus) {
    if (!menu) return;
    menu.hidden=true;
    ausloeser.setAttribute('aria-expanded','false');
    menu=null;
    if (fokus) ausloeser.focus({preventScroll:true});
    weg();
  }
  function oeffnen(knopf, punkt, letztes=false) {
    const liste=document.getElementById(knopf.getAttribute('aria-controls'));
    if (!liste) return;
    schliessen(false);
    weg();
    menu=liste;
    ausloeser=knopf;
    knopf.setAttribute('aria-expanded','true');
    menu.hidden=false;
    platzieren(menu,knopf,punkt);
    const items=menu.querySelectorAll('[role=menuitem]:not(:disabled)');
    items[letztes ? items.length-1 : 0]?.focus({preventScroll:true});
  }
  document.addEventListener('pointerover',e=>zeigen(e.target.closest('[data-tipp]')));
  document.addEventListener('pointerout',e=>{ if (anker && !anker.contains(e.relatedTarget)) weg(); });
  document.addEventListener('focusin',e=>{
    if (menu && !menu.contains(e.target) && e.target!==ausloeser) schliessen(false);
    weg(); zeigen(e.target.closest('[data-tipp]'));
  });
  document.addEventListener('focusout',weg);
  document.addEventListener('pointerdown',e=>{
    weg();
    if (menu && !menu.contains(e.target) && !ausloeser.contains(e.target)) schliessen(false);
  });
  document.addEventListener('contextmenu',e=>{
    const taste=e.target.closest('[data-kontext]')?.querySelector('[data-menu]');
    if (taste) {
      e.preventDefault();
      oeffnen(taste, e.clientX || e.clientY ? {x:e.clientX,y:e.clientY} : null);
    }
  });
  document.addEventListener('click',e=>{
    const taste=e.target.closest('[data-menu]');
    if (taste) {
      if (menu && ausloeser===taste) schliessen(true); else oeffnen(taste);
      return;
    }
    const aktion=e.target.closest('[role=menuitem]');
    if (menu && aktion && menu.contains(aktion)) {
      const sender=ausloeser;
      schliessen(true);
      sender.dispatchEvent(new CustomEvent('pp-auswahl',{bubbles:true,detail:aktion.dataset.aktion}));
    }
    const schalter=e.target.closest('[data-leiste]');
    if (schalter) {
      const app=schalter.closest('.app');
      const klein=app.toggleAttribute('data-schmal');
      schalter.setAttribute('aria-expanded',String(!klein));
      schalter.dataset.tipp=klein?'Leiste ausklappen':'Leiste einklappen';
      schalter.setAttribute('aria-label',schalter.dataset.tipp);
      schalter.querySelector('use')?.setAttribute('href',klein?'#winkel-rechts':'#winkel-links');
      app.querySelectorAll('.navpunkt span').forEach(el=>{
        if (klein) el.parentNode.dataset.tipp=el.textContent;
        else delete el.parentNode.dataset.tipp;
      });
      weg();
    }
  });
  document.addEventListener('keydown',e=>{
    if (e.key==='Escape') { if (menu) e.preventDefault(); schliessen(true); weg(); return; }
    if (!menu) {
      const taste=e.target.closest('[data-menu]');
      if (taste && ['ArrowDown','ArrowUp'].includes(e.key)) { e.preventDefault(); oeffnen(taste,null,e.key==='ArrowUp'); }
      return;
    }
    if (e.key==='Tab') { schliessen(true); return; }
    const items=[...menu.querySelectorAll('[role=menuitem]:not(:disabled)')];
    const i=items.indexOf(document.activeElement);
    const index={ArrowUp:(i+items.length-1)%items.length,ArrowDown:(i+1)%items.length,Home:0,End:items.length-1}[e.key];
    if (Number.isInteger(index)) { e.preventDefault(); items[index].focus(); }
  });
  function verschoben(e) {
    weg();
    if (menu && e.target!==menu) schliessen(false);
  }
  window.addEventListener('resize',verschoben);
  document.addEventListener('scroll',verschoben,true);
})();
