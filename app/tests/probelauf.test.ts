// Probelauf (E230): Probe-Raum anlegen, einspielen je Art, feste Saat, Zeit ablaufen, Fragenfolge bis Ende, Daten unberührt
// Aufruf: npm test
import { probeAnlegen, probeWeiter, probeFaehig, leseSpielbar, frageFuerEchteHandys, HANDY_WER, probeZeitAb, probeEinspielen, probeKlasseFuellen, probeAlleRichtig, probeAntwort, probeLage, aktuelleFrage, amEnde, gibtRichtig, zufallsWert, zufallMit, ICH, PROBE_KLASSE } from '../src/lib/probelauf.ts';
import { leereFrage, frageGueltig } from '../src/lib/mitvorbereiten.ts';
import { frageZumSenden, ohneNamen, auswerten } from '../src/lib/mitmachen.ts';
import { anteilRichtig, leseStand } from '../src/lib/wettkampf.ts';
import type { MitRunde, MitVorlage } from '../src/lib/typen.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

const fragen: MitVorlage[] = [
  { art: 'umfrage', text: 'Wart ihr schon in Venedig?', optionen: ['ja', 'nein'] },
  { art: 'wortwolke', text: 'Ein Wort zu Overtourism', max: 3 },
  { art: 'zuordnen', text: 'Ordne zu', optionen: ['Venedig', 'Barcelona', 'Hallstatt'], kategorien: ['Italien', 'Spanien', 'Österreich'], loesung: [0, 1, 2] },
  { art: 'linie', text: 'Tourismus nützt allen.' },
  { art: 'quiz', text: 'Hauptstadt Italiens?', optionen: ['Rom', 'Mailand', 'Neapel'], richtig: 0 },
  { art: 'reihenfolge', text: 'Reihenfolge', optionen: ['planen', 'buchen', 'reisen', 'erzählen'] },
  { art: 'schaetzen', text: 'Wie viele Millionen?', richtig: 30 },
  { art: 'janein', text: 'Gut so?' },
  { art: 'skala', text: 'Wie sicher?' },
  { art: 'frei', text: 'Deine Meinung' },
  { art: 'feedback', text: 'Feedback' },
  { art: 'themen', text: 'Themen', optionen: ['A', 'B', 'C'], plaetze: 2 },
  { art: 'fragen', text: 'Fragenbox' },
  { art: 'ampel', text: 'Ampel' }
];
const runde: MitRunde = { id: 'r1', art: 'folge', titel: 'Overtourism', folien: fragen, erstellt: '', geaendert: '' };
const daten = { einstellungen: { mitRunden: [runde] } };
const vorher = JSON.stringify(daten);
const t0 = new Date('2026-12-14T08:05:00Z');

const paketD: MitVorlage[] = [
  {art:'mindmap',text:'Jobs',optionen:['Skills','Tools']},
  {art:'escape',text:'Codes',optionen:['One','Two'],antwortenSoll:['Red|Rot','Blue'],tipps:['Warm','']},
  {art:'duell',text:'Translate',optionen:['rot','blau'],antwortenSoll:['red','blue']},
  {art:'bildpunkt',text:'Wo?',bild:'data:image/jpeg;base64,/9j/2Q=='}
];
const dProbe = probeAnlegen({titel:'Mix',folien:paketD},42,t0);
for (const v of paketD) gleich('Leer '+v.art,typeof frageGueltig(leereFrage(v.art)),'string');
gleich('Fehlende Codes',typeof frageGueltig({...paketD[1],antwortenSoll:['']}),'string');
gleich('Kein Bildlink',typeof frageGueltig({...paketD[3],bild:'https://example.org/a.jpg'}),'string');
probeWeiter(dProbe,t0);
const baum=aktuelleFrage(dProbe)!;
gleich('Kein leerer Beitrag',probeAntwort(dProbe,1,[' ',''],t0),false);
probeAntwort(dProbe,1,['Planning',''],t0);
probeAntwort(dProbe,2,['planning','Notes'],t0);
function baumStand() {
  const e=auswerten(dProbe.raum,baum,true);
  return e.art==='mindmap' && e.aeste.map(a=>a.knoten.map(k=>k.zahl));
}
gleich('Moderation',baumStand(),[[],[]]);
for(const a of baum.antworten) a.ok=true;
gleich('Ähnliche Begriffe bündeln',baumStand(),[[2],[1]]);
probeAntwort(dProbe,1,['New',''],new Date(t0.getTime()+1));
gleich('Erneute Freigabe',baumStand(),[[1],[1]]);
probeWeiter(dProbe,t0);
const schloss=aktuelleFrage(dProbe)!;
const dto=await frageZumSenden(schloss,dProbe.raum);
gleich('Keine Klartextlösung',JSON.stringify(dto).includes('Red'),false);
gleich('Prüfwerte je Variante',(dto.checks as string[][]).map(x=>x.length),[2,1]);
gleich('Falscher Code',probeAntwort(dProbe,1,['red','green'],t0),false);
gleich('Variante',probeAntwort(dProbe,1,[' ROT ','blue'],t0),true);
probeWeiter(dProbe,t0);
gleich('Beide spielen',probeAntwort(dProbe,1,['rot','blue'],t0),false);
probeAntwort(dProbe,1,['red','blue','Red','green'],t0);
const spiel=auswerten(dProbe.raum,aktuelleFrage(dProbe)!,true);
gleich('Punkte pro Person und Wort',spiel.art==='duell' && [spiel.punkte,spiel.treffer],[[[2,1]],[2,1]]);
probeWeiter(dProbe,t0);
for (const w of [[-1,20],[500,1001],[0.2,0],[1]]) gleich('Bildgrenze',probeAntwort(dProbe,1,w,t0),false);
gleich('Rand erlaubt',probeAntwort(dProbe,1,[0,1000],t0),true);

