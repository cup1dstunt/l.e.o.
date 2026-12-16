// QA 2C · C12: Übergabe an Codex. Je eine minimale ausführbare Regression für
// die fünf wichtigsten unterschiedlichen Ursachen, passende App-Testorte,
// Fundstellen und Änderungsvorschläge mit Nebenwirkungen; kurze deutsche
// Meldungen und sichere nächste Bedienungsschritte ohne Personen- oder ID-Daten.
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { FallSammler } from './fall.mts';
import {
  uhr, beispielBasis, paketAus, tabellenText, OPT, OPT4, leereDaten, kleineSchule, kleinWelt,
  schuelerZeilen, machSitzung, holeUndUebernimm, lokalSpurSetzen, zustand, kuerze,
  enthaeltPersonendaten, kleineBuch
} from './hilfen.mts';
import { stammdatenPruefen, stammdatenAnwenden } from '../../../app/src/lib/stammdaten.ts';
import { uebernehmen } from '../../../app/src/lib/untisimport/zusammenfuehren.ts';
import { holen } from '../../../app/src/lib/untisimport/abruf.ts';
import { datencheck, geprueftUebernehmen, Pruefstopp } from '../../../app/src/lib/untisimport/datencheck.ts';

export const MELDUNGEN = {
  idKonflikt: 'Abgleich gestoppt: Eine Kennung passt nicht eindeutig zu einer Person. Der bisherige Stand bleibt erhalten. Nächster Schritt: Unter Mehr › WebUntis die Zuordnung prüfen und danach erneut abgleichen.',
  unvollstaendig: 'Abgleich gestoppt: Der Abruf war unvollständig. Der bisherige Stand bleibt erhalten. Nächster Schritt: Später erneut abgleichen und bis dahin nichts übernehmen.',
  veraltet: 'Ein älterer Abruf wurde nicht übernommen. Der neuere Stand bleibt erhalten. Nächster Schritt: Abgleich erneut starten oder den neueren Stand prüfen.'
};

function miniD(): any {
  const d = beispielBasis();
  d.schueler = []; d.mitarbeit = []; d.fehlzeiten = []; d.verspaetungen = []; d.notizen = [];
  d.termine = []; d.material = []; d.nachschreiben = [];
  const k = d.kurse.find((x: any) => x.id === 'k-fos');
  k.schueler = []; k.zellen = {}; k.endnoten = {};
  d.kurse = [k];
  return d;
}
function neueAufnehmen(v: any): any {
  const a: Record<string, number[]> = {};
  for (const g of v.neu) a[g.kursId] = g.zeilen.map((_: any, i: number) => i);
  return a;
}

