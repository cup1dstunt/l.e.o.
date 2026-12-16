// Prüft den Schülerimport aus dem Stammdaten-Export und die Schulmails aus IServ (E119), mit erfundenen Daten.
// Aufruf: npm test
import { dateienAnwenden, spaltenErkennen, stammdatenPruefen, stammdatenAnwenden, bestaetigen, schulmailsEinlesen, lokaleTeile, mailStand, nameNorm, dateiId } from '../src/lib/stammdaten.ts';
import { uebernehmen, type Paket } from '../src/lib/untisimport.ts';
import type { Daten } from '../src/lib/typen.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

const s = (id: string, vorname: string, nachname: string, untisId?: number) => ({ id, vorname, nachname, geburt: '', geschlecht: 'w' as const, mailDienst: '', ...(untisId ? { untisId } : {}) });
function daten(): Daten {
  return {
    version: 1,
    schueler: [s('u1', 'Anna', 'Muster', 1), s('u2', 'Jörg', 'Müller-Lüdenscheidt', 2), s('u3', 'Ben', 'Beispiel', 3)],
    kurse: [{ id: 'k1', name: 'FOS12a Englisch', fach: 'Englisch', klasse: 'FOS12a', raum: '', profil: 'FOS', schueler: ['u1', 'u2'], untis: { klasseId: 10, fachId: 20 } } as any,
      { id: 'k2', name: 'AM26 Deutsch', fach: 'Deutsch', klasse: 'AM26', raum: '', profil: 'OSZ', schueler: ['u3'], untis: { klasseId: 11, fachId: 21 } } as any],
    mitarbeit: [], fehlzeiten: [], verspaetungen: [], notizen: [], nachschreiben: [], termine: [], stundenplan: [],
    einstellungen: {} as any
  } as unknown as Daten;
}

// Spalten erkennen: englischer WebUntis-Bericht und deutscher Export
gleich('englisch', spaltenErkennen(['name', 'longName', 'foreName', 'gender', 'birthDate', 'klasse.name', 'id', 'address.email']),
  { nachname: 'longName', vorname: 'foreName', geburt: 'birthDate', klasse: 'klasse.name', geschlecht: 'gender', mail: 'address.email', id: 'id' });
gleich('deutsch', spaltenErkennen(['Nachname', 'Vorname', 'Geburtsdatum', 'Klasse', 'Geschlecht', 'E-Mail']),
  { nachname: 'Nachname', vorname: 'Vorname', geburt: 'Geburtsdatum', klasse: 'Klasse', geschlecht: 'Geschlecht', mail: 'E-Mail' });
gleich('Namen gleich machen', nameNorm(' Müller-Lüdenscheidt '), 'mueller luedenscheidt');

// Vorschau: Treffer, fehlende Schüler der eigenen Klasse, fremde Klasse, private Mail
const csv = 'Nachname;Vorname;Geburtsdatum;Klasse;Geschlecht;E-Mail\n' +
  'Muster;Anna;05.02.2006;FOS12a;weiblich;anna.privat@example.org\n' +
  'Mueller-Luedenscheidt;Jörg;01.03.2005;FOS12a;männlich;j.mueller-luedenscheidt@osz-lus.de\n' +
  'Neu;Nora;07.07.2007;FOS12a;weiblich;n.neu@osz-lus.de\n' +
  'Still;Sam;08.08.2007;FOS12a;divers;\n' +
  'Fremd;Otto;01.01.2005;XY99;männlich;o.fremd@osz-lus.de\n';
const d = daten();
const v = stammdatenPruefen(d, csv);
gleich('gelesen', v.gelesen, 5);
gleich('Treffer', v.treffer.map((t) => t.schuelerId), ['u1', 'u2']);
gleich('neu je Kurs', v.neu.map((g) => [g.kursId, g.zeilen.map((z) => z.vorname)]), [['k1', ['Nora', 'Sam']]]);
gleich('fremd ignoriert', v.ignoriert, 1);
gleich('privat ignoriert', v.privatIgnoriert, 1);
gleich('private Mail nie in der Zeile', v.treffer[0].zeile.mail, '');

