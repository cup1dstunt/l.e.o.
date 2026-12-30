// Prüft Planung aufgewertet (P28, E224): Vorbereitungsstand, Woche, Nachrücken, Soll/Ist, Übernehmen, Parallelklasse, Kursplan.
// Aufruf: npm test
import { methodenFeld, umschalten } from '../src/lib/planungshilfe.ts';
import { planFelder, planSetzen, hatPlan, vorbereitung, wocheStunden, wochenZahlen, montag, nachrueckFragen, nachruecken, nurAufNaechste, ausfallLassen, restAufNaechste, naechsterNach, reihenMitStunden, reiheSichern, ausGespeichert, uebernehmen, inParallel, kursplanHtml, pruefungAm } from '../src/lib/planung.ts';
import { semesterPlan, aktuellesHalbjahr } from '../src/lib/semester.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

// Schnellplanung ohne Thema und Phasen, Kopien und Abwahl
{
  const e: any = { text: '', hausaufgabe: '' };
  umschalten(e, 'methoden', 'rollen');
  gleich('Methode allein genügt', hatPlan(e), true);
  methodenFeld(e, 'rollen', 'liste', 'Moderation\nProtokoll');
  umschalten(e, 'methoden', 'stationen');
  methodenFeld(e, 'stationen', 'liste', 'Lesen\nBonus *');
  const kopie = planFelder(e);
  methodenFeld(e, 'rollen', 'liste', 'Zeit');
  gleich('Unabhängige Kopie', kopie.methodenPlan?.rollen?.liste, 'Moderation\nProtokoll');
  umschalten(e, 'methoden', 'rollen');
  gleich('Stationen bleiben', e.methodenPlan, { stationen: { liste: 'Lesen\nBonus *' } });
  umschalten(e, 'methoden', 'stationen');
  gleich('Keine verwaisten Details', hatPlan(e), false);
  planSetzen({ lernstoff: { x: e } } as any, 'x', kopie);
  gleich('Details wiederhergestellt', e.methodenPlan, kopie.methodenPlan);
}

// Klasse A: Di und Do je ein Block. Klasse B (parallel): Mo und Mi.
const a: any = { id: 'a', name: '2FOS 25-1 Englisch', klasse: '2FOS 25-1', fach: 'Englisch', schueler: [], lernstoff: {}, leistungen: [{ id: 'k2', name: 'Klausur 2', art: 'Klausur', gruppe: 'klausuren', datum: '2026-12-10', klausur: { dauer: '90' } }],
  reihen: [{ id: 'r1', titel: 'Mediation', bloecke: 3 }, { id: 'r2', titel: 'Comment', bloecke: 2 }] };
const b: any = { id: 'b', name: '2FOS 25-2 Englisch', klasse: '2FOS 25-2', fach: 'Englisch', schueler: [], lernstoff: {}, leistungen: [], reihen: [] };
const d: any = {
  kurse: [a, b], schueler: [], material: [], termine: [], nachschreiben: [],
  stundenplan: [
    { kursId: 'a', tag: 2, beginn: '08:00', ende: '09:30' }, { kursId: 'a', tag: 4, beginn: '08:00', ende: '09:30' },
    { kursId: 'b', tag: 1, beginn: '10:00', ende: '11:30' }, { kursId: 'b', tag: 3, beginn: '10:00', ende: '11:30' }
  ],
  einstellungen: { untis: { halbjahrVon: '2026-11-30', halbjahrBis: '2027-07-07', ausfaelle: [] }, halbjahrGrenze: '2027-02-01' }
};
const heute = '2026-11-30';
const plan = () => semesterPlan(d, a, aktuellesHalbjahr(d, heute), heute).bloecke;

// Vorbereitung
gleich('leer', vorbereitung(undefined), 'leer');
gleich('nur Hausaufgabe zählt als geplant', hatPlan({ text: '', hausaufgabe: 'S. 4' }), true);
gleich('Thema ohne Ablauf', vorbereitung({ text: 'Mediation', hausaufgabe: '' }), 'thema');
gleich('Thema mit Ablauf', vorbereitung({ text: 'Mediation', hausaufgabe: '', ablauf: '10 Einstieg\n35 Arbeit' }), 'fertig');
gleich('Kurzplanung abgeschlossen', vorbereitung({ methoden: ['rollen'], vorbereitet: true }), 'fertig');
gleich('Leere Stunde bleibt leer', vorbereitung({ vorbereitet: true }), 'leer');
gleich('Kein verwaister Status beim Kopieren', planFelder({ vorbereitet: true, methoden: ['rollen'] }, ['methoden']), {});
gleich('Markierung beim Übertragen', planFelder({ vorbereitet: true, methoden: ['rollen'] }).vorbereitet, true);
gleich('Stand allein ist keine Planung', hatPlan({ text: '', hausaufgabe: '', stand: 'bis Nr. 3' }), false);

