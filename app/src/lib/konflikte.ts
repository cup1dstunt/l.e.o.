// Sichtbare und wiederherstellbare Konflikte beim Abgleich (Codex-Nachbesserung 17.12.2026).
// Ein Konflikt enthält die Fassung, die beim Zusammenführen verworfen wurde, und die Fassung, die gilt.
// Er wird als eigene Datenart (`konflikte`) verschlüsselt gespeichert und mit dem Konto abgeglichen, damit
// beide Geräte ihn sehen und die verworfene Fassung wiederherstellen können.
import { sha256Hex } from './sicherheit.ts';
import type { Daten } from './typen.ts';

export type KonfliktGrund = 'loeschung-gegen-aenderung' | 'konkurrierende-aenderung';

export interface KonfliktFund {
  art: string; // Datenart, z. B. kurse, schueler, notizen, einstellungen
  datensatzId: string;
  feld: string; // z. B. zellen, endnoten, leistungen, mailDienst, datensatz, leitungGespraeche
  schluessel?: string; // Unterschlüssel, z. B. `leistungId:schuelerId`, Schüler-id, Feldname
  grund: KonfliktGrund;
  verworfen: unknown; // verworfene Fassung (bleibt wiederherstellbar)
  behalten: unknown; // geltende Fassung; undefined = gelöscht
}

export interface Konflikt extends KonfliktFund {
  id: string;
  erstellt: string;
}

export type KonfliktSammler = (k: KonfliktFund) => void;

export const konfliktGrund = (verworfen: unknown, behalten: unknown): KonfliktGrund =>
  behalten === undefined && verworfen !== undefined ? 'loeschung-gegen-aenderung' : 'konkurrierende-aenderung';

export function konfliktFingerabdruck(k: Pick<KonfliktFund, 'art' | 'datensatzId' | 'feld' | 'schluessel' | 'grund' | 'verworfen' | 'behalten'>): string {
  return JSON.stringify([k.art, k.datensatzId, k.feld, k.schluessel ?? '', k.grund, k.verworfen ?? null, k.behalten ?? null]);
}
export function konfliktId(k: KonfliktFund): string {
  return 'k-' + sha256Hex(konfliktFingerabdruck(k)).slice(0, 24);
}

/** Datensatz-Konflikt (z. B. Notiz gelöscht gegen Notiz bearbeitet) aus der Entscheidung ableiten. */
export interface StandDaten {
  geaendert: string;
  geloescht?: boolean;
  daten?: unknown;
}
export function datensatzKonflikt(
  art: string, id: string, aktion: 'uebernehmen' | 'behalten' | 'mischen' | 'nichts',
  lokal: StandDaten | undefined, ausstehend: boolean, fern: StandDaten
): KonfliktFund | null {
  if (art === 'konflikte' || aktion === 'nichts' || aktion === 'mischen') return null;
  const lokalGeloescht = !!lokal?.geloescht;
  const fernGeloescht = !!fern.geloescht;
  let verworfen: unknown;
  let behalten: unknown;
  if (aktion === 'uebernehmen') {
    if (!ausstehend || !lokal || lokalGeloescht) return null; // keine ungesendete lokale Bearbeitung
    if (fernGeloescht) {
      verworfen = lokal.daten; // lokale Bearbeitung gegen Löschung
      behalten = undefined;
    } else if (JSON.stringify(lokal.daten) !== JSON.stringify(fern.daten)) {
      verworfen = lokal.daten; // ältere lokale Bearbeitung durch neuere Fassung ersetzt
      behalten = fern.daten;
    } else return null;
  } else { // behalten
    if (!ausstehend) return null;
    if (lokalGeloescht && !fernGeloescht) {
      verworfen = fern.daten; // lokale Löschung gewinnt, fremde Bearbeitung wird aufbewahrt
      behalten = undefined;
    } else if (!lokalGeloescht && !fernGeloescht && lokal && fern.geaendert === lokal.geaendert &&
      JSON.stringify(lokal.daten) !== JSON.stringify(fern.daten)) {
      verworfen = fern.daten; // gleicher Zeitstempel: lokale Fassung gewinnt, fremde wird aufbewahrt
      behalten = lokal.daten;
    } else return null;
  }
  if (verworfen === undefined && behalten === undefined) return null;
  return { art, datensatzId: id, feld: 'datensatz', grund: konfliktGrund(verworfen, behalten), verworfen, behalten };
}

const kopie = <T>(x: T): T => (x === undefined ? x : JSON.parse(JSON.stringify(x)));