// Anwenden: Sam wird herausgenommen (andere Teilungsgruppe), Nora aufgenommen
const r = stammdatenAnwenden(d, v, { aufnehmen: { k1: [0] } });
gleich('Ergebnis', r, { zugeordnet: 2, geburt: 3, mail: 2, neu: 1 });
gleich('Geburtsdatum', d.schueler.find((x) => x.id === 'u1')!.geburt, '2006-02-05');
gleich('Schulmail', d.schueler.find((x) => x.id === 'u2')!.mailDienst, 'j.mueller-luedenscheidt@osz-lus.de');
gleich('Anna ohne private Mail', d.schueler.find((x) => x.id === 'u1')!.mailDienst, '');
const nora = d.schueler.find((x) => x.vorname === 'Nora')!;
gleich('Nora neu', [nora.herkunft, nora.geschlecht, nora.geburt, nora.mailDienst, nora.klasse], ['datei', 'w', '2007-07-07', 'n.neu@osz-lus.de', 'FOS12a']);
gleich('Nora im Kurs', d.kurse[0].schueler.includes(nora.id), true);
gleich('Sam nicht aufgenommen', d.schueler.some((x) => x.vorname === 'Sam'), false);
gleich('WebUntis-Geschlecht bleibt', d.schueler.find((x) => x.id === 'u2')!.geschlecht, 'w');
// Zweiter Import: niemand doppelt
const v2 = stammdatenPruefen(d, csv);
stammdatenAnwenden(d, v2, { aufnehmen: { k1: v2.neu[0]?.zeilen.map((_, i) => i) ?? [] } });
gleich('kein Doppelter', d.schueler.filter((x) => x.vorname === 'Nora').length, 1);
gleich('Sam beim zweiten Mal', d.schueler.filter((x) => x.vorname === 'Sam').length, 1);
gleich('dateiId stabil', dateiId(v.neu[0].zeilen[0]), 'x-fos12a-neu-nora');

// Fehlende Pflichtspalten: nichts passiert
gleich('ohne Vorname', stammdatenPruefen(daten(), 'Nachname;Klasse\nMuster;FOS12a\n').fehlt, ['vorname']);
// Spalte von Hand gewählt
gleich('von Hand', stammdatenPruefen(daten(), 'Familie;Ruf\nMuster;Anna\n', { nachname: 'Familie', vorname: 'Ruf' }).treffer.length, 1);

// Späterer WebUntis-Abgleich ordnet Nora über den Namen zu, statt sie doppelt anzulegen
const paket: Paket = {
  kuerzel: 'Ben', von: '2026-08-24', bis: '2027-01-29',
  kurse: [{ klasseId: 10, fachId: 20, name: 'FOS12a Englisch', fach: 'Englisch', klasse: 'FOS12a', raum: '', gehalten: 10, anzahl: 10, schueler: new Set([1, 77]) }],
  schueler: [{ untisId: 1, vorname: 'Anna', nachname: 'Muster', geschlecht: 'w' }, { untisId: 77, vorname: 'Nora', nachname: 'Neu', geschlecht: 'w' }],
  stunden: [], fehlzeiten: [{ key: '10-20', untisId: 77, datum: '2026-11-20', beginn: '08:00', stunden: 2, status: 'offen', grund: '' }],
  verspaetungen: [], ausfaelle: [], stammdaten: []
};
// Widersprüche dürfen keine Bewertungen auf eine andere Identität übertragen.
{
  const kopie = structuredClone(d);
  const vor = JSON.stringify(kopie);
  const v = stammdatenPruefen(kopie, 'id;foreName;longName;klasse.name;birthDate\n1;Anna;Muster;FOS12a;2009-01-01');
  gleich('Konflikt ist weder Treffer noch Neuanlage', [v.treffer.length, v.neu.length], [0, 0]);
  stammdatenAnwenden(kopie, v);
  gleich('Keine Änderung durch widersprüchliche Datei', JSON.stringify(kopie) === vor, true);
}
for (const fall of ['Datei', 'Bericht', 'Nummernkonflikt']) {
  const kopie = structuredClone(d);
  const p = structuredClone(paket);
  if (fall === 'Datei') p.schueler[1].geburt = '2009-01-01';
  if (fall === 'Bericht') p.stammdaten = ['id;foreName;longName;klasse.name;birthDate\n77;Nora;Neu;FOS12a;2009-01-01'];
  if (fall === 'Nummernkonflikt') p.schueler[0].vorname = 'Andere';
  const vor = JSON.stringify(kopie);
  let stopp = false;
  try { uebernehmen(kopie, p, { beispielEntfernen: true, benutzer: 'x', schule: 'osz-lus' }); }
  catch (e) { stopp = e instanceof Error && e.message.includes('Zuordnung'); }
  gleich(fall + ' stoppt vor der ersten Änderung', stopp && JSON.stringify(kopie) === vor, true);
}
uebernehmen(d, paket, { beispielEntfernen: true, benutzer: 'x', schule: 'osz-lus' });
gleich('Nora einmal, mit WebUntis-Nummer', d.schueler.filter((x) => x.vorname === 'Nora').map((x) => [x.id, x.untisId]), [[nora.id, 77]]);
gleich('Fehlzeit bei Nora', d.fehlzeiten.map((f) => f.schuelerId), [nora.id]);
gleich('Beispiel-Entfernen lässt Export-Schüler', d.schueler.some((x) => x.vorname === 'Sam'), true);

