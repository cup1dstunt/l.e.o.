import { pruefeSchuelerId, zuordnungWiderspruch } from './schuelerids.ts';
// WebUntis-Übernahme: Zusammenführen mit den L.E.O.-Daten
import type { Daten, Kurs, Leistung, Schueler, Stunde, Verspaetung } from '../typen.ts';
import { quelleAbgleichen, type AbgleichZahlen } from '../kalender.ts';
import { alleSitzplaene, ausVorlage } from '../sitzplan.ts';
import { BEISPIEL_KURSE, istBeispielSchueler } from '../beispiel.ts';
import { schluessel } from '../ablage.ts';
import { kaSchluesselAngleichen } from '../bildungsgang.ts';
import { leitungMischen } from '../klassenleitung.ts';
import { profilAus, stammdatenEinlesen, tabelleLesen } from './bausteine.ts';
import { nameSchluessel } from '../namensnorm.ts';
import { type Paket, untisKey, pruefungenAlsTermine, tageZuordnen } from './abruf.ts';
import { identitaetsPlan, type IdentField, type IdentitaetsEntscheidung } from './identitaet.ts';

// ---------- Zusammenführen ----------

function neueLeistungen(id: string, von: string, bis: string): Leistung[] {
  const monate: string[] = [];
  const d = new Date(von.slice(0, 7) + '-01T12:00');
  while (d.toISOString().slice(0, 7) <= bis.slice(0, 7) && monate.length < 7) {
    monate.push(d.toISOString().slice(0, 7));
    d.setMonth(d.getMonth() + 1);
  }
  const monatsName = (m: string) => new Date(m + '-01T12:00').toLocaleDateString('de-DE', { month: 'short' }).replace('.', '');
  return [
    { id: `${id}-k1`, name: 'Klausur 1', art: 'Klausur', gruppe: 'klausuren', gewicht: 1 },
    { id: `${id}-k2`, name: 'Klausur 2', art: 'Klausur', gruppe: 'klausuren', gewicht: 1 },
    ...monate.map((m) => ({ id: `${id}-m${m}`, name: monatsName(m), art: 'Monatsnote', gruppe: 'mitarbeit' as const, gewicht: 1, monat: m }))
  ];
}

// Nur erfolgreiche Übernahmen zählen. Die lokale Sequenz gilt nicht über
// Geräte oder Neuladen hinweg und gehört daher nicht in die gespeicherten Daten.
const letzterErfolg = new WeakMap<Daten, number>();
export function istVeraltet(d: Daten, p: Paket): boolean {
  return p.sequenz !== undefined && p.sequenz < (letzterErfolg.get(d) ?? 0);
}
export const VERALTET = 'Ein neuerer WebUntis-Abgleich wurde bereits übernommen. Der bisherige Stand bleibt erhalten.';

/**
 * Der erste Vollabruf darf keinen Erfolg buchen, wenn weder Stundenplan noch Personen/Klassenliste da sind.
 * Ein technischer Fehler oder unbrauchbarer Erstabruf lässt sich nicht durch eine allgemeine Zustimmung freischalten.
 */
export function ersterAbrufFehlt(d: Daten, p: Paket): string | null {
  if (p.klassenbuchAb) return null;
  const bestand = !!d.einstellungen.untis?.vollAbgerufen;
  if (bestand) return null;
  const personenDa = p.schueler.length > 0 || p.stammdaten.length > 0;
  // Reine Stammdatenübernahme ohne Stundenplan und ohne Kurse ist kein Vollabruf.
  if (!Array.isArray(p.termine) && p.kurse.length === 0 && personenDa) return null;
  const planDa = p.kurse.length > 0 && (!Array.isArray(p.termine) || p.termine.length > 0);
  if (planDa && personenDa) return null;
  return 'Abgleich gestoppt. Der erste WebUntis-Abruf enthält keinen nutzbaren Stundenplan mit Personen und Klassenliste. Der bisherige Stand bleibt erhalten. Bitte unter Mehr › WebUntis erneut abgleichen.';
}