const dialoge: MitVorlage[] = (['tps','interview','peer','werkstatt'] as const).map(art=>({...leereFrage(art),text:'Auftrag'}));
const dialogProbe = probeAnlegen({titel:'Mix',folien:dialoge},42,t0);
gleich('Anonym im Mix',ohneNamen({art:'folge',folien:dialoge}),true);
gleich('Ohne Werkstatt optional',ohneNamen({art:'folge',folien:dialoge.slice(0,3)}),false);
for (const [i,vorlage] of dialoge.entries()) {
  gleich('Impulse fehlen '+vorlage.art,typeof frageGueltig({...vorlage,optionen:[]}), 'string');
  probeWeiter(dialogProbe,t0);
  const f = aktuelleFrage(dialogProbe)!;
  const anzahl = [1,4,2,1][i];
  const wert = (x:string) => anzahl === 1 ? x : Array(anzahl).fill(x);
  gleich('Unvollständig '+f.art,probeAntwort(dialogProbe,1,['x'],t0),false);
  gleich('Zu lang '+f.art,probeAntwort(dialogProbe,1,wert('a'.repeat(801)),t0),false);
  gleich('Vollständig '+f.art,probeAntwort(dialogProbe,1,wert('Test'),t0),true);
  const sichtbar = () => {
    const e = auswerten(dialogProbe.raum,f,true);
    return e.art === 'dialog' && e.beitraege.map(b=>b.zeilen.length);
  };
  gleich('Prüfung '+f.art,sichtbar(),[]);
  f.antworten[0].ok = true;
  gleich('Freigabe '+f.art,sichtbar(),[anzahl]);
  probeAntwort(dialogProbe,1,wert('Änderung'),new Date(t0.getTime()+1));
  gleich('Erneute Prüfung '+f.art,sichtbar(),[]);
}