// Alle ausgewählten Dateien bilden einen Vorgang.
{
  const g = daten();
  const vorschau = (datum: string) => stammdatenPruefen(g, 'Nachname;Vorname;Geburtsdatum;Klasse\nKaya;Elif;' + datum + ';FOS12a');
  const a = vorschau('01.02.2007'), b = vorschau('03.04.2008');
  const opt = { aufnehmen: { k1: [0] } };
  const vorher = JSON.stringify(g);
  gleich('Widersprüchliche Dateien stoppen', dateienAnwenden(g, [a, b].map(v => ({ v, opt }))), undefined);
  gleich('Auch die erste Datei bleibt ohne Änderung', JSON.stringify(g) === vorher, true);
  stammdatenAnwenden(g, a, opt);
  gleich('Zweite alte Vorschau legt niemanden doppelt an', stammdatenAnwenden(g, b, opt).neu, 0);
  stammdatenAnwenden(g, vorschau('03.04.2008'), opt);
  const elifs = g.schueler.filter(s => s.vorname === 'Elif');
  gleich('Neue Vorschau unterscheidet zwei Personen', elifs.length, 2);
  const p = structuredClone(paket);
  p.schueler[1] = { ...p.schueler[1], vorname: 'Elif', nachname: 'Kaya', geburt: '2008-04-03' };
  const unklar = structuredClone(g);
  unklar.schueler.find(s => s.id === elifs[0].id)!.geburt = '2008-04-03';
  const vor = JSON.stringify(unklar);
  let stopp = false;
  try { uebernehmen(unklar, p, { beispielEntfernen: false, schule: 'x', benutzer: 'y' }); }
  catch (e) { stopp = String(e).includes('Zuordnung'); }
  gleich('Mehrdeutige Zuordnung stoppt vor jeder Änderung', stopp && JSON.stringify(unklar) === vor, true);
  uebernehmen(g, p, { beispielEntfernen: false, schule: 'x', benutzer: 'y' });
  gleich('Eindeutiger Geburtstag erhält lokale ID', g.schueler.find(s => s.untisId === 77)?.id, elifs[1].id);
}
{
  const g = daten();
  const v = stammdatenPruefen(g, 'id;foreName;longName;birthDate\n1;Anna;Muster;2008-01-01\n3;Ben;Beispiel;2007-02-02');
  gleich('Zwei Treffer vor der Änderung', v.treffer.length, 2);
  g.schueler[2].geburt = '2008-02-02';
  const vor = JSON.stringify(g);
  gleich('Veraltete Vorschau ohne Teilimport', stammdatenAnwenden(g, v).zugeordnet === 0 && JSON.stringify(g) === vor, true);
}

