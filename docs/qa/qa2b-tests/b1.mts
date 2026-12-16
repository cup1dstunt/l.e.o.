// QA 2B · B1: A3/ID-06, CSV-Berichte und ID-Grenzen im angefragten Klassenbericht.
import { uhr } from './welt.mts';
import { FallSammler } from './fall.mts';
import {
  kleinSitzung, kleinDaten, berichtCsv, BERICHTSPALTEN, SCHUELER, OPT,
  berichtMitId, berichtZeile, berichtMitZeile, ersetzeTrenner, holeUndUebernimm, kleinDaten as daten
} from './klein.mts';
import { enthaeltPersonendaten, formFehler } from './pruefung.mts';

const NAMEN = SCHUELER.map((p) => ({ vorname: p.vorname, nachname: p.nachname, geburt: p.birthDate })).concat([{ vorname: 'Kopie', nachname: 'Zwei', geburt: '' }]);
const IDS = SCHUELER.map((p) => p.id).concat([8888, 1001, 9999]);

async function basis(): Promise<{ d: any; sitzung: any }> {
  uhr('2026-11-13T13:00:00+01:00');
  const d = kleinDaten('2026-11-13T13:00:00+01:00');
  await holeUndUebernimm(kleinSitzung().sitzung, d);
  return { d, sitzung: kleinSitzung() };
}

function lokaleNote(d: any, id = 1001): string {
  const s = d.schueler.find((x: any) => x.untisId === id);
  if (!s) throw new Error('Person fehlt: ' + id);
  s.geburt = s.geburt || '2008-01-15';
  const k = d.kurse.find((x: any) => x.klasse === 'BFS 25-1' && x.fach === 'Englisch');
  if (k) k.zellen[`${k.leistungen[0].id}:${s.id}`] = { wert: 7 };
  d.notizen.push({ id: 'lokal-' + id, schuelerId: s.id, datum: '2026-11-13', text: 'lokale Notiz' });
  return s.id;
}

async function pruefeBerichtStopp(
  d: any, report: string, erwartetMuster: RegExp, opt: any = {}, meta: { weitereIds?: number[] } = {}
) {
  const vor = JSON.stringify(d);
  const sz = kleinSitzung({ bericht: (id) => id === 1 ? report : berichtCsv('FOS 26-1') });
  const r = await holeUndUebernimm(sz.sitzung, d, opt, { bekannt: (await import('../../../app/src/lib/untisimport/abruf.ts')).bekanntAus(d) });
  const holenErwartet = erwartetMuster.test(r.holenFehler);
  const uebernahmeErwartet = erwartetMuster.test(r.uebernahmeFehler);
  const irgendeinFehler = r.holenFehler || r.uebernahmeFehler;
  const erwartet = (holenErwartet || uebernahmeErwartet) && !!(r.holenFehler || r.uebernahmeFehler);
  const unerwartet = !!irgendeinFehler && !erwartet;
  const unveraendert = JSON.stringify(d) === vor;
  const daten = enthaeltPersonendaten(irgendeinFehler, NAMEN, meta.weitereIds ?? IDS);
  return {
    ok: erwartet && unveraendert && daten.length === 0 && !unerwartet,
    soll: 'Abruf oder Übernahme stoppt mit erwartetem Schüler-ID-Hinweis, unverändertem lokalem Bestand und ohne Personendaten',
    ist: { holenFehler: r.holenFehler.slice(0, 180), uebernahmeFehler: r.uebernahmeFehler.slice(0, 180), paket: !!r.paket, unveraendert, personendaten: daten, unerwartet },
    minimal: { report: report.slice(0, 260) }
  };
}

