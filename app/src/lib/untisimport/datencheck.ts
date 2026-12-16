import type { Daten } from '../typen.ts';
import { untisKey, type Paket } from './abruf.ts';
import { tabelleLesen } from './bausteine.ts';
import { identitaetsPlan, type IdentitaetsEntscheidung } from './identitaet.ts';
import { istVeraltet, VERALTET, klassenTeile, uebernehmen, ersterAbrufFehlt } from './zusammenfuehren.ts';

const norm = (s: string) => (s || '').toLowerCase().replace(/\s+/g, '');
const platz = (x: {key:string; datum:string; beginn:string}) => [x.key, x.datum, x.beginn].join('|');

// Grenze für die Rückfrage, keine Aussage über die Richtigkeit der Daten.
function verlust(alt: number, weg: number) {
  return alt > 0 && (weg === alt || (weg >= 3 && weg / alt >= 0.25));
}

/** Multiset-Vergleich: Wie viele bisherige Schlüssel haben im neuen Paket keine Entsprechung? */
function fehlendeTreffer(alt: string[], neu: Map<string, number>): number {
  const benutzt = new Map<string, number>();
  let weg = 0;
  for (const k of alt) {
    const hi = benutzt.get(k) ?? 0;
    if (hi < (neu.get(k) ?? 0)) benutzt.set(k, hi + 1);
    else weg++;
  }
  return weg;
}
function zaehle(keys: string[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const k of keys) m.set(k, (m.get(k) ?? 0) + 1);
  return m;
}