// Woche: Mo 30.11. bis So 6.12.
gleich('Montag', montag('2026-12-03'), '2026-11-30');
let w = wocheStunden(d, [a, b], '2026-11-30', heute);
gleich('Woche: 4 Stunden in Reihenfolge', w.map((x) => `${x.block.datum.slice(8)} ${x.kurs.id}`), ['30 b', '01 a', '02 b', '03 a']);
a.lernstoff['2026-12-01'] = { text: 'Mediation einführen', hausaufgabe: '', ablauf: '10 Einstieg\n80 Arbeit' };
a.lernstoff['2026-12-03'] = { text: 'Mediation üben', hausaufgabe: '' };
let z = wochenZahlen(w, heute);
gleich('Wochenzahlen', [z.stunden, z.fertig, z.thema, z.leer, z.offenBisMorgen], [4, 1, 1, 2, 1]);
w = wocheStunden(d, [a], '2026-12-07', heute);
gleich('Klausur genau markiert', w.map((x) => pruefungAm(x.block)), [undefined, { name: 'Klausur 2', art: 'Klausur', minuten: 90 }]);
gleich('Klausur zählt nicht als leer', wochenZahlen(w, heute).klausur, 1);

// Nachrücken: Do 03.12. fällt aus (WebUntis). Reihen rücken selbst, Themen rücken mit.
a.lernstoff['2026-12-08'] = { text: 'Mediation Text 2', hausaufgabe: 'WB 64', methoden: ['placemat'] };
d.material.push({ id: 'm1', kursId: 'a', ort: 'stunde', datum: '2026-12-03', titel: 'Text', art: 'link', url: 'x', erstellt: '' });
d.einstellungen.untis.ausfaelle = ['a|2026-12-03|08:00'];
let p = plan();
gleich('Frage nach Ausfall', nachrueckFragen(a, p, heute).map((x) => x.schluessel), ['2026-12-03']);
let r: any = nachruecken(a, p, '2026-12-03', d.material);
gleich('Nachrücken ok', [r.ok, r.anzahl, r.bis], [true, 2, '2026-12-15']);
gleich('Thema am 08.12. (Klausur 10.12. übersprungen)', a.lernstoff['2026-12-08'].text, 'Mediation üben');
gleich('Thema am 15.12.', [a.lernstoff['2026-12-15'].text, a.lernstoff['2026-12-15'].hausaufgabe, a.lernstoff['2026-12-15'].methoden], ['Mediation Text 2', 'WB 64', ['placemat']]);
gleich('Klausurtag bleibt leer', a.lernstoff['2026-12-10'], undefined);
gleich('Ausfalltag leer', hatPlan(a.lernstoff['2026-12-03']), false);
gleich('Material wandert mit', d.material[0].datum, '2026-12-08');
gleich('keine Frage mehr', nachrueckFragen(a, plan(), heute).length, 0);
r.zurueck();
gleich('Rückgängig: Thema', [a.lernstoff['2026-12-03'].text, a.lernstoff['2026-12-08'].text, a.lernstoff['2026-12-15']], ['Mediation üben', 'Mediation Text 2', undefined]);
gleich('Rückgängig: Material', d.material[0].datum, '2026-12-03');
// Nur diese Stunde: 08.12. ist verplant → geht nicht; ohne Planung am 08.12. geht es
gleich('nur diese, nächster verplant', (nurAufNaechste(a, plan(), '2026-12-03', d.material) as any).ok, false);
const alt8 = a.lernstoff['2026-12-08']; delete a.lernstoff['2026-12-08'];
r = nurAufNaechste(a, plan(), '2026-12-03', d.material);
gleich('nur diese', [r.ok, a.lernstoff['2026-12-08'].text, hatPlan(a.lernstoff['2026-12-03'])], [true, 'Mediation üben', false]);
r.zurueck(); a.lernstoff['2026-12-08'] = alt8;
ausfallLassen(a, '2026-12-03');
gleich('Planung bleibt, keine Frage', nachrueckFragen(a, plan(), heute).length, 0);
d.einstellungen.untis.ausfaelle = [];
delete a.lernstoff['2026-12-03'].ausfallOk;

// Kein freier Block bis Halbjahresende
const voll: any = { ...a, lernstoff: {} };
const pv = semesterPlan(d, voll, aktuellesHalbjahr(d, heute), heute).bloecke.filter((x) => x.zustand === 'unterricht');
for (const x of pv) voll.lernstoff[x.schluessel] = { text: 'x', hausaufgabe: '' };
gleich('alles voll', (nachruecken(voll, semesterPlan(d, voll, aktuellesHalbjahr(d, heute), heute).bloecke, pv[0].schluessel, []) as any).ok, false);

