// QA 2A DeepSeek: ID-Regression fuer holen, geprueftUebernehmen und direkte Uebernahme.
// Aufruf: TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2a-tests/id-regression.mts
import {
  erzeugeSchule, HALBJAHRE, standardWelt, machSitzung, schuelerZeilen, eigeneRosterIds,
  personenInKlasse, berichtCsv, erzeugeBuch, geburtsText, uhr, uhrEin, uhrAus,
  type Welt
} from './welt.mts';
import { pruefer, enthaeltPersonendaten, formFehler } from './pruefung.mts';
import { holen } from '../../../app/src/lib/untisimport/abruf.ts';
import { uebernehmen } from '../../../app/src/lib/untisimport/zusammenfuehren.ts';
import { datencheck, geprueftUebernehmen, Pruefstopp } from '../../../app/src/lib/untisimport/datencheck.ts';
import { beispielDaten } from '../../../app/src/lib/beispiel.ts';

const opt = { beispielEntfernen: true, benutzer: 'lehrkraft', schule: 'testschule' };
const p = pruefer('ID-Regression');
const schule = erzeugeSchule();
const hj = HALBJAHRE[2];
const weltBasis = standardWelt(schule, 2, { anzahlBuch: 40 });
const eigeneIds = eigeneRosterIds(schule, hj);
const allePersonen = schule.personen;
const personendaten = allePersonen.map((x) => ({ vorname: x.vorname, nachname: x.nachname, geburt: x.geburt }));

function tiefFrieren<T>(x: T): T {
  if (x && typeof x === 'object' && !Object.isFrozen(x)) {
    Object.freeze(x);
    for (const v of Object.values(x as any)) tiefFrieren(v);
  }
  return x;
}

function ausgangD(): any {
  const d: any = beispielDaten(new Date('2026-11-25T12:00:00+01:00'));
  d.einstellungen.untis = {
    schule: 'testschule', benutzer: 'lehrkraft', kuerzel: 'Prf', abgerufen: '2026-11-20T10:15:00.000Z',
    vollAbgerufen: '2026-11-20T10:15:00.000Z', halbjahrVon: '2026-08-24', halbjahrBis: '2027-01-29', ausfaelle: []
  };
  d.notizen.push({ id: 'lokal-n1', schuelerId: 's0', datum: '2026-11-19', text: 'Eigene Notiz bleibt.' });
  d.fehlzeiten.push({ id: 'lokal-f1', kursId: 'k-fos', schuelerId: 's0', datum: '2026-11-18', stunden: 2, status: 'offen' });
  return d;
}

function pruefeAbwurf(nameId: string, name: string, fn: () => any, vorherJson: string, d: any, zusatz = '') {
  let e: unknown;
  try { fn(); } catch (fehler) { e = fehler; }
  const text = formFehler(e);
  const geworfen = e !== undefined;
  const idFehler = /Schüler-ID/.test(text);
  const daten = enthaeltPersonendaten(text, personendaten, eigeneIds);
  p.wahr(nameId, name + ' wirft und nennt die Schüler-ID', geworfen && idFehler, text.slice(0, 180));
  p.gleich(nameId, name + ' Meldung ohne Personendaten' + zusatz, daten, []);
  p.gleich(nameId, name + ' Ausgangsstand unverändert', JSON.stringify(d) === vorherJson, true);
}