export function datencheck(d: Daten, p: Paket) {
  const ab = p.klassenbuchAb || p.von;
  const warnungen: string[] = [];
  const alt = d.einstellungen.untis;
  const gleicheZeit = !!alt && alt.halbjahrVon === p.von && alt.halbjahrBis === p.bis;
  const personen = new Map(d.schueler.map(s => [s.id, s]));
  const bisher = new Map(d.schueler.filter(s => s.untisId).map(s => [s.untisId!, s]));
  const listen = new Map<string, Set<number>>();
  const zuordnung = new Map<number, string>();
  const konflikt = new Set<number>();
  for (const t of p.stammdaten) for (const z of tabelleLesen(t)) {
    const id = Number(z.id), klasse = z['klasse.name']?.trim();
    if (!klasse || !id) continue;
    const k = norm(klasse);
    if (!listen.has(k)) listen.set(k, new Set());
    listen.get(k)!.add(id);
    if (zuordnung.has(id) && norm(zuordnung.get(id)!) !== k) konflikt.add(id);
    zuordnung.set(id, klasse);
  }
  const wechsel = new Map<string, number>();
  for (const [id, klasse] of zuordnung) {
    const s = bisher.get(id);
    if (!s?.klasseSicher || !s.klasse || norm(s.klasse) === norm(klasse) || konflikt.has(id)) continue;
    const weg = s.klasse + ' → ' + klasse;
    wechsel.set(weg, (wechsel.get(weg) ?? 0) + 1);
  }
  if (konflikt.size) warnungen.push(`${konflikt.size} Personen stehen in widersprüchlichen Klassenberichten.`);
  const anzahlWechsel = [...wechsel.values()].reduce((a,b) => a+b, 0);
  if (anzahlWechsel >= 3) warnungen.push(`${anzahlWechsel} bestätigte Klassenzuordnungen ändern sich.`);
  const gruppen = new Map<string, Set<string>>();
  const kurse = new Set(p.kurse.map(untisKey));
  for (const k of p.kurse) for (const klasse of klassenTeile(k.klasse)) {
    if (!gruppen.has(klasse)) gruppen.set(klasse,new Set());
    gruppen.get(klasse)!.add(untisKey(k));
  }
  const klassen = [...gruppen].map(([klasse, keys]) => {
    const vorher = new Set<number>();
    for (const k of d.kurse) if (k.untis && keys.has(untisKey(k.untis))) {
      for (const sid of k.schueler) {
        const s = personen.get(sid);
        if (s?.untisId && (norm(s.klasse ?? '') === norm(klasse) || klassenTeile(k.klasse).length === 1)) vorher.add(s.untisId);
      }
    }
    const ids = listen.get(norm(klasse));
    const weg = ids ? [...vorher].filter(id => !ids.has(id)).length : 0;
    if (gleicheZeit && ids && verlust(vorher.size, weg))
      warnungen.push(`${klasse} · ${weg} von ${vorher.size} bisherigen Personen fehlen im Bericht.`);
    if (gleicheZeit && ids && vorher.size >= 5 && ids.size - vorher.size >= Math.max(5, vorher.size * 0.5))
      warnungen.push(`${klasse} · Der Bericht enthält ${ids.size} statt bisher ${vorher.size} Personen.`);
    return { klasse, vorher: vorher.size, gemeldet: ids?.size ?? null, weg,
      neu: ids ? [...ids].filter(id => !vorher.has(id)).length : 0 };
  });
  const alteKurse = d.kurse.filter(k => k.untis && !k.archiviert);
  const fehlendeKurse = alteKurse.filter(k => !kurse.has(untisKey(k.untis!)));
  if (gleicheZeit && verlust(alteKurse.length, fehlendeKurse.length))
    warnungen.push(`${fehlendeKurse.length} von ${alteKurse.length} Kursen fehlen oder haben eine andere Kennung.`);
  const altKeyAlle = new Map(d.kurse.filter(k => k.untis).map(k => [k.id, untisKey(k.untis!)]));
  const neuRoster = new Map<string, Set<number>>();
  for (const k of p.kurse) {
    const teile = klassenTeile(k.klasse).map(norm).filter(Boolean);
    // Nur ein vollständiger Klassenbericht belegt, wer zur Klasse gehört; sonst nicht auf die Liste verlassen.
    if (!teile.length || !teile.every((t) => listen.has(t))) continue;
    const roster = new Set<number>(Array.from(k.schueler));
    if (roster.size > 0) neuRoster.set(untisKey(k), roster);
  }
  const ausRoster = (ak: string, uid: number | undefined) => {
    const roster = neuRoster.get(ak);
    return !!roster && roster.size > 0 && uid !== undefined && !roster.has(uid);
  };
  const kursName = (key: string) => {
    const k = d.kurse.find(x => x.untis && untisKey(x.untis) === key)
      ?? p.kurse.find(x => untisKey(x) === key);
    return k ? (k.name || `${k.klasse} ${k.fach}`.trim()) : key;
  };
  // Ersetzt wird alles ab klassenbuchAb (kurzer Abgleich) bzw. der ganze Bestand (voller Abgleich).
  const imErsetzt = (datum: string) => !p.klassenbuchAb || datum >= p.klassenbuchAb;
  const zeitInMinuten = (s: string | undefined) => {
    const m = /^(\d{1,2}):(\d{2})$/.exec(s ?? '');
    return m ? Number(m[1]) * 60 + Number(m[2]) : NaN;
  };
  /** Beginn des Unterrichtstermins aus Ankunft und Verspätungsminuten zurückrechnen. */
  const beginnVonVersp = (v: { ankunft?: string; minuten?: number }) => {
    const a = zeitInMinuten(v.ankunft);
    const m = Number(v.minuten);
    if (Number.isFinite(a) && Number.isFinite(m) && m >= 0) {
      const b = a - m;
      if (b >= 0 && b < 24 * 60) return `${String(Math.floor(b / 60)).padStart(2, '0')}:${String(b % 60).padStart(2, '0')}`;
    }
    return v.ankunft ?? '';
  };
  const slot = (ak: string, uid: number | undefined, datum: string, beginn: string) => [ak, uid, datum, beginn].join('|');
  const neuFehl = new Map<string, number>();
  for (const f of p.fehlzeiten) {
    if (!kurse.has(f.key)) continue;
    const k = slot(f.key, f.untisId, f.datum, f.beginn ?? '');
    neuFehl.set(k, (neuFehl.get(k) ?? 0) + 1);
  }
  const neuVersp = new Map<string, number>();
  for (const v of p.verspaetungen) {
    if (!kurse.has(v.key)) continue;
    const k = slot(v.key, v.untisId, v.datum, beginnVonVersp(v));
    neuVersp.set(k, (neuVersp.get(k) ?? 0) + 1);
  }
  const nimm = (map: Map<string, number>, k: string) => {
    const n = map.get(k) ?? 0;
    if (!n) return false;
    if (n === 1) map.delete(k); else map.set(k, n - 1);
    return true;
  };
  const vorherListe = d.fehlzeiten.filter((f) => {
    const ak = altKeyAlle.get(f.kursId) ?? `?${f.kursId}`;
    return f.quelle === 'untis' && imErsetzt(f.datum) && !ausRoster(ak, personen.get(f.schuelerId)?.untisId);
  });
  const vorherSpaetListe = d.verspaetungen.filter((v) => {
    const ak = altKeyAlle.get(v.kursId) ?? `?${v.kursId}`;
    return v.quelle === 'untis' && imErsetzt(v.datum) && !ausRoster(ak, personen.get(v.schuelerId)?.untisId);
  });
  const altFehl = vorherListe.map((f) => {
    const ak = altKeyAlle.get(f.kursId) ?? `?${f.kursId}`;
    const uid = personen.get(f.schuelerId)?.untisId;
    return { f, ak, uid, k: slot(ak, uid, f.datum, f.beginn ?? '') };
  });
  const altVersp = vorherSpaetListe.map((v) => {
    const ak = altKeyAlle.get(v.kursId) ?? `?${v.kursId}`;
    const uid = personen.get(v.schuelerId)?.untisId;
    return { v, ak, uid, k: slot(ak, uid, v.datum, beginnVonVersp(v)) };
  });
  // Erst gleiche Art am selben Unterrichtstermin abgleichen, damit vorhandene Einträge keine Umbuchung vortäuschen.
  const offenFehl = altFehl.filter((x) => !nimm(neuFehl, x.k));
  const offenVersp = altVersp.filter((x) => !nimm(neuVersp, x.k));
  // Echte Umbuchung nur am selben Termin: Fehlzeit zu Verspätung und umgekehrt.
  const wegFehl = offenFehl.filter((x) => !nimm(neuVersp, x.k));
  const wegVersp = offenVersp.filter((x) => !nimm(neuFehl, x.k));
  const fehlDetails = new Map<string, { anzahl: number; daten: Set<string> }>();
  for (const { f, ak } of wegFehl) {
    let det = fehlDetails.get(ak);
    if (!det) { det = { anzahl: 0, daten: new Set() }; fehlDetails.set(ak, det); }
    det.anzahl++;
    det.daten.add(`${f.datum} ${f.beginn ?? ''}`.trim());
  }
  const weg = wegFehl.length;
  if (gleicheZeit && weg > 0) {
    const teile = [...fehlDetails].slice(0, 4).map(([ak, x]) => {
      const daten = [...x.daten].sort();
      return `${kursName(ak)}: ${x.anzahl} (${daten.slice(0, 2).join(', ')}${daten.length > 2 ? ', ...' : ''})`;
    });
    const rest = fehlDetails.size > 4 ? `; weitere ${fehlDetails.size - 4} Kurse` : '';
    warnungen.push(`${weg} von ${vorherListe.length} bisherigen Fehlzeiteinträgen fehlen im Abruf. Betroffen: ${teile.join('; ')}${rest}.`);
  }
  const verspDetails = new Map<string, { anzahl: number; daten: Set<string> }>();
  for (const { v, ak } of wegVersp) {
    let det = verspDetails.get(ak);
    if (!det) { det = { anzahl: 0, daten: new Set() }; verspDetails.set(ak, det); }
    det.anzahl++;
    det.daten.add(`${v.datum} ${beginnVonVersp(v)}`.trim());
  }
  const verspWeg = wegVersp.length;
  if (gleicheZeit && verspWeg > 0) {
    const teile = [...verspDetails].slice(0, 4).map(([ak, x]) => `${kursName(ak)}: ${x.anzahl} (${[...x.daten].sort().slice(0, 2).join(', ')})`);
    warnungen.push(`${verspWeg} von ${vorherSpaetListe.length} bisherigen Verspätungen fehlen im Abruf. Betroffen: ${teile.join('; ')}.`);
  }
  if (gleicheZeit && bisher.size && !p.schueler.length && vorherListe.length === 0 && !p.klassenbuchAb)
    warnungen.push('Der Vollabgleich liefert keine Personen.');
  // Plan und Termine: jeder bisherige Termin muss im neuen Paket wieder vorkommen.
  // Ein ausdrücklich gemeldeter Ausfall oder eine abgegebene Stunde (ausfaelle/tage) ist keine stille Löschung.
  if (gleicheZeit && Array.isArray(p.termine)) {
    const neuPlan = new Map<string, Set<string>>();
    for (const t of p.termine) {
      if (!kurse.has(t.key)) continue;
      if (!neuPlan.has(t.key)) neuPlan.set(t.key, new Set());
      neuPlan.get(t.key)!.add(`${t.datum}|${t.beginn}|${t.ende}`);
    }
    const gemeldet = new Set<string>();
    for (const a of p.ausfaelle ?? []) gemeldet.add(`${a.key}|${a.datum}|${a.beginn}`);
    for (const t of p.tage ?? []) if (t.ausfall || t.abgegeben) gemeldet.add(`${t.key}|${t.datum}|${t.beginn}`);
    for (const k of d.kurse) {
      if (!k.untis || k.archiviert || !k.untisStunden?.length) continue;
      const key = untisKey(k.untis);
      const neu = neuPlan.get(key) ?? new Set<string>();
      const fehlend = k.untisStunden.filter((z) => {
        const [datum, beginn] = z.split('|');
        if (gemeldet.has(`${key}|${datum}|${beginn}`)) return false;
        return !neu.has(z);
      });
      if (!fehlend.length) continue;
      const daten = [...new Set(fehlend.map((z) => z.split('|')[0]))].sort();
      const zeitraum = daten.length > 1 ? `${daten[0]} bis ${daten[daten.length - 1]}` : daten[0];
      warnungen.push(`Kurs ${k.name}: ${fehlend.length} von ${k.untisStunden.length} bisherigen Unterrichtsterminen fehlen im Abruf (${zeitraum}).`);
    }
  }
  const termine = new Set(p.termine?.map(platz));
  const ausfall = new Set(p.ausfaelle.map(platz));
  const ohneTermin = p.termine ? p.fehlzeiten.filter(f => !termine.has(platz(f)) || ausfall.has(platz(f))) : null;
  const ohneStunde = ohneTermin?.length ?? null;
  const prueftage = [...new Set([...(p.prueftage ?? []), ...(ohneTermin ?? []).map(f => f.datum)])].sort().reverse();
  let planLuecken = 0;
  for (const k of p.leitung ?? []) {
    if (k.planFehlt || !k.basis) { planLuecken++; continue; }
    const altK = d.einstellungen.leitung?.klassen.find(a => a.klasseId === k.klasseId && a.von === k.von && a.bis === k.bis);
    if (!altK) continue;
    const leitRoster = new Set(k.schueler.map((s) => s.untisId));
    const ausLeit = (uid: number) => leitRoster.size > 0 && uid > 0 && !leitRoster.has(uid);
    const davor = altK.fehl.filter(f => imErsetzt(f.datum) && !ausLeit(f.untisId));
    const kennung = (f: typeof davor[number]) => [f.datum, f.beginn, f.untisId].join('|');
    const fehlen = fehlendeTreffer(davor.map(kennung), zaehle(k.fehl.map(kennung)));
    if (fehlen) warnungen.push(`Klassenleitung ${k.name} · ${fehlen} von ${davor.length} Fehlzeiteinträgen fehlen.`);
    const davorVersp = (altK.versp ?? []).filter(v => imErsetzt(v.datum) && !ausLeit(v.untisId));
    const vKennung = (v: typeof davorVersp[number]) => [v.datum, v.beginn, v.untisId].join('|');
    const vFehlen = fehlendeTreffer(davorVersp.map(vKennung), zaehle(k.versp.map(vKennung)));
    if (vFehlen) warnungen.push(`Klassenleitung ${k.name} · ${vFehlen} von ${davorVersp.length} Verspätungen fehlen.`);
    if (Array.isArray(k.eintraege) && altK.eintraege?.length) {
      const davorE = altK.eintraege.filter(e => imErsetzt(e.datum) && !ausLeit(e.untisId));
      const eKennung = (e: typeof davorE[number]) => [e.datum, e.untisId, e.art ?? '', e.fach ?? '', e.text].join('|');
      const eFehlen = fehlendeTreffer(davorE.map(eKennung), zaehle(k.eintraege.map(eKennung)));
      if (eFehlen) warnungen.push(`Klassenleitung ${k.name} · ${eFehlen} von ${davorE.length} Klassenbucheinträgen fehlen.`);
    }
    if (altK.liste === 'export' && k.liste !== 'export') warnungen.push(`${k.name} · Statt der Klassenliste ist nur eine Schätzung verfügbar.`);
  }
  if (p.leitung && gleicheZeit) for (const k of d.einstellungen.leitung?.klassen ?? []) {
    if (k.klasseId && !p.leitung.some(a => a.klasseId === k.klasseId)) warnungen.push(`Klassenleitung ${k.name} fehlt im Abruf.`);
  }
  return { ab, prueftage, kurz: !!p.klassenbuchAb, klassen, warnungen, planLuecken, ohneStunde,
    unklar: p.unklar ?? 0, ohnePlan: p.ohnePlan ?? 0, vorher: vorherListe.length, weg,
    wechsel: [...wechsel].map(([weg, anzahl]) => ({ weg, anzahl })) };
}

