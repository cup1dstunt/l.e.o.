// Prüft die Etappensieger im Quiz-Wettkampf (E243): Etappen-Stand nach Level, Gleichstand, 0 Punkte, Risiko, nur ein Level,
// Veränderung im Gesamtstand, Handy-Daten, CSV-Spalte und das Feld „etappen“ im Teilen-Format.
// Aufruf: npm test
import { rangliste, etappenListe, etappenAn, etappeEnde, etappenStand, etappenUebersicht, etappeFuerHandy, ergebnisCsv, neueRunde } from '../src/lib/wettkampf.ts';
import { frageOeffentlich } from '../src/lib/mitmachen.ts';
import { aktivitaetAus } from '../src/lib/teilen.ts';
import type { MitFrage, MitRaum, MitWettkampf } from '../src/lib/typen.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}
const t0 = '2026-12-15T08:00:00.000Z';
const a = (wer: number, wert: number | string) => ({ wer, platz: wer - 1, wert, zeit: t0 });
const q = (nr: number, wk: number, stufe: number, antworten: ReturnType<typeof a>[], extra: Partial<MitFrage> = {}): MitFrage =>
  ({ nr, wk, art: 'quiz', text: `Q${wk}`, optionen: ['a', 'b'], richtig: 0, stufe, start: t0, sstart: t0, ende: t0, aufgeloest: true, antworten, ...extra }) as MitFrage;
const namen = ['Anna', 'Ben', 'Cem', 'Dana'].map((name, i) => ({ sid: `s${i}`, name }));
const wk0 = (folien: { stufe: number; risiko?: boolean }[], extra: Partial<MitWettkampf> = {}): MitWettkampf => ({
  rundeId: 'r', art: 'quiz', titel: 'Liga', folien: folien.map((f, i) => ({ art: 'quiz', text: `Q${i}`, ...f })), pos: 0, ab: 1, sek: 0, tempo: false, knapp: true, top: 5, klasse: '11BS2', datum: '2026-12-15',
  stufen: [{ name: 'Warm-up', faktor: 1 }, { name: 'Dann', faktor: 2 }, { name: '', faktor: 1 }], ...extra
});
const raumVon = (wk: MitWettkampf, fragen: MitFrage[]): MitRaum => ({ id: 'a'.repeat(16), token: 't', code: '1', basis: '', anonym: false, erstellt: t0, namen, fragen, wettkampf: wk });

// Level 1: zwei Fragen (Anna, Ben richtig bei beiden; Cem nur eine). Level 2: Risiko-Frage. Level 3: eine Frage.
const wk = wk0([{ stufe: 1 }, { stufe: 1 }, { stufe: 2, risiko: true }, { stufe: 3 }], { pos: 3 });
const fragen: MitFrage[] = [
  q(1, 0, 1, [a(1, 0), a(2, 0), a(3, 0), a(4, 1)]),
  q(2, 1, 1, [a(1, 0), a(2, 0), a(3, 1), a(4, 1)]),
  { nr: 3, wk: 2, art: 'einsatz', text: 'Risiko', start: t0, ende: t0, antworten: [a(1, 0), a(2, 0), a(3, 2), a(4, 2)] } as MitFrage,
  q(4, 2, 2, [a(1, 0), a(2, 1), a(3, 1), a(4, 0)], { risiko: true }),
  q(5, 3, 3, [a(1, 1), a(2, 0), a(3, 1), a(4, 1)])
];
const raum = raumVon(wk, fragen);

gleich('Etappen = Level', etappenListe(wk), [1, 2, 3]);
gleich('Etappen an bei mehreren Leveln', etappenAn(wk), true);
gleich('Schalter aus', etappenAn({ ...wk, etappen: false }), false);
gleich('Etappe-Ende nach der letzten Folie des Levels', [0, 1, 2, 3].map((p) => etappeEnde(wk, p)), [undefined, 1, 2, 3]);
gleich('Schalter aus: kein Etappen-Ende', etappeEnde({ ...wk, etappen: false }, 1), undefined);

