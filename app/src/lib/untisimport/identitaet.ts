// QA 2E E1: Identitätskonflikte eines WebUntis-Pakets vor dem ersten Schreiben erkennen.
// Keine Personendaten in Fehlermeldungen; die Oberfläche darf Details zur Entscheidung anzeigen.
import type { Daten, Schueler } from '../typen.ts';
import type { Paket } from './abruf.ts';
import { zuordnungWiderspruch } from './schuelerids.ts';
import { nameSchluessel } from '../namensnorm.ts';
import { tabelleLesen } from './bausteine.ts';
import { geburtsdatum } from './geburtsdatum.ts';

export type IdentField = 'vorname' | 'nachname' | 'geburt' | 'geschlecht' | 'klasse' | 'nta';
export type PersonZeile = Paket['schueler'][number];

export interface IdentitaetsKonflikt {
  untisId: number;
  vorname: string;
  nachname: string;
  geburt?: string;
  geschlecht?: Schueler['geschlecht'];
  klasse?: string;
  art: 'widerspruch' | 'id_wechsel' | 'doppelkennung' | 'mehrfach' | 'belegt' | 'mehrdeutig';
  lokalIds: string[];
  weitereUntisIds?: number[];
}

export interface IdentitaetsEntscheidung {
  untisId: number;
  entscheidung: 'bestaetigen' | 'neu' | 'ueberspringen';
  felder?: IdentField[];
  lokalId?: string;
}

export interface IdentitaetsPlanEintrag {
  neu: boolean;
  lokalId?: string;
  felder?: IdentField[];
}

/** Klassenbericht-Geburtsdaten mit den Schülerzeilen zusammenführen, wie in uebernehmen. */
export function eingangMitBericht(p: Paket): { liste: PersonZeile[]; fehler?: string } {
  const nachId = new Map(p.schueler.map((u) => [u.untisId, { ...u }]));
  const berichtGeburt = new Map<number, string>();
  for (const t of p.stammdaten) for (const z of tabelleLesen(t)) {
    const id = Number(z.id);
    const geburt = geburtsdatum(z);
    if (!geburt || !nachId.has(id)) continue;
    const bisher = berichtGeburt.get(id) || nachId.get(id)?.geburt;
    if (bisher && bisher !== geburt)
      return { liste: [], fehler: 'Abgleich gestoppt. Widersprüchliche Geburtsdaten. Bitte die Zuordnung in WebUntis prüfen.' };
    berichtGeburt.set(id, geburt);
  }
  for (const [id, geburt] of berichtGeburt) nachId.set(id, { ...nachId.get(id)!, geburt });
  return { liste: [...nachId.values()] };
}

