// Prüft die Fehlzeitenquote (E129): Nenner aus echten WebUntis-Terminen, Blockklassen, halbjährige Lernfelder,
// Halbjahresgrenze, Spielraum bis 30 %. Aufruf: npm test. Alle Namen erfunden.
import { fehlzeitenVon, stundenbasis, zeitraumText, basisText, spielraumKurz } from '../src/lib/hilfen.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

/** Doppelstunden an einem Wochentag zwischen zwei Daten, im Format von `untisStunden`. */
function termine(von: string, bis: string, wochentag: number, beginn = '08:00', ende = '09:30') {
  const out: string[] = [];
  for (let t = new Date(von + 'T12:00'); t <= new Date(bis + 'T12:00'); t.setDate(t.getDate() + 1)) {
    if (t.getDay() === wochentag) out.push(`${t.toISOString().slice(0, 10)}|${beginn}|${ende}`);
  }
  return out;
}

const hj = { halbjahrVon: '2026-08-24', halbjahrBis: '2027-01-29' };
// Blockklasse: nur 24.08. bis 09.10., montags Doppelstunde = 7 Termine, 14 Einheiten
const block: any = { id: 'bl', name: 'AM26-BL Fantasie', stundenGehalten: 99, untisStunden: termine('2026-08-24', '2026-10-09', 1) };
// Lernfeld im 2. Teil: ab 23.11., dienstags
const lf: any = { id: 'lf', name: 'IT26-1 LF Fantasie', stundenGehalten: 0, untisStunden: termine('2026-11-23', '2027-01-29', 2) };
// ganze Klasse, eine Stunde fällt aus, dazu eine Stunde aus dem alten Halbjahr in den Terminen
const ganz: any = { id: 'gz', name: 'FOS Fantasie', stundenGehalten: 0, untisStunden: ['2026-06-01|08:00|09:30', ...termine('2026-08-24', '2027-01-29', 3)] };
const ohne: any = { id: 'oh', name: 'Eigene Klasse', stundenGehalten: 20 };

const d: any = {
  kurse: [block, lf, ganz, ohne],
  fehlzeiten: [
    { kursId: 'bl', schuelerId: 'a', datum: '2026-09-07', stunden: 2, status: 'E', quelle: 'untis' },
    { kursId: 'bl', schuelerId: 'a', datum: '2026-09-14', stunden: 2, status: 'UE', quelle: 'untis' },
    { kursId: 'bl', schuelerId: 'a', datum: '2026-09-21', stunden: 1, status: 'E', quelle: 'eigen' },
    { kursId: 'lf', schuelerId: 'a', datum: '2026-11-24', stunden: 2, status: 'E', quelle: 'untis' },
    // eigener Eintrag aus dem alten Halbjahr: zählt nicht
    { kursId: 'gz', schuelerId: 'a', datum: '2026-06-01', stunden: 2, status: 'UE', quelle: 'eigen' },
    { kursId: 'gz', schuelerId: 'a', datum: '2026-11-25', stunden: 2, status: 'E', quelle: 'untis' },
    { kursId: 'oh', schuelerId: 'a', datum: '2026-11-02', stunden: 3, status: 'E', quelle: 'eigen' }
  ],
  einstellungen: { untis: { ...hj, ausfaelle: ['gz|2026-09-02|08:00'] } }
};

const jetzt = new Date('2026-11-28T10:00');

// ---------- Blockklasse ----------
const bBlock = stundenbasis(d, block, jetzt);
gleich('Block gehalten', bBlock.gehalten, 14);
gleich('Block geplant', bBlock.geplant, 14);
gleich('Block beendet', bBlock.beendet, true);
gleich('Block Zeitraum', [bBlock.von, bBlock.bis], ['2026-08-24', '2026-10-05']);
gleich('Block Zeitraumtext', zeitraumText(d, bBlock), 'Unterricht 24.08. bis 05.10. · beendet');
const fzBlock = fehlzeitenVon(d, 'bl', 'a', jetzt);
gleich('Block Fehlstunden', fzBlock.stunden, 5);
gleich('Block Quote 5/14', Math.round(fzBlock.quote! * 1000), 357);
gleich('Block nicht der alte Nenner 99', fzBlock.basis.gehalten !== 99, true);
gleich('Block Spielraum (4 erlaubt)', fzBlock.spielraum, -1);
gleich('Block beendet: kein Spielraumtext', spielraumKurz(fzBlock), '');

// ---------- Lernfeld nur im 2. Teil ----------
const fzLf = fehlzeitenVon(d, 'lf', 'a', jetzt);
gleich('LF gehalten bis 28.11. (24.11.)', fzLf.basis.gehalten, 2);
gleich('LF geplant bis 26.01.', fzLf.basis.geplant, 20);
gleich('LF Quote 2/2', fzLf.quote, 1);
gleich('LF Quote am Ende mindestens 10 %', fzLf.quoteEnde, 0.1);
gleich('LF Spielraum 6-2', fzLf.spielraum, 4);
gleich('LF Zeitraumtext', zeitraumText(d, fzLf.basis), 'Unterricht 24.11. bis 26.01.');
gleich('LF Spielraum kurz', spielraumKurz(fzLf), 'noch 4 bis 30 %');
gleich('LF Rechenweg', basisText(d, fzLf), 'Unterricht 24.11. bis 26.01. · 2 von 20 geplanten Std. gehalten · bis Ende noch 4 Fehlstd. bis 30 %');

// ---------- ganze Klasse: Ausfall, Halbjahresgrenze, heutige Stunden ----------
const bGanz = stundenbasis(d, ganz, jetzt);
// Mittwoche 26.08. bis 25.11. = 14, minus Ausfall 02.09. = 13 Termine
gleich('ganz gehalten', bGanz.gehalten, 26);
gleich('ganz kein Zeitraumtext', zeitraumText(d, bGanz), '');
const fzGanz = fehlzeitenVon(d, 'gz', 'a', jetzt);
gleich('ganz: Eintrag aus altem Halbjahr zählt nicht', fzGanz.stunden, 2);
// Stunde heute zählt erst, wenn sie vorbei ist
const heute: any = { id: 'ht', stundenGehalten: 0, untisStunden: ['2026-11-28|08:00|09:30', '2026-11-28|11:00|12:30'] };
gleich('heute 10 Uhr: nur erste Stunde', stundenbasis(d, heute, jetzt).gehalten, 2);
gleich('heute 13 Uhr: beide', stundenbasis(d, heute, new Date('2026-11-28T13:00')).gehalten, 4);

// ---------- ohne WebUntis-Termine ----------
const fzOhne = fehlzeitenVon(d, 'oh', 'a', jetzt);
gleich('ohne Termine: Zahl vom Abgleich', fzOhne.basis.gehalten, 20);
gleich('ohne Termine: Quote', fzOhne.quote, 0.15);
gleich('ohne Termine: kein Spielraum', fzOhne.spielraum, undefined);
gleich('ohne Termine: Rechenweg', basisText(d, fzOhne), '20 gehaltene Std.');

console.log(`Fehlzeiten: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
