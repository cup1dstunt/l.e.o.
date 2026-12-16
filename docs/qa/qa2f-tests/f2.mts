// QA 2F · F2 (reine Funktionen und simulierte Ablaeufe): Bedienfolgen, Verwerfen,
// veraltete Vorschauen, Teilimport, Bestaetigen pro Feld, Neuladen.
// Die echten Browserablaeufe stehen in browser.mjs und werden separat gezaehlt.
import { FallSammler } from './fall.mts';
import {
  basisDaten, kopie, person, personFakten, bestand, zustand, fehlerText, versuch,
  dateiText, dateiZeile, KURSE, WEB_OPT, standardPaket, HEUTE
} from './hilfen.mts';
import { stammdatenPruefen, dateienAnwenden, bestaetigen, bestaetigenKonflikte } from '../../../app/src/lib/stammdaten.ts';
import { geprueftUebernehmen, datencheck } from '../../../app/src/lib/untisimport/datencheck.ts';
import { identitaetsKonflikte, identitaetsPlan } from '../../../app/src/lib/untisimport/identitaet.ts';

const w = (v: any, aufnehmen?: Record<string, number[]>) => ({
  v, opt: { aufnehmen: aufnehmen ?? Object.fromEntries(v.neu.map((g: any) => [g.kursId, g.zeilen.map((_: any, i: number) => i)])) }
});
const vorschau = (d: any, ...zeilen: any[]) => stammdatenPruefen(d, dateiText(...zeilen), undefined, HEUTE);
const konfliktKurz = (v: any) => ({ treffer: v.treffer.length, neu: v.neu.length, konflikte: v.konflikte, liste: (v.konfliktListe ?? []).map((k: any) => ({ grund: k.grund, kandidaten: k.kandidaten, zeileNr: k.zeileNr })) });

function zwillingsWelt() {
  const d = basisDaten();
  const a = { id: 'p-lea1', vorname: 'Lea', nachname: 'Wagner', geburt: '2008-08-08', geschlecht: 'w', mailDienst: 'lea.eins@osz-lus.de', nta: '', klasse: 'KBM 26-1', klasseSicher: true, herkunft: 'datei' };
  const b = { id: 'p-lea2', vorname: 'Lea', nachname: 'Wagner', geburt: '2008-08-08', geschlecht: 'w', mailDienst: 'lea.zwei@osz-lus.de', nta: '', klasse: 'KBM 26-1', klasseSicher: true, herkunft: 'datei' };
  d.schueler.push(a, b);
  const k = d.kurse.find((x: any) => x.id === KURSE.eng);
  k.schueler.push('p-lea1', 'p-lea2');
  k.zellen['l1:p-lea1'] = { wert: 5 };
  k.zellen['l1:p-lea2'] = { wert: 6 };
  d.notizen.push({ id: 'n-lea1', schuelerId: 'p-lea1', datum: '2026-11-10', text: 'Lea eins' });
  return d;
}

