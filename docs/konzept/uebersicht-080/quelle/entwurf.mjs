// Der separate Entwurf (E317): Jede Funktion ändert NUR die geöffnete Seite im Browser, keine Produktdatei.
// Je Funktion genau eine Entscheidung, damit jedes Bildpaar einzeln freigegeben werden kann.
export const kennzeichnen = (p) => p.evaluate(() => {
  const m = document.createElement('div');
  m.textContent = 'ENTWURF';
  m.style.cssText = 'position:fixed;top:0;left:50%;transform:translateX(-50%);z-index:999;padding:1px 14px;font:700 10px/12px var(--leo-schrift);letter-spacing:.12em;background:var(--leo-tinte);color:var(--leo-karte);border-radius:0 0 6px 6px;pointer-events:none';
  document.body.append(m);
});

export const entwuerfe = {
  // 01: Seltener Hinweis (Wiederherstellungscode) als Zeile unter die Aufgaben
  hinweis: () => {
    const h = document.querySelector('.codehinweis');
    const ziel = document.querySelector('[data-tour=erledigen]');
    ziel.append(h);
    h.style.cssText += ';margin:0;padding:4px 8px 4px 14px;gap:8px;flex-wrap:nowrap';
    const t = h.querySelector('p');
    t.innerHTML = '<b>Wiederherstellungscode</b> fehlt noch.';
    t.style.flex = '1 1 auto';
  },
  // 02: Die wichtigste offene Aufgabe (erste der bestehenden Rangfolge) ist als solche erkennbar
  ersteAufgabe: () => {
    const li = document.querySelector('.aufg li');
    li.style.cssText += ';background:var(--leo-akzent-hell);padding-top:12px;padding-bottom:12px';
    const m = document.createElement('span');
    m.textContent = 'ALS ERSTES';
    m.style.cssText = 'font-size:11px;font-weight:700;letter-spacing:.08em;color:var(--leo-akzent)';
    li.querySelector('.txt').prepend(m);
    const a = li.querySelector('.akt');
    a.style.cssText += ';background:var(--leo-akzent);border-color:var(--leo-akzent);color:var(--leo-auf-akzent)';
  },
  // 03: Vertretung in fremder Klasse steht auch beim nächsten Unterrichtstag
  vertretungMorgen: () => {
    const ul = document.querySelector('.morgenliste');
    const li = document.createElement('li');
    li.className = ul.querySelector('li').className;
    li.style.cssText = 'border-style:dashed;list-style:none;border-width:1px;border-color:var(--leo-linie);border-radius:var(--leo-r-m);padding:10px 12px';
    li.innerHTML = '<div style="display:flex;justify-content:space-between;gap:8px"><b>13:30 · GEV 26-2 Englisch</b><span class="klein leise">Raum 3.11</span></div><p class="klein" style="margin:2px 0 0">Vertretung · fremde Klasse</p>';
    // Zeitfolge bleibt; damit sie ohne Rollen auffällt, nennt sie schon die Kopfzeile
    ul.append(li);
    const info = document.querySelector('.morgenkarte .zeile .klein');
    info.textContent += ' + Vertretung 13:30';
  },
  // 04: Dringende WebUntis-Warnung bleibt oben, aber kurz
  warnungKurz: () => {
    const w = document.querySelector('.untiswarnung');
    w.style.cssText += ';padding:10px 14px;align-items:center';
    w.querySelector('h2').textContent = 'Kein WebUntis-Abgleich auf diesem Gerät';
    w.querySelector('h2').style.margin = '0';
    const t = w.querySelector('p');
    t.textContent = 'Stand von gestern, 08:30 Uhr. Änderungen seitdem fehlen.';
    t.style.margin = '0';
    const inhalt = w.querySelector('.inhalt');
    inhalt.style.cssText = 'display:grid;grid-template-columns:1fr auto;gap:0 14px;align-items:center;flex:1';
    const k = w.querySelector('.knoepfe');
    k.style.cssText = 'grid-column:2;grid-row:1 / span 2;display:flex;flex-direction:column;align-items:center;gap:2px';
  },
  // 05: Aufgabenzeile mit drei Knöpfen bricht die Knöpfe unter den Text
  klassenbuchZeile: () => {
    for (const li of document.querySelectorAll('.aufg li')) {
      if (li.querySelectorAll(':scope > .pille, :scope > .weg').length < 3) continue;
      li.style.cssText += ';display:grid;grid-template-columns:8px auto auto 1fr;gap:6px 10px';
      const txt = li.querySelector('.txt');
      txt.style.gridColumn = '2 / -1';
      li.querySelector('.punkt').style.gridRow = '1';
      [...li.querySelectorAll(':scope > .pille, :scope > .weg')].forEach((k, i) => { k.style.gridRow = '2'; k.style.gridColumn = String(i + 2); k.style.justifySelf = 'start'; k.style.whiteSpace = 'nowrap'; });
      txt.querySelector('.unter').style.whiteSpace = 'normal';
    }
  },
  // 06: Fester Rückweg im Kopf von Heute
  rueckweg: () => {
    const a = document.createElement('a');
    a.className = 'pille';
    a.innerHTML = '‹ Zurück zu <b>1FOS 26-2 Englisch · Noten</b>';
    a.style.cssText = 'border-color:var(--leo-akzent);color:var(--leo-akzent);flex-shrink:0;white-space:nowrap';
    document.querySelector('.kopf .aktionen').prepend(a);
    // auf schmalen Bildschirmen weicht der seltene Knopf „Teststunde“, damit nichts abgeschnitten wird
    if (innerWidth < 1200) [...document.querySelectorAll('.kopf .aktionen > button')].find((b) => b.textContent === 'Teststunde')?.remove();
  },
  // 07: Hinweisleiste nach dem Wiederherstellen des Ausschnitts
  ausschnittHinweis: () => {
    const h = document.createElement('div');
    h.innerHTML = '<span>Wieder an deiner Stelle.</span><button style="min-height:44px;padding:0 10px;border:0;background:none;color:inherit;font:inherit;font-weight:700;text-decoration:underline">Zum Anfang</button>';
    h.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:24px;z-index:60;display:flex;gap:16px;align-items:center;background:#1d2125;color:#f5f3ee;border-radius:var(--leo-r-m);padding:4px 8px 4px 18px;white-space:nowrap';
    document.body.append(h);
  },
  // 08: „Klassen“ bleibt auf Unterseiten der Klasse markiert
  navAktiv: () => document.querySelector('nav[aria-label=Hauptnavigation] a[href="/klassen"]').classList.add(...[...document.querySelectorAll('nav[aria-label=Hauptnavigation] a')].find((a) => /svelte-/.test(a.className)).className.split(' ').filter((c) => c.startsWith('svelte-')), 'aktiv'),
  // 09: Programmfehler direkt auf „Mehr“, nur wenn es welche gibt
  diagnose: () => {
    const e = JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.endsWith('fehler'))));
    const s = document.createElement('section');
    s.className = 'karte';
    s.style.cssText = 'display:flex;flex-direction:column;gap:6px;border-color:var(--leo-warnung)';
    s.innerHTML = `<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><b style="flex:1">Diagnose: ${e.length} Programmfehler auf diesem Gerät</b><button class="knopf">Kopieren</button></div>` +
      e.slice().reverse().map((f) => `<div class="klein"><span class="leise">${new Date(f.zeit).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} · ${f.pfad}</span><br>${f.meldung}</div>`).join('');
    document.querySelector('.seite').prepend(s);
  },
  // 10: Gruppenüberschriften bleiben beim Querrollen neben der Namensspalte stehen
  gruppenKopf: () => {
    const b = document.querySelector('thead .kopfname').offsetWidth;
    for (const th of document.querySelectorAll('thead th.gk')) {
      const el = th.querySelector('.gkb');
      if (!el) continue;
      const span = document.createElement('span');
      span.style.cssText = `position:sticky;left:${b + 12}px;display:inline-flex;gap:10px;align-items:center;color:var(--leo-tinte);max-width:none`;
      span.append(...el.childNodes);
      span.querySelectorAll('.gkt').forEach((x) => { x.style.maxWidth = 'none'; x.style.whiteSpace = 'nowrap'; });
      el.style.justifyContent = 'flex-start';
      el.style.overflow = 'visible';
      el.style.position = 'static';
      el.append(span);
    }
  },
  // 11: Leer in einer angefangenen Spalte heißt „leer“, 0 bleibt eine Zahl
  leerOderNull: () => {
    const zeilen = [...document.querySelectorAll('tbody tr')];
    const spalten = zeilen[0].querySelectorAll('td.zelle').length;
    for (let i = 0; i < spalten; i++) {
      const felder = zeilen.map((z) => z.querySelectorAll('td.zelle')[i].querySelector('input')).filter(Boolean);
      if (!felder.some((f) => f.value)) continue;
      for (const f of felder.filter((x) => !x.value && x.placeholder === '·')) {
        f.placeholder = 'leer';
        f.style.cssText += ';font-size:12px;font-weight:500';
        f.parentElement.style.cssText += ';background:repeating-linear-gradient(135deg,transparent 0 5px,var(--leo-linie-fein) 5px 7px)';
      }
    }
    const s = document.createElement('style');
    s.textContent = '.zelle input::placeholder { color: var(--leo-leise) !important }';
    document.head.append(s);
  },
  // 12: Gewählte Zelle: Spaltenkopf, Spalte und Zeile markiert
  aktiveSpalte: () => {
    const f = document.activeElement;
    const si = f.dataset.p.split('-')[0];
    for (const x of document.querySelectorAll(`input[data-p^="${si}-"]`)) x.parentElement.style.boxShadow = 'inset 2px 0 0 var(--leo-akzent), inset -2px 0 0 var(--leo-akzent)';
    const tr = f.closest('tr');
    for (const td of tr.querySelectorAll('td, th')) td.style.backgroundColor = 'var(--leo-auswahl)';
    const idx = [...tr.querySelectorAll('td.zelle')].indexOf(f.closest('td'));
    const kopf = document.querySelectorAll('thead tr:nth-child(3) th.sp:not(.schnitt)')[idx];
    kopf.style.cssText += ';background:var(--leo-akzent);color:var(--leo-auf-akzent)';
    kopf.querySelectorAll('button, span').forEach((x) => (x.style.color = 'var(--leo-auf-akzent)'));
  },
  // 13: Spaltenfenster: Stand und „Aus Punkten berechnen“ zuerst
  spaltenFenster: () => {
    const d = document.querySelector('.dialog');
    const stand = [...d.querySelectorAll('p.leise')].find((p) => p.textContent.includes('eingetragen'));
    const m = stand.textContent.match(/eingetragen (\d+) von (\d+)/);
    stand.textContent = `${stand.textContent} · leer ${m[2] - m[1]}`;
    d.querySelector('h2').after(stand, d.querySelector('.kauswertung'));
  },
  // 14: Rückgängig auch im Spaltenfenster (der Knopf im Kopf liegt dort hinter dem Fenster)
  rueckgaengigImFenster: () => {
    const b = document.createElement('button');
    b.className = 'knopf leise';
    b.textContent = '↶ 1 übernommene Note zurücknehmen';
    document.querySelector('.dialog .ende .raum').before(b);
  }
};