const paketB: MitVorlage[] = [
  {art:'belege', text:'Belege', optionen:['A','B'], loesung:[1]},
  {art:'fehler', text:'Verbessern', optionen:['She go.','I go.'], korrekturen:['She goes.','']},
  {art:'argumente', text:'Home office?'},
  {art:'karten', text:'Sortieren', optionen:['A','B'], kategorien:['Jetzt','Später']}
];
const ablaufB = probeAnlegen({titel:'Vergleich', folien:paketB}, 42, t0);
gleich('Vier Formate', ablaufB.vorlagen.length, 4);
gleich('Offene Belege', typeof frageGueltig({...paketB[0],loesung:[]}), 'object');
gleich('Fehlende Korrektur', typeof frageGueltig({...paketB[1],korrekturen:[]}), 'string');
gleich('Doppelte Kategorie', typeof frageGueltig({...paketB[3],kategorien:['A','a']}), 'string');
probeWeiter(ablaufB,t0);
gleich('Keine Musterbelege am Handy',probeLage(ablaufB).frage?.loesung,undefined);
gleich('Keine Doppelwahl',probeAntwort(ablaufB,1,[0,0],t0),false);
probeAntwort(ablaufB,1,[0,1],t0);
probeAntwort(ablaufB,2,[1],t0);
const beleg = auswerten(ablaufB.raum,aktuelleFrage(ablaufB)!);
gleich('Belegvergleich',beleg.art === 'vergleich' && beleg.stellen.map(s=>s.markiert),[1,2]);
probeWeiter(ablaufB,t0);
gleich('Korrektur bleibt verborgen',JSON.stringify(probeLage(ablaufB)).includes('She goes'),false);
gleich('Leere Korrektur',probeAntwort(ablaufB,1,['',''],t0),false);
gleich('Musterantwort',probeEinspielen(ablaufB,2,{richtig:true},t0),2);
probeWeiter(ablaufB,t0);
gleich('Position nötig',probeAntwort(ablaufB,1,['egal','Argument',''],t0),false);
probeAntwort(ablaufB,1,['Pro','Weniger Verkehr','Weg entfällt'],t0);
const wand = aktuelleFrage(ablaufB)!;
function anDerWand() {
  const x = auswerten(ablaufB.raum,wand,true);
  return x.art === 'argumente' && x.spalten[0].karten.length;
}
gleich('Erst prüfen',anDerWand(),0);
wand.antworten[0].ok = true;
gleich('Freigabe',anDerWand(),1);
probeAntwort(ablaufB,1,['Pro','Geändert',''],new Date(t0.getTime()+1));
gleich('Neue Antwort erfordert neue Freigabe',anDerWand(),0);
probeWeiter(ablaufB,t0);
gleich('Unvollständig',probeAntwort(ablaufB,1,[1],t0),false);
gleich('Kategorie unbekannt',probeAntwort(ablaufB,1,[1,2],t0),false);
probeAntwort(ablaufB,1,[0,1],t0);
probeAntwort(ablaufB,2,[1,1],t0);
const sortiert = auswerten(ablaufB.raum,aktuelleFrage(ablaufB)!);
gleich('Unterschiedliche Sortierungen',sortiert.art === 'karten' && sortiert.karten.map(k=>k.gruppen.map(g=>g.n)),[[1,1],[0,2]]);

const paket: MitVorlage[] = [
  { art: 'mehrfach', text: 'Primzahlen?', optionen: ['2','3','4','6'], loesung: [0,1] },
  { art: 'budget', text: 'Verteilen', optionen: ['A', 'B'], budget: 5 },
  { art: 'luecken', text: 'She ___ to work. He ___ there.', luecken: ['walks|goes','works'] }
];
for (const v of paket) gleich('Gültig ' + v.art, typeof frageGueltig(v), 'object');
gleich('Doppelter Index', typeof frageGueltig({ ...paket[0], loesung: [0,0] }), 'string');
gleich('Zu viele Punkte', typeof frageGueltig({ ...paket[1], budget: 100 }), 'string');
gleich('Fehlende Lösung', typeof frageGueltig({ ...paket[2], luecken: ['goes'] }), 'string');
const mix = probeAnlegen({ titel: 'Mix', folien: paket }, 7, t0);
probeWeiter(mix, t0);
gleich('Kein Lösungsschlüssel', probeLage(mix).frage?.loesung, undefined);
gleich('Keine Dopplungen', probeAntwort(mix, 1, [0,0], t0), false);
gleich('Teilantwort', probeAntwort(mix, 1, [0], t0), true);
gleich('Falsche abziehen', probeAntwort(mix, 2, [0,1,2], t0), true);
gleich('Nur falsche', probeAntwort(mix, 3, [2,3], t0), true);
const mehrfach = auswerten(mix.raum, aktuelleFrage(mix)!);
gleich('Teilpunkte und Untergrenze', mehrfach.art === 'teilpunkte' && mehrfach.punkte.map(x => x.punkte), [1,1,0]);
probeWeiter(mix, t0);
gleich('Budget sichtbar', probeLage(mix).frage?.budget, 5);
for (const w of [[1,1],[3,3],[6,-1],[2.5,2.5],[5]]) gleich('Budget ungültig', probeAntwort(mix, 1, w, t0), false);
probeAntwort(mix, 1, [4,1], t0);
probeAntwort(mix, 2, [2,3], t0);
const budget = auswerten(mix.raum, aktuelleFrage(mix)!);
gleich('Gesamtverteilung', budget.art === 'budget' && budget.werte.map(x => x.punkte), [6,4]);
probeWeiter(mix, t0);
gleich('Keine Lückenlösung', JSON.stringify(probeLage(mix)).includes('walks'), false);
gleich('Keine leere Lücke', probeAntwort(mix, 1, ['goes',' '], t0), false);
probeAntwort(mix, 1, [' GOES ','works'], t0);
probeAntwort(mix, 2, ['walks','go'], t0);
const luecken = auswerten(mix.raum, aktuelleFrage(mix)!);
gleich('Alternative und Großschreibung', luecken.art === 'teilpunkte' && luecken.mittel, 1.5);
const galerieProbe = probeAnlegen({ titel: 'Test', folien: [{ art: 'galerie', text: 'Ergebnis', abgabe: 'datei' }] }, 7, t0);
probeWeiter(galerieProbe, t0);
gleich('Pflichtdatei bleibt geplant', aktuelleFrage(galerieProbe)?.abgabe, 'datei');
gleich('Galerie simuliert ohne Datei', probeAntwort(galerieProbe, ICH, { t: 'Beispiel' }, t0), true);
gleich('Simulierte Gruppenabgabe', probeEinspielen(galerieProbe, 1, undefined, t0), 1);

