// QA 2G: unabhängige Variantenprüfung mit zwei tatsächlich verschiedenen, reproduzierbaren Seeds.
// Die Sollwerte sind aus den Variantenparametern abgeleitet und nicht mit Produktfunktionen berechnet.
import { createHash } from 'node:crypto';
import { stammdatenPruefen, dateienAnwenden, bestaetigen, lusdKonflikt, stammdatenAnwenden } from '../../../app/src/lib/stammdaten.ts';

export type Variante = {
  seed: number;
  lusd: string;
  untisId: number;
  vorname: string;
  nachname: string;
  klasse: string;
  geburt: string;
  mailA: string;
  mailB: string;
  geschlechtA: string;
  geschlechtB: string;
  kursAnzahl: 2 | 3;
  reihenfolge: ('lusd' | 'id' | 'ohne')[];
  fehlendesFeld: 'Geschlecht' | 'Schulmail';
};

const NAMEN = ['Quinn', 'Quirin', 'Quilla', 'Quentin', 'Quirina', 'Quinto', 'Quelle', 'Quanta', 'Quill', 'Quirine'];
const NACHNAMEN = ['Quelle', 'Quader', 'Quarz', 'Quart', 'Quinte', 'Quote', 'Quelle2', 'Quartett', 'Qualm', 'Quader2'];

export function variante(seed: number): Variante {
  const n = Math.abs(Math.trunc(seed));
  const endung = String(n % 100);
  const gebTag = String(1 + (n % 20)).padStart(2, '0');
  const gebMonat = String(1 + (n % 9)).padStart(2, '0');
  const gebJahr = 2007 + (n % 2);
  const kursAnzahl: 2 | 3 = n % 2 === 0 ? 2 : 3;
  const reihenfolge = [
    ['lusd', 'id', 'ohne'], ['lusd', 'ohne', 'id'], ['id', 'lusd', 'ohne'],
    ['id', 'ohne', 'lusd'], ['ohne', 'lusd', 'id'], ['ohne', 'id', 'lusd']
  ][n % 6] as Variante['reihenfolge'];
  return {
    seed: n,
    lusd: `L-2G-${endung}`,
    untisId: 7000 + (n % 10000),
    vorname: NAMEN[n % NAMEN.length],
    nachname: NACHNAMEN[(n + 3) % NACHNAMEN.length],
    klasse: 'KBM 26-1',
    geburt: `${gebJahr}-${gebMonat}-${gebTag}`,
    mailA: `q${endung}.a@osz-lus.de`,
    mailB: `q${endung}.b@osz-lus.de`,
    geschlechtA: n % 2 === 0 ? 'w' : 'm',
    geschlechtB: n % 2 === 0 ? 'm' : 'w',
    kursAnzahl,
    reihenfolge,
    fehlendesFeld: n % 2 === 0 ? 'Geschlecht' : 'Schulmail'
  };
}

export function kursIds(v: Variante): string[] {
  return ['k-eng', 'k-mat', 'k-manuell'].slice(0, v.kursAnzahl);
}

export function eingabenOhneSeed(seed: number): any {
  const v = variante(seed);
  const basis = { lusd: v.lusd, untisId: v.untisId, vorname: v.vorname, nachname: v.nachname, klasse: v.klasse, geburt: v.geburt, mailA: v.mailA, mailB: v.mailB, geschlechtA: v.geschlechtA, geschlechtB: v.geschlechtB, kursAnzahl: v.kursAnzahl, reihenfolge: v.reihenfolge, fehlendesFeld: v.fehlendesFeld };
  const lusdRow: Record<string, string> = { Nachname: v.nachname, Vorname: v.vorname, Geburtsdatum: datumDe(v.geburt), Klasse: v.klasse, Lusd: v.lusd, Schulmail: v.mailA, Geschlecht: v.geschlechtA };
  const idRow: Record<string, string> = { id: String(v.untisId), Nachname: v.nachname, Vorname: v.vorname, Geburtsdatum: datumDe(v.geburt), Klasse: v.klasse, Schulmail: v.mailA, Geschlecht: v.geschlechtA };
  const ohneRow: Record<string, string> = { Nachname: v.nachname, Vorname: v.vorname, Geburtsdatum: datumDe(v.geburt), Klasse: v.klasse, Schulmail: v.mailA, Geschlecht: v.geschlechtA };
  delete ohneRow[v.fehlendesFeld];
  return { kursIds: kursIds(v), reihenfolge: v.reihenfolge, dateien: { lusd: lusdRow, id: idRow, ohne: ohneRow } };
}

