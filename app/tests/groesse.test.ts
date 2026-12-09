// Tests für Schrift- und Ansichtsgröße je Gerät sowie UI-Verfeinerungen (Dunkelmodus, Schnellnotiz, Tastenkürzel)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { GROESSE_SCHLUESSEL, groesseAnwenden, groesseLesen, groesseSetzen } from '../src/lib/groesse.ts';

let ok = 0;
function pruefe(bedingung: unknown, text: string) {
  assert.ok(bedingung, text);
  ok++;
}

// 1. Gerätespezifische Schriftgröße (localStorage + dataset.groesse)
const daten = new Map<string, string>();
const speicher = {
  getItem: (k: string) => daten.get(k) ?? null,
  setItem: (k: string, v: string) => { daten.set(k, v); },
  removeItem: (k: string) => { daten.delete(k); }
};
const wurzel = { dataset: {} as Record<string, string | undefined> } as unknown as HTMLElement;

pruefe(groesseLesen(speicher) === 'normal', 'Standardwert ohne Eintrag ist normal');
speicher.setItem(GROESSE_SCHLUESSEL, 'ungueltig');
pruefe(groesseLesen(speicher) === 'normal', 'Ungültiger Eintrag fällt auf normal zurück');

groesseSetzen('gross', speicher, wurzel);
pruefe(groesseLesen(speicher) === 'gross', 'groesseSetzen("gross") speichert lokal');
pruefe(wurzel.dataset.groesse === 'gross', 'groesseSetzen("gross") setzt data-groesse="gross"');

groesseSetzen('normal', speicher, wurzel);
pruefe(groesseLesen(speicher) === 'normal', 'groesseSetzen("normal") stellt Standard wieder her');
pruefe(wurzel.dataset.groesse === undefined, 'groesseSetzen("normal") entfernt data-groesse');

groesseAnwenden('gross', wurzel);
pruefe(wurzel.dataset.groesse === 'gross', 'groesseAnwenden("gross") setzt data-groesse');
groesseAnwenden('normal', wurzel);
pruefe(wurzel.dataset.groesse === undefined, 'groesseAnwenden("normal") entfernt data-groesse');

// 2. Design-Tokens und CSS-Regeln prüfen
const stamm = join(import.meta.dirname, '..', '..');
const tokens = readFileSync(join(stamm, 'design', 'tokens.css'), 'utf8');
const appCss = readFileSync(join(stamm, 'app', 'src', 'app.css'), 'utf8');
const hinweis = readFileSync(join(stamm, 'app', 'src', 'lib', 'ui', 'Hinweisleiste.svelte'), 'utf8');
const schnell = readFileSync(join(stamm, 'app', 'src', 'lib', 'ui', 'Schnellnotiz.svelte'), 'utf8');

pruefe(tokens.includes(":root[data-groesse='gross']"), 'tokens.css enthält data-groesse="gross"');
for (const tok of ['--leo-text-xs', '--leo-text-s', '--leo-text-m', '--leo-text-l', '--leo-text-xl', '--leo-text-note', '--leo-text-endnote', '--leo-zeile']) {
  pruefe(tokens.includes(tok), `tokens.css definiert ${tok}`);
}
pruefe(appCss.includes('--leo-mit-1: #21382a'), 'app.css definiert gedämpfte Mitarbeitsfarben im Dunkelmodus');
pruefe(!appCss.includes('.chip.s5 { border-color: transparent; color: #1d2125'), 'Chips nutzen var(--leo-tinte) statt festem #1d2125');
pruefe(appCss.includes('kbd.taste') && appCss.includes('@media (pointer: coarse) { kbd.taste { display: none !important; } }'), 'kbd.taste wird auf Touch-Geräten ausgeblendet');
pruefe(hinweis.includes("data-theme='dunkel'") && hinweis.includes('prefers-color-scheme: dark'), 'Hinweisleiste hat Dunkelmodus-Kontrast');
pruefe(!schnell.includes('class="schnellknopf knopf haupt"'), 'Schnellnotiz-Knopf nutzt nicht mehr .haupt');

console.log(`groesse: ${ok} ok, 0 Fehler`);
