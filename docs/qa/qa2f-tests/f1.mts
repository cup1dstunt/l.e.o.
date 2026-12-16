// QA 2F · F1: Identitaet ueber mehrere Quellen (Dateiimport und WebUntis-Abgleich).
// Sollwerte und Erwartungen sind in SOLL.md vorab festgeschrieben und werden
// nicht mit Zuordnungs-, Normalisierungs- oder Vergleichsfunktionen der App berechnet.
import { FallSammler } from './fall.mts';
import {
  basisDaten, kopie, person, personFakten, bestand, zustand, vergleich, kurz, fehlerText, versuch,
  tabellenText, dateiText, dateiZeile, KOPF, KURSE, PERSONEN, WEB_OPT, standardPaket, webPerson, paketVariante, HEUTE, LOKALE_REIHENFOLGE
} from './hilfen.mts';
import { stammdatenPruefen, stammdatenAnwenden, dateienAnwenden, bestaetigen, lusdKonflikt } from '../../../app/src/lib/stammdaten.ts';
import { geprueftUebernehmen, datencheck } from '../../../app/src/lib/untisimport/datencheck.ts';
import { identitaetsKonflikte, identitaetsPlan } from '../../../app/src/lib/untisimport/identitaet.ts';
import { falscheKlasseEntfernen } from '../../../app/src/lib/untisimport/zusammenfuehren.ts';
import { nameSchluessel } from '../../../app/src/lib/namensnorm.ts';

const w = (v: any, aufnehmen?: Record<string, number[]>) => ({
  v,
  opt: { aufnehmen: aufnehmen ?? Object.fromEntries(v.neu.map((g: any) => [g.kursId, g.zeilen.map((_: any, i: number) => i)])) }
});
const vorschau = (d: any, ...zeilen: any[]) => stammdatenPruefen(d, dateiText(...zeilen), undefined, HEUTE);
const basisZeile = (over: any = {}) => ({ Nachname: 'Probe', Vorname: 'Lara', Geburtsdatum: '04.03.2008', Klasse: 'KBM 26-1', Lusd: 'L-5101', Schulmail: 'lara.probe@osz-lus.de', ...over });
const konfliktKurz = (v: any) => ({ treffer: v.treffer.length, neu: v.neu.length, konflikte: v.konflikte, liste: (v.konfliktListe ?? []).map((k: any) => ({ grund: k.grund, kandidaten: k.kandidaten, zeile: k.zeileNr })) });

function dateiKonflikt(d: any, zeilen: any[]) {
  const v = vorschau(d, ...zeilen);
  const vor = zustand(d);
  const a = dateienAnwenden(d, [w(v)]);
  return { v, a, unveraendert: zustand(d) === vor };
}

