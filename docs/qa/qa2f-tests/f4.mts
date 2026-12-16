// QA 2F · F4: Bewertung der 14 auffaelligen Faelle aus dem unveraenderten QA-2C-Pruefsatz.
// Der urspruengliche Status bleibt erhalten; daneben steht der neue unabhaengige Nachweis.
// Lauf des unveraenderten Pruefsatzes auf 4b94a8c (Node 24.24.0, TZ Europe/Berlin, Seed 20261216):
// 183 bestanden, 4 Fehler, 10 fachlich offen, 0 blockiert (Exit 1).
import { FallSammler } from './fall.mts';
import {
  basisDaten, kopie, person, personFakten, zustand, versuch, versuchAsync, dateiText, dateiZeile, HEUTE,
  WEB_OPT, standardPaket, KURSE, HALBJAHR_VON, machSitzung, miniWelt, standardPlan
} from './hilfen.mts';
import { stammdatenPruefen, dateienAnwenden, bestaetigen, lusdKonflikt } from '../../../app/src/lib/stammdaten.ts';
import { datencheck, geprueftUebernehmen } from '../../../app/src/lib/untisimport/datencheck.ts';
import { identitaetsKonflikte, identitaetsPlan } from '../../../app/src/lib/untisimport/identitaet.ts';
import { holen } from '../../../app/src/lib/untisimport/abruf.ts';
import { uhrEin, uhrAus, uhr } from './hilfen.mts';

const w = (v: any) => ({ v, opt: { aufnehmen: Object.fromEntries(v.neu.map((g: any) => [g.kursId, g.zeilen.map((_: any, i: number) => i)])) } });
const vorschau = (d: any, ...zeilen: any[]) => stammdatenPruefen(d, dateiText(...zeilen), undefined, HEUTE);

function webMitPaket(d0: any, mod: (p: any) => void, opt: any = {}) {
  const d = kopie(d0);
  const p = standardPaket(d, opt);
  mod(p);
  const vor = zustand(d);
  return { d, p, vor };
}