// Nur das betroffene Feld vergleichen. Änderungen an anderen Noten sind unabhängig.
function aktuellerWert(d: Daten, k: Konflikt): unknown {
  const liste = d[k.art as keyof Daten];
  const satz = k.art === 'einstellungen' ? d.einstellungen :
    Array.isArray(liste) ? (liste as unknown[]).find(x =>
      (x && typeof x === 'object' && 'id' in x ? x.id : x) === k.datensatzId) : undefined;
  if (k.feld === 'datensatz') return satz;
  const feld = (satz as Record<string, unknown> | undefined)?.[k.feld];
  if (k.schluessel === undefined) return feld;
  if (Array.isArray(feld)) return feld.find(x => (x?.id ?? x) === k.schluessel);
  return (feld as Record<string, unknown> | undefined)?.[k.schluessel];
}

export function konfliktVeraltet(d: Daten, k: Konflikt): boolean {
  return JSON.stringify(aktuellerWert(d, k)) !== JSON.stringify(k.behalten);
}

/** Setzt die verworfene Fassung eines Konflikts wieder in die Daten ein. Gibt einen Fehlertext oder null zurück. */
export function konfliktAnwenden(d: Daten, k: Konflikt): string | null {
  if (konfliktVeraltet(d, k)) return 'Der Eintrag wurde inzwischen geändert. Bitte prüfe ihn direkt. Die verworfene Fassung bleibt erhalten.';
  const wert = kopie(k.verworfen);
  if (k.art === 'konflikte') return 'Ein Konflikt kann nicht auf einen Konflikt angewendet werden.';
  if (k.art === 'einstellungen') {
    const feld = k.feld === 'datensatz' ? '' : k.feld;
    if (!feld) return 'Einstellung fehlt.';
    if (k.schluessel !== undefined && (d.einstellungen as any)[feld] && typeof (d.einstellungen as any)[feld] === 'object') {
      (d.einstellungen as any)[feld][k.schluessel] = wert;
    } else if (wert === undefined) delete (d.einstellungen as any)[feld];
    else (d.einstellungen as any)[feld] = wert;
    return null;
  }
  if (k.art === 'kurse') {
    const kurs = d.kurse.find((x) => x.id === k.datensatzId);
    if (!kurs) return 'Die Klasse zum Konflikt gibt es nicht mehr.';
    if (k.feld === 'zellen') {
      kurs.zellen ??= {};
      if (wert === undefined) delete (kurs.zellen as any)[k.schluessel!];
      else (kurs.zellen as any)[k.schluessel!] = wert;
      return null;
    }
    if (k.feld === 'endnoten') {
      kurs.endnoten ??= {};
      if (wert === undefined) delete (kurs.endnoten as any)[k.schluessel!];
      else (kurs.endnoten as any)[k.schluessel!] = wert;
      return null;
    }
    if (k.feld === 'leistungen') {
      const i = kurs.leistungen.findIndex((x) => x.id === k.schluessel);
      if (i >= 0) kurs.leistungen[i] = wert as any; else kurs.leistungen.push(wert as any);
      return null;
    }
    if (k.feld === 'schueler') {
      if (wert !== undefined && !kurs.schueler.includes(String(wert))) kurs.schueler.push(String(wert));
      return null;
    }
    if (k.feld === 'merker') {
      const liste = (kurs.merker ??= []);
      const i = liste.findIndex((x) => x.id === k.schluessel);
      if (wert === undefined) { if (i >= 0) liste.splice(i, 1); }
      else if (i >= 0) liste[i] = wert as any; else liste.push(wert as any);
      return null;
    }
    const karten = ['lernstoff', 'einschaetzungen', 'hausaufgaben', 'nVermerk', 'selbst'];
    if (karten.includes(k.feld)) {
      const karte = ((kurs as any)[k.feld] ??= {});
      if (wert === undefined) delete karte[k.schluessel!];
      else karte[k.schluessel!] = wert;
      return null;
    }
    if (wert === undefined) delete (kurs as any)[k.feld]; else (kurs as any)[k.feld] = wert;
    return null;
  }
  if (k.art === 'schueler') {
    const s = d.schueler.find((x) => x.id === k.datensatzId);
    if (!s) return 'Die Person zum Konflikt gibt es nicht mehr.';
    if (wert === undefined) delete (s as any)[k.feld]; else (s as any)[k.feld] = wert;
    return null;
  }
  const liste = (d as any)[k.art] as any[] | undefined;
  if (!Array.isArray(liste)) return `Die Datenart ${k.art} gibt es nicht.`;
  const id = k.datensatzId;
  const i = liste.findIndex((x) => (x && typeof x === 'object' ? String(x.id) : String(x)) === id);
  if (i >= 0) liste[i] = wert;
  else if (wert !== undefined) {
    // Für die alte Kennung kann auf dem Dienst ein Tombstone liegen; eine Bearbeitung mit derselben Kennung
    // wird dort abgelehnt (D-06). Die wiederhergestellte Fassung bekommt deshalb eine neue Kennung.
    let wieder = wert;
    if (wert && typeof wert === 'object' && !Array.isArray(wert) && 'id' in (wert as object)) {
      const alt = String((wert as any).id ?? id);
      wieder = { ...(wert as object), id: `${alt.slice(0, 220)}~w${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}` };
    }
    liste.push(wieder);
  }
  return null;
}