const p = probeAnlegen(runde, 7, t0);
gleich('alle Fragen gültig übernommen', p.vorlagen.length, fragen.length);
gleich('noch keine Frage', [p.pos, aktuelleFrage(p)], [-1, undefined]);
gleich('Raum anonym, ohne Schlüssel', [p.raum.anonym, p.raum.privat], [true, undefined]);

// Umfrage: +1, +5, Klasse füllen (höchstens 25), Handy-Antwort zusätzlich
probeWeiter(p, t0);
gleich('erste Frage gestellt', [aktuelleFrage(p)?.nr, aktuelleFrage(p)?.art], [1, 'umfrage']);
gleich('+1', probeEinspielen(p, 1, undefined, t0), 1);
gleich('+5', probeEinspielen(p, 5, undefined, t0), 5);
gleich('Klasse füllen ergänzt bis 25', probeKlasseFuellen(p, t0), PROBE_KLASSE - 6);
gleich('nicht mehr als 25', probeEinspielen(p, 5, undefined, t0), 0);
gleich('eigenes Handy antwortet', probeAntwort(p, ICH, 1, t0), true);
gleich('ungültige Handy-Antwort abgelehnt', probeAntwort(p, ICH, 7, t0), false);
gleich('26 Antworten', aktuelleFrage(p)?.antworten.length, 26);
const e1 = auswerten(p.raum, aktuelleFrage(p)!) as { art: string; balken: { zahl: number }[] };
gleich('Auswertung wie im Unterricht (Balken, Summe 26)', [e1.art, e1.balken.reduce((s, b) => s + b.zahl, 0)], ['balken', 26]);
gleich('Lage fürs Handy: beantwortet, offen', [probeLage(p).beantwortet, (probeLage(p).frage as { offen: boolean }).offen], [true, true]);

// Wortwolke: Klasse füllen -> 25 Einsendungen, eigenes Wort erscheint
probeWeiter(p, t0);
gleich('vorige Frage geschlossen', !!p.raum.fragen[0].ende, true);
probeKlasseFuellen(p, t0);
probeAntwort(p, ICH, ['Massentourismus'], t0);
const e2 = auswerten(p.raum, aktuelleFrage(p)!) as { art: string; woerter: { wort: string }[] };
gleich('Wortwolke mit 26 Einsendungen', aktuelleFrage(p)?.antworten.length, 26);
gleich('eigenes Wort in der Wolke', e2.woerter.some((w) => w.wort.toLowerCase() === 'massentourismus'), true);

// Zuordnen: alle richtig -> Anteil 1 bei allen, Zeit ab -> Auflösung
probeWeiter(p, t0);
gleich('Zuordnen hat Richtig', gibtRichtig(aktuelleFrage(p)!), true);
probeEinspielen(p, 3, undefined, t0);
probeAlleRichtig(p, t0);
gleich('alle richtig (25)', aktuelleFrage(p)!.antworten.every((a) => anteilRichtig(aktuelleFrage(p)!, a) === 1) && aktuelleFrage(p)!.antworten.length === 25, true);
probeZeitAb(p, t0);
gleich('Zeit ab: geschlossen und aufgelöst', [!!aktuelleFrage(p)!.ende, aktuelleFrage(p)!.aufgeloest], [true, true]);
gleich('nach Zeit ab kein Einspielen', probeEinspielen(p, 1, undefined, t0), 0);