export class Pruefstopp extends Error {}

// Alle drei Browser-Einstiege verwenden dieselbe Schranke. Ohne Dialog keine Freigabe.
export function geprueftUebernehmen(d: Daten, p: Paket, opt: Parameters<typeof uebernehmen>[2], fragen?: (text:string) => boolean, entscheidungen?: IdentitaetsEntscheidung[]) {
  if (istVeraltet(d, p)) throw new Pruefstopp(VERALTET);
  const ersterFehler = ersterAbrufFehlt(d, p);
  if (ersterFehler) throw new Error(ersterFehler);
  // Identität vor jeder Rückfrage und vor jeder Änderung prüfen; Zustimmung zum Schulwechsel bestätigt keine Identität.
  identitaetsPlan(d, p, entscheidungen);
  const check = datencheck(d,p);
  const stand = d.einstellungen.untis;
  if (stand && (norm(stand.schule) !== norm(opt.schule) || norm(stand.benutzer) !== norm(opt.benutzer)))
    check.warnungen.unshift('Schule oder Benutzerkonto hat sich geändert. Kennungen können andere Personen bezeichnen.');
  if (check.warnungen.length) {
    const text = check.warnungen.join('\n');
    if (!fragen?.('WebUntis · Änderungen prüfen\n\n' + text + '\n\nDaten trotzdem übernehmen? Abbrechen behält den bisherigen Stand.'))
      throw new Pruefstopp('Bisheriger Stand beibehalten. ' + text + (fragen ? '' : ' Bitte unter Mehr › WebUntis manuell prüfen.'));
  }
  const ergebnis = uebernehmen(d,p,opt,entscheidungen);
  d.einstellungen.untis!.datencheck = check;
  return ergebnis;
}