const kurz = (s: unknown, max = 80) => {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim();
  return t.length > max ? t.slice(0, max - 1) + '…' : t;
};

function zellText(w: any): string {
  if (w === undefined) return 'gelöscht';
  if (w === null) return 'leer';
  if (typeof w !== 'object') return String(w);
  if (w.status !== undefined) return w.status === 'offen' ? 'offen' : String(w.status);
  const teile: string[] = [];
  if (w.wert !== undefined) teile.push(String(w.wert));
  if (w.prozent !== undefined) teile.push(`${w.prozent} %`);
  if (w.gewicht !== undefined && w.wert === undefined) teile.push(`Gewicht ${w.gewicht}`);
  if (w.stern) teile.push(`Vermerk „${kurz(w.stern, 40)}“`);
  return teile.length ? teile.join(', ') : kurz(JSON.stringify(w));
}
function leistungText(w: any): string {
  if (w === undefined) return 'gelöscht';
  if (!w || typeof w !== 'object') return String(w);
  return `„${kurz(w.name ?? 'Leistung', 40)}“ (${w.art ?? w.gruppe ?? 'Leistung'}, Gewicht ${w.gewicht ?? 1})`;
}
function wertText(feld: string, w: any): string {
  if (w === undefined) return 'gelöscht';
  if (feld === 'zellen') return zellText(w);
  if (feld === 'leistungen') return leistungText(w);
  if (feld === 'endnoten') return String(w);
  if (feld === 'datensatz' && w && typeof w === 'object' && typeof w.text === 'string') return `„${kurz(w.text, 100)}“`;
  if (typeof w === 'object') return kurz(JSON.stringify(w), 140);
  return String(w);
}

/** Verständliche Beschreibung für die Konfliktliste: Titel, geltende und verworfene Fassung. */
export function konfliktBeschreiben(d: Daten | null, k: Konflikt): { titel: string; gilt: string; verworfen: string } {
  const person = (id: string) => {
    const s = d?.schueler.find((x) => x.id === id);
    return s ? `${s.vorname} ${s.nachname}`.trim() || id : id;
  };
  let titel = `${k.art}: ${k.datensatzId}`;
  if (k.art === 'kurse') {
    const kurs = d?.kurse.find((x) => x.id === k.datensatzId);
    const name = kurs ? kurs.name || kurs.klasse || k.datensatzId : k.datensatzId;
    if (k.feld === 'zellen') {
      const [lid, sid] = (k.schluessel ?? '').split(':');
      const l = kurs?.leistungen.find((x) => x.id === lid);
      titel = `Notenzelle · ${name} · ${l?.name ?? lid ?? 'Leistung'} · ${person(sid ?? '')}`;
    } else if (k.feld === 'endnoten') {
      titel = `Endnote · ${name} · ${person(k.schluessel ?? '')}`;
    } else if (k.feld === 'leistungen') {
      const l = (k.verworfen as any) ?? (k.behalten as any);
      titel = `Leistung · ${name} · ${l?.name ?? k.schluessel ?? ''}`;
    } else if (k.feld === 'schueler') {
      titel = `Schülerliste · ${name} · ${person(String(k.verworfen ?? k.schluessel ?? ''))}`;
    } else if (k.feld === 'datensatz') {
      titel = `Klasse · ${name}`;
    } else {
      titel = `Klasse · ${name} · ${k.feld}${k.schluessel ? ` · ${k.schluessel}` : ''}`;
    }
  } else if (k.art === 'schueler') {
    const s = d?.schueler.find((x) => x.id === k.datensatzId);
    const name = s ? `${s.vorname} ${s.nachname}`.trim() : k.datensatzId;
    titel = `Person · ${name} · ${k.feld === 'datensatz' ? 'Datensatz' : k.feld}`;
  } else if (k.art === 'notizen') {
    const n: any = (k.verworfen && typeof k.verworfen === 'object' ? k.verworfen : k.behalten) as any;
    const wer = n?.schuelerId ? ` für ${person(n.schuelerId)}` : '';
    titel = `Notiz${wer}${n?.datum ? ` · ${n.datum}` : ''}`;
  } else if (k.art === 'einstellungen') {
    titel = `Einstellung · ${k.feld}${k.schluessel ? ` · ${k.schluessel}` : ''}`;
  } else if (k.art === 'konflikte') {
    titel = 'Konflikt';
  } else if (k.feld === 'datensatz') {
    titel = `${k.art} · ${k.datensatzId}`;
  } else {
    titel = `${k.art} ${k.datensatzId} · ${k.feld}${k.schluessel ? ` · ${k.schluessel}` : ''}`;
  }
  return { titel, gilt: wertText(k.feld, d ? aktuellerWert(d, k) : k.behalten), verworfen: wertText(k.feld, k.verworfen) };
}