// Meinungslinie: kein Richtig, Zeit ab ohne Auflösung
probeWeiter(p, t0);
probeKlasseFuellen(p, t0);
gleich('Linie ohne Richtig', [gibtRichtig(aktuelleFrage(p)!), probeAlleRichtig(p, t0)], [false, 0]);
probeZeitAb(p, t0);
gleich('Linie: geschlossen, keine Auflösung', aktuelleFrage(p)!.aufgeloest, undefined);

// Quiz, Reihenfolge, Schätzen: alle richtig
for (const art of ['quiz', 'reihenfolge', 'schaetzen']) {
  probeWeiter(p, t0);
  probeAlleRichtig(p, t0);
  gleich(`${art}: alle richtig`, [aktuelleFrage(p)!.art, aktuelleFrage(p)!.antworten.every((a) => anteilRichtig(aktuelleFrage(p)!, a) === 1)], [art, true]);
}
// übrige Arten: Klasse füllen liefert gültige Antworten
while (!amEnde(p)) {
  probeWeiter(p, t0);
  const n = probeKlasseFuellen(p, t0);
  gleich(`${aktuelleFrage(p)!.art}: Klasse füllen`, n, PROBE_KLASSE);
}
gleich('Folge bis zum Ende', [p.pos + 1, amEnde(p)], [fragen.length, true]);
gleich('nach dem Ende keine weitere Frage', probeWeiter(p, t0), false);
gleich('letzte Frage geschlossen', p.raum.fragen.every((f) => !!f.ende), true);

// Feste Saat: gleiche Ergebnisse
const lauf = (saat: number) => { const q = probeAnlegen(runde, saat, t0); probeWeiter(q, t0); probeKlasseFuellen(q, t0); probeWeiter(q, t0); probeKlasseFuellen(q, t0); return q.raum.fragen.map((f) => f.antworten.map((a) => a.wert)); };
gleich('gleiche Saat, gleiche Antworten', JSON.stringify(lauf(3)) === JSON.stringify(lauf(3)), true);
gleich('andere Saat, andere Antworten', JSON.stringify(lauf(3)) === JSON.stringify(lauf(4)), false);
gleich('Zufall deterministisch', [zufallMit(1)(), zufallMit(1)()], [zufallMit(1)(), zufallMit(1)()]);

// Leserennen im Probelauf (E255): eine Frage mit Text und Aufgaben, Stand je Person über leseStand, Teams mit Namen
const lese: MitRunde = { id: 'l1', art: 'lesen', titel: 'Overtourism lesen', folien: [], lesetext: 'Venice has too many visitors.\n\nMany residents leave the city.', lesezeit: 2,
  aufgaben: [{ art: 'auswahl', text: 'Who leaves?', optionen: ['Residents', 'Tourists'], richtig: 0 }, { art: 'wfn', text: 'Venice is small.', richtig: 1 }, { art: 'wort', text: 'Find a word for "guests".', woerter: ['visitors', 'tourists'] }], erstellt: '', geaendert: '' };