uhrEin();
try {
  uhr('2026-11-25T13:00:00+01:00');

  // ---------- gueltiger Abruf, Zahlen und Text-IDs, Namensgleichheit, Wiederholung ----------
  const pValid = await holen(machSitzung(weltBasis).sitzung as any, () => {}, {});
  const idsValid = pValid.schueler.map((s) => s.untisId).sort((a, b) => a - b);
  p.gleich('ID-01', 'Gültiger Abruf liefert genau die eigene Klassenliste', idsValid, eigeneIds);
  p.gleich('ID-01', 'Gültiger Abruf liefert erwartete Kurszahl', pValid.kurse.map((k) => `${k.klasseId}-${k.fachId}`).sort(), ['11-10', '11-11', '12-10', '12-11', '16-10', '16-11', '17-10', '17-11'].sort());
  p.wahr('ID-01', 'Alle gelieferten IDs sind positive ganze Zahlen', pValid.schueler.every((s) => typeof s.untisId === 'number' && Number.isSafeInteger(s.untisId) && s.untisId > 0));
  const textZeilen = schuelerZeilen(schule).map((s) => ({ ...s, id: String(s.id) }));
  const pText = await holen(machSitzung({ ...weltBasis, schueler: textZeilen }).sitzung as any, () => {}, {});
  p.gleich('ID-01', 'Reine dezimale Text-IDs werden als Zahlen übernommen', pText.schueler.map((s) => s.untisId).sort((a, b) => a - b), eigeneIds);
  const gemischt = schuelerZeilen(schule).map((s, i) => i % 3 === 0 ? { ...s, id: String(s.id) } : s);
  const pGemischt = await holen(machSitzung({ ...weltBasis, schueler: gemischt }).sitzung as any, () => {}, {});
  p.gleich('ID-01', 'Gemischte Zahlen- und Text-IDs ohne Dublette liefern denselben Bestand', pGemischt.schueler.map((s) => s.untisId).sort((a, b) => a - b), eigeneIds);
  const eigen = eigeneIds.map((id) => schule.personen.find((x) => x.id === id)!);
  const namensPaar = eigen.find((a) => eigen.some((b) => b.id !== a.id && b.vorname === a.vorname && b.nachname === a.nachname));
  p.wahr('ID-01', 'Gleiche Namen bei verschiedenen IDs bleiben getrennt', !!namensPaar && pValid.schueler.filter((s) => s.vorname === namensPaar.vorname && s.nachname === namensPaar.nachname).length >= 2, namensPaar ? namensPaar.vorname + ' ' + namensPaar.nachname : 'kein Paar');
  const pWiederholt = await holen(machSitzung(weltBasis).sitzung as any, () => {}, {});
  p.gleich('ID-01', 'Wiederholter Abruf liefert gleiche Personen, Kurse und Fehlzeiten', [
    pWiederholt.schueler.map((s) => s.untisId).sort((a, b) => a - b),
    pWiederholt.kurse.map((k) => `${k.klasseId}-${k.fachId}`).sort(),
    pWiederholt.fehlzeiten.length
  ], [idsValid, pValid.kurse.map((k) => `${k.klasseId}-${k.fachId}`).sort(), pValid.fehlzeiten.length]);

  // ---------- ungueltige IDs in getStudents: holen muss vor jedem Index stoppen ----------
  const zeilen0 = schuelerZeilen(schule);
  const zielIdx = zeilen0.findIndex((r) => eigeneIds.includes(Number(r.id)));
  const quellIdx = zeilen0.findIndex((r, i) => i !== zielIdx && eigeneIds.includes(Number(r.id)));
  const zielId = Number(zeilen0[zielIdx].id);
  const quellId = Number(zeilen0[quellIdx].id);
  const ungueltig: [string, any][] = [
    ['fehlt', undefined], ['leer', ''], ['null', null], ['null_nummer', 0], ['negativ', -1],
    ['kommazahl', 1.5], ['unsicher', 2 ** 53], ['leerzeichen', ' 10001 '], ['fuehrende_null', '0501'],
    ['exponent', '1e3'], ['boolean', true], ['liste', []], ['NaN', Number.NaN]
  ];
  for (const [name, wert] of ungueltig) {
    const rows = structuredClone(zeilen0);
    if (wert === undefined) Reflect.deleteProperty(rows[zielIdx], 'id');
    else rows[zielIdx].id = wert;
    let e: unknown;
    try { await holen(machSitzung({ ...weltBasis, schueler: rows }).sitzung as any, () => {}, {}); } catch (fehler) { e = fehler; }
    const text = formFehler(e);
    const passt = (name === 'fehlt' || name === 'leer' || name === 'null' || name === 'null_nummer' || name === 'negativ' || name === 'kommazahl' || name === 'unsicher' || name === 'boolean')
      ? /fehlt oder ist ungültig/.test(text)
      : name === 'NaN' || name === 'liste' ? /fehlt oder ist ungültig/.test(text) : /fehlt oder ist ungültig/.test(text);
    p.wahr('ID-02', `Abruf stoppt bei ungültiger ID (${name})`, e instanceof Error && passt, text.slice(0, 160));
    p.gleich('ID-02', `Abruf-Meldung ohne Personendaten (${name})`, enthaeltPersonendaten(text, personendaten, [zielId, quellId]), []);
    if (name === 'fehlt') p.wahr('ID-02', 'Meldung ist verständlich und nennt Schülerliste', /Abgleich gestoppt.*Schüler-ID.*Schülerliste prüfen/.test(text), text);
  }
  // Reihenfolge der getStudents-Zeilen mit ungueltiger ID
  for (const position of ['zuerst', 'mitte', 'zuletzt']) {
    const rows = structuredClone(zeilen0);
    const idx = zielIdx;
    const [r] = rows.splice(idx, 1);
    Reflect.deleteProperty(r, 'id');
    const pos = position === 'zuerst' ? 0 : position === 'mitte' ? Math.floor(rows.length / 2) : rows.length;
    rows.splice(pos, 0, r);
    let e: unknown;
    try { await holen(machSitzung({ ...weltBasis, schueler: rows }).sitzung as any, () => {}, {}); } catch (fehler) { e = fehler; }
    p.wahr('ID-02', `Abruf stoppt bei fehlender ID in Zeile ${position}`, e instanceof Error && /Schüler-ID/.test(formFehler(e)), formFehler(e).slice(0, 140));
  }
  // Zeile einer fremden Klasse mit ungueltiger ID
  const fremdIdx = zeilen0.findIndex((r) => !eigeneIds.includes(Number(r.id)));
  const fremdId = Number(zeilen0[fremdIdx].id);
  const fremdRows = structuredClone(zeilen0);
  Reflect.deleteProperty(fremdRows[fremdIdx], 'id');
  let fremdFehler = '';
  let fremdErfolg = false;
  try {
    const pf = await holen(machSitzung({ ...weltBasis, schueler: fremdRows }).sitzung as any, () => {}, {});
    fremdErfolg = pf.schueler.length === eigeneIds.length;
  } catch (e) { fremdFehler = formFehler(e); }
  p.wahr('ID-07', 'Ungültige ID einer fremden Klasse sperrt den eigenen Import nicht', fremdErfolg, fremdFehler || 'Import lief durch');
  // ungueltige ID im Klassenbericht einer eigenen Klasse
  for (const [fall, extra] of [
    ['doppelt', [berichtCsv(schule, 11, 2).split('\n')[1]]],
    ['leer', [`\tFremd\tName\tBFS 26-1\t01.01.2008\t`]]
  ] as [string, string[]][]) {
    const wBericht: Welt = {
      ...weltBasis,
      bericht: (id) => id === 11 ? berichtCsv(schule, 11, 2, { extra }) : berichtCsv(schule, id, 2)
    };
    let text = '';
    let paket: any;
    try { paket = await holen(machSitzung(wBericht).sitzung as any, () => {}, {}); } catch (e) { text = formFehler(e); }
    const berichtEnthalten = !!paket && paket.stammdaten.some((t: string) => t.includes('BFS 26-1'));
    p.wahr('ID-06', `Ungültige oder doppelte ID im Klassenbericht wird nicht still verworfen (${fall})`, !!text || berichtEnthalten, text || `kein Fehler, Bericht=${berichtEnthalten}`);
  }

  // ---------- doppelte IDs in getStudents (Zahl/Text, Reihenfolge) ----------
  const dupFaelle: [string, (rows: any[]) => any[]][] = [
    ['Zahl doppelt', (rows) => { rows[zielIdx].id = quellId; return rows; }],
    ['Text doppelt', (rows) => { rows[zielIdx].id = String(quellId); return rows; }],
    ['Zahl und Text doppelt', (rows) => { rows[quellIdx].id = String(zielId); rows[zielIdx].id = zielId; return rows; }],
    ['beide Text doppelt', (rows) => { rows[quellIdx].id = String(zielId); rows[zielIdx].id = String(zielId); return rows; }],
    ['Reihenfolge umgedreht', (rows) => { rows[zielIdx].id = quellId; return rows.reverse(); }]
  ];
  for (const [name, mut] of dupFaelle) {
    const rows = mut(structuredClone(zeilen0));
    let e: unknown;
    try { await holen(machSitzung({ ...weltBasis, schueler: rows }).sitzung as any, () => {}, {}); } catch (fehler) { e = fehler; }
    const text = formFehler(e);
    p.wahr('ID-03', `Abruf stoppt bei doppelter ID (${name})`, e instanceof Error && /mehrfach/.test(text), text.slice(0, 160));
    p.gleich('ID-03', `Dubletten-Meldung ohne Personendaten (${name})`, enthaeltPersonendaten(text, personendaten, [zielId, quellId]), []);
  }

  // ---------- kollidierende Schluessel duerfen nicht falsch zuordnen ----------
  {
    const klasseId = 11;
    const rooster = personenInKlasse(schule, klasseId, 2).slice(0, 2);
    const rows = structuredClone(zeilen0);
    for (const r of rows) if (rooster.some((x) => x.id === Number(r.id))) r.key = 'K1';
    const erste = weltBasis.plan.find((s) => s.klasseId === klasseId && !s.code)!;
    const wKoll: Welt = { ...weltBasis, schueler: rows, buch: [{ studentId: 'K1', datum: erste.datum, beginn: erste.beginn, art: 'offen' }] };
    const pk = await holen(machSitzung(wKoll).sitzung as any, () => {}, {});
    const falsch = pk.fehlzeiten.filter((f) => rooster.some((r) => r.id === f.untisId));
    p.gleich('ID-08', 'Kollidierender Schlüssel ordnet keine Fehlzeit einer der beiden Personen zu', [falsch.length, pk.unklar >= 1], [0, true]);
  }

  // ---------- geprueftUebernehmen: Abbruch ohne Schreibzugriff, Automatik und Dialog ----------
  const dStart = ausgangD();
  const vorStart = JSON.stringify(dStart);
  const badP = structuredClone(pValid);
  Reflect.deleteProperty(badP.schueler[0], 'untisId');
  let eAuto: unknown;
  try { geprueftUebernehmen(dStart, badP as any, opt); } catch (fehler) { eAuto = fehler; }
  p.gleich('ID-04', 'Automatische Übernahme stoppt bei fehlender ID ohne Änderung', [
    eAuto instanceof Error, /Schüler-ID/.test(formFehler(eAuto)), JSON.stringify(dStart) === vorStart
  ], [true, true, true]);

  // Ausgangsstand mit bestaetigtem Import fuer Dialog mit Warnung
  const dVal = ausgangD();
  geprueftUebernehmen(dVal, pValid as any, opt);
  const vorDialog = JSON.stringify(dVal);
  const badDialog = structuredClone(pValid);
  Reflect.deleteProperty(badDialog.schueler[0], 'untisId');
  badDialog.fehlzeiten = [];
  const dialoge: string[] = [];
  let eDialog: unknown;
  try { geprueftUebernehmen(dVal, badDialog as any, opt, (text) => { dialoge.push(text); return true; }); } catch (fehler) { eDialog = fehler; }
  p.wahr('ID-05', 'Manueller Bestätigungsdialog wird gefragt, wenn eine Warnung vorliegt', dialoge.length === 1, 'Dialoge=' + dialoge.length);
  p.wahr('ID-05', 'Zustimmung im Dialog umgeht die ID-Prüfung nicht', eDialog instanceof Error && /Schüler-ID/.test(formFehler(eDialog)), formFehler(eDialog).slice(0, 180));
  p.gleich('ID-05', 'Dialogtext ohne Personendaten', enthaeltPersonendaten(dialoge[0] ?? '', personendaten, eigeneIds), []);
  p.gleich('ID-05', 'Zustimmung im Dialog ändert den Bestand nicht', JSON.stringify(dVal) === vorDialog, true);

  // ---------- direkte Uebernahme: Bestand mit Noten, Notizen, Geburtstagen, Kursen, Fehlzeiten, Zeitstempeln und Beispielklassen ----------
  const dDirect = ausgangD();
  const vorDirect = JSON.stringify(dDirect);
  const beispielKurse = dDirect.kurse.filter((k: any) => k.id === 'k-fos' || k.id === 'k-osz').length;
  p.wahr('ID-04', 'Ausgangsstand enthält Beispielklassen, Noten, Notizen, Geburtstage, Fehlzeiten und Zeitstempel', [
    beispielKurse === 2, dDirect.notizen.length > 0, dDirect.fehlzeiten.length > 0,
    dDirect.schueler.some((s: any) => !!s.geburt), Object.keys(dDirect.kurse[0].zellen).length > 0,
    typeof dDirect.einstellungen.untis?.abgerufen === 'string'
  ].every(Boolean));
  const packetFaelle: [string, (pkt: any, d: any) => void][] = [
    ['fehlend', (pkt) => { Reflect.deleteProperty(pkt.schueler[0], 'untisId'); }],
    ['leer', (pkt) => { pkt.schueler[0].untisId = ''; }],
    ['negativ', (pkt) => { pkt.schueler[0].untisId = -7; }],
    ['null', (pkt) => { pkt.schueler[0].untisId = 0; }],
    ['unsicher', (pkt) => { pkt.schueler[0].untisId = 2 ** 53; }],
    ['kommazahl', (pkt) => { pkt.schueler[0].untisId = 42.25; }],
    ['text_statt_zahl', (pkt) => { pkt.schueler[0].untisId = String(pkt.schueler[0].untisId); }],
    ['doppelt', (pkt) => { pkt.schueler[1].untisId = pkt.schueler[0].untisId; }],
    ['doppelt_text', (pkt) => { pkt.schueler[1].untisId = String(pkt.schueler[0].untisId); }],
    ['lokal_doppelt', (_pkt, d) => { for (const id of ['lokal-a', 'lokal-b']) d.schueler.push({ ...d.schueler[0], id, untisId: 99991 }); }]
  ];
  for (const [name, mut] of packetFaelle) {
    const d = structuredClone(dDirect);
    const pkt = structuredClone(pValid);
    mut(pkt, d);
    const vor = JSON.stringify(d);
    let e: unknown;
    try { uebernehmen(d, pkt as any, opt); } catch (fehler) { e = fehler; }
    const text = formFehler(e);
    p.wahr('ID-04', `Direkte Übernahme stoppt (${name})`, e instanceof Error && /Schüler-ID/.test(text), text.slice(0, 160));
    p.gleich('ID-04', `Direkte Übernahme ohne Personendaten (${name})`, enthaeltPersonendaten(text, personendaten, []), []);
    p.gleich('ID-04', `Direkte Übernahme lässt den gesamten Ausgangsstand unverändert (${name})`, JSON.stringify(d) === vor, true);
    if (name === 'fehlend' || name === 'doppelt' || name === 'lokal_doppelt') {
      p.gleich('ID-04', `Beispielklassen und Gegenstände unverändert (${name})`, [
        d.kurse.filter((k: any) => k.id === 'k-fos' || k.id === 'k-osz').length,
        d.notizen.length, d.fehlzeiten.length, JSON.stringify(d.einstellungen.untis)
      ], [beispielKurse, dDirect.notizen.length, dDirect.fehlzeiten.length, JSON.stringify(dDirect.einstellungen.untis)]);
    }
  }
  // dieselben Faelle ueber die gepruefte Automatik
  for (const [name, mut] of packetFaelle) {
    const d = ausgangD();
    const pkt = structuredClone(pValid);
    mut(pkt, d);
    const vor = JSON.stringify(d);
    let e: unknown;
    try { geprueftUebernehmen(d, pkt as any, opt); } catch (fehler) { e = fehler; }
    const text = formFehler(e);
    p.wahr('ID-04', `Geprüfte Übernahme stoppt (${name})`, e instanceof Error && /Schüler-ID/.test(text), text.slice(0, 160));
    p.gleich('ID-04', `Geprüfte Übernahme lässt den Ausgangsstand unverändert (${name})`, JSON.stringify(d) === vor, true);
  }
  // tief gefrorener Bestand: kein Schreibversuch vor der Pruefung
  for (const name of ['fehlend', 'doppelt', 'lokal_doppelt']) {
    const roh = structuredClone(dDirect);
    if (name === 'lokal_doppelt') for (const id of ['lokal-a', 'lokal-b']) roh.schueler.push({ ...roh.schueler[0], id, untisId: 99991 });
    const d = tiefFrieren(roh);
    const pkt = structuredClone(pValid);
    if (name === 'fehlend') Reflect.deleteProperty(pkt.schueler[0], 'untisId');
    if (name === 'doppelt') pkt.schueler[1].untisId = pkt.schueler[0].untisId;
    let text = '';
    try { uebernehmen(d, pkt as any, opt); } catch (e) { text = formFehler(e); }
    p.wahr('ID-04', `Kein Schreibversuch auf eingefrorenem Bestand (${name})`, /Schüler-ID/.test(text), text.slice(0, 160));
  }
  // lokale ID bereits belegt
  {
    const d = structuredClone(dDirect);
    const id = pValid.schueler[0].untisId;
    d.schueler.push({ id: `u${id}`, vorname: 'Lokal', nachname: 'Alt', geschlecht: 'w', geburt: '', mailDienst: '' });
    const vor = JSON.stringify(d);
    let text = '';
    try { uebernehmen(d, structuredClone(pValid) as any, opt); } catch (e) { text = formFehler(e); }
    p.wahr('ID-04', 'Bereits belegte lokale Kennung u' + id + ' stoppt die direkte Übernahme', /lokale Schüler-ID|Schüler-ID/.test(text), text.slice(0, 160));
    p.gleich('ID-04', 'Belegte lokale Kennung lässt den Ausgangsstand unverändert', JSON.stringify(d) === vor, true);
  }
  // gleiche Person mit gleicher lokaler Kennung darf weiterlaufen
  {
    const d = structuredClone(dDirect);
    const id = pValid.schueler[0].untisId;
    d.schueler.push({ id: `u${id}`, vorname: 'Alt', nachname: 'Name', geschlecht: 'w', geburt: '', mailDienst: '', untisId: id });
    let text = '';
    try { uebernehmen(d, structuredClone(pValid) as any, opt); } catch (e) { text = formFehler(e); }
    const personen = d.schueler.filter((s: any) => s.untisId === id);
    p.gleich('ID-04', 'Bereits vorhandene Person mit gleicher Kennung blockiert nicht und bleibt einfach', [text, personen.length], ['', 1]);
  }
  // Reihenfolge der Paketzeilen
  for (const richtung of ['invalid-zuerst', 'invalid-zuletzt']) {
    const d = structuredClone(dDirect);
    const vor = JSON.stringify(d);
    const pkt = structuredClone(pValid);
    pkt.schueler[1].untisId = pkt.schueler[0].untisId;
    if (richtung === 'invalid-zuerst') pkt.schueler.reverse();
    const kopie = pkt.schueler.map((x: any) => ({ ...x }));
    if (richtung === 'invalid-zuletzt') pkt.schueler = [...kopie.slice(1), kopie[0]];
    let text = '';
    try { uebernehmen(d, pkt as any, opt); } catch (e) { text = formFehler(e); }
    p.wahr('ID-03', `Reihenfolge der Paketzeilen ändert den Stopp nicht (${richtung})`, /Schüler-ID/.test(text), text.slice(0, 160));
    p.gleich('ID-03', `Reihenfolge lässt den Bestand unverändert (${richtung})`, JSON.stringify(d) === vor, true);
  }

  // ---------- erfolgreicher Wiederanlauf und Wiederholung mit lokalem Bestand ----------
  {
    const d = ausgangD();
    const vor = JSON.stringify(d);
    let fehler = '';
    try { await holen(machSitzung({ ...weltBasis, schueler: (() => { const r = structuredClone(zeilen0); Reflect.deleteProperty(r[zielIdx], 'id'); return r; })() }).sitzung as any, () => {}, {}); }
    catch (e) { fehler = formFehler(e); }
    const standNachFehler = JSON.stringify(d) === vor;
    const paket = await holen(machSitzung(weltBasis).sitzung as any, () => {}, {});
    const erg = geprueftUebernehmen(d, paket as any, opt);
    p.gleich('ID-01', 'Wiederanlauf nach Abbruch liefert vollständigen Bestand', [!!fehler, standNachFehler, erg.kurse, erg.schueler, d.schueler.filter((s: any) => s.untisId !== undefined).length], [true, true, 8, eigeneIds.length, eigeneIds.length]);
    // lokal Note und Notiz an einem importierten Schueler setzen
    const kurs = d.kurse.find((k: any) => k.untis)!;
    const sid = kurs.schueler[0];
    const lid = kurs.leistungen[0].id;
    kurs.zellen[`${lid}:${sid}`] = { wert: 11 };
    d.notizen.push({ id: 'lokal-n2', schuelerId: sid, datum: '2026-11-24', text: 'Bleibt nach Wiederholung.' });
    const vorWiederholung = JSON.stringify(d);
    const paket2 = await holen(machSitzung(weltBasis).sitzung as any, () => {}, {});
    const erg2 = geprueftUebernehmen(d, paket2 as any, opt);
    p.gleich('ID-01', 'Wiederholter Import legt nichts doppelt an und erhält lokale Note und Notiz', [
      erg2.kurseNeu, erg2.schuelerNeu, d.kurse.find((k: any) => k.id === kurs.id)?.zellen[`${lid}:${sid}`]?.wert,
      d.notizen.some((n: any) => n.id === 'lokal-n2'), d.schueler.length === JSON.parse(vorWiederholung).schueler.length
    ], [0, 0, 11, true, true]);
  }

  // ---------- Bericht mit doppelter ID gegen bestehenden Bestand: stiller Verlust? ----------
  {
    const d = ausgangD();
    geprueftUebernehmen(d, pValid as any, opt);
    const wDup: Welt = {
      ...weltBasis,
      bericht: (id) => id === 11 ? berichtCsv(schule, 11, 2, { extra: [berichtCsv(schule, 11, 2).split('\n')[1]] }) : berichtCsv(schule, id, 2)
    };
    const pDup = await holen(machSitzung(wDup).sitzung as any, () => {}, {});
    let text = '';
    let eDup: any;
    try { eDup = geprueftUebernehmen(d, pDup as any, opt); } catch (e) { text = formFehler(e); }
    const kurs11 = d.kurse.find((k: any) => k.untis?.klasseId === 11 && k.fach === 'Englisch');
    const soll11 = personenInKlasse(schule, 11, 2).length;
    p.wahr('ID-06', 'Doppelter Berichtseintrag führt nicht still zu kleinerer Kursliste', !!text || (kurs11?.schueler.length === soll11), text || `Kursliste=${kurs11?.schueler.length}, erwartet=${soll11}`);
  }
} finally {
  uhrAus();
}
const erg = p.ende();
process.exitCode = erg.fehl ? 1 : 0;