// Etappe 1: Anna 2000, Ben 2000 (Gleichstand Platz 1), Cem 1000, Dana 0
const e1 = etappenStand(raum, 1);
gleich('Etappe 1: Plätze nach Punkten des Levels, Gleichstand gleicher Platz', e1.liste.map((x) => [x.name, x.punkte, x.platz]), [['Anna', 2000, 1], ['Ben', 2000, 1], ['Cem', 1000, 3], ['Dana', 0, 4]]);
gleich('Etappe 1: mehrere Sieger bei Gleichstand an Platz 1', e1.sieger.map((x) => x.name), ['Anna', 'Ben']);
gleich('Etappe 1: Podest bis Platz 3, Person mit 0 Punkten erscheint nicht', e1.podest.map((x) => x.name), ['Anna', 'Ben', 'Cem']);
gleich('erste Etappe: keine Veränderung erfunden', e1.liste.some((x) => x.veraenderung !== undefined), false);

// Etappe 2 (Risiko, Faktor 2): Anna und Dana setzen nichts und sind richtig (je 2000), Ben falsch (0), Cem setzt 50 % von 1000 und ist falsch (−500)
const e2 = etappenStand(raum, 2);
gleich('Etappe 2: Punkte mit Faktor und Einsatz, Verlust zählt mit', e2.liste.map((x) => [x.name, x.punkte]).sort(), [['Anna', 2000], ['Ben', 0], ['Cem', -500], ['Dana', 2000]].sort());
gleich('Etappe 2: Gleichstand an Platz 1, zwei Sieger', e2.sieger.map((x) => x.name), ['Anna', 'Dana']);
gleich('Etappe 2: 0 oder minus nicht auf dem Podest', e2.podest.map((x) => x.name), ['Anna', 'Dana']);
gleich('Etappe 2: Einsatz-Verlust zählt mit, Gesamt bleibt ≥ 0', [e2.liste.find((x) => x.name === 'Cem')!.gesamt, e2.liste.find((x) => x.name === 'Cem')!.platz], [500, 4]);
gleich('Etappe 2: Veränderung gegenüber Stand vor der Etappe', e2.liste.every((x) => typeof x.veraenderung === 'number'), true);
const vor = rangliste(raum, 2);
gleich('Veränderung = alter Platz − neuer Platz', e2.liste.map((x) => x.veraenderung), e2.liste.map((x) => vor.find((p) => p.wer === x.wer)!.platz - x.gesamtPlatz));

// Übersicht: Etappensieger je Level, meiste Siege nur wenn eindeutig
const ue = etappenUebersicht(raum);
gleich('Übersicht: Sieger je Etappe', ue.etappen.map((e) => [e.stufe, e.sieger.map((x) => x.name)]), [[1, ['Anna', 'Ben']], [2, ['Anna', 'Dana']], [3, ['Ben']]]);
gleich('Meiste Siege: Anna 2, Ben 2 = nicht eindeutig', ue.meiste, []);
const eindeutig = raumVon(wk, fragen.filter((f) => f.nr !== 5));
gleich('Etappe ohne Antworten zählt nicht, Anna mit 2 Siegen eindeutig vorn', etappenUebersicht(eindeutig).meiste, [1]);
const ue2 = etappenUebersicht(raumVon(wk0([{ stufe: 1 }, { stufe: 2 }, { stufe: 3 }], { pos: 2 }), [q(1, 0, 1, [a(1, 0), a(2, 1)]), q(2, 1, 2, [a(1, 0), a(2, 1)]), q(3, 2, 3, [a(1, 1), a(2, 0)])]));
gleich('Meiste Siege eindeutig: Anna 2 von 3', [ue2.meiste, ue2.siege.get(1), ue2.siege.get(2)], [[1], 2, 1]);

// Leere Etappe: niemand hat geantwortet
const leer = raumVon(wk0([{ stufe: 1 }, { stufe: 2 }], { pos: 1 }), [q(1, 0, 1, [a(1, 0)]), q(2, 1, 2, [])]);
gleich('Leere Etappe: kein Sieger, kein Podest', [etappenStand(leer, 2).sieger.length, etappenStand(leer, 2).podest.length], [0, 0]);

// nur ein Level: keine Etappen
const eins = wk0([{ stufe: 1 }, { stufe: 1 }]);
gleich('Ein Level: keine Etappen, kein Etappen-Ende', [etappenAn(eins), etappeEnde(eins, 1)], [false, undefined]);
gleich('Ein Level: Übersicht leer', etappenUebersicht(raumVon(eins, [q(1, 0, 1, [a(1, 0)])])).etappen, []);

