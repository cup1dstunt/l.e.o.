// Paare „Sammlung“: Filterzeile über den unveränderten Kacheln, kurzer Weg ohne Handys, Hilfe am Beispiel Politik.
import { readFileSync } from 'node:fs';
const ZIEL = '/planung?reiter=interaktiv', ZEIT = '2026-11-30T14:00:00+01:00';

const menue = (name, werte) => `<details><summary>${name} ▾</summary><div>${werte.map((w) => `<button class="chip" aria-pressed="false">${w}</button>`).join('')}</div></details>`;
const filterzeile = `
<div class="neu neu-filter" role="group" aria-label="Formate filtern">
  ${menue('Ziel', ['Einstieg', 'Wissenscheck', 'Diskussion', 'Erarbeitung', 'Übung', 'Abschluss'])}
  ${menue('Zeit', ['bis 5 Min.', 'bis 10 Min.', 'länger'])}
  ${menue('Geräte', ['mit Handys', 'ohne Handys'])}
  ${menue('Sozialform', ['Einzeln', 'Zu zweit', 'Gruppe', 'Plenum'])}
  <button class="knopf kurzweg">Kurz und ohne Handys</button>
</div>`;

const kachel = (titel, angaben, text, knopf) => `<article class="neu-kachel"><b>${titel}</b><span class="neu-klein neu-leise">${angaben}</span><span class="neu-klein">${text}</span><a class="knopf" href="#">${knopf}</a></article>`;
const ohneHandys = `
<div class="neu" style="margin-top:14px">
  <div class="neu-zeile">
    <button class="knopf haupt">← Alle Formate zeigen</button>
    <button class="chip" aria-pressed="true">ohne Handys ×</button><button class="chip" aria-pressed="true">bis 5 Min. ×</button>
  </div>
  <p class="neu-leise neu-klein">Die Formate der Sammlung brauchen alle Schülerhandys. Ohne Handys geht Folgendes:</p>
  <div class="neu-kacheln">
    ${kachel('Vier Ecken', '5 Min. · Plenum · alle Fächer', 'Politik: „Wählen ab 16?“ Eine Ecke wählen und begründen.', 'An die Tafel')}
    ${kachel('Denken, Austauschen, Vorstellen', '5 Min. · zu zweit · alle Fächer', 'Wirtschaft: „Was senkt den Nettolohn?“', 'An die Tafel')}
    ${kachel('Speed Dating', '5 Min. · zu zweit · alle Fächer', 'Kurze Gespräche, nach jeder Runde wechseln.', 'An die Tafel')}
    ${kachel('Sprechkarten „60 Sekunden“', '3 bis 5 Min. · Plenum · Englisch', 'Karte ziehen, Uhr läuft.', 'Sprechkarten öffnen')}
  </div>
</div>`;