// Soll/Ist: „nicht geschafft“ behält das Thema am Tag
r = nachruecken(a, plan(), '2026-12-01', d.material, true);
gleich('nicht geschafft', [r.ok, a.lernstoff['2026-12-01'].text, a.lernstoff['2026-12-01'].geschafft, a.lernstoff['2026-12-03'].text], [true, 'Mediation einführen', 'nein', 'Mediation einführen']);
r.zurueck();
// teilweise: Rest der Phasen an den Anfang der nächsten Stunde
a.lernstoff['2026-12-01'].ablauf = '10 Einstieg\n50 Arbeit\n30 Sicherung';
const n = naechsterNach(plan(), '2026-12-01')!;
const t = restAufNaechste(a, '2026-12-01', n.schluessel, 2)!;
gleich('teilweise: Ablauf', a.lernstoff['2026-12-03'].ablauf, '30 Sicherung');
gleich('teilweise: Thema und Stand', [a.lernstoff['2026-12-03'].text, t.stand], ['Rest: Mediation einführen · Mediation üben', 'Weiter mit Sicherung (Mediation einführen).']);
gleich('Phasenstand', a.lernstoff['2026-12-01'].phasenstand, {erledigt:['Einstieg','Arbeit'],offen:['Sicherung'],ziel:n.schluessel});
gleich('keine doppelte Übernahme', restAufNaechste(a,'2026-12-01',n.schluessel,2), undefined);
t.zurueck();
gleich('Phasenstand zurück', a.lernstoff['2026-12-01'].phasenstand, undefined);
gleich('teilweise zurück', [a.lernstoff['2026-12-03'].text, a.lernstoff['2026-12-03'].ablauf], ['Mediation üben', undefined]);

// Übernehmen in die Parallelklasse
a.reihen[0].faehigkeiten = ['f1', 'f2'];
const quellen = reihenMitStunden(d, a, heute);
gleich('Reihen mit Stunden', quellen.map((q) => [q.reihe.titel, q.stunden.map((s) => s.text ?? '')]), [['Mediation', ['Mediation einführen', 'Mediation üben', 'Mediation Text 2']], ['Comment', ['', '']]]);
gleich('Stunden-Material als Blocknummer', quellen[0].material.map((m) => m.datum), ['2']);
let nr = 0;
const u = uebernehmen(d, b, quellen.slice(0, 1), heute, () => 'n' + nr++);
gleich('übernommen', [u.reihen, u.stunden, u.material, b.reihen[0].titel, b.reihen[0].id !== 'r1'], [1, 3, 1, 'Mediation', true]);
gleich('Parallel: Mo 30.11. Thema 1', b.lernstoff['2026-11-30'].text, 'Mediation einführen');
gleich('Parallel: Material auf Block 2', d.material.at(-1).datum + d.material.at(-1).kursId, '2026-12-02b');
gleich('Ziele der Reihe übernommen', b.reihen[0].faehigkeiten, ['f1', 'f2']);
b.reihen[0].faehigkeiten.pop();
gleich('Ziele unabhängig', a.reihen[0].faehigkeiten, ['f1', 'f2']);
gleich('Kein Übungsnachweis durch Planung', b.lernstoff['2026-11-30'].formate, undefined);
// Stundenblatt in die Parallelklasse
a.lernstoff['2026-12-03'].ziel = 'Kernaussagen wiedergeben';
const pa = plan();
const blk = pa.find((x) => x.schluessel === '2026-12-03')!;
const pb = semesterPlan(d, b, aktuellesHalbjahr(d, heute), heute).bloecke;
const ip: any = inParallel(a, blk, b, pb);
gleich('in Parallel', [ip.ok, ip.schluessel, ip.ueberschrieben, b.lernstoff['2026-12-02'].ziel], [true, '2026-12-02', true, 'Kernaussagen wiedergeben']);
gleich('ohne Reihe', (inParallel(a, { ...blk, reihe: undefined }, b, pb) as any).ok, false);

// Meine Reihen
const g = reiheSichern(d, a, 'r1', heute, 'g1', new Date('2026-12-01T10:00:00Z'))!;
gleich('gesichert', [g.titel, g.fach, g.bloecke, g.stunden.length, g.herkunft], ['Mediation', 'Englisch', 3, 3, '2FOS 25-1 Englisch']);
gleich('Ziele aus Vorlage', ausGespeichert(g).reihe.faehigkeiten, ['f1', 'f2']);
gleich('Altvorlage ohne Ziele', ausGespeichert({ ...g, faehigkeiten: undefined }).reihe.faehigkeiten, undefined);
gleich('aus Gespeichert', ausGespeichert(g).stunden[0].text, 'Mediation einführen');

// Kursplan
const html = kursplanHtml(a, plan(), '2FOS 25-1 · Englisch', '2026-11-30');
gleich('Kursplan: Klausur markiert', html.includes('<li><b>Do 10.12., 08:00 Uhr</b>: Klausur 2 (90 Minuten)</li>'), true);
gleich('Kursplan: Thema', html.includes('Mediation einführen'), true);
gleich('Kursplan: escaped', kursplanHtml(a, plan(), '<x>', '2026-11-30').includes('&lt;x&gt;'), true);

console.log(`planung: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