export async function laufeF2(s: FallSammler): Promise<void> {
  await s.fallAsync('F2-01', 'funktion', 'Mehrere Kandidaten: ohne Auswahl Stopp, falscher Kandidat abgewiesen, gewaehlter Kandidat wird allein geaendert', async () => {
    const d = zwillingsWelt();
    const v = vorschau(d, dateiZeile({ Nachname: 'Wagner', Vorname: 'Lea', Geburtsdatum: '08.08.2008', Klasse: 'KBM 26-1', Lusd: 'L-NEU', Schulmail: 'lea.neu@osz-lus.de' }));
    const vor = zustand(d);
    const ohne = versuch(() => bestaetigen(d, [v], { entscheidungen: [{ datei: 0, konflikt: 0, entscheidung: 'bestaetigen' }] }));
    const falsch = versuch(() => bestaetigen(d, [v], { entscheidungen: [{ datei: 0, konflikt: 0, entscheidung: 'bestaetigen', kandidat: 'p-lara' }] }));
    const nachOhne = zustand(d);
    const okK = versuch(() => bestaetigen(d, [v], { entscheidungen: [{ datei: 0, konflikt: 0, entscheidung: 'bestaetigen', kandidat: 'p-lea2', felder: ['mail', 'lusd'] }] }));
    const f1 = personFakten(d, 'p-lea1'), f2 = personFakten(d, 'p-lea2');
    const ok = v.konflikte === 1 && v.konfliktListe[0].grund === 'mehrdeutig' && v.konfliktListe[0].kandidaten.length === 2 &&
      !ohne.ok && /auswählen/.test(ohne.text) && !falsch.ok && /passt nicht/.test(falsch.text) && nachOhne === vor &&
      okK.ok && f2.mail === 'lea.neu@osz-lus.de' && f2.lusd === 'L-NEU' && f2.notizen.join() === '' && f2.noten.includes('k-eng:l1:p-lea2=6') &&
      f1.mail === 'lea.eins@osz-lus.de' && f1.lusd === null && f1.notizen.join() === 'n-lea1' && f1.noten.includes('k-eng:l1:p-lea1=5') && d.schueler.length === 8;
    return { ok, soll: 'Bei zwei Lea Wagner: Entscheidung ohne Kandidat wird abgewiesen; fremder Kandidat wird abgewiesen; Bestaetigen fuer p-lea2 aktualisiert nur p-lea2, p-lea1 bleibt mit Notiz/Note unveraendert', ist: { vorschau: konfliktKurz(v), ohne: { ok: ohne.ok, text: ohne.text.slice(0, 120) }, falsch: { ok: falsch.ok, text: falsch.text.slice(0, 120) }, richtig: { ok: okK.ok, text: okK.text.slice(0, 120) }, lea1: f1, lea2: f2 } };
  });

  await s.fallAsync('F2-02', 'funktion', 'Andere Person anlegen mit freier WebUntis-Nummer: Wiederholung desselben Imports legt doppelte Person an', async () => {
    const d = basisDaten();
    const text = dateiText(dateiZeile({ Nachname: 'Probe', Vorname: 'Lara', Geburtsdatum: '04.03.2008', Klasse: 'KBM 26-1', id: '7777' }));
    const v1 = stammdatenPruefen(d, text, undefined, HEUTE);
    const r1 = versuch(() => bestaetigen(d, [v1], { entscheidungen: [{ datei: 0, konflikt: 0, entscheidung: 'anderePerson' }] }));
    const nachErstem = d.schueler.filter((x: any) => x.vorname === 'Lara' && x.nachname === 'Probe').map((x: any) => ({ id: x.id, untisId: x.untisId ?? null, herkunft: x.herkunft ?? null }));
    const v2 = stammdatenPruefen(d, text, undefined, HEUTE);
    const r2 = versuch(() => bestaetigen(d, [v2], { entscheidungen: [{ datei: 0, konflikt: 0, entscheidung: 'anderePerson' }] }));
    const nachZweitem = d.schueler.filter((x: any) => x.vorname === 'Lara' && x.nachname === 'Probe').map((x: any) => ({ id: x.id, untisId: x.untisId ?? null, herkunft: x.herkunft ?? null }));
    const ok = r1.ok && nachErstem.length === 2 && v2.konflikte === 0 && r2.ok && nachZweitem.length === 2;
    return {
      ok, soll: 'Nach "Als andere Person anlegen" mit der freien WebUntis-Nummer 7777 muss derselbe Import nach Neuladen die neue Person wiederfinden und darf keine weitere Person anlegen (keine doppelte Person, Kennung gebunden)',
      ist: { vorschau1: konfliktKurz(v1), ersteEntscheidung: { ok: r1.ok, text: r1.text.slice(0, 100) }, nachErstem, vorschau2: konfliktKurz(v2), zweiteEntscheidung: { ok: r2.ok, text: r2.text.slice(0, 100) }, nachZweitem },
      auswirkung: 'Doppelte Person nach erneutem Import derselben Datei: jede Wiederholung von "Als andere Person anlegen" legt eine weitere Lara Probe mit derselben Kennung 7777 an; die Kennung wird nicht an der neuen Person gespeichert.',
      minimal: 'Bestehend p-lara (5101). Datei: id 7777, Lara Probe, 2008-03-04, KBM 26-1. 1. Import: anderePerson -> x-kbm_26_1-probe-lara (ohne untisId). 2. Import: gleicher Konflikt -> anderePerson -> x-kbm_26_1-probe-lara-2008-03-04; 3 Lara-Probe-Personen.'
    };
  });

  await s.fallAsync('F2-03', 'funktion', 'Konfliktzeile ueberspringen, gueltige Zeile uebernehmen; Bestand der Konfliktperson bleibt', async () => {
    const d = basisDaten();
    const v = vorschau(d,
      dateiZeile({ Nachname: 'Probe', Vorname: 'Lara', Geburtsdatum: '06.05.2009', Klasse: 'KBM 26-1', Lusd: 'L-5101' }),
      dateiZeile({ Nachname: 'Probe', Vorname: 'Lina', Geburtsdatum: '06.05.2009', Klasse: 'KBM 26-1', Lusd: 'L-5102', Schulmail: 'lina.neu@osz-lus.de', id: '5102' })
    );
    const vorLara = personFakten(d, 'p-lara');
    const r = bestaetigen(d, [v], { entscheidungen: [{ datei: 0, konflikt: 0, entscheidung: 'ueberspringen' }] });
    const lara = personFakten(d, 'p-lara'), lina = personFakten(d, 'p-lina');
    const ok = v.konflikte === 1 && v.treffer.length === 1 && v.treffer[0].schuelerId === 'p-lina' && r.uebersprungen === 1 && r.zugeordnet === 1 &&
      zustand(lara) === zustand(vorLara) && lina.mail === 'lina.neu@osz-lus.de' && lina.id === 'p-lina' && lina.untisId === 5102 && d.schueler.length === 6;
    return { ok, soll: 'Konfliktzeile Lara ueberspringen, gueltige Lina-Zeile uebernehmen: Lara vollstaendig unveraendert, Lina-Mail aktualisiert, keine neue Person', ist: { vorschau: konfliktKurz(v), ergebnis: r, laraUnveraendert: zustand(lara) === zustand(vorLara), lina: { id: lina.id, mail: lina.mail } } };
  });

  await s.fallAsync('F2-04', 'funktion', 'Gesamten Vorgang verwerfen: keine Aenderung, verworfen gemeldet', async () => {
    const d = basisDaten();
    const v = vorschau(d, dateiZeile({ Nachname: 'Probe', Vorname: 'Lara', Geburtsdatum: '06.05.2009', Klasse: 'KBM 26-1', Lusd: 'L-5101' }));
    const vor = zustand(d);
    const r = bestaetigen(d, [v], { entscheidung: 'verwerfen' });
    const ok = r.verworfen === true && r.zugeordnet === 0 && r.neu === 0 && zustand(d) === vor;
    return { ok, soll: 'Verwerfen liefert verworfen=true, aendert keine Person, keinen Kurs, keine Zaehler', ist: { ergebnis: r, unveraendert: zustand(d) === vor } };
  });

  await s.fallAsync('F2-05', 'funktion', 'Kandidat zwischen Vorschau und Bestaetigung bearbeitet: veraltete Vorschau wird abgewiesen, keine Aenderung', async () => {
    const d = basisDaten();
    const v = vorschau(d, dateiZeile({ Nachname: 'Probe', Vorname: 'Lara', Geburtsdatum: '06.05.2009', Klasse: 'KBM 26-1', Lusd: 'L-5101', Schulmail: 'larissa@osz-lus.de' }));
    person(d, 'p-lara').vorname = 'Larissa';
    const vor = zustand(d);
    const r = versuch(() => bestaetigen(d, [v], { entscheidungen: [{ datei: 0, konflikt: 0, entscheidung: 'bestaetigen', kandidat: 'p-lara', felder: ['vorname', 'nachname', 'geburt', 'mail'] }] }));
    const ok = v.konflikte === 1 && !r.ok && /veraltet/i.test(r.text) && zustand(d) === vor && person(d, 'p-lara').geburt === '2008-03-04';
    return { ok, soll: 'Wird der Kandidat nach der Vorschau geaendert (hier Vorname), lehnt bestaetigen mit "Vorschau ist veraltet" ab und aendert nichts', ist: { vorschau: konfliktKurz(v), bestaetigen: { ok: r.ok, text: r.text.slice(0, 180) }, unveraendert: zustand(d) === vor } };
  });

  await s.fallAsync('F2-06', 'funktion', 'Kurs nach Vorschau archiviert: keine Neuanlage, kein Teilimport', async () => {
    const d = basisDaten();
    const v = vorschau(d, dateiZeile({ Nachname: 'Neu', Vorname: 'Nina', Geburtsdatum: '05.06.2008', Klasse: 'KBM 26-1', Lusd: 'L-NINA', Schulmail: 'nina.neu@osz-lus.de' }));
    d.kurse.find((k: any) => k.id === KURSE.eng).archiviert = '2026-11-01';
    const vor = zustand(d);
    const a = dateienAnwenden(d, [w(v)]);
    const r = versuch(() => bestaetigen(d, [v], { dateiAufnehmen: [w(v).opt.aufnehmen] }));
    const ok = v.neu.length >= 1 && a === undefined && !r.ok && zustand(d) === vor;
    return { ok, soll: 'Wird der Kurs der Vorschau vor der Uebernahme archiviert, brechen dateienAnwenden und bestaetigen ohne jede Aenderung ab', ist: { vorschau: konfliktKurz(v), dateienAnwenden: a === undefined ? 'undefined' : a, bestaetigen: { ok: r.ok, text: r.text.slice(0, 160) }, unveraendert: zustand(d) === vor } };
  });

  await s.fallAsync('F2-07', 'funktion', 'Letzter Datensatz ungueltig: kein Teilimport ohne Entscheidung, mit ausdruecklichem Ueberspringen nur gueltige Zeilen', async () => {
    const d = basisDaten();
    const vGut = vorschau(d, dateiZeile({ Nachname: 'Eins', Vorname: 'Nora', Geburtsdatum: '01.02.2008', Klasse: 'KBM 26-1', Lusd: 'L-EINS' }));
    const vSchlecht = vorschau(d,
      dateiZeile({ Nachname: 'Zwei', Vorname: 'Omar', Geburtsdatum: '02.03.2008', Klasse: 'KBM 26-1', Lusd: 'L-ZWEI' }),
      dateiZeile({ Nachname: 'Probe', Vorname: 'Lina', Geburtsdatum: '06.05.2009', Klasse: 'KBM 26-1', Lusd: 'L-5101', id: '5102' })
    );
    const vor = zustand(d);
    // Versuch 1: Konfliktzeile als bestaetigen (bei Kennungskonflikt nicht erlaubt) -> nichts uebernehmen
    const r1 = versuch(() => bestaetigen(d, [vGut, vSchlecht], { dateiAufnehmen: [w(vGut).opt.aufnehmen, w(vSchlecht).opt.aufnehmen], entscheidungen: [{ datei: 1, konflikt: 0, entscheidung: 'bestaetigen', kandidat: 'p-lara' }] }));
    const nach1 = zustand(d);
    // Versuch 2: letzte Zeile fehlt Entscheidung -> nichts uebernehmen
    const r2 = versuch(() => bestaetigen(d, [vGut, vSchlecht], { dateiAufnehmen: [w(vGut).opt.aufnehmen, w(vSchlecht).opt.aufnehmen], entscheidungen: [] }));
    const nach2 = zustand(d);
    // Versuch 3: ausdruecklich ueberspringen -> gueltige Zeilen aus beiden Dateien, keine dritte
    const r3 = versuch(() => bestaetigen(d, [vGut, vSchlecht], { dateiAufnehmen: [w(vGut).opt.aufnehmen, w(vSchlecht).opt.aufnehmen], entscheidungen: [{ datei: 1, konflikt: 0, entscheidung: 'ueberspringen' }] }));
    const namen = d.schueler.map((x: any) => x.nachname);
    const ok = vSchlecht.konflikte === 1 && vSchlecht.konfliktListe[0].grund === 'kennung' && !r1.ok && nach1 === vor && !r2.ok && nach2 === vor &&
      r3.ok && namen.includes('Eins') && namen.includes('Zwei') && namen.filter((n: string) => n === 'Eins').length === 1 && namen.filter((n: string) => n === 'Zwei').length === 1 && d.schueler.length === 8;
    return { ok, soll: 'Letzte Zeile der zweiten Datei ist widerspruechlich: mit Bestaetigen oder fehlender Entscheidung wird weder erste Datei noch gueltige Zeile uebernommen; erst ausdrueckliches Ueberspringen uebernimmt die gueltigen Zeilen und laesst die Konfliktzeile aus', ist: { guteDatei: konfliktKurz(vGut), schlechteDatei: konfliktKurz(vSchlecht), versuchBestaetigen: { ok: r1.ok, text: r1.text.slice(0, 160) }, versuchOhne: { ok: r2.ok, text: r2.text.slice(0, 140) }, versuchSkip: { ok: r3.ok, text: r3.text.slice(0, 120) }, namen } };
  });

  await s.fallAsync('F2-08', 'funktion', 'WebUntis-Vollabgleich: einzelne Zeile ueberspringen ist gesperrt (keine Loeschung durch Auslassen)', async () => {
    const basis = basisDaten();
    const p = standardPaket(basis);
    p.schueler = p.schueler.map((u: any) => u.untisId === 5101 ? { ...u, vorname: 'Larissa', geburt: '2008-05-06' } : u);
    p.stammdaten = p.stammdaten.map((t: string) => t.replace(/5101\tLara\tProbe\tKBM 26-1\t2008-03-04/, '5101\tLarissa\tProbe\tKBM 26-1\t2008-05-06'));
    const kon = identitaetsKonflikte(basis, p);
    const rOhne = versuch(() => identitaetsPlan(basis, p));
    const rSkip = versuch(() => identitaetsPlan(basis, p, [{ untisId: 5101, entscheidung: 'ueberspringen' }] as any));
    const d = kopie(basis);
    const rGeprueft = versuch(() => geprueftUebernehmen(d, p, WEB_OPT, () => true, [{ untisId: 5101, entscheidung: 'ueberspringen' }] as any));
    const ok = kon.length === 1 && !rOhne.ok && !rSkip.ok && /nicht übersprungen werden/.test(rSkip.text) && !rGeprueft.ok && zustand(d) === zustand(basis);
    return { ok, soll: 'Ein Konflikt im WebUntis-Vollabgleich kann nur bestaetigt, als neue Person angelegt oder der gesamte Import verworfen werden; Ueberspringen wird mit Begruendung (fehlende Eintraege gelten als Loeschung) abgewiesen', ist: { konflikte: kon.map((k: any) => ({ id: k.untisId, art: k.art })), ohneEntscheidung: rOhne.text.slice(0, 140), ueberspringen: { ok: rSkip.ok, text: rSkip.text.slice(0, 200) }, geprueft: { ok: rGeprueft.ok, text: rGeprueft.text.slice(0, 160) } } };
  });

  await s.fallAsync('F2-09', 'funktion', 'WebUntis-Konflikt: nur ein Feld bestaetigen aendert genau dieses Feld, Bestand bleibt', async () => {
    const basis = basisDaten();
    const baue = () => {
      const p = standardPaket(basis);
      p.schueler = p.schueler.map((u: any) => u.untisId === 5101 ? { ...u, vorname: 'Larissa', geburt: '2008-05-06' } : u);
      p.stammdaten = p.stammdaten.map((t: string) => t.replace(/5101\tLara\tProbe\tKBM 26-1\t2008-03-04/, '5101\tLarissa\tProbe\tKBM 26-1\t2008-05-06'));
      return p;
    };
    const dNurName = kopie(basis);
    const rName = versuch(() => geprueftUebernehmen(dNurName, baue(), WEB_OPT, () => true, [{ untisId: 5101, entscheidung: 'bestaetigen', lokalId: 'p-lara', felder: ['vorname'] }] as any));
    const fName = personFakten(dNurName, 'p-lara');
    const dNurGeburt = kopie(basis);
    const rGeb = versuch(() => geprueftUebernehmen(dNurGeburt, baue(), WEB_OPT, () => true, [{ untisId: 5101, entscheidung: 'bestaetigen', lokalId: 'p-lara', felder: ['geburt'] }] as any));
    const fGeb = personFakten(dNurGeburt, 'p-lara');
    const vor = personFakten(basis, 'p-lara');
    const ok = rName.ok && fName.vorname === 'Larissa' && fName.nachname === vor.nachname && fName.geburt === '2008-03-04' && fName.mail === vor.mail && fName.nta === vor.nta && JSON.stringify(fName.noten) === JSON.stringify(vor.noten) && fName.notizen.join() === 'n-lara' && fName.sitzplaetze.join() === vor.sitzplaetze.join() &&
      rGeb.ok && fGeb.vorname === 'Lara' && fGeb.geburt === '2008-05-06' && JSON.stringify(fGeb.noten) === JSON.stringify(vor.noten) && fGeb.notizen.join() === 'n-lara' && fGeb.untisId === 5101;
    return { ok, soll: 'Bei Abweichung in Vorname und Geburtsdatum aendert die Bestaetigung mit Feld Vorname nur den Vornamen (Geburtsdatum bleibt 2008-03-04), mit Feld Geburtsdatum nur das Geburtsdatum (Vorname bleibt Lara); Note, Notiz, Sitzplatz bleiben bei p-lara', ist: { nurVorname: { ok: rName.ok, text: rName.text.slice(0, 100), fakten: fName }, nurGeburt: { ok: rGeb.ok, text: rGeb.text.slice(0, 100), fakten: fGeb } }, gegenprobe: 'F1-24 Datei-Namenskorrektur' };
  });

  await s.fallAsync('F2-10', 'funktion', 'Datei-Konflikt: nur Schulmail bestaetigen, andere Felder bleiben unveraendert; keine fremde Kennung uebernommen', async () => {
    const d = basisDaten();
    const v = vorschau(d, dateiZeile({ Nachname: 'Probe', Vorname: 'Lara', Geburtsdatum: '06.05.2009', Klasse: 'KBM 26-2', Lusd: 'L-5101', Schulmail: 'lara.nurmail@osz-lus.de', Geschlecht: 'm', Nachteilsausgleich: 'ja' }));
    const vor = personFakten(d, 'p-lara');
    const r = bestaetigen(d, [v], { entscheidungen: [{ datei: 0, konflikt: 0, entscheidung: 'bestaetigen', kandidat: 'p-lara', felder: ['mail'] }] });
    const nach = personFakten(d, 'p-lara');
    const ok = v.konflikte === 1 && nach.mail === 'lara.nurmail@osz-lus.de' && nach.vorname === vor.vorname && nach.nachname === vor.nachname && nach.geburt === vor.geburt && nach.geschlecht === vor.geschlecht && nach.klasse === vor.klasse && nach.nta === vor.nta && nach.lusd === 'L-5101' && nach.untisId === 5101 && JSON.stringify(nach.noten) === JSON.stringify(vor.noten) && nach.notizen.join() === 'n-lara' && nach.sitzplaetze.join() === vor.sitzplaetze.join();
    return { ok, soll: 'Bestaetigen mit Feldauswahl nur Schulmail aktualisiert ausschliesslich die Mail; Name, Geburtstag, Geschlecht, Klasse, NTA, Kennungen und Bestand bleiben', ist: { vorschau: konfliktKurz(v), ergebnis: r, vor, nach } };
  });

  await s.fallAsync('F2-11', 'funktion', 'Doppelbestaetigung derselben Vorschau: zweite Anwendung wird abgewiesen, keine doppelten Wirkungen', async () => {
    const d = basisDaten();
    const v = vorschau(d, dateiZeile({ Nachname: 'Probe', Vorname: 'Larissa', Geburtsdatum: '06.05.2009', Klasse: 'KBM 26-1', Lusd: 'L-5101', Schulmail: 'lara.neu@osz-lus.de' }));
    const opt = { entscheidungen: [{ datei: 0, konflikt: 0, entscheidung: 'bestaetigen' as const, kandidat: 'p-lara', felder: ['vorname', 'nachname', 'geburt', 'mail'] as any }] };
    const r1 = versuch(() => bestaetigen(d, [v], opt));
    const z1 = zustand(d);
    const r2 = versuch(() => bestaetigen(d, [v], opt));
    const nach = personFakten(d, 'p-lara');
    const ok = r1.ok && !r2.ok && zustand(d) === z1 && nach.vorname === 'Larissa' && nach.geburt === '2009-05-06' && d.schueler.length === 6;
    return { ok, soll: 'Erste Bestaetigung aktualisiert die Person; ein zweiter Klick mit derselben Vorschau wird als veraltet abgewiesen und aendert nichts mehr', ist: { erste: { ok: r1.ok, text: r1.text.slice(0, 80) }, zweite: { ok: r2.ok, text: r2.text.slice(0, 160) }, unveraendertNachZweiter: zustand(d) === z1, person: { vorname: nach.vorname, geburt: nach.geburt } } };
  });

  await s.fallAsync('F2-12', 'funktion', 'Nach Erfolg neu laden und denselben Import wiederholen: Werte bleiben, keine doppelte Person oder Buchung', async () => {
    const d = basisDaten();
    const v = vorschau(d, dateiZeile({ Nachname: 'Neu', Vorname: 'Nina', Geburtsdatum: '05.06.2008', Klasse: 'KBM 26-1', Lusd: 'L-NINA', Schulmail: 'nina.neu@osz-lus.de', Nachteilsausgleich: 'ja' }));
    const r1 = dateienAnwenden(d, [w(v)]);
    const vorCount = d.schueler.length;
    const nina1 = d.schueler.find((x: any) => x.lusd === 'L-NINA');
    const geladen = JSON.parse(zustand(d)); // simuliertes Neuladen
    const f1 = personFakten(geladen, nina1.id);
    const v2 = stammdatenPruefen(geladen, dateiText(dateiZeile({ Nachname: 'Neu', Vorname: 'Nina', Geburtsdatum: '05.06.2008', Klasse: 'KBM 26-1', Lusd: 'L-NINA', Schulmail: 'nina.neu@osz-lus.de', Nachteilsausgleich: 'ja' })), undefined, HEUTE);
    const r2 = dateienAnwenden(geladen, [w(v2)]);
    const f2 = personFakten(geladen, nina1.id);
    const ok = r1 !== undefined && vorCount === 7 && nina1 && f1.lusd === 'L-NINA' && f1.mail === 'nina.neu@osz-lus.de' && f1.kurse.length === 3 && f1.geburt === '2008-06-05' &&
      v2.konflikte === 0 && v2.neu.length === 0 && v2.treffer.length === 1 && r2 !== undefined && geladen.schueler.length === vorCount && JSON.stringify(personFakten(geladen, nina1.id)) === JSON.stringify(f1);
    return { ok, soll: 'Nina neu anlegen, Stand wie nach Neuladen pruefen, identische Datei erneut lesen: Vorschau ist Treffer (keine Neuanlage), erneutes Anwenden aendert nichts, eine Person, ein Kurseintrag je Kurs', ist: { ersterLauf: r1, vorCount, nina: f1, vorschau2: konfliktKurz(v2), zweiterLauf: r2, nach: f2 } };
  });

  await s.fallAsync('F2-13', 'funktion', 'Zwischenzeitlicher WebUntis-Abgleich aendert Kandidaten: alte Dateientscheidung wird abgelehnt', async () => {
    const d = basisDaten();
    const v = vorschau(d, dateiZeile({ Nachname: 'Probe', Vorname: 'Larissa', Geburtsdatum: '06.05.2009', Klasse: 'KBM 26-1', Lusd: 'L-5101', Schulmail: 'lara.neu@osz-lus.de' }));
    // Zwischenzeitlicher Abgleich aendert nur NTA von Lara (kein Identitaetskonflikt).
    const p = standardPaket(d);
    p.stammdaten = p.stammdaten.map((t: string) => t.replace(/5101\tLara\tProbe\tKBM 26-1\t2008-03-04\t/, '5101\tLara\tProbe\tKBM 26-1\t2008-03-04\tJa'));
    const sync = versuch(() => geprueftUebernehmen(d, p, WEB_OPT, () => true));
    const nachSync = personFakten(d, 'p-lara');
    const r = versuch(() => bestaetigen(d, [v], { entscheidungen: [{ datei: 0, konflikt: 0, entscheidung: 'bestaetigen', kandidat: 'p-lara', felder: ['vorname', 'nachname', 'geburt', 'mail', 'nta'] }] }));
    const nach = personFakten(d, 'p-lara');
    const ok = sync.ok && nachSync.nta === 'Nachteilsausgleich (laut WebUntis)' && !r.ok && /veraltet/i.test(r.text) && zustand(nach) === zustand(nachSync) && d.schueler.length === 6;
    return { ok, soll: 'Nach der Dateivorschau aendert ein WebUntis-Abgleich ein Kandidatenfeld (NTA); die alte Dateientscheidung wird als veraltet abgewiesen und ueberschreibt die Aenderung nicht', ist: { vorschau: konfliktKurz(v), syncOk: sync.ok, text: sync.text.slice(0, 100), ntaNachSync: nachSync.nta, bestaetigen: { ok: r.ok, text: r.text.slice(0, 160) }, unveraendertNachAblehnung: zustand(nach) === zustand(nachSync) } };
  });

  await s.fallAsync('F2-14', 'funktion', 'Weiterer WebUntis-Abgleich legt gleichnamige Person an: alte Dateivorschau wird als veraltet abgewiesen', async () => {
    const d = basisDaten();
    const v = vorschau(d, dateiZeile({ Nachname: 'Parallel', Vorname: 'Nina', Geburtsdatum: '05.06.2008', Klasse: 'KBM 26-1', Schulmail: 'nina.parallel@osz-lus.de' }));
    const p = standardPaket(d);
    p.schueler.push({ untisId: 5600, vorname: 'Nina', nachname: 'Parallel', geschlecht: 'w', geburt: '2008-06-05', klasse: 'KBM 26-1' });
    for (const k of p.kurse) if (k.klasseId === 61) k.schueler.add(5600);
    p.stammdaten = p.stammdaten.map((t: string) => t.startsWith('id\t') && t.includes('\tKBM 26-1\t') ? t + '\n5600\tNina\tParallel\tKBM 26-1\t2008-06-05\t' : t);
    const sync = versuch(() => geprueftUebernehmen(d, p, WEB_OPT, () => true));
    const vorAnwenden = zustand(d);
    const vorKurse = d.kurse.map((k: any) => [k.id, [...k.schueler].sort()]);
    const a = dateienAnwenden(d, [w(v)]);
    const nachKurse = d.kurse.map((k: any) => [k.id, [...k.schueler].sort()]);
    const nina = d.schueler.filter((x: any) => x.vorname === 'Nina' && x.nachname === 'Parallel');
    const geaenderteKurse = vorKurse.filter(([id, ids]: any) => JSON.stringify(ids) !== JSON.stringify(nachKurse.find(([x]: any) => x === id)?.[1])).map(([id]: any) => id);
    const ok = v.neu.length >= 1 && sync.ok && (a === undefined || (Array.isArray(a) && a.every((x: any) => x.neu === 0 && x.zugeordnet === 0))) && zustand(d) === vorAnwenden && nina.length === 1 && nina[0].untisId === 5600 && d.schueler.length === 7;
    return { ok, soll: 'Nach der Dateivorschau legt ein WebUntis-Abgleich eine gleichnamige Person mit gleichem Geburtstag an; die alte Dateivorschau darf keine weitere Person und keine unbemerkte Aenderung mehr bewirken (Zustand unveraendert oder Vorschau als veraltet abgewiesen)', ist: { vorschau: konfliktKurz(v), syncOk: sync.ok, text: sync.text.slice(0, 120), dateienAnwenden: a === undefined ? 'undefined' : a, personen: nina.map((x: any) => ({ id: x.id, untisId: x.untisId ?? null })), unveraendert: zustand(d) === vorAnwenden, geaenderteKurse }, auswirkung: 'Veraltete Dateivorschau wird nicht als veraltet erkannt: sie meldet 0 zugeordnet/0 neu, haengt die inzwischen per WebUntis angelegte Person aber still in einen weiteren Kurs (hier k-manuell) ein.', minimal: 'Datei-Vorschau Nina Parallel (neu in k-eng,k-manuell,k-mat); danach WebUntis-Abgleich legt u5600 an; Uebernahme der alten Vorschau -> Kaehler 0, aber k-manuell bekommt u5600.' };
  });

  await s.fallAsync('F2-15', 'funktion', 'Status nach Abbruch und Erfolg: Zaehler, letzter Erfolg und alle Personen einzeln vergleichen', async () => {
    const d = basisDaten();
    const vor = zustand(d);
    const p = standardPaket(d);
    // Konflikt erzwingen + Datencheck-Warnung (leere Fehlzeiten bei vorhandener?) ueber Identitaetskonflikt
    p.schueler = p.schueler.map((u: any) => u.untisId === 5102 ? { ...u, vorname: 'Fremd', nachname: 'Person', geburt: '2001-01-01' } : u);
    p.stammdaten = p.stammdaten.map((t: string) => t.replace(/5102\tLina\tProbe\tKBM 26-1\t2009-05-06/, '5102\tFremd\tPerson\tKBM 26-1\t2001-01-01'));
    const rStopp = versuch(() => geprueftUebernehmen(d, p, WEB_OPT, () => true));
    const unveraendert = zustand(d) === vor;
    const dGut = kopie(d);
    const pGut = standardPaket(dGut);
    const rGut = versuch(() => geprueftUebernehmen(dGut, pGut, WEB_OPT, () => true));
    const faktenGut = Object.fromEntries(dGut.schueler.map((x: any) => [x.id, personFakten(dGut, x.id)]));
    const ok = !rStopp.ok && unveraendert && rGut.ok && dGut.schueler.length === 6 && dGut.kurse.length === 6 &&
      faktenGut['p-lara'].noten.includes('k-eng:l1:p-lara=9') && faktenGut['p-lara'].notizen.join() === 'n-lara' && faktenGut['p-lina'].notizen.join() === 'n-lina' &&
      faktenGut['p-ben'].noten.includes('k-eng:l1:p-ben=11') && faktenGut['p-nora'].noten.includes('k-eng2:l1:p-nora=12') && faktenGut['p-unb'].noten.includes('k-fos:l1:p-unb=8') && faktenGut['p-alt'].noten.includes('k-arch:l1:p-alt=6');
    return { ok, soll: 'Abbruch durch Identitaetskonflikt: vollstaendiger Zustand inklusive Zaehler und letztem Erfolg unveraendert. Erfolgreiche Gegenprobe: alle sechs Personen einzeln mit Note, Notiz, Fehlzeit, Verspaetung, Sitzplatz erhalten', ist: { stopp: { ok: rStopp.ok, text: rStopp.text.slice(0, 120) }, unveraendert, erfolgOk: rGut.ok, bestand: bestand(dGut), fakten: Object.fromEntries(Object.entries(faktenGut).map(([k, v]: any) => [k, { kurse: v.kurse, noten: v.noten.length, notizen: v.notizen.length, untisId: v.untisId, lusd: v.lusd }])) } };
  });
}
