// Prüft Modul 1 Nachschreiben: Fälle aus Notenbuch und Fehlzeiten (E104), Hinweise bei Statusänderung (F10),
// Termine, Mail-Platzhalter und Adressmuster (E105, E106), Fristen und Quote (F11).
// Aufruf: npm test
import { nachschreibLage, terminSicht, fallSchluessel, adressVorschlag, schulAdresse, fuellen, mailLink, fristAbgelaufen, quotenStufe, mailWerte, MAIL_STANDARD, vorlagenVon, mailFuer, terminStand, fristBis, VORLAGEN_STANDARD, dochAnwesend, dochNichtAnwesend, NACHSCHREIB_BEGINN, NACHSCHREIB_RAUM } from '../src/lib/nachschreiben.ts';
import { zellWert, rechne } from '../src/lib/rechnen.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

const schueler = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => ({ id, vorname: 'V' + id, nachname: 'N' + id, geburt: '', geschlecht: 'w' as const, mailDienst: '' }));
const kurs: any = {
  id: 'k', name: 'K', fach: 'Englisch', klasse: '2FOS', raum: '2.14', profil: 'FOS', schueler: schueler.map((s) => s.id),
  leistungen: [
    { id: 'k1', name: 'Klausur 1', gruppe: 'klausuren', art: 'Klausur', gewicht: 1, datum: '2026-10-08' },
    { id: 't1', name: 'Test 1', gruppe: 'sl', art: 'Test', gewicht: 1, datum: '2026-10-08' }
  ],
  gewichte: { klausuren: 0.5, sonstige: 0.5, mitarbeit: 0.5, sl: 0.5 },
  zellen: {
    'k1:a': { status: 'E' },
    'k1:b': { status: 'offen' },
    'k1:c': { status: 'UE' },
    'k1:d': { wert: 9 },
    // e: leer, Fehlzeit offen → Fall aus den Fehlzeiten
    // f: leer, Fehlzeit UE → Hinweis
    'k1:g': { status: 'offen' }
  },
  endnoten: {}, stundenGehalten: 40, lernstoff: {}, uebergang: null, sitzplan: { vorlage: 'reihen', spalten: 1, reihen: 1, tische: [true], belegung: {} }
};
const fz = (sid: string, status: string, quelle?: string) => ({ id: sid + status, kursId: 'k', schuelerId: sid, datum: '2026-10-08', stunden: 2, status, quelle });
const d: any = {
  version: 1, schueler, kurse: [kurs], mitarbeit: [], verspaetungen: [], notizen: [], stundenplan: [], einstellungen: {},
  fehlzeiten: [fz('d', 'UE'), fz('e', 'offen'), fz('f', 'UE'), fz('g', 'offen'), fz('g', 'E', 'untis'), fz('a', 'E')],
  nachschreiben: [{ id: 't', datum: '2026-11-24', beginn: '14:00', raum: '2.14', faelle: [fallSchluessel('k', 'k1', 'a'), fallSchluessel('k', 'k1', 'd'), fallSchluessel('k', 'k1', 'c')], vorbereitet: false, gedruckt: false, mails: { [fallSchluessel('k', 'k1', 'a')]: '2026-11-20' } }]
};

// ---------- Fälle (E104) ----------
const lage = nachschreibLage(d);
gleich('Fälle: E, offen, aus Fehlzeit, offen (g)', lage.faelle.map((f) => `${f.schueler.id}:${f.status}:${f.quelle}`), ['a:E:notenbuch', 'b:offen:notenbuch', 'e:offen:fehlzeit', 'g:offen:notenbuch']);
gleich('UE nie auf der Liste', lage.faelle.some((f) => f.schueler.id === 'c' || f.schueler.id === 'f'), false);
gleich('nur Klausuren, keine Tests', lage.faelle.every((f) => f.leistung.id === 'k1'), true);
gleich('a hat Termin, Rest ohne', lage.ohneTermin.map((f) => f.schueler.id), ['b', 'e', 'g']);

// ---------- Hinweise (F10) ----------
const h = Object.fromEntries(lage.hinweise.map((x) => [x.schueler.id, x]));
gleich('Note eingetragen, später UE: nur Hinweis', [!!h.d, h.d?.setzen], [true, undefined]);
gleich('leer + UE: UE übernehmen', h.f?.setzen, 'UE');
gleich('offen im Notenbuch, WebUntis E: E übernehmen', h.g?.setzen, 'E');
gleich('keine weiteren Hinweise', Object.keys(h).sort(), ['d', 'f', 'g']);

// ---------- Termin ----------
const t = terminSicht(d, d.nachschreiben[0]);
gleich('Termin: Stände', t.eintraege.map((e) => `${e.schueler.id}:${e.stand}`), ['a:offen', 'd:erledigt', 'c:entfaellt']);
gleich('Termin nicht erledigt, solange a offen', t.erledigt, false);
gleich('Mails/Noten gezählt', [t.mailsFertig, t.notenFertig], [1, 1]);
gleich('gelöschte Klausur fällt raus', terminSicht(d, { ...d.nachschreiben[0], faelle: ['k|weg|a'] }).eintraege.length, 0);