/** Alle Konflikte, die eine ausdrückliche Entscheidung brauchen. Leer = automatische Zuordnung sicher. */
export function identitaetsKonflikte(d: Daten, p: Paket): IdentitaetsKonflikt[] {
  const eingang = eingangMitBericht(p);
  if (eingang.fehler) return [];
  const liste = eingang.liste;
  const nachIds = new Set(liste.map((u) => u.untisId));
  const lokalByUntis = new Map<number, Schueler[]>();
  for (const s of d.schueler) {
    if (s.untisId === undefined) continue;
    if (!lokalByUntis.has(s.untisId)) lokalByUntis.set(s.untisId, []);
    lokalByUntis.get(s.untisId)!.push(s);
  }
  const belegt = new Set(d.schueler.map((s) => s.id));
  const ausDatei = d.schueler.filter((x) => x.herkunft === 'datei' && (x.untisId === undefined || !nachIds.has(x.untisId)));
  const byId = new Map<number, IdentitaetsKonflikt>();
  const add = (u: PersonZeile, art: IdentitaetsKonflikt['art'], lokalIds: string[], weitereUntisIds?: number[]) => {
    const alt = byId.get(u.untisId);
    if (alt) {
      for (const id of lokalIds) if (!alt.lokalIds.includes(id)) alt.lokalIds.push(id);
      if (weitereUntisIds) alt.weitereUntisIds = [...new Set([...(alt.weitereUntisIds ?? []), ...weitereUntisIds])];
      return;
    }
    byId.set(u.untisId, {
      untisId: u.untisId, vorname: u.vorname, nachname: u.nachname, ...(u.geburt ? { geburt: u.geburt } : {}),
      ...(u.geschlecht ? { geschlecht: u.geschlecht } : {}), ...(u.klasse ? { klasse: u.klasse } : {}),
      art, lokalIds: [...lokalIds], ...(weitereUntisIds?.length ? { weitereUntisIds } : {})
    });
  };

  for (const u of liste) {
    const lokale = lokalByUntis.get(u.untisId) ?? [];
    if (lokale.length) {
      if (lokale.length > 1 || lokale.some((s) => zuordnungWiderspruch(s, u)))
        add(u, 'widerspruch', lokale.map((s) => s.id));
      continue;
    }
    if (belegt.has(`u${u.untisId}`)) { add(u, 'belegt', []); continue; }
    const passendDatei = ausDatei.filter((x) =>
      nameSchluessel(x.nachname) === nameSchluessel(u.nachname) && nameSchluessel(x.vorname) === nameSchluessel(u.vorname));
    if (passendDatei.length) {
      const eindeutig = passendDatei.length === 1 ? passendDatei : passendDatei.filter((x) => u.geburt && x.geburt === u.geburt);
      if (eindeutig.length === 1 && !zuordnungWiderspruch(eindeutig[0], u)) continue;
      add(u, 'mehrdeutig', passendDatei.map((s) => s.id));
      continue;
    }
    const gleiche = d.schueler.filter((s) =>
      nameSchluessel(s.vorname) === nameSchluessel(u.vorname) && nameSchluessel(s.nachname) === nameSchluessel(u.nachname));
    if (gleiche.length) {
      const alteFehlen = gleiche.some((s) => s.untisId !== undefined && !nachIds.has(s.untisId));
      const alteDa = gleiche.some((s) => s.untisId !== undefined && nachIds.has(s.untisId) && s.untisId !== u.untisId);
      if (alteFehlen) add(u, 'id_wechsel', gleiche.map((s) => s.id));
      else if (alteDa) add(u, 'doppelkennung', gleiche.map((s) => s.id));
      else {
        const kompat = gleiche.filter((s) => !s.geburt || !u.geburt || s.geburt === u.geburt);
        if (kompat.length) add(u, 'mehrdeutig', kompat.map((s) => s.id));
      }
      continue;
    }
    const gleicheGeburt = d.schueler.filter((s) =>
      s.untisId !== undefined && !nachIds.has(s.untisId) && !!u.geburt && s.geburt === u.geburt);
    if (gleicheGeburt.length) add(u, 'id_wechsel', gleicheGeburt.map((s) => s.id));
  }

  // Mehrere neue Nummern mit gleichem Namen und gleichem oder fehlendem Geburtstag sind ohne Anker nicht unterscheidbar.
  const gruppen = new Map<string, PersonZeile[]>();
  for (const u of liste) {
    if (byId.has(u.untisId)) continue;
    if (lokalByUntis.has(u.untisId)) continue;
    const key = `${nameSchluessel(u.vorname)}|${nameSchluessel(u.nachname)}`;
    if (!gruppen.has(key)) gruppen.set(key, []);
    gruppen.get(key)!.push(u);
  }
  for (const gruppe of gruppen.values()) {
    if (gruppe.length < 2) continue;
    const unklar = gruppe.some((a, i) => gruppe.slice(i + 1).some((b) => !a.geburt || !b.geburt || a.geburt === b.geburt));
    if (!unklar) continue;
    for (const u of gruppe) {
      if (byId.has(u.untisId)) continue;
      add(u, 'mehrfach', [], gruppe.filter((x) => x.untisId !== u.untisId).map((x) => x.untisId));
    }
  }
  return [...byId.values()];
}