export function pruefsummeEingaben(seed: number): string {
  return createHash('sha256').update(JSON.stringify(eingabenOhneSeed(seed))).digest('hex');
}

function datumDe(iso: string): string {
  const [j, m, t] = iso.split('-');
  return `${t}.${m}.${j}`;
}
function welt(kursAnzahl: number): any {
  const kursBasis = [
    { id: 'k-eng', name: 'KBM 26-1 Englisch', fach: 'Englisch', untis: { klasseId: 61, fachId: 10 } },
    { id: 'k-mat', name: 'KBM 26-1 Mathematik', fach: 'Mathematik', untis: { klasseId: 61, fachId: 11 } },
    { id: 'k-manuell', name: 'KBM 26-1 Projekt', fach: 'Projekt' }
  ].slice(0, kursAnzahl);
  return {
    version: 1, schueler: [],
    kurse: kursBasis.map((k) => ({ ...k, klasse: 'KBM 26-1', raum: '', schueler: [], leistungen: [], zellen: {}, endnoten: {}, stundenGehalten: 0, lernstoff: {}, uebergang: null, sitzplan: { spalten: 2, reihen: 1, tische: [true, true], belegung: {} } })),
    mitarbeit: [], fehlzeiten: [], verspaetungen: [], notizen: [], nachschreiben: [], termine: [], stundenplan: [], einstellungen: {}
  };
}
function vorschau(d: any, row: Record<string, string>) {
  const kopf = Object.keys(row);
  const text = [kopf.join(';'), kopf.map((k) => row[k] ?? '').join(';')].join('\n');
  return stammdatenPruefen(d, text, undefined, '2026-11-13');
}
function vorschauMehr(d: any, rows: Record<string, string>[]) {
  const kopf = Object.keys(rows[0] ?? {});
  const text = [kopf.join(';'), ...rows.map((row) => kopf.map((k) => row[k] ?? '').join(';'))].join('\n');
  return stammdatenPruefen(d, text, undefined, '2026-11-13');
}
function auswahl(v: any, ids: string[]) {
  return { v, opt: { aufnehmen: Object.fromEntries(v.neu.filter((g: any) => ids.includes(g.kursId)).map((g: any) => [g.kursId, g.zeilen.map((_: any, i: number) => i)])) } };
}
function permutiere<T>(arr: T[]): T[][] {
  if (arr.length <= 1) return [arr];
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i++) {
    const rest = [...arr.slice(0, i), ...arr.slice(i + 1)];
    for (const p of permutiere(rest)) out.push([arr[i], ...p]);
  }
  return out;
}
const clone = (x: any) => JSON.parse(JSON.stringify(x));

export type VariantenErgebnis = { id: string; titel: string; soll: string; ist: any; status: 'bestanden' | 'Fehler'; checksum?: string };