// ---------- Rechnen: offen wie E ----------
gleich('offen zählt nicht', zellWert('FOS', { status: 'offen' }), null);
gleich('offen in nachschreiben', rechne(kurs, 'b').nachschreiben, ['Klausur 1']);

// ---------- Mail (E105) ----------
const w = mailWerte(d.nachschreiben[0], kurs, kurs.leistungen[0], schueler[0]);
const text = fuellen(MAIL_STANDARD.text, w);
gleich('Platzhalter eingesetzt', [text.includes('Hallo Va,'), text.includes('14:00 Uhr in Raum 2.14'), /\{\w+\}/.test(text)], [true, true, false]);
gleich('unbekannter Platzhalter bleibt', fuellen('{x} {vorname}', { vorname: 'A' }), '{x} A');
gleich('mailto', mailLink('a.b@osz-lus.de', 'Ü & Co', 'Zeile 1\nZeile 2'), 'mailto:a.b@osz-lus.de?subject=%C3%9C%20%26%20Co&body=Zeile%201%0AZeile%202');

// ---------- Vorlagen und Entwürfe (E117) ----------
gleich('Status je Eintrag: a E aus Notenbuch', t.eintraege.find((e) => e.schueler.id === 'a')?.status, 'E');
gleich('Frist FOS 3 Tage', fristBis('FOS', '2026-10-08'), '2026-10-11');
gleich('Frist Berufsschule 14 Tage', fristBis('OSZ', '2026-10-08'), '2026-10-22');
gleich('leere Platzhalter ohne Leerzeilen', fuellen('A\n\n{nta}\n\n{hinweis}\n\nB', { nta: '', hinweis: '' }), 'A\n\nB');
const vs = vorlagenVon({});
gleich('zwei eingebaute Vorlagen', vs.map((v) => v.id), ['std-e', 'std-offen']);
gleich('alte Einzelvorlage überschreibt E', vorlagenVon({ nachschreibMail: { betreff: 'X', text: 'Y' } })[0].betreff, 'X');
gleich('eigene Vorlage hinten, Überschreibung ersetzt', vorlagenVon({ nachschreibVorlagen: [{ id: 'std-offen', name: 'o', betreff: 'O', text: '' }, { id: 'v1', name: 'Eigene', betreff: 'E', text: '' }] }).map((v) => `${v.id}:${v.betreff}:${v.geaendert}`), ['std-e:Nachschreibetermin {klausur} {fach}:false', 'std-offen:O:true', 'v1:E:false']);
const tt: any = { ...d.nachschreiben[0], hinweis: 'Taschenrechner mitbringen.' };
const ka = fallSchluessel('k', 'k1', 'a');
const m1 = mailFuer(tt, kurs, kurs.leistungen[0], schueler[0], 'offen', vs, ka);
gleich('offen nimmt Offen-Vorlage mit Frist und Hinweis', [m1.vorlage.id, m1.text.includes('bis Sonntag, 11. Oktober'), m1.text.includes('Taschenrechner'), m1.angepasst], ['std-offen', true, true, false]);
gleich('E nimmt E-Vorlage', mailFuer(tt, kurs, kurs.leistungen[0], schueler[0], 'E', vs, ka).vorlage.id, 'std-e');
const ta: any = { ...tt, entwuerfe: { [ka]: { vorlage: 'std-e', text: 'Eigener Text', stand: terminStand(tt) } } };
const m2 = mailFuer(ta, kurs, kurs.leistungen[0], schueler[0], 'offen', vs, ka);
gleich('angepasster Text gewinnt, Betreff aus gewählter Vorlage', [m2.text, m2.betreff, m2.angepasst, m2.veraltet], ['Eigener Text', 'Nachschreibetermin Klausur 1 Englisch', true, false]);
gleich('Termin verschoben: Entwurf veraltet', mailFuer({ ...ta, raum: '1.01' }, kurs, kurs.leistungen[0], schueler[0], 'offen', vs, ka).veraltet, true);
gleich('NTA-Satz', mailWerte(tt, kurs, kurs.leistungen[0], { ...schueler[0], nta: 'Zeitverlängerung 25 %' }).nta, 'Dein Nachteilsausgleich (Zeitverlängerung 25 %) gilt auch beim Nachschreiben.');
gleich('Standardvorlagen ohne unbekannte Platzhalter', VORLAGEN_STANDARD.every((v) => !/\{\w+\}/.test(fuellen(v.text, mailWerte(tt, kurs, kurs.leistungen[0], schueler[0])))), true);