const hilfe = `
<div class="neu neu-hg">
  <div class="neu-dialog" role="dialog" aria-modal="true" aria-label="Galerie">
    <div class="neu">
      <div class="neu-zeile breit"><h2>Galerie</h2><button class="knopf leise">Schließen</button></div>
      <p>Gruppen schicken ein Ergebnis. Du zeigst alle nebeneinander, sobald du freigibst.</p>
      <ul class="neu-pruefen"><li>10 bis 20 Min.</li><li>Gruppenarbeit</li><li>1 Handy je Gruppe</li></ul>
      <div class="neu-zeile" role="group" aria-label="Beispiel aus"><span class="neu-leise neu-klein">Beispiel aus</span><button class="chip" aria-pressed="true">Politik</button><button class="chip" aria-pressed="false">Mathematik</button><button class="chip" aria-pressed="false">Englisch</button></div>
      <p><b>Auftrag:</b> „Fasst in drei Sätzen zusammen, was der Bundesrat tut.“</p>
      <ol class="neu-schritte">
        <li><b>1 · Du</b><br>startest und gibst 10 Minuten.</li>
        <li><b>2 · Gruppen</b><br>schicken ihre drei Sätze von einem Handy.</li>
        <li><b>3 · Tafel</b><br>zeigt alle, sobald du freigibst.</li>
      </ol>
      <p class="neu-klein neu-leise">So sieht die Tafel nach der Freigabe aus (erfundene Abgaben)</p>
      <div class="neu-tafel">
        <div><b>Gruppe 1</b><br>Der Bundesrat vertritt die Länder. Er wirkt an Gesetzen mit. Die Sitze hängen von der Einwohnerzahl ab.</div>
        <div><b>Gruppe 2</b><br>Hier sitzen die Landesregierungen. Manche Gesetze brauchen ihre Zustimmung. Bei Streit gibt es den Vermittlungsausschuss.</div>
        <div><b>Gruppe 3</b><br>Er ist kein gewähltes Parlament. Jedes Land stimmt einheitlich ab. Er kann Einspruch einlegen.</div>
      </div>
      <details class="mehr"><summary>Vorbereiten und Ergebnis</summary><p class="neu-klein">Arbeitsauftrag formulieren, wählen, ob pro Gruppe ein Gerät abgibt. Alle Ergebnisse stehen an der Tafel, einzelne kannst du ausblenden.</p></details>
      <div class="neu-zeile"><button class="knopf haupt">Mit diesem Beispiel anlegen</button><button class="knopf">Probelauf</button></div>
    </div>
  </div>
</div>`;

// Zeit „bis 5 Minuten“: aus den Dauerangaben der Hilfekarten (obere Zahl). Ohne Angabe zählt ein Format als nicht passend.
const hilfetexte = readFileSync(new URL('../../../app/src/lib/mithilfe.ts', import.meta.url), 'utf8');
const kurz = [...hilfetexte.matchAll(/^  ([a-z]+): \{\n    zweck:[\s\S]*?dauer: '([^']*)'/gm)].filter(([, , d]) => Math.max(...(d.match(/\d+/g) ?? ['99']).map(Number)) <= 5).map(([, art]) => art);
const zeitStil = `.neu-k{opacity:.4;border-style:dashed}.neu-k[data-format="ablauf"]{opacity:1;border-style:solid}.kwrap .neu-k:is(${kurz.map((a) => `[data-format="${a}"]`).join(',')}){opacity:1;border:2px solid var(--leo-akzent)}`;
const zeitzeile = `<div class="neu neu-filter" role="group" aria-label="Formate filtern">${menue('Ziel', [])}<button class="chip" aria-pressed="true">Zeit: bis 5 Min. ×</button>${menue('Geräte', [])}${menue('Sozialform', [])}<span class="neu-leise neu-klein">${kurz.length} passen, die anderen bleiben blass an ihrem Platz</span><button class="knopf kurzweg">Alle zeigen</button></div>`;

let rolle = 0;
export const methoden = [
  { name: 'sammlung', zeit: ZEIT, ziel: ZIEL, vor: '.direkt > .werkzeuge', inhalt: filterzeile },
  { name: 'sammlung-zeit', zeit: ZEIT, ziel: ZIEL, vor: '.direkt > .werkzeuge', inhalt: zeitzeile, stil: zeitStil },
  { name: 'sammlung-ohne-handys', zeit: ZEIT, ziel: ZIEL, ersetzen: '.direkt', inhalt: ohneHandys },
  { name: 'sammlung-hilfe', zeit: ZEIT, ziel: ZIEL, ersetzen: '.hg', inhalt: hilfe,
    vorher: async (p) => { await p.getByRole('button', { name: 'Hilfe zu Galerie' }).click(); await p.waitForTimeout(600); rolle = await p.evaluate(() => scrollY); },
    nachher: async (s) => { await s.evaluate((y) => scrollTo(0, y), rolle); await s.waitForTimeout(200); } }
];
