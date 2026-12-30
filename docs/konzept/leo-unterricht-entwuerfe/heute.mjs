// Paar „Heute“: nur die Zone „Jetzt“ ist neu. Navigation, Stundenleiste und „Zu erledigen“ sind die der App.
const chips = (liste) => `<ul class="neu-pruefen">${liste.map(([text, da]) => `<li class="${da ? 'da' : 'fehlt'}">${da ? '✓ ' : ''}${text}</li>`).join('')}</ul>`;

const laeuft = `
<div class="neu">
  <section class="neu-karte laeuft-jetzt" aria-label="Laufende Stunde">
    <div class="neu-zeile breit"><span class="neu-marke">Läuft gerade · noch 55 min</span><span class="neu-leise neu-klein">Raum 2.14 · bis 09:30</span></div>
    <div><p class="neu-kurs">1FOS 26-2 Englisch</p><h3 class="neu-thema">Unit 2 Listening, Teil 2</h3></div>
    <div class="neu-balken" role="img" aria-label="35 von 90 Minuten vorbei"><span style="width:39%"></span></div>
    <div class="neu-wege">
      <a class="knopf haupt" href="#">Unterricht öffnen<small>Ablauf, Anwesenheit, Tafel</small></a>
      <a class="knopf" href="#">Material<small>2 bereit</small></a>
      <a class="knopf" href="#">Noten<small>Notenbuch</small></a>
    </div>
    <div class="neu-stand">
      <p class="neu-klein neu-leise">Zuletzt (27.11.)</p>
      <p>Listening Teil 1 verglichen, Teil 2 fehlt noch</p>
      <p class="neu-klein"><span class="neu-leise">Hausaufgabe:</span> Workbook S. 22 · <a href="#">kontrollieren ›</a></p>
    </div>
    <p class="neu-klein"><span class="neu-leise">Länger nicht dran:</span> Piotr A., Bastian I. (2)</p>
    <div class="neu-zeile"><a class="neu-link neu-klein" href="#">+ Leistung</a><a class="neu-link neu-klein" href="#">+ Interaktiv vorbereiten</a><a class="neu-link neu-klein" href="#">Planung</a></div>
  </section>
  <section class="neu-karte" aria-label="Nächste Stunde">
    <div class="neu-zeile breit"><span class="neu-marke">Danach · 09:45</span><span class="neu-leise neu-klein">Raum 1.12</span></div>
    <div class="neu-stunde">
      <b>BKA 24-1 Wirtschafts- und Sozialprozesse</b>
      <span>Entgeltabrechnung: Lohnsteuerklassen</span>
      ${chips([['Thema', true], ['Ablauf fehlt', false], ['Material fehlt', false]])}
      <a class="knopf" href="#">Vorbereiten</a>
    </div>
  </section>
</div>`;

const stunde = (zeit, kurs, raum, thema, stand, knopf, ha = '') => `
  <div class="neu-stunde">
    <b>${zeit} · ${kurs}</b>
    <span class="neu-klein">${thema} <span class="neu-leise">· Raum ${raum}${ha}</span></span>
    ${chips(stand)}
    <a class="knopf" href="#">${knopf}</a>
  </div>`;

const frei = `
<div class="neu">
  <section class="neu-karte" aria-label="Nächster Unterrichtstag">
    <div class="neu-zeile breit"><span class="neu-marke">Heute kein Unterricht</span><span class="neu-leise neu-klein">3 Stunden am Montag</span></div>
    <h3 class="neu-thema">Montag, 30. November</h3>
    ${stunde('08:00', '1FOS 26-2 Englisch', '2.14', 'Unit 2 Listening, Teil 2', [['Thema', true], ['Ablauf', true], ['Material 2', true]], 'Ansehen', ' · Hausaufgabe fällig: Workbook S. 22')}
    ${stunde('09:45', 'BKA 24-1 Wirtschafts- und Sozialprozesse', '1.12', 'Entgeltabrechnung: Lohnsteuerklassen', [['Thema', true], ['Ablauf fehlt', false], ['Material fehlt', false]], 'Vorbereiten')}
    ${stunde('11:45', 'EH 25-3 Englisch', '3.02', 'Noch kein Thema', [['Thema fehlt', false], ['Ablauf fehlt', false], ['Material fehlt', false]], 'Vorbereiten')}
  </section>
</div>`;

export const heute = [
  { name: 'heute-laeuft', zeit: '2026-11-30T08:35:00+01:00', ziel: '/', ersetzen: '[data-tour="jetzt"] > section', inhalt: laeuft },
  { name: 'heute-frei', zeit: '2026-11-28T10:00:00+01:00', ziel: '/', ersetzen: '[data-tour="jetzt"] > section', inhalt: frei }
];
