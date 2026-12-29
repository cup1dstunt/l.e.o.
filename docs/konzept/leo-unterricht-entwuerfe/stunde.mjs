// Paare „Fortsetzen“ und „Abschließen“: nur die Stand-Karte bzw. die Abschlusskarte sind neu.
const fortsetzen = `
<div class="neu">
  <section class="neu-karte" aria-label="Weiter, wo wir waren">
    <div class="neu-zeile breit"><h2>Weiter, wo wir waren</h2><span class="neu-leise neu-klein">Fr., 27.11. · vor 3 Tagen · teilweise geschafft</span></div>
    <div class="neu-weiter">
      <div class="neu-feld">
        <p><b>Listening Teil 1 verglichen, Teil 2 fehlt noch</b></p>
        <ul class="neu-pruefen"><li class="da">✓ Warm-up</li><li class="da">✓ Listening Teil 1</li><li class="fehlt">offen: Listening Teil 2 · steht heute vorn</li></ul>
        <p class="neu-klein neu-leise">Partnerarbeit und Sicherung vom 27.11. stehen im heutigen Ablauf.</p>
      </div>
      <div class="neu-feld">
        <p><span class="neu-leise">Hausaufgabe bis heute:</span> Workbook S. 22</p>
        <p><span class="neu-leise">Heute:</span> Unit 2 Listening, Teil 2</p>
        <div class="neu-zeile"><button class="knopf">Hausaufgabe kontrollieren</button><button class="knopf leise">Material (2)</button></div>
      </div>
    </div>
  </section>
</div>`;

const phase = (titel, min, stand) => `<button class="${stand}" aria-pressed="${stand === 'offen'}">${stand === 'fertig' ? '✓ ' : ''}${titel}<small>${min}′${stand === 'offen' ? ' · offen' : ''}</small></button>`;

const abschluss = `
<div class="neu abschluss-neu">
  <section class="neu-karte laeuft-jetzt" aria-label="Stunde beenden">
    <div class="neu-zeile breit"><h2>Stunde beenden</h2><button class="knopf leise">31 ohne mündliche Bewertung ▸</button></div>
    <div class="neu-feld">
      <span>Ab wo geht es nächstes Mal weiter? <span class="neu-leise neu-klein">Erste offene Phase antippen</span></span>
      <div class="neu-phasen">${phase('Listening Teil 2', 20, 'fertig')}${phase('Vergleich', 10, 'fertig')}${phase('Partnerarbeit', 25, 'fertig')}${phase('Mediation', 20, 'offen')}${phase('Sicherung', 15, 'offen')}</div>
      <div class="neu-zeile"><button class="chip" aria-pressed="false">Alles geschafft</button><button class="chip" aria-pressed="false">Nichts davon</button></div>
    </div>
    <div class="neu-uebernahme">
      <p class="neu-marke">Kommt in die nächste Stunde · Mi., 02.12., 08:00</p>
      <p><b>Mediation 20′, Sicherung 15′</b> <span class="neu-leise">ganz an den Anfang</span></p>
      <p class="neu-klein"><span class="neu-leise">Stand:</span> Weiter mit Mediation (Unit 2 Listening, Teil 2). <a class="neu-link" href="#">ändern</a></p>
    </div>
    <div class="neu-zwei">
      <div class="neu-feld">
        <span>Hausaufgabe</span>
        <div class="neu-zeile"><button class="chip" aria-pressed="true">Workbook S. 24</button><button class="chip" aria-pressed="false">Keine</button><button class="chip" aria-pressed="false">Andere</button></div>
      </div>
      <label class="neu-feld"><span>Notiz <span class="neu-leise neu-klein">freiwillig, auch per Diktat der Tastatur</span></span><input class="eingabe" placeholder="z. B. Kopien für Mediation fehlen"></label>
    </div>
    <div class="neu-zeile">
      <button class="knopf haupt">Übernehmen und fertig</button>
      <button class="knopf leise">Ohne Übernahme fertig</button>
      <button class="knopf leise">Foto vom Tafelbild</button>
      <button class="knopf leise">Fürs Klassenbuch kopieren</button>
    </div>
  </section>
</div>`;

const rollen = (sel) => async (s) => { await s.locator(sel).evaluate((e) => e.scrollIntoView({ block: 'start' })); await s.waitForTimeout(200); };

export const stunde = [
  { name: 'fortsetzen', zeit: '2026-11-30T08:02:00+01:00', ziel: '/stunde/f-fos11e', ersetzen: '.seite > .stehen', inhalt: fortsetzen },
  { name: 'abschliessen', zeit: '2026-11-30T09:22:00+01:00', ziel: '/stunde/f-fos11e', ersetzen: '.seite > section.abschluss', inhalt: abschluss,
    vorher: async (p) => { await p.getByRole('button', { name: 'Stunde beenden' }).click(); await p.waitForTimeout(1500); }, nachher: rollen('.abschluss-neu') }
];