export async function laufeC12(s: FallSammler): Promise<void> {
  uhr('2026-11-13T13:00:00+01:00');

  // 1. Geburtstagswiderspruch Datei/WebUntis
  await s.fallAsync('C12-01', 'Regression 1: widersprüchliches Datei-Geburtsdatum überschreibt bestätigten Wert nicht', async () => {
    const d = miniD();
    d.schueler.push({ id: 'u4001', untisId: 4001, vorname: 'Test', nachname: 'Person', geburt: '2008-02-03', geschlecht: 'd', mailDienst: '', klasse: '2FOS 25-1', klasseSicher: true });
    d.kurse[0].schueler = ['u4001'];
    const vor = d.schueler[0].geburt;
    const v = stammdatenPruefen(d, tabellenText([{ id: '4001', foreName: 'Test', longName: 'Person', 'klasse.name': '2FOS 25-1', birthDate: '2009-12-12' }], '\t'), undefined, '2026-11-13');
    const a = stammdatenAnwenden(d, v);
    const nach = d.schueler.find((x: any) => x.untisId === 4001)?.geburt;
    return {
      ok: (v.treffer.length === 0 || nach === vor) && a.geburt === 0,
      soll: 'Kein stilles Überschreiben: widersprüchliches Datum (2009-12-12) wird nicht als Treffer übernommen oder ändert den bestätigten Geburtstag nicht',
      ist: { treffer: v.treffer.length, vorGeburt: vor, nachGeburt: nach, angewendet: a },
      auswirkung: 'Datenverlust/falsche Person: bestätigtes Geburtsdatum wird durch widersprüchliche Datei ersetzt.',
      minimal: 'u4001 Geburt 2008-02-03 + Datei id 4001 Geburt 2009-12-12 -> nachher 2009-12-12.'
    };
  });

  // 2. ID-Wechsel mit fehlendem Geburtstag
  await s.fallAsync('C12-02', 'Regression 2: ID-Wechsel ohne Geburtstag erzeugt keine Doppelperson', async () => {
    const KS = kleineSchule();
    const rows0 = schuelerZeilen(KS);
    const bericht = (rows: any[]) => ['id\tforeName\tlongName\tklasse.name\tbirthDate\tattribute.Nachteilsausgleich',
      ...rows.map((r) => [r.id, r.foreName, r.longName, 'KBM 26-1', r.birthDate ?? '', ''].join('\t'))].join('\n');
    const d = leereDaten();
    const r0 = await holeUndUebernimm(kleinWelt(), d, OPT);
    if (r0.holenFehler || r0.uebernahmeFehler) throw new Error('C12-02 Baseline');
    lokalSpurSetzen(d, 1001, 0);
    const vor = zustand(d);
    const row1001 = rows0.find((r) => Number(r.id) === 1001)!;
    const rows = rows0.filter((r) => Number(r.id) !== 1001);
    rows.push({ ...row1001, id: 1501, key: 'K1501', birthDate: '' });
    const welt = kleinWelt({ schueler: rows, bericht: () => bericht(rows) });
    const r = await holeUndUebernimm(welt, d, OPT);
    const text = `${r.holenFehler ?? ''} ${r.uebernahmeFehler ?? ''}`.trim();
    const duplikat = d.schueler.filter((x: any) => x.vorname === row1001.foreName && x.nachname === row1001.longName).length > 1;
    const spurOk = d.notizen.some((n: any) => n.id === 'q-0-u1001' && n.schuelerId === 'u1001') &&
      d.kurse.some((k: any) => Object.entries(k.zellen ?? {}).some(([key, z]: [string, any]) => key.endsWith(':u1001') && z?.wert === 7));
    const ok = (!!text && zustand(d) === vor && spurOk) || (!duplikat && spurOk && d.schueler.filter((x: any) => x.untisId !== undefined).filter((x: any) => x.untisId === 1501).length <= 1);
    return {
      ok,
      soll: 'Kein stilles Duplikat: entweder Stopp mit unverändertem Bestand oder sichere Zuordnung ohne zweite Person; Note/Notiz bleiben bei derselben Person',
      ist: { gestoppt: !!text, fehler: kuerze(text, 160), unveraendert: zustand(d) === vor, duplikat, spurOk, ids: d.schueler.filter((x: any) => x.untisId !== undefined).map((x: any) => x.untisId).sort() },
      auswirkung: 'Doppelanlage: dieselbe Person liegt unter zwei IDs doppelt vor; Identität gespalten.',
      minimal: 'Alt-ID 1001 fehlt, neue ID 1501 ohne Geburtstag, gleicher Name -> Duplikat.'
    };
  });

  // 3. Unvollständige Klassenbuchantwort
  await s.fallAsync('C12-03', 'Regression 3: gekürzte Klassenbuchantwort verliert keine Fehlzeiten still', async () => {
    const KS = kleineSchule();
    const plan = (await import('./hilfen.mts')).kleinerPlan(KS);
    // 12 eindeutige Buchzeilen aus Planstunden
    const roaster = KS.personen.map((p) => p.id);
    const arten = ['offen', 'E', 'UE'] as const;
    const buch = plan.slice(0, 12).map((st, i) => ({ studentId: roaster[i % roaster.length], datum: st.datum, beginn: st.beginn, art: arten[i % 3] }));
    if (buch.length < 12) throw new Error('C12-03: zu wenige Planstunden');
    const weltVoll = kleinWelt({ plan, buch });
    const d = leereDaten();
    const r0 = await holeUndUebernimm(weltVoll, d, OPT);
    if (r0.holenFehler || r0.uebernahmeFehler) throw new Error('C12-03 Baseline');
    const vor = zustand(d);
    const kurz = buch.slice(0, 10);
    const sz = machSitzung(kleinWelt({ plan, buch: kurz }));
    const p = await holen(sz.sitzung as any, () => {}, {});
    const c = datencheck(d, p as any);
    const dK = structuredClone(d);
    let stopp = false;
    try { geprueftUebernehmen(dK, p as any, OPT); } catch (e) { if (e instanceof Pruefstopp) stopp = true; }
    const nach = dK.fehlzeiten.filter((f: any) => f.quelle === 'untis').length;
    return {
      ok: c.warnungen.length > 0 || stopp || nach === 12 || zustand(dK) === vor,
      soll: 'Warnung/Stopp oder Erhalt: 10 statt 12 Zeilen dürfen nicht still zu 10 Fehlzeiten führen',
      ist: { warnings: c.warnungen, stopp, vorCount: 12, nachCount: nach, unveraendert: zustand(dK) === vor },
      auswirkung: 'Datenverlust: 2 von 12 Zeilen verschwinden ohne Hinweis, weil unter 25 Prozent und unter 3 Zeilen.',
      minimal: '12 Zeilen importiert, Antwort mit 10 Zeilen -> 10 Zeilen gespeichert, keine Warnung.'
    };
  });

  // 4. Veraltetes Paket
  await s.fallAsync('C12-04', 'Regression 4: veraltetes Paket setzt neueren Fehlzeitenstatus nicht zurück', async () => {
    const row = kleineBuch(8)[0];
    const beginn = `${String(Math.floor(row.beginn / 100)).padStart(2, '0')}:${String(row.beginn % 100).padStart(2, '0')}`;
    const d0 = leereDaten();
    const r0 = await holeUndUebernimm(kleinWelt(), d0, OPT);
    if (r0.holenFehler || r0.uebernahmeFehler) throw new Error('C12-04 Baseline');
    const mitArt = (art: 'offen' | 'UE') => kleinWelt({ buch: kleineBuch(8).map((z, i) => i === 0 ? { ...z, art } : z) });
    uhr('2026-11-13T12:00:00+01:00');
    const pAlt = await holen(machSitzung(mitArt('offen')).sitzung as any, () => {}, {});
    uhr('2026-11-13T12:10:00+01:00');
    const pNeu = await holen(machSitzung(mitArt('UE')).sitzung as any, () => {}, {});
    const d = structuredClone(d0);
    uhr('2026-11-13T13:00:00+01:00');
    geprueftUebernehmen(d, structuredClone(pNeu), OPT);
    const vor = zustand(d);
    const abgerufenVor = d.einstellungen.untis?.abgerufen ?? null;
    uhr('2026-11-13T13:01:00+01:00');
    let stopp = false; let stoppArt = ''; let stoppText = '';
    try { geprueftUebernehmen(d, structuredClone(pAlt), OPT); }
    catch (e) { stopp = true; stoppText = e instanceof Error ? e.message : String(e); stoppArt = e instanceof Error ? e.constructor.name : typeof e; }
    const s = d.schueler.find((x: any) => x.untisId === Number(row.studentId));
    const f = d.fehlzeiten.find((x: any) => x.quelle === 'untis' && x.schuelerId === s?.id && x.datum === row.datum && x.beginn === beginn);
    const unveraendert = zustand(d) === vor;
    const alterStopp = stopp && stoppArt === 'Pruefstopp' && stoppText === 'Ein neuerer WebUntis-Abgleich wurde bereits übernommen. Der bisherige Stand bleibt erhalten.';
    const ok = f?.status === 'UE' && unveraendert && (alterStopp || !stopp);
    return {
      ok,
      soll: 'Der fachlich neuere Status UE bleibt auch nach später eintreffendem älterem Paket erhalten; auf dem Abrufbranch wird das alte Paket als Pruefstopp mit der Meldung „Ein neuerer WebUntis-Abgleich wurde bereits übernommen. Der bisherige Stand bleibt erhalten.“ abgewiesen, Zustand und Zeitstempel bleiben gleich.',
      ist: { status: f?.status ?? null, erwartet: 'UE', gestoppt: stopp, stoppArt: stoppArt || null, stoppText: kuerze(stoppText, 180), alterStopp, zustandGleich: unveraendert, abgerufenVor, abgerufenNach: d.einstellungen.untis?.abgerufen ?? null, feld: `fehlzeiten[${row.studentId},${row.datum}].status` },
      auswirkung: unveraendert && f?.status === 'UE' ? undefined : 'Datenverlust: verspätetes älteres Paket überschreibt die neuere Korrektur; keine Stand-Prüfung.',
      minimal: 'Neu (UE) anwenden, danach alt (offen) -> Status offen.'
    };
  });

  // 5. Namensnormalisierung Datei/WebUntis
  await s.fallAsync('C12-05', 'Regression 5: Umlaut-/Bindestrich-Schreibweise erzeugt keine Doppelperson', async () => {
    const d = miniD();
    const v = stammdatenPruefen(d, tabellenText([{ Nachname: 'Müller-Lüdenscheidt', Vorname: 'Zoë', Klasse: '2FOS 25-1', Geburtsdatum: '03.02.2008' }], ';'), undefined, '2026-11-13');
    stammdatenAnwenden(d, v, { aufnehmen: neueAufnehmen(v) });
    const vor = d.schueler.length;
    uebernehmen(d, paketAus([{ id: 4001, vorname: 'Zoe', nachname: 'Mueller-Luedenscheidt', geburt: '2008-02-03', klasse: '2FOS 25-1' }]), OPT4);
    const personen = d.schueler.filter((x: any) => /Müller|Mueller/i.test(x.nachname) && /Zo[eë]|Zoe/i.test(x.vorname));
    return {
      ok: d.schueler.length === vor && personen.length === 1,
      soll: 'Eine Person trotz Umlaut-/Bindestrich-Schreibweise; keine Doppelperson',
      ist: { vor, nach: d.schueler.length, personen: personen.map((x: any) => ({ id: x.id, name: `${x.vorname} ${x.nachname}`, untisId: x.untisId })) },
      auswirkung: 'Doppelanlage: Datei- und WebUntis-Schreibweise werden nicht namensnormalisiert verglichen.',
      minimal: 'Datei Zoë Müller-Lüdenscheidt, WebUntis id 4001 Zoe Mueller-Luedenscheidt -> 2 Personen.'
    };
  });

  // 6. Meldungen und nächste Schritte
  await s.fallAsync('C12-06', 'Meldungen für ID-Konflikt, unvollständigen Abruf und veraltetes Paket', async () => {
    const probenPersonen = [{ vorname: 'Zelda', nachname: 'Qwertz', geburt: '2008-02-03' }];
    const probenIds = [4001, 1501, 1001];
    const pruef = (text: string) => ({
      text,
      laenge: text.length,
      personendaten: enthaeltPersonendaten(text, probenPersonen, probenIds),
      ziffern: /\d/.test(text),
      naechsterSchritt: text.includes('Nächster Schritt:'),
      kurz: text.length <= 240
    });
    const res = {
      idKonflikt: pruef(MELDUNGEN.idKonflikt),
      unvollstaendig: pruef(MELDUNGEN.unvollstaendig),
      veraltet: pruef(MELDUNGEN.veraltet)
    };
    const ok = Object.values(res).every((x) => x.personendaten.length === 0 && !x.ziffern && x.naechsterSchritt && x.kurz);
    return {
      ok,
      soll: 'Drei kurze deutsche Meldungen ohne Namen, Kennungen, Geburtstage oder Ziffern, jede mit sicherem nächsten Bedienungsschritt',
      ist: res
    };
  });

  // 7. App-Testorte vorhanden
  await s.fallAsync('C12-07', 'Empfohlene App-Testorte existieren', async () => {
    const app = resolve(import.meta.dirname, '../../../app/tests');
    const orte = ['stammdaten.test.ts', 'untisimport.test.ts', 'untisverlauf.test.ts'];
    const ist = Object.fromEntries(orte.map((f) => [f, existsSync(resolve(app, f))]));
    return {
      ok: Object.values(ist).every(Boolean),
      soll: 'die genannten App-Testdateien sind vorhanden und können die Regressionen aufnehmen',
      ist
    };
  });
}