export function laufeVarianten(seed: number): { ergebnisse: VariantenErgebnis[]; checksummen: Record<string, string>; beispiele: any } {
  const ergebnisse: VariantenErgebnis[] = [];
  const v = variante(seed);
  const ids = kursIds(v);
  const basis = eingabenOhneSeed(seed);
  const checksummen = { [String(seed)]: pruefsummeEingaben(seed) };
  const beispiele = {
    [String(seed)]: {
      ersteDatei: basis.dateien[v.reihenfolge[0]],
      kennungen: { lusd: v.lusd, untisId: v.untisId },
      kursAnzahl: v.kursAnzahl,
      reihenfolge: v.reihenfolge,
      fehlendesFeld: v.fehlendesFeld
    }
  };
  const fall = (id: string, titel: string, soll: string, fn: () => { ok: boolean; ist: any; checksum?: string }) => {
    try {
      const r = fn();
      ergebnisse.push({ id, titel, soll, ist: r.ist, status: r.ok ? 'bestanden' : 'Fehler', ...(r.checksum ? { checksum: r.checksum } : {}) });
    } catch (e) {
      ergebnisse.push({ id, titel, soll, ist: { ausnahme: e instanceof Error ? `${e.name}: ${e.message}` : String(e) }, status: 'Fehler' });
    }
  };

  // Reproduzierbarkeit und Unterschiede der Seeds (ohne Seed-Metadaten in der Prüfsumme).
  fall('V-SEED-01', 'Zwei Seeds erzeugen unterschiedliche, reproduzierbare Eingaben; Prüfsummen ohne Seed-Metadaten', 'Gleicher Seed ergibt identische Eingaben und Prüfsumme; 20261216 und 20261217 unterscheiden sich in Kennungen, Reihenfolge, Kursanzahl und fehlendem Feld; Beispiele und Prüfsummen werden gezeigt', () => {
    const s1 = 20261216, s2 = 20261217;
    const p1 = pruefsummeEingaben(s1), p2 = pruefsummeEingaben(s2);
    const doppelt = pruefsummeEingaben(s1) === p1 && JSON.stringify(variante(s1)) === JSON.stringify(variante(s1));
    const a = variante(s1), b = variante(s2);
    const unterschiede = {
      lusd: a.lusd !== b.lusd,
      untisId: a.untisId !== b.untisId,
      reihenfolge: JSON.stringify(a.reihenfolge) !== JSON.stringify(b.reihenfolge),
      kursAnzahl: a.kursAnzahl !== b.kursAnzahl,
      fehlendesFeld: a.fehlendesFeld !== b.fehlendesFeld
    };
    const beispieleZwei = {
      [String(s1)]: { ersteDatei: eingabenOhneSeed(s1).dateien[a.reihenfolge[0]], kursAnzahl: a.kursAnzahl, reihenfolge: a.reihenfolge, fehlendesFeld: a.fehlendesFeld },
      [String(s2)]: { ersteDatei: eingabenOhneSeed(s2).dateien[b.reihenfolge[0]], kursAnzahl: b.kursAnzahl, reihenfolge: b.reihenfolge, fehlendesFeld: b.fehlendesFeld }
    };
    const ok = doppelt && p1 !== p2 && Object.values(unterschiede).every(Boolean);
    return { ok, ist: { gleicherSeedGleich: doppelt, pruefsummen: { [String(s1)]: p1, [String(s2)]: p2 }, unterschiede, beispiele: beispieleZwei }, checksum: p1 };
  });

  // G1: drei Dateien in allen sechs Reihenfolgen.
  fall('V-G1-01', 'Varianten-G1: drei Dateien mit LUSD, WebUntis-ID und ohne Kennung in allen sechs Reihenfolgen', `Genau eine Person mit lokaler ID l-${v.lusd}, LUSD ${v.lusd}, WebUntis-ID ${v.untisId}, ${v.vorname} ${v.nachname}, Mail ${v.mailA}, allen ${ids.length} gewählten Kursen; alle Reihenfolgen und Neuladen gleich`, () => {
    const d0 = welt(v.kursAnzahl);
    const vors: Record<string, any> = {};
    for (const typ of ['lusd', 'id', 'ohne'] as const) vors[typ] = vorschau(d0, basis.dateien[typ]);
    const ergebnisseLaeufe: any[] = [];
    let alleOk = true;
    for (const perm of permutiere([...v.reihenfolge])) {
      const d = welt(v.kursAnzahl);
      const auswahlen = perm.map((typ) => auswahl(vors[typ], ids));
      const r = dateienAnwenden(d, auswahlen);
      const personen = d.schueler.filter((s: any) => s.vorname === v.vorname && s.nachname === v.nachname);
      const lauf = {
        reihenfolge: perm,
        ok: Array.isArray(r) && personen.length === 1 && personen[0].id === `l-${v.lusd}` && personen[0].lusd === v.lusd && personen[0].untisId === v.untisId && personen[0].mailDienst === v.mailA && JSON.stringify([...d.kurse.filter((k: any) => k.schueler.includes(personen[0].id)).map((k: any) => k.id)].sort()) === JSON.stringify([...ids].sort())
      };
      const nachReload = clone(d);
      const v2 = { lusd: vorschau(nachReload, basis.dateien.lusd), id: vorschau(nachReload, basis.dateien.id), ohne: vorschau(nachReload, basis.dateien.ohne) };
      const r2 = dateienAnwenden(nachReload, perm.map((typ) => auswahl(v2[typ], ids)));
      const personen2 = nachReload.schueler.filter((s: any) => s.vorname === v.vorname && s.nachname === v.nachname);
      const reloadOk = Array.isArray(r2) && personen2.length === 1 && personen2[0].id === `l-${v.lusd}` && personen2[0].lusd === v.lusd && personen2[0].untisId === v.untisId;
      lauf.ok = lauf.ok && reloadOk;
      if (!lauf.ok) alleOk = false;
      ergebnisseLaeufe.push({ ...lauf, reloadOk });
    }
    const gleich = new Set(ergebnisseLaeufe.map((x) => JSON.stringify({ ok: x.ok, reloadOk: x.reloadOk }))).size === 1;
    return { ok: alleOk && gleich, ist: { kursIds: ids, reihenfolge: v.reihenfolge, laeufe: ergebnisseLaeufe } };
  });

  // G4: widersprüchliche Angaben und Gegenproben.
  fall('V-G4-01', 'Varianten-G4: widersprüchliche Quinn-Quelle, ausdrücklich nein, identische und ergänzende Daten', 'Widersprüche bei Mail, Geschlecht und Nachteilsausgleich stoppen in beiden Reihenfolgen; ausdrücklich nein gegen ja widerspricht; fehlend gegen nein und ergänzende Angaben sind erlaubt', () => {
    const d = welt(v.kursAnzahl);
    const aRow: Record<string, string> = { Nachname: v.nachname, Vorname: v.vorname, Geburtsdatum: datumDe(v.geburt), Klasse: v.klasse, Lusd: v.lusd, Schulmail: v.mailA, Geschlecht: v.geschlechtA, Nachteilsausgleich: 'ja' };
    const bRow: Record<string, string> = { id: String(v.untisId), Nachname: v.nachname, Vorname: v.vorname, Geburtsdatum: datumDe(v.geburt), Klasse: v.klasse, Schulmail: v.mailB, Geschlecht: v.geschlechtB, Nachteilsausgleich: 'nein' };
    const a = vorschau(d, aRow), b = vorschau(d, bRow);
    const datenAB = [auswahl(a, ids), auswahl(b, ids)];
    const kvAB: any = lusdKonflikt(datenAB);
    const vor = JSON.stringify(d);
    const rAB = dateienAnwenden(d, datenAB);
    const datenBA = [auswahl(b, ids), auswahl(a, ids)];
    const kvBA: any = lusdKonflikt(datenBA);
    const unveraendert = JSON.stringify(d) === vor;
    const konfliktOk = !!kvAB && ['mail', 'geschlecht', 'nta'].every((f) => (kvAB.felder ?? []).includes(f)) && kvAB.alle.length === 2 && kvAB.dateien.length === 2 && rAB === undefined && !!kvBA && unveraendert;
    // Gegenprobe ergänzend: A2 hat LUSD + Mail, B2 hat ID + NTA und fehlendes Feld der Variante.
    const name2 = `${v.vorname} Erg`;
    const a2Row: Record<string, string> = { Nachname: v.nachname, Vorname: name2, Geburtsdatum: datumDe(v.geburt), Klasse: v.klasse, Lusd: v.lusd, Schulmail: v.mailA, Geschlecht: v.geschlechtA };
    const b2Row: Record<string, string> = { id: String(v.untisId), Nachname: v.nachname, Vorname: name2, Geburtsdatum: datumDe(v.geburt), Klasse: v.klasse, Nachteilsausgleich: 'ja' };
    if (v.fehlendesFeld !== 'Schulmail') delete a2Row[v.fehlendesFeld];
    else b2Row['Schulmail'] = '';
    const a2 = vorschau(d, a2Row), b2 = vorschau(d, b2Row);
    const d2 = welt(v.kursAnzahl);
    const kv2: any = lusdKonflikt([auswahl(a2, ids), auswahl(b2, ids)]);
    const r2 = dateienAnwenden(d2, [auswahl(a2, ids), auswahl(b2, ids)]);
    const p2 = d2.schueler.find((s: any) => s.vorname === name2);
    const ergOk = !kv2 && Array.isArray(r2) && !!p2 && p2.lusd === v.lusd && p2.untisId === v.untisId && p2.mailDienst === v.mailA && p2.nta === 'Nachteilsausgleich (laut WebUntis)';
    // Ausdrücklich nein gegen ja widerspricht; fehlend gegen ja nicht.
    const d3 = welt(v.kursAnzahl);
    const neinRow: Record<string, string> = { Nachname: v.nachname, Vorname: `${v.vorname} Nein`, Geburtsdatum: datumDe(v.geburt), Klasse: v.klasse, Lusd: `${v.lusd}-N`, Nachteilsausgleich: 'nein' };
    const jaRow: Record<string, string> = { id: String(v.untisId), Nachname: v.nachname, Vorname: `${v.vorname} Nein`, Geburtsdatum: datumDe(v.geburt), Klasse: v.klasse, Nachteilsausgleich: 'ja' };
    const kvNein: any = lusdKonflikt([auswahl(vorschau(d3, neinRow), ids), auswahl(vorschau(d3, jaRow), ids)]);
    const fehltRow: Record<string, string> = { Nachname: v.nachname, Vorname: `${v.vorname} Erlaubt`, Geburtsdatum: datumDe(v.geburt), Klasse: v.klasse, Lusd: `${v.lusd}-E`, Schulmail: '' };
    const jaErlaubt: Record<string, string> = { id: String(v.untisId), Nachname: v.nachname, Vorname: `${v.vorname} Erlaubt`, Geburtsdatum: datumDe(v.geburt), Klasse: v.klasse, Nachteilsausgleich: 'ja' };
    const kvErlaubt: any = lusdKonflikt([auswahl(vorschau(d3, fehltRow), ids), auswahl(vorschau(d3, jaErlaubt), ids)]);
    return { ok: konfliktOk && ergOk && !!kvNein && (kvNein.felder ?? []).includes('nta') && !kvErlaubt, ist: { widerspruch: { felder: kvAB?.felder, alle: kvAB?.alle?.length, dateien: kvAB?.dateien?.length, rAB: rAB === undefined ? 'undefined' : rAB, unveraendert, gegenrichtung: !!kvBA }, ergaenzend: { konflikt: !!kv2, ergebnis: r2 === undefined ? 'undefined' : r2, person: p2 ? { id: p2.id, lusd: p2.lusd, untisId: p2.untisId, mail: p2.mailDienst, nta: p2.nta } : null, fehlendesFeld: v.fehlendesFeld }, neinGegenJa: kvNein?.felder, neinGegenFehlt: kvErlaubt ?? null } };
  });

  // G2: wiederholte Neuanlage mit freier WebUntis-ID und getrennt freiem LUSD.
  fall('V-G2-01', 'Varianten-G2: freie WebUntis-ID und getrennt freier LUSD werden gebunden', `Nach anderePerson mit freier WebUntis-ID ${v.untisId} dreimal importieren und neu laden: genau zwei Personen, ID gebunden, kein Bestand kopiert. Getrennt: freier LUSD ${v.lusd}-F legt bei einer bestehenden Person mit anderem LUSD ${v.lusd}-ALT eine zweite Person an, die beim Wiederholen über den Code erkannt wird`, () => {
    const d = welt(v.kursAnzahl);
    d.schueler.push({ id: 'p-alt', untisId: 5101, vorname: v.vorname, nachname: v.nachname, geburt: v.geburt, geschlecht: 'w', mailDienst: '', klasse: v.klasse, klasseSicher: true, nta: 'Bestand' });
    d.kurse[0].schueler.push('p-alt');
    const row: Record<string, string> = { id: String(v.untisId), Nachname: v.nachname, Vorname: v.vorname, Geburtsdatum: datumDe(v.geburt), Klasse: v.klasse };
    let stand = d;
    let ok = true; const laeufe: any[] = [];
    for (let runde = 0; runde < 3; runde++) {
      const vv = vorschau(stand, row);
      if (runde === 0) {
        if (vv.konflikte !== 1) ok = false;
        bestaetigen(stand, vv, { entscheidung: 'anderePerson' } as any);
      } else {
        const res = stammdatenAnwenden(stand, vv, { aufnehmen: {} });
        if (res.neu !== 0 || vv.treffer.length !== 1 || vv.konflikte !== 0) ok = false;
      }
      const personen = stand.schueler.filter((s: any) => s.vorname === v.vorname && s.nachname === v.nachname);
      const neu = personen.find((s: any) => s.id !== 'p-alt');
      if (personen.length !== 2 || neu?.untisId !== v.untisId || neu?.nta) ok = false;
      laeufe.push({ runde: runde + 1, anzahl: personen.length, neu: neu ? { id: neu.id, untisId: neu.untisId ?? null, nta: neu.nta ?? '' } : null, konflikte: vv.konflikte, treffer: vv.treffer.length });
      stand = clone(stand);
    }
    // Getrennt: freier LUSD, bestehende Person hat einen anderen LUSD-Code.
    const dL = welt(v.kursAnzahl);
    dL.schueler.push({ id: 'p-lusd-alt', lusd: `${v.lusd}-ALT`, vorname: v.vorname, nachname: v.nachname, geburt: v.geburt, geschlecht: 'w', mailDienst: '', klasse: v.klasse, klasseSicher: true, nta: 'Bestand' });
    dL.kurse[0].schueler.push('p-lusd-alt');
    const rowL: Record<string, string> = { Nachname: v.nachname, Vorname: v.vorname, Geburtsdatum: datumDe(v.geburt), Klasse: v.klasse, Lusd: `${v.lusd}-F` };
    let standL = dL; const laeufeL: any[] = [];
    for (let runde = 0; runde < 3; runde++) {
      const vv = vorschau(standL, rowL);
      if (runde === 0) {
        if (!(vv.neu.length > 0 && vv.neu.every((g: any) => g.zeilen.length === 1))) ok = false;
        dateienAnwenden(standL, [auswahl(vv, ids)]);
      } else {
        const res = stammdatenAnwenden(standL, vv, { aufnehmen: {} });
        if (vv.treffer.length !== 1 || vv.konflikte !== 0) ok = false;
        void res;
      }
      const personen = standL.schueler.filter((s: any) => s.vorname === v.vorname && s.nachname === v.nachname);
      const neuL = personen.find((s: any) => s.lusd === `${v.lusd}-F`);
      if (personen.length !== 2 || !neuL) ok = false;
      laeufeL.push({ runde: runde + 1, anzahl: personen.length, neu: neuL ? { id: neuL.id, lusd: neuL.lusd } : null, treffer: vv.treffer.length, konflikte: vv.konflikte });
      standL = clone(standL);
    }
    return { ok, ist: { webUntisId: { laeufe, endAnzahl: stand.schueler.length, bestandAlt: stand.schueler.find((s: any) => s.id === 'p-alt')?.nta }, lusd: { laeufe: laeufeL, endAnzahl: standL.schueler.length } } };
  });

  // G5: Namenskorrektur nur bestätigt, Abbruch ändert nichts, Neuladen bleibt stabil.
  fall('V-G5-01', 'Varianten-G5: Namenskorrektur wird manueller Identitätskonflikt, nur bestätigte Felder ändern sich', `Alter Name ${v.vorname} ${v.nachname}, neuer Vorname ${v.vorname}-Neu: Abbruch und Automatik ändern weder Name noch Mail; Bestätigen nur Vorname ändert nur Vorname, Mail bleibt ${v.mailA}; nach Neuladen keine zweite Person`, () => {
    const d = welt(v.kursAnzahl);
    d.schueler.push({ id: 'p-name', lusd: v.lusd, untisId: v.untisId, vorname: v.vorname, nachname: v.nachname, geburt: v.geburt, geschlecht: 'w', mailDienst: v.mailA, nta: '', klasse: v.klasse, klasseSicher: true });
    const alterName = `${d.schueler[0].vorname} ${d.schueler[0].nachname}`;
    d.kurse[0].schueler.push('p-name');
    const neuVorname = `${v.vorname}-Neu`;
    const row: Record<string, string> = { Nachname: v.nachname, Vorname: neuVorname, Geburtsdatum: datumDe(v.geburt), Klasse: v.klasse, Lusd: v.lusd, Schulmail: v.mailB, Geschlecht: v.geschlechtB };
    const vv = vorschau(d, row);
    const vor = JSON.stringify(d);
    const auto = dateienAnwenden(d, [auswahl(vv, ids)]);
    const skip = bestaetigen(d, vv, { entscheidung: 'ueberspringen' } as any);
    const verworfen = bestaetigen(d, vv, { entscheidung: 'verwerfen' } as any);
    const unveraendert = JSON.stringify(d) === vor;
    const r = bestaetigen(d, vv, { entscheidung: 'bestaetigen', kandidat: 'p-name', felder: ['vorname'] } as any);
    const s = d.schueler.find((x: any) => x.id === 'p-name');
    const nachReload = clone(d);
    const vv2 = vorschau(nachReload, row);
    const s2 = nachReload.schueler.find((x: any) => x.id === 'p-name');
    const ok = vv.konflikte === 1 && vv.konfliktListe[0]?.grund === 'identitaet' && vv.konfliktListe[0]?.kandidaten.includes('p-name') && auto === undefined && unveraendert && skip.uebersprungen === 1 && verworfen.verworfen === true && r.bestaetigt === 1 && s?.vorname === neuVorname && s?.nachname === v.nachname && s?.mailDienst === v.mailA && vv2.konflikte === 0 && vv2.treffer.length === 1 && s2?.vorname === neuVorname && s2?.mailDienst === v.mailA && nachReload.schueler.length === 1;
    return { ok, ist: { alterName, neuVorname, konflikt: { anzahl: vv.konflikte, grund: vv.konfliktListe[0]?.grund, kandidaten: vv.konfliktListe[0]?.kandidaten }, auto: auto === undefined ? 'undefined' : auto, unveraendert, uebersprungen: skip.uebersprungen, verworfen: verworfen.verworfen, nachBestaetigung: { id: s?.id, name: `${s?.vorname} ${s?.nachname}`, mail: s?.mailDienst }, nachNeuladen: { anzahl: nachReload.schueler.length, name: `${s2?.vorname} ${s2?.nachname}`, mail: s2?.mailDienst, neueVorschau: { konflikte: vv2.konflikte, treffer: vv2.treffer.length } } } };
  });

  // G6: Konfliktliste je Quellzeile bei variabler Kursanzahl.
  fall('V-G6-01', 'Varianten-G6: drei Dateien mit je einer Zeile ergeben genau drei Hinweise, Abwahl und Kurszuweisungen erhalten', `Drei Dateien mit je ${v.kursAnzahl} Kursen: lusdKonflikt liefert genau drei Einträge, nach Abwahl einer Datei zwei; zwei Zeilen derselben Datei bleiben zwei; nicht widersprüchliche drei Dateien ergeben eine Person in allen ${ids.length} Kursen`, () => {
    const d = welt(v.kursAnzahl);
    const mails = [v.mailA, v.mailB, `q${seed % 100}.c@osz-lus.de`];
    const dateien = mails.map((mail, i) => auswahl(vorschau(d, { Nachname: v.nachname, Vorname: v.vorname, Geburtsdatum: datumDe(v.geburt), Klasse: v.klasse, Lusd: `${v.lusd}-W`, Schulmail: mail }), ids));
    const kv: any = lusdKonflikt(dateien);
    const ohneDritte = { ...dateien[2], opt: { aufnehmen: {} } };
    const kv2: any = lusdKonflikt([dateien[0], dateien[1], ohneDritte]);
    const vMehr = vorschauMehr(welt(v.kursAnzahl), [
      { Nachname: v.nachname, Vorname: v.vorname, Geburtsdatum: datumDe(v.geburt), Klasse: v.klasse, Lusd: `${v.lusd}-Z`, Schulmail: v.mailA },
      { Nachname: v.nachname, Vorname: v.vorname, Geburtsdatum: datumDe(v.geburt), Klasse: v.klasse, Lusd: `${v.lusd}-Z`, Schulmail: v.mailB }
    ]);
    const kv3: any = lusdKonflikt([auswahl(vMehr, ids)]);
    const dOk = welt(v.kursAnzahl);
    const rOk = dateienAnwenden(dOk, [1, 2, 3].map(() => auswahl(vorschau(dOk, { Nachname: v.nachname, Vorname: v.vorname, Geburtsdatum: datumDe(v.geburt), Klasse: v.klasse, Lusd: `${v.lusd}-OK`, Schulmail: v.mailA }), ids)));
    const personen = dOk.schueler.filter((s: any) => s.lusd === `${v.lusd}-OK`);
    const kurseOk = personen.length === 1 && ids.every((kid) => dOk.kurse.find((k: any) => k.id === kid).schueler.includes(personen[0].id));
    return { ok: kv?.alle?.length === 3 && kv?.dateien?.length === 3 && kv2?.alle?.length === 2 && kv3?.alle?.length === 2 && new Set(kv3.alle.map((e: any) => `${e.zeile.mail}|${e.zeileNr}`)).size === 2 && Array.isArray(rOk) && personen.length === 1 && kurseOk, ist: { drei: { alle: kv?.alle?.length, dateien: kv?.dateien?.length, mails: kv?.alle?.map((e: any) => e.zeile.mail) }, nachAbwahl: { alle: kv2?.alle?.length, dateien: kv2?.dateien?.length }, zweiZeilen: { alle: kv3?.alle?.length, eintraege: kv3?.alle?.map((e: any) => [e.datei, e.zeileNr, e.zeile.mail]) }, nichtWiderspruechlich: { personen: personen.length, kurse: ids, kurseOk } } };
  });

  // G3: veraltete Vorschau wird vollständig verworfen; frische Vorschau mit Kursangebot.
  fall('V-G3-01', 'Varianten-G3: veraltete Vorschau ändert nichts, frische Vorschau bietet bewusste Kursaufnahme', `Alte Vorschau für ${v.vorname} ${v.nachname} in ${ids.length} Kursen; nach zwischenzeitlicher Anlage als WebUntis-Person in ${ids.length - 1} Kursen liefert dateienAnwenden undefined und keinen Zustandsunterschied; frische Vorschau bietet den fehlenden manuellen Kurs an und nimmt ihn bewusst auf; Archivvariante bricht ebenfalls ohne Änderung ab`, () => {
    const d = welt(v.kursAnzahl);
    const row: Record<string, string> = { Nachname: v.nachname, Vorname: v.vorname, Geburtsdatum: datumDe(v.geburt), Klasse: v.klasse };
    const vAlt = vorschau(d, row);
    const pNeu = { id: `u${v.untisId}`, untisId: v.untisId, vorname: v.vorname, nachname: v.nachname, geburt: v.geburt, geschlecht: 'w', mailDienst: '', klasse: v.klasse, klasseSicher: true };
    d.schueler.push(pNeu);
    for (const kid of ids.slice(0, Math.max(0, ids.length - 1))) d.kurse.find((k: any) => k.id === kid).schueler.push(pNeu.id);
    const vor = JSON.stringify(d);
    const rAlt = dateienAnwenden(d, [auswahl(vAlt, ids)]);
    const rAltTeil = dateienAnwenden(d, [{ v: vAlt, opt: { aufnehmen: { [ids[ids.length - 1]]: [0] } } }]);
    const unveraendert = JSON.stringify(d) === vor;
    const vFrisch = vorschau(d, row);
    const angebote = (vFrisch.kursAngebote ?? []).map((a: any) => `${a.kursId}|${a.schuelerId}`);
    const ziel = `${ids[ids.length - 1]}|${pNeu.id}`;
    const rFrisch = dateienAnwenden(d, [{ v: vFrisch, opt: { aufnehmen: {}, kursAufnahme: [ziel] } }]);
    const imKurs = d.kurse.find((k: any) => k.id === ids[ids.length - 1]).schueler.includes(pNeu.id);
    const dArch = welt(v.kursAnzahl);
    const vAltArch = vorschau(dArch, { Nachname: `${v.nachname}-Arch`, Vorname: v.vorname, Geburtsdatum: datumDe(v.geburt), Klasse: v.klasse });
    dArch.kurse[0].archiviert = '2026-11-01';
    const vorArch = JSON.stringify(dArch);
    const rArch = dateienAnwenden(dArch, [auswahl(vAltArch, ids)]);
    const archOk = rArch === undefined && JSON.stringify(dArch) === vorArch;
    const ok = rAlt === undefined && rAltTeil === undefined && unveraendert && vFrisch.konflikte === 0 && vFrisch.treffer.length === 1 && vFrisch.neu.length === 0 && angebote.includes(ziel) && Array.isArray(rFrisch) && imKurs && archOk;
    return { ok, ist: { alteVorschau: rAlt === undefined ? 'undefined' : rAlt, alteTeilwahl: rAltTeil === undefined ? 'undefined' : rAltTeil, zustandUnveraendert: unveraendert, frischeVorschau: { konflikte: vFrisch.konflikte, treffer: vFrisch.treffer.length, neu: vFrisch.neu.length, angebote }, frischeAufnahme: { ergebnis: rFrisch === undefined ? 'undefined' : rFrisch, imKurs }, archivVariante: archOk ? 'abgebrochen' : rArch ?? 'unexpected' } };
  });

  return { ergebnisse, checksummen, beispiele };
}