// ---------- Doch anwesend, Voreinstellungen, Texte (E223) ----------
{
  const k2: any = JSON.parse(JSON.stringify(kurs));
  const d2: any = { ...d, kurse: [k2], nachschreiben: [] };
  const alt = dochAnwesend(k2, 'k1', 'e'); // e: Zelle leer, Fehlzeit offen
  gleich('anwesend: e kein Fall mehr', nachschreibLage(d2).faelle.some((f) => f.schueler.id === 'e'), false);
  gleich('anwesend: e in Liste doch anwesend', nachschreibLage(d2).anwesend.map((a) => a.schueler.id), ['e']);
  gleich('anwesend: alte Zelle leer', alt, undefined);
  dochAnwesend(k2, 'k1', 'b'); // b: offen im Notenbuch
  gleich('anwesend: Status offen fällt weg', k2.zellen['k1:b'], { anwesend: true });
  gleich('anwesend: b ohne Fehlzeit nicht in Liste', nachschreibLage(d2).anwesend.map((a) => a.schueler.id), ['e']);
  k2.zellen['k1:e'].wert = 10;
  gleich('Note eingetragen: aus der Liste', nachschreibLage(d2).anwesend.length, 0);
  delete k2.zellen['k1:e'].wert;
  dochNichtAnwesend(k2, 'k1', 'e');
  gleich('zurückgenommen: Fall wieder da, Zelle weg', [nachschreibLage(d2).faelle.some((f) => f.schueler.id === 'e'), 'k1:e' in k2.zellen], [true, false]);
  gleich('Voreinstellung 15:30, Raum 2002', [NACHSCHREIB_BEGINN, NACHSCHREIB_RAUM], ['15:30', '2002']);
  gleich('offen-Text nennt ungenügend', VORLAGEN_STANDARD[1].text.includes('„ungenügend“'), true);
  gleich('{zusatz} und alter Name {hinweis}', [fuellen('{zusatz}|{hinweis}', mailWerte(tt, kurs, kurs.leistungen[0], schueler[0]))], ['Taschenrechner mitbringen.|Taschenrechner mitbringen.']);
}

// ---------- Adressmuster (E106) ----------
gleich('einfach', adressVorschlag('Max', 'Mustermann'), { adresse: 'm.mustermann@osz-lus.de', pruefen: [] });
gleich('Umlaut', adressVorschlag('Jörg', 'Müller'), { adresse: 'j.mueller@osz-lus.de', pruefen: [] });
gleich('ß', adressVorschlag('Lea', 'Strauß'), { adresse: 'l.strauss@osz-lus.de', pruefen: [] });
gleich('Doppelname mit Leerzeichen (IServ: Punkt)', adressVorschlag('Ana', 'García López'), { adresse: 'a.garcia.lopez@osz-lus.de', pruefen: [] });
gleich('IServ-Beispiel 1', adressVorschlag('Leticia Lucía', 'López y Baldeón').adresse, 'l.lopez.y.baldeon@osz-lus.de');
gleich('IServ-Beispiel 2', adressVorschlag('Anna Sophia', 'Mildenberg Rivera').adresse, 'a.mildenberg.rivera@osz-lus.de');
gleich('IServ-Beispiel 3', adressVorschlag('Sarah', 'Mena Schneider').adresse, 's.mena.schneider@osz-lus.de');
gleich('Bindestrich', adressVorschlag('Tom', 'Schulz-Brandt'), { adresse: 't.schulz-brandt@osz-lus.de', pruefen: ['Bindestrich'] });
gleich('Umlaut am Vornamen', adressVorschlag('Ömer', 'Kaya'), { adresse: 'o.kaya@osz-lus.de', pruefen: [] });
const zwei = [
  { id: '1', vorname: 'Max', nachname: 'Meier', mailDienst: '' },
  { id: '2', vorname: 'Mia', nachname: 'Meier', mailDienst: '' },
  { id: '3', vorname: 'Ole', nachname: 'Berg', mailDienst: 'o.berg2@osz-lus.de' }
] as any[];
gleich('Namensgleichheit markiert', schulAdresse(zwei[0], zwei).pruefen, ['Namensgleichheit']);
gleich('hinterlegt gewinnt', schulAdresse(zwei[2], zwei), { adresse: 'o.berg2@osz-lus.de', vorschlag: false, pruefen: [] });

// ---------- Frist und Quote (F11) ----------
gleich('FOS 3 Tage', [fristAbgelaufen('FOS', '2026-11-16', '2026-11-19'), fristAbgelaufen('FOS', '2026-11-16', '2026-11-20')], [false, true]);
gleich('Berufsschule 14 Tage', [fristAbgelaufen('OSZ', '2026-11-01', '2026-11-15'), fristAbgelaufen('OSZ', '2026-11-01', '2026-11-16')], [false, true]);
gleich('Quote', [quotenStufe(0.1), quotenStufe(0.2), quotenStufe(0.3), quotenStufe(0.31)], ['', 'mittel', 'mittel', 'hoch']);

console.log(`Nachschreiben: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