export async function laufeB1(s: FallSammler): Promise<void> {
  uhr('2026-11-13T13:00:00+01:00');
  const { d: dA } = await basis();
  const bfs = berichtCsv('BFS 25-1');
  const kopf = BERICHTSPALTEN.join('\t');

  // Kontrollberichte und Trennzeichen
  const trennerFaelle: [string, string][] = [
    ['B1-01', bfs],
    ['B1-02', ersetzeTrenner(bfs, ',')],
    ['B1-03', ersetzeTrenner(bfs, ';')],
    ['B1-04', '\uFEFF  ' + bfs.split('\n').map((z) => '  ' + z.replaceAll('\t', ' ; ') + '  ').join('\n') + '\n']
  ];
  for (const [id, report] of trennerFaelle) {
    await s.fallAsync(id, 'Gültiger Bericht mit ' + (id === 'B1-01' ? 'Tab' : id === 'B1-02' ? 'Komma' : id === 'B1-03' ? 'Semikolon' : 'BOM, Leerzeichen und Semikolon'), async () => {
      const d = structuredClone(dA);
      const sz = kleinSitzung({ bericht: (k) => k === 1 ? report : berichtCsv('FOS 26-1') });
      const r = await holeUndUebernimm(sz.sitzung, d, OPT);
      const bfsKurs = d.kurse.find((k: any) => k.klasse === 'BFS 25-1' && k.fach === 'Englisch');
      const ids = (bfsKurs?.schueler ?? []).map((x: string) => d.schueler.find((y: any) => y.id === x)?.untisId).sort((a: number, b: number) => a - b);
      return {
        ok: !r.holenFehler && !r.uebernahmeFehler && JSON.stringify(ids) === JSON.stringify([1001, 1003, 1004, 1005]),
        soll: { keineFehler: true, bfsIds: [1001, 1003, 1004, 1005] },
        ist: { holenFehler: r.holenFehler, uebernahmeFehler: r.uebernahmeFehler, bfsIds: ids }
      };
    });
  }

  // fehlender Bericht, leere Antwort, fehlende Klassenspalte und gültiger Bericht als getrennte Kontrollen
  for (const [id, titel, report, erwartung] of [
    ['B1-05', 'Fehlender Bericht (null) ändert die alte Klassenliste nicht', null as any, 'alte Liste bleibt'],
    ['B1-06', 'Leere Antwort ändert die alte Klassenliste nicht', '', 'alte Liste bleibt'],
    ['B1-07', 'Bericht ohne Klassenspalte wird nicht als eigene Liste missbraucht', 'id\tforeName\tlongName\tbirthDate\n1001\tAlex\tGleich\t2008-01-15', 'alte Liste bleibt, keine Fremdzuordnung'],
    ['B1-08', 'Gültiger Bericht ist die Gegenprobe zu den Fehlerfällen', bfs, 'Liste vollständig']
  ] as [string, string, string | null, string][]) {
    await s.fallAsync(id, titel, async () => {
      const d = structuredClone(dA);
      const sz = kleinSitzung({ bericht: (k) => k === 1 ? report : berichtCsv('FOS 26-1') });
      const r = await holeUndUebernimm(sz.sitzung, d, OPT);
      const kurs = d.kurse.find((k: any) => k.klasse === 'BFS 25-1' && k.fach === 'Englisch');
      const ids = (kurs?.schueler ?? []).map((x: string) => d.schueler.find((y: any) => y.id === x)?.untisId).sort((a: number, b: number) => a - b);
      const erwartetIds = [1001, 1003, 1004, 1005];
      const ok = erwartung === 'alte Liste bleibt'
        ? ids.length === 4 && erwartetIds.every((x) => ids.includes(x)) && !r.holenFehler
        : JSON.stringify(ids) === JSON.stringify(erwartetIds);
      return { ok, soll: erwartung, ist: { ids, holenFehler: r.holenFehler, uebernahmeFehler: r.uebernahmeFehler, stammdaten: r.paket?.stammdaten.length } };
    });
  }

  // ungültige IDs in der angefragten Klasse, jeweils Abruf und Übernahme getrennt abgefangen
  const ungueltig: [string, string, RegExp][] = [
    ['leer', '', /Schüler-ID/],
    ['null', 'null', /Schüler-ID/],
    ['null_nummer', '0', /Schüler-ID/],
    ['negativ', '-1', /Schüler-ID/],
    ['bruch', '1.5', /Schüler-ID/],
    ['fuehrende_null', '01001', /Schüler-ID/],
    ['exponent', '1001e0', /Schüler-ID/],
    ['bool', 'true', /Schüler-ID/],
    ['unsicher_plus', '9007199254740993', /Schüler-ID/],
    ['unsicher_2hoch53', '9007199254740992', /Schüler-ID/],
    ['unbekannt', '8888', /Schüler-ID im Klassenbericht fehlt|Schüler-ID/],
    ['unbekannt_hoch', '99999999', /Schüler-ID/]
  ];
  let nr = 10;
  for (const [name, wert, muster] of ungueltig) {
    await s.fallAsync('B1-' + String(nr++).padStart(2, '0'), 'Ungültige oder unbekannte ID im BFS-Bericht: ' + name, async () => {
      const d = structuredClone(dA);
      const report = berichtMitId(bfs, '1001', wert);
      return pruefeBerichtStopp(d, report, muster, OPT);
    });
  }
  // gültige Grenze 2^53-1: Zahl ist sicher, aber nicht in getStudents, daher unbekannter Berichtseintrag
  await s.fallAsync('B1-22', 'Sichere Grenze 2^53-1 wird als bekannte Zahl gelesen und als unbekannt gestoppt', async () => {
    const d = structuredClone(dA);
    return pruefeBerichtStopp(d, berichtMitId(bfs, '1001', '9007199254740991'), /fehlt in der Schülerliste/, OPT);
  });

  // Dubletten am Anfang, in der Mitte, am Ende, gleicher und anderer Name
  const datenZeilen = bfs.split('\n');
  const zeilenDaten = datenZeilen.slice(1);
  const dupFaelle: [string, string][] = [];
  for (const pos of ['start', 'mitte', 'ende'] as const) {
    const kopie = [...zeilenDaten];
    const quelle = pos === 'start' ? kopie[0] : pos === 'mitte' ? kopie[Math.floor(kopie.length / 2)] : kopie[kopie.length - 1];
    const idx = pos === 'start' ? 0 : pos === 'mitte' ? Math.floor(kopie.length / 2) : kopie.length;
    kopie.splice(idx, 0, quelle);
    dupFaelle.push(['B1-' + (pos === 'start' ? '23' : pos === 'mitte' ? '24' : '25'), [datenZeilen[0], ...kopie].join('\n')]);
  }
  const kopieAnders = [...zeilenDaten, berichtZeile(1001, 'Kopie', 'Zwei', 'BFS 25-1', '2008-01-15')];
  dupFaelle.push(['B1-26', [datenZeilen[0], ...kopieAnders].join('\n')]);
  const kopieFremd = [...zeilenDaten, berichtZeile(1001, 'Fremd', 'Name', 'BFS 25-1', '2008-01-15')];
  dupFaelle.push(['B1-27', [datenZeilen[0], ...kopieFremd].join('\n')]);
  for (const [id, report] of dupFaelle) {
    await s.fallAsync(id, 'Doppelte ID im BFS-Bericht (' + id + ')', async () => {
      const d = structuredClone(dA);
      return pruefeBerichtStopp(d, report, /mehrfach/, OPT);
    });
  }

  // fremde Klassenzeilen isolieren: defekte fremde Zeile darf BFS nicht sperren
  for (const [id, titel, extra] of [
    ['B1-28', 'Ungültige ID einer fremden Klasse im BFS-Bericht wird isoliert', berichtZeile('', 'Fremd', 'Person', 'FOS 26-1', '')],
    ['B1-29', 'Doppelte ID einer fremden Klasse im BFS-Bericht wird isoliert', berichtZeile(1002, 'Alex', 'Gleich', 'FOS 26-1', '2008-04-05')],
    ['B1-30', 'Zeile ohne Klassenspalte am Ende wird isoliert', '\tFremd\tPerson\t\t']
  ] as [string, string, string][]) {
    await s.fallAsync(id, titel, async () => {
      const d = structuredClone(dA);
      const report = [datenZeilen[0], ...zeilenDaten, extra].join('\n');
      const sz = kleinSitzung({ bericht: (k) => k === 1 ? report : berichtCsv('FOS 26-1') });
      const r = await holeUndUebernimm(sz.sitzung, d, OPT);
      const kurs = d.kurse.find((k: any) => k.klasse === 'BFS 25-1' && k.fach === 'Englisch');
      const ids = (kurs?.schueler ?? []).map((x: string) => d.schueler.find((y: any) => y.id === x)?.untisId).sort((a: number, b: number) => a - b);
      return {
        ok: !r.holenFehler && !r.uebernahmeFehler && JSON.stringify(ids) === JSON.stringify([1001, 1003, 1004, 1005]),
        soll: 'fremde Zeile wird ignoriert, BFS bleibt vollständig',
        ist: { holenFehler: r.holenFehler, uebernahmeFehler: r.uebernahmeFehler, bfsIds: ids }
      };
    });
  }

  // Konkrete Gegenprobe: 9999 ist eine vorhandene fremde Person, 8888 ist unbekannt.
  await s.fallAsync('B1-31', 'Vorhandene fremde ID 9999 in der BFS-Berichtszeile', async () => {
    const d = structuredClone(dA);
    const lokal1001 = lokaleNote(d, 1001);
    const vor = JSON.parse(JSON.stringify(d));
    const report = berichtMitId(bfs, '1001', '9999');
    const sz = kleinSitzung({ bericht: (k) => k === 1 ? report : berichtCsv('FOS 26-1') });
    const r = await holeUndUebernimm(sz.sitzung, d, OPT);
    const s9999 = d.schueler.find((x: any) => x.untisId === 9999);
    const s1001 = d.schueler.find((x: any) => x.untisId === 1001);
    const kurs = d.kurse.find((k: any) => k.klasse === 'BFS 25-1' && k.fach === 'Englisch');
    const inKlasse = (kurs?.schueler ?? []).map((x: string) => d.schueler.find((y: any) => y.id === x)?.untisId);
    const note9999 = kurs?.zellen?.[`${kurs.leistungen[0].id}:u9999`]?.wert;
    const note1001 = kurs?.zellen?.[`${kurs.leistungen[0].id}:${lokal1001}`]?.wert;
    const geburt1001 = s1001?.geburt;
    const notiz1001 = d.notizen.some((n: any) => n.schuelerId === lokal1001 && n.id === 'lokal-1001');
    const text = `${r.holenFehler ?? ''} ${r.uebernahmeFehler ?? ''}`;
    const gestoppt = /Widersprüchliche Personendaten|Zuordnung/.test(text);
    const unveraendert = JSON.stringify(d) === JSON.stringify(vor);
    const inKlasseSoll = [1001, 1003, 1004, 1005];
    const ok = gestoppt && unveraendert && !s9999 && note9999 === undefined
      && JSON.stringify([...inKlasse].sort((a: number, b: number) => a - b)) === JSON.stringify(inKlasseSoll)
      && note1001 === 7 && geburt1001 === '2008-01-15' && notiz1001 && s1001?.vorname === 'Alex';
    return {
      ok,
      status: ok ? undefined : 'Fehler',
      soll: 'erwarteter Zuordnungsstopp, 9999 bleibt fremd, 1001 behält tatsächlich Name, Geburtstag 2008-01-15, Note 7 und Notiz; keine fremde Person in BFS',
      gegenprobe: 'B1-32: 8888 ist unbekannt und stoppt; B1-33: berechtigter Klassenwechsel bleibt vollständig',
      ist: {
        holenFehler: r.holenFehler.slice(0, 180), uebernahmeFehler: r.uebernahmeFehler.slice(0, 180),
        gestoppt, unveraendert,
        s9999: s9999 ? { name: `${s9999.vorname} ${s9999.nachname}`, klasse: s9999.klasse, geburt: s9999.geburt } : null,
        s1001: s1001 ? { name: `${s1001.vorname} ${s1001.nachname}`, klasse: s1001.klasse, geburt: s1001.geburt } : null,
        inKlasse, note9999, note1001, geburt1001, notiz1001,
        lokalGeaendert: !unveraendert
      },
      auswirkung: 'Die reine ID-Prüfung prüft nur Bekanntheit, nicht Identität oder Klassenzugehörigkeit. Eine vorhandene fremde Person kann in die eigene Klasse wandern.'
    };
  });
  await s.fallAsync('B1-32', 'Wirklich unbekannte ID 8888 stoppt dagegen vor der Übernahme', async () => {
    const d = structuredClone(dA);
    const report = berichtMitId(bfs, '1001', '8888');
    return pruefeBerichtStopp(d, report, /fehlt in der Schülerliste|Schüler-ID/, OPT);
  });
  await s.fallAsync('B1-33', 'Berechtigter Klassenwechsel als Gegenprobe zu 9999', async () => {
    const d = structuredClone(dA);
    const lokal = lokaleNote(d, 1005);
    const bfsOhne = bfs.split('\n').filter((z) => !z.startsWith('1005\t')).join('\n');
    const fosMit = berichtCsv('FOS 26-1').split('\n').concat([berichtZeile(1005, 'Lena', 'Wechsel', 'FOS 26-1', '2008-03-10')]).join('\n');
    const report = (id: number) => id === 1 ? bfsOhne : fosMit;
    const sz = kleinSitzung({ bericht: report });
    const r = await holeUndUebernimm(sz.sitzung, d, OPT);
    const p1005 = d.schueler.find((x: any) => x.untisId === 1005);
    const bfsKurs = d.kurse.find((k: any) => k.klasse === 'BFS 25-1' && k.fach === 'Englisch');
    const fosKurs = d.kurse.find((k: any) => k.klasse === 'FOS 26-1' && k.fach === 'Englisch');
    const drinFos = fosKurs?.schueler.includes(lokal);
    return {
      ok: !r.holenFehler && !r.uebernahmeFehler && p1005?.klasse === 'FOS 26-1' && !!drinFos && !bfsKurs?.schueler.includes(lokal),
      soll: { klasse: 'FOS 26-1', inFos: true, nichtMehrBfs: true },
      ist: { holenFehler: r.holenFehler, uebernahmeFehler: r.uebernahmeFehler, klasse: p1005?.klasse, drinFos, inBfs: bfsKurs?.schueler.includes(lokal) }
    };
  });
  await s.fallAsync('B1-34', 'Gültiger Bericht mit leerer ID einer anderen Klasse bleibt getrennt', async () => {
    const d = structuredClone(dA);
    const report = [datenZeilen[0], ...zeilenDaten, berichtZeile('', 'Fremd', 'Person', 'Fremd 99', '')].join('\n');
    const sz = kleinSitzung({ bericht: (k) => k === 1 ? report : berichtCsv('FOS 26-1') });
    const r = await holeUndUebernimm(sz.sitzung, d, OPT);
    return { ok: !r.holenFehler && !r.uebernahmeFehler, soll: 'Import läuft durch', ist: { holenFehler: r.holenFehler, uebernahmeFehler: r.uebernahmeFehler } };
  });
}