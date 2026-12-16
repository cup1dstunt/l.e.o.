// QA 2C · C16: Gemeinsamer Dateiimport, Vorschau-Reihenfolgen und gleichnamige Dateipersonen.
// Nachprüfung des Anschlussauftrags zu #204 (7ede65a) mit synthetischen Daten.
// Prüft die von der WebUntis-Seite verwendete Funktion dateienAnwenden und
// die WebUntis-Zuordnung gleichnamiger Dateipersonen.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { FallSammler } from './fall.mts';
import {
  beispielBasis, tabellenText, zustand, kuerze, paketAus, OPT4, fehlerText, fehlerArt
} from './hilfen.mts';
import { stammdatenPruefen, stammdatenAnwenden } from '../../../app/src/lib/stammdaten.ts';
import { uebernehmen } from '../../../app/src/lib/untisimport/zusammenfuehren.ts';

const HEUTE = '2026-11-13';
async function dateienAnwendenFn(): Promise<any> {
  const m: any = await import('../../../app/src/lib/stammdaten.ts');
  return m.dateienAnwenden;
}
function kursExport(d: any): any {
  d.kurse.forEach((k: any, i: number) => { k.untis = k.untis ?? { klasseId: i + 1, fachId: i + 1 }; });
  return d;
}
function pruefe(d: any, rows: Record<string, string>[]): any {
  return stammdatenPruefen(d, tabellenText(rows, '\t'), undefined, HEUTE);
}
function waehle(v: any, kursIds: Record<string, number[]>): any {
  const aufnehmen: Record<string, number[]> = {};
  for (const g of v.neu) if (kursIds[g.kursId]) aufnehmen[g.kursId] = [...kursIds[g.kursId]];
  return { v, opt: { aufnehmen } };
}
function person(d: any, vorname: string, nachname: string): any {
  return d.schueler.find((s: any) => s.vorname === vorname && s.nachname === nachname);
}
function personen(d: any, vorname: string, nachname: string): any[] {
  return d.schueler.filter((s: any) => s.vorname === vorname && s.nachname === nachname);
}
function spurFuer(d: any, personId: string): { notizId: string; zelle: string; wert: number } {
  const k = d.kurse.find((x: any) => x.schueler.includes(personId));
  if (!k) throw new Error('Person nicht im Kurs: ' + personId);
  const zelle = `${k.leistungen[0].id}:${personId}`;
  k.zellen[zelle] = { wert: 7 };
  const notizId = 'c16-notiz-' + personId;
  d.notizen.push({ id: notizId, schuelerId: personId, datum: HEUTE, text: 'bleibt bei lokaler Person' });
  return { notizId, zelle, wert: 7 };
}
function spurOk(d: any, personId: string, spur: { notizId: string; zelle: string; wert: number }): boolean {
  const n = d.notizen.find((x: any) => x.id === spur.notizId);
  let noteOk = false;
  for (const k of d.kurse) {
    const z = k.zellen?.[spur.zelle];
    if (z?.wert === spur.wert && spur.zelle.endsWith(':' + personId)) noteOk = true;
  }
  return n?.schuelerId === personId && noteOk;
}
function legeDateiPersonAn(d: any, id: string, vorname: string, nachname: string, geburt: string, spur: { notizId: string; zelle: string; wert: number } | null = null): any {
  const k = d.kurse.find((x: any) => x.id === 'k-fos');
  const s = { id, vorname, nachname, geburt, geschlecht: 'w', mailDienst: '', klasse: '2FOS 25-1', herkunft: 'datei', klasseSicher: true };
  d.schueler.push(s);
  if (!k.schueler.includes(id)) k.schueler.push(id);
  if (spur) {
    k.zellen[`${k.leistungen[0].id}:${id}`] = { wert: spur.wert };
    d.notizen.push({ id: spur.notizId, schuelerId: id, datum: HEUTE, text: 'bleibt bei lokaler Person' });
  }
  return s;
}
function zeilen(d: any, aktion: (d: any) => any): any {
  const vor = zustand(d);
  try {
    const ergebnis = aktion(d);
    return { fehler: '', ergebnis, unveraendert: zustand(d) === vor };
  } catch (e) {
    return { fehler: fehlerText(e), fehlerArt: fehlerArt(e), ergebnis: undefined, unveraendert: zustand(d) === vor };
  }
}
function bestand(d: any, kursId: string): string[] {
  const k = d.kurse.find((x: any) => x.id === kursId);
  return k ? [...k.schueler].map((id: string) => {
    const s = d.schueler.find((x: any) => x.id === id);
    return `${s?.vorname ?? '?'} ${s?.nachname ?? '?'}`;
  }).sort() : [];
}

