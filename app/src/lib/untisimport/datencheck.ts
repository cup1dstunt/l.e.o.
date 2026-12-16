import type { Daten } from '../typen.ts';
import { untisKey, type Paket } from './abruf.ts';
import { tabelleLesen } from './bausteine.ts';
import { istVeraltet, VERALTET, klassenTeile, uebernehmen } from './zusammenfuehren.ts';

const norm = (s: string) => (s || '').toLowerCase().replace(/\s+/g, '');
const platz = (x: {key:string; datum:string; beginn:string}) => [x.key, x.datum, x.beginn].join('|');

// Grenze für die Rückfrage, keine Aussage über die Richtigkeit der Daten.
function verlust(alt: number, weg: number) {
  return alt > 0 && (weg === alt || (weg >= 3 && weg / alt >= 0.25));
}

export function datencheck(d: Daten, p: Paket) {
  const ab = p.klassenbuchAb || p.von;
  const imFenster = (x: {datum:string}) => x.datum >= ab && x.datum <= p.bis;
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
  const altKey = new Map(alteKurse.map(k => [k.id, untisKey(k.untis!)]));
  const jetzt = new Set(p.fehlzeiten.filter(f => kurse.has(f.key)).map(f => platz(f)+'|'+f.untisId));
  const vorher = d.fehlzeiten.filter(f => f.quelle === 'untis' && imFenster(f) && altKey.has(f.kursId));
  const weg = vorher.filter(f => !jetzt.has([altKey.get(f.kursId),f.datum,f.beginn,personen.get(f.schuelerId)?.untisId].join('|'))).length;
  if (gleicheZeit && verlust(vorher.length, weg)) warnungen.push(`${weg} von ${vorher.length} bisherigen Fehlzeiteinträgen fehlen im Abruf.`);
  const vorherSpaet = d.verspaetungen.filter(v => v.quelle === 'untis' && imFenster(v) && altKey.has(v.kursId)).length;
  const spaet = p.verspaetungen.filter(v => imFenster(v) && kurse.has(v.key)).length;
  if (gleicheZeit && verlust(vorherSpaet, vorherSpaet-spaet)) warnungen.push(`Verspätungen im Zeitraum sinken von ${vorherSpaet} auf ${spaet}.`);
  if (gleicheZeit && bisher.size && !p.schueler.length && vorher.length === 0 && !p.klassenbuchAb)
    warnungen.push('Der Vollabgleich liefert keine Personen.');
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
    const davor = altK.fehl.filter(imFenster);
    const kennung = (f: typeof davor[number]) => [f.datum,f.beginn,f.untisId].join('|');
    const nach = new Set(k.fehl.map(kennung));
    const fehlen = davor.filter(f => !nach.has(kennung(f))).length;
    if (verlust(davor.length, fehlen)) warnungen.push(`Klassenleitung ${k.name} · ${fehlen} von ${davor.length} Fehlzeiteinträgen fehlen.`);
    if (altK.liste === 'export' && k.liste !== 'export') warnungen.push(`${k.name} · Statt der Klassenliste ist nur eine Schätzung verfügbar.`);
  }
  if (p.leitung && gleicheZeit) for (const k of d.einstellungen.leitung?.klassen ?? []) {
    if (k.klasseId && !p.leitung.some(a => a.klasseId === k.klasseId)) warnungen.push(`Klassenleitung ${k.name} fehlt im Abruf.`);
  }
  return { ab, prueftage, kurz: !!p.klassenbuchAb, klassen, warnungen, planLuecken, ohneStunde,
    unklar: p.unklar ?? 0, ohnePlan: p.ohnePlan ?? 0, vorher: vorher.length, weg,
    wechsel: [...wechsel].map(([weg, anzahl]) => ({ weg, anzahl })) };
}

export class Pruefstopp extends Error {}

// Alle drei Browser-Einstiege verwenden dieselbe Schranke. Ohne Dialog keine Freigabe.
export function geprueftUebernehmen(d: Daten, p: Paket, opt: Parameters<typeof uebernehmen>[2], fragen?: (text:string) => boolean) {
  if (istVeraltet(d, p)) throw new Pruefstopp(VERALTET);
  const check = datencheck(d,p);
  const stand = d.einstellungen.untis;
  if (stand && (norm(stand.schule) !== norm(opt.schule) || norm(stand.benutzer) !== norm(opt.benutzer)))
    check.warnungen.unshift('Schule oder Benutzerkonto hat sich geändert. Kennungen können andere Personen bezeichnen.');
  if (check.warnungen.length) {
    const text = check.warnungen.join('\n');
    if (!fragen?.('WebUntis · Änderungen prüfen\n\n' + text + '\n\nDaten trotzdem übernehmen? Abbrechen behält den bisherigen Stand.'))
      throw new Pruefstopp('Bisheriger Stand beibehalten. ' + text + (fragen ? '' : ' Bitte unter Mehr › WebUntis manuell prüfen.'));
  }
  const ergebnis = uebernehmen(d,p,opt);
  d.einstellungen.untis!.datencheck = check;
  return ergebnis;
}