export interface Ergebnis {
  kurseNeu: number;
  wiedergefunden?: number; // Klassen, deren WebUntis-Schlüssel sich geändert hat (zusammengelegt oder getrennt, R6)
  kurse: number;
  schuelerNeu: number;
  schueler: number;
  fehlzeiten: number;
  offen: number;
  verspaetungen: number;
  stammdaten: number;
  geburtsdaten: number;
  ohneBericht: string[];
  pruefungen?: AbgleichZahlen; // Prüfungen im Kalender (V17)
  umgezogen?: number; // aus einer falschen Klasse genommen (Klasse laut Export passt nicht)
  aufgeraeumt?: number; // beim vollen Abgleich nicht mehr belegt und ohne eigene Einträge, aus der Klasse genommen
}

const klNorm = (x: string) => (x ?? '').toLowerCase().replace(/\s+/g, '');
/** Zusammengelegte Klassen zerlegen (Testrunde B7): Komma wie in WebUntis, auch „/“, „+“ und „&“.
 *  Fehlt beim zweiten Teil der Bildungsgang („GH 25-1/25-2“), wird er vom vorigen Teil übernommen. */
export function klassenTeile(klasse: string): string[] {
  const teile: string[] = [];
  for (const roh of (klasse ?? '').split(/[,/+&]/)) {
    const t = roh.trim();
    if (!t) continue;
    const vorne = teile.length ? teile[teile.length - 1].replace(/\S+$/, '') : '';
    teile.push(/^[\d-]+$/.test(t) && vorne.trim() ? `${vorne}${t}` : t);
  }
  return teile;
}
const klassenListe = (klasse: string) => klassenTeile(klasse).map(klNorm).filter(Boolean);

/** Alle Klassennamen der eigenen WebUntis-Klassen (für den Abgleich mit der Klasse aus dem Export). */
export const eigeneKlassen = (d: Daten, dazu: string[] = []) => new Set([...d.kurse.filter((k) => k.untis).map((k) => k.klasse), ...dazu].flatMap(klassenListe));

/**
 * Passt ein Schüler zu einer Klasse? Nein nur, wenn seine Klasse sicher bekannt ist (Export), es eine eigene Klasse
 * dieses Namens gibt und die Klasse nicht dazugehört. Schreibt der Export Klassen anders, wird nichts aussortiert.
 */
export function klassePasst(s: Schueler | undefined, kursKlasse: string, bekannt: Set<string>): boolean {
  if (!s?.klasseSicher || !s.klasse || !bekannt.has(klNorm(s.klasse))) return true;
  const kl = klassenListe(kursKlasse);
  return !kl.length || kl.includes(klNorm(s.klasse));
}

/** Liegt für alle Teile dieser Klasse ein eingelesener Export vor? Dann ist der Export die vollständige Liste. */
export function exportVollstaendig(kurs: Pick<Kurs, 'klasse' | 'exportKlassen'>): boolean {
  const teile = klassenListe(kurs.klasse);
  return !!kurs.exportKlassen?.length && teile.length > 0 && teile.every((t) => kurs.exportKlassen!.includes(t));
}

/** Export einer Klasse vermerken (Namen wie im Export). */
export function exportVermerken(kurs: Pick<Kurs, 'klasse' | 'exportKlassen'>, klassen: Iterable<string>): void {
  const im = new Set([...klassen].map(klNorm).filter(Boolean));
  const teile = klassenListe(kurs.klasse).filter((t) => im.has(t));
  if (teile.length) kurs.exportKlassen = [...new Set([...(kurs.exportKlassen ?? []), ...teile])];
}