export async function laufeC16(s: FallSammler): Promise<void> {
  // 1. dateienAnwenden: Abbruch durch Fehler in der letzten Datei verhindert die erste Datei vollständig.
  await s.fallAsync('C16-01', 'dateienAnwenden: Fehler in der letzten Datei verhindert E-Mail-, NTA-, Klassen- und Exportänderung der ersten Datei', async () => {
    const dateienAnwenden = await dateienAnwendenFn();
    const seite = readFileSync(resolve(import.meta.dirname, '../../../app/src/routes/mehr/webuntis/+page.svelte'), 'utf8');
    const seiteNutztDateienAnwenden = /dateienAnwenden\s*\(/.test(seite) && /exportUebernehmen/.test(seite);
    if (typeof dateienAnwenden !== 'function') {
      return {
        ok: false,
        soll: 'Die WebUntis-Seite prüft alle Dateien gemeinsam über dateienAnwenden; eine ungültige letzte Datei verhindert jede Änderung der ersten Datei (E-Mail, Nachteilsausgleich, Klasse, Exportmarkierung).',
        ist: { dateienAnwendenVerfuegbar: false, seiteNutztDateienAnwenden, exportImport: /dateienAnwenden/.test(seite), vorhanden: Object.keys(await import('../../../app/src/lib/stammdaten.ts')).filter((k) => k.includes('Anwenden')) },
        auswirkung: 'Die gemeinsame Vorprüfung dateienAnwenden fehlt auf diesem Stand; die Seite wendet Dateien einzeln an.',
        minimal: 'stammdaten.ts exportiert kein dateienAnwenden.'
      };
    }
    const d = kursExport(beispielBasis());
    const vorName = d.schueler.find((x: any) => x.id === 's0');
    const vorBen = d.schueler.find((x: any) => x.id === 's1');
    const v1 = pruefe(d, [{ Nachname: 'Demir', Vorname: 'Aylin', Geburtsdatum: '15.01.2006', Klasse: '2FOS 25-1', Schulmail: 'aylin.neu@osz-lus.de', Nachteilsausgleich: 'Zeitverlängerung 25 %' }]);
    const v2 = pruefe(d, [{ Nachname: 'Hoffmann', Vorname: 'Ben', Geburtsdatum: '10.04.2005', Klasse: '2FOS 25-1', Schulmail: 'ben.neu@osz-lus.de', Nachteilsausgleich: 'Zeitverlängerung 25 %' }]);
    // Zweite Vorschau wird durch eine zwischenzeitliche Änderung an Ben ungültig; Aylin bleibt unberührt.
    d.schueler.find((x: any) => x.id === 's1').geburt = '2005-04-11';
    const vorAbbruch = zustand(d);
    const vorAylin = structuredClone(d.schueler.find((x: any) => x.id === 's0'));
    const vorExport = d.kurse.map((k: any) => k.exportKlassen ?? null);
    const r = dateienAnwenden(d, [waehle(v1, { 'k-fos': [0] }), waehle(v2, { 'k-fos': [0] })]);
    const abbruchUnveraendert = zustand(d) === vorAbbruch;
    const aylinUnveraendert = JSON.stringify(d.schueler.find((x: any) => x.id === 's0')) === JSON.stringify(vorAylin);
    const exportUnveraendert = JSON.stringify(d.kurse.map((k: any) => k.exportKlassen ?? null)) === JSON.stringify(vorExport);
    // Gegenprobe: v1 allein ändert Aylin in allen vier Feldern.
    const dG = kursExport(beispielBasis());
    const rG = dateienAnwenden(dG, [waehle(v1, { 'k-fos': [0] })]);
    const aylinG = dG.schueler.find((x: any) => x.id === 's0');
    const exportG = dG.kurse.some((k: any) => Array.isArray(k.exportKlassen) && k.exportKlassen.some((x: string) => x.replace(/\s+/g, '').toLowerCase() === '2fos25-1'));
    const v1Wirkt = Array.isArray(rG) && rG.length === 1 && aylinG.mailDienst === 'aylin.neu@osz-lus.de' &&
      aylinG.nta === 'Zeitverlängerung 25 %' && aylinG.klasse === '2FOS 25-1' && exportG;
    // Einzelaufruf mit veralteter Vorschau liefert Zähler 0 und ändert nichts.
    const dE = structuredClone(d);
    const vorEinzel = zustand(dE);
    const rEinzel = stammdatenAnwenden(dE, v2, { aufnehmen: { 'k-fos': [0] } });
    const einzelLeer = rEinzel.zugeordnet === 0 && rEinzel.geburt === 0 && rEinzel.mail === 0 && rEinzel.neu === 0 && zustand(dE) === vorEinzel;
    const ok = seiteNutztDateienAnwenden && v1.treffer.length === 1 && v2.treffer.length === 1 &&
      r === undefined && abbruchUnveraendert && aylinUnveraendert && exportUnveraendert && v1Wirkt && einzelLeer;
    return {
      ok,
      soll: 'Die WebUntis-Seite verwendet dateienAnwenden. Eine gültige erste Datei (E-Mail, Nachteilsausgleich, Klasse, Exportmarkierung) und eine ungültige letzte Datei ergeben zusammen keinen Schreibzugriff; Daten, Zähler und Exportmarkierung bleiben unverändert. Einzelaufruf mit veralteter Vorschau liefert Nullzähler. Die Gegenprobe mit v1 allein ändert alle vier Felder.',
      ist: {
        dateienAnwendenVerfuegbar: true, seiteNutztDateienAnwenden,
        vorschau1: { treffer: v1.treffer.length, konflikte: v1.konflikte, neu: v1.neu.length },
        vorschau2: { treffer: v2.treffer.length, konflikte: v2.konflikte, neu: v2.neu.length },
        ergebnis: r === undefined ? 'undefined (Abbruch)' : kuerze(r, 160), abbruchUnveraendert, aylinUnveraendert,
        exportUnveraendert, vorAylin: { mail: vorName?.mailDienst ?? null, nta: vorName?.nta ?? null, klasse: vorName?.klasse ?? null, geburt: vorName?.geburt ?? null },
        nachAylin: { mail: d.schueler.find((x: any) => x.id === 's0')?.mailDienst, nta: d.schueler.find((x: any) => x.id === 's0')?.nta, klasse: d.schueler.find((x: any) => x.id === 's0')?.klasse },
        gegenprobeV1: { wirkt: v1Wirkt, mail: aylinG.mailDienst, nta: aylinG.nta, klasse: aylinG.klasse, exportMarkiert: exportG },
        einzelVeraltet: { zaehler: rEinzel, unveraendert: zustand(dE) === vorEinzel, einzelLeer }
      },
      auswirkung: ok ? undefined : 'Die gemeinsame Vorprüfung verhindert Änderungen der ersten Datei nicht oder die Seite nutzt sie nicht.',
      minimal: 'Zwei Vorschauen: Aylin (gültig) + Ben (nach Geburtsänderung veraltet) an dateienAnwenden; Aylin, Export und Ben bleiben unverändert.'
    };
  });

  // 2. Gültige Gegenprobe mit zwei verschiedenen Dateien.
  await s.fallAsync('C16-02', 'dateienAnwenden: zwei verschiedene gültige Dateien werden beide angewendet und gezählt', async () => {
    const dateienAnwenden = await dateienAnwendenFn();
    if (typeof dateienAnwenden !== 'function') return { ok: false, soll: 'Zwei gültige Dateien werden gemeinsam angewendet', ist: { verfuegbar: false }, minimal: 'dateienAnwenden fehlt.' };
    const d = kursExport(beispielBasis());
    const v1 = pruefe(d, [{ Nachname: 'Demir', Vorname: 'Aylin', Geburtsdatum: '15.01.2006', Klasse: '2FOS 25-1', Schulmail: 'aylin.neu@osz-lus.de', Nachteilsausgleich: 'Zeitverlängerung 25 %' }]);
    const v2 = pruefe(d, [{ Nachname: 'Hoffmann', Vorname: 'Ben', Geburtsdatum: '10.04.2005', Klasse: '2FOS 25-1', Schulmail: 'ben.neu@osz-lus.de', Nachteilsausgleich: 'Zeitverlängerung 25 %' }]);
    const vorKurse = d.kurse.map((k: any) => k.schueler.length);
    const vorNotizen = d.notizen.length;
    const r = dateienAnwenden(d, [waehle(v1, { 'k-fos': [0] }), waehle(v2, { 'k-fos': [0] })]);
    const a = d.schueler.find((x: any) => x.id === 's0');
    const b = d.schueler.find((x: any) => x.id === 's1');
    const erwartet = (x: any) => ({ zugeordnet: 1, geburt: 0, mail: 1, neu: 0 });
    const ok = Array.isArray(r) && r.length === 2 && JSON.stringify(r[0]) === JSON.stringify(erwartet(r[0])) &&
      JSON.stringify(r[1]) === JSON.stringify(erwartet(r[1])) && a.mailDienst === 'aylin.neu@osz-lus.de' &&
      a.nta === 'Zeitverlängerung 25 %' && a.klasse === '2FOS 25-1' &&
      b.mailDienst === 'ben.neu@osz-lus.de' && b.nta === 'Zeitverlängerung 25 %' && b.klasse === '2FOS 25-1' &&
      d.kurse.some((k: any) => Array.isArray(k.exportKlassen) && k.exportKlassen.some((x: string) => x.replace(/\s+/g, '').toLowerCase() === '2fos25-1')) &&
      d.kurse.map((k: any) => k.schueler.length).join(',') === vorKurse.join(',') && d.notizen.length === vorNotizen;
    return {
      ok,
      soll: 'Zwei verschiedene gültige Dateien werden in dateienAnwenden gemeinsam angewendet; beide Ergebnisse zählen je 1 Zuordnung und 1 Mail, Exportmarkierung wird gesetzt, Kursbestand und Notizen bleiben.',
      ist: { ergebnisse: r ?? null, aylin: { mail: a.mailDienst, nta: a.nta, klasse: a.klasse }, ben: { mail: b.mailDienst, nta: b.nta, klasse: b.klasse }, vorKurse, nachKurse: d.kurse.map((k: any) => k.schueler.length), exportKlassen: d.kurse.map((k: any) => k.exportKlassen ?? null) },
      gegenprobe: 'Ungültige letzte Datei in C16-01 bleibt vollständig ohne Änderung.'
    };
  });

  // 3. Zwei Vorschauen in beiden Reihenfolgen, unterschiedliche Kurswahlen, neue Personen, fehlender Geburtstag.
  await s.fallAsync('C16-03', 'Zwei Vorschauen in beiden Reihenfolgen: unterschiedliche Kurswahlen, neue Personen, fehlender Geburtstag', async () => {
    const dateienAnwenden = await dateienAnwendenFn();
    if (typeof dateienAnwenden !== 'function') return { ok: false, soll: 'Zwei Vorschauen in allen Reihenfolgen werden angewendet', ist: { verfuegbar: false }, minimal: 'dateienAnwenden fehlt.' };
    const faelle: any[] = [];
    let alle = true;
    for (const reihenfolge of [['A', 'B'], ['B', 'A']] as const) {
      const d = beispielBasis();
      const rowsA = [
        { Nachname: 'NeuA', Vorname: 'Anna', Geburtsdatum: '01.02.2007', Klasse: '2FOS 25-1', Lusd: 'L-A' },
        { Nachname: 'NeuB', Vorname: 'Berta', Geburtsdatum: '02.03.2007', Klasse: 'KBM 25-2', Lusd: 'L-B' }
      ];
      const rowsB = [
        { Nachname: 'NeuC', Vorname: 'Cem', Geburtsdatum: '', Klasse: '2FOS 25-1', Lusd: 'L-C' },
        { Nachname: 'NeuD', Vorname: 'Dana', Geburtsdatum: '04.05.2007', Klasse: 'KBM 25-2', Lusd: 'L-D' }
      ];
      const vA = pruefe(d, rowsA);
      const vB = pruefe(d, rowsB);
      const wA = waehle(vA, { 'k-fos': [0] }); // nur Anna in 2FOS, Berta nicht
      const wB = waehle(vB, { 'k-fos': [0], 'k-osz': [0] }); // Cem (ohne Geburtstag) und Dana
      const pakete = reihenfolge.map((id) => id === 'A' ? wA : wB);
      const r = dateienAnwenden(d, pakete);
      const a = person(d, 'Anna', 'NeuA');
      const b = person(d, 'Berta', 'NeuB');
      const c = person(d, 'Cem', 'NeuC');
      const dn = person(d, 'Dana', 'NeuD');
      const bestandFos = bestand(d, 'k-fos');
      const bestandOsz = bestand(d, 'k-osz');
      const koerbe = r ?? [];
      const zSum = koerbe.reduce((acc: any, x: any) => ({ zugeordnet: acc.zugeordnet + x.zugeordnet, geburt: acc.geburt + x.geburt, mail: acc.mail + x.mail, neu: acc.neu + x.neu }), { zugeordnet: 0, geburt: 0, mail: 0, neu: 0 });
      const ok = Array.isArray(r) && r.length === 2 && zSum.neu === 3 && zSum.zugeordnet === 0 &&
        !!a && !!c && !!dn && !b && c.geburt === '' && a.lusd === 'L-A' && c.lusd === 'L-C' && dn.lusd === 'L-D' &&
        bestandFos.includes('Anna NeuA') && bestandFos.includes('Cem NeuC') && !bestandFos.includes('Berta NeuB') &&
        bestandOsz.includes('Dana NeuD') && bestandOsz.every((x: string) => !x.includes('NeuB'));
      if (!ok) alle = false;
      faelle.push({ reihenfolge: reihenfolge.join('>'), ergebnisse: r ?? null, zSum, personen: { a: !!a, b: !!b, c: !!c, d: !!dn }, cGeburt: c?.geburt ?? null, bestandFos, bestandOsz, ok });
    }
    return {
      ok: alle,
      soll: 'Zwei gleichzeitig geladene Vorschauen werden in beiden Reihenfolgen angewendet: A wählt nur Anna (2FOS), B wählt Cem (ohne Geburtstag) und Dana (KBM); Berta wird nicht aufgenommen. Ergebnis: drei neue Personen, tatsächlicher Kursbestand 2FOS = Anna + Cem, KBM = Dana, Zähler neu = 3.',
      ist: { faelle, alle },
      auswirkung: alle ? undefined : 'Reihenfolge, Kurswahl, fehlender Geburtstag oder tatsächlicher Kursbestand weichen ab.',
      minimal: 'A: Anna (2FOS) + Berta (KBM), Wahl nur 2FOS; B: Cem ohne Geburtstag (2FOS) + Dana (KBM), Wahl beide; beide Reihenfolgen.'
    };
  });

  // 4. Zwei Vorschauen mit gleicher LUSD-Kennung, neue Person wird nur einmal angelegt.
  await s.fallAsync('C16-04', 'Zwei Vorschauen mit gleicher LUSD-Kennung: eine neue Person, beide Reihenfolgen', async () => {
    const dateienAnwenden = await dateienAnwendenFn();
    if (typeof dateienAnwenden !== 'function') return { ok: false, soll: 'Gleiche LUSD-Kennung legt nur eine Person an', ist: { verfuegbar: false }, minimal: 'dateienAnwenden fehlt.' };
    const faelle: any[] = [];
    let alle = true;
    for (const reihenfolge of [['A', 'B'], ['B', 'A']] as const) {
      const d = beispielBasis();
      const vA = pruefe(d, [{ Nachname: 'Lusd', Vorname: 'Lea', Geburtsdatum: '05.06.2008', Klasse: '2FOS 25-1', Lusd: 'L-SAME', Schulmail: 'lea.alt@osz-lus.de' }]);
      const vB = pruefe(d, [{ Nachname: 'Lusd', Vorname: 'Lea', Geburtsdatum: '05.06.2008', Klasse: '2FOS 25-1', Lusd: 'L-SAME', Schulmail: 'lea.neu@osz-lus.de', Nachteilsausgleich: 'Zeitverlängerung 25 %' }]);
      const wA = waehle(vA, { 'k-fos': [0] });
      const wB = waehle(vB, { 'k-fos': [0] });
      const r = dateienAnwenden(d, reihenfolge.map((id) => id === 'A' ? wA : wB));
      const p = personen(d, 'Lea', 'Lusd');
      const zSum = (r ?? []).reduce((acc: any, x: any) => acc + x.neu, 0);
      const erwarteteMail = reihenfolge[0] === 'A' ? 'lea.alt@osz-lus.de' : 'lea.neu@osz-lus.de';
      const kernOk = Array.isArray(r) && p.length === 1 && p[0].id === 'l-L-SAME' && p[0].lusd === 'L-SAME' &&
        zSum === 1 && bestand(d, 'k-fos').includes('Lea Lusd') &&
        bestand(d, 'k-fos').filter((x: string) => x === 'Lea Lusd').length === 1;
      const reihenfolgeAbhaengig = p[0]?.mailDienst !== undefined && p[0].mailDienst !== 'lea.neu@osz-lus.de';
      if (!kernOk) alle = false;
      faelle.push({ reihenfolge: reihenfolge.join('>'), ergebnisse: r ?? null, anzahl: p.length, ids: p.map((x: any) => x.id), mail: p[0]?.mailDienst ?? null, nta: p[0]?.nta ?? null, erwarteteMailErsteDatei: erwarteteMail, reihenfolgeAbhaengig, zSum, bestandFos: bestand(d, 'k-fos'), ok: kernOk });
    }
    return {
      status: alle ? 'fachlich offen' : 'Fehler',
      soll: 'Zwei gleichzeitig geladene Vorschauen mit derselben neuen LUSD-Kennung legen in beiden Reihenfolgen genau eine Person (l-L-SAME) an, nehmen sie einmal in 2FOS auf und zählen zusammen neu = 1. Soll offenlegen: Die erste Datei legt die Werte fest; die zweite Datei mit gleicher LUSD-Kennung wird an der bestehenden Person nicht als Aktualisierung angerechnet, die sichtbare Mail hängt damit von der Reihenfolge ab.',
      ist: { faelle, alle, kernOk: alle, befund: 'Reihenfolge bestimmt sichtbare Werte; zweite Datei wird nicht auf die bestehende Person angewendet (Ergebnis mail=0, neu=0).' },
      auswirkung: alle ? 'Fachlich offen: gemeinsame LUSD-Kennung verhindert eine Doppelperson, aber unterschiedliche Werte in zwei gleichzeitig geladenen Dateien werden nicht zusammengeführt; die erste Datei gewinnt ohne Hinweis.' : 'Gleiche LUSD-Kennung erzeugt Doppelperson, Doppelkurs oder falsche Zähler.',
      minimal: 'Lea Lusd L-SAME in File A (alt) und File B (neu), beide 2FOS, beide Reihenfolgen.'
    };
  });

  // 5. Drei Vorschauen in allen sechs Reihenfolgen.
  await s.fallAsync('C16-05', 'Drei Vorschauen in allen sechs Reihenfolgen: unterschiedliche Kurswahlen und Kursbestand', async () => {
    const dateienAnwenden = await dateienAnwendenFn();
    if (typeof dateienAnwenden !== 'function') return { ok: false, soll: 'Drei Vorschauen in sechs Reihenfolgen', ist: { verfuegbar: false }, minimal: 'dateienAnwenden fehlt.' };
    const perms = [['A', 'B', 'C'], ['A', 'C', 'B'], ['B', 'A', 'C'], ['B', 'C', 'A'], ['C', 'A', 'B'], ['C', 'B', 'A']] as const;
    const faelle: any[] = [];
    let alle = true;
    for (const perm of perms) {
      const d = beispielBasis();
      const vA = pruefe(d, [
        { Nachname: 'DreiA', Vorname: 'Anna', Geburtsdatum: '01.02.2007', Klasse: '2FOS 25-1', Lusd: 'L-3A' },
        { Nachname: 'DreiB', Vorname: 'Berta', Geburtsdatum: '02.03.2007', Klasse: 'KBM 25-2', Lusd: 'L-3B' }
      ]);
      const vB = pruefe(d, [
        { Nachname: 'DreiC', Vorname: 'Cem', Geburtsdatum: '', Klasse: '2FOS 25-1', Lusd: 'L-3C' },
        { Nachname: 'DreiD', Vorname: 'Dana', Geburtsdatum: '04.05.2007', Klasse: 'KBM 25-2', Lusd: 'L-3D' }
      ]);
      const vC = pruefe(d, [
        { Nachname: 'DreiE', Vorname: 'Elif', Geburtsdatum: '06.07.2007', Klasse: '2FOS 25-1', Lusd: 'L-3E' },
        { Nachname: 'DreiF', Vorname: 'Finn', Geburtsdatum: '08.09.2007', Klasse: 'KBM 25-2', Lusd: 'L-3F' }
      ]);
      const wA = waehle(vA, { 'k-fos': [0] }); // Anna
      const wB = waehle(vB, { 'k-osz': [0] }); // Dana
      const wC = waehle(vC, { 'k-fos': [0], 'k-osz': [0] }); // Elif und Finn
      const gewaehlt: Record<string, any> = { A: wA, B: wB, C: wC };
      const r = dateienAnwenden(d, perm.map((id) => gewaehlt[id]));
      const neueNamen = d.schueler.filter((x: any) => ['DreiA', 'DreiB', 'DreiC', 'DreiD', 'DreiE', 'DreiF'].includes(x.nachname)).map((x: any) => x.vorname + ' ' + x.nachname).sort();
      const bestandFos = bestand(d, 'k-fos');
      const bestandOsz = bestand(d, 'k-osz');
      const zSum = (r ?? []).reduce((acc: any, x: any) => acc + x.neu, 0);
      const ok = Array.isArray(r) && r.length === 3 && zSum === 4 &&
        JSON.stringify(neueNamen) === JSON.stringify(['Anna DreiA', 'Dana DreiD', 'Elif DreiE', 'Finn DreiF']) &&
        bestandFos.includes('Anna DreiA') && bestandFos.includes('Elif DreiE') && bestandFos.includes('Cem DreiC') === false &&
        bestandOsz.includes('Dana DreiD') && bestandOsz.includes('Finn DreiF') && !bestandFos.includes('Berta DreiB');
      if (!ok) alle = false;
      faelle.push({ reihenfolge: perm.join('>'), ergebnisse: r ?? null, zSum, neueNamen, bestandFos, bestandOsz, ok });
    }
    return {
      ok: alle,
      soll: 'Drei gleichzeitig geladene Vorschauen werden in allen sechs Reihenfolgen angewendet: A wählt Anna, B wählt Dana, C wählt Elif (2FOS) und Finn (KBM). Ergebnis immer vier neue Personen, 2FOS = Anna + Elif, KBM = Dana + Finn, Zähler neu = 4.',
      ist: { faelle, alle },
      auswirkung: alle ? undefined : 'Mindestens eine Reihenfolge weicht beim Kursbestand, den neuen Personen oder den Zählern ab.',
      minimal: 'Drei Vorschauen A/B/C mit unterschiedlichen Kurswahlen, sechs Permutationen.'
    };
  });

  // 6. Später korrigierte Kennung: alte Vorschau bricht ab, frische Vorschau funktioniert.
  await s.fallAsync('C16-06', 'Später korrigierte LUSD-Kennung: alte Vorschau bricht ohne Änderung ab, frische Vorschau trifft die Person', async () => {
    const dateienAnwenden = await dateienAnwendenFn();
    if (typeof dateienAnwenden !== 'function') return { ok: false, soll: 'Später korrigierte Kennung wird erkannt', ist: { verfuegbar: false }, minimal: 'dateienAnwenden fehlt.' };
    const faelle: any[] = [];
    let alle = true;
    for (const reihenfolge of [['alt', 'gut'], ['gut', 'alt']] as const) {
      const d = kursExport(beispielBasis());
      const s0 = d.schueler.find((x: any) => x.id === 's0');
      const vAlt = pruefe(d, [{ Nachname: 'Demir', Vorname: 'Aylin', Geburtsdatum: '15.01.2006', Klasse: '2FOS 25-1', Lusd: 'L-ALT', Schulmail: 'aylin.alt@osz-lus.de' }]);
      const vGut = pruefe(d, [{ Nachname: 'Demir', Vorname: 'Aylin', Geburtsdatum: '15.01.2006', Klasse: '2FOS 25-1', Lusd: 'L-NEU', Schulmail: 'aylin.neu@osz-lus.de' }]);
      s0.lusd = 'L-NEU';
      const vor = zustand(d);
      const wahl = { alt: waehle(vAlt, { 'k-fos': [0] }), gut: waehle(vGut, { 'k-fos': [0] }) };
      const r = dateienAnwenden(d, reihenfolge.map((id) => wahl[id]));
      const unveraendert = zustand(d) === vor;
      const s0Nach = d.schueler.find((x: any) => x.id === 's0');
      const ok = vAlt.treffer.length === 1 && vGut.treffer.length === 1 && r === undefined && unveraendert &&
        s0Nach.mailDienst === s0.mailDienst && s0Nach.lusd === 'L-NEU';
      if (!ok) alle = false;
      faelle.push({ reihenfolge: reihenfolge.join('>'), vAltTreffer: vAlt.treffer.length, vGutTreffer: vGut.treffer.length, ergebnis: r ?? null, unveraendert, mailNach: s0Nach.mailDienst, lusdNach: s0Nach.lusd, ok });
    }
    return {
      ok: alle,
      soll: 'Wird die LUSD-Kennung einer Person nach der Vorschau von L-ALT auf L-NEU korrigiert, bricht die alte Vorschau gemeinsam mit einer gültigen zweiten Datei in beiden Reihenfolgen ohne jede Änderung ab; die frische Vorschau mit L-NEU trifft dieselbe Person.',
      ist: { faelle, alle },
      auswirkung: alle ? undefined : 'Die alte Kennung wird nicht erkannt und eine Datei wird trotzdem angewendet.',
      minimal: 's0 ohne LUSD, Vorschau alt mit L-ALT und Vorschau gut mit L-NEU; danach s0.lusd = L-NEU; beide Reihenfolgen.'
    };
  });

  // 7. Archivierter Kurs: Abbruch vor jeder Änderung in beiden Reihenfolgen.
  await s.fallAsync('C16-07', 'Archivierter Kurs nach der Vorschau: Abbruch ohne Änderung in beiden Reihenfolgen', async () => {
    const dateienAnwenden = await dateienAnwendenFn();
    if (typeof dateienAnwenden !== 'function') return { ok: false, soll: 'Archivierter Kurs bricht ab', ist: { verfuegbar: false }, minimal: 'dateienAnwenden fehlt.' };
    const faelle: any[] = [];
    let alle = true;
    for (const reihenfolge of [['gut', 'neu'], ['neu', 'gut']] as const) {
      const d = kursExport(beispielBasis());
      const vGut = pruefe(d, [{ Nachname: 'Demir', Vorname: 'Aylin', Geburtsdatum: '15.01.2006', Klasse: '2FOS 25-1', Schulmail: 'aylin.neu@osz-lus.de', Nachteilsausgleich: 'Zeitverlängerung 25 %' }]);
      const vNeu = pruefe(d, [{ Nachname: 'Archiv', Vorname: 'Nora', Geburtsdatum: '07.07.2007', Klasse: '2FOS 25-1', Lusd: 'L-ARCH' }]);
      d.kurse.find((k: any) => k.id === 'k-fos').archiviert = true;
      const vor = zustand(d);
      const wahl = { gut: waehle(vGut, { 'k-fos': [0] }), neu: waehle(vNeu, { 'k-fos': [0] }) };
      const r = dateienAnwenden(d, reihenfolge.map((id) => wahl[id]));
      const unveraendert = zustand(d) === vor;
      const ok = r === undefined && unveraendert && !person(d, 'Nora', 'Archiv') &&
        d.schueler.find((x: any) => x.id === 's0').mailDienst !== 'aylin.neu@osz-lus.de' &&
        !d.kurse.some((k: any) => Array.isArray(k.exportKlassen) && k.exportKlassen.length);
      if (!ok) alle = false;
      faelle.push({ reihenfolge: reihenfolge.join('>'), ergebnis: r ?? null, unveraendert, noraDa: !!person(d, 'Nora', 'Archiv'), mail: d.schueler.find((x: any) => x.id === 's0').mailDienst, ok });
    }
    return {
      ok: alle,
      soll: 'Wird der gewählte Kurs nach der Vorschau archiviert, bricht dateienAnwenden in beiden Reihenfolgen ohne Änderung ab: keine neue Person, keine Aylin-Änderung, keine Exportmarkierung.',
      ist: { faelle, alle },
      auswirkung: alle ? undefined : 'Archivierter Kurs wird übergangen oder eine andere Datei wird dennoch angewendet.',
      minimal: 'Vorschau gut (Aylin) und neu (Nora, k-fos); danach k-fos.archiviert = true; beide Reihenfolgen.'
    };
  });

  // 8. Zwischenzeitlicher WebUntis-Abgleich ohne LUSD: Konflikt bricht ab, gleiche Person bleibt sicher; danach bewusst neu geprüft.
  await s.fallAsync('C16-08', 'Zwischenzeitlicher WebUntis-Abgleich (ohne LUSD): Geburtstagskonflikt bricht ab, gleicher Geburtstag bleibt eine Person, danach bewusst neu geprüft', async () => {
    const dateienAnwenden = await dateienAnwendenFn();
    if (typeof dateienAnwenden !== 'function') return { ok: false, soll: 'Zwischenzeitlicher WebUntis-Abgleich wird geprüft', ist: { verfuegbar: false }, minimal: 'dateienAnwenden fehlt.' };
    // a) Konflikt: WebUntis legt dieselbe neue Person mit anderem Geburtstag an (Dateizeile ohne LUSD).
    const konfliktFaelle: any[] = [];
    for (const reihenfolge of [['gut', 'neu'], ['neu', 'gut']] as const) {
      const d = beispielBasis();
      const vGut = pruefe(d, [{ Nachname: 'Demir', Vorname: 'Aylin', Geburtsdatum: '15.01.2006', Klasse: '2FOS 25-1', Schulmail: 'aylin.neu@osz-lus.de' }]);
      const vNeu = pruefe(d, [{ Nachname: 'Sync', Vorname: 'Nora', Geburtsdatum: '01.01.2008', Klasse: '2FOS 25-1' }]);
      uebernehmen(d, paketAus([{ id: 9001, vorname: 'Nora', nachname: 'Sync', geburt: '2009-12-12', klasse: '2FOS 25-1' }]), OPT4);
      const vor = zustand(d);
      const wahl = { gut: waehle(vGut, { 'k-fos': [0] }), neu: waehle(vNeu, { 'k-fos': [0] }) };
      const r = dateienAnwenden(d, reihenfolge.map((id) => wahl[id]));
      const unveraendert = zustand(d) === vor;
      const ok = r === undefined && unveraendert && personen(d, 'Nora', 'Sync').length === 1 &&
        d.schueler.find((x: any) => x.id === 's0').mailDienst !== 'aylin.neu@osz-lus.de';
      konfliktFaelle.push({ reihenfolge: reihenfolge.join('>'), ergebnis: r ?? null, unveraendert, anzahlNora: personen(d, 'Nora', 'Sync').length, ok });
    }
    // b) Gleicher Geburtstag: kompatibler WebUntis-Abgleich, alte Vorschau legt keine zweite Person an.
    const dOk = beispielBasis();
    const vOk = pruefe(dOk, [{ Nachname: 'SyncOk', Vorname: 'Nora', Geburtsdatum: '01.01.2008', Klasse: '2FOS 25-1', Lusd: 'L-SYNCOK' }]);
    uebernehmen(dOk, paketAus([{ id: 9002, vorname: 'Nora', nachname: 'SyncOk', geburt: '2008-01-01', klasse: '2FOS 25-1' }]), OPT4);
    const pSync = person(dOk, 'Nora', 'SyncOk');
    const rOk = dateienAnwenden(dOk, [waehle(vOk, { 'k-fos': [0] })]);
    const pOk = personen(dOk, 'Nora', 'SyncOk');
    const kompatibelOk = Array.isArray(rOk) && pOk.length === 1 && pOk[0].untisId === 9002 &&
      pOk[0].id === pSync.id && bestand(dOk, 'k-fos').filter((x: string) => x === 'Nora SyncOk').length === 1;
    // c) Bewusst nacheinander neu geprüft: erste Datei anwenden, dann frisch prüfen und zweite anwenden.
    const dSeq = beispielBasis();
    const vSeq1 = pruefe(dSeq, [{ Nachname: 'Sequenz', Vorname: 'Lea', Geburtsdatum: '06.06.2008', Klasse: '2FOS 25-1', Lusd: 'L-SEQ', Schulmail: 'lea.alt@osz-lus.de' }]);
    const rSeq1 = dateienAnwenden(dSeq, [waehle(vSeq1, { 'k-fos': [0] })]);
    const vSeq2 = pruefe(dSeq, [{ Nachname: 'Sequenz2', Vorname: 'Mia', Geburtsdatum: '07.07.2008', Klasse: '2FOS 25-1', Lusd: 'L-SEQ2', Schulmail: 'mia.neu@osz-lus.de' }]);
    const rSeq2 = dateienAnwenden(dSeq, [waehle(vSeq2, { 'k-fos': [0] })]);
    const sequenzOk = Array.isArray(rSeq1) && Array.isArray(rSeq2) && vSeq1.neu.length === 1 && vSeq2.neu.length === 1 &&
      personen(dSeq, 'Lea', 'Sequenz').length === 1 && personen(dSeq, 'Mia', 'Sequenz2').length === 1 &&
      bestand(dSeq, 'k-fos').includes('Lea Sequenz') && bestand(dSeq, 'k-fos').includes('Mia Sequenz2');
    const alle = konfliktFaelle.every((x) => x.ok) && kompatibelOk && sequenzOk;
    return {
      ok: alle,
      soll: 'Zwischenzeitlicher WebUntis-Abgleich: bei abweichendem Geburtstag bricht die alte Vorschau mit einer gültigen zweiten Datei in beiden Reihenfolgen ohne Änderung ab; bei gleichem Geburtstag entsteht keine zweite Person und die Zuordnung bleibt sicher. Bewusst nacheinander neu geprüfte Dateien werden dagegen beide erfolgreich angewendet.',
      ist: {
        konfliktFaelle,
        kompatibel: { ergebnis: rOk ?? null, anzahl: pOk.length, ids: pOk.map((x: any) => x.id), untisId: pOk[0]?.untisId ?? null, bestandFos: bestand(dOk, 'k-fos'), kompatibelOk },
        sequenziellFrisch: { ergebnis1: rSeq1 ?? null, ergebnis2: rSeq2 ?? null, personen: personen(dSeq, 'Lea', 'Sequenz').length + '/' + personen(dSeq, 'Mia', 'Sequenz2').length, bestandFos: bestand(dSeq, 'k-fos'), sequenzOk },
        unterscheidung: 'gleichzeitig geladen: C16-01 bis C16-05 und Konflikt oben; bewusst nacheinander neu geprüft: Sequenz-Teil hier.'
      },
      auswirkung: alle ? undefined : 'Zwischenzeitlicher WebUntis-Abgleich führt zu Doppelperson, falscher Anwendung oder veraltete Vorschau wird nicht abgebrochen.',
      minimal: 'WebUntis-Paket mit Nora Sync Geburt 2009-12-12; Vorschau Nora Sync Geburt 2008-01-01 ohne LUSD; beide Reihenfolgen.'
    };
  });

  // 12. Kleinster Fall WebUntis-Zwischenabgleich mit LUSD in der Datei: zweite Person statt Abbruch.
  await s.fallAsync('C16-12', 'Zwischenzeitlicher WebUntis-Abgleich mit LUSD in der Datei: abweichender Geburtstag erzeugt Doppelperson statt Abbruch', async () => {
    const dateienAnwenden = await dateienAnwendenFn();
    if (typeof dateienAnwenden !== 'function') return { ok: false, soll: 'Kleinster Fall LUSD plus WebUntis-Zwischenabgleich wird geprüft', ist: { verfuegbar: false }, minimal: 'dateienAnwenden fehlt.' };
    const d = beispielBasis();
    const vNeu = pruefe(d, [{ Nachname: 'Sync', Vorname: 'Nora', Geburtsdatum: '01.01.2008', Klasse: '2FOS 25-1', Lusd: 'L-SYNC' }]);
    uebernehmen(d, paketAus([{ id: 9001, vorname: 'Nora', nachname: 'Sync', geburt: '2009-12-12', klasse: '2FOS 25-1' }]), OPT4);
    const vor = zustand(d);
    const r = dateienAnwenden(d, [waehle(vNeu, { 'k-fos': [0] })]);
    const unveraendert = zustand(d) === vor;
    const anzahl = personen(d, 'Nora', 'Sync').length;
    const ok = r === undefined && unveraendert && anzahl === 1;
    return {
      ok,
      soll: 'Kleinster Fall: Vorschau mit LUSD L-SYNC (Nora Sync, Geburt 2008-01-01) und zwischenzeitlicher WebUntis-Abgleich derselben Person (id 9001, Geburt 2009-12-12) müssen abbrechen: dateienAnwenden undefined, Zustand gleich, genau eine Nora Sync.',
      ist: { vorschau: { neu: vNeu.neu.length, zeilen: vNeu.neu[0]?.zeilen.map((z: any) => ({ name: z.vorname + ' ' + z.nachname, geburt: z.geburt, lusd: z.lusd })) }, ergebnis: r === undefined ? 'undefined (Abbruch)' : kuerze(r, 180), unveraendert, anzahlNora: anzahl, personen: personen(d, 'Nora', 'Sync').map((x: any) => ({ id: x.id, untisId: x.untisId ?? null, geburt: x.geburt, lusd: x.lusd ?? null })) },
      auswirkung: ok ? undefined : 'Falsche Übernahme: Die Datei mit eigener LUSD-Kennung umgeht die Konfliktprüfung, legt eine zweite Nora Sync an und nimmt sie in den Kurs auf.',
      minimal: 'WebUntis-Paket Nora Sync 2009-12-12 anwenden; Vorschau Nora Sync 2008-01-01 mit Lusd L-SYNC an dateienAnwenden; erwartet Abbruch, ist zweite Person.'
    };
  });

  // 9. Gleichnamige Dateipersonen, eindeutiger Geburtstag, zwei WebUntis-Nummern in beiden Reihenfolgen.
  await s.fallAsync('C16-09', 'Gleichnamige Dateipersonen mit eindeutigem Geburtstag: WebUntis ordnet beide Nummern in beiden Reihenfolgen korrekt zu', async () => {
    const faelle: any[] = [];
    let alle = true;
    for (const reihenfolge of [['A', 'B'], ['B', 'A']] as const) {
      const d = beispielBasis();
      const v = pruefe(d, [
        { Nachname: 'Probe', Vorname: 'Lara', Geburtsdatum: '04.03.2008', Klasse: '2FOS 25-1', Lusd: '' },
        { Nachname: 'Probe', Vorname: 'Lara', Geburtsdatum: '06.05.2009', Klasse: '2FOS 25-1', Lusd: '' }
      ]);
      stammdatenAnwenden(d, v, { aufnehmen: { 'k-fos': [0, 1] } });
      const laras = personen(d, 'Lara', 'Probe');
      const a = laras.find((x: any) => x.geburt === '2008-03-04');
      const b = laras.find((x: any) => x.geburt === '2009-05-06');
      const spurA = spurFuer(d, a.id);
      const spurB = spurFuer(d, b.id);
      const vor = zustand(d);
      const rowsById: any = {
        A: { id: 4002, vorname: 'Lara', nachname: 'Probe', geburt: '2008-03-04', klasse: '2FOS 25-1' },
        B: { id: 4001, vorname: 'Lara', nachname: 'Probe', geburt: '2009-05-06', klasse: '2FOS 25-1' }
      };
      const r = zeilen(d, (dd) => uebernehmen(dd, paketAus(reihenfolge.map((id) => rowsById[id])), OPT4));
      const aNach = d.schueler.find((x: any) => x.id === a.id);
      const bNach = d.schueler.find((x: any) => x.id === b.id);
      const ok = !r.fehler && aNach?.untisId === 4002 && bNach?.untisId === 4001 &&
        personen(d, 'Lara', 'Probe').length === 2 &&
        spurOk(d, a.id, spurA) && spurOk(d, b.id, spurB) && aNach.id === a.id && bNach.id === b.id;
      if (!ok) alle = false;
      faelle.push({ reihenfolge: reihenfolge.join('>'), fehler: kuerze(r.fehler, 180), unveraendert: r.unveraendert, ids: { a: aNach?.untisId ?? null, b: bNach?.untisId ?? null }, spurA: spurOk(d, a.id, spurA), spurB: spurOk(d, b.id, spurB), ok });
      void vor;
    }
    return {
      ok: alle,
      soll: 'Zwei gleichnamige Dateipersonen mit eindeutig verschiedenen Geburtstagen werden von zwei WebUntis-Nummern in beiden Eingangsreihenfolgen korrekt über das Geburtsdatum zugeordnet; lokale IDs, Noten und Notizen bleiben bei ihrer Person, keine dritte Person.',
      ist: { faelle, alle },
      auswirkung: alle ? undefined : 'Falsche Zuordnung, dritte Person oder Verlust der lokalen Spur.',
      minimal: 'Lara Probe 2008-03-04 (lokal A) und 2009-05-06 (lokal B), WebUntis 4002/4001 in beiden Reihenfolgen.'
    };
  });

  // 10. Gleichnamige Dateipersonen, doppelte/unbekannte/abweichende Geburtstage stoppen.
  await s.fallAsync('C16-10', 'Gleichnamige Dateipersonen mit doppeltem, unbekanntem oder abweichendem Geburtstag: Stopp ohne Änderung', async () => {
    const varianten: { name: string; dateiGeburten: string[]; webGeburt?: string }[] = [
      { name: 'doppelt', dateiGeburten: ['2008-03-04', '2008-03-04'], webGeburt: '2008-03-04' },
      { name: 'unbekannt-eine', dateiGeburten: ['', '2009-05-06'], webGeburt: '2009-05-06' },
      { name: 'unbekannt-beide', dateiGeburten: ['', ''], webGeburt: undefined },
      { name: 'abweichend', dateiGeburten: ['2008-03-04', '2009-05-06'], webGeburt: '2010-06-07' }
    ];
    const faelle: any[] = [];
    let alle = true;
    for (const variante of varianten) {
      const d = beispielBasis();
      const personenListe: { id: string; spur: { notizId: string; zelle: string; wert: number } }[] = [];
      variante.dateiGeburten.forEach((g, i) => {
        const id = `datei-c16-10-${variante.name}-${i}`;
        legeDateiPersonAn(d, id, 'Lara', 'Probe', g, null);
        const spur = spurFuer(d, id);
        personenListe.push({ id, spur });
      });
      const vor = zustand(d);
      const r = zeilen(d, (dd) => uebernehmen(dd, paketAus([{ id: 4001, vorname: 'Lara', nachname: 'Probe', ...(variante.webGeburt ? { geburt: variante.webGeburt } : {}), klasse: '2FOS 25-1' }]), OPT4));
      const unveraendert = zustand(d) === vor;
      const spurenOk = personenListe.every((sp) => spurOk(d, sp.id, sp.spur));
      const gestoppt = !!r.fehler && /Mehrere gleichnamige Personen/.test(r.fehler);
      const ok = gestoppt && unveraendert && spurenOk && personen(d, 'Lara', 'Probe').length === 2 &&
        d.schueler.filter((x: any) => x.untisId === 4001).length === 0;
      if (!ok) alle = false;
      faelle.push({ variante: variante.name, gestoppt, fehler: kuerze(r.fehler, 200), fehlerArt: r.fehlerArt, unveraendert, anzahl: personen(d, 'Lara', 'Probe').length, spurenOk, ok });
    }
    return {
      ok: alle,
      soll: 'Bei gleichnamigen Dateipersonen stoppen doppelte, unbekannte oder abweichende Geburtstage mit „Abgleich gestoppt. Mehrere gleichnamige Personen. Bitte die Zuordnung anhand der Geburtsdaten prüfen.“ vor jeder Änderung; keine dritte Person, Noten/Notizen bleiben bei ihren lokalen Personen.',
      ist: { faelle, alle },
      auswirkung: alle ? undefined : 'Eine mehrdeutige oder abweichende Zuordnung wird still vorgenommen oder legt eine dritte Person an.',
      minimal: 'Zwei lokale Lara Probe mit doppeltem/unbekanntem/abweichendem Geburtstag, WebUntis 4001.'
    };
  });

  // 11. Zwei WebUntis-Nummern beanspruchen dieselbe Dateiperson.
  await s.fallAsync('C16-11', 'Zwei WebUntis-Nummern beanspruchen dieselbe Dateiperson: Stopp ohne Teilimport, Spur bleibt', async () => {
    const faelle: any[] = [];
    let alle = true;
    for (const reihenfolge of [['4001', '4002'], ['4002', '4001']] as const) {
      const d = beispielBasis();
      const v = pruefe(d, [{ Nachname: 'Einzel', Vorname: 'Lara', Geburtsdatum: '04.03.2008', Klasse: '2FOS 25-1', Lusd: '' }]);
      stammdatenAnwenden(d, v, { aufnehmen: { 'k-fos': [0] } });
      const p = person(d, 'Lara', 'Einzel');
      const spur = spurFuer(d, p.id);
      const vor = zustand(d);
      const rows: any = {
        '4001': { id: 4001, vorname: 'Lara', nachname: 'Einzel', geburt: '2008-03-04', klasse: '2FOS 25-1' },
        '4002': { id: 4002, vorname: 'Lara', nachname: 'Einzel', geburt: '2008-03-04', klasse: '2FOS 25-1' }
      };
      const r = zeilen(d, (dd) => uebernehmen(dd, paketAus(reihenfolge.map((id) => rows[id])), OPT4));
      const unveraendert = zustand(d) === vor;
      const ok = !!r.fehler && r.unveraendert && unveraendert && personen(d, 'Lara', 'Einzel').length === 1 &&
        person(d, 'Lara', 'Einzel').untisId === undefined && spurOk(d, p.id, spur);
      if (!ok) alle = false;
      faelle.push({ reihenfolge: reihenfolge.join('>'), gestoppt: !!r.fehler, fehler: kuerze(r.fehler, 220), fehlerArt: r.fehlerArt, unveraendert, untisId: person(d, 'Lara', 'Einzel')?.untisId ?? null, spurOk: spurOk(d, p.id, spur), ok });
    }
    return {
      ok: alle,
      soll: 'Beanspruchen zwei WebUntis-Nummern dieselbe Dateiperson, stoppt der Abgleich vor jeder Änderung (kein Teilimport, keine Zuordnung der ersten Nummer) und die lokale Spur bleibt. Beide Reihenfolgen.',
      ist: { faelle, alle },
      auswirkung: alle ? undefined : 'Teilimport: erste WebUntis-Nummer wird übernommen, zweite bricht ab; oder lokale Spur geht verloren.',
      minimal: 'Eine lokale Lara Einzel mit Note/Notiz; WebUntis 4001 und 4002 gleicher Name/Geburtstag in beiden Reihenfolgen.'
    };
  });
}
