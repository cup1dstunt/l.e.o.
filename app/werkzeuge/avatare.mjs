// Erzeugt die 50 Quiz-Avatare (E221) nach static/avatare/01.svg … 50.svg: Mischung aus Knuddel-Monstern, Sticker-Tieren und Snacks.
// Aufruf im Ordner app: node werkzeuge/avatare.mjs   (Ergebnis wird eingecheckt; nur neu erzeugen, wenn sich die Stile ändern)
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { knuddel, sticker, snack, svg } from './avatare-stile.mjs';

const ziel = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'static', 'avatare');
mkdirSync(ziel, { recursive: true });
const TIERE = ['katze', 'fuchs', 'baer', 'eule', 'hase', 'frosch', 'panda', 'pinguin', 'maus', 'loewe', 'koala', 'tiger'];
const SNACKS = ['avocado', 'donut', 'pizza', 'melone', 'eis', 'cupcake', 'erdbeere', 'spiegelei', 'toast', 'ananas', 'banane', 'keks'];
const liste = [];
for (let i = 0; i < 17; i++) liste.push(knuddel(i + 3));
for (let i = 0; i < 17; i++) liste.push(sticker(i + 1, TIERE[i % TIERE.length]));
for (let i = 0; i < 16; i++) liste.push(snack(i + 1, SNACKS[i % SNACKS.length]));
// abwechselnd anordnen, damit benachbarte Nummern verschieden aussehen
const gemischt = [];
for (let i = 0; i < 17; i++) for (const k of [i, 17 + i, 34 + i]) if (k < liste.length && (k < 34 || i < 16)) gemischt.push(liste[k]);
gemischt.forEach((inhalt, i) => writeFileSync(path.join(ziel, `${String(i + 1).padStart(2, '0')}.svg`), svg(inhalt) + '\n'));
console.log(`${gemischt.length} Avatare nach ${ziel}`);
