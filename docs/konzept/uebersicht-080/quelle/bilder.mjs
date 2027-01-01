// Erzeugt alle Vorher/Nachher-Bilder: in app/ „npm ci && npm run build“, dann
//   node docs/konzept/uebersicht-080/quelle/bilder.mjs [Nummer …]
import { start, bild, GROESSEN, LAUFEND, FREI } from './lauf.mjs';
import { entwuerfe, kennzeichnen } from './entwurf.mjs';

const BUCH = '/kurs/f-fos11e';
const rollen = (p, zeile) => p.evaluate((z) => {
  const w = document.querySelector('.tabwrap');
  const tr = w.querySelectorAll('tbody tr')[z];
  w.scrollTop = tr.offsetTop - tr.parentElement.offsetTop - 60;
  w.scrollLeft = w.scrollWidth;
}, zeile);

// Eine Note aus Punkten übernehmen, zurück ins Notenbuch, Spalte antippen
async function nachUebernahme(p) {
  await p.geh(BUCH);
  await p.locator('thead th.sp button', { hasText: 'Projektmappe' }).click();
  await p.locator('.dialog .kauswertung').click();
  await p.getByRole('button', { name: 'Nur Gesamtpunkte' }).click();
  const feld = p.locator('tbody input[data-z="1-0"]');
  await feld.fill('30'); await feld.press('Tab');
  await p.getByRole('button', { name: /Ins Notenbuch übernehmen/ }).click();
  await p.locator('a.zurueck').click();
  await p.locator('thead th.sp button', { hasText: 'Projektmappe' }).click();
  await p.locator('.dialog').waitFor();
}

// Je Szene: gleicher Weg und gleiche Daten; „nachher“ führt zusätzlich nur den genannten Entwurf aus.
const SZENEN = [
  { nr: '01-hinweis', zeit: LAUFEND, nachher: ['hinweis'] },
  { nr: '02-erste-aufgabe', zeit: LAUFEND, nachher: ['ersteAufgabe'] },
  { nr: '03-vertretung-naechster-tag', zeit: FREI, nachher: ['vertretungMorgen'] },
  { nr: '04-warnung-kurz', zeit: FREI, nachher: ['warnungKurz'] },
  { nr: '05-klassenbuch-zeile', zeit: LAUFEND, vor: (p) => p.evaluate(() => scrollTo(0, 150)), nachher: ['klassenbuchZeile'] },
  {
    nr: '06-rueckweg', zeit: LAUFEND, vor: async (p) => { await p.geh(BUCH); await p.waitForTimeout(600); await p.geh('/'); },
    nachher: ['rueckweg']
  },
  {
    // Notenbuch bis Person 20 gerollt, zu Heute, dann über Klassen zurück
    nr: '07-ausschnitt', zeit: LAUFEND,
    vor: async (p, nachher) => {
      await p.geh(BUCH); await rollen(p, 19);
      const stelle = await p.evaluate(() => { const w = document.querySelector('.tabwrap'); return [w.scrollTop, w.scrollLeft]; });
      await p.click('nav[aria-label=Hauptnavigation] a[href="/"]');
      await p.click('nav[aria-label=Hauptnavigation] a[href="/klassen"]');
      await p.locator(`a.titel[href="${BUCH}"]`).click();
      await p.locator('.tabwrap').waitFor();
      if (nachher) await p.evaluate(([t, l]) => { const w = document.querySelector('.tabwrap'); w.scrollTop = t; w.scrollLeft = l; }, stelle);
    },
    nachher: ['ausschnittHinweis']
  },
  { nr: '08-aktiver-bereich', zeit: LAUFEND, vor: (p) => p.geh('/einzelnote/f-fos11e?l=f-fos11e-x10'), nachher: ['navAktiv'] },
  {
    nr: '09-fehlerprotokoll', zeit: LAUFEND,
    vor: async (p) => {
      await p.evaluate(() => {
        const name = (location.host && 'leo-fehler');
        localStorage.setItem(name, JSON.stringify([
          { zeit: '2026-11-26T13:02:00.000Z', pfad: '/kurs/:id', meldung: 'TypeError: Beispielmeldung für den Entwurf', version: '0.79' },
          { zeit: '2026-11-27T07:41:00.000Z', pfad: '/sitzplan/:id', meldung: 'RangeError: zweite Beispielmeldung', version: '0.79' }
        ]));
      });
      await p.geh('/mehr');
    },
    nachher: ['diagnose']
  },
  { nr: '10-gruppenkopf', zeit: LAUFEND, vor: async (p) => { await p.geh(BUCH); await rollen(p, 7); }, nachher: ['gruppenKopf'] },
  { nr: '11-leer-oder-null', zeit: LAUFEND, vor: async (p) => { await p.geh(BUCH); await rollen(p, 19); }, nachher: ['leerOderNull'] },
  {
    nr: '12-aktive-zelle', zeit: LAUFEND,
    vor: async (p) => { await p.geh(BUCH); await rollen(p, 19); await p.locator('tbody tr').nth(20).locator('td.zelle input').last().click(); },
    nachher: ['aktiveSpalte']
  },
  { nr: '13-spaltenfenster', zeit: LAUFEND, vor: nachUebernahme, nachher: ['spaltenFenster'] },
  { nr: '14-rueckgaengig', zeit: LAUFEND, vor: nachUebernahme, nachher: ['rueckgaengigImFenster'] }
];

const nur = process.argv.slice(2);
const u = await start();
let probleme = 0;
for (const s of SZENEN.filter((x) => !nur.length || nur.some((n) => x.nr.startsWith(n)))) {
  for (const g of GROESSEN) {
    for (const stand of ['vorher', 'nachher']) {
      const p = await u.seite(g, s.zeit);
      try {
        await s.vor?.(p, stand === 'nachher');
        await p.waitForTimeout(700);
        if (stand === 'nachher') {
          for (const e of s.nachher) await p.evaluate(entwuerfe[e]);
          await kennzeichnen(p);
        }
        await bild(p, `${s.nr}-${g.name}-${stand}`);
      } catch (e) { probleme++; console.error(s.nr, g.name, stand, e.message.split('\n').slice(0, 4).join(' | ')); }
      if (p.fehler.length) { probleme++; console.error(s.nr, g.name, p.fehler); }
      await p.context().close();
    }
  }
  console.log('fertig', s.nr);
}
await u.ende();
process.exit(probleme ? 1 : 0);