// Alte LUSD-Vorschau nach WebUntis-Abgleich: Eine Kennung nur auf der
// Dateiseite beweist nicht, dass die Person mit gleichem Namen eine andere ist.
{
  const g = daten();
  const v = stammdatenPruefen(g, [{ Vorname: 'Nora', Nachname: 'Neu', Klasse: 'FOS12a', Geburtsdatum: '01.01.2008', Lusd: 'L-SYNC' }]);
  const p = structuredClone(paket);
  p.schueler[1].geburt = '2009-12-12';
  p.stammdaten = ['id;foreName;longName;klasse.name;birthDate\n77;Nora;Neu;FOS12a;2009-12-12'];
  uebernehmen(g, p, { beispielEntfernen: false, schule: 'x', benutzer: 'y' });
  const vor = JSON.stringify(g);
  const opt = { aufnehmen: { k1: [0] } };
  gleich('LUSD nach WebUntis stoppt', dateienAnwenden(g, [{ v, opt }]) === undefined, true);
  gleich('Keine Doppelanlage oder Kursänderung', JSON.stringify(g) === vor, true);
  gleich('Auch Einzelimport stoppt', stammdatenAnwenden(g, v, opt).neu, 0);
}
{
  const g = daten();
  const datei = (mail: string, lusd = 'L1') => ({
    v: stammdatenPruefen(g, [{ Vorname: 'Lea', Nachname: 'Test', Klasse: 'FOS12a', Geburtsdatum: '01.02.2008', Lusd: lusd, Schulmail: mail }]),
    opt: { aufnehmen: { k1: [0] } }
  });
  const a = datei('a@osz-lus.de'), b = datei('b@osz-lus.de');
  for (const paar of [[a, b], [b, a]]) {
    const kopie = structuredClone(g);
    gleich('Widersprüchliche Schulmail stoppt unabhängig von Reihenfolge', dateienAnwenden(kopie, paar) === undefined, true);
    gleich('Dateien unverändert verworfen', JSON.stringify(kopie) === JSON.stringify(g), true);
  }
  const ohneB = { ...b, opt: { aufnehmen: { k1: [] } } };
  const auswahl = structuredClone(g);
  dateienAnwenden(auswahl, [ohneB, a]);
  gleich('Nur gewählte Zeile zählt', auswahl.schueler.find(s => s.lusd === 'L1')?.mailDienst, 'a@osz-lus.de');
  gleich('Identische Zeilen nur einmal', dateienAnwenden(structuredClone(g), [a, a])?.map(x => x.neu), [1, 0]);
  gleich('Verschiedene LUSD-Kennungen bleiben getrennt', dateienAnwenden(g, [a, datei('b@osz-lus.de', 'L2')])?.map(x => x.neu), [1, 1]);
}

// R5: zwei gleichnamige Schüler in derselben Klasse, nur das Geburtsdatum unterscheidet sie
{
  const g = daten();
  const zwei = 'Nachname;Vorname;Geburtsdatum;Klasse\nKaya;Elif;01.02.2007;FOS12a\nKaya;Elif;03.04.2008;FOS12a\n';
  const gv = stammdatenPruefen(g, zwei);
  gleich('R5 beide neu', gv.neu[0]?.zeilen.length, 2);
  stammdatenAnwenden(g, gv, { aufnehmen: { k1: [0, 1] } });
  const elifs = g.schueler.filter((x) => x.vorname === 'Elif');
  gleich('R5 zwei Schüler', elifs.map((x) => x.geburt).sort(), ['2007-02-01', '2008-04-03']);
  gleich('R5 erste behält alte Kennung', elifs.map((x) => x.id).sort(), ['x-fos12a-kaya-elif', 'x-fos12a-kaya-elif-2008-04-03']);
  gleich('R5 beide im Kurs', g.kurse[0].schueler.filter((id) => id.startsWith('x-fos12a-kaya')).length, 2);
  // Zweiter Import: jede Zeile findet ihren Schüler, niemand doppelt
  const gv2 = stammdatenPruefen(g, zwei);
  gleich('R5 zweiter Import Treffer', gv2.treffer.map((t) => t.schuelerId).sort(), elifs.map((x) => x.id).sort());
  gleich('R5 zweiter Import nichts neu', gv2.neu.length, 0);
  // Ein gleichnamiger Schüler war schon ohne Geburtsdatum da (alter Import): erste Zeile übernimmt ihn, zweite wird neu
  const h = daten();
  h.schueler.push({ ...s('x-fos12a-kaya-elif', 'Elif', 'Kaya'), klasse: 'FOS12a' } as any);
  h.kurse[0].schueler.push('x-fos12a-kaya-elif');
  const hv = stammdatenPruefen(h, zwei);
  gleich('R5 alter Schüler einmal getroffen', hv.treffer.map((t) => t.schuelerId), ['x-fos12a-kaya-elif']);
  gleich('R5 zweite Zeile neu', hv.neu[0]?.zeilen.map((z) => z.geburt), ['2008-04-03']);
  stammdatenAnwenden(h, hv, { aufnehmen: { k1: [0] } });
  gleich('R5 danach zwei', h.schueler.filter((x) => x.vorname === 'Elif').map((x) => x.geburt).sort(), ['2007-02-01', '2008-04-03']);
}