/**
 * Gehört ein Schüler in diese Klasse? Wie `klassePasst`, dazu (28.11.2026): Ist der Export aller Teile der Klasse
 * eingelesen, gehört nur hinein, wer laut Export in diese Klasse geht. Das Klassenbuch allein (Uhrzeit + wer
 * eingetragen hat) reicht dann nicht mehr, so kommt niemand aus einer Parallel- oder Vorjahresklasse hinein.
 */
export function gehoertInKurs(s: Schueler | undefined, kurs: Pick<Kurs, 'klasse' | 'exportKlassen'>, bekannt: Set<string>): boolean {
  if (!klassePasst(s, kurs.klasse, bekannt)) return false;
  if (!exportVollstaendig(kurs)) return true;
  return !!s?.klasseSicher && !!s.klasse && klassenListe(kurs.klasse).includes(klNorm(s.klasse));
}

/**
 * Räumt alte Fehlzuordnungen auf: Schüler mit sicher bekannter Klasse (Export), die in einer WebUntis-Klasse einer
 * anderen Klasse stehen, werden dort aus der Liste und dem Sitzplan genommen. Noten und Einträge bleiben gespeichert.
 */
export function falscheKlasseEntfernen(d: Daten): number {
  let n = 0;
  const bekannt = eigeneKlassen(d);
  for (const k of d.kurse) {
    if (!k.untis) continue;
    const weg = k.schueler.filter((i) => !gehoertInKurs(d.schueler.find((x) => x.id === i), k, bekannt));
    if (!weg.length) continue;
    k.schueler = k.schueler.filter((i) => !weg.includes(i));
    if (k.sitzplan) for (const plan of alleSitzplaene(k)) for (const [platz, id] of Object.entries(plan.belegung)) if (weg.includes(id)) delete plan.belegung[platz as any];
    n += weg.length;
  }
  return n;
}

/**
 * Alte Fehlzuordnungen aufräumen (28.11.2026): Beim vollen Abgleich (ganzes Halbjahr) steht fest, welche Schüler WebUntis
 * einer Klasse zuordnet. Wer aus WebUntis stammt, dort nicht mehr in dieser Klasse auftaucht, nicht aus dem Export kommt
 * und in dieser Klasse nichts Eigenes hat (keine Note, kein Smiley, keine eigene Anwesenheit), wird aus Liste und Sitzplan
 * genommen. Mit eigenen Einträgen bleibt der Schüler, damit nichts still verschwindet.
 */
function nichtMehrBelegtEntfernen(d: Daten, p: Paket, kid: Map<string, string>, sid: Map<number, string>): number {
  const bestaetigt = new Set(p.stammdaten.flatMap(t => tabelleLesen(t).map(z => klNorm(z['klasse.name']))));
  let n = 0;
  for (const k of p.kurse) {
    const kurs = d.kurse.find((x) => x.id === kid.get(untisKey(k)));
    if (!kurs) continue;
    const frisch = new Set([...k.schueler].map((x) => sid.get(x)).filter((x): x is string => !!x));
    if (!frisch.size) continue; // ohne Befund nichts wegnehmen
    const eigenes = (i: string) =>
      Object.keys(kurs.zellen ?? {}).some((z) => z.endsWith(':' + i)) ||
      Object.keys(kurs.endnoten ?? {}).includes(i) ||
      d.mitarbeit.some((m) => m.kursId === kurs.id && m.schuelerId === i) ||
      d.fehlzeiten.some((f) => f.kursId === kurs.id && f.schuelerId === i && f.quelle !== 'untis') ||
      d.verspaetungen.some((v) => v.kursId === kurs.id && v.schuelerId === i && v.quelle !== 'untis');
    const weg = kurs.schueler.filter((i) => {
      const s = d.schueler.find((x) => x.id === i);
      // Ein reines Fehlzeitenprotokoll kann einen bestätigten Klasseneintritt nicht widerlegen.
      if (s?.klasseSicher && s.klasse && !bestaetigt.has(klNorm(s.klasse))) return false;
      return !!s && s.untisId !== undefined && s.herkunft !== 'datei' && !frisch.has(i) && !eigenes(i);
    });
    if (!weg.length) continue;
    kurs.schueler = kurs.schueler.filter((i) => !weg.includes(i));
    if (kurs.sitzplan) for (const plan of alleSitzplaene(kurs)) for (const [platz, id] of Object.entries(plan.belegung)) if (weg.includes(id)) delete plan.belegung[platz as any];
    n += weg.length;
  }
  return n;
}