// Handy
gleich('Handy: Zeile je Teilnehmer [wer, Punkte, Etappenplatz, Gesamtplatz, Sieger]', [etappeFuerHandy(raum, 2).find((x) => x[0] === 3)!.slice(0, 3), etappeFuerHandy(raum, 2).find((x) => x[0] === 3)![4]], [[3, -500, 4], 0]);
gleich('Handy: Etappensieger bekommen den Pokal (auch bei Gleichstand)', etappeFuerHandy(raum, 2).filter((x) => x[4]).map((x) => x[0]).sort(), [1, 4]);
const wkEt = { ...wk, pos: 1, etappe: 1 };
const fEt = frageOeffentlich(fragen[1], { ...raumVon(wkEt, fragen), wettkampf: wkEt }) as { etappe?: { n: number; name: string; erg: number[][] } };
gleich('Handy bekommt die Etappe nur nach „Etappe auswerten“', [fEt.etappe?.n, fEt.etappe?.name, fEt.etappe?.erg.length], [1, 'Warm-up', 4]);
gleich('ohne Etappen-Zustand nichts Zusätzliches', 'etappe' in (frageOeffentlich(fragen[1], { ...raumVon({ ...wk, pos: 1 }, fragen) }) as object), false);
gleich('Etappe nur an der letzten Frage des Levels', 'etappe' in (frageOeffentlich(fragen[0], { ...raumVon(wkEt, fragen) }) as object), false);
gleich('Nach dem Ende keine Etappe mehr', 'etappe' in (frageOeffentlich(fragen[1], { ...raumVon({ ...wkEt, ende: true }, fragen) }) as object), false);
gleich('Handy ohne Schalter: nichts', 'etappe' in (frageOeffentlich(fragen[1], { ...raumVon({ ...wkEt, etappen: false }, fragen) }) as object), false);

// CSV
const csv = ergebnisCsv(raum).replace('﻿', '').split('\r\n');
gleich('CSV: Spalte Etappensiege am Ende', csv[0].split(';').at(-1), 'Etappensiege');
gleich('CSV: Anzahl je Person', csv.slice(1, 5).map((z) => z.split(';')[0] + ':' + z.split(';').at(-1)).sort(), ['Anna:2', 'Ben:2', 'Cem:0', 'Dana:1']);
gleich('CSV ohne Level unverändert', ergebnisCsv(raumVon(eins, [q(1, 0, 1, [a(1, 0)])])).includes('Etappensiege'), false);
gleich('CSV mit Schalter aus unverändert', ergebnisCsv({ ...raum, wettkampf: { ...wk, etappen: false } }).includes('Etappensiege'), false);

// Teilen-Format (E241): „etappen“ ist ein bekanntes Feld, nur „aus“ wird gespeichert
const roh = (extra: Record<string, unknown>) => ({ id: 'x', art: 'quiz', titel: 'T', folien: [{ art: 'quiz', text: 'Q?', optionen: ['a', 'b'], richtig: 0 }], ...extra });
const aus = aktivitaetAus(roh({ etappen: false }), 'Quiz');
gleich('Teilen: etappen=false übernommen, nicht als „weggelassen“ gemeldet', [aus.a?.etappen, aus.ignoriert.filter((x) => x.includes('etappen')).length, aus.fehler.length], [false, 0, 0]);
gleich('Teilen: etappen=true ist Standard, wird nicht gespeichert', [aktivitaetAus(roh({ etappen: true }), 'Quiz').a?.etappen, aktivitaetAus(roh({}), 'Quiz').a?.etappen], [undefined, undefined]);
gleich('Teilen: etappen kein Wahrheitswert wird abgelehnt', aktivitaetAus(roh({ etappen: 'nein' }), 'Quiz').fehler.length, 1);
gleich('Teilen: Leserennen kennt etappen nicht (wird gemeldet)', aktivitaetAus({ id: 'l', art: 'lesen', titel: 'L', lesetext: 'x', aufgaben: [{ art: 'wfn', text: 'S', richtig: 0 }], etappen: false }, 'Lesen').ignoriert.some((x) => x.includes('etappen')), true);
const nr = neueRunde('quiz', 'id1', t0);
gleich('Neue Runde hat Etappen standardmäßig an (kein Feld)', 'etappen' in nr, false);

console.log(`etappen: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