gleich('Leserennen spielbar', leseSpielbar(lese), true);
gleich('Leserennen ohne Aufgaben nicht spielbar', leseSpielbar({ lesetext: 'x', aufgaben: [] }), false);
gleich('Leserennen ist probefähig, Quiz nicht', [probeFaehig(lese), probeFaehig({ art: 'quiz' }), probeFaehig({ art: 'folge' })], [true, false, true]);
const lp = probeAnlegen(lese, 5, t0);
gleich('Leserennen: ein Schritt', lp.vorlagen.length, 1);
gleich('Leserennen: Wettkampf-Rahmen', [lp.raum.wettkampf?.art, lp.raum.anonym], ['lesen', true]);
probeWeiter(lp, t0);
const lf = aktuelleFrage(lp)!;
gleich('Leserennen: Frage mit Text und Aufgaben', [lf.art, lf.aufgaben?.length, lf.lesezeit, lf.lesetext?.startsWith('Venice')], ['lesen', 3, 2, true]);
gleich('Leserennen: Lösung vorhanden (alle richtig möglich)', gibtRichtig(lf), true);
const lpl = probeLage(lp, ICH);
gleich('Leserennen: Handy sieht Text, Aufgaben ohne Lösung, noch keinen Stand', [typeof lpl.frage?.lesetext, JSON.stringify(lpl.frage?.aufgaben).includes('richtig'), lpl.frage?.fort], ['string', false, []]);
gleich('Leserennen: Klasse füllen', probeKlasseFuellen(lp, t0), PROBE_KLASSE);
const stand = leseStand({ namen: [] }, lf);
gleich('Leserennen: 25 Personen mit Stand', [stand.personen.length, stand.personen.every((x) => x.s.length === 3)], [25, true]);
gleich('Leserennen: nicht alle gleich weit', new Set(stand.personen.map((x) => x.s)).size > 3, true);
gleich('Leserennen: Fehlversuche kommen vor', stand.personen.some((x) => x.fehl > 0), true);
gleich('Leserennen: eigene Antwort (Handy) richtig', probeAntwort(lp, ICH, { a: [0, 1, 'Visitors'], v: 1, x: [0, 0, 0] }, new Date(t0.getTime() + 5000)), true);
const meine = leseStand({ namen: [] }, lf).personen.find((x) => x.wer === ICH)!;
gleich('Leserennen: Tippfehler-Toleranz und Fertig', [meine.s, meine.fertig], ['rrr', true]);
gleich('Leserennen: Handy sieht den eigenen Stand', (probeLage(lp, ICH).frage?.fort as (number | string)[][]).some((r) => r[0] === ICH && r[2] === 'rrr'), true);
gleich('Leserennen: falsche Form wird abgelehnt', probeAntwort(lp, 77, { a: [0], v: 1, x: [0] }), false);
probeAlleRichtig(lp, t0);
gleich('Leserennen: alle richtig', leseStand({ namen: [] }, lf).fertig, 26); // 25 eingespielte + die eigene Antwort
probeZeitAb(lp, t0);
gleich('Leserennen beenden schließt die Frage, keine weitere', [!!lf.ende, probeAntwort(lp, 3, { a: [0, 1, 'x'], v: 9, x: [0, 0, 0] }), probeWeiter(lp, t0)], [true, false, false]);

// Echte Handys im Probelauf finden ihre Zeile über die eigene Nummer; eingespielte Personen dürfen ihnen nicht in die Quere kommen
const fe = frageFuerEchteHandys({ fort: [[1, 1, 'rr-', -1, 2], [HANDY_WER + 1, 1, 'rrr', -1, 1], [ICH, 1, 'r--', -1, 3]] }).fort!;
gleich('Echte Handys: eigene Nummer zurückgerechnet', fe.find((r) => r[0] === 1)?.[2], 'rrr');
gleich('Echte Handys: eingespielte Personen nicht mit Nummer 1 verwechselbar', fe.filter((r) => r[0] === 1).length, 1);
gleich('Ohne Stand bleibt die Frage wie sie ist', frageFuerEchteHandys({ a: 1 } as { fort?: (number | string)[][] }), { a: 1 });

// Leserennen mit Teams: Probe-Namen, Teams gleich groß, „Du“ ist dabei
const tp = probeAnlegen({ ...lese, team: 3 }, 5, t0);
gleich('Teams: Namen und Du', [tp.raum.anonym, tp.raum.namen.length, tp.raum.namen.at(-1)?.name], [false, PROBE_KLASSE + 1, 'Du']);
probeWeiter(tp, t0);
const tf = aktuelleFrage(tp)!;
gleich('Teams: Team je Platz', [tf.teams?.length, Math.max(...tf.teams!) + 1], [PROBE_KLASSE + 1, 9]);
probeKlasseFuellen(tp, t0);
probeAntwort(tp, ICH, { a: [0, 1, 'visitors'], v: 1, x: [0, 0, 0] }, new Date(t0.getTime() + 9000));
const ts = leseStand(tp.raum, tf);
gleich('Teams: Stand je Team und Name', [ts.teams.length, ts.personen.find((x) => x.wer === ICH)?.name, (ts.personen.find((x) => x.wer === ICH)?.team ?? -1) >= 0], [9, 'Du', true]);
// Leserennen ohne Text: nichts zu spielen, kein Absturz
const leer = probeAnlegen({ ...lese, lesetext: '', aufgaben: [] }, 1, t0);
gleich('Leserennen ohne Inhalt: kein Schritt', [leer.vorlagen.length, probeWeiter(leer, t0)], [0, false]);

// Ungültige Fragen werden übersprungen
gleich('leere Frage übersprungen', probeAnlegen({ titel: 'x', folien: [{ art: 'umfrage', text: '', optionen: [] }, fragen[0]] }).vorlagen.length, 1);

// Daten bleiben unberührt (tiefer Vergleich)
gleich('Runde und Daten unverändert', JSON.stringify(daten), vorher);

console.log(`probelauf: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