/**
 * Paket in die lokalen Daten übernehmen. Eigene Einträge (Noten, Mitarbeit, Notizen, Sitzplan, eigene Anwesenheit) bleiben.
 * Abgänge werden nicht gelöscht. WebUntis-Fehlzeiten werden bei jedem Abgleich neu gesetzt.
 */
export function uebernehmen(d: Daten, p: Paket, opt: { beispielEntfernen: boolean; benutzer: string; schule: string }, entscheidungen?: IdentitaetsEntscheidung[]): Ergebnis {
  if (istVeraltet(d, p)) throw new Error(VERALTET);
  const ersterFehler = ersterAbrufFehlt(d, p);
  if (ersterFehler) throw new Error(ersterFehler);
  // Auch bei direkter Übernahme vor der ersten Änderung prüfen.
  const eingang = new Set<number>();
  for (const u of p.schueler) pruefeSchuelerId(u?.untisId, eingang);
  const lokal = new Set<number>();
  for (const s of d.schueler) if (s.untisId !== undefined) pruefeSchuelerId(s.untisId, lokal);
  // Identitätskonflikte und Entscheidungen vollständig vor der ersten Änderung klären.
  const plan = identitaetsPlan(d, p, entscheidungen);
  const dateiTreffer = new Map<number, Schueler>();
  const benutzt = new Set<string>();
  const ausDatei = d.schueler.filter(x => x.herkunft === 'datei' && (x.untisId === undefined || !eingang.has(x.untisId)));
  for (const u of p.schueler) {
    if (lokal.has(u.untisId)) continue;
    const pl = plan.get(u.untisId);
    if (pl?.neu || pl?.lokalId) continue;
    const passt = ausDatei.filter(x => nameSchluessel(x.nachname) === nameSchluessel(u.nachname) && nameSchluessel(x.vorname) === nameSchluessel(u.vorname));
    if (passt.length) {
      const eindeutig = passt.length === 1 ? passt : passt.filter(x => u.geburt && x.geburt === u.geburt);
      if (eindeutig.length !== 1 || (passt.length > 1 && passt.some(x => !x.geburt)))
        throw new Error('Abgleich gestoppt. Mehrere gleichnamige Personen. Bitte die Zuordnung anhand der Geburtsdaten prüfen.');
      const kandidat = eindeutig[0];
      if (zuordnungWiderspruch(kandidat, u))
        throw new Error('Abgleich gestoppt. Widersprüchliche Personendaten zur selben Schüler-ID. Bitte die Zuordnung in WebUntis prüfen.');
      if (benutzt.has(kandidat.id))
        throw new Error('Abgleich gestoppt. Mehrere Treffer für dieselbe Person. Bitte die Zuordnung prüfen.');
      benutzt.add(kandidat.id);
      dateiTreffer.set(u.untisId, kandidat);
    }
  }

  if (opt.beispielEntfernen) {
    // Nur die mitgelieferten Beispielklassen. Eigene, importierte (V20) und Testklassen ohne WebUntis bleiben mit allen Smileys.
    const weg = new Set(d.kurse.filter((k) => !k.untis && BEISPIEL_KURSE.includes(k.id)).map((k) => k.id));
    const bleiben = new Set(d.kurse.filter((k) => !weg.has(k.id)).flatMap((k) => k.schueler));
    const wegS = new Set(d.schueler.filter((s) => istBeispielSchueler(s) && !bleiben.has(s.id)).map((s) => s.id));
    d.kurse = d.kurse.filter((k) => !weg.has(k.id));
    d.schueler = d.schueler.filter((s) => !wegS.has(s.id));
    d.mitarbeit = d.mitarbeit.filter((e) => !weg.has(e.kursId));
    d.fehlzeiten = d.fehlzeiten.filter((e) => !weg.has(e.kursId));
    d.verspaetungen = d.verspaetungen.filter((e) => !weg.has(e.kursId));
    d.notizen = d.notizen.filter((n) => !wegS.has(n.schuelerId));
    d.stundenplan = d.stundenplan.filter((s) => s.quelle === 'untis' || !weg.has(s.kursId));
  }

  // Schüler
  const sid = new Map<number, string>();
  let schuelerNeu = 0;
  const geschuetzt = new Map<string, { alt: Partial<Schueler>; felder: Set<IdentField> }>();
  for (const pl of plan.values()) {
    if (!pl.lokalId || !pl.felder) continue;
    const s = d.schueler.find((x) => x.id === pl.lokalId);
    if (s) geschuetzt.set(s.id, {
      alt: { vorname: s.vorname, nachname: s.nachname, geburt: s.geburt, geschlecht: s.geschlecht, nta: s.nta, klasse: s.klasse, klasseSicher: s.klasseSicher },
      felder: new Set(pl.felder)
    });
  }
  for (const u of p.schueler) {
    const pl = plan.get(u.untisId);
    let s: Schueler | undefined;
    if (pl?.lokalId) {
      s = d.schueler.find((x) => x.id === pl.lokalId);
      if (s) {
        const darf = (feld: IdentField) => !pl.felder || pl.felder.includes(feld);
        if (darf('vorname')) s.vorname = u.vorname;
        if (darf('nachname')) s.nachname = u.nachname;
        if (darf('geschlecht')) s.geschlecht = u.geschlecht;
        if (darf('geburt') && u.geburt) s.geburt = u.geburt;
        if (darf('klasse') && u.klasse) { s.klasse = u.klasse; s.klasseSicher = true; }
        if (s.untisId !== u.untisId) s.untisId = u.untisId;
      }
    } else if (pl?.neu) {
      s = { id: `u${u.untisId}`, untisId: u.untisId, vorname: u.vorname, nachname: u.nachname, geschlecht: u.geschlecht, geburt: u.geburt ?? '', mailDienst: '' };
      d.schueler.push(s);
      schuelerNeu++;
    } else {
      s = d.schueler.find((x) => x.untisId === u.untisId);
      if (!s) {
        s = dateiTreffer.get(u.untisId);
        if (s) s.untisId = u.untisId;
      }
      if (!s) {
        s = { id: `u${u.untisId}`, untisId: u.untisId, vorname: u.vorname, nachname: u.nachname, geschlecht: u.geschlecht, geburt: '', mailDienst: '' };
        d.schueler.push(s);
        schuelerNeu++;
      } else {
        s.vorname = u.vorname; s.nachname = u.nachname; s.geschlecht = u.geschlecht;
      }
      if (!s.geburt && u.geburt) s.geburt = u.geburt;
    }
    if (!s) continue;
    sid.set(u.untisId, s.id);
  }

  let stammdaten = 0;
  for (const t of p.stammdaten) stammdaten += stammdatenEinlesen(d, t).zugeordnet;
  for (const [id, { alt, felder }] of geschuetzt) {
    const s = d.schueler.find((x) => x.id === id);
    if (!s) continue;
    if (!felder.has('vorname')) s.vorname = alt.vorname!;
    if (!felder.has('nachname')) s.nachname = alt.nachname!;
    if (!felder.has('geburt')) s.geburt = alt.geburt!;
    if (!felder.has('geschlecht')) s.geschlecht = alt.geschlecht!;
    if (!felder.has('nta')) s.nta = alt.nta;
    if (!felder.has('klasse')) { s.klasse = alt.klasse; s.klasseSicher = alt.klasseSicher; }
  }

  const berichtKlassen = new Set(p.stammdaten.flatMap(t => tabelleLesen(t).map(z => z['klasse.name']).filter(Boolean)));
  // Klassen (Kurse)
  const kid = new Map<string, string>();
  let kurseNeu = 0, wiedergefunden = 0;
  const bekannt = eigeneKlassen(d, p.kurse.map((k) => k.klasse));
  // Klassen, die über ihren Schlüssel genau wiedergefunden werden, stehen für den Rückgriff unten nicht zur Wahl
  const paketKeys = new Set(p.kurse.map(untisKey));
  const genau = new Set(d.kurse.filter((x) => x.untis && paketKeys.has(untisKey(x.untis))).map((x) => x.id));
  for (const k of p.kurse) {
    const key = untisKey(k);
    // Schüler, deren Klasse sicher bekannt ist (Export), nur in Klassen aufnehmen, zu denen diese Klasse gehört
    const ids = [...k.schueler].map((x) => sid.get(x)).filter((x): x is string => !!x)
      .filter((i) => klassePasst(d.schueler.find((x) => x.id === i), k.klasse, bekannt));
    let kurs = d.kurse.find((x) => x.untis && untisKey(x.untis) === key);
    // Rückgriff (R6): Die Stunde wurde in WebUntis zusammengelegt oder wieder getrennt, der Schlüssel ist ein anderer.
    // Dann die bisherige Klasse mit derselben ersten Klasse und demselben Fach weiterverwenden, statt eine leere neue
    // anzulegen. Beim Trennen bekommt die erste Klasse die alte Lerngruppe samt Noten, die anderen Teile sind neu.
    // Früher: zusammengelegte Klassen hatten den Schlüssel der ersten Klasse, auch dieser Fall läuft hier.
    if (!kurs) {
      const vergeben = new Set(kid.values());
      kurs = d.kurse.find((x) => x.untis && x.untis.klasseId === k.klasseId && x.untis.fachId === k.fachId && !genau.has(x.id) && !vergeben.has(x.id));
      if (kurs) {
        const alterName = `${kurs.klasse} ${kurs.fach}`.trim();
        kurs.untis = { klasseId: k.klasseId, fachId: k.fachId, ...(k.klassen ? { klassen: k.klassen } : {}) };
        if (kurs.name === alterName) kurs.name = k.name; // nur den von WebUntis vergebenen Namen nachziehen, eigene bleiben
        kurs.klasse = k.klasse;
        wiedergefunden++;
      }
    }
    if (!kurs) {
      // Die Kennung muss frei sein: Hat eine alte Klasse über den Rückgriff oben einen neuen Schlüssel bekommen, trägt sie
      // noch `uk<alter Schlüssel>`. Eine zweite Klasse mit derselben Kennung überschrieb beim Speichern die erste
      // samt Noten, und neue Noten blieben nicht stehen (28.11.2026).
      let id = `uk${key}`;
      for (let n = 2; d.kurse.some((x) => x.id === id); n++) id = `uk${key}~${n}`;
      const neu: Kurs = {
        id, name: k.name, fach: k.fach, klasse: k.klasse, raum: k.raum, profil: profilAus(k.klasse, k.fach),
        schueler: ids, leistungen: neueLeistungen(id, p.von, p.bis),
        gewichte: { klausuren: 0.5, sonstige: 0.5, mitarbeit: 0.6, sl: 0.4 },
        zellen: {}, endnoten: {}, stundenGehalten: k.gehalten, lernstoff: {}, uebergang: null,
        sitzplan: ausVorlage('reihen'), untis: { klasseId: k.klasseId, fachId: k.fachId, ...(k.klassen ? { klassen: k.klassen } : {}) }
      };
      // Niemand wird automatisch gesetzt: Die Lehrkraft legt den Raum an und setzt dann selbst (30.11.2026)
      d.kurse.push(neu);
      kurs = neu;
      kurseNeu++;
    } else {
      // Neu in einer Klasse, die schon Unterricht hatte: später eingetreten oder gewechselt (F14, E163). Die Quote zählt ab
      // heute, die Lehrkraft kann den Tag in der Schülerkarte ändern oder entfernen.
      const h = new Date();
      const heute = `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}-${String(h.getDate()).padStart(2, '0')}`;
      const lief = (kurs.untisStunden ?? []).some((z) => z < heute) || kurs.stundenGehalten > 0;
      for (const i of ids) if (!kurs.schueler.includes(i) && gehoertInKurs(d.schueler.find((x) => x.id === i), kurs, bekannt)) {
        kurs.schueler.push(i);
        if (lief) (kurs.eintritt ??= {})[i] = heute;
      }
      kurs.stundenGehalten = k.gehalten;
      if (k.raum) kurs.raum = k.raum;
      kaSchluesselAngleichen(kurs); // KA-Klasse ohne Noten: Schlüssel je Fach nachziehen (E213)
    }
    if (kurs.untis && stammdaten) exportVermerken(kurs, berichtKlassen);
    kid.set(key, kurs.id);
    for (const i of ids) { const s = d.schueler.find((x) => x.id === i); if (s && !s.klasse) s.klasse = k.klasse; }
  }

  // Echte Termine je Klasse (Semesterplanung, auch Blockwochen und A/B-Wochen)
  const jeKurs = new Map<string, Set<string>>();
  for (const t of p.termine ?? []) {
    const kursId = kid.get(t.key);
    if (!kursId) continue;
    if (!jeKurs.has(kursId)) jeKurs.set(kursId, new Set());
    jeKurs.get(kursId)!.add(`${t.datum}|${t.beginn}|${t.ende}`);
  }
  for (const [kursId, z] of jeKurs) { const k = d.kurse.find((x) => x.id === kursId); if (k) k.untisStunden = [...z].sort(); }
  // Ein leerer oder gekürzter Plan ersetzt bei ausdrücklicher Zustimmung auch alte Termine der Klasse.
  if (Array.isArray(p.termine)) for (const k of d.kurse) {
    if (k.untis && !k.archiviert && !jeKurs.has(k.id)) k.untisStunden = [];
  }
  if (p.ferien?.length) d.einstellungen.ferien = p.ferien;

  // Stundenplan (Wochenmuster)
  // Gespeichert wird der Stundenplan über Klasse, Tag und Beginn. Ein eigener Eintrag am selben Platz wie eine
  // WebUntis-Stunde ist dieselbe Stunde und weicht bewusst, sonst verschwände er erst still beim nächsten Laden (R7).
  const neuePlaetze = new Set<string>();
  const untisStunden: Stunde[] = [];
  for (const s of p.stunden) {
    const kursId = kid.get(s.key);
    if (!kursId) continue;
    const platz = schluessel('stundenplan', { kursId, tag: s.tag, beginn: s.beginn });
    if (neuePlaetze.has(platz)) continue;
    untisStunden.push({ kursId, tag: s.tag, beginn: s.beginn, ende: s.ende, ...(s.raum ? { raum: s.raum } : {}), quelle: 'untis' } satisfies Stunde);
    neuePlaetze.add(platz);
  }
  d.stundenplan = d.stundenplan.filter((s) => s.quelle !== 'untis' && !neuePlaetze.has(schluessel('stundenplan', s)));
  d.stundenplan.push(...untisStunden);

  // Fehlzeiten und Verspätungen aus WebUntis: jedes Mal neu, eigene Einträge bleiben.
  // Beim kurzen Abgleich nur ab `klassenbuchAb`, ältere WebUntis-Einträge bleiben bis zum nächsten vollen Abgleich.
  const imFenster = (datum: string) => !p.klassenbuchAb || datum >= p.klassenbuchAb;
  d.fehlzeiten = d.fehlzeiten.filter((f) => f.quelle !== 'untis' || !imFenster(f.datum));
  for (const f of p.fehlzeiten) {
    const kursId = kid.get(f.key);
    const schuelerId = sid.get(f.untisId);
    if (!kursId || !schuelerId) continue;
    d.fehlzeiten.push({ id: `uf${f.untisId}-${f.datum}-${f.beginn}`, kursId, schuelerId, datum: f.datum, stunden: f.stunden, status: f.status, quelle: 'untis', grund: f.grund, beginn: f.beginn });
  }
  d.verspaetungen = d.verspaetungen.filter((v) => v.quelle !== 'untis' || !imFenster(v.datum));
  for (const v of p.verspaetungen) {
    const kursId = kid.get(v.key);
    const schuelerId = sid.get(v.untisId);
    if (!kursId || !schuelerId) continue;
    d.verspaetungen.push({ id: `uv${v.untisId}-${v.datum}-${v.ankunft}`, kursId, schuelerId, datum: v.datum, ankunft: v.ankunft, minuten: v.minuten, quelle: 'untis' } satisfies Verspaetung);
  }

  // Prüfungen in den Kalender (V17). Ohne Abruf bleibt der alte Stand.
  let pruefungen: AbgleichZahlen | undefined;
  if (p.pruefungen) pruefungen = quelleAbgleichen(d, 'untis', pruefungenAlsTermine(p.pruefungen, kid));


  const jetzt = new Date().toISOString();
  const vollAbgerufen = p.klassenbuchAb ? d.einstellungen.untis?.vollAbgerufen : jetzt;
  d.einstellungen.untis = {
    schule: opt.schule, benutzer: opt.benutzer, kuerzel: p.kuerzel, abgerufen: jetzt,
    ...(vollAbgerufen ? { vollAbgerufen } : {}),
    halbjahrVon: p.von, halbjahrBis: p.bis,
    ausfaelle: p.ausfaelle.map((a) => `${kid.get(a.key)}|${a.datum}|${a.beginn}`).filter((x) => !x.startsWith('undefined')),
    ...(p.tage ? { tage: tageZuordnen(d, p.tage, kid), tageVon: p.tageVon, tageBis: p.tageBis } : {}),
    ...(p.gegencheck ? { gegencheck: p.gegencheck } : {})
  };

  // Klassenleitung (E179): eigener Stand, beim kurzen Abgleich bleiben ältere Einträge stehen
  if (p.leitung) d.einstellungen.leitung = leitungMischen(d.einstellungen.leitung, { abgerufen: jetzt, ...(p.klassenbuchAb ? { klassenbuchAb: p.klassenbuchAb } : {}), klassen: p.leitung });

  const aufgeraeumt = p.klassenbuchAb ? 0 : nichtMehrBelegtEntfernen(d, p, kid, sid);
  const umgezogen = falscheKlasseEntfernen(d); // nach dem Stammdaten-Bericht, der die Klassen sicher kennt
  const geliefert = new Set([...berichtKlassen].map(klNorm));
  const ohneBericht = [...new Set(p.kurse.filter(k => !klassenListe(k.klasse).every(t => geliefert.has(t))).map(k => k.klasse))];
  const geburtsdaten = d.schueler.filter(s => s.untisId !== undefined && sid.get(s.untisId) === s.id && s.geburt).length;
  const unsere = d.fehlzeiten.filter((f) => f.quelle === 'untis');
  if (p.sequenz !== undefined) letzterErfolg.set(d, p.sequenz);
  return {
    geburtsdaten, ohneBericht, kurseNeu, wiedergefunden, umgezogen, aufgeraeumt, kurse: kid.size, schuelerNeu, schueler: sid.size,
    fehlzeiten: unsere.length, offen: unsere.filter((f) => f.status === 'offen').length,
    verspaetungen: d.verspaetungen.filter((v) => v.quelle === 'untis').length, stammdaten, pruefungen
  };
}
