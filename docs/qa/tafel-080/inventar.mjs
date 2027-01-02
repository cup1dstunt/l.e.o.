// Erzeugt das Format-Inventar aus den Quellen (mitmachen.ts, formatsuche.ts) statt aus einer Handliste.
// Aufruf: node --experimental-strip-types docs/qa/tafel-080/inventar.mjs [--ausgabe json]
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MIT_ARTEN, PLAN_ARTEN, MIT_STANDARD, FORMAT_BEREICHE, MIT_GRUPPEN } from '../../../app/src/lib/mitmachen.ts';
import { formatTreffer } from '../../../app/src/lib/formatsuche.ts';
import { suchtext } from '../../../app/src/lib/formatsuche.ts';

const HIER = path.dirname(fileURLToPath(import.meta.url));

// Katalog der Sammlung: drei Rundenarten plus alle PLAN_ARTEN (siehe Sammlung.svelte kacheln).
const katalog = [
  { art: 'wettkampf', name: 'Neues Quiz' },
  { art: 'lesen', name: 'Neues Leserennen' },
  { art: 'ablauf', name: 'Ablauf erstellen' },
  ...PLAN_ARTEN.map((a) => ({ art: a.art, name: a.name }))
];
const mitName = Object.fromEntries(MIT_ARTEN.map((a) => [a.art, a.name]));
const planName = Object.fromEntries(PLAN_ARTEN.map((a) => [a.art, a.name]));

function treffer(modus, art, name) {
  const liste = formatTreffer(name, modus);
  return liste.some((x) => x.art === art);
}

const formate = katalog.map(({ art, name }) => {
  const inSchnell = treffer('schnell', art, mitName[art] ?? name);
  const inSammlung = treffer('sammlung', art, planName[art] ?? name);
  const bereich = FORMAT_BEREICHE.find((b) => b.arten.includes(art))?.titel ?? 'Weitere Formate';
  return {
    art,
    name,
    bereich,
    mitArt: MIT_ARTEN.some((a) => a.art === art),
    planArt: PLAN_ARTEN.some((a) => a.art === art),
    schnellstart: inSchnell,
    sammlung: inSammlung,
    schnellstartStandard: MIT_STANDARD.includes(art),
    gruppe: MIT_GRUPPEN.find((g) => g.gruppe === MIT_ARTEN.find((a) => a.art === art)?.gruppe)?.name ?? null,
    hinweis: art === 'galerie' ? 'Schnellstart nur Text; Sammlung Text, Datei oder beides (E325)' : null
  };
});

const inventar = {
  stand: 'abgeleitet aus app/src/lib/mitmachen.ts und app/src/lib/formatsuche.ts',
  anzahl: {
    schnellstart: formate.filter((f) => f.schnellstart).length,
    sammlung: formate.filter((f) => f.sammlung).length,
    nurSammlung: formate.filter((f) => f.sammlung && !f.schnellstart).length,
    nurSchnellstart: formate.filter((f) => f.schnellstart && !f.sammlung).length,
    gesamt: formate.length
  },
  mitStandard: MIT_STANDARD,
  ausgaben: {
    leo: { sammlung: '/planung?reiter=interaktiv', schnellstart: '/schnellstart', tafel: '/tafel' },
    live: { sammlung: '/planung?reiter=interaktiv', schnellstart: '/schnellstart', tafel: '/tafel' }
  },
  formate
};

const ziel = process.argv.includes('--ausgabe') ? process.argv[process.argv.indexOf('--ausgabe') + 1] : path.join(HIER, 'inventar.json');
writeFileSync(ziel, JSON.stringify(inventar, null, 2));
console.log(`${formate.length} Formate: ${inventar.anzahl.schnellstart} im Schnellstart, ${inventar.anzahl.sammlung} in der Sammlung, ${inventar.anzahl.nurSammlung} nur Sammlung.`);
for (const f of formate) console.log(`${f.art.padEnd(12)} ${f.name.padEnd(22)} Sammlung=${f.sammlung ? 'ja' : 'nein'} Schnellstart=${f.schnellstart ? 'ja' : 'nein'}${f.schnellstartStandard ? ' (Standard)' : ''} ${f.bereich}`);
