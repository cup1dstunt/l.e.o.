// QA 2C · C13: Nachprüfung der Identitätskonflikte (Anschlussauftrag Punkt 3).
// Neue Gegenproben für gleichzeitige Dateien, zwischenzeitlich geänderte
// Vorschau, LUSD-Code, geänderten Vornamen, fehlendes Geburtsdatum auf einer
// oder beiden Seiten, mehrere gleichnamige Dateipersonen und legitime
// Korrekturen. Unberechtigte Sperren und falsche Übernahmen werden getrennt
// ausgewiesen; ein fehlerhafter letzter Datensatz darf keinen Teilimport
// auslösen. Ausschließlich synthetische Daten.
import { FallSammler } from './fall.mts';
import {
  uhr, beispielBasis, tabellenText, paketAus, OPT4, zustand, kuerze, fehlerArt,
  lokalSpurSetzen
} from './hilfen.mts';
import { stammdatenPruefen, stammdatenAnwenden } from '../../../app/src/lib/stammdaten.ts';
import { uebernehmen } from '../../../app/src/lib/untisimport/zusammenfuehren.ts';

function person(d: any, vorname: string, nachname: string): any {
  return d.schueler.find((s: any) => s.vorname === vorname && s.nachname === nachname);
}
function personen(d: any, vorname: string, nachname: string): any[] {
  return d.schueler.filter((s: any) => s.vorname === vorname && s.nachname === nachname);
}
function neueAufnehmen(v: any): Record<string, number[]> {
  const a: Record<string, number[]> = {};
  for (const g of v.neu) a[g.kursId] = g.zeilen.map((_: any, i: number) => i);
  return a;
}
function dateiText(rows: Record<string, string>[]): string {
  return tabellenText(rows, ';');
}
function dateiVorschau(d: any, rows: Record<string, string>[]): any {
  return stammdatenPruefen(d, dateiText(rows), undefined, '2026-11-13');
}
function dateiAnwenden(d: any, v: any): any {
  return stammdatenAnwenden(d, v, { aufnehmen: neueAufnehmen(v) });
}
function spurAnlegen(d: any, untisId: number, seq: number): any {
  const s = d.schueler.find((x: any) => x.untisId === untisId);
  const k = d.kurse.find((x: any) => x.id === 'k-fos');
  if (!s || !k) throw new Error('Spur nicht anlegbar');
  if (!k.schueler.includes(s.id)) k.schueler.push(s.id);
  return lokalSpurSetzen(d, untisId, seq);
}
function spurOk(d: any, schuelerId: string, notizId: string, wert: number): boolean {
  const n = d.notizen.find((x: any) => x.id === notizId);
  const k = d.kurse.find((x: any) => x.id === 'k-fos');
  const note = Object.entries(k?.zellen ?? {}).some(([key, z]: [string, any]) => key.endsWith(':' + schuelerId) && z?.wert === wert);
  return !!n && n.schuelerId === schuelerId && note;
}
function webPerson(d: any, row: { id: number; vorname: string; nachname: string; geburt?: string }): void {
  uebernehmen(d, paketAus([{ ...row, klasse: '2FOS 25-1' }]), OPT4);
}
function basisMitWeb(id = 4001, vorname = 'Lara', nachname = 'Probe', geburt = '2008-03-04'): any {
  const d = beispielBasis();
  webPerson(d, { id, vorname, nachname, geburt });
  return d;
}
function textFehler(e: unknown): { text: string; art: string } {
  return { text: e instanceof Error ? e.message : String(e), art: fehlerArt(e) };
}