export async function laufeF4(s: FallSammler): Promise<void> {
  await s.fallAsync('F4-C01-01', 'altpruefung', 'C01-01: einzige Abweichung B4-10 ist die sichere Geburtsdatum-Sperre bei gleicher Kennung (Regression vs. Sicherheitsgewinn)', async () => {
    const d = basisDaten();
    const vor = zustand(d);
    const v = vorschau(d, dateiZeile({ Nachname: 'Probe', Vorname: 'Lara', Geburtsdatum: '06.05.2009', Klasse: 'KBM 26-1', Lusd: 'L-5101', id: '5101' }));
    const a = dateienAnwenden(d, [w(v)]);
    const unveraendert = zustand(d) === vor;
    const b = versuch(() => bestaetigen(d, [v], { entscheidungen: [{ datei: 0, konflikt: 0, entscheidung: 'bestaetigen', kandidat: 'p-lara', felder: ['geburt'] }] }));
    const nach = personFakten(d, 'p-lara');
    const ok = v.konflikte === 1 && v.konfliktListe[0].grund === 'geburt' && (a === undefined || (Array.isArray(a) && a.every((x: any) => x.neu === 0 && x.zugeordnet === 0))) && unveraendert && b.ok && nach.geburt === '2009-05-06' && nach.id === 'p-lara' && nach.notizen.join() === 'n-lara' && nach.noten.includes('k-eng:l1:p-lara=9') && nach.lusd === 'L-5101';
    return {
      ok, origStatus: 'Fehler',
      soll: 'Historischer Fall B4-10 erwartete automatische Geburtsdatum-Korrektur bei gleicher Kennung. Im 120er-Satz sind 24 alte Fehler behoben, B4-10 ist die einzige neue Regression (stiller Konflikt/Stopp statt stiller Uebernahme). Neuer Nachweis: Die Aenderung stoppt sicher (Konflikt geburt), Bestand unveraendert; eine ausdrueckliche Bestaetigung nur des Geburtsdatums korrigiert sauber bei p-lara',
      ist: { alterStatusC0101: 'Fehler: 120er-Satz auf 4b94a8c 112 bestanden, 6 Fehler, 2 offen gegen Referenz 89/29/2 (24 alte Fehler behoben, 1 neue Regression B4-10, 5 unveraendert fehlerhaft B4-07/B6-03/B6-06/B6-07/B8-V7, 2 offen B5-99/B7-01)', neuerNachweis: { vorschau: { konflikte: v.konflikte, grund: v.konfliktListe?.[0]?.grund, kandidaten: v.konfliktListe?.[0]?.kandidaten }, dateienAnwenden: a === undefined ? 'undefined' : a, unveraendert, bestaetigt: b.ok, geburtDanach: nach.geburt, id: nach.id, bestandUnveraendert: nach.notizen.join() === 'n-lara' } },
      auswirkung: 'B4-10 ist eine gewollte Sicherheitsverschaerfung (Identitaetsschutz); die alte Erwartung automatischer Uebernahme ist ueberholt. Ein automatischer Import nimmt die Geburtsdatum-Aenderung nicht mehr still vor.',
      minimal: 'Lokale Lara (5101, 2008-03-04) + Datei 5101 Lara Probe 2009-05-06: Konflikt statt automatischer Korrektur.'
    };
  });

  await s.fallAsync('F4-C02-29', 'altpruefung', 'C02-29: echte zweite Person mit gleichen Merkmalen bleibt nicht dauerhaft gesperrt (Entscheidung Neu)', async () => {
    const basis = basisDaten();
    const baue = () => {
      const p = standardPaket(basis);
      p.schueler = p.schueler.map((u: any) => u.untisId === 5101 ? { ...u, untisId: 5999 } : u);
      for (const k of p.kurse) if (k.schueler.has(5101)) { k.schueler.delete(5101); k.schueler.add(5999); }
      p.stammdaten = p.stammdaten.map((t: string) => t.replaceAll('5101', '5999'));
      return p;
    };
    const dOhne = kopie(basis); const vor = zustand(dOhne);
    const rOhne = versuch(() => geprueftUebernehmen(dOhne, baue(), WEB_OPT));
    const dNeu = kopie(basis);
    const rNeu = versuch(() => geprueftUebernehmen(dNeu, baue(), WEB_OPT, () => true, [{ untisId: 5999, entscheidung: 'neu' }] as any));
    const personen = dNeu.schueler.filter((x: any) => x.vorname === 'Lara' && x.nachname === 'Probe').map((x: any) => ({ id: x.id, untisId: x.untisId ?? null, notiz: personFakten(dNeu, x.id).notizen.length }));
    // Wiederholung mit beiden Nummern: kein neuer Konflikt, getrennt
    const pDanach = standardPaket(dNeu);
    pDanach.schueler = pDanach.schueler.filter((u: any) => u.untisId !== 5101 || u.vorname !== 'Lara');
    const konDanach = identitaetsKonflikte(dNeu, pDanach).map((k: any) => ({ id: k.untisId, art: k.art }));
    const ok = !rOhne.ok && zustand(dOhne) === vor && rNeu.ok && personen.length === 2 && personen.some((x: any) => x.id === 'p-lara' && x.untisId === 5101 && x.notiz === 1) && personen.some((x: any) => x.id === 'u5999' && x.untisId === 5999 && x.notiz === 0);
    return {
      ok, origStatus: 'Fehler',
      soll: 'Ohne Entscheidung stoppt der Abgleich (wie im Altfall). Neu: Mit ausdruecklicher Entscheidung "Neu" wird die echte zweite Person u5999 angelegt, die bestehende Lara p-lara behaelt 5101, Notiz und Note; keine dauerhafte Sperre, keine stille Zusammenfuehrung',
      ist: { altfall: 'Fehler: dreimal ohne Entscheidung gestoppt (dauerhafte Sperre)', ohneEntscheidung: { ok: rOhne.ok, text: rOhne.text.slice(0, 120), unveraendert: zustand(dOhne) === vor }, mitNeu: { ok: rNeu.ok, personen }, weitereKonflikte: konDanach },
      auswirkung: 'Aufloesungsweg nachgewiesen; der Altfall bleibt mit seiner urspruenglichen Lehre (ohne Entscheidung kein Import) erhalten.', minimal: 'Alt 5101 Lara Probe; Paket bringt nur 5999 Lara Probe mit identischem Namen/Geburtstag -> Entscheidung Neu.'
    };
  });

  await s.fallAsync('F4-C02-30', 'altpruefung', 'C02-30: identische Eingangsdaten, zwei Ursachen - beide Interpretationen sicher bedienbar', async () => {
    const basis = basisDaten();
    const baue = () => {
      const p = standardPaket(basis);
      p.schueler = p.schueler.map((u: any) => u.untisId === 5101 ? { ...u, untisId: 5999 } : u);
      for (const k of p.kurse) if (k.schueler.has(5101)) { k.schueler.delete(5101); k.schueler.add(5999); }
      p.stammdaten = p.stammdaten.map((t: string) => t.replaceAll('5101', '5999'));
      return p;
    };
    const kon = identitaetsKonflikte(basis, baue()).map((k: any) => ({ art: k.art, lokalIds: k.lokalIds }));
    const dId = kopie(basis);
    const rId = versuch(() => geprueftUebernehmen(dId, baue(), WEB_OPT, () => true, [{ untisId: 5999, entscheidung: 'bestaetigen', lokalId: 'p-lara', felder: ['vorname', 'nachname', 'geburt', 'geschlecht', 'klasse'] }] as any));
    const dNeu = kopie(basis);
    const rNeu = versuch(() => geprueftUebernehmen(dNeu, baue(), WEB_OPT, () => true, [{ untisId: 5999, entscheidung: 'neu' }] as any));
    const idLara = personFakten(dId, 'p-lara');
    const neuLara = dNeu.schueler.filter((x: any) => x.vorname === 'Lara' && x.nachname === 'Probe').map((x: any) => ({ id: x.id, untisId: x.untisId ?? null }));
    const ok = kon.length === 1 && kon[0].art === 'id_wechsel' && rId.ok && idLara.untisId === 5999 && idLara.notizen.join() === 'n-lara' && rNeu.ok && neuLara.length === 2 && neuLara.some((x: any) => x.id === 'p-lara') && neuLara.some((x: any) => x.id === 'u5999');
    return {
      ok, origStatus: 'fachlich offen',
      soll: 'Dasselbe Paket (5101 fehlt, 5999 mit identischen Merkmalen) bleibt ohne Zusatzinformation ambivalent; die App zwingt zu einer ausdruecklichen Entscheidung: "Bestaetigen" interpretiert als ID-Wechsel derselben Person, "Neu" als zweite Person. Beide Wege erhalten den Bestand, keiner laeuft still',
      ist: { altfall: 'fachlich offen: Antwortdaten fuer beide Ursachen identisch, keine manuelle Aufloesung', konflikt: kon, alsIdWechsel: { ok: rId.ok, laraUntisId: idLara.untisId, notiz: idLara.notizen }, alsZweitePerson: { ok: rNeu.ok, personen: neuLara } },
      auswirkung: 'Die fachliche Ambiguitaet bleibt naturgemaess; neu ist der sichere, sichtbare Bedienweg (bestaetigen vs. neu) statt dauerhafter Blockade.', minimal: 'Alt 5101 fehlt, neu 5999 mit identischem Namen/Geburtstag.'
    };
  });

  await s.fallAsync('F4-C04-04', 'altpruefung', 'C04-04: Klassenwechsel mit Kennung sicher; ohne Kennung bleibt die Annahme "dieselbe Person" offen', async () => {
    const dMitId = basisDaten();
    const vId = vorschau(dMitId, dateiZeile({ Nachname: 'Probe', Vorname: 'Lara', Geburtsdatum: '04.03.2008', Klasse: 'KBM 26-2', Lusd: 'L-5101', id: '5101' }));
    const aId = dateienAnwenden(dMitId, [w(vId)]);
    const fId = personFakten(dMitId, 'p-lara');
    const dOhne = basisDaten();
    const vOhne = vorschau(dOhne, dateiZeile({ Nachname: 'Probe', Vorname: 'Lara', Geburtsdatum: '04.03.2008', Klasse: 'KBM 26-2' }));
    const aOhne = dateienAnwenden(dOhne, [w(vOhne)]);
    const fOhne = personFakten(dOhne, 'p-lara');
    const ok = vId.konflikte === 0 && vId.treffer.length === 1 && aId !== undefined && fId.klasse === 'KBM 26-2' && fId.klasseSicher === true && fId.id === 'p-lara' &&
      vOhne.konflikte === 0 && vOhne.treffer.length === 1 && aOhne !== undefined && fOhne.klasse === 'KBM 26-2' && dOhne.schueler.filter((x: any) => x.vorname === 'Lara').length === 1;
    return {
      ok, origStatus: 'fachlich offen',
      soll: 'Klassenwechsel mit stabiler Kennung (L-5101/5101) ist eindeutig und wird uebernommen. Ohne Kennung bleibt gleichnamige/gleich geborene Person dieselbe Annahme: die App ordnet automatisch zu und verschiebt die Klasse; die fachliche Ambiguitaet (andere Person gleichen Namens/Geburtstags) bleibt offen',
      ist: { altfall: 'fachlich offen: ohne Kennung nicht unterscheidbar, App nimmt dieselbe Person an', mitKennung: { vorschau: { treffer: vId.treffer.length, konflikte: vId.konflikte }, klasse: fId.klasse, klasseSicher: fId.klasseSicher, angewendet: aId }, ohneKennung: { vorschau: { treffer: vOhne.treffer.length, konflikte: vOhne.konflikte }, klasse: fOhne.klasse, personen: dOhne.schueler.filter((x: any) => x.vorname === 'Lara').length, angewendet: aOhne } },
      auswirkung: 'Mit Kennung geloest; ohne Kennung weiterhin fachliche Entscheidung (gleiche Person mit Klassenwechsel vs. Namensvetter in anderer Klasse). Kein Datenverlust, keine Doppelperson im getesteten Fall.', minimal: 'Lara Probe 2008-03-04 in KBM 26-1; Datei nennt KBM 26-2 ohne Kennung vs. mit L-5101.'
    };
  });

  await s.fallAsync('F4-C04-06', 'altpruefung', 'C04-06: gleichzeitige Aenderung beider Namen mit gleicher ID - automatischer Stopp, manuelle Bestaetigung moeglich', async () => {
    const basis = basisDaten();
    const baue = () => {
      const p = standardPaket(basis);
      p.schueler = p.schueler.map((u: any) => u.untisId === 5101 ? { ...u, vorname: 'Larissa', nachname: 'Probe-Neu' } : u);
      p.stammdaten = p.stammdaten.map((t: string) => t.replace(/5101\tLara\tProbe\tKBM 26-1\t2008-03-04/, '5101\tLarissa\tProbe-Neu\tKBM 26-1\t2008-03-04'));
      return p;
    };
    const dOhne = kopie(basis); const vor = zustand(dOhne);
    const rOhne = versuch(() => geprueftUebernehmen(dOhne, baue(), WEB_OPT));
    const dMit = kopie(basis);
    const rMit = versuch(() => geprueftUebernehmen(dMit, baue(), WEB_OPT, () => true, [{ untisId: 5101, entscheidung: 'bestaetigen', lokalId: 'p-lara', felder: ['vorname', 'nachname'] }] as any));
    const nach = personFakten(dMit, 'p-lara');
    const ok = !rOhne.ok && zustand(dOhne) === vor && rMit.ok && nach.vorname === 'Larissa' && nach.nachname === 'Probe-Neu' && nach.geburt === '2008-03-04' && nach.id === 'p-lara' && nach.notizen.join() === 'n-lara' && nach.noten.length === 3;
    return {
      ok, origStatus: 'fachlich offen',
      soll: 'Gleichzeitige Aenderung von Vor- und Nachname bei gleicher Kennung und gleichem Geburtstag stoppt automatisch. Neu: Die Bedienperson kann im WebUntis-Konflikt ausdruecklich dieselbe Person bestaetigen und nur die Namen uebernehmen; Noten/Notizen bleiben',
      ist: { altfall: 'fachlich offen: Stopp erhaelt Daten, sperrt aber legitime Umbenennung ohne Aufloesung', ohneEntscheidung: { ok: rOhne.ok, text: rOhne.text.slice(0, 140), unveraendert: zustand(dOhne) === vor }, mitBestaetigung: { ok: rMit.ok, name: `${nach.vorname} ${nach.nachname}`, geburt: nach.geburt, notiz: nach.notizen } },
      minimal: 'ID 5101: Lara Probe -> Larissa Probe-Neu, Geburtstag 2008-03-04 beidseitig.'
    };
  });

  await s.fallAsync('F4-C05-99', 'altpruefung', 'C05-99: echte Loeschung und gekuerzte Antwort sind technisch nicht unterscheidbar; Warnung und Stopps schuetzen den Bestand', async () => {
    const start = basisDaten();
    const alt = [1, 2, 3, 4].map((n) => ({ key: '61-10', untisId: n % 2 ? 5101 : 5102, datum: `2026-11-0${n + 1}`, beginn: '08:00', stunden: 1, status: 'E', grund: 'K' }));
    const rSetup = versuch(() => geprueftUebernehmen(start, standardPaket(start, { fehlzeiten: alt, verspaetungen: [] }), WEB_OPT, () => true));
    if (!rSetup.ok) throw new Error(rSetup.text);
    const kurz = alt.slice(0, 3);
    const p = standardPaket(start, { fehlzeiten: kurz, verspaetungen: [] });
    const c = datencheck(start, p);
    const dAuto = kopie(start); const vor = zustand(dAuto);
    const rAuto = versuch(() => geprueftUebernehmen(dAuto, p, WEB_OPT));
    const dNein = kopie(start);
    const rNein = versuch(() => geprueftUebernehmen(dNein, p, WEB_OPT, () => false));
    const ok = c.warnungen.some((w: string) => /1 von 4 bisherigen Fehlzeiteinträgen fehlen/.test(w)) && !rAuto.ok && rAuto.art === 'Pruefstopp' && zustand(dAuto) === vor && !rNein.ok && zustand(dNein) === vor && dAuto.fehlzeiten.filter((f: any) => f.quelle === 'untis').length === 4;
    return {
      ok, origStatus: 'fachlich offen',
      soll: 'Ohne Vollstaendigkeitsmerkmal bleiben berechtigte Loeschung und Datenverlust aeusserlich identisch; die App warnt bei jeder fehlenden Zeile, stoppt ohne Zustimmung (auch bei manuellem Nein) und behaelt alle vier Eintraege. Die fachliche Entscheidung ueber Automatik/Rueckfrage bleibt offen',
      ist: { altfall: 'fachlich offen: 16 Zeilen importiert, 15 identische Zeilen zurueck', warnungen: c.warnungen, auto: { ok: rAuto.ok, art: rAuto.art, text: rAuto.text.slice(0, 120) }, nein: { ok: rNein.ok, unveraendert: zustand(dNein) === vor }, bestandVor: 4, bestandNachAbbr: 4 },
      auswirkung: 'Technisch: kein stiller Verlust; fachlich bleibt offen, ob eine echte Loeschung je ohne Rueckfrage uebernommen werden soll.'
    };
  });

  await s.fallAsync('F4-C08-04', 'altpruefung', 'C08-04: fremde defekte Schuelerzeile blockiert schulweit, ohne Datenverlust, ohne Personendaten im Fehlertext', async () => {
    const welt = miniWelt({ plan: standardPlan() });
    welt.schueler = welt.schueler.map((x: any, i: number) => i === 4 ? { ...x, id: undefined } : x); // fremde Person ohne id
    const r = await versuchAsync(() => holen(machSitzung(welt).sitzung as any, () => {}, { bekannt: new Map([['61-10', new Set([5101])]]) }));
    const text = r.text;
    const privat = ['Lara', 'Probe', 'Lina', 'Ben', 'Hoffmann', 'Nora', 'Uwe', 'Unbeteiligt'].filter((n) => text.includes(n));
    const d = basisDaten(); const vor = zustand(d);
    const gueltig = miniWelt({ plan: standardPlan() });
    const rGut = await versuchAsync(() => holen(machSitzung(gueltig).sitzung as any, () => {}, { bekannt: new Map([['61-10', new Set([5101])]]) }));
    const ok = !r.ok && /Schüler-ID/.test(text) && privat.length === 0 && zustand(d) === vor && rGut.ok;
    return {
      ok, origStatus: 'fachlich offen',
      soll: 'Eine fremde Schuelerzeile ohne id bricht holen mit Schueler-ID-Meldung ab (kein Teilpaket, kein Datenverlust, keine Personendaten im Text); ein folgender gueltiger Abruf liefert ein Paket. Ob eine solche Zeile verfuegbarkeitsseitig gefiltert werden darf, bleibt fachlich offen',
      ist: { altfall: 'fachlich offen: schulweite Sperre durch fremde Defektzeile, Bestand unveraendert', fehler: text.slice(0, 180), personendatenImFehler: privat, bestandUnveraendert: zustand(d) === vor, gueltigerFolgeabruf: rGut.ok, aufrufweg: 'getStudents -> pruefeSchuelerId in abruf.ts/schuelerids.ts' },
      auswirkung: 'Technisch Beobachtbares: vollstaendiger Stopp, Datenintegritaet erhalten. Fachlich offen: Filterung fremder Zeilen vs. harte Verfuegbarkeitssperre.', minimal: 'Eine Schuelerzeile ohne id in getStudents -> Abbruch mit Schueler-ID-Meldung.'
    };
  });

  await s.fallAsync('F4-C13-09', 'altpruefung', 'C13-09: Vorname geaendert mit einseitig bekanntem Geburtstag - sicherer Stopp und erfolgreiche manuelle Korrektur', async () => {
    const faelle: any[] = [];
    for (const lokalGeburt of ['2008-03-04', '']) {
      const basis = basisDaten();
      if (!lokalGeburt) person(basis, 'p-lara').geburt = '';
      const baue = () => {
        const p = standardPaket(basis);
        p.schueler = p.schueler.map((u: any) => u.untisId === 5101 ? { ...u, vorname: 'Larissa', ...(lokalGeburt ? {} : { geburt: '2008-03-04' }) } : u);
        if (lokalGeburt) for (const u of p.schueler) if (u.untisId === 5101) delete (u as any).geburt;
        p.stammdaten = p.stammdaten.map((t: string) => t.replace(/5101\tLara\tProbe\tKBM 26-1\t[^\t]*/, `5101\tLarissa\tProbe\tKBM 26-1\t${lokalGeburt ? '' : '2008-03-04'}`));
        return p;
      };
      const dOhne = kopie(basis); const vor = zustand(dOhne);
      const rOhne = versuch(() => geprueftUebernehmen(dOhne, baue(), WEB_OPT));
      const dJa = kopie(basis);
      const felder = lokalGeburt ? ['vorname'] : ['vorname', 'geburt'];
      const rJa = versuch(() => geprueftUebernehmen(dJa, baue(), WEB_OPT, () => true, [{ untisId: 5101, entscheidung: 'bestaetigen', lokalId: 'p-lara', felder }] as any));
      const f = personFakten(dJa, 'p-lara');
      faelle.push({ lokalGeburt: lokalGeburt || 'fehlt', ohne: { ok: rOhne.ok, text: rOhne.text.slice(0, 130), unveraendert: zustand(dOhne) === vor }, manuell: { ok: rJa.ok, vorname: f.vorname, geburt: f.geburt, notizen: f.notizen, noten: f.noten, untisId: f.untisId } });
    }
    const ok = faelle.every((x) => !x.ohne.ok && x.ohne.text.length > 0 && x.ohne.unveraendert && x.manuell.ok && x.manuell.vorname === 'Larissa' && x.manuell.untisId === 5101 && x.manuell.notizen.join() === 'n-lara' && x.manuell.noten.length === 3) &&
      faelle[0].manuell.geburt === '2008-03-04' && faelle[1].manuell.geburt === '2008-03-04';
    return {
      ok, origStatus: 'Fehler',
      soll: 'Ohne Entscheidung stoppt die Vornamensaenderung bei einseitig bekanntem Geburtstag weiterhin sicher. Neu: Im WebUntis-Konflikt bestaetigt die Bedienperson explizit dieselbe Person; der Vorname wird Larissa, ein fehlendes Geburtsdatum wird aus WebUntis ergaenzt, Noten/Notizen bleiben bei p-lara',
      ist: { altfall: 'Fehler: unnoetige Sperre, keine manuelle Aufloesung', faelle },
      auswirkung: 'Ursachlicher Stopp bleibt als Schutz; der praktische Bedienweg (Bestätigen pro Person) ist jetzt vorhanden und nachgewiesen.', minimal: 'ID 5101: Lara -> Larissa, Nachname gleich, Geburtstag nur lokal oder nur in WebUntis.'
    };
  });

  await s.fallAsync('F4-C13-16', 'altpruefung', 'C13-16: Geburtsdatum-Korrektur in der Datei bei gleicher Kennung - sicherer Konflikt und manuelle Bestaetigung', async () => {
    const d = basisDaten();
    const v = vorschau(d, dateiZeile({ Nachname: 'Probe', Vorname: 'Lara', Geburtsdatum: '06.05.2009', Klasse: 'KBM 26-1', Lusd: 'L-5101', id: '5101' }));
    const vor = zustand(d);
    const b = versuch(() => bestaetigen(d, [v], { entscheidungen: [{ datei: 0, konflikt: 0, entscheidung: 'bestaetigen', kandidat: 'p-lara', felder: ['geburt'] }] }));
    const f = personFakten(d, 'p-lara');
    const dOhne = kopie(basisDaten()); const vorOhne = zustand(dOhne);
    const aOhneEntscheidung = dateienAnwenden(dOhne, [w(v)]);
    const ohneWirkung = zustand(dOhne) === vorOhne && (aOhneEntscheidung === undefined || (Array.isArray(aOhneEntscheidung) && aOhneEntscheidung.every((x: any) => x.neu === 0 && x.zugeordnet === 0)));
    const ohneEntscheidung = versuch(() => bestaetigen(kopie(basisDaten()), [v], {}));
    const ok = v.konflikte === 1 && v.konfliktListe[0].grund === 'geburt' && ohneWirkung && !ohneEntscheidung.ok && b.ok && f.geburt === '2009-05-06' && f.id === 'p-lara' && f.vorname === 'Lara' && f.lusd === 'L-5101' && f.untisId === 5101 && f.notizen.join() === 'n-lara' && f.noten.length === 3;
    return {
      ok, origStatus: 'Fehler',
      soll: 'Legitime Datei-Geburtsdatum-Korrektur bei gleicher Kennung wird nicht mehr still automatisch uebernommen (dateienAnwenden -> undefined), sondern als Konflikt sichtbar; Bestaetigen nur des Feldes Geburtsdatum korrigiert bei p-lara und erhaelt Noten, Notiz, Kennungen',
      ist: { altfall: 'Fehler: unnoetige Sperre, Geburtsdatum-Korrektur blockiert', vorschau: { konflikte: v.konflikte, grund: v.konfliktListe?.[0]?.grund, kandidaten: v.konfliktListe?.[0]?.kandidaten }, automatisch: { ohneWirkung, roh: aOhneEntscheidung === undefined ? 'undefined' : aOhneEntscheidung, ohneEntscheidungAbgewiesen: !ohneEntscheidung.ok, text: ohneEntscheidung.text.slice(0, 120) }, bestaetigt: { ok: b.ok, text: b.text.slice(0, 100) }, danach: { geburt: f.geburt, id: f.id, vorname: f.vorname, notizen: f.notizen, noten: f.noten } },
      gegenprobe: 'F4-C13-20 identische Felder, zwei Deutungen', minimal: 'Datei 5101 Lara Probe Geburt 2009-05-06 gegen lokale 2008-03-04.'
    };
  });

  await s.fallAsync('F4-C13-17', 'altpruefung', 'C13-17: WebUntis-Geburtsdatum abweichend - sicherer Stopp und manuelle Korrektur statt stillem Ueberschreiben', async () => {
    const basis = basisDaten();
    const baue = () => {
      const p = standardPaket(basis);
      p.schueler = p.schueler.map((u: any) => u.untisId === 5101 ? { ...u, geburt: '2008-05-06' } : u);
      p.stammdaten = p.stammdaten.map((t: string) => t.replace(/5101\tLara\tProbe\tKBM 26-1\t2008-03-04/, '5101\tLara\tProbe\tKBM 26-1\t2008-05-06'));
      return p;
    };
    const dOhne = kopie(basis); const vor = zustand(dOhne);
    const rOhne = versuch(() => geprueftUebernehmen(dOhne, baue(), WEB_OPT));
    const dJa = kopie(basis);
    const rJa = versuch(() => geprueftUebernehmen(dJa, baue(), WEB_OPT, () => true, [{ untisId: 5101, entscheidung: 'bestaetigen', lokalId: 'p-lara', felder: ['geburt'] }] as any));
    const f = personFakten(dJa, 'p-lara');
    const ok = !rOhne.ok && zustand(dOhne) === vor && person(dOhne, 'p-lara').geburt === '2008-03-04' && rJa.ok && f.geburt === '2008-05-06' && f.vorname === 'Lara' && f.notizen.join() === 'n-lara' && f.noten.length === 3;
    return {
      ok, origStatus: 'fachlich offen',
      soll: 'Ein abweichendes WebUntis-Geburtsdatum ueberschreibt nicht still: ohne Entscheidung Stopp, Zustand unveraendert. Neu: Die Bedienperson kann im Konflikt ausdruecklich dieselbe Person bestaetigen und nur das Geburtsdatum uebernehmen; Bestand bleibt',
      ist: { altfall: 'fachlich offen: sicherer Stopp, manuelle Aufloesungsfunktion fehlte', ohneEntscheidung: { ok: rOhne.ok, text: rOhne.text.slice(0, 150), unveraendert: zustand(dOhne) === vor }, manuell: { ok: rJa.ok, geburt: f.geburt, id: f.id, notiz: f.notizen } },
      minimal: 'ID 5101: lokal 2008-03-04, WebUntis 2008-05-06.'
    };
  });

  await s.fallAsync('F4-C13-19', 'altpruefung', 'C13-19: Vornamenskorrektur mit einseitigem Geburtstag - identische Eingaben, zwei Deutungen, sichere Entscheidung', async () => {
    const basis = basisDaten();
    const baue = () => {
      const p = standardPaket(basis);
      p.schueler = p.schueler.map((u: any) => u.untisId === 5101 ? { ...u, vorname: 'Larissa' } : u);
      p.stammdaten = p.stammdaten.map((t: string) => t.replace(/5101\tLara\tProbe\tKBM 26-1\t2008-03-04/, '5101\tLarissa\tProbe\tKBM 26-1\t2008-03-04'));
      return p;
    };
    // Lokal kennt Geburtstag, WebUntis nicht: Paket ohne Geburtstag.
    const baueOhneGeburt = () => {
      const p = baue();
      p.schueler = p.schueler.map((u: any) => { if (u.untisId === 5101) { const x = { ...u }; delete x.geburt; return x; } return u; });
      p.stammdaten = p.stammdaten.map((t: string) => t.replace(/\t2008-03-04\t/g, '\t\t'));
      return p;
    };
    const paketA = baueOhneGeburt();
    const kon = identitaetsKonflikte(basis, paketA);
    const dId = kopie(basis);
    const rId = versuch(() => geprueftUebernehmen(dId, kopie(paketA), WEB_OPT, () => true, [{ untisId: 5101, entscheidung: 'bestaetigen', lokalId: 'p-lara', felder: ['vorname'] }] as any));
    const fId = personFakten(dId, 'p-lara');
    // Zweite Deutung: dieselben Eingabefelder, aber zusaetzliche neue Nummer -> "Neu" legt getrennte Person an.
    const pZweit = baueOhneGeburt();
    pZweit.schueler = pZweit.schueler.map((u: any) => u.untisId === 5101 ? { ...u, untisId: 5999 } : u);
    for (const k of pZweit.kurse) if (k.schueler.has(5101)) { k.schueler.delete(5101); k.schueler.add(5999); }
    pZweit.stammdaten = pZweit.stammdaten.map((t: string) => t.replaceAll('5101', '5999'));
    const dNeu = kopie(basis);
    const rNeu = versuch(() => geprueftUebernehmen(dNeu, pZweit, WEB_OPT, () => true, [{ untisId: 5999, entscheidung: 'neu' }] as any));
    const neue = dNeu.schueler.filter((x: any) => x.vorname === 'Larissa' || (x.id === 'p-lara')).map((x: any) => ({ id: x.id, untisId: x.untisId ?? null, vorname: x.vorname }));
    const ok = kon.length === 1 && kon[0].art === 'widerspruch' && kon[0].lokalIds.includes('p-lara') && rId.ok && fId.vorname === 'Larissa' && fId.geburt === '2008-03-04' && fId.notizen.join() === 'n-lara' && rNeu.ok && neue.length === 2 && neue.some((x: any) => x.id === 'p-lara' && x.untisId === 5101);
    return {
      ok, origStatus: 'fachlich offen',
      soll: 'Die sichtbaren Felder fuer legitime Vornamenskorrektur und gefaehrliche Verwechslung bleiben identisch; die App stoppt automatisch. Eine ausdrueckliche Entscheidung im Konflikt (Bestaetigen = Korrektur an p-lara, Neu = getrennte Person bei neuer Nummer) erlaubt beide Wege ohne stillen Wechsel',
      ist: { altfall: 'fachlich offen: identische Antwort, keine Bestaetigung pro Person', konflikt: kon.map((k: any) => ({ art: k.art, lokalIds: k.lokalIds })), alsKorrektur: { ok: rId.ok, vorname: fId.vorname, geburt: fId.geburt, notiz: fId.notizen }, alsGetrenntePerson: { ok: rNeu.ok, personen: neue } },
      auswirkung: 'Fachliche Ambiguitaet bleibt; automatischer Stopp und neuer sichtbarer Bestaetigungsweg erhalten den Bestand.', minimal: 'ID 5101: Lara -> Larissa ohne WebUntis-Geburtstag; lokal 2008-03-04.'
    };
  });

  await s.fallAsync('F4-C13-20', 'altpruefung', 'C13-20: Datei-Geburtsdatum mit identischen Eingabefeldern - sichere Konfliktentscheidung mit Feldauswahl', async () => {
    const d = basisDaten();
    const v = vorschau(d, dateiZeile({ Nachname: 'Probe', Vorname: 'Lara', Geburtsdatum: '06.05.2009', Klasse: 'KBM 26-1', Lusd: 'L-5101', id: '5101' }));
    const vor = zustand(d);
    const dSkip = kopie(d);
    const skip = bestaetigen(dSkip, [v], { entscheidungen: [{ datei: 0, konflikt: 0, entscheidung: 'ueberspringen' }] });
    const b = bestaetigen(d, [v], { entscheidungen: [{ datei: 0, konflikt: 0, entscheidung: 'bestaetigen', kandidat: 'p-lara', felder: ['geburt'] }] });
    const f = personFakten(d, 'p-lara');
    const ok = v.konflikte === 1 && v.konfliktListe[0].grund === 'geburt' && zustand(dSkip) === vor && skip.uebersprungen === 1 && b.bestaetigt === 1 && f.geburt === '2009-05-06' && f.id === 'p-lara' && f.notizen.join() === 'n-lara' && f.noten.length === 3;
    return {
      ok, origStatus: 'fachlich offen',
      soll: 'Datei-ID 5101 mit abweichendem Geburtsdatum: automatischer Stopp als Konflikt; ohne Entscheidung kein Import; Ueberspringen laesst alles unveraendert; Bestaetigen mit Feldauswahl Geburtsdatum korrigiert nur dieses Feld bei p-lara und erhaelt Noten/Notizen',
      ist: { altfall: 'fachlich offen: gleiche Felder fuer Korrektur und Verwechslung, App stoppt sicher', automatisch: dateienAnwenden(kopie(basisDaten()), [w(v)]) === undefined ? 'undefined' : 'LAEUFT', ueberspringenUnveraendert: zustand(dSkip) === vor, bestaetigt: { ok: b.bestaetigt === 1, geburt: f.geburt, id: f.id, notiz: f.notizen } },
      minimal: 'Datei 5101 Lara Probe Geburt 2009-05-06 gegen lokale 2008-03-04.'
    };
  });

  await s.fallAsync('F4-C14-02', 'altpruefung', 'C14-02: rueckwaerts laufende Uhr - Datenstand geschuetzt, abgerufen-Zeitstempel springt zurueck (offen)', async () => {
    uhrEin();
    try {
      const d = basisDaten();
      const p1 = standardPaket(d, { fehlzeiten: [{ key: '61-10', untisId: 5101, datum: '2026-11-05', beginn: '08:00', stunden: 1, status: 'E', grund: 'K' }], verspaetungen: [] }); p1.sequenz = 1;
      const p2 = standardPaket(d, { fehlzeiten: [{ key: '61-10', untisId: 5101, datum: '2026-11-05', beginn: '08:00', stunden: 1, status: 'UE', grund: 'K' }], verspaetungen: [] }); p2.sequenz = 2;
      uhr('2026-11-13T13:00:00+01:00'); const r1 = versuch(() => geprueftUebernehmen(d, kopie(p1), WEB_OPT, () => true));
      const ab1 = d.einstellungen.untis.abgerufen;
      uhr('2026-11-13T12:58:00+01:00'); const r2 = versuch(() => geprueftUebernehmen(d, kopie(p2), WEB_OPT, () => true));
      const ab2 = d.einstellungen.untis.abgerufen;
      const status = d.fehlzeiten.find((f: any) => f.quelle === 'untis')?.status;
      const rueck = Date.parse(ab2) < Date.parse(ab1);
      const ok = r1.ok && r2.ok && status === 'UE' && rueck;
      return {
        ok, origStatus: 'fachlich offen', status: 'fachlich offen',
        soll: 'Der Datenstatus bleibt durch die Sequenz geschuetzt (UE gewinnt), aber der Zeitstempel einstellungen.untis.abgerufen kommt aus der lokalen Uhr und geht bei annehmendem neueren Paket zurueck; dieser offene Punkt bleibt bestehen',
        ist: { altfall: 'fachlich offen: abgerufen 12:00Z -> 11:58Z', packet1: r1.ok, packet2: r2.ok, abgerufenVor: ab1, abgerufenNach: ab2, rueckwaerts: rueck, datenstatus: status },
        auswirkung: 'Offenes Risiko nur fuer den Zeitstempel; der fachliche Datenstand wird nicht vom aelteren Paket ueberschrieben.', minimal: 'Paket E bei 13:00, Paket UE bei 12:58 uebernehmen: abgerufen geht zurueck.'
      };
    } finally { uhrAus(); }
  });

  await s.fallAsync('F4-C16-20', 'altpruefung', 'C16-20: drei widerspruechliche Dateien - lusdKonflikt liefert alle drei Eintraege (Browseranzeige siehe B-F2-10)', async () => {
    const d = basisDaten();
    const mails = ['lea.a@osz-lus.de', 'lea.b@osz-lus.de', 'lea.c@osz-lus.de'];
    const dateien = mails.map((mail) => {
      const v = vorschau(d, dateiZeile({ Nachname: 'DreiW', Vorname: 'Lea', Geburtsdatum: '05.06.2008', Klasse: 'KBM 26-1', Lusd: 'L-3W', Schulmail: mail }));
      return w(v);
    });
    const kv = lusdKonflikt(dateien);
    const alleRoh = kv ? kv.alle.map((e: any) => ({ datei: e.datei + 1, mail: e.zeile.mail })) : [];
    const eindeutig = [...new Map(alleRoh.map((e: any) => [`${e.datei}|${e.mail}`, e])).values()];
    const alleMails = eindeutig.map((e: any) => e.mail).sort();
    const alleDateien = [...new Set(eindeutig.map((e: any) => e.datei))].sort();
    const ok = !!kv && eindeutig.length === 3 && JSON.stringify(alleMails) === JSON.stringify([...mails].sort()) && JSON.stringify(alleDateien) === JSON.stringify([1, 2, 3]) && kv.felder.includes('mail') && kv.dateien.length === 3;
    return {
      ok, origStatus: 'fachlich offen',
      soll: 'lusdKonflikt fuehrt bei drei Dateien mit derselben LUSD-Kennung und drei Mails alle drei Eintraege in konflikt.alle mit Datei, Mail und Feldern; die Oberflaeche zeigt diese Liste vollstaendig an, auch nach Abwahl einer Datei (realer Browserlauf B-F2-13)',
      ist: { altfall: 'fachlich offen: lusdKonflikt lieferte nur das erste Paar a/b; Seite zeigte nur [a,b], dritte Mail erst nach Abwahl', konfliktPaar: kv ? { erste: kv.erste + 1, zweite: kv.zweite + 1, felder: kv.felder } : null, alleEintraege: eindeutig, eintraegeRoh: kv?.alle.length ?? 0, doppelteDurchKurse: (kv?.alle.length ?? 0) - eindeutig.length, alleDateien: alleDateien, browserNachweis: 'B-F2-13 (docs/qa/qa2f-tests/browser.mts)' },
      auswirkung: 'Datengrundlage vollstaendig; die sichtbare Browseranzeige aller drei Quellen und der Neuberechnung nach Abwahl ist separat in B-F2-13 belegt. Die Liste enthaelt wegen der drei Kurse derselben Klasse 9 statt 3 Zeilen (jede Quelle dreifach); das ist ein Darstellungsproblem, kein Datenfehler.'
    };
  });
}