// Schulmails aus IServ
const m = daten();
gleich('Teile Doppelname', lokaleTeile(m.schueler[1]).includes('j.mueller-luedenscheidt'), true);
const text = 'Anna Muster <anna.muster@osz-lus.de>\n' +
  'j.luedenscheidt@osz-lus.de\n' +
  'b.beispiel@osz-lus.de; x.fremd@osz-lus.de, lehrer@example.org\n';
const rm = schulmailsEinlesen(m, text);
gleich('Mails', rm, { gefunden: 4, zugeordnet: 3, unklar: 1 });
gleich('Mail Anna (nach Name)', m.schueler[0].mailDienst, 'anna.muster@osz-lus.de');
gleich('Mail Jörg (Teil des Doppelnamens)', m.schueler[1].mailDienst, 'j.luedenscheidt@osz-lus.de');
gleich('Mail Ben', m.schueler[2].mailDienst, 'b.beispiel@osz-lus.de');
// Nur eigene Klassen
const m2 = daten();
gleich('nur Auswahl', schulmailsEinlesen(m2, 'b.beispiel@osz-lus.de', new Set(['u1'])).zugeordnet, 0);
gleich('Stand', mailStand(daten().schueler), { hinterlegt: 0, muster: 3, pruefen: 1 });


// ---------- LUSD-Export (D12, E200), erfundene Daten im Aufbau der echten Datei ----------
const LUSD_KOPF = 'Schueler_Nachname;Schueler_Vorname;Schueler_Geschlecht;Klassen_Klassenbezeichnung;Schueler_Geburtsdatum;Schueler_Eintritt_AktuelleSchule;Schueler_Freigabe_Zum;Schueler_Email;Schueler_LokalerCode';
const lusd = (zeilen: string[]) => [LUSD_KOPF, ...zeilen].join('\n');
gleich('LUSD Spalten', spaltenErkennen(LUSD_KOPF.split(';')),
  { nachname: 'Schueler_Nachname', vorname: 'Schueler_Vorname', geburt: 'Schueler_Geburtsdatum', klasse: 'Klassen_Klassenbezeichnung', geschlecht: 'Schueler_Geschlecht', mail: 'Schueler_Email', lusd: 'Schueler_LokalerCode', abgang: 'Schueler_Freigabe_Zum' });
