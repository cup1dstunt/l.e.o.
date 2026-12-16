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
async function lusdKonfliktFn(): Promise<any> {
  const m: any = await import('../../../app/src/lib/stammdaten.ts');
  return m.lusdKonflikt;
}
function mitZweitemKurs(d: any): any {
  const k = structuredClone(d.kurse.find((x: any) => x.id === 'k-fos'));
  k.id = 'k-fos2'; k.name = '2FOS 25-1 Zweitkurs'; k.schueler = []; k.zellen = {};
  k.leistungen = k.leistungen.map((l: any) => ({ ...l, id: String(l.id).replace(/^k-fos/, 'k-fos2') }));
  d.kurse.push(k);
  return k;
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

  // 4. C16-04 identische Zeilen: genau eine Person und ein Kurseintrag, beide Reihenfolgen.
  await s.fallAsync('C16-04', 'C16-04 identische Zeilen mit gleicher LUSD-Kennung: genau eine Person und ein Kurseintrag, beide Reihenfolgen', async () => {
    const dateienAnwenden = await dateienAnwendenFn();
    const lusdKonflikt = await lusdKonfliktFn();
    if (typeof dateienAnwenden !== 'function') return { ok: false, soll: 'C16-04 identische Zeilen mit gleicher LUSD-Kennung ergeben genau eine Person und einen Kurseintrag', ist: { verfuegbar: false, lusdKonfliktVerfuegbar: typeof lusdKonflikt === 'function' }, minimal: 'dateienAnwenden fehlt.' };
    const faelle: any[] = [];
    let alle = true;
    for (const reihenfolge of [['A', 'B'], ['B', 'A']] as const) {
      const d = beispielBasis();
      const zeile = { Nachname: 'Lusd', Vorname: 'Lea', Geburtsdatum: '05.06.2008', Klasse: '2FOS 25-1', Lusd: 'L-SAME', Schulmail: 'lea@osz-lus.de', Nachteilsausgleich: 'Zeitverlängerung 25 %' };
      const vA = pruefe(d, [zeile]);
      const vB = pruefe(d, [zeile]);
      const wA = waehle(vA, { 'k-fos': [0] });
      const wB = waehle(vB, { 'k-fos': [0] });
      const kv = typeof lusdKonflikt === 'function' ? lusdKonflikt([wA, wB]) : null;
      const kvOk = typeof lusdKonflikt !== 'function' || kv === undefined;
      const r = dateienAnwenden(d, reihenfolge.map((id) => id === 'A' ? wA : wB));
      const p = personen(d, 'Lea', 'Lusd');
      const zSum = (r ?? []).reduce((acc: any, x: any) => ({ zugeordnet: acc.zugeordnet + x.zugeordnet, geburt: acc.geburt + x.geburt, mail: acc.mail + x.mail, neu: acc.neu + x.neu }), { zugeordnet: 0, geburt: 0, mail: 0, neu: 0 });
      const bestandFos = bestand(d, 'k-fos');
      const ok = kvOk && Array.isArray(r) && r.length === 2 && p.length === 1 && p[0].id === 'l-L-SAME' &&
        p[0].lusd === 'L-SAME' && p[0].mailDienst === 'lea@osz-lus.de' && p[0].nta === 'Zeitverlängerung 25 %' &&
        p[0].geburt === '2008-06-05' && zSum.neu === 1 && zSum.geburt === 1 && zSum.mail === 1 &&
        bestandFos.filter((x: string) => x === 'Lea Lusd').length === 1;
      if (!ok) alle = false;
      faelle.push({ reihenfolge: reihenfolge.join('>'), lusdKonfliktVerfuegbar: typeof lusdKonflikt === 'function', lusdKonflikt: kv === null ? null : (kv ?? null), ergebnisse: r ?? null, zSum, anzahl: p.length, ids: p.map((x: any) => x.id), mail: p[0]?.mailDienst ?? null, nta: p[0]?.nta ?? null, bestandFos, ok });
    }
    return {
      ok: alle,
      soll: 'C16-04 identische Zeilen: Zwei gleichzeitig geladene Vorschauen mit identischer LUSD-Kennung L-SAME und identischen Feldern (Name, Klasse, Geburtstag, Schulmail, Nachteilsausgleich) ergeben in beiden Reihenfolgen genau eine Person l-L-SAME, genau einen Kurseintrag in 2FOS und zusammen neu = 1, Geburtstag = 1, Mail = 1; lusdKonflikt ist leer.',
      ist: { faelle, alle },
      auswirkung: alle ? undefined : 'Identische Zeilen werden gesperrt, doppelt angelegt oder falsch gezählt.',
      minimal: 'Lea Lusd L-SAME, 2008-06-05, Mail lea@osz-lus.de, NTA Zeitverlängerung, in zwei identischen Dateien A und B, beide Reihenfolgen.'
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

  // 12. C16-12: WebUntis-Zwischenabgleich mit LUSD in der Datei, beide Importwege, Spur und Kurs.
  await s.fallAsync('C16-12', 'C16-12 beide Importwege: WebUntis-Zwischenabgleich mit LUSD in der Datei stoppt vor jeder Änderung, Noten/Notizen/Kurs bleiben', async () => {
    const dateienAnwenden = await dateienAnwendenFn();
    if (typeof dateienAnwenden !== 'function') return { ok: false, soll: 'C16-12 beide Importwege (dateienAnwenden und stammdatenAnwenden) stoppen bei veralteter Vorschau mit LUSD', ist: { verfuegbar: false }, minimal: 'dateienAnwenden fehlt.' };
    const bauen = () => {
      const d = beispielBasis();
      const vNeu = pruefe(d, [{ Nachname: 'Sync', Vorname: 'Nora', Geburtsdatum: '01.01.2008', Klasse: '2FOS 25-1', Lusd: 'L-SYNC' }]);
      uebernehmen(d, paketAus([{ id: 9001, vorname: 'Nora', nachname: 'Sync', geburt: '2009-12-12', klasse: '2FOS 25-1' }]), OPT4);
      const s = d.schueler.find((x: any) => x.untisId === 9001);
      const k = d.kurse.find((x: any) => x.id === 'k-fos');
      if (s && !k.schueler.includes(s.id)) k.schueler.push(s.id);
      const spur = spurFuer(d, s.id);
      return { d, vNeu, s, spur };
    };
    // Weg 1: dateienAnwenden (gemeinsame Seitenfunktion).
    const w1 = bauen();
    const vor1 = zustand(w1.d);
    const notizenVor = w1.d.notizen.length;
    const r1 = dateienAnwenden(w1.d, [waehle(w1.vNeu, { 'k-fos': [0] })]);
    const nach1 = w1.d.schueler.find((x: any) => x.untisId === 9001);
    const p1 = personen(w1.d, 'Nora', 'Sync');
    const weg1 = {
      ergebnis: r1 === undefined ? 'undefined (Abbruch)' : kuerze(r1, 200),
      unveraendert: zustand(w1.d) === vor1,
      anzahl: p1.length, ids: p1.map((x: any) => ({ id: x.id, untisId: x.untisId ?? null, geburt: x.geburt, lusd: x.lusd ?? null })),
      spurOk: spurOk(w1.d, w1.s.id, w1.spur), notizenGleich: w1.d.notizen.length === notizenVor,
      bestandFos: bestand(w1.d, 'k-fos'), kursIds: [...w1.d.kurse.find((x: any) => x.id === 'k-fos').schueler]
    };
    // Weg 2: stammdatenAnwenden (Einzeldatei).
    const w2 = bauen();
    const vor2 = zustand(w2.d);
    const notizenVor2 = w2.d.notizen.length;
    const r2 = stammdatenAnwenden(w2.d, w2.vNeu, { aufnehmen: { 'k-fos': [0] } });
    const p2 = personen(w2.d, 'Nora', 'Sync');
    const weg2 = {
      zaehler: r2,
      nullZaehler: r2.zugeordnet === 0 && r2.geburt === 0 && r2.mail === 0 && r2.neu === 0,
      unveraendert: zustand(w2.d) === vor2,
      anzahl: p2.length, ids: p2.map((x: any) => ({ id: x.id, untisId: x.untisId ?? null, geburt: x.geburt, lusd: x.lusd ?? null })),
      spurOk: spurOk(w2.d, w2.s.id, w2.spur), notizenGleich: w2.d.notizen.length === notizenVor2,
      bestandFos: bestand(w2.d, 'k-fos'), kursIds: [...w2.d.kurse.find((x: any) => x.id === 'k-fos').schueler]
    };
    const ok = weg1.ergebnis === 'undefined (Abbruch)' && weg1.unveraendert && weg1.anzahl === 1 &&
      weg1.ids[0]?.id === w1.s.id && weg1.ids[0]?.untisId === 9001 && weg1.ids[0]?.lusd === null &&
      weg1.spurOk && weg1.notizenGleich && weg1.bestandFos.filter((x: string) => x === 'Nora Sync').length === 1 &&
      weg1.kursIds.filter((id: string) => id === w1.s.id).length === 1 &&
      weg2.nullZaehler && weg2.unveraendert && weg2.anzahl === 1 &&
      weg2.ids[0]?.id === w2.s.id && weg2.ids[0]?.untisId === 9001 && weg2.ids[0]?.lusd === null &&
      weg2.spurOk && weg2.notizenGleich && weg2.bestandFos.filter((x: string) => x === 'Nora Sync').length === 1 &&
      weg2.kursIds.filter((id: string) => id === w2.s.id).length === 1;
    return {
      ok,
      soll: 'C16-12 in beiden Importwegen: Vorschau mit LUSD L-SYNC (Nora Sync, Geburt 2008-01-01) und zwischenzeitlicher WebUntis-Abgleich (id 9001, Geburt 2009-12-12). dateienAnwenden liefert undefined, stammdatenAnwenden Nullzähler; Zustand, Noten und Notizen der bestehenden Person u9001 sowie die Kurszugehörigkeit (genau einmal in 2FOS) bleiben unverändert, keine zweite Person l-L-SYNC.',
      ist: { vorschau: { neu: w1.vNeu.neu.length, zeilen: w1.vNeu.neu[0]?.zeilen.map((z: any) => ({ name: z.vorname + ' ' + z.nachname, geburt: z.geburt, lusd: z.lusd })) }, weg1DateienAnwenden: weg1, weg2StammdatenAnwenden: weg2 },
      auswirkung: ok ? undefined : 'Die LUSD-Kennung in der Datei umgeht die Konfliktprüfung in mindestens einem Importweg; Doppelperson oder Zustandsänderung.',
      minimal: 'WebUntis-Paket Nora Sync id 9001 Geburt 2009-12-12 anwenden; Vorschau Nora Sync Geburt 2008-01-01 mit Lusd L-SYNC über dateienAnwenden und stammdatenAnwenden; Noten/Notiz an u9001, Kurs 2FOS.'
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

  // 13. C16-04 widersprüchliche Zeilen: unterschiedliche Mail oder NTA stoppen vor jeder Änderung.
  await s.fallAsync('C16-13', 'C16-04 widersprüchliche Zeilen: unterschiedliche Schulmail oder Nachteilsausgleich stoppen in beiden Reihenfolgen vor jeder Änderung', async () => {
    const dateienAnwenden = await dateienAnwendenFn();
    const lusdKonflikt = await lusdKonfliktFn();
    if (typeof dateienAnwenden !== 'function' || typeof lusdKonflikt !== 'function') {
      return { ok: false, soll: 'C16-04 widersprüchliche Mail/NTA stoppen vor jeder Änderung', ist: { dateienAnwenden: typeof dateienAnwenden === 'function', lusdKonflikt: typeof lusdKonflikt === 'function' }, minimal: 'lusdKonflikt oder dateienAnwenden fehlt.' };
    }
    const varianten = [
      { name: 'mail', aMail: 'lea.alt@osz-lus.de', bMail: 'lea.neu@osz-lus.de', aNta: '', bNta: '' },
      { name: 'nta', aMail: 'lea@osz-lus.de', bMail: 'lea@osz-lus.de', aNta: '', bNta: 'Zeitverlängerung 25 %' }
    ];
    const orders = [['A', 'B'], ['B', 'A'], ['G', 'A', 'B'], ['A', 'B', 'G']];
    const faelle: any[] = [];
    let alle = true;
    for (const variante of varianten) {
      for (const order of orders) {
        const d = beispielBasis();
        const vA = pruefe(d, [{ Nachname: 'Lusd', Vorname: 'Lea', Geburtsdatum: '05.06.2008', Klasse: '2FOS 25-1', Lusd: 'L-SAME', Schulmail: variante.aMail, Nachteilsausgleich: variante.aNta }]);
        const vB = pruefe(d, [{ Nachname: 'Lusd', Vorname: 'Lea', Geburtsdatum: '05.06.2008', Klasse: '2FOS 25-1', Lusd: 'L-SAME', Schulmail: variante.bMail, Nachteilsausgleich: variante.bNta }]);
        const vG = pruefe(d, [{ Nachname: 'Demir', Vorname: 'Aylin', Geburtsdatum: '15.01.2006', Klasse: '2FOS 25-1', Schulmail: 'aylin.neu@osz-lus.de' }]);
        const wahl: any = { A: waehle(vA, { 'k-fos': [0] }), B: waehle(vB, { 'k-fos': [0] }), G: { v: vG, opt: { aufnehmen: {} } } };
        const pakete = order.map((id) => wahl[id]);
        const kv = lusdKonflikt(pakete);
        const vor = zustand(d);
        const r = dateienAnwenden(d, pakete);
        const unveraendert = zustand(d) === vor;
        const aylin = d.schueler.find((x: any) => x.id === 's0');
        const feld = variante.name === 'mail' ? 'mail' : 'nta';
        const kvOk = !!kv && kv.a && kv.b && kv.a.lusd === 'L-SAME' && kv.b.lusd === 'L-SAME' &&
          kv.erste !== undefined && kv.zweite !== undefined && kv.a[feld] !== kv.b[feld];
        const ok = kvOk && r === undefined && unveraendert && personen(d, 'Lea', 'Lusd').length === 0 &&
          aylin?.mailDienst === 'aylin.demir@schule.example' && bestand(d, 'k-fos').every((x: string) => !x.includes('Lea Lusd')) &&
          d.notizen.length === beispielBasis().notizen.length;
        if (!ok) alle = false;
        faelle.push({ variante: variante.name, reihenfolge: order.join('>'), konflikt: kv ? { erste: kv.erste, zweite: kv.zweite, a: { mail: kv.a.mail, nta: kv.a.nta }, b: { mail: kv.b.mail, nta: kv.b.nta } } : null, ergebnis: r === undefined ? 'undefined (Abbruch)' : kuerze(r, 160), unveraendert, anzahlLea: personen(d, 'Lea', 'Lusd').length, aylinMail: aylin?.mailDienst ?? null, zaehler: { zugeordnet: 0, geburt: 0, mail: 0, neu: 0 }, ok });
      }
    }
    return {
      ok: alle,
      soll: 'C16-04 widersprüchliche Zeilen: Bei gleicher LUSD-Kennung L-SAME und unterschiedlicher Schulmail oder unterschiedlichem Nachteilsausgleich erkennt lusdKonflikt den Unterschied und dateienAnwenden bricht in beiden Reihenfolgen sowie mit gültiger dritter Datei vor jeder Änderung ab (undefined, kein Lea, keine Aylin-Änderung, Zähler 0, Daten/Notizen gleich).',
      ist: { faelle, alle },
      auswirkung: alle ? undefined : 'Widersprüchliche Zeilen werden angewendet oder Fehler kommt erst nach einer Änderung; Dateireihenfolge entscheidet.',
      minimal: 'Lea Lusd L-SAME, Mail alt vs neu (bzw. NTA fehlt vs Zeitverlängerung), plus gültige Aylin-Datei; alle Reihenfolgen.'
    };
  });

  // 14. C16-04 Abwahl: genau die gewählte Quelle einschließlich Zählern.
  await s.fallAsync('C16-14', 'C16-04 Abwahl: genau die gewählte Quelle wird angewendet, Zähler und Kursbestand stimmen', async () => {
    const dateienAnwenden = await dateienAnwendenFn();
    const lusdKonflikt = await lusdKonfliktFn();
    if (typeof dateienAnwenden !== 'function' || typeof lusdKonflikt !== 'function') {
      return { ok: false, soll: 'C16-04 Abwahl wendet genau die gewählte Quelle an', ist: { dateienAnwenden: typeof dateienAnwenden === 'function', lusdKonflikt: typeof lusdKonflikt === 'function' }, minimal: 'lusdKonflikt oder dateienAnwenden fehlt.' };
    }
    const faelle: any[] = [];
    let alle = true;
    for (const quelle of ['A', 'B'] as const) {
      for (const order of [['A', 'B'], ['B', 'A']] as const) {
        const d = beispielBasis();
        const vA = pruefe(d, [{ Nachname: 'Lusd', Vorname: 'Lea', Geburtsdatum: '05.06.2008', Klasse: '2FOS 25-1', Lusd: 'L-SAME', Schulmail: 'lea.alt@osz-lus.de', Nachteilsausgleich: '' }]);
        const vB = pruefe(d, [{ Nachname: 'Lusd', Vorname: 'Lea', Geburtsdatum: '05.06.2008', Klasse: '2FOS 25-1', Lusd: 'L-SAME', Schulmail: 'lea.neu@osz-lus.de', Nachteilsausgleich: 'Zeitverlängerung 25 %' }]);
        const wA = waehle(vA, { 'k-fos': [0] });
        const wB = waehle(vB, { 'k-fos': [0] });
        const pakete: Record<string, any> = {
          A: quelle === 'A' ? wA : { v: wA.v, opt: { aufnehmen: {} } },
          B: quelle === 'B' ? wB : { v: wB.v, opt: { aufnehmen: {} } }
        };
        const bestellt = order.map((id) => pakete[id]);
        const kv = lusdKonflikt(bestellt);
        const r = dateienAnwenden(d, bestellt);
        const p = personen(d, 'Lea', 'Lusd');
        const erwarteteMail = quelle === 'A' ? 'lea.alt@osz-lus.de' : 'lea.neu@osz-lus.de';
        const erwarteteNta = quelle === 'B' ? 'Zeitverlängerung 25 %' : '';
        const zaehlerJeDatei = (r ?? []).map((x: any, i: number) => ({ datei: order[i], ...x }));
        const summe = (r ?? []).reduce((acc: any, x: any) => ({ zugeordnet: acc.zugeordnet + x.zugeordnet, geburt: acc.geburt + x.geburt, mail: acc.mail + x.mail, neu: acc.neu + x.neu }), { zugeordnet: 0, geburt: 0, mail: 0, neu: 0 });
        const gewaehlt = zaehlerJeDatei.find((x: any) => x.datei === quelle);
        const nichtGewaehlt = zaehlerJeDatei.find((x: any) => x.datei !== quelle);
        const ok = kv === undefined && Array.isArray(r) && r.length === 2 && p.length === 1 && p[0].id === 'l-L-SAME' &&
          p[0].mailDienst === erwarteteMail && (p[0].nta ?? '') === erwarteteNta &&
          summe.neu === 1 && summe.geburt === 1 && summe.mail === 1 &&
          gewaehlt && gewaehlt.neu === 1 && gewaehlt.geburt === 1 && gewaehlt.mail === 1 &&
          nichtGewaehlt && nichtGewaehlt.neu === 0 && nichtGewaehlt.geburt === 0 && nichtGewaehlt.mail === 0 && nichtGewaehlt.zugeordnet === 0 &&
          bestand(d, 'k-fos').filter((x: string) => x === 'Lea Lusd').length === 1;
        if (!ok) alle = false;
        faelle.push({ quelle, reihenfolge: order.join('>'), lusdKonflikt: kv ?? null, zaehlerJeDatei, summe, anzahl: p.length, mail: p[0]?.mailDienst ?? null, nta: p[0]?.nta ?? null, bestandFos: bestand(d, 'k-fos'), ok });
      }
    }
    return {
      ok: alle,
      soll: 'C16-04 Abwahl: Wird von zwei widersprüchlichen Lea-Zeilen (L-SAME, Mail alt vs neu, NTA fehlt vs angegeben) eine Datei abgewählt, ist lusdKonflikt leer; dateienAnwenden wendet genau die gewählte Quelle an (Mail/NTA), legt eine Person l-L-SAME und einen Kurseintrag an. Nur die gewählte Datei zählt neu=1, Geburtstag=1, Mail=1; die nicht gewählte Datei liefert überall 0.',
      ist: { faelle, alle },
      auswirkung: alle ? undefined : 'Abwahl ignoriert, falsche Quelle angewendet oder Zähler der nicht gewählten Datei nicht null.',
      minimal: 'Zwei Lea-Dateien L-SAME (A Mail alt, B Mail neu+NTA); je nur A oder nur B ausgewählt, beide Reihenfolgen.'
    };
  });

  // 15. C16-12 Gegenproben: zwei verschiedene LUSD, einseitige Kennung, frische Vorschau.
  await s.fallAsync('C16-15', 'C16-12 Gegenproben: zwei verschiedene LUSD-Kennungen getrennt, einseitige Kennung und frische Vorschau sicher', async () => {
    const dateienAnwenden = await dateienAnwendenFn();
    if (typeof dateienAnwenden !== 'function') return { ok: false, soll: 'C16-12 Gegenproben', ist: { verfuegbar: false }, minimal: 'dateienAnwenden fehlt.' };
    // a) Zwei verschiedene LUSD-Kennungen bleiben getrennt (gleicher Name, Geburtstag, Klasse).
    const dA = beispielBasis();
    uebernehmen(dA, paketAus([{ id: 9001, vorname: 'Nora', nachname: 'Sync', geburt: '2008-01-01', klasse: '2FOS 25-1' }]), OPT4);
    const sA = dA.schueler.find((x: any) => x.untisId === 9001);
    const kA = dA.kurse.find((x: any) => x.id === 'k-fos');
    if (!kA.schueler.includes(sA.id)) kA.schueler.push(sA.id);
    sA.lusd = 'L-WEB'; const spurA = spurFuer(dA, sA.id);
    const vA = pruefe(dA, [{ Nachname: 'Sync', Vorname: 'Nora', Geburtsdatum: '01.01.2008', Klasse: '2FOS 25-1', Lusd: 'L-FILE', Schulmail: 'nora.file@osz-lus.de' }]);
    const rA = dateienAnwenden(dA, [waehle(vA, { 'k-fos': [0] })]);
    const pA = personen(dA, 'Nora', 'Sync');
    const dateiPersonA = pA.find((x: any) => x.lusd === 'L-FILE');
    const bestandA = bestand(dA, 'k-fos');
    const aOk = Array.isArray(rA) && rA.length === 1 && rA[0].neu === 1 && pA.length === 2 && !!dateiPersonA &&
      dateiPersonA.id === 'l-L-FILE' && sA.lusd === 'L-WEB' && spurOk(dA, sA.id, spurA) &&
      bestandA.filter((x: string) => x === 'Nora Sync').length === 2 && vA.neu.length === 1;
    // b) Einseitig: bestehende Person ohne LUSD, Datei mit LUSD, gleicher Geburtstag -> sicher dieselbe Person.
    const dC = beispielBasis();
    uebernehmen(dC, paketAus([{ id: 9001, vorname: 'Nora', nachname: 'Sync', geburt: '2008-01-01', klasse: '2FOS 25-1' }]), OPT4);
    const sC = dC.schueler.find((x: any) => x.untisId === 9001);
    const kC = dC.kurse.find((x: any) => x.id === 'k-fos');
    if (!kC.schueler.includes(sC.id)) kC.schueler.push(sC.id);
    const spurC = spurFuer(dC, sC.id);
    const vC = pruefe(dC, [{ Nachname: 'Sync', Vorname: 'Nora', Geburtsdatum: '01.01.2008', Klasse: '2FOS 25-1', Lusd: 'L-SYNC' }]);
    const rC = dateienAnwenden(dC, [{ v: vC, opt: { aufnehmen: {} } }]);
    const pC = personen(dC, 'Nora', 'Sync');
    const cOk = vC.treffer.length === 1 && vC.neu.length === 0 && Array.isArray(rC) && pC.length === 1 &&
      pC[0].id === sC.id && pC[0].lusd === 'L-SYNC' && spurOk(dC, sC.id, spurC) &&
      bestand(dC, 'k-fos').filter((x: string) => x === 'Nora Sync').length === 1 && rC[0].neu === 0 && rC[0].zugeordnet === 1;
    // c) Einseitig umgekehrt: bestehende Person mit LUSD, Datei ohne LUSD, gleicher Geburtstag.
    const dD = beispielBasis();
    uebernehmen(dD, paketAus([{ id: 9001, vorname: 'Nora', nachname: 'Sync', geburt: '2008-01-01', klasse: '2FOS 25-1' }]), OPT4);
    const sD = dD.schueler.find((x: any) => x.untisId === 9001);
    const kD = dD.kurse.find((x: any) => x.id === 'k-fos');
    if (!kD.schueler.includes(sD.id)) kD.schueler.push(sD.id);
    sD.lusd = 'L-WEB'; const spurD = spurFuer(dD, sD.id);
    const vD = pruefe(dD, [{ Nachname: 'Sync', Vorname: 'Nora', Geburtsdatum: '01.01.2008', Klasse: '2FOS 25-1', Schulmail: 'nora.neu@osz-lus.de' }]);
    const rD = stammdatenAnwenden(dD, vD, { aufnehmen: {} });
    const pD = personen(dD, 'Nora', 'Sync');
    const dOk = vD.treffer.length === 1 && vD.neu.length === 0 && pD.length === 1 && pD[0].id === sD.id &&
      pD[0].lusd === 'L-WEB' && pD[0].mailDienst === 'nora.neu@osz-lus.de' && spurOk(dD, sD.id, spurD) &&
      bestand(dD, 'k-fos').filter((x: string) => x === 'Nora Sync').length === 1 &&
      rD.zugeordnet === 1 && rD.mail === 1 && rD.neu === 0;
    // d) Frische Vorschau nach dem WebUntis-Abgleich (beide Importwege).
    const bauenFrisch = () => {
      const d = beispielBasis();
      uebernehmen(d, paketAus([{ id: 9001, vorname: 'Nora', nachname: 'Sync', geburt: '2009-12-12', klasse: '2FOS 25-1' }]), OPT4);
      const s = d.schueler.find((x: any) => x.untisId === 9001);
      const k = d.kurse.find((x: any) => x.id === 'k-fos');
      if (!k.schueler.includes(s.id)) k.schueler.push(s.id);
      const spur = spurFuer(d, s.id);
      const v = pruefe(d, [{ Nachname: 'Sync', Vorname: 'Nora', Geburtsdatum: '12.12.2009', Klasse: '2FOS 25-1', Lusd: 'L-SYNC' }]);
      return { d, s, spur, v };
    };
    const e1 = bauenFrisch();
    const rE1 = dateienAnwenden(e1.d, [{ v: e1.v, opt: { aufnehmen: {} } }]);
    const pE1 = personen(e1.d, 'Nora', 'Sync');
    const e2 = bauenFrisch();
    const rE2 = stammdatenAnwenden(e2.d, e2.v, { aufnehmen: {} });
    const pE2 = personen(e2.d, 'Nora', 'Sync');
    const frischOk = e1.v.treffer.length === 1 && e1.v.neu.length === 0 && Array.isArray(rE1) &&
      pE1.length === 1 && pE1[0].id === e1.s.id && pE1[0].lusd === 'L-SYNC' && spurOk(e1.d, e1.s.id, e1.spur) &&
      bestand(e1.d, 'k-fos').filter((x: string) => x === 'Nora Sync').length === 1 && rE1[0].neu === 0 && rE1[0].zugeordnet === 1 &&
      e2.v.treffer.length === 1 && e2.v.neu.length === 0 && pE2.length === 1 && pE2[0].id === e2.s.id && pE2[0].lusd === 'L-SYNC' &&
      spurOk(e2.d, e2.s.id, e2.spur) && bestand(e2.d, 'k-fos').filter((x: string) => x === 'Nora Sync').length === 1 &&
      rE2.zugeordnet === 1 && rE2.neu === 0;
    const ok = aOk && cOk && dOk && frischOk;
    return {
      ok,
      soll: 'C16-12 Gegenproben: (a) zwei verschiedene LUSD-Kennungen L-WEB und L-FILE bleiben bei gleichem Namen/Geburtstag getrennt; (b) bestehende Person ohne LUSD + Datei mit LUSD gleicher Geburtstag ergibt eine Person (L-SYNC), kein Duplikat; (c) bestehende Person mit LUSD + Datei ohne LUSD gleicher Geburtstag ergibt eine Person, LUSD bleibt; (d) frische Vorschau nach WebUntis-Abgleich (Geburt 12.12.2009, L-SYNC) trifft u9001 über beide Importwege, setzt LUSD, keine Doppelperson; Noten/Notizen/Kurs bleiben je einmal.',
      ist: {
        zweiVerschiedeneLusd: { vorschauNeu: vA.neu.length, ergebnis: rA ?? null, anzahl: pA.length, ids: pA.map((x: any) => ({ id: x.id, lusd: x.lusd ?? null })), spurOk: spurOk(dA, sA.id, spurA), bestandFos: bestandA, ok: aOk },
        nurDateiLusdGleicherGeburtstag: { treffer: vC.treffer.length, neu: vC.neu.length, ergebnis: rC ?? null, anzahl: pC.length, ids: pC.map((x: any) => ({ id: x.id, lusd: x.lusd ?? null })), spurOk: spurOk(dC, sC.id, spurC), ok: cOk },
        nurBestandLusd: { treffer: vD.treffer.length, neu: vD.neu.length, zaehler: rD, anzahl: pD.length, lusdNach: pD[0]?.lusd ?? null, spurOk: spurOk(dD, sD.id, spurD), ok: dOk },
        frischeVorschau: { dateienAnwenden: rE1 ?? null, stammdatenAnwenden: rE2, anzahl: [pE1.length, pE2.length], ids: [pE1.map((x: any) => ({ id: x.id, lusd: x.lusd ?? null })), pE2.map((x: any) => ({ id: x.id, lusd: x.lusd ?? null }))], spurOk: [spurOk(e1.d, e1.s.id, e1.spur), spurOk(e2.d, e2.s.id, e2.spur)], ok: frischOk }
      },
      auswirkung: ok ? undefined : 'Gegenprobe scheitert: falsche Trennung, Doppelperson oder LUSD-/Spurverlust.',
      minimal: 'Nora Sync: (a) L-WEB + L-FILE, (b) ohne + L-SYNC, (c) L-WEB + ohne, (d) frische Vorschau nach u9001 mit Geburt 2009-12-12.'
    };
  });

  // 16. Vorhandene Treffer, fehlende Werte, identische Zeilen bei vorhandenen Treffern.
  await s.fallAsync('C16-16', 'C16-04 vorhandene Treffer und fehlende Werte: Treffer-Konflikte stoppen, identische Treffer und fehlende Felder bleiben eindeutig', async () => {
    const dateienAnwenden = await dateienAnwendenFn();
    const lusdKonflikt = await lusdKonfliktFn();
    if (typeof dateienAnwenden !== 'function' || typeof lusdKonflikt !== 'function') {
      return { ok: false, soll: 'Vorhandene Treffer und fehlende Werte prüfen', ist: { dateienAnwenden: typeof dateienAnwenden === 'function', lusdKonflikt: typeof lusdKonflikt === 'function' }, minimal: 'lusdKonflikt oder dateienAnwenden fehlt.' };
    }
    const bauen = () => {
      const d = beispielBasis();
      const v0 = pruefe(d, [{ Nachname: 'Exist', Vorname: 'Lea', Geburtsdatum: '05.06.2008', Klasse: '2FOS 25-1', Lusd: 'L-EXIST', Schulmail: 'lea.alt@osz-lus.de' }]);
      stammdatenAnwenden(d, v0, { aufnehmen: { 'k-fos': [0] } });
      const p = person(d, 'Lea', 'Exist');
      const spur = spurFuer(d, p.id);
      return { d, p, spur };
    };
    const faelle: any[] = [];
    let alle = true;
    // a) Zwei vorhandene Treffer mit unterschiedlicher Mail (und mit fehlender vs gefüllter Mail) stoppen.
    for (const variante of ['mail', 'fehlt'] as const) {
      for (const order of [['A', 'B'], ['B', 'A']] as const) {
        const w = bauen();
        const aMail = variante === 'mail' ? 'lea.neu1@osz-lus.de' : '';
        const bMail = variante === 'mail' ? 'lea.neu2@osz-lus.de' : 'lea.neu@osz-lus.de';
        const vA = pruefe(w.d, [{ Nachname: 'Exist', Vorname: 'Lea', Geburtsdatum: '05.06.2008', Klasse: '2FOS 25-1', Lusd: 'L-EXIST', Schulmail: aMail }]);
        const vB = pruefe(w.d, [{ Nachname: 'Exist', Vorname: 'Lea', Geburtsdatum: '05.06.2008', Klasse: '2FOS 25-1', Lusd: 'L-EXIST', Schulmail: bMail }]);
        const kv = lusdKonflikt(order.map((id) => ({ v: id === 'A' ? vA : vB, opt: { aufnehmen: {} } })));
        const vor = zustand(w.d);
        const r = dateienAnwenden(w.d, order.map((id) => ({ v: id === 'A' ? vA : vB, opt: { aufnehmen: {} } })));
        const p = person(w.d, 'Lea', 'Exist');
        const ok = vA.treffer.length === 1 && vB.treffer.length === 1 && !!kv && kv.a.lusd === 'L-EXIST' && kv.b.lusd === 'L-EXIST' &&
          kv.a.mail !== kv.b.mail && r === undefined && zustand(w.d) === vor && p.mailDienst === 'lea.alt@osz-lus.de' &&
          spurOk(w.d, w.p.id, w.spur) && personen(w.d, 'Lea', 'Exist').length === 1;
        if (!ok) alle = false;
        faelle.push({ teil: 'treffer-' + variante, reihenfolge: order.join('>'), treffer: [vA.treffer.length, vB.treffer.length], konflikt: kv ? { aMail: kv.a.mail, bMail: kv.b.mail } : null, ergebnis: r === undefined ? 'undefined (Abbruch)' : kuerze(r, 160), mailNach: p.mailDienst, spurOk: spurOk(w.d, w.p.id, w.spur), ok });
      }
    }
    // b) Zwei identische vorhandene Treffer: eine Person, beide Zuordnungen, Mail einmal aktualisiert.
    for (const order of [['A', 'B'], ['B', 'A']] as const) {
      const w = bauen();
      const row = { Nachname: 'Exist', Vorname: 'Lea', Geburtsdatum: '05.06.2008', Klasse: '2FOS 25-1', Lusd: 'L-EXIST', Schulmail: 'lea.neu@osz-lus.de' };
      const vA = pruefe(w.d, [row]); const vB = pruefe(w.d, [row]);
      const pakete = order.map((id) => ({ v: id === 'A' ? vA : vB, opt: { aufnehmen: {} } }));
      const kv = lusdKonflikt(pakete);
      const r = dateienAnwenden(w.d, pakete);
      const p = person(w.d, 'Lea', 'Exist');
      const summe = (r ?? []).reduce((acc: any, x: any) => ({ zugeordnet: acc.zugeordnet + x.zugeordnet, mail: acc.mail + x.mail, neu: acc.neu + x.neu }), { zugeordnet: 0, mail: 0, neu: 0 });
      const ok = vA.treffer.length === 1 && vB.treffer.length === 1 && kv === undefined && Array.isArray(r) && r.length === 2 &&
        p.mailDienst === 'lea.neu@osz-lus.de' && summe.zugeordnet === 2 && summe.mail === 1 && summe.neu === 0 &&
        spurOk(w.d, w.p.id, w.spur) && personen(w.d, 'Lea', 'Exist').length === 1 &&
        bestand(w.d, 'k-fos').filter((x: string) => x === 'Lea Exist').length === 1;
      if (!ok) alle = false;
      faelle.push({ teil: 'treffer-identisch', reihenfolge: order.join('>'), konflikt: kv ?? null, ergebnisse: r ?? null, summe, mailNach: p.mailDienst, spurOk: spurOk(w.d, w.p.id, w.spur), ok });
    }
    // c) Identische neue Zeilen mit fehlenden Werten (kein Geburtstag, keine Mail, kein NTA) ergeben eine Person.
    {
      const d = beispielBasis();
      const row = { Nachname: 'Ohne', Vorname: 'Mia', Geburtsdatum: '', Klasse: '2FOS 25-1', Lusd: 'L-OHNE', Schulmail: '', Nachteilsausgleich: '' };
      const vA = pruefe(d, [row]); const vB = pruefe(d, [row]);
      const wA = waehle(vA, { 'k-fos': [0] }); const wB = waehle(vB, { 'k-fos': [0] });
      const kv = lusdKonflikt([wA, wB]);
      const r = dateienAnwenden(d, [wA, wB]);
      const p = person(d, 'Mia', 'Ohne');
      const summe = (r ?? []).reduce((acc: any, x: any) => ({ zugeordnet: acc.zugeordnet + x.zugeordnet, geburt: acc.geburt + x.geburt, mail: acc.mail + x.mail, neu: acc.neu + x.neu }), { zugeordnet: 0, geburt: 0, mail: 0, neu: 0 });
      const ok = kv === undefined && Array.isArray(r) && p && p.id === 'l-L-OHNE' && (p.geburt ?? '') === '' &&
        (p.mailDienst ?? '') === '' && (p.nta ?? '') === '' && summe.neu === 1 && summe.geburt === 0 && summe.mail === 0 &&
        bestand(d, 'k-fos').filter((x: string) => x === 'Mia Ohne').length === 1;
      if (!ok) alle = false;
      faelle.push({ teil: 'fehlende-werte-identisch', konflikt: kv ?? null, ergebnisse: r ?? null, summe, person: p ? { id: p.id, geburt: p.geburt ?? null, mail: p.mailDienst ?? null, nta: p.nta ?? null } : null, bestandFos: bestand(d, 'k-fos'), ok });
    }
    return {
      ok: alle,
      soll: 'Vorhandene Treffer und fehlende Werte: Zwei vorhandene Treffer mit unterschiedlicher Mail oder fehlend vs gefüllter Mail stoppen vor jeder Änderung (Note/Notiz/Mail bleiben). Zwei identische vorhandene Treffer ergeben zwei Zuordnungen, eine Mail-Aktualisierung, eine Person. Zwei identische neue Zeilen ohne Geburtstag/Mail/NTA ergeben eine Person und einen Kurseintrag.',
      ist: { faelle, alle },
      auswirkung: alle ? undefined : 'Treffer-Konflikt wird nicht erkannt oder identische/fehlende Zeilen erzeugen Doppelperson bzw. falsche Zähler.',
      minimal: 'Bestehende Lea Exist L-EXIST; zwei Treffer mit Mail alt/neu bzw. fehlt/neu; identische Treffer Mail neu; Mia Ohne L-OHNE ohne Geburtstag/Mail/NTA doppelt.'
    };
  });

  // 17. Mehrere Kurse, drei Dateien, nicht ausgewählte Zeilen.
  await s.fallAsync('C16-17', 'C16-04 mehrere Kurse, drei Dateien und nicht ausgewählte Zeilen: Konflikt stoppt, Abwahl wendet gewählte Quelle in beiden Kursen an', async () => {
    const dateienAnwenden = await dateienAnwendenFn();
    const lusdKonflikt = await lusdKonfliktFn();
    if (typeof dateienAnwenden !== 'function' || typeof lusdKonflikt !== 'function') {
      return { ok: false, soll: 'Mehrere Kurse, drei Dateien und nicht ausgewählte Zeilen prüfen', ist: { dateienAnwenden: typeof dateienAnwenden === 'function', lusdKonflikt: typeof lusdKonflikt === 'function' }, minimal: 'lusdKonflikt oder dateienAnwenden fehlt.' };
    }
    const perms = [['A', 'B', 'C'], ['A', 'C', 'B'], ['B', 'A', 'C'], ['B', 'C', 'A'], ['C', 'A', 'B'], ['C', 'B', 'A']];
    const konfliktFaelle: any[] = [];
    let alle = true;
    for (const perm of perms) {
      const d = beispielBasis(); mitZweitemKurs(d);
      const zeileA = { Nachname: 'Mehr', Vorname: 'Lea', Geburtsdatum: '05.06.2008', Klasse: '2FOS 25-1', Lusd: 'L-MEHR', Schulmail: 'lea@osz-lus.de' };
      const zeileC = { ...zeileA, Schulmail: 'lea.c@osz-lus.de' };
      const vA = pruefe(d, [zeileA]); const vB = pruefe(d, [zeileA]); const vC = pruefe(d, [zeileC]);
      const wA = waehle(vA, { 'k-fos': [0], 'k-fos2': [0] });
      const wB = waehle(vB, { 'k-fos': [0], 'k-fos2': [0] });
      const wC = waehle(vC, { 'k-fos': [0], 'k-fos2': [0] });
      const pakete: any = { A: wA, B: wB, C: wC };
      const bestellt = perm.map((id) => pakete[id]);
      const kv = lusdKonflikt(bestellt);
      const vor = zustand(d);
      const r = dateienAnwenden(d, bestellt);
      const ok = vA.neu.length === 2 && vC.neu.length === 2 && !!kv && r === undefined && zustand(d) === vor &&
        personen(d, 'Lea', 'Mehr').length === 0 && bestand(d, 'k-fos').every((x: string) => !x.includes('Lea Mehr')) &&
        bestand(d, 'k-fos2').every((x: string) => !x.includes('Lea Mehr'));
      if (!ok) alle = false;
      konfliktFaelle.push({ reihenfolge: perm.join('>'), neuGruppen: [vA.neu.length, vC.neu.length], konflikt: kv ? { erste: kv.erste, zweite: kv.zweite, aMail: kv.a.mail, bMail: kv.b.mail } : null, ergebnis: r === undefined ? 'undefined (Abbruch)' : kuerze(r, 160), anzahl: personen(d, 'Lea', 'Mehr').length, bestandFos: bestand(d, 'k-fos'), bestandZweit: bestand(d, 'k-fos2'), ok });
    }
    // C abgewählt, A und B identisch ausgewählt: beide Kurse, eine Person.
    const deselektFaelle: any[] = [];
    for (const order of [['A', 'B', 'C'], ['B', 'A', 'C']]) {
      const d = beispielBasis(); mitZweitemKurs(d);
      const zeileA = { Nachname: 'Mehr', Vorname: 'Lea', Geburtsdatum: '05.06.2008', Klasse: '2FOS 25-1', Lusd: 'L-MEHR', Schulmail: 'lea@osz-lus.de' };
      const zeileC = { ...zeileA, Schulmail: 'lea.c@osz-lus.de' };
      const vA = pruefe(d, [zeileA]); const vB = pruefe(d, [zeileA]); const vC = pruefe(d, [zeileC]);
      const wA = waehle(vA, { 'k-fos': [0], 'k-fos2': [0] });
      const wB = waehle(vB, { 'k-fos': [0], 'k-fos2': [0] });
      const wC = { v: vC, opt: { aufnehmen: {} } };
      const pakete: any = { A: wA, B: wB, C: wC };
      const bestellt = order.map((id) => pakete[id]);
      const kv = lusdKonflikt(bestellt);
      const r = dateienAnwenden(d, bestellt);
      const p = personen(d, 'Lea', 'Mehr');
      const summe = (r ?? []).reduce((acc: any, x: any) => ({ neu: acc.neu + x.neu, geburt: acc.geburt + x.geburt, mail: acc.mail + x.mail }), { neu: 0, geburt: 0, mail: 0 });
      const rC = (r ?? [])[order.indexOf('C')];
      const ok = kv === undefined && Array.isArray(r) && p.length === 1 && p[0].id === 'l-L-MEHR' &&
        p[0].mailDienst === 'lea@osz-lus.de' && bestand(d, 'k-fos').filter((x: string) => x === 'Lea Mehr').length === 1 &&
        bestand(d, 'k-fos2').filter((x: string) => x === 'Lea Mehr').length === 1 &&
        summe.neu === 1 && summe.geburt === 1 && summe.mail === 1 && rC && rC.neu === 0 && rC.geburt === 0 && rC.mail === 0 && rC.zugeordnet === 0;
      if (!ok) alle = false;
      deselektFaelle.push({ reihenfolge: order.join('>'), lusdKonflikt: kv ?? null, ergebnisse: r ?? null, summe, anzahl: p.length, mail: p[0]?.mailDienst ?? null, bestandFos: bestand(d, 'k-fos'), bestandZweit: bestand(d, 'k-fos2'), ok });
    }
    // Drei identische Dateien, zwei Kurse.
    const dId = beispielBasis(); mitZweitemKurs(dId);
    const zeile = { Nachname: 'DreiK', Vorname: 'Lea', Geburtsdatum: '05.06.2008', Klasse: '2FOS 25-1', Lusd: 'L-DREIK', Schulmail: 'lea@osz-lus.de' };
    const pv = [pruefe(dId, [zeile]), pruefe(dId, [zeile]), pruefe(dId, [zeile])];
    const pw = pv.map((v) => waehle(v, { 'k-fos': [0], 'k-fos2': [0] }));
    const rId = dateienAnwenden(dId, pw);
    const pId = personen(dId, 'Lea', 'DreiK');
    const bestandIdFos = bestand(dId, 'k-fos'); const bestandIdZweit = bestand(dId, 'k-fos2');
    const idOk = Array.isArray(rId) && pId.length === 1 && pId[0].id === 'l-L-DREIK' &&
      bestandIdFos.filter((x: string) => x === 'Lea DreiK').length === 1 && bestandIdZweit.filter((x: string) => x === 'Lea DreiK').length === 1 &&
      rId.reduce((a: number, x: any) => a + x.neu, 0) === 1;
    if (!idOk) alle = false;
    return {
      ok: alle,
      soll: 'Mehrere Kurse (2FOS 25-1 in k-fos und k-fos2), drei Dateien und nicht ausgewählte Zeilen: Widerspruch zwischen A/B (identisch) und C (andere Mail) stoppt in allen sechs Reihenfolgen vor jeder Änderung. Nach Abwahl von C werden A und B identisch angewendet: eine Person l-L-MEHR, je ein Eintrag in beiden Kursen, Zähler neu=1, Geburtstag=1, Mail=1, C-Zähler 0. Drei identische Dateien in beiden Kursen ergeben eine Person und je einen Eintrag.',
      ist: { konfliktFaelle, deselektFaelle, dreiIdentisch: { ergebnisse: rId ?? null, anzahl: pId.length, bestandFos: bestandIdFos, bestandZweit: bestandIdZweit, ok: idOk }, alle },
      auswirkung: alle ? undefined : 'Mehrere Kurse/Drei Dateien/Auswahl führen zu Sperre, Teilimport, Doppelperson oder falschen Kurs-/Zählerwerten.',
      minimal: 'Zwei Kurse mit Klasse 2FOS 25-1; drei Lea-Dateien L-MEHR (A/B Mail lea@, C Mail lea.c@), alle beide Kurse gewählt; C abwählen.'
    };
  });

  // 18. Hinweis auf LUSD-Konflikt: sichtbare Unterschiede und Verständlichkeit (Quelltextprüfung, kein Browser).
  await s.fallAsync('C16-18', 'C16-18 Hinweis auf LUSD-Konflikt: Geburtsdatum, Mail und NTA werden erklärt, Geschlecht/Abgang/ID-Unterschiede nicht sichtbar', async () => {
    const lusdKonflikt = await lusdKonfliktFn();
    const dateienAnwenden = await dateienAnwendenFn();
    if (typeof lusdKonflikt !== 'function' || typeof dateienAnwenden !== 'function') return { ok: false, soll: 'Hinweis auf LUSD-Konflikt prüfen', ist: { lusdKonflikt: typeof lusdKonflikt === 'function', dateienAnwenden: typeof dateienAnwenden === 'function' }, minimal: 'lusdKonflikt fehlt.' };
    const d = beispielBasis();
    const vA = pruefe(d, [{ Nachname: 'Konflikt', Vorname: 'Kim', Geburtsdatum: '05.06.2008', Klasse: '2FOS 25-1', Lusd: 'L-K', Schulmail: 'kim@osz-lus.de', Geschlecht: 'w' }]);
    const vB = pruefe(d, [{ Nachname: 'Konflikt', Vorname: 'Kim', Geburtsdatum: '05.06.2008', Klasse: '2FOS 25-1', Lusd: 'L-K', Schulmail: 'kim@osz-lus.de', Geschlecht: 'm' }]);
    const wA = waehle(vA, { 'k-fos': [0] }); const wB = waehle(vB, { 'k-fos': [0] });
    const kv = lusdKonflikt([wA, wB]);
    const r = dateienAnwenden(d, [wA, wB]);
    const seite = readFileSync(resolve(import.meta.dirname, '../../../app/src/routes/mehr/webuntis/+page.svelte'), 'utf8');
    const start = seite.indexOf('Abweichende Angaben zur gleichen LUSD-Kennung');
    const ende = seite.indexOf('Wähle die unzutreffende Zeile', start);
    const block = start >= 0 && ende > start ? seite.slice(start, ende) : '';
    const zeigt = {
      dateinummern: /konflikt\.erste/.test(block) && /konflikt\.zweite/.test(block),
      nameKlasse: /person\.vorname/.test(block) && /person\.nachname/.test(block) && /person\.klasse/.test(block),
      geburt: /konflikt\.a\.geburt/.test(block) && /Geburtsdatum/.test(block) && /fehlt/.test(block),
      mail: /konflikt\.a\.mail/.test(block) && /Schulmail/.test(block),
      nta: /konflikt\.a\.nta/.test(block) && /Nachteilsausgleich/.test(block),
      geschlecht: /geschlecht/i.test(block),
      abgang: /abgang/i.test(block),
      untisId: /untisId|WebUntis-Nummer|WebUntis-ID/i.test(block),
      dreiDateien: /konflikt\.dritte|\bdateien\b.*forEach|alle Konflikte/i.test(block)
    };
    const anzeigeVollstaendig = zeigt.geschlecht && zeigt.abgang && zeigt.untisId;
    const ok = !kv || (kv.a.geschlecht !== kv.b.geschlecht && anzeigeVollstaendig);
    return {
      ok,
      soll: 'Der Konflikt-Hinweis muss verständlich sein und alle Unterschiede erkennbar machen: Dateinummern, Name/Klasse, Geburtsdatum (fehlt), Schulmail (fehlt), Nachteilsausgleich (angegeben/fehlt) und auch Abweichungen bei Geschlecht, Abgang oder WebUntis-Nummer, die lusdKonflikt als Konflikt wertet. Drei und mehr Dateien müssen mit allen Unterschieden sichtbar werden.',
      ist: {
        konflikt: kv ? { erste: kv.erste, zweite: kv.zweite, aGeschlecht: kv.a.geschlecht ?? null, bGeschlecht: kv.b.geschlecht ?? null, aMail: kv.a.mail, bMail: kv.b.mail } : null,
        ergebnis: r === undefined ? 'undefined (Abbruch)' : kuerze(r, 160),
        seite: { blockGefunden: !!block, zeigt, anzeigeVollstaendig, browserAbdeckung: 'separat realer Browserlauf (docs/qa/qa2c-tests/BROWSER-C16.md), dieser Test ist Quelltextprüfung' },
        positive: 'Text nennt Datei 1/2, Namen, Klasse, Geburtsdatum mit „fehlt“, Schulmail mit „fehlt“, Nachteilsausgleich „angegeben/fehlt“ und Handlungsanweisung; Übernehmen-Knopf ist bei !!konflikt deaktiviert.',
        luecke: 'lusdKonflikt wertet auch geschlecht, abgang und untisId als Unterschied; der Hinweis zeigt diese Felder nicht. Bei gleichem sichtbaren Namen/Klasse/Geburtstag/Mail/NTA sehen beide Zeilen gleich aus, der Grund der Sperre ist nicht erkennbar.'
      },
      auswirkung: 'Der Hinweis ist für Geburtstag/Mail/NTA verständlich, erklärt aber nicht alle Unterschiede; bei Geschlecht/Abgang/ID-Unterschied ist die Sperre für die Bedienperson nicht nachvollziehbar.',
      minimal: 'Zwei Dateien Kim Konflikt L-K, sonst identisch, nur Geschlecht w vs m; lusdKonflikt stoppt, Hinweis nennt Geschlecht nicht.'
    };
  });

  // 19. Mögliche unnötige Sperre bei gleicher Klasse in anderer Schreibweise (fachlich offen).
  await s.fallAsync('C16-19', 'C16-19 mögliche unnötige Sperre: gleiche Klasse in anderer Groß-/Kleinschreibung blockiert identische LUSD-Zeilen', async () => {
    const lusdKonflikt = await lusdKonfliktFn();
    const dateienAnwenden = await dateienAnwendenFn();
    if (typeof lusdKonflikt !== 'function' || typeof dateienAnwenden !== 'function') return { ok: false, soll: 'Mögliche unnötige Sperre prüfen', ist: { lusdKonflikt: typeof lusdKonflikt === 'function' }, minimal: 'lusdKonflikt fehlt.' };
    const d = beispielBasis();
    const vA = pruefe(d, [{ Nachname: 'Schreib', Vorname: 'Lea', Geburtsdatum: '05.06.2008', Klasse: '2FOS 25-1', Lusd: 'L-SCHR', Schulmail: 'lea@osz-lus.de' }]);
    const vB = pruefe(d, [{ Nachname: 'Schreib', Vorname: 'Lea', Geburtsdatum: '05.06.2008', Klasse: '2fos 25-1', Lusd: 'L-SCHR', Schulmail: 'lea@osz-lus.de' }]);
    const wA = waehle(vA, { 'k-fos': [0] }); const wB = waehle(vB, { 'k-fos': [0] });
    const kv = lusdKonflikt([wA, wB]);
    const vor = zustand(d);
    const r = dateienAnwenden(d, [wA, wB]);
    const gesperrt = !!kv && r === undefined && zustand(d) === vor;
    return {
      status: gesperrt ? 'fachlich offen' : 'bestanden',
      soll: 'Prüfen, ob gleiche Klasse in anderer Schreibweise (2FOS 25-1 vs 2fos 25-1) bei sonst identischer Person und LUSD-Kennung unnötig gesperrt wird. klasseGleich behandelt beide Schreibweisen als dieselbe Klasse; lusdKonflikt vergleicht den String strikt.',
      ist: { vorschauKlassen: [vA.neu[0]?.zeilen[0]?.klasse ?? null, vB.neu[0]?.zeilen[0]?.klasse ?? null], konflikt: kv ? { erste: kv.erste, zweite: kv.zweite, aKlasse: kv.a.klasse, bKlasse: kv.b.klasse } : null, ergebnis: r === undefined ? 'undefined (Sperre)' : kuerze(r, 160), gesperrt, personen: personen(d, 'Lea', 'Schreib').length },
      auswirkung: gesperrt ? 'Mögliche unnötige Sperre: Beide Zeilen würden dieselbe Klasse und dieselbe Person treffen; nur die Schreibweise der Klasse unterscheidet sich, L.E.O. behandelt Klassen aber gleich. Vom Nutzer abwählbar, fachlich zu klären.' : undefined,
      minimal: 'Zwei Lea Schreib L-SCHR, Klasse 2FOS 25-1 vs 2fos 25-1, sonst identisch.'
    };
  });

  // 20. Drei Dateien mit drei verschiedenen Werten: Hinweis zeigt nur das erste Paar.
  await s.fallAsync('C16-20', 'C16-20 drei widersprüchliche Dateien: lusdKonflikt liefert nur das erste Paar, dritte Abweichung bleibt im Hinweis unsichtbar', async () => {
    const lusdKonflikt = await lusdKonfliktFn();
    if (typeof lusdKonflikt !== 'function') return { ok: false, soll: 'Hinweis bei drei widersprüchlichen Dateien prüfen', ist: { lusdKonflikt: false }, minimal: 'lusdKonflikt fehlt.' };
    const d = beispielBasis();
    const mails = ['lea.a@osz-lus.de', 'lea.b@osz-lus.de', 'lea.c@osz-lus.de'];
    const dateien = mails.map((mail) => {
      const v = pruefe(d, [{ Nachname: 'DreiW', Vorname: 'Lea', Geburtsdatum: '05.06.2008', Klasse: '2FOS 25-1', Lusd: 'L-3W', Schulmail: mail }]);
      return waehle(v, { 'k-fos': [0] });
    });
    const kv = lusdKonflikt(dateien);
    const ersteAlle = mails.map((m, i) => ({ datei: i + 1, mail: m }));
    const sichtbar = kv ? [kv.erste + 1, kv.zweite + 1] : [];
    return {
      status: kv && sichtbar.length < mails.length ? 'fachlich offen' : 'bestanden',
      soll: 'Bei drei Dateien mit derselben LUSD-Kennung und drei verschiedenen Schulmails muss der Hinweis alle drei Unterschiede erkennbar machen (oder klar auf weitere Konflikte hinweisen), nicht nur Datei 1 und Datei 2.',
      ist: { erwarteteDateien: ersteAlle, konflikt: kv ? { erste: kv.erste, zweite: kv.zweite, aMail: kv.a.mail, bMail: kv.b.mail } : null, sichtbareDateienImHinweis: sichtbar, dritteMail: mails[2], dritteSichtbar: sichtbar.includes(3), hinweis: 'Die Seite gibt nur [konflikt.a, konflikt.b] aus; nach Abwahl einer Datei erscheint das nächste Paar erst durch Neuberechnung. Alle drei Unterschiede sind nicht gleichzeitig sichtbar.' },
      auswirkung: 'Bei mehr als zwei widersprüchlichen Dateien zeigt der Hinweis zunächst nur zwei Dateien; die dritte Abweichung wird erst nach Abwahl sichtbar. Verständlichkeit eingeschränkt, fachlich/UX zu klären.',
      minimal: 'Drei Lea DreiW L-3W, Mails lea.a@/lea.b@/lea.c@; lusdKonflikt liefert nur Datei 1 und 2.'
    };
  });
}