function meldung(d: Daten, k: IdentitaetsKonflikt): string {
  const lokale = k.lokalIds.map((id) => d.schueler.find((s) => s.id === id)).filter(Boolean) as Schueler[];
  if (k.art === 'widerspruch' && lokale.some((s) => s.untisId === k.untisId))
    return 'Abgleich gestoppt. Widersprüchliche Personendaten zur selben Schüler-ID. Bitte die Zuordnung in WebUntis prüfen.';
  if (k.art === 'belegt')
    return 'Abgleich gestoppt. Eine lokale Schüler-ID ist bereits belegt. Bitte die Zuordnung prüfen.';
  if (k.art === 'mehrdeutig' && k.lokalIds.length > 1)
    return 'Abgleich gestoppt. Mehrere gleichnamige Personen. Bitte die Zuordnung anhand der Geburtsdaten prüfen.';
  if (k.art === 'mehrdeutig' && k.lokalIds.length === 1) {
    const s = d.schueler.find((x) => x.id === k.lokalIds[0]);
    if (s?.herkunft === 'datei' && s.geburt && k.geburt && s.geburt !== k.geburt)
      return 'Abgleich gestoppt. Widersprüchliche Personendaten zur selben Schüler-ID. Bitte die Zuordnung in WebUntis prüfen.';
  }
  if (k.art === 'mehrfach')
    return 'Abgleich gestoppt. Mehrere WebUntis-Nummern passen zu denselben Personendaten. Bitte die Nummern in WebUntis prüfen und die Quelle bereinigen. Der bisherige Stand bleibt erhalten.';
  if (k.art === 'id_wechsel')
    return 'Abgleich gestoppt. Möglicherweise geänderte Schüler-ID. Bitte die Zuordnung in WebUntis prüfen. Der bisherige Stand bleibt erhalten.';
  return 'Abgleich gestoppt. Mehrdeutige oder geänderte WebUntis-Nummern passen zu denselben Personendaten. Bitte die Zuordnung in WebUntis prüfen und die Quelle bereinigen. Der bisherige Stand bleibt erhalten.';
}

/**
 * Konflikte gegen ausdrückliche Entscheidungen prüfen. Wirft vor jeder Änderung einen Error,
 * wenn etwas fehlt, mehrdeutig bleibt oder eine Kennung nicht frei ist.
 */
export function identitaetsPlan(d: Daten, p: Paket, entscheidungen?: IdentitaetsEntscheidung[]): Map<number, IdentitaetsPlanEintrag> {
  const eingang = eingangMitBericht(p);
  if (eingang.fehler) throw new Error(eingang.fehler);
  const konflikte = identitaetsKonflikte(d, p);
  const gewaehlt = new Map<number, IdentitaetsEntscheidung>();
  for (const e of entscheidungen ?? []) gewaehlt.set(e.untisId, e);
  const plan = new Map<number, IdentitaetsPlanEintrag>();
  for (const k of konflikte) {
    if (k.art === 'belegt')
      throw new Error(meldung(d, k));
    const e = gewaehlt.get(k.untisId);
    if (!e) throw new Error(meldung(d, k));
    if (e.entscheidung === 'ueberspringen')
      throw new Error('Abgleich gestoppt. Beim WebUntis-Abgleich können einzelne Zeilen nicht übersprungen werden, weil fehlende Einträge als Löschung gelten. Bitte den Abgleich verwerfen oder die Zuordnung in WebUntis korrigieren.');
    if (e.entscheidung === 'neu') {
      if (d.schueler.some((s) => s.untisId === k.untisId))
        throw new Error('Abgleich gestoppt. Die WebUntis-Nummer gehört bereits zu einer lokalen Person. Eine zweite Person mit derselben Nummer ist nicht zulässig. Bitte die Zuordnung prüfen.');
      plan.set(k.untisId, { neu: true });
      continue;
    }
    if (e.entscheidung === 'bestaetigen') {
      if (k.art === 'doppelkennung' || k.art === 'mehrfach')
        throw new Error('Abgleich gestoppt. Diese mehrdeutige Zuordnung lässt sich nicht als dieselbe Person bestätigen. Bitte die Quelle in WebUntis bereinigen oder den Abgleich verwerfen.');
      const ziel = e.lokalId ?? (k.lokalIds.length === 1 ? k.lokalIds[0] : undefined);
      if (!ziel)
        throw new Error('Abgleich gestoppt. Bitte zuerst die passende bestehende Person auswählen. Die Zuordnung bleibt offen.');
      if (!k.lokalIds.includes(ziel))
        throw new Error('Abgleich gestoppt. Die gewählte Person gehört nicht zu dieser Zuordnung. Bitte die Zuordnung prüfen.');
      plan.set(k.untisId, { neu: false, lokalId: ziel, ...(e.felder ? { felder: e.felder } : {}) });
      continue;
    }
    throw new Error(meldung(d, k));
  }
  return plan;
}