const datei1 = lusd([
  'Muster;Anna;w;FOS 12a;03.04.2008;01.08.2025;;;Ab3dE5fG7hJ9',
  'Neu;Nora;w;FOS12a;11.11.2008;01.08.2025;;;Zz1yY2xX3wW4',
  'Weg;Willi;m;FOS12a;01.01.2008;01.08.2025;30.11.2026;;Qq9pP8oO7nN6',
  'Fremd;Fritz;m;KA25-1;02.02.2007;01.08.2025;;;Mm5lL4kK3jJ2'
]);
const dl = daten();
let vl = stammdatenPruefen(dl, datei1, undefined, '2026-12-08');
gleich('LUSD erkannt', vl.quelle, 'lusd');
gleich('LUSD Treffer über Namen', vl.treffer.map((t) => t.schuelerId), ['u1']);
gleich('LUSD neu nur eigene Klasse, Leerzeichen egal', vl.neu.map((g) => [g.kursId, g.zeilen.map((z) => z.vorname)]), [['k1', ['Nora']]]);
gleich('LUSD Abgang nicht neu', [vl.abgegangen, vl.ignoriert], [1, 1]);
let rl = stammdatenAnwenden(dl, vl, { aufnehmen: { k1: [0] } });
gleich('LUSD angewendet', [rl.neu, rl.geburt], [1, 2]);
gleich('LUSD-Code gemerkt', dl.schueler.filter((x) => x.lusd).map((x) => [x.id, x.lusd]), [['u1', 'Ab3dE5fG7hJ9'], ['l-Zz1yY2xX3wW4', 'Zz1yY2xX3wW4']]);
gleich('LUSD Neue in der Klasse', dl.kurse[0].schueler, ['u1', 'u2', 'l-Zz1yY2xX3wW4']);
// Zweiter Import der ergänzten Datei (Schuljahresbeginn): keine Doppelten, nur der Neue kommt dazu
const anzahl = dl.schueler.length;
const datei2 = lusd([
  'Muster;Anna;w;FOS12a;03.04.2008;01.08.2025;;;Ab3dE5fG7hJ9',
  'Neu-Name;Nora;w;FOS12a;11.11.2008;01.08.2025;;;Zz1yY2xX3wW4', // Name geändert, Code bleibt
  'Spät;Sami;d;FOS12a;05.05.2008;01.09.2026;;;Ss1tT2uU3vV4'
]);
vl = stammdatenPruefen(dl, datei2, undefined, '2026-12-08');
gleich('LUSD 2. Lauf: Treffer über Code', vl.treffer.map((t) => t.schuelerId), ['u1']);
gleich('LUSD 2. Lauf: Namensänderung verlangt manuelle Bestätigung', [vl.konflikte, vl.konfliktListe[0]?.grund, vl.konfliktListe[0]?.kandidaten], [1, 'identitaet', ['l-Zz1yY2xX3wW4']]);
gleich('LUSD 2. Lauf: nur der Neue', vl.neu.flatMap((g) => g.zeilen.map((z) => z.vorname)), ['Sami']);
rl = bestaetigen(dl, vl, { entscheidung: 'bestaetigen', kandidat: 'l-Zz1yY2xX3wW4', felder: ['nachname'], aufnehmen: { k1: [0] } } as any);
gleich('LUSD 2. Lauf: ein Schüler mehr', [dl.schueler.length, dl.schueler.find((x) => x.lusd === 'Zz1yY2xX3wW4')?.nachname], [anzahl + 1, 'Neu-Name']);
vl = stammdatenPruefen(dl, datei2, undefined, '2026-12-08');
stammdatenAnwenden(dl, vl, { aufnehmen: Object.fromEntries(vl.neu.map((g) => [g.kursId, g.zeilen.map((_, i) => i)])) });
gleich('LUSD 3. Lauf: unverändert', [dl.schueler.length, dl.kurse[0].schueler.length], [anzahl + 1, 4]);
// Gleicher Name, anderer Code: anderer Schüler
const zwilling = lusd(['Muster;Anna;w;FOS12a;03.04.2008;01.08.2025;;;Xx0xX0xX0xX0']);
gleich('LUSD anderer Code = anderer Schüler', stammdatenPruefen(dl, zwilling, undefined, '2026-12-08').treffer.length, 0);
// Klassenname aus LUSD, den es in L.E.O. nicht gibt, ändert die Klasse eines Bekannten nicht
const dk = daten();
dk.schueler[0].klasse = 'FOS12a';
const vk = stammdatenPruefen(dk, lusd(['Muster;Anna;w;FOS-12-A;03.04.2008;01.08.2025;;;Ab3dE5fG7hJ9']), undefined, '2026-12-08');
stammdatenAnwenden(dk, vk);
gleich('LUSD fremder Klassenname bleibt draußen', [dk.schueler[0].klasse, dk.schueler[0].lusd, dk.schueler[0].geburt], ['FOS12a', 'Ab3dE5fG7hJ9', '2008-04-03']);
// Zeilen aus .xlsx (blattZeilen) gehen genauso
gleich('LUSD aus Zeilen', stammdatenPruefen(daten(), [{ Schueler_Nachname: 'Muster', Schueler_Vorname: 'Anna', Klassen_Klassenbezeichnung: 'FOS12a', Schueler_LokalerCode: 'Ab3dE5fG7hJ9', Schueler_Geburtsdatum: '03.04.2008' }]).treffer.length, 1);

console.log(`Schülerimport: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