export async function laufeC13(s: FallSammler): Promise<void> {
  uhr('2026-11-13T13:00:00+01:00');

  // 1. Gleichzeitige Dateien: beide Vorschauen auf demselben Stand, dann nacheinander anwenden.
  await s.fallAsync('C13-01', 'Gleichzeitige Dateien: gleiche neue Person mit gleichem Geburtsdatum ergibt eine Person', async () => {
    const d = beispielBasis();
    const rows = [{ Nachname: 'Probe', Vorname: 'Lara', Klasse: '2FOS 25-1', Geburtsdatum: '04.03.2008', Mail: 'lara.probe@osz-lus.de' }];
    const v1 = dateiVorschau(d, rows);
    const v2 = dateiVorschau(d, rows);
    dateiAnwenden(d, v1);
    dateiAnwenden(d, v2);
    const anzahl = personen(d, 'Lara', 'Probe').length;
    const p = person(d, 'Lara', 'Probe');
    const imKurs = d.kurse.find((k: any) => k.id === 'k-fos').schueler.filter((id: string) => id === p?.id).length;
    return {
      ok: anzahl === 1 && !!p && p.geburt === '2008-03-04' && p.mailDienst === 'lara.probe@osz-lus.de' && imKurs === 1,
      soll: 'Zwei gleichzeitig geladene Dateien mit derselben neuen Person (Name, Klasse, Geburtstag) legen genau eine Person an; Eintrag im Kurs nur einmal',
      ist: { vorschau1: { neu: v1.neu.length, treffer: v1.treffer.length }, vorschau2: { neu: v2.neu.length, treffer: v2.treffer.length }, anzahl, person: p ? { id: p.id, geburt: p.geburt, mail: p.mailDienst } : null, imKurs },
      auswirkung: anzahl > 1 ? 'Falsche Übernahme: Doppelperson durch zwei gleichzeitige Dateien.' : undefined,
      minimal: 'Zwei Vorschauen auf demselben Stand, zweimal angewendet.'
    };
  });

  await s.fallAsync('C13-02', 'Gleichzeitige Dateien: gleiche Person mit widersprüchlichem Geburtsdatum wird nicht still doppelt', async () => {
    const d = beispielBasis();
    const a = [{ Nachname: 'Probe', Vorname: 'Lara', Klasse: '2FOS 25-1', Geburtsdatum: '04.03.2008' }];
    const b = [{ Nachname: 'Probe', Vorname: 'Lara', Klasse: '2FOS 25-1', Geburtsdatum: '06.05.2009' }];
    const v1 = dateiVorschau(d, a);
    const v2 = dateiVorschau(d, b);
    dateiAnwenden(d, v1);
    const vorZweiter = zustand(d);
    dateiAnwenden(d, v2);
    const anzahl = personen(d, 'Lara', 'Probe').length;
    const geburten = personen(d, 'Lara', 'Probe').map((p: any) => p.geburt);
    return {
      ok: anzahl === 1 && geburten[0] === '2008-03-04',
      soll: 'Zwei gleichzeitig geladene Dateien mit widersprüchlichem Geburtsdatum für dieselbe Person (Name+Klasse) dürfen nicht still zwei Personen anlegen; erwartet Konflikt/Stopp oder sichtbare Entscheidung vor der zweiten Übernahme',
      ist: { anzahl, geburten, vorschau1: { neu: v1.neu.length }, vorschau2: { neu: v2.neu.length }, aenderungZweite: zustand(d) !== vorZweiter },
      auswirkung: anzahl > 1 ? 'Falsche Übernahme: zwei gleichnamige Personen mit widersprüchlichem Geburtsdatum, ohne dass ein Konflikt gemeldet wird.' : 'Unberechtigte Sperre? Zweite Datei wurde blockiert oder zusammengeführt; bitte Ergebnis prüfen.',
      minimal: 'Datei A: Lara Probe 2008-03-04; Datei B: Lara Probe 2009-05-06; beide Vorschauen vor der ersten Übernahme.'
    };
  });

  // 2. Zwischenzeitlich geänderte Vorschau.
  await s.fallAsync('C13-03', 'Zwischenzeitlich geänderte Vorschau: fehlerhafter letzter Datensatz löst keinen Teilimport aus', async () => {
    const d = basisMitWeb(4001, 'Lara', 'Probe', '2008-03-04');
    webPerson(d, { id: 4002, vorname: 'Nora', nachname: 'Test', geburt: '2008-04-05' });
    const zeilen = [
      { id: '4001', foreName: 'Lara', longName: 'Probe', 'klasse.name': '2FOS 25-1', birthDate: '2008-03-04', 'attribute.Nachteilsausgleich': '', Mail: 'lara.neu@osz-lus.de' },
      { id: '4002', foreName: 'Nora', longName: 'Test', 'klasse.name': '2FOS 25-1', birthDate: '2008-04-05', 'attribute.Nachteilsausgleich': '', Mail: 'nora.neu@osz-lus.de' }
    ];
    const v = stammdatenPruefen(d, tabellenText(zeilen, '\t'), undefined, '2026-11-13');
    // Zwischen Vorschau und Übernahme ändert sich der letzte Datensatz (Geburtstag von 4002).
    const noraVor = person(d, 'Nora', 'Test');
    noraVor.geburt = '2008-09-09';
    const vor = zustand(d);
    const a = stammdatenAnwenden(d, v);
    const lara = person(d, 'Lara', 'Probe');
    const nora = person(d, 'Nora', 'Test');
    return {
      ok: zustand(d) === vor && a.mail === 0 && a.geburt === 0 && a.zugeordnet === 0,
      soll: 'Wird die Vorschau zwischenzeitlich ungültig (letzte Zeile widerspricht dem geänderten Geburtstag), darf kein Teilimport der früheren Zeilen erfolgen: vollständiger Zustand unverändert, Treffer nicht angewendet',
      ist: { treffer: v.treffer.length, angewendet: a, unveraendert: zustand(d) === vor, laraMail: lara?.mailDienst ?? null, noraGeburt: nora?.geburt ?? null },
      auswirkung: zustand(d) !== vor ? 'Teilimport: frühere Zeile wird übernommen, letzte widersprüchliche Zeile still übersprungen; kein Stopp vor der ersten Änderung.' : undefined,
      minimal: 'Vorschau mit 2 Treffern; Geburtstag des letzten Treffers zwischen Vorschau und Anwenden geändert.'
    };
  });

  await s.fallAsync('C13-04', 'Zwischenzeitlich geänderte Vorschau: geänderter Geburtstag wird nicht still überschrieben', async () => {
    const d = basisMitWeb(4001, 'Lara', 'Probe', '2008-03-04');
    const v = stammdatenPruefen(d, tabellenText([{ id: '4001', foreName: 'Lara', longName: 'Probe', 'klasse.name': '2FOS 25-1', birthDate: '2008-03-04', 'attribute.Nachteilsausgleich': '', Mail: 'lara.neu@osz-lus.de' }], '\t'), undefined, '2026-11-13');
    const sPerson = person(d, 'Lara', 'Probe');
    sPerson.geburt = '2008-09-09';
    const vor = zustand(d);
    const a = stammdatenAnwenden(d, v);
    const nach = person(d, 'Lara', 'Probe');
    return {
      ok: nach?.geburt === '2008-09-09' && a.geburt === 0 && a.zugeordnet === 0,
      soll: 'Nach der Vorschau geänderter Geburtstag bleibt erhalten; die veraltete Zeile wird nicht als Treffer angewendet (keine stille Überschreibung)',
      ist: { angewendet: a, vor, unveraendert: zustand(d) === vor, geburtNachher: nach?.geburt ?? null, mailNachher: nach?.mailDienst ?? null },
      auswirkung: nach?.geburt !== '2008-09-09' ? 'Falsche Übernahme: veraltete Vorschau überschreibt den zwischenzeitlich geänderten Geburtstag.' : undefined,
      minimal: 'Vorschau mit alter Zeile, danach Geburtstag der Person geändert, dann Vorschau angewendet.'
    };
  });

  // 3. LUSD-Code.
  await s.fallAsync('C13-05', 'LUSD-Code: widersprüchliches Geburtsdatum wird als Konflikt abgelehnt', async () => {
    const d = beispielBasis();
    const kopf = ['LUSD-Code', 'Nachname', 'Vorname', 'Klasse', 'Geburtsdatum'];
    const v1 = stammdatenPruefen(d, tabellenText([Object.fromEntries(zip(kopf, ['L-01', 'Probe', 'Lara', '2FOS 25-1', '04.03.2008']))], ';'), undefined, '2026-11-13');
    dateiAnwenden(d, v1);
    const p = person(d, 'Lara', 'Probe');
    const vorGeburt = p?.geburt ?? null;
    const vor = zustand(d);
    const v2 = stammdatenPruefen(d, tabellenText([Object.fromEntries(zip(kopf, ['L-01', 'Probe', 'Lara', '2FOS 25-1', '06.05.2009']))], ';'), undefined, '2026-11-13');
    const a2 = stammdatenAnwenden(d, v2, { aufnehmen: neueAufnehmen(v2) });
    const nach = person(d, 'Lara', 'Probe');
    return {
      ok: (v2 as any).konflikte === 1 && v2.treffer.length === 0 && v2.neu.length === 0 && zustand(d) === vor && a2.geburt === 0 && nach?.geburt === '2008-03-04' && personen(d, 'Lara', 'Probe').length === 1,
      soll: 'Gleicher LUSD-Code mit abweichendem Geburtsdatum ergibt Konflikt (1), weder Treffer noch Neuanlage; Zustand und bestätigter Geburtstag bleiben unverändert',
      ist: { konflikte: (v2 as any).konflikte ?? null, treffer: v2.treffer.length, neu: v2.neu.length, angewendet: a2, unveraendert: zustand(d) === vor, vorGeburt, nachGeburt: nach?.geburt ?? null, lusd: nach?.lusd ?? null, anzahl: personen(d, 'Lara', 'Probe').length },
      auswirkung: nach?.geburt !== '2008-03-04' || zustand(d) !== vor ? 'Falsche Übernahme: widersprüchliches Geburtsdatum überschreibt die über den LUSD-Code gefundene Person.' : undefined,
      minimal: 'Datei mit LUSD L-01 zweimal: Geburt 04.03.2008, dann 06.05.2009.'
    };
  });

  await s.fallAsync('C13-06', 'LUSD-Code: legitime Klassen- und Mail-Korrektur bleibt bei derselben Person', async () => {
    const d = beispielBasis();
    const kopf = ['LUSD-Code', 'Nachname', 'Vorname', 'Klasse', 'Geburtsdatum', 'Mail'];
    const v1 = stammdatenPruefen(d, tabellenText([Object.fromEntries(zip(kopf, ['L-02', 'Probe', 'Lara', '2FOS 25-1', '04.03.2008', 'lara.alt@osz-lus.de']))], ';'), undefined, '2026-11-13');
    dateiAnwenden(d, v1);
    const p = person(d, 'Lara', 'Probe');
    const notizId = `q-0-${p.id}`;
    d.notizen.push({ id: notizId, schuelerId: p.id, datum: '2026-11-13', text: 'bleibt bei derselben Person' });
    const k = d.kurse.find((x: any) => x.id === 'k-fos');
    k.zellen = k.zellen ?? {};
    const leistung = k.leistungen[0].id;
    k.zellen[`${leistung}:${p.id}`] = { wert: 9 };
    const vor = zustand(d);
    const v2 = stammdatenPruefen(d, tabellenText([Object.fromEntries(zip(kopf, ['L-02', 'Probe', 'Lara', 'KBM 25-2', '04.03.2008', 'lara.neu@osz-lus.de']))], ';'), undefined, '2026-11-13');
    const a2 = stammdatenAnwenden(d, v2);
    const nach = person(d, 'Lara', 'Probe');
    const imKurs = d.kurse.find((x: any) => x.id === 'k-fos').schueler.includes(p.id);
    return {
      ok: ((v2 as any).konflikte ?? 0) === 0 && v2.treffer.length === 1 && a2.neu === 0 && nach?.id === p.id && nach?.klasse === 'KBM 25-2' && nach?.mailDienst === 'lara.neu@osz-lus.de' && personen(d, 'Lara', 'Probe').length === 1 && d.notizen.some((n: any) => n.id === notizId && n.schuelerId === p.id) && k.zellen[`${leistung}:${p.id}`]?.wert === 9 && imKurs,
      soll: 'Gleicher LUSD-Code mit gleichem Geburtsdatum ordnet dieselbe Person zu; Klasse und Mail werden korrigiert, keine Neuanlage, Notiz und Note bleiben bei derselben Person',
      ist: { konflikte: (v2 as any).konflikte ?? null, treffer: v2.treffer.length, angewendet: a2, vorId: p.id, nachId: nach?.id ?? null, klasse: nach?.klasse ?? null, mail: nach?.mailDienst ?? null, anzahl: personen(d, 'Lara', 'Probe').length, notizDa: d.notizen.some((n: any) => n.id === notizId && n.schuelerId === p.id), noteDa: k.zellen[`${leistung}:${p.id}`]?.wert === 9 },
      auswirkung: nach?.id !== p.id || personen(d, 'Lara', 'Probe').length > 1 ? 'Falsche Übernahme/Doppelperson trotz gleichem LUSD-Code.' : undefined,
      minimal: 'LUSD L-02, Klasse 2FOS 25-1 -> KBM 25-2, Mail geändert, gleicher Geburtstag.'
    };
  });

  await s.fallAsync('C13-07', 'LUSD-Code: fremder Name bei bekannter LUSD-Kennung und abweichendem Geburtstag stoppt', async () => {
    const d = beispielBasis();
    const kopf = ['LUSD-Code', 'Nachname', 'Vorname', 'Klasse', 'Geburtsdatum'];
    const v1 = stammdatenPruefen(d, tabellenText([Object.fromEntries(zip(kopf, ['L-03', 'Probe', 'Lara', '2FOS 25-1', '04.03.2008']))], ';'), undefined, '2026-11-13');
    dateiAnwenden(d, v1);
    const a = person(d, 'Lara', 'Probe');
    // Zweite Person mit anderem Namen/Geburtstag (ohne LUSD)
    const vB = dateiVorschau(d, [{ Nachname: 'Andere', Vorname: 'Nora', Klasse: '2FOS 25-1', Geburtsdatum: '05.06.2009' }]);
    dateiAnwenden(d, vB);
    const b = person(d, 'Nora', 'Andere');
    const vor = zustand(d);
    // Zeile trägt LUSD von A, aber Namen und Geburtstag von B.
    const v2 = stammdatenPruefen(d, tabellenText([Object.fromEntries(zip(kopf, ['L-03', 'Andere', 'Nora', '2FOS 25-1', '05.06.2009']))], ';'), undefined, '2026-11-13');
    const a2 = stammdatenAnwenden(d, v2, { aufnehmen: neueAufnehmen(v2) });
    const aNach = person(d, 'Lara', 'Probe');
    const bNach = person(d, 'Nora', 'Andere');
    return {
      ok: (v2 as any).konflikte === 1 && v2.treffer.length === 0 && v2.neu.length === 0 && zustand(d) === vor && a2.geburt === 0 && aNach?.geburt === '2008-03-04' && bNach?.geburt === '2009-06-05' && personen(d, 'Lara', 'Probe').length === 1 && personen(d, 'Nora', 'Andere').length === 1,
      soll: 'LUSD-Kennung von Person A mit Name/Geburtstag von Person B darf weder A noch B still überschreiben: Konflikt in der Vorschau, vollständiger Zustand unverändert',
      ist: { konflikte: (v2 as any).konflikte ?? null, treffer: v2.treffer.length, neu: v2.neu.length, angewendet: a2, unveraendert: zustand(d) === vor, geburtA: aNach?.geburt ?? null, geburtB: bNach?.geburt ?? null, ids: { a: a?.id, b: b?.id } },
      auswirkung: zustand(d) !== vor ? 'Falsche Übernahme: fremde Merkmale werden über den LUSD-Code einer anderen Person zugeordnet.' : undefined,
      minimal: 'A: LUSD L-03, Lara Probe, 04.03.2008; B: Nora Andere, 05.06.2009; Zeile L-03 + Nora Andere + 05.06.2009.'
    };
  });

  // 4. Geänderter Vorname.
  await s.fallAsync('C13-08', 'Geänderter Vorname bei gleicher ID und beidseitig gleichem Geburtstag ist eine legitime Korrektur', async () => {
    const d = basisMitWeb(4001, 'Lara', 'Probe', '2008-03-04');
    const spur = spurAnlegen(d, 4001, 1);
    const sPerson = person(d, 'Lara', 'Probe');
    const vor = zustand(d);
    let fehler = ''; let art = '';
    try {
      uebernehmen(d, paketAus([{ id: 4001, vorname: 'Larissa', nachname: 'Probe', geburt: '2008-03-04', klasse: '2FOS 25-1' }]), OPT4);
    } catch (e) { const f = textFehler(e); fehler = f.text; art = f.art; }
    const nach = person(d, 'Larissa', 'Probe');
    return {
      ok: !fehler && nach?.id === sPerson.id && nach?.geburt === '2008-03-04' && nach?.untisId === 4001 && spurOk(d, sPerson.id, spur.notizId, spur.wert) && personen(d, 'Lara', 'Probe').length === 0,
      soll: 'Geänderter Vorname bei gleicher ID, gleichem Nachnamen und beidseitig gleichem Geburtstag wird übernommen; Note und Notiz bleiben bei derselben Person',
      ist: { fehler: kuerze(fehler, 200), fehlerArt: art, vorId: sPerson.id, nachId: nach?.id ?? null, name: nach ? `${nach.vorname} ${nach.nachname}` : null, geburt: nach?.geburt ?? null, spurOk: spurOk(d, sPerson.id, spur.notizId, spur.wert), unveraendert: zustand(d) === vor },
      auswirkung: fehler ? 'Unnötige Sperre einer legitimen Vornamenskorrektur.' : undefined,
      minimal: 'ID 4001: Lara Probe -> Larissa Probe, Geburtstag beidseitig 2008-03-04.'
    };
  });

  await s.fallAsync('C13-09', 'Geänderter Vorname bei gleicher ID mit nur einseitig bekanntem Geburtstag: unnötige Sperre', async () => {
    const faelle = [
      { name: 'lokal kennt Geburtstag, WebUntis nicht', lokalGeburt: '2008-03-04', webGeburt: undefined },
      { name: 'WebUntis kennt Geburtstag, lokal nicht', lokalGeburt: undefined, webGeburt: '2008-03-04' }
    ];
    const ergebnisse: any[] = [];
    for (const f of faelle) {
      const d = beispielBasis();
      webPerson(d, { id: 4001, vorname: 'Lara', nachname: 'Probe', ...(f.lokalGeburt ? { geburt: f.lokalGeburt } : {}) });
      const sPerson = person(d, 'Lara', 'Probe');
      const spur = spurAnlegen(d, 4001, 2);
      let fehler = ''; let art = '';
      try {
        uebernehmen(d, paketAus([{ id: 4001, vorname: 'Larissa', nachname: 'Probe', ...(f.webGeburt ? { geburt: f.webGeburt } : {}), klasse: '2FOS 25-1' }]), OPT4);
      } catch (e) { const t = textFehler(e); fehler = t.text; art = t.art; }
      const nach = person(d, 'Larissa', 'Probe');
      ergebnisse.push({
        fall: f.name, gestoppt: !!fehler, fehler: kuerze(fehler, 180), fehlerArt: art,
        umbenannt: nach?.id === sPerson.id, geburt: nach?.geburt ?? null,
        spurOk: spurOk(d, sPerson.id, spur.notizId, spur.wert)
      });
    }
    const alleErlaubt = ergebnisse.every((e) => !e.gestoppt && e.umbenannt && e.spurOk && (!e.fall.includes('lokal kennt') || e.geburt === '2008-03-04'));
    const unnoetigeSperre = ergebnisse.filter((e) => e.gestoppt).map((e) => e.fall);
    return {
      ok: alleErlaubt,
      soll: 'Ein geänderter Vorname bei gleicher ID und gleichem Nachnamen ist eine legitime Korrektur; fehlt das Geburtsdatum auf einer Seite, darf daraus kein Widerspruch werden, solange kein anderes Datum widerspricht. (Beide Richtungen prüfen.)',
      ist: { ergebnisse, unnoetigeSperre },
      auswirkung: unnoetigeSperre.length ? `Unnötige Sperre: ${unnoetigeSperre.join('; ')}. Die Regel blockiert legitime Vornamenskapitalisierung/-änderung ohne manuelle Auflösung.` : undefined,
      minimal: 'ID 4001: Lara -> Larissa, Nachname gleich, Geburtstag nur auf einer Seite bekannt.'
    };
  });

  await s.fallAsync('C13-10', 'Fehlendes Geburtsdatum auf einer oder beiden Seiten bei gleicher ID und gleichem Namen ist erlaubt', async () => {
    const faelle = [
      { name: 'lokal kennt Geburtstag, WebUntis nicht', lokal: '2008-03-04', web: undefined, erwartet: '2008-03-04' },
      { name: 'WebUntis kennt Geburtstag, lokal nicht', lokal: undefined, web: '2008-03-04', erwartet: '2008-03-04' },
      { name: 'beide Seiten ohne Geburtstag', lokal: undefined, web: undefined, erwartet: undefined }
    ];
    const ergebnisse: any[] = [];
    for (const f of faelle) {
      const d = beispielBasis();
      webPerson(d, { id: 4001, vorname: 'Lara', nachname: 'Probe', ...(f.lokal ? { geburt: f.lokal } : {}) });
      const sPerson = person(d, 'Lara', 'Probe');
      const spur = spurAnlegen(d, 4001, 3);
      let fehler = ''; let art = '';
      try {
        uebernehmen(d, paketAus([{ id: 4001, vorname: 'Lara', nachname: 'Probe', ...(f.web ? { geburt: f.web } : {}), klasse: '2FOS 25-1' }]), OPT4);
      } catch (e) { const t = textFehler(e); fehler = t.text; art = t.art; }
      const nach = person(d, 'Lara', 'Probe');
      ergebnisse.push({
        fall: f.name, gestoppt: !!fehler, fehler: kuerze(fehler, 160), fehlerArt: art,
        gleichePerson: nach?.id === sPerson.id, geburt: nach?.geburt ?? null, geburtOk: (nach?.geburt || undefined) === f.erwartet,
        spurOk: spurOk(d, sPerson.id, spur.notizId, spur.wert)
      });
    }
    const ok = ergebnisse.every((e) => !e.gestoppt && e.gleichePerson && e.geburtOk && e.spurOk);
    return {
      ok,
      soll: 'Fehlt das Geburtsdatum auf einer oder beiden Seiten, ist die gleiche ID mit identischem Namen eine gültige Zuordnung: kein Stopp, bestätigtes Datum bleibt bzw. wird ergänzt, Spuren bleiben',
      ist: { ergebnisse },
      auswirkung: ergebnisse.some((e) => e.gestoppt) ? 'Unnötige Sperre bei fehlendem Geburtsdatum ohne Widerspruch.' : undefined,
      minimal: 'ID 4001, Lara Probe; Geburtstag nur lokal, nur WebUntis oder beidseitig leer.'
    };
  });

  await s.fallAsync('C13-11', 'Geänderter Vorname mit beidseitig widersprüchlichem Geburtstag stoppt vollständig', async () => {
    const d = basisMitWeb(4001, 'Lara', 'Probe', '2008-03-04');
    const sPerson = person(d, 'Lara', 'Probe');
    const spur = spurAnlegen(d, 4001, 4);
    const vor = zustand(d);
    let fehler = ''; let art = '';
    try {
      uebernehmen(d, paketAus([{ id: 4001, vorname: 'Larissa', nachname: 'Probe', geburt: '2009-05-06', klasse: '2FOS 25-1' }]), OPT4);
    } catch (e) { const t = textFehler(e); fehler = t.text; art = t.art; }
    const nach = person(d, 'Lara', 'Probe');
    return {
      ok: !!fehler && art === 'Error' && zustand(d) === vor && nach?.geburt === '2008-03-04' && nach?.id === sPerson.id && spurOk(d, sPerson.id, spur.notizId, spur.wert),
      soll: 'Widersprechen sich zwei bekannte Geburtstage bei gleicher ID, stoppt der Abgleich vor jeder Änderung (Error-Meldung); Zustand, Name, Note und Notiz bleiben unverändert',
      ist: { gestoppt: !!fehler, fehler: kuerze(fehler, 200), fehlerArt: art, unveraendert: zustand(d) === vor, name: nach ? `${nach.vorname} ${nach.nachname}` : null, geburt: nach?.geburt ?? null, spurOk: spurOk(d, sPerson.id, spur.notizId, spur.wert) },
      gegenprobe: 'C13-08 (gleiches Geburtsdatum) erlaubt die Vornamensänderung'
    };
  });

  // 5. Mehrere gleichnamige Dateipersonen.
  await s.fallAsync('C13-12', 'Mehrere gleichnamige Dateipersonen mit verschiedenem Geburtstag: WebUntis ordnet eindeutig zu', async () => {
    const d = beispielBasis();
    const v1 = dateiVorschau(d, [{ Nachname: 'Probe', Vorname: 'Lara', Klasse: '2FOS 25-1', Geburtsdatum: '04.03.2008' }]);
    dateiAnwenden(d, v1);
    const v2 = dateiVorschau(d, [{ Nachname: 'Probe', Vorname: 'Lara', Klasse: '2FOS 25-1', Geburtsdatum: '06.05.2009' }]);
    dateiAnwenden(d, v2);
    const vorDatei = personen(d, 'Lara', 'Probe');
    const ziel = vorDatei.find((p: any) => p.geburt === '2008-03-04');
    const andere = vorDatei.find((p: any) => p.geburt === '2009-05-06');
    if (ziel) {
      const k = d.kurse.find((x: any) => x.id === 'k-fos');
      d.notizen.push({ id: 'q-ziel', schuelerId: ziel.id, datum: '2026-11-13', text: 'bleibt bei der passenden Dateiperson' });
      k.zellen[`${k.leistungen[0].id}:${ziel.id}`] = { wert: 11 };
    }
    const vor = zustand(d);
    let fehler = ''; let art = '';
    try {
      uebernehmen(d, paketAus([{ id: 4001, vorname: 'Lara', nachname: 'Probe', geburt: '2008-03-04', klasse: '2FOS 25-1' }]), OPT4);
    } catch (e) { const t = textFehler(e); fehler = t.text; art = t.art; }
    const alle = personen(d, 'Lara', 'Probe');
    const nachZiel = alle.find((p: any) => p.geburt === '2008-03-04');
    const zielIdOk = !!nachZiel && nachZiel.id === ziel?.id && nachZiel.untisId === 4001;
    const keineDritte = alle.length === 2;
    const spurBleibt = !!ziel && d.notizen.some((n: any) => n.id === 'q-ziel' && n.schuelerId === ziel.id) &&
      d.kurse.find((x: any) => x.id === 'k-fos').zellen[`${d.kurse.find((x: any) => x.id === 'k-fos').leistungen[0].id}:${ziel.id}`]?.wert === 11;
    return {
      ok: !fehler && keineDritte && zielIdOk && spurBleibt,
      soll: 'Zwei gleichnamige Dateipersonen mit unterschiedlichem Geburtsdatum: WebUntis ordnet die ID über das Geburtsdatum eindeutig der passenden Dateiperson zu oder stoppt; keine dritte Person, Spuren bleiben',
      ist: { fehler: kuerze(fehler, 180), fehlerArt: art, vorAnzahl: vorDatei.length, nachAnzahl: alle.length, personen: alle.map((p: any) => ({ id: p.id, geburt: p.geburt, untisId: p.untisId ?? null, herkunft: p.herkunft ?? null })), zielId: ziel?.id ?? null, andereId: andere?.id ?? null, zielIdOk, keineDritte, spurBleibt, zustandGeaendert: zustand(d) !== vor },
      auswirkung: !keineDritte || !zielIdOk ? 'Falsche Übernahme/Doppelanlage: WebUntis legt bei mehreren gleichnamigen Dateipersonen eine dritte Person an, statt die passende zu treffen.' : undefined,
      minimal: 'Dateipersonen Lara Probe (2008-03-04) und Lara Probe (2009-05-06); WebUntis id 4001 Lara Probe 2008-03-04.'
    };
  });

  await s.fallAsync('C13-13', 'Mehrere gleichnamige Dateipersonen mit gleichem Geburtstag: kein stiller Drittzugang', async () => {
    const d = beispielBasis();
    const k = d.kurse.find((x: any) => x.id === 'k-fos');
    const a = { id: 'datei-a', vorname: 'Lara', nachname: 'Probe', geburt: '2008-03-04', geschlecht: 'w', mailDienst: '', herkunft: 'datei' };
    const b = { id: 'datei-b', vorname: 'Lara', nachname: 'Probe', geburt: '2008-03-04', geschlecht: 'w', mailDienst: '', herkunft: 'datei' };
    d.schueler.push(a, b);
    k.schueler.push(a.id, b.id);
    d.notizen.push({ id: 'q-a', schuelerId: a.id, datum: '2026-11-13', text: 'Notiz A' });
    k.zellen[`${k.leistungen[0].id}:${a.id}`] = { wert: 12 };
    const vor = zustand(d);
    let fehler = ''; let art = '';
    try {
      uebernehmen(d, paketAus([{ id: 4001, vorname: 'Lara', nachname: 'Probe', geburt: '2008-03-04', klasse: '2FOS 25-1' }]), OPT4);
    } catch (e) { const t = textFehler(e); fehler = t.text; art = t.art; }
    const alle = personen(d, 'Lara', 'Probe');
    return {
      ok: !!fehler && art === 'Error' && zustand(d) === vor && alle.length === 2,
      soll: 'Zwei gleichnamige Dateipersonen mit identischem Geburtstag sind ohne Kennung nicht unterscheidbar: der Abgleich stoppt mit Zuordnungsmeldung vor jeder Änderung, statt still eine dritte Person anzulegen; Zustand unverändert',
      ist: { gestoppt: !!fehler, fehler: kuerze(fehler, 200), fehlerArt: art, unveraendert: zustand(d) === vor, anzahl: alle.length, personen: alle.map((p: any) => ({ id: p.id, untisId: p.untisId ?? null })), notizABleibt: d.notizen.some((n: any) => n.id === 'q-a' && n.schuelerId === a.id) },
      auswirkung: !fehler || alle.length > 2 ? 'Falsche Übernahme: bei mehrdeutigen gleichnamigen Dateipersonen entsteht eine dritte Person statt eines Stopps.' : undefined,
      minimal: 'Dateipersonen A und B: Lara Probe, beide 2008-03-04; WebUntis id 4001 Lara Probe 2008-03-04.'
    };
  });

  // 6. Weitere legitime Korrekturen.
  await s.fallAsync('C13-14', 'Legitime Korrektur: Nachname bei gleicher ID und gleichem Geburtstag wird übernommen', async () => {
    const d = basisMitWeb(4001, 'Lara', 'Probe', '2008-03-04');
    const sPerson = person(d, 'Lara', 'Probe');
    const spur = spurAnlegen(d, 4001, 5);
    let fehler = ''; let art = '';
    try {
      uebernehmen(d, paketAus([{ id: 4001, vorname: 'Lara', nachname: 'Probel', geburt: '2008-03-04', klasse: '2FOS 25-1' }]), OPT4);
    } catch (e) { const t = textFehler(e); fehler = t.text; art = t.art; }
    const nach = person(d, 'Lara', 'Probel');
    return {
      ok: !fehler && nach?.id === sPerson.id && nach?.geburt === '2008-03-04' && spurOk(d, sPerson.id, spur.notizId, spur.wert),
      soll: 'Nachnamensänderung bei gleicher ID und gleichem Geburtstag wird übernommen; Note und Notiz bleiben bei derselben Person',
      ist: { fehler: kuerze(fehler, 180), fehlerArt: art, vorId: sPerson.id, nachId: nach?.id ?? null, name: nach ? `${nach.vorname} ${nach.nachname}` : null, spurOk: spurOk(d, sPerson.id, spur.notizId, spur.wert) },
      auswirkung: fehler ? 'Unnötige Sperre einer legitimen Nachnamenskorrektur.' : undefined,
      minimal: 'ID 4001: Lara Probe -> Lara Probel, Geburtstag gleich.'
    };
  });

  await s.fallAsync('C13-15', 'Legitime Korrektur: Datei ergänzt fehlendes Geburtsdatum einer Person ohne Kennung', async () => {
    const d = beispielBasis();
    // Bestehende Person ohne Geburtstag und ohne WebUntis-Nummer, per Datei angelegt.
    const v0 = dateiVorschau(d, [{ Nachname: 'Probe', Vorname: 'Lara', Klasse: '2FOS 25-1', Geburtsdatum: '' }]);
    dateiAnwenden(d, v0);
    const p = person(d, 'Lara', 'Probe');
    if (p) { p.geburt = ''; p.id = p.id; }
    const vor = zustand(d);
    const v1 = dateiVorschau(d, [{ Nachname: 'Probe', Vorname: 'Lara', Klasse: '2FOS 25-1', Geburtsdatum: '04.03.2008' }]);
    const a = stammdatenAnwenden(d, v1);
    const nach = person(d, 'Lara', 'Probe');
    return {
      ok: ((v1 as any).konflikte ?? 0) === 0 && v1.treffer.length === 1 && a.neu === 0 && nach?.geburt === '2008-03-04' && nach?.id === p?.id && personen(d, 'Lara', 'Probe').length === 1,
      soll: 'Eine Datei ergänzt das fehlende Geburtsdatum bei derselben Person (Name/Klasse, ohne Kennung): Treffer statt Neuanlage, Geburtstag wird gesetzt, eine Person',
      ist: { konflikte: (v1 as any).konflikte ?? null, treffer: v1.treffer.length, neu: v1.neu.length, angewendet: a, vorId: p?.id ?? null, nachId: nach?.id ?? null, geburt: nach?.geburt ?? null, unveraendert: zustand(d) === vor, anzahl: personen(d, 'Lara', 'Probe').length },
      auswirkung: nach?.geburt !== '2008-03-04' || personen(d, 'Lara', 'Probe').length > 1 ? 'Falsche Übernahme/Doppelperson bei Ergänzung eines fehlenden Geburtsdatums.' : undefined,
      minimal: 'Datei 1: Lara Probe ohne Geburtstag; Datei 2: Lara Probe 04.03.2008.'
    };
  });

  await s.fallAsync('C13-16', 'Legitime Korrektur: Geburtsdatum bei gleicher ID in der Datei wird als Konflikt blockiert (unnötige Sperre)', async () => {
    const d = basisMitWeb(4001, 'Lara', 'Probe', '2008-03-04');
    const p = person(d, 'Lara', 'Probe');
    const vor = zustand(d);
    const v = stammdatenPruefen(d, tabellenText([{ id: '4001', foreName: 'Lara', longName: 'Probe', 'klasse.name': '2FOS 25-1', birthDate: '2008-05-06' }], '\t'), undefined, '2026-11-13');
    const a = stammdatenAnwenden(d, v);
    const nach = person(d, 'Lara', 'Probe');
    // Erwartung: sichtbare Korrektur/Entscheidung statt stiller Blockade ohne Auflösungsweg; hier zählt die historische Erwartung (B4-10): Änderung wird übernommen.
    return {
      ok: v.treffer.length === 1 && a.geburt === 1 && a.zugeordnet === 1 && nach?.geburt === '2008-05-06',
      soll: 'Legitime Datei-Korrektur des Geburtsdatums bei gleicher Kennung (B4-10) wird als Treffer mit sichtbarer Geburtsänderung übernommen; ohne manuelle Auflösung darf sie nicht still als Konflikt verschwinden',
      ist: { treffer: v.treffer.length, konflikte: (v as any).konflikte ?? null, neu: v.neu.length, angewendet: a, vorGeburt: p?.geburt ?? null, nachGeburt: nach?.geburt ?? null, unveraendert: zustand(d) === vor },
      auswirkung: v.treffer.length === 0 ? 'Unnötige Sperre: patch blockiert die Datei-Geburtsdatums-Korrektur still als Konflikt, ohne Auflösungsweg; neue Regression gegenüber B4-10.' : undefined,
      minimal: 'WebUntis-Person id 4001 Geburt 2008-03-04; Datei id 4001 gleicher Name Geburt 2008-05-06 -> Konflikt statt Korrektur.'
    };
  });

  await s.fallAsync('C13-17', 'WebUntis-Korrektur des Geburtsdatums bei gleicher ID: Schutz vor Überschreiben, manuelle Auflösung fehlt', async () => {
    const d = basisMitWeb(4001, 'Lara', 'Probe', '2008-03-04');
    const p = person(d, 'Lara', 'Probe');
    const vor = zustand(d);
    let fehler = ''; let art = '';
    try {
      uebernehmen(d, paketAus([{ id: 4001, vorname: 'Lara', nachname: 'Probe', geburt: '2008-05-06', klasse: '2FOS 25-1' }]), OPT4);
    } catch (e) { const t = textFehler(e); fehler = t.text; art = t.art; }
    const nach = person(d, 'Lara', 'Probe');
    const unveraendert = zustand(d) === vor;
    if (!fehler) {
      return {
        ok: false,
        soll: 'Kein stilles Überschreiben eines bekannten Geburtsdatums; Stop mit Meldung ist sicher',
        ist: { gestoppt: false, vorGeburt: p?.geburt ?? null, nachGeburt: nach?.geburt ?? null, unveraendert },
        auswirkung: 'Falsche Übernahme: abweichendes WebUntis-Geburtsdatum überschreibt still den bekannten Wert.',
        minimal: 'ID 4001: lokal 2008-03-04, WebUntis 2008-05-06.'
      };
    }
    const sichererStopp = art === 'Error' && unveraendert && nach?.geburt === '2008-03-04';
    return {
      status: sichererStopp ? 'fachlich offen' : 'Fehler',
      soll: 'Beim bekannten abweichenden Geburtsdatum stoppt der Abgleich sicher vor jeder Änderung; ob eine legitime Korrektur möglich sein muss, ist ohne manuelle Auflösungsfunktion fachlich offen',
      ist: { gestoppt: true, fehler: kuerze(fehler, 200), fehlerArt: art, unveraendert, vorGeburt: p?.geburt ?? null, nachGeburt: nach?.geburt ?? null, aufloesungsfunktionInApp: false },
      auswirkung: sichererStopp ? 'Kein Datenverlust, aber legitime Geburtsdatums-Korrektur ist ohne manuelle Auflösung blockiert; Entscheidung offen.' : 'Abbruch nicht als erwarteter sicherer Stopp erkennbar.',
      minimal: 'ID 4001: lokal 2008-03-04, WebUntis 2008-05-06.'
    };
  });

  // 7. Fehlerhafter letzter Datensatz im WebUntis-Paket darf keinen Teilimport auslösen.
  await s.fallAsync('C13-18', 'Fehlerhafter letzter Datensatz im WebUntis-Paket löst keinen Teilimport aus', async () => {
    const d = beispielBasis();
    // Dateiperson ohne WebUntis-Nummer, zu der die letzte Zeile widersprüchlich ist.
    const v0 = dateiVorschau(d, [{ Nachname: 'Probe', Vorname: 'Lara', Klasse: '2FOS 25-1', Geburtsdatum: '04.03.2008' }]);
    dateiAnwenden(d, v0);
    const lara = person(d, 'Lara', 'Probe');
    const vor = zustand(d);
    let fehler = ''; let art = '';
    try {
      uebernehmen(d, paketAus([
        { id: 4100, vorname: 'Ben', nachname: 'Neu', geburt: '2008-01-02', klasse: '2FOS 25-1' },
        { id: 4101, vorname: 'Lara', nachname: 'Probe', geburt: '2009-05-06', klasse: '2FOS 25-1' }
      ]), OPT4);
    } catch (e) { const t = textFehler(e); fehler = t.text; art = t.art; }
    const benDa = !!person(d, 'Ben', 'Neu');
    const laraNach = person(d, 'Lara', 'Probe');
    const unveraendert = zustand(d) === vor;
    return {
      ok: !!fehler && art === 'Error' && unveraendert && !benDa && laraNach?.geburt === '2008-03-04' && laraNach?.untisId === undefined && personen(d, 'Lara', 'Probe').length === 1,
      soll: 'Ein WebUntis-Paket mit gültigem ersten Datensatz und fehlerhaftem letzten Datensatz (Geburtsdatum widerspricht Dateiperson) stoppt vor jeder Änderung: kein Teilimport von Ben Neu, Lara bleibt unverändert ohne WebUntis-Nummer, Zustand vollständig gleich',
      ist: { gestoppt: !!fehler, fehler: kuerze(fehler, 200), fehlerArt: art, unveraendert, benAngelegt: benDa, laraGeburt: laraNach?.geburt ?? null, laraUntisId: laraNach?.untisId ?? null, laraId: lara?.id ?? null, anzahlLara: personen(d, 'Lara', 'Probe').length },
      auswirkung: !unveraendert || benDa ? 'Teilimport: gültige frühere Zeile wird übernommen, bevor der Fehler der letzten Zeile bemerkt wird.' : undefined,
      minimal: 'Dateiperson Lara Probe 2008-03-04; Paket: [4100 Ben Neu gültig, 4101 Lara Probe 2009-05-06 widersprüchlich].'
    };
  });

  // 8. C13-19: Identische Eingabefelder, zwei fachliche Deutungen (C13-09, Vorname).
  await s.fallAsync('C13-19', 'C13-09 mit identischen Eingabefeldern: legitime Vornamenskorrektur und gefährliche Verwechslung sind nicht unterscheidbar', async () => {
    const eingabe = { id: 4001, vorname: 'Larissa', nachname: 'Probe', klasse: '2FOS 25-1' };
    function lauf(): any {
      const d = beispielBasis();
      webPerson(d, { id: 4001, vorname: 'Lara', nachname: 'Probe', geburt: '2008-03-04' });
      const sPerson = person(d, 'Lara', 'Probe');
      const spur = spurAnlegen(d, 4001, 4);
      const vor = zustand(d);
      let fehler = ''; let art = '';
      try { uebernehmen(d, paketAus([eingabe]), OPT4); }
      catch (e) { const t = textFehler(e); fehler = t.text; art = t.art; }
      const nach = person(d, 'Larissa', 'Probe') ?? person(d, 'Lara', 'Probe');
      return {
        gestoppt: !!fehler, fehler: kuerze(fehler, 200), fehlerArt: art,
        unveraendert: zustand(d) === vor, umbenannt: nach?.vorname === 'Larissa',
        notizOk: !!sPerson && spurOk(d, sPerson.id, spur.notizId, spur.wert),
        anzahlLarissa: personen(d, 'Larissa', 'Probe').length,
        anzahlLara: personen(d, 'Lara', 'Probe').length,
        notizAnSPerson: d.notizen.find((n: any) => n.id === spur.notizId)?.schuelerId === sPerson?.id
      };
    }
    const legitim = lauf();
    const verwechslung = lauf();
    const identischeAntwort = JSON.stringify(legitim) === JSON.stringify(verwechslung);
    if (!legitim.gestoppt) {
      return {
        ok: false,
        soll: 'Bei identischen sichtbaren Eingabefeldern (ID 4001, Vorname Lara -> Larissa, Nachname Probe, Geburtstag nur lokal) darf weder die App noch der Test aus Namensgleichheit eine fachliche Freigabe ableiten; eine Verwechslung wäre sonst still möglich.',
        ist: { identischeAntwort, legitim, verwechslung, notizSchutz: legitim.notizAnSPerson },
        auswirkung: 'Automatische Freigabe aus Namensgleichheit/ID ohne explizite Bestätigung pro Person; Noten und Notizen können bei einer ID-Wiederverwendung an die falsche Person gebunden bleiben.',
        minimal: 'Lokale Person Lara Probe (1504, Geburt 2008-03-04) mit Note/Notiz; WebUntis-Paket id 4001 Larissa Probe ohne Geburtstag.'
      };
    }
    return {
      status: legitim.notizOk && legitim.unveraendert && identischeAntwort ? 'fachlich offen' : 'Fehler',
      soll: 'C13-09 auf #204: Die Eingabefelder sind für legitime Vornamenskorrektur und gefährliche Verwechslung identisch. Die App stoppt sicher und lässt Noten/Notizen bei der bestehenden Person; es fehlt eine explizite Bestätigung pro Person, die die Übernahme erst nach Prüfung von Noten/Notizen erlaubt.',
      ist: {
        identischeAntwort, legitim, verwechslung,
        notizSchutz: { bleibtBeiBestehenderPerson: legitim.notizAnSPerson, noteUndNotizOk: legitim.notizOk },
        grenze: 'Aus Namensgleichheit oder gleicher ID folgt keine fachliche Freigabe; die beiden Welten sind app-seitig nicht unterscheidbar.',
        skizzeBestaetigungProPerson: {
          zeigt: ['bestehende Person (interne ID, WebUntis-ID, Name, Geburtstag, Klasse)', 'eingehende Zeile (Quelle, ID, Name, Geburtstag, Klasse)', 'Unterschiede in Name und Geburtstag', 'betroffene Noten, Notizen und Fehlzeiten der bestehenden Person mit Anzahl und letzter Änderung'],
          entscheidung: ['Als dieselbe Person bestätigen und nur Name/Geburtstag aktualisieren; Noten und Notizen bleiben unverändert bei dieser Person.', 'Als andere Person behandeln: neue Person anlegen, bestehende Person unverändert lassen.', 'Abbrechen und nichts übernehmen.'],
          schutz: 'Bestätigung bindet an die bestehende Personen-ID, nicht an Namensgleichheit; keine Sammelbestätigung; keine automatische Übertragung von Noten oder Notizen; Protokoll ohne Personendaten.'
        }
      },
      auswirkung: 'Sicherer Stopp ohne Datenverlust, aber ohne explizite Bestätigung pro Person ist die legitime Korrektur blockiert und die Verwechslung nur zufällig mitgeschützt.',
      minimal: 'Zwei identische Welten mit ID 4001, Lara -> Larissa, Probe, nur lokalem Geburtstag; Antwort vergleichen.'
    };
  });

  // 9. C13-20: Identische Eingabefelder, zwei fachliche Deutungen (C13-16, Geburtsdatum Datei).
  await s.fallAsync('C13-20', 'C13-16 mit identischen Eingabefeldern: legitime Geburtsdatums-Korrektur und gefährliche Verwechslung sind nicht unterscheidbar', async () => {
    const rows = [{ id: '4001', foreName: 'Lara', longName: 'Probe', 'klasse.name': '2FOS 25-1', birthDate: '2008-05-06' }];
    function lauf(): any {
      const d = basisMitWeb(4001, 'Lara', 'Probe', '2008-03-04');
      const sPerson = person(d, 'Lara', 'Probe');
      const spur = spurAnlegen(d, 4001, 5);
      const vor = zustand(d);
      const v = stammdatenPruefen(d, tabellenText(rows, '\t'), undefined, '2026-11-13');
      const a = dateiAnwenden(d, v);
      const nach = person(d, 'Lara', 'Probe');
      return {
        // Der Patch überspringt die widersprüchliche Zeile still als Konflikt ohne sichtbare Konfliktliste.
        gestoppt: v.treffer.length === 0 && v.neu.length === 0 && zustand(d) === vor,
        treffer: v.treffer.length, konflikte: (v as any).konflikte?.length ?? null, neu: v.neu.length,
        angewendet: a, unveraendert: zustand(d) === vor,
        geburt: nach?.geburt ?? null, umbenannt: false,
        notizOk: !!sPerson && spurOk(d, sPerson.id, spur.notizId, spur.wert),
        notizAnSPerson: d.notizen.find((n: any) => n.id === spur.notizId)?.schuelerId === sPerson?.id
      };
    }
    const legitim = lauf();
    const verwechslung = lauf();
    const identischeAntwort = JSON.stringify(legitim) === JSON.stringify(verwechslung);
    if (!legitim.gestoppt) {
      return {
        ok: false,
        soll: 'Bei identischen sichtbaren Eingabefeldern (Datei-ID 4001, Name gleich, Geburtsdatum 2008-03-04 -> 2008-05-06) darf weder die App noch der Test aus Namensgleichheit eine fachliche Freigabe ableiten; eine Verwechslung wäre sonst still möglich.',
        ist: { identischeAntwort, legitim, verwechslung, notizSchutz: legitim.notizAnSPerson },
        auswirkung: 'Automatische Übernahme eines abweichenden Geburtsdatums bei Namensgleichheit und gleicher ID ohne explizite Bestätigung pro Person; Noten und Notizen können an der verwechselten Person hängen bleiben.',
        minimal: 'Lokale Person Lara Probe (4001) Geburt 2008-03-04 mit Note/Notiz; Datei 4001 Lara Probe Geburt 2008-05-06.'
      };
    }
    return {
      status: legitim.notizOk && legitim.unveraendert && identischeAntwort ? 'fachlich offen' : 'Fehler',
      soll: 'C13-16 auf #204: Die Eingabefelder sind für legitime Geburtsdatums-Korrektur und gefährliche Verwechslung identisch. Die App stoppt sicher als Konflikt und lässt Noten/Notizen bei der bestehenden Person; es fehlt eine explizite Bestätigung pro Person, die die Übernahme erst nach Prüfung von Noten/Notizen erlaubt.',
      ist: {
        identischeAntwort, legitim, verwechslung,
        notizSchutz: { bleibtBeiBestehenderPerson: legitim.notizAnSPerson, noteUndNotizOk: legitim.notizOk },
        grenze: 'Aus Namensgleichheit oder gleicher ID folgt keine fachliche Freigabe; die beiden Welten sind app-seitig nicht unterscheidbar.',
        skizzeBestaetigungProPerson: {
          zeigt: ['bestehende Person (interne ID, WebUntis-ID, Name, Geburtstag, Klasse)', 'eingehende Dateizeile (Quelle, ID, Name, Geburtstag, Klasse)', 'Unterschiede in Name und Geburtstag', 'betroffene Noten, Notizen und Fehlzeiten der bestehenden Person mit Anzahl und letzter Änderung'],
          entscheidung: ['Als dieselbe Person bestätigen und nur Name/Geburtstag aktualisieren; Noten und Notizen bleiben unverändert bei dieser Person.', 'Als andere Person behandeln: neue Person anlegen, bestehende Person unverändert lassen.', 'Abbrechen und nichts übernehmen.'],
          schutz: 'Bestätigung bindet an die bestehende Personen-ID, nicht an Namensgleichheit; keine Sammelbestätigung; keine automatische Übertragung von Noten oder Notizen; Protokoll ohne Personendaten.'
        }
      },
      auswirkung: 'Sicherer Konfliktstopp ohne Datenverlust, aber ohne explizite Bestätigung pro Person ist die legitime Korrektur blockiert und die Verwechslung nur zufällig mitgeschützt.',
      minimal: 'Zwei identische Welten mit Datei-ID 4001, gleichem Namen, Geburt 2008-03-04 -> 2008-05-06; Antwort vergleichen.'
    };
  });
}

function zip(a: string[], b: string[]): [string, string][] {
  return a.map((k, i) => [k, b[i] ?? ''] as [string, string]);
}