export async function laufeF1(s: FallSammler): Promise<void> {
  await s.fallAsync('F1-01', 'funktion', 'Solltabelle: eigene Welt mit stabilen IDs und unterscheidbaren Werten', async () => {
    const d = basisDaten();
    const f = Object.fromEntries(LOKALE_REIHENFOLGE.map((id) => [id, personFakten(d, id)]));
    const ok = d.schueler.length === 6 && d.kurse.length === 6 &&
      f['p-lara'].noten.includes('k-eng:l1:p-lara=9') && f['p-lina'].noten.includes('k-eng:l1:p-lina=7') &&
      f['p-lara'].notizen.join() === 'n-lara' && f['p-lara'].sitzplaetze.includes('k-eng:1') &&
      f['p-lara'].fehlzeiten.some((x: string) => x.startsWith('f-eigen-lara|')) && f['p-lara'].verspaetungen.some((x: string) => x.startsWith('v-eigen-lara|')) &&
      f['p-lara'].mail === 'lara.probe@osz-lus.de' && f['p-lara'].nta === 'Zeitverlängerung 25 %' &&
      f['p-lina'].mail === 'lina.probe@osz-lus.de' && f['p-lina'].nta === '' && f['p-lina'].fehlzeiten.some((x: string) => x.startsWith('f-eigen-lina|')) &&
      f['p-lina'].verspaetungen.some((x: string) => x.startsWith('v-eigen-lina|')) && f['p-ben'].untisId === null && f['p-ben'].lusd === null;
    return { ok, soll: '6 Personen und 6 Kurse; je Person unterscheidbare Note, Notiz, Sitzplatz, Fehlzeit, Verspaetung, Schulmail und NTA', ist: { personen: d.schueler.length, kurse: d.kurse.length, fakten: f } };
  });

  await s.fallAsync('F1-02', 'funktion', 'Lara/Lina: WebUntis-ID einzeln vertauscht stoppt vor jeder Aenderung', async () => {
    const ergebnisse: any[] = [];
    for (const mitLusd of [true, false]) {
      const d = basisDaten();
      const vor = zustand(d);
      const v = vorschau(d, basisZeile({ id: '5102', ...(mitLusd ? {} : { Lusd: '' }) }));
      const a = dateienAnwenden(d, [w(v)]);
      ergebnisse.push({ mitLusd, ...konfliktKurz(v), angewendet: a === undefined ? 'undefined' : a, unveraendert: zustand(d) === vor, fakten: { lara: personFakten(d, 'p-lara'), lina: personFakten(d, 'p-lina') } });
    }
    const ok = ergebnisse.every((e) => e.treffer === 0 && e.konflikte === 1 && e.unveraendert &&
      e.fakten.lara.untisId === 5101 && e.fakten.lina.untisId === 5102);
    return {
      ok, soll: 'Vertauschte WebUntis-ID (mit oder ohne LUSD) fuehrt zu Konflikt und vollstaendig unveraendertem Zustand; keine Uebertragung fremder Kennungen',
      ist: ergebnisse,
      auswirkung: 'Falsche automatische Zuordnung oder Kennungstransfer bei vertauschter WebUntis-ID.',
      minimal: 'Lara-Zeile mit WebUntis-ID 5102 (Lina) und Lara-Name/-Geburtstag.'
    };
  });

  await s.fallAsync('F1-03', 'funktion', 'Lara/Lina: LUSD einzeln vertauscht stoppt vor jeder Aenderung', async () => {
    const ergebnisse: any[] = [];
    for (const mitId of [true, false]) {
      const d = basisDaten();
      const vor = zustand(d);
      const v = vorschau(d, basisZeile({ Lusd: 'L-5102', ...(mitId ? { id: '5101' } : { id: '' }) }));
      const a = dateienAnwenden(d, [w(v)]);
      ergebnisse.push({ mitId, ...konfliktKurz(v), angewendet: a === undefined ? 'undefined' : a, unveraendert: zustand(d) === vor, laraLusd: person(d, 'p-lara').lusd, linaLusd: person(d, 'p-lina').lusd });
    }
    const ok = ergebnisse.every((e) => e.treffer === 0 && e.konflikte === 1 && e.unveraendert && e.laraLusd === 'L-5101' && e.linaLusd === 'L-5102');
    return {
      ok, soll: 'Vertauschter LUSD-Code (mit oder ohne WebUntis-ID) stoppt als Konflikt; Zustand und Kennungen beider Personen bleiben',
      ist: ergebnisse, minimal: 'Lara-Zeile mit LUSD L-5102 (Lina), Lara-Name/-Geburtstag.'
    };
  });

  await s.fallAsync('F1-04', 'funktion', 'Lara/Lina: Vorname einzeln vertauscht stoppt, solange Lina mit gleichem Namen existiert', async () => {
    const d = basisDaten();
    const vor = zustand(d);
    const v = vorschau(d, basisZeile({ Vorname: 'Lina' }));
    const a = dateienAnwenden(d, [w(v)]);
    const best = { lara: personFakten(d, 'p-lara'), lina: personFakten(d, 'p-lina') };
    const ok = v.treffer.length === 0 && v.konflikte === 1 && v.konfliktListe[0].grund === 'identitaet' && a === undefined && zustand(d) === vor &&
      best.lara.vorname === 'Lara' && best.lina.vorname === 'Lina' && best.lara.notizen.join() === 'n-lara' && best.lina.notizen.join() === 'n-lina';
    return { ok, soll: 'Vorname von Lina in einer Lara-Zeile mit Lara-IDs und -Geburtstag: Konflikt identitaet, keine automatische Umbenennung', ist: { ...konfliktKurz(v), angewendet: a === undefined ? 'undefined' : a, unveraendert: zustand(d) === vor, fakten: best }, minimal: 'Lara-Zeile: Vorname Lina, IDs/Name/Geburtstag sonst Lara.' };
  });

  await s.fallAsync('F1-05', 'funktion', 'Mail vertauscht: ordnet nur ueber ID/Name/Geburtstag zu, Mail allein aendert keine Identitaet', async () => {
    const d = basisDaten();
    const v = vorschau(d, basisZeile({ Schulmail: 'lina.probe@osz-lus.de' }));
    const a = dateienAnwenden(d, [w(v)]);
    const f = { lara: personFakten(d, 'p-lara'), lina: personFakten(d, 'p-lina') };
    const ok = v.konflikte === 0 && v.treffer.length === 1 && v.treffer[0].schuelerId === 'p-lara' && a !== undefined && a[0].zugeordnet === 1 &&
      f.lara.id === 'p-lara' && f.lara.mail === 'lina.probe@osz-lus.de' && f.lina.mail === 'lina.probe@osz-lus.de' &&
      f.lara.notizen.join() === 'n-lara' && f.lina.notizen.join() === 'n-lina' && f.lara.untisId === 5101 && f.lina.untisId === 5102;
    return { ok, soll: 'Vertauschte Schulmail wird als Feld der ueber Kennung/Name zugeordneten Person uebernommen; keine Personenbindung ueber Mail, Lina bleibt unberuehrt', ist: { vorschau: konfliktKurz(v), angewendet: a, fakten: f }, gegenprobe: 'F1-06: Mail ohne Namens-/Kennungstreffer aendert Lara und Lina nicht' };
  });

  await s.fallAsync('F1-06', 'funktion', 'Mail allein beweist keine Identitaet: fremder Name mit Laras Mail laesst Lara und Lina unveraendert', async () => {
    const d = basisDaten();
    const vorLara = personFakten(d, 'p-lara'), vorLina = personFakten(d, 'p-lina');
    const v = vorschau(d, dateiZeile({ Nachname: 'Neu', Vorname: 'Zora', Geburtsdatum: '01.01.2010', Klasse: 'KBM 26-1', Schulmail: 'lara.probe@osz-lus.de' }));
    const a = dateienAnwenden(d, [w(v)]);
    const zora = d.schueler.filter((s: any) => s.nachname === 'Neu' && s.vorname === 'Zora');
    const ok = v.treffer.length === 0 && v.konflikte === 0 && zustand(personFakten(d, 'p-lara')) === zustand(vorLara) && zustand(personFakten(d, 'p-lina')) === zustand(vorLina) && zora.length === 1 && zora[0].id !== 'p-lara';
    return { ok, soll: 'Laras Schulmail in einer Zeile mit fremdem Namen fuehrt nicht zu Lara; Lara/Lina bleiben unveraendert, Zora wird getrennt gefuehrt', ist: { vorschau: konfliktKurz(v), angewendet: a, zora: zora.map((s: any) => ({ id: s.id, mail: s.mailDienst })), laraUnveraendert: zustand(personFakten(d, 'p-lara')) === zustand(vorLara) }, auswirkung: 'Identitaet ueber Mail allein hergestellt: falsche Personenbindung oder stilles Ueberschreiben fremder Daten.' };
  });

  await s.fallAsync('F1-07', 'funktion', 'Lara/Lina: Geburtstag einzeln vertauscht stoppt vor jeder Aenderung', async () => {
    const d = basisDaten();
    const vor = zustand(d);
    const v = vorschau(d, basisZeile({ Geburtsdatum: '06.05.2009' }));
    const a = dateienAnwenden(d, [w(v)]);
    const ok = v.treffer.length === 0 && v.konflikte === 1 && zustand(d) === vor && person(d, 'p-lara').geburt === '2008-03-04' && person(d, 'p-lina').geburt === '2009-05-06';
    return { ok, soll: 'Vertauschter Geburtstag bei Lara-Kennungen fuehrt zu Konflikt und unveraendertem Zustand', ist: { ...konfliktKurz(v), angewendet: a === undefined ? 'undefined' : a, unveraendert: zustand(d) === vor }, minimal: 'Lara-Zeile mit Geburtsdatum 06.05.2009 (Lina).' };
  });

  await s.fallAsync('F1-08', 'funktion', 'Beide Kennungen: gueltige Lina-Zeile trifft Lina; widerspruechliche Kombination stoppt', async () => {
    const d1 = basisDaten();
    const vOk = vorschau(d1, dateiZeile({ Nachname: 'Probe', Vorname: 'Lina', Geburtsdatum: '06.05.2009', Klasse: 'KBM 26-1', Lusd: 'L-5102', id: '5102', Schulmail: 'lina.probe@osz-lus.de' }));
    const aOk = dateienAnwenden(d1, [w(vOk)]);
    const d2 = basisDaten(); const vor2 = zustand(d2);
    const vBad = vorschau(d2, dateiZeile({ Nachname: 'Probe', Vorname: 'Lina', Geburtsdatum: '06.05.2009', Klasse: 'KBM 26-1', Lusd: 'L-5101', id: '5102' }));
    const aBad = dateienAnwenden(d2, [w(vBad)]);
    const ok = vOk.konflikte === 0 && vOk.treffer.length === 1 && vOk.treffer[0].schuelerId === 'p-lina' && aOk !== undefined &&
      vBad.konflikte === 1 && vBad.konfliktListe[0].grund === 'kennung' && aBad === undefined && zustand(d2) === vor2 && person(d1, 'p-lina').vorname === 'Lina';
    return { ok, soll: 'Zeile mit beiden passenden Lina-Kennungen ordnet Lina zu; Zeile mit LUSD von Lara und WebUntis-ID von Lina stoppt als Kennungskonflikt ohne Aenderung', ist: { gueltig: konfliktKurz(vOk), angewendetOk: aOk, widerspruch: konfliktKurz(vBad), unveraendert: zustand(d2) === vor2 }, minimal: 'id 5102 (Lina) + LUSD L-5101 (Lara).' };
  });

  await s.fallAsync('F1-09', 'funktion', 'Identische Geburtstage: Vorname vertauscht mit vorhandener Namensgleichheit stoppt', async () => {
    const d = basisDaten();
    d.schueler.find((x: any) => x.id === 'p-lina').geburt = '2008-03-04';
    const vor = zustand(d);
    const v = vorschau(d, basisZeile({ Vorname: 'Lina' }));
    const a = dateienAnwenden(d, [w(v)]);
    const vOk = vorschau(d, dateiZeile({ Nachname: 'Probe', Vorname: 'Lina', Geburtsdatum: '04.03.2008', Klasse: 'KBM 26-1', Lusd: 'L-5102', id: '5102' }));
    const ok = v.konflikte === 1 && v.konfliktListe[0].grund === 'identitaet' && v.konfliktListe[0].kandidaten.includes('p-lara') && v.konfliktListe[0].kandidaten.includes('p-lina') && a === undefined && zustand(d) === vor && vOk.konflikte === 0 && vOk.treffer.length === 1 && vOk.treffer[0].schuelerId === 'p-lina';
    return { ok, soll: 'Bei identischen Geburtstagen bleibt die vertauschte Lara/Lina-Zeile ein Identitaetskonflikt; die eindeutige Lina-Zeile trifft Lina', ist: { vertauscht: konfliktKurz(v), unveraendert: zustand(d) === vor, gegenprobe: konfliktKurz(vOk) }, minimal: 'Beide Geburtstage 2008-03-04; Lara-IDs mit Vorname Lina.' };
  });

  await s.fallAsync('F1-10', 'funktion', 'Identische Geburtstage: vertauschter LUSD mit Lara-ID stoppt als Kennungskonflikt', async () => {
    const d = basisDaten();
    d.schueler.find((x: any) => x.id === 'p-lina').geburt = '2008-03-04';
    const vor = zustand(d);
    const v = vorschau(d, basisZeile({ Lusd: 'L-5102', id: '5101' }));
    const a = dateienAnwenden(d, [w(v)]);
    const ok = v.konflikte === 1 && v.konfliktListe[0].grund === 'kennung' && zustand(d) === vor;
    return { ok, soll: 'LUSD L-5102 (Lina) und WebUntis-ID 5101 (Lara) in einer Zeile stoppen als Kennungskonflikt, auch bei identischen Geburtstagen', ist: { ...konfliktKurz(v), unveraendert: zustand(d) === vor } };
  });

  await s.fallAsync('F1-11', 'funktion', 'Beide, eine und keine Kennung: passende Zeilen treffen Lara, keine Neuanlage', async () => {
    const ergebnisse: any[] = [];
    const varianten = [
      { name: 'beide', over: {} },
      { name: 'nur WebUntis-ID', over: { Lusd: '' } },
      { name: 'nur LUSD', over: { id: '' } },
      { name: 'keine Kennung', over: { Lusd: '', id: '' } }
    ];
    for (const vari of varianten) {
      const d = basisDaten();
      const v = vorschau(d, basisZeile(vari.over));
      const a = dateienAnwenden(d, [w(v)]);
      ergebnisse.push({ variante: vari.name, ...konfliktKurz(v), angewendet: a, personen: d.schueler.length, lara: personFakten(d, 'p-lara') });
    }
    const ok = ergebnisse.every((e) => e.konflikte === 0 && e.treffer === 1 && e.personen === 6 && e.lara.id === 'p-lara' && e.lara.notizen.join() === 'n-lara' && e.lara.noten.includes('k-eng:l1:p-lara=9'));
    return { ok, soll: 'Passende Zeilen mit beiden, einer oder keiner Kennung treffen dieselbe Person ueber Name/Geburtstag; keine Neuanlage, Bestand bleibt', ist: ergebnisse };
  });

  await s.fallAsync('F1-12', 'funktion', 'Fehlende Geburtstage: Kennung plus fremder Name stoppt, passende Zeile ohne Geburtstag trifft', async () => {
    const d = basisDaten();
    const vor = zustand(d);
    const vBad = vorschau(d, basisZeile({ Vorname: 'Lina', Geburtsdatum: '' }));
    const aBad = dateienAnwenden(d, [w(vBad)]);
    const d2 = basisDaten();
    const vOk = vorschau(d2, basisZeile({ Geburtsdatum: '' }));
    const aOk = dateienAnwenden(d2, [w(vOk)]);
    const ok = vBad.konflikte === 1 && vBad.konfliktListe[0].grund === 'identitaet' && vBad.treffer.length === 0 && aBad === undefined && zustand(d) === vor && vOk.konflikte === 0 && vOk.treffer.length === 1 && vOk.treffer[0].schuelerId === 'p-lara' && aOk !== undefined;
    return { ok, soll: 'Ohne Geburtstag ist ein fremder Vorname zu derselben Kennung ein Identitaetskonflikt; derselbe Name mit passender Kennung ist zulaessig', ist: { fremd: konfliktKurz(vBad), unveraendert: zustand(d) === vor, gegenprobe: konfliktKurz(vOk), angewendet: aOk } };
  });

  await s.fallAsync('F1-13', 'funktion', 'Lokale Person ohne Kennung (Ben): Datei ordnet zu und ergaenzt nur LUSD, keine Doppelperson', async () => {
    const d = basisDaten();
    const v = vorschau(d, dateiZeile({ Nachname: 'Hoffmann', Vorname: 'Ben', Geburtsdatum: '02.01.2008', Klasse: 'KBM 26-1', Lusd: 'L-BEN', Schulmail: 'ben.hoffmann@osz-lus.de' }));
    const a = dateienAnwenden(d, [w(v)]);
    const ben = personFakten(d, 'p-ben');
    const ok = v.konflikte === 0 && v.treffer.length === 1 && v.treffer[0].schuelerId === 'p-ben' && d.schueler.filter((s: any) => s.nachname === 'Hoffmann').length === 1 && ben.lusd === 'L-BEN' && ben.untisId === null && ben.noten.includes('k-eng:l1:p-ben=11') && ben.notizen.length === 0 && ben.sitzplaetze.length === 2;
    return { ok, soll: 'Ben (lokal ohne Kennung) wird ueber Name/Geburtstag getroffen; LUSD wird ergaenzt, WebUntis-ID bleibt leer, keine Doppelperson, Note/Sitzplaetze bleiben', ist: { vorschau: konfliktKurz(v), angewendet: a, ben } };
  });

  await s.fallAsync('F1-14', 'funktion', 'Lokale Person ohne Kennung + WebUntis: Konflikt, Bestaetigen bindet an Ben, Neu legt getrennt an', async () => {
    const basis = basisDaten();
    const p0 = standardPaket(basis);
    p0.schueler.push({ untisId: 5103, vorname: 'Ben', nachname: 'Hoffmann', geschlecht: 'm', geburt: '2008-01-02', klasse: 'KBM 26-1' });
    for (const k of p0.kurse) if (k.klasseId === 61) k.schueler.add(5103);
    p0.stammdaten = p0.stammdaten.map((t: string) => t.includes('\tKBM 26-1\t') && t.startsWith('id\t') ? t + '\n5103\tBen\tHoffmann\tKBM 26-1\t2008-01-02\t' : t);
    const konflikte = identitaetsKonflikte(basis, p0).map((k: any) => ({ id: k.untisId, art: k.art, lokalIds: k.lokalIds }));
    const dOhne = kopie(basis); const vor = zustand(dOhne);
    const rOhne = versuch(() => geprueftUebernehmen(dOhne, kopie(p0), WEB_OPT));
    const dBestaetigt = kopie(basis);
    const rB = versuch(() => geprueftUebernehmen(dBestaetigt, kopie(p0), WEB_OPT, () => true, [{ untisId: 5103, entscheidung: 'bestaetigen', lokalId: 'p-ben' }] as any));
    const dNeu = kopie(basis);
    const rN = versuch(() => geprueftUebernehmen(dNeu, kopie(p0), WEB_OPT, () => true, [{ untisId: 5103, entscheidung: 'neu' }] as any));
    const benB = personFakten(dBestaetigt, 'p-ben');
    const neuN = dNeu.schueler.filter((s: any) => s.vorname === 'Ben' && s.nachname === 'Hoffmann').map((s: any) => ({ id: s.id, untisId: s.untisId ?? null }));
    const ok = konflikte.length === 1 && konflikte[0].id === 5103 && konflikte[0].art === 'mehrdeutig' && konflikte[0].lokalIds.includes('p-ben') &&
      !rOhne.ok && zustand(dOhne) === vor && rB.ok && benB.untisId === 5103 && benB.id === 'p-ben' && benB.noten.includes('k-eng:l1:p-ben=11') &&
      rN.ok && neuN.length === 2 && neuN.some((x: any) => x.id === 'p-ben' && x.untisId === null) && neuN.some((x: any) => x.id === 'u5103' && x.untisId === 5103) && dNeu.schueler.find((s: any) => s.id === 'p-ben').lusd === undefined;
    return { ok, soll: 'Incoming 5103 Ben Hoffmann mit lokalem Ben ohne Kennung: automatisch Stopp (mehrdeutig); Bestaetigen bindet 5103 an p-ben mit erhaltenem Bestand; Neu legt u5103 zusaetzlich an und laesst p-ben ohne Kennung', ist: { konflikte, ohneEntscheidung: rOhne, bestaetigt: rB.ok ? 'ok' : rB.text, benNachBestaetigung: benB, neu: neuN }, minimal: 'Lokaler Ben Hoffmann ohne Kennung; WebUntis 5103 Ben Hoffmann 2008-01-02.' };
  });

  await s.fallAsync('F1-15', 'funktion', 'Widerspruechliche belegte Kennungen in einer Zeile: harter Stopp, Bestaetigen verboten, Ueberspringen unveraendert', async () => {
    const d = basisDaten();
    const vor = zustand(d);
    const v = vorschau(d, basisZeile({ Lusd: 'L-5102', Vorname: 'Lina', Geburtsdatum: '06.05.2009', id: '5101' }));
    const b1 = versuch(() => bestaetigen(d, [v], { entscheidungen: [{ datei: 0, konflikt: 0, entscheidung: 'bestaetigen', kandidat: 'p-lara', felder: ['vorname'] }] }));
    const b2 = versuch(() => bestaetigen(d, [v], { entscheidungen: [{ datei: 0, konflikt: 0, entscheidung: 'ueberspringen' }] }));
    const ok = v.konflikte === 1 && v.konfliktListe[0].grund === 'kennung' && !b1.ok && /Widersprüchliche Kennungen/i.test(b1.text) && b2.ok && zustand(d) === vor &&
      person(d, 'p-lara').lusd === 'L-5101' && person(d, 'p-lina').lusd === 'L-5102';
    return { ok, soll: 'Zeile mit WebUntis-ID 5101 (Lara) und LUSD L-5102 (Lina): Kennungskonflikt; Bestaetigen wird abgewiesen, Ueberspringen laesst den Zustand vollstaendig gleich', ist: { konflikt: konfliktKurz(v), bestaetigen: { ok: b1.ok, text: b1.text }, ueberspringen: { ok: b2.ok, text: b2.text }, unveraendert: zustand(d) === vor } };
  });

  await s.fallAsync('F1-16', 'funktion', 'Fremde Kennung wird nicht uebertragen: freie WebUntis-Nummer an bestehender Person ist Kennungskonflikt', async () => {
    const d = basisDaten();
    const vor = zustand(d);
    const v = vorschau(d, basisZeile({ id: '7777' }));
    const a = dateienAnwenden(d, [w(v)]);
    const vFremd = vorschau(d, dateiZeile({ Nachname: 'Probe', Vorname: 'Lina', Geburtsdatum: '06.05.2009', Klasse: 'KBM 26-1', Lusd: 'L-5102', id: '7777' }));
    const ok = v.konflikte === 1 && v.konfliktListe[0].grund === 'kennung' && v.konfliktListe[0].kandidaten.includes('p-lara') && a === undefined &&
      vFremd.konflikte === 1 && vFremd.konfliktListe[0].grund === 'kennung' && zustand(d) === vor && person(d, 'p-lara').untisId === 5101 && person(d, 'p-lina').untisId === 5102 && person(d, 'p-lara').lusd === 'L-5101';
    return { ok, soll: 'Zweite WebUntis-Nummer 7777 an Lara oder Lina stoppt als Kennungskonflikt; keine Kennung wird auf eine andere Person uebertragen, Zustand unveraendert', ist: { laraFall: konfliktKurz(v), linaFall: konfliktKurz(vFremd), unveraendert: zustand(d) === vor } };
  });

  await s.fallAsync('F1-17', 'funktion', 'Zwei konkurrierende LUSD-Kennungen derselben Quelle: zwei getrennte Personen, keine stille Zusammenfuehrung', async () => {
    const ergebnisse: any[] = [];
    for (const reihenfolge of [['L-A', 'L-B'], ['L-B', 'L-A']]) {
      const d = basisDaten();
      const dateien = reihenfolge.map((lusd, i) => vorschau(d, dateiZeile({ Nachname: 'Zwilling', Vorname: 'Zora', Geburtsdatum: '01.02.2008', Klasse: 'KBM 26-1', Lusd: lusd, Schulmail: `zora.${i}@osz-lus.de` })));
      const r = dateienAnwenden(d, dateien.map((v) => w(v)));
      const personen = d.schueler.filter((x: any) => x.nachname === 'Zwilling').map((x: any) => ({ id: x.id, lusd: x.lusd, mail: x.mailDienst, kurse: personFakten(d, x.id).kurse }));
      ergebnisse.push({ reihenfolge, r, personen });
    }
    const ok = ergebnisse.every((e) => e.personen.length === 2 && e.personen.some((p: any) => p.lusd === 'L-A') && e.personen.some((p: any) => p.lusd === 'L-B') && e.personen.every((p: any) => p.id === `l-${p.lusd}`));
    return { ok, soll: 'Zwei verschiedene LUSD-Codes fuer gleiche Merkmale bedeuten zwei getrennte Personen (je eigene l-ID, eigenes Kuerzel); beide Reihenfolgen liefern dasselbe Ergebnis ohne Zusammenfuehrung', ist: ergebnisse, gegenprobe: 'F1-18: gleiche LUSD fuer zwei Personen stoppt' };
  });

  await s.fallAsync('F1-18', 'funktion', 'Eine freie LUSD-Kennung fuer zwei Personen: harter Stopp in einer und zwei Dateien, Gegenprobe mit zwei Kennungen', async () => {
    const ergebnisse: any[] = [];
    for (const modus of ['eine-datei', 'zwei-dateien']) {
      const d = basisDaten(); const vor = zustand(d);
      const r1 = dateiZeile({ Nachname: 'Eins', Vorname: 'Eva', Geburtsdatum: '01.02.2008', Klasse: 'KBM 26-1', Lusd: 'L-FREI' });
      const r2 = dateiZeile({ Nachname: 'Zwei', Vorname: 'Zoe', Geburtsdatum: '02.03.2008', Klasse: 'KBM 26-1', Lusd: 'L-FREI' });
      const vs = modus === 'eine-datei' ? [vorschau(d, r1, r2)] : [vorschau(d, r1), vorschau(d, r2)];
      const ausw = vs.map((v) => w(v));
      const lk = lusdKonflikt(ausw);
      const r = dateienAnwenden(d, ausw);
      ergebnisse.push({ modus, konflikt: lk ? { felder: lk.felder, dateien: lk.dateien } : null, ergebnis: r === undefined ? 'undefined' : r, personenMitFrei: d.schueler.filter((x: any) => x.lusd === 'L-FREI').length, unveraendert: zustand(d) === vor });
    }
    const dOk = basisDaten();
    const okV = [vorschau(dOk, dateiZeile({ Nachname: 'Eins', Vorname: 'Eva', Geburtsdatum: '01.02.2008', Klasse: 'KBM 26-1', Lusd: 'L-EINS' })), vorschau(dOk, dateiZeile({ Nachname: 'Zwei', Vorname: 'Zoe', Geburtsdatum: '02.03.2008', Klasse: 'KBM 26-1', Lusd: 'L-ZWEI' }))];
    const rOk = dateienAnwenden(dOk, okV.map((v) => w(v)));
    const ok = ergebnisse.every((e) => e.konflikt !== null && e.ergebnis === 'undefined' && e.personenMitFrei === 0 && e.unveraendert) && rOk !== undefined && dOk.schueler.filter((x: any) => x.lusd === 'L-EINS' || x.lusd === 'L-ZWEI').length === 2;
    return { ok, soll: 'Gleiche freie LUSD-Kennung fuer zwei verschiedene Personen stoppt in einer und in zwei Dateien vor jeder Anlage; mit zwei verschiedenen Kennungen entstehen beide Personen', ist: { faelle: ergebnisse, gegenprobe: { ergebnis: rOk, anzahl: dOk.schueler.filter((x: any) => x.lusd === 'L-EINS' || x.lusd === 'L-ZWEI').length } } };
  });

  await s.fallAsync('F1-19', 'funktion', 'Dieselbe Person ueber zwei gueltige Dateien mit je anderer Kennungsart: beide Reihenfolgen muessen gleich enden', async () => {
    const laeufe: any[] = [];
    for (const reihenfolge of ['lusd-zuerst', 'untis-zuerst']) {
      const d = basisDaten();
      const A = vorschau(d, dateiZeile({ Nachname: 'Zwei', Vorname: 'Zora', Geburtsdatum: '01.02.2008', Klasse: 'KBM 26-1', Lusd: 'L-ZWEI', Schulmail: 'zora.zwei@osz-lus.de' }));
      const B = vorschau(d, dateiZeile({ Nachname: 'Zwei', Vorname: 'Zora', Geburtsdatum: '01.02.2008', Klasse: 'KBM 26-1', Schulmail: 'zora.zwei@osz-lus.de', id: '5200' }));
      const dateien = (reihenfolge === 'lusd-zuerst' ? [A, B] : [B, A]).map((v) => w(v));
      const lk = lusdKonflikt(dateien);
      const r = dateienAnwenden(d, dateien);
      const neue = d.schueler.filter((x: any) => x.nachname === 'Zwei').map((x: any) => ({ id: x.id, lusd: x.lusd ?? null, mail: x.mailDienst, geburt: x.geburt, kurse: personFakten(d, x.id).kurse }));
      laeufe.push({ reihenfolge, lusdKonflikt: !!lk, ergebnis: r === undefined ? 'undefined' : r, neue });
    }
    const gleich = JSON.stringify(laeufe[0].neue) === JSON.stringify(laeufe[1].neue);
    const ok = gleich && laeufe.every((l) => l.ergebnis !== 'undefined' && l.neue.length === 1 && l.neue[0].lusd === 'L-ZWEI');
    return {
      ok, soll: 'Dieselbe Person (gleicher Name/Geburtstag/Klasse) aus LUSD-Datei und WebUntis-ID-Datei ergibt in beiden Reihenfolgen genau eine Person mit LUSD L-ZWEI, gleicher ID und gleichen Feldern',
      ist: { gleich, laeufe },
      auswirkung: 'Reihenfolgeabhaengiges Ergebnis: je nach Dateireihenfolge andere lokale Personen-ID und fehlender LUSD-Code; spaetere Abgleiche sehen die Person unterschiedlich.',
      minimal: 'Datei A: Zora Zwei, L-ZWEI, ohne WebUntis-ID. Datei B: Zora Zwei, id 5200, ohne LUSD. Reihenfolge A→B vs B→A.'
    };
  });

  await s.fallAsync('F1-20', 'funktion', 'Drei Dateien in allen sechs Reihenfolgen: Ergebnis darf nicht von der Reihenfolge abhaengen', async () => {
    const perms = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
    const laeufe: any[] = [];
    for (const perm of perms) {
      const d = basisDaten();
      const rows = [
        dateiZeile({ Nachname: 'Drei', Vorname: 'Dora', Geburtsdatum: '03.04.2008', Klasse: 'KBM 26-1', Lusd: 'L-DREI', Schulmail: 'dora.drei@osz-lus.de' }),
        dateiZeile({ Nachname: 'Drei', Vorname: 'Dora', Geburtsdatum: '03.04.2008', Klasse: 'KBM 26-1', Schulmail: 'dora.drei@osz-lus.de', id: '5301' }),
        dateiZeile({ Nachname: 'Drei', Vorname: 'Dora', Geburtsdatum: '03.04.2008', Klasse: 'KBM 26-1', Schulmail: 'dora.drei@osz-lus.de' })
      ];
      const dateien = perm.map((i) => w(vorschau(d, rows[i])));
      const lk = lusdKonflikt(dateien);
      const r = dateienAnwenden(d, dateien);
      const neue = d.schueler.filter((x: any) => x.nachname === 'Drei').map((x: any) => ({ id: x.id, lusd: x.lusd ?? null, mail: x.mailDienst, geburt: x.geburt, kurse: personFakten(d, x.id).kurse }));
      laeufe.push({ reihenfolge: perm.join(''), lusdKonflikt: !!lk, ergebnis: r === undefined ? 'undefined' : r, anzahl: neue.length, neue });
    }
    const erwartet = laeufe[0].neue;
    const abweichend = laeufe.filter((l) => JSON.stringify(l.neue) !== JSON.stringify(erwartet));
    const ok = abweichend.length === 0 && laeufe.every((l) => l.anzahl === 1 && l.neue[0].lusd === 'L-DREI' && l.neue[0].id === 'l-L-DREI');
    return {
      ok, soll: 'Drei gueltige Dateien (LUSD, WebUntis-ID, reine Namenszeile) derselben Person ergeben in allen sechs Reihenfolgen eine Person l-L-DREI mit LUSD, Mail und Geburtstag',
      ist: { anzahlReihenfolgen: laeufe.length, abweichende: abweichend.map((l) => l.reihenfolge), laeufe: laeufe.map((l) => ({ reihenfolge: l.reihenfolge, anzahl: l.anzahl, id: l.neue[0]?.id ?? null, lusd: l.neue[0]?.lusd ?? null, ergebnis: l.ergebnis })) },
      auswirkung: 'Bei vier von sechs Reihenfolgen entsteht eine Person ohne LUSD und mit anderer lokaler ID; bei LUSD an erster oder zweiter Stelle bleibt sie erhalten.',
      minimal: 'Drei Dateien fuer Dora Drei (L-DREI / id 5301 / ohne Kennung), gleiche Werte; Reihenfolgen 012 und 021 ergeben l-L-DREI, 102/120/201/210 ergeben x-kbm_26_1-drei-dora ohne LUSD.'
    };
  });

  await s.fallAsync('F1-21', 'funktion', 'Identische Duplikate: zwei gleiche Dateien ergeben eine Person und einen Kurseintrag', async () => {
    const laeufe: any[] = [];
    for (const gleich of [true, false]) {
      const d = basisDaten();
      const v1 = vorschau(d, dateiZeile({ Nachname: 'Doppelt', Vorname: 'Dana', Geburtsdatum: '07.07.2008', Klasse: 'KBM 26-1', Lusd: 'L-DOP', Schulmail: 'dana@osz-lus.de' }));
      const v2 = gleich ? vorschau(d, dateiZeile({ Nachname: 'Doppelt', Vorname: 'Dana', Geburtsdatum: '07.07.2008', Klasse: 'KBM 26-1', Lusd: 'L-DOP', Schulmail: 'dana@osz-lus.de' })) : vorschau(d, dateiZeile({ Nachname: 'Doppelt', Vorname: 'Dana', Geburtsdatum: '07.07.2008', Klasse: 'KBM 26-1', Lusd: 'L-DOP', Schulmail: 'dana@osz-lus.de' }));
      const r = dateienAnwenden(d, [w(v1), w(v2)]);
      const dana = d.schueler.filter((x: any) => x.nachname === 'Doppelt');
      const kurs = d.kurse.find((k: any) => k.id === KURSE.eng).schueler.filter((id: string) => id === 'l-L-DOP');
      laeufe.push({ reihenfolge: gleich ? 'gleich-gleich' : 'vorschau1-vorschau2', r, anzahl: dana.length, ids: dana.map((x: any) => x.id), kursEintraege: kurs.length });
    }
    const ok = laeufe.every((l) => l.anzahl === 1 && l.ids[0] === 'l-L-DOP' && l.kursEintraege === 1 && l.r !== undefined);
    return { ok, soll: 'Zwei identische Dateien (oder zwei Vorschauen derselben Datei) ergeben eine Person l-L-DOP und je einen Kurseintrag; keine Doppelanlage', ist: laeufe };
  });

  await s.fallAsync('F1-22', 'funktion', 'Schreibvarianten: Mueller/Müller und Anna-Lena/Anna Lena treffen dieselbe Person ohne Neuanlage', async () => {
    const d = basisDaten();
    d.schueler.push({ id: 'p-mue', untisId: 5110, lusd: 'L-5110', vorname: 'Anna-Lena', nachname: 'Müller', geburt: '2009-02-03', geschlecht: 'w', mailDienst: 'anna-lena.mueller@osz-lus.de', nta: '', klasse: 'KBM 26-1', klasseSicher: true });
    d.kurse.find((k: any) => k.id === KURSE.eng).schueler.push('p-mue');
    const varianten = [
      { Nachname: 'Müller', Vorname: 'Anna-Lena', Geburtsdatum: '03.02.2009' },
      { Nachname: 'Mueller', Vorname: 'Anna Lena', Geburtsdatum: '03.02.2009' },
      { Nachname: 'MÜLLER', Vorname: 'anna-lena', Geburtsdatum: '03.02.2009' },
      { Nachname: 'Muller', Vorname: 'Anna Lena', Geburtsdatum: '03.02.2009' }
    ];
    const ergebnisse = varianten.map((row) => {
      const dd = kopie(d);
      const v = vorschau(dd, dateiZeile({ ...row, Klasse: 'KBM 26-1' }));
      const a = dateienAnwenden(dd, [w(v)]);
      return { row, treffer: v.treffer.map((t: any) => t.schuelerId), konflikte: v.konflikte, neu: v.neu.length, anzahl: dd.schueler.filter((x: any) => nameSchluessel(x.nachname) === nameSchluessel('Müller') && nameSchluessel(x.vorname) === nameSchluessel('Anna-Lena')).length, angewendet: a };
    });
    const ok = ergebnisse.every((e) => e.konflikte === 0 && e.treffer.length === 1 && e.treffer[0] === 'p-mue' && e.neu === 0 && e.anzahl === 1 && e.angewendet !== undefined);
    return { ok, soll: 'Schreibvarianten mit Umlaut/Umschrift/Bindestrich/Leerzeichen treffen dieselbe Person ueber die Namensnormalisierung, ohne Neuanlage', ist: ergebnisse };
  });

  await s.fallAsync('F1-23', 'funktion', 'Namenskorrektur per Datei: einzelner Vorname mit gleichem Geburtstag wird still nicht uebernommen', async () => {
    const d = basisDaten();
    const v = vorschau(d, dateiZeile({ Nachname: 'Probe', Vorname: 'Larissa', Geburtsdatum: '04.03.2008', Klasse: 'KBM 26-1', Lusd: 'L-5101', Schulmail: 'larissa.probe@osz-lus.de' }));
    const vorName = `${person(d, 'p-lara').vorname} ${person(d, 'p-lara').nachname}`;
    const a = dateienAnwenden(d, [w(v)]);
    const nach = person(d, 'p-lara');
    const ok = nach.vorname === 'Larissa' && nach.nachname === 'Probe';
    return {
      ok,
      soll: 'Eine Datei mit gleicher LUSD-Kennung, gleichem Geburtstag und neuem Vornamen (Larissa statt Lara) ist eine legitime Namenskorrektur und muss uebernommen oder als Konflikt sichtbar werden; stilles Ignorieren ist nicht zulaessig',
      ist: { vorschau: konfliktKurz(v), angewendet: a, vorName, nachName: `${nach.vorname} ${nach.nachname}`, mail: nach.mailDienst, lusd: nach.lusd, id: nach.id, angesagt: 'Vorschau zaehlt 1 Treffer und 0 Konflikte, aendert aber den Namen nicht' },
      auswirkung: 'Legitime Namenskorrektur aus einer Datei wird als Treffer gemeldet, aber nicht angewendet; die Bedienperson glaubt an eine uebernommene Korrektur, der alte Name bleibt.',
      minimal: 'Lara Probe (L-5101, Geburt 2008-03-04) + Datei L-5101 Larissa Probe 2008-03-04. Ergebnis: zugeordnet 1, Nachname/Vorname unveraendert Lara Probe.'
    };
  });

  await s.fallAsync('F1-24', 'funktion', 'Namenskorrektur beider Namensteile: Konflikt und bewusste Bestaetigung aktualisiert nur den Namen', async () => {
    const d = basisDaten();
    const v = vorschau(d, dateiZeile({ Nachname: 'Probe-Neu', Vorname: 'Larissa', Geburtsdatum: '04.03.2008', Klasse: 'KBM 26-1', Lusd: 'L-5101', Schulmail: 'larissa.probe@osz-lus.de' }));
    const vor = personFakten(d, 'p-lara');
    const b = bestaetigen(d, [v], { entscheidungen: [{ datei: 0, konflikt: 0, entscheidung: 'bestaetigen', kandidat: 'p-lara', felder: ['vorname', 'nachname'] }] });
    const nach = personFakten(d, 'p-lara');
    const ok = v.konflikte === 1 && v.konfliktListe[0].grund === 'identitaet' && nach.id === 'p-lara' && nach.vorname === 'Larissa' && nach.nachname === 'Probe-Neu' && nach.geburt === vor.geburt && nach.lusd === vor.lusd && nach.untisId === vor.untisId && nach.mail === vor.mail && JSON.stringify(nach.noten) === JSON.stringify(vor.noten) && nach.notizen.join() === vor.notizen.join() && nach.sitzplaetze.join() === vor.sitzplaetze.join();
    return { ok, soll: 'Gleichzeitige Aenderung beider Namensbestandteile bei gleichem Geburtstag stoppt als Identitaetskonflikt; Bestaetigen mit Feldern Vorname/Nachname aktualisiert nur diese, Bestand bleibt bei p-lara', ist: { vorschau: konfliktKurz(v), ergebnis: b, vor, nach }, minimal: 'Lara Probe -> Larissa Probe-Neu bei gleichem Geburtstag und L-5101.' };
  });

  await s.fallAsync('F1-25', 'funktion', 'Klassenwechsel: Datei aktualisiert Klasse, räumt alte Kurse auf, naechster Abgleich traegt neu ein, Bestand bleibt', async () => {
    const d = basisDaten();
    const vorLina = personFakten(d, 'p-lina'), vorUwe = personFakten(d, 'p-unb');
    const v = vorschau(d, dateiZeile({ Nachname: 'Probe', Vorname: 'Lara', Geburtsdatum: '04.03.2008', Klasse: 'KBM 26-2', Lusd: 'L-5101', Schulmail: 'lara.neu@osz-lus.de' }));
    const a = dateienAnwenden(d, [w(v)]);
    const raus = falscheKlasseEntfernen(d);
    const mitten = personFakten(d, 'p-lara');
    const p = standardPaket(d);
    const k62 = p.kurse.find((k: any) => k.klasseId === 62);
    if (k62) k62.schueler.add(5101);
    p.schueler = p.schueler.map((u: any) => u.untisId === 5101 ? { ...u, klasse: 'KBM 26-2' } : u);
    p.stammdaten = p.stammdaten.map((t: string) => t.startsWith('id\t') && t.includes('\tKBM 26-2\t') ? t + '\n5101\tLara\tProbe\tKBM 26-2\t2008-03-04\t' : t);
    const sync = versuch(() => geprueftUebernehmen(d, p, WEB_OPT, () => true));
    const nach = personFakten(d, 'p-lara');
    const ok = v.konflikte === 0 && v.treffer.length === 1 && a !== undefined && mitten.klasse === 'KBM 26-2' && mitten.klasseSicher === true && mitten.kurse.join() === 'k-manuell' && mitten.noten.length === 3 && mitten.notizen.join() === 'n-lara' &&
      sync.ok && nach.kurse.includes('k-eng2') && nach.kurse.includes('k-manuell') && !nach.kurse.includes('k-eng') && nach.untisId === 5101 && nach.lusd === 'L-5101' &&
      JSON.stringify(personFakten(d, 'p-lina')) === JSON.stringify(vorLina) && JSON.stringify(personFakten(d, 'p-unb')) === JSON.stringify(vorUwe);
    return { ok, soll: 'Datei mit L-5101 und Klasse KBM 26-2 setzt klasse/klasseSicher, entfernt aus alten WebUntis-Kursen (nicht aus manuellem Kurs), erhaelt Noten/Notiz; naechster Vollabgleich traegt in KBM 26-2 ein; Lina/Uwe unveraendert', ist: { vorschau: konfliktKurz(v), angewendet: a, entfernt: raus, nachDatei: { klasse: mitten.klasse, kurse: mitten.kurse, noten: mitten.noten.length, notizen: mitten.notizen }, syncOk: sync.ok, syncText: sync.text.slice(0, 120), nachSync: { klasse: nach.klasse, kurse: nach.kurse, noten: nach.noten, sitzplaetze: nach.sitzplaetze } }, gegenprobe: 'F1-24 Namenskorrektur' };
  });

  await s.fallAsync('F1-26', 'funktion', 'Schulwechsel mit Identitaetskonflikt: pauschale Zustimmung aendert nichts', async () => {
    const d = basisDaten();
    const p = standardPaket(d);
    p.schueler = p.schueler.map((u: any) => u.untisId === 5101 ? { ...u, vorname: 'Fremde', nachname: 'Person', geburt: '2001-01-01' } : u);
    p.stammdaten = p.stammdaten.map((t: string) => t.replace(/5101\tLara\tProbe\tKBM 26-1\t2008-03-04/, '5101\tFremde\tPerson\tKBM 26-1\t2001-01-01'));
    const vor = zustand(d);
    let gefragt = 0;
    const r = versuch(() => geprueftUebernehmen(d, kopie(p), { ...WEB_OPT, schule: 'andere-schule' }, () => { gefragt++; return true; }));
    const ok = !r.ok && gefragt === 0 && zustand(d) === vor && person(d, 'p-lara').untisId === 5101 && person(d, 'p-lara').vorname === 'Lara';
    return { ok, soll: 'Bei geaenderter Schule und widerspruechlicher Identitaet stoppt der Abgleich vor jeder Rueckfrage und vor jeder Aenderung; eine allgemeine Zustimmung beseitigt den Identitaetskonflikt nicht', ist: { gestoppt: !r.ok, text: r.text, gefragt, unveraendert: zustand(d) === vor }, minimal: 'Schule wechselt; 5101 heisst dort Fremde Person 2001-01-01 statt Lara Probe 2008-03-04.' };
  });

  await s.fallAsync('F1-27', 'funktion', 'Schulwechsel ohne Identitaetskonflikt: Warnung und ausdrueckliche Bestaetigung, Nein behaelt alten Stand', async () => {
    const basis = basisDaten(); const vor = zustand(basis);
    const p = standardPaket(basis);
    const dOhne = kopie(basis);
    const rOhne = versuch(() => geprueftUebernehmen(dOhne, kopie(p), { ...WEB_OPT, schule: 'andere-schule' }));
    const dNein = kopie(basis);
    const rNein = versuch(() => geprueftUebernehmen(dNein, kopie(p), { ...WEB_OPT, schule: 'andere-schule' }, () => false));
    const dJa = kopie(basis); let text = '';
    const rJa = versuch(() => geprueftUebernehmen(dJa, kopie(p), { ...WEB_OPT, schule: 'andere-schule' }, (t) => { text = t; return true; }));
    const ok = !rOhne.ok && /Schule oder Benutzerkonto hat sich geändert/.test(rOhne.text) && !rNein.ok && /Bisheriger Stand beibehalten/i.test(rNein.text) && /Schule oder Benutzerkonto hat sich geändert/.test(rNein.text) &&
      zustand(dOhne) === vor && zustand(dNein) === vor && rJa.ok && /Schule oder Benutzerkonto hat sich geändert/.test(text) && dJa.schueler.length === basis.schueler.length;
    return { ok, soll: 'Bei gleicher Identitaet, aber anderer Schule: ohne Antwort Stopp, bei Nein alter Stand unveraendert, bei Ja Uebernahme erst nach sichtbarer Warnung', ist: { ohne: { ok: rOhne.ok, text: rOhne.text.slice(0, 200) }, nein: { ok: rNein.ok, text: rNein.text.slice(0, 240) }, ja: { ok: rJa.ok, warnText: text.slice(0, 160), schueler: dJa.schueler.length } } };
  });

  await s.fallAsync('F1-28', 'funktion', 'Echte zweite Person mit gleichen Merkmalen: gleiche Eingangsdaten, zwei Interpretationen, sichere Entscheidungen', async () => {
    const basis = basisDaten();
    const p = standardPaket(basis);
    p.schueler = p.schueler.map((u: any) => u.untisId === 5101 ? { ...u, untisId: 5999 } : u);
    for (const k of p.kurse) if (k.schueler.has(5101)) { k.schueler.delete(5101); k.schueler.add(5999); }
    p.stammdaten = p.stammdaten.map((t: string) => t.replaceAll('5101', '5999'));
    const kon = identitaetsKonflikte(basis, p).map((k: any) => ({ id: k.untisId, art: k.art, lokalIds: k.lokalIds }));
    const vor = zustand(basis);
    const dOhne = kopie(basis);
    const rOhne = versuch(() => geprueftUebernehmen(dOhne, kopie(p), WEB_OPT));
    const dId = kopie(basis);
    const rId = versuch(() => geprueftUebernehmen(dId, kopie(p), WEB_OPT, () => true, [{ untisId: 5999, entscheidung: 'bestaetigen', lokalId: 'p-lara', felder: ['vorname', 'nachname', 'geburt', 'geschlecht', 'klasse'] }] as any));
    const dNeu = kopie(basis);
    const rNeu = versuch(() => geprueftUebernehmen(dNeu, kopie(p), WEB_OPT, () => true, [{ untisId: 5999, entscheidung: 'neu' }] as any));
    const laraId = personFakten(dId, 'p-lara');
    const laraNeu = personFakten(dNeu, 'p-lara');
    const zweite = dNeu.schueler.filter((x: any) => x.vorname === 'Lara' && x.nachname === 'Probe').map((x: any) => ({ id: x.id, untisId: x.untisId ?? null }));
    const ok = kon.length === 1 && kon[0].art === 'id_wechsel' && kon[0].lokalIds.includes('p-lara') && !rOhne.ok && zustand(dOhne) === vor &&
      rId.ok && laraId.untisId === 5999 && laraId.notizen.join() === 'n-lara' && laraId.noten.includes('k-eng:l1:p-lara=9') &&
      rNeu.ok && laraNeu.untisId === 5101 && laraNeu.notizen.join() === 'n-lara' && zweite.length === 2 && zweite.some((x: any) => x.id === 'p-lara' && x.untisId === 5101) && zweite.some((x: any) => x.id === 'u5999' && x.untisId === 5999);
    return { ok, soll: 'Gleiches Paket (5101 fehlt, 5999 mit identischem Namen/Geburtstag) ist ohne Entscheidung gesperrt und bietet zwei getrennte sichere Wege: Bestaetigen = ID-Wechsel derselben Person, Neu = echte zweite Person ohne Verlust des alten Bestands', ist: { konflikte: kon, ohneEntscheidung: { ok: rOhne.ok, text: rOhne.text.slice(0, 140), unveraendert: zustand(dOhne) === vor }, alsIdWechsel: { ok: rId.ok, lara: { untisId: laraId.untisId, notiz: laraId.notizen, note: laraId.noten } }, alsZweitePerson: { ok: rNeu.ok, lara: { untisId: laraNeu.untisId }, personen: zweite } }, minimal: 'Alt 5101 Lara Probe 2008-03-04; Paket bringt nur 5999 Lara Probe 2008-03-04.' };
  });

  await s.fallAsync('F1-29', 'funktion', 'Absichtliche Neuanlage bleibt nach dem naechsten Vollabgleich getrennt', async () => {
    const d = basisDaten();
    // Zweite Lara mit eigener LUSD-Kennung (nach Regel: anderer LUSD = andere Person) ueber Datei anlegen.
    const v = vorschau(d, dateiZeile({ Nachname: 'Probe', Vorname: 'Lara', Geburtsdatum: '04.03.2008', Klasse: 'KBM 26-1', Lusd: 'L-9999', Schulmail: 'lara.zweit@osz-lus.de' }));
    const a = dateienAnwenden(d, [w(v)]);
    const zweite = d.schueler.find((x: any) => x.lusd === 'L-9999');
    // Naechster Vollabgleich enthaelt beide WebUntis-Nummern.
    const p = standardPaket(d);
    p.schueler.push({ untisId: 7777, vorname: 'Lara', nachname: 'Probe', geschlecht: 'w', geburt: '2008-03-04', klasse: 'KBM 26-1' });
    for (const k of p.kurse) if (k.klasseId === 61) k.schueler.add(7777);
    p.stammdaten = p.stammdaten.map((t: string) => t.startsWith('id\t') && t.includes('\tKBM 26-1\t') ? t + '\n7777\tLara\tProbe\tKBM 26-1\t2008-03-04\t' : t);
    const kon = identitaetsKonflikte(d, p).map((k: any) => ({ id: k.untisId, art: k.art }));
    const r = versuch(() => geprueftUebernehmen(d, p, WEB_OPT, () => true));
    const alle = d.schueler.filter((x: any) => x.vorname === 'Lara' && x.nachname === 'Probe').map((x: any) => ({ id: x.id, lusd: x.lusd ?? null, untisId: x.untisId ?? null, notizen: personFakten(d, x.id).notizen, noten: personFakten(d, x.id).noten }));
    const ok = a !== undefined && !!zweite && kon.length === 0 && r.ok && alle.length === 2 &&
      alle.some((x: any) => x.id === 'p-lara' && x.untisId === 5101 && x.lusd === 'L-5101' && x.notizen.join() === 'n-lara') &&
      alle.some((x: any) => x.id === zweite.id && x.untisId === 7777 && x.lusd === 'L-9999' && x.notizen.length === 0);
    return { ok, soll: 'Die absichtliche zweite Lara (L-9999) bleibt nach dem Vollabgleich mit 5101 und 7777 getrennt: erste Lara behaelt 5101/L-5101/Notiz/Note, zweite bekommt 7777 und behaelt L-9999, keine dritte Person', ist: { angelegt: zweite?.id ?? null, konflikte: kon, sync: r.ok ? 'ok' : r.text.slice(0, 140), personen: alle } };
  });

  await s.fallAsync('F1-30', 'funktion', 'WebUntis: zwei neue Nummern mit gleichen Merkmalen sind mehrfach und nur bewusst als zwei Personen anlegbar', async () => {
    const d = basisDaten();
    const p = standardPaket(d);
    p.schueler.push({ untisId: 5701, vorname: 'Zwilling', nachname: 'Ohne', geschlecht: 'w', klasse: 'KBM 26-1' }, { untisId: 5702, vorname: 'Zwilling', nachname: 'Ohne', geschlecht: 'w', klasse: 'KBM 26-1' });
    for (const k of p.kurse) if (k.klasseId === 61) { k.schueler.add(5701); k.schueler.add(5702); }
    p.stammdaten = p.stammdaten.map((t: string) => t.startsWith('id\t') && t.includes('\tKBM 26-1\t') ? t + '\n5701\tZwilling\tOhne\tKBM 26-1\t\t\n5702\tZwilling\tOhne\tKBM 26-1\t\t' : t);
    const kon = identitaetsKonflikte(d, p).map((k: any) => ({ id: k.untisId, art: k.art, weitere: k.weitereUntisIds }));
    const vor = zustand(d);
    const dOhne = kopie(d); const rOhne = versuch(() => geprueftUebernehmen(dOhne, kopie(p), WEB_OPT));
    const dNeu = kopie(d);
    const rNeu = versuch(() => geprueftUebernehmen(dNeu, kopie(p), WEB_OPT, () => true, [{ untisId: 5701, entscheidung: 'neu' }, { untisId: 5702, entscheidung: 'neu' }] as any));
    const dSkip = kopie(d);
    const rSkip = versuch(() => geprueftUebernehmen(dSkip, kopie(p), WEB_OPT, () => true, [{ untisId: 5701, entscheidung: 'neu' }, { untisId: 5702, entscheidung: 'ueberspringen' }] as any));
    const neu = dNeu.schueler.filter((x: any) => x.vorname === 'Zwilling').map((x: any) => ({ id: x.id, untisId: x.untisId, geburt: x.geburt }));
    const ok = kon.length === 2 && kon.every((k: any) => k.art === 'mehrfach') && !rOhne.ok && zustand(dOhne) === vor &&
      rNeu.ok && neu.length === 2 && neu.some((x: any) => x.id === 'u5701') && neu.some((x: any) => x.id === 'u5702') && neu.every((x: any) => x.geburt === '') &&
      !rSkip.ok && /übersprungen/i.test(rSkip.text) && zustand(dSkip) === vor;
    return { ok, soll: 'Zwei neue WebUntis-Nummern mit identischem Namen ohne Geburtstag loesen mehrfach-Konflikte aus; ohne Entscheidung Stopp; nur bewusstes Neu fuer beide legt zwei Personen an; Ueberspringen ist verboten', ist: { konflikte: kon, ohne: { ok: rOhne.ok, text: rOhne.text.slice(0, 120) }, neuBeide: { ok: rNeu.ok, personen: neu }, skip: { ok: rSkip.ok, text: rSkip.text.slice(0, 160) } } };
  });

  await s.fallAsync('F1-31', 'funktion', 'Zwei Dateien mit verschiedenen Kennungsarten und widerspruechlichen Feldwerten: stiller Reihenfolge-Einfluss', async () => {
    const laeufe: any[] = [];
    for (const reihenfolge of ['lusd-zuerst', 'untis-zuerst']) {
      const d = basisDaten();
      const A = vorschau(d, dateiZeile({ Nachname: 'Quelle', Vorname: 'Quinn', Geburtsdatum: '01.02.2008', Klasse: 'KBM 26-1', Lusd: 'L-Q', Schulmail: 'quinn.a@osz-lus.de', Geschlecht: 'w', Nachteilsausgleich: 'ja' }));
      const B = vorschau(d, dateiZeile({ Nachname: 'Quelle', Vorname: 'Quinn', Geburtsdatum: '01.02.2008', Klasse: 'KBM 26-1', Schulmail: 'quinn.b@osz-lus.de', Geschlecht: 'm', Nachteilsausgleich: 'nein', id: '5500' }));
      const dateien = (reihenfolge === 'lusd-zuerst' ? [A, B] : [B, A]).map((v) => w(v));
      const lk = lusdKonflikt(dateien);
      const r = dateienAnwenden(d, dateien);
      const personen = d.schueler.filter((x: any) => x.nachname === 'Quelle').map((x: any) => ({ id: x.id, mail: x.mailDienst, geschlecht: x.geschlecht, nta: x.nta ?? '', lusd: x.lusd ?? null }));
      laeufe.push({ reihenfolge, lusdKonflikt: !!lk, ergebnis: r === undefined ? 'undefined' : r, personen });
    }
    const ok = laeufe.every((l) => l.ergebnis !== 'undefined' && l.personen.length === 1 && l.personen[0].mail === 'quinn.a@osz-lus.de' && l.personen[0].lusd === 'L-Q' && l.personen[0].geschlecht === 'w');
    return {
      ok, soll: 'Zwei Quellen mit verschiedenen Werten fuer dasselbe Feld muessen als Konflikt stoppen oder in beiden Reihenfolgen dasselbe Ergebnis liefern; stilles Gewinnen der zuerst gelesenen Datei ist unzulaessig',
      ist: { gleich: JSON.stringify(laeufe[0].personen) === JSON.stringify(laeufe[1].personen), laeufe },
      auswirkung: 'Schulmail, Geschlecht und Nachteilsausgleich kommen je nach Dateireihenfolge von verschiedener Quelle; die zweite Quelle wird still verworfen (Datei 2: 0 zugeordnet, 0 neu).',
      minimal: 'Datei A: Quinn Quelle, L-Q, quinn.a@, w, NTA ja. Datei B: Quinn Quelle, id 5500, quinn.b@, m, NTA nein. A→B ergibt quinn.a/w/L-Q; B→A ergibt quinn.b/m/ohne LUSD.'
    };
  });

  await s.fallAsync('F1-32', 'funktion', 'Bestehende Person ueber zwei Dateien mit je anderer Kennungsart: gleiche Werte beide Reihenfolgen, widerspruechliche Werte stoppen', async () => {
    const ergebnisse: any[] = [];
    for (const reihenfolge of ['lusd-zuerst', 'untis-zuerst']) {
      const d = basisDaten();
      const A = vorschau(d, dateiZeile({ Nachname: 'Probe', Vorname: 'Lara', Geburtsdatum: '04.03.2008', Klasse: 'KBM 26-1', Lusd: 'L-5101', Schulmail: 'lara.gleich@osz-lus.de' }));
      const B = vorschau(d, dateiZeile({ Nachname: 'Probe', Vorname: 'Lara', Geburtsdatum: '04.03.2008', Klasse: 'KBM 26-1', Schulmail: 'lara.gleich@osz-lus.de', id: '5101' }));
      const dateien = (reihenfolge === 'lusd-zuerst' ? [A, B] : [B, A]).map((v) => w(v));
      const r = dateienAnwenden(d, dateien);
      const lara = personFakten(d, 'p-lara');
      ergebnisse.push({ reihenfolge, art: 'gleich', angewendet: r === undefined ? 'undefined' : r, lara: { id: lara.id, mail: lara.mail, notizen: lara.notizen, noten: lara.noten } });
    }
    const dKon = basisDaten(); const vor = zustand(dKon);
    const A2 = vorschau(dKon, dateiZeile({ Nachname: 'Probe', Vorname: 'Lara', Geburtsdatum: '04.03.2008', Klasse: 'KBM 26-1', Lusd: 'L-5101', Schulmail: 'lara.a@osz-lus.de' }));
    const B2 = vorschau(dKon, dateiZeile({ Nachname: 'Probe', Vorname: 'Lara', Geburtsdatum: '04.03.2008', Klasse: 'KBM 26-1', Schulmail: 'lara.b@osz-lus.de', id: '5101' }));
    const rKon = dateienAnwenden(dKon, [w(A2), w(B2)]);
    const ok = ergebnisse.every((e) => e.lara.id === 'p-lara' && e.lara.mail === 'lara.gleich@osz-lus.de' && e.lara.notizen.join() === 'n-lara' && e.lara.noten.length === 3) && rKon === undefined && zustand(dKon) === vor && person(dKon, 'p-lara').mailDienst === 'lara.probe@osz-lus.de';
    return { ok, soll: 'Dieselbe bestehende Person ueber WebUntis-ID und LUSD in zwei Dateien: gleiche Feldwerte werden in beiden Reihenfolgen uebernommen; verschiedene Mail-Werte stoppen vor jeder Aenderung (feld_widerspruch)', ist: { gleich: ergebnisse, widerspruch: { ergebnis: rKon === undefined ? 'undefined' : rKon, unveraendert: zustand(dKon) === vor, mailNachher: person(dKon, 'p-lara').mail }, pruef: { jedeGleich: ergebnisse.every((e) => e.lara.id === 'p-lara' && e.lara.mail === 'lara.gleich@osz-lus.de' && e.lara.notizen.join() === 'n-lara' && e.lara.noten.length === 3), rKonUndef: rKon === undefined, unveraendert: zustand(dKon) === vor, mailOriginal: person(dKon, 'p-lara').mail === 'lara.probe@osz-lus.de' } } };
  });
}
