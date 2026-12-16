// Gemeinsame Vorprüfung aller automatischen und manuellen Zuordnungen vor dem ersten Schreibzugriff.
// Die Prüfung arbeitet nur auf einem geplanten Modell und verändert keine Daten.
// Fehlermeldungen enthalten keine Personendaten; die Oberfläche darf Quellen und Feldnamen ergänzen.

export type ZuordnungsFeld =
  | 'vorname' | 'nachname' | 'geburt' | 'geschlecht' | 'klasse' | 'nta' | 'mail' | 'lusd' | 'abgang' | 'untisId';

export interface ZuordnungsAenderung {
  feld: ZuordnungsFeld;
  wert: string;
}

export interface ZuordnungsEintrag {
  art: 'bestehend' | 'neu';
  lokalId?: string;
  /** Primäre externe Kennung der Quelle, z. B. `untis:1501` oder `lusd:L-1001`. */
  externeIds?: string[];
  aenderungen?: ZuordnungsAenderung[];
  /** Kennzeichnet automatische Treffer/Neuanlagen, die identische Duplikate zusammenführen dürfen. */
  automatisch?: boolean;
  /** Frei wählbare Quelle für Hinweise in der Oberfläche, nie Teil der Fehlermeldung. */
  quelle?: string;
}

export type ZuordnungsKonfliktArt = 'mehrere_externe_ids' | 'feld_widerspruch' | 'kennung_belegt' | 'mehrfachneuanlage';

export interface ZuordnungsKonflikt {
  art: ZuordnungsKonfliktArt;
  lokalId?: string;
  externeIds?: string[];
  felder?: ZuordnungsFeld[];
  quellen?: string[];
  text: string;
}

export interface ZuordnungsPruefung {
  ok: boolean;
  konflikte: ZuordnungsKonflikt[];
}

export interface ZuordnungsBestand {
  lokaleIds?: Iterable<string>;
  externeIds?: Iterable<string>;
}

export const externeIdUntis = (id: number | string) => `untis:${id}`;
export const externeIdLusd = (lusd: string) => `lusd:${lusd.trim()}`;

const TEXTE: Record<ZuordnungsKonfliktArt, string> = {
  mehrere_externe_ids: 'Abgleich gestoppt. Mehrere externe Kennungen desselben Quellsystems sollen derselben lokalen Person zugeordnet werden. Bitte die Zuordnung prüfen und die Quelle bereinigen. Es wurde nichts übernommen.',
  feld_widerspruch: 'Abgleich gestoppt. Zwei Quellen ändern dasselbe Feld einer Person unterschiedlich. Bitte die Quellen prüfen. Es wurde nichts übernommen.',
  kennung_belegt: 'Abgleich gestoppt. Eine Kennung ist bereits belegt oder wird doppelt verwendet. Bitte die Zuordnung prüfen. Es wurde nichts übernommen.',
  mehrfachneuanlage: 'Abgleich gestoppt. Mehrere neue Personen verwenden dieselbe Kennung. Bitte die Zuordnung prüfen. Es wurde nichts übernommen.'
};

function quelleVon(e: ZuordnungsEintrag, ersatz: string): string {
  return e.quelle?.trim() || ersatz;
}

function texteGleich(a: string, b: string): boolean {
  return a.trim() === b.trim();
}

function systemVon(extern: string): { system: string; wert: string } {
  const trenner = extern.indexOf(':');
  return trenner < 0 ? { system: '', wert: extern } : { system: extern.slice(0, trenner), wert: extern.slice(trenner + 1) };
}

/**
 * Kennungen verschiedener Quellsysteme dürfen sich für dieselbe Person ergänzen (z. B. WebUntis-ID und LUSD-Code).
 * Innerhalb desselben Quellsystems darf es dagegen nur eine Kennung geben; zwei verschiedene Werte sind ein Konflikt.
 */
function externeKonflikt(gruppe: ZuordnungsEintrag[], lokalId: string): ZuordnungsKonflikt | undefined {
  const proSystem = new Map<string, { werte: Set<string>; quellen: Set<string> }>();
  const alle = new Set<string>();
  for (const [i, e] of gruppe.entries()) {
    const quelle = quelleVon(e, `Quelle ${i + 1}`);
    for (const extern of e.externeIds ?? []) {
      if (!extern) continue;
      alle.add(extern);
      const { system, wert } = systemVon(extern);
      if (!proSystem.has(system)) proSystem.set(system, { werte: new Set(), quellen: new Set() });
      proSystem.get(system)!.werte.add(wert);
      proSystem.get(system)!.quellen.add(quelle);
    }
  }
  const widerspruch = [...proSystem.entries()].filter(([, v]) => v.werte.size > 1);
  if (!widerspruch.length) return undefined;
  const quellen = new Set<string>();
  for (const [, v] of widerspruch) for (const q of v.quellen) quellen.add(q);
  return {
    art: 'mehrere_externe_ids', lokalId, externeIds: [...alle], quellen: [...quellen],
    text: TEXTE.mehrere_externe_ids
  };
}

/**
 * Prüft sämtliche geplanten Zuordnungen gemeinsam. Ein bestehender lokaler Datensatz darf höchstens
 * eine externe Kennung erhalten, und zwei Quellen dürfen dasselbe Feld nicht unterschiedlich setzen.
 * Neue Datensätze müssen eindeutige lokale und externe Kennungen haben.
 */
export function pruefeZuordnungsplan(eintraege: ZuordnungsEintrag[], bestand: ZuordnungsBestand = {}): ZuordnungsPruefung {
  const konflikte: ZuordnungsKonflikt[] = [];
  const vorhandeneLokal = new Set(bestand.lokaleIds ?? []);
  const vorhandeneExtern = new Set(bestand.externeIds ?? []);
  const bestehend = new Map<string, ZuordnungsEintrag[]>();
  const neue: ZuordnungsEintrag[] = [];

  for (const e of eintraege) {
    if (e.art === 'bestehend') {
      if (!e.lokalId) continue;
      if (!bestehend.has(e.lokalId)) bestehend.set(e.lokalId, []);
      bestehend.get(e.lokalId)!.push(e);
    } else {
      neue.push(e);
    }
  }

  // 1. Bestehende Personen: je Quellsystem höchstens eine Kennung, keine widersprüchlichen Feldwerte.
  for (const [lokalId, gruppe] of bestehend) {
    const externKonflikt = externeKonflikt(gruppe, lokalId);
    if (externKonflikt) konflikte.push(externKonflikt);
    const felder = new Map<ZuordnungsFeld, { wert: string; quellen: string[] }>();
    const feldKonflikt: ZuordnungsFeld[] = [];
    for (const e of gruppe) {
      const quelle = quelleVon(e, 'Quelle');
      for (const a of e.aenderungen ?? []) {
        const bisher = felder.get(a.feld);
        if (!bisher) {
          felder.set(a.feld, { wert: a.wert, quellen: [quelle] });
          continue;
        }
        if (!texteGleich(bisher.wert, a.wert)) {
          if (!feldKonflikt.includes(a.feld)) feldKonflikt.push(a.feld);
          if (!bisher.quellen.includes(quelle)) bisher.quellen.push(quelle);
        } else if (!bisher.quellen.includes(quelle)) {
          bisher.quellen.push(quelle);
        }
      }
    }
    if (feldKonflikt.length) {
      const beteiligt = new Set<string>();
      for (const f of feldKonflikt) for (const q of felder.get(f)?.quellen ?? []) beteiligt.add(q);
      konflikte.push({
        art: 'feld_widerspruch', lokalId, felder: feldKonflikt,
        quellen: [...beteiligt],
        text: TEXTE.feld_widerspruch
      });
    }
  }

  // 2. Dieselbe externe Kennung darf nicht zwei verschiedene bestehende Personen erhalten.
  const externeBestehend = new Map<string, Set<string>>();
  for (const e of eintraege) {
    if (e.art !== 'bestehend' || !e.lokalId) continue;
    for (const x of e.externeIds ?? []) {
      if (!x) continue;
      if (!externeBestehend.has(x)) externeBestehend.set(x, new Set());
      externeBestehend.get(x)!.add(e.lokalId);
    }
  }
  for (const [extern, ziele] of externeBestehend) {
    if (ziele.size <= 1) continue;
    const gruppe = eintraege.filter((e) => e.art === 'bestehend' && (e.externeIds ?? []).includes(extern));
    konflikte.push({
      art: 'kennung_belegt', externeIds: [extern],
      quellen: gruppe.map((e, i) => quelleVon(e, `Quelle ${i + 1}`)),
      text: TEXTE.kennung_belegt
    });
  }

  // 3. Neue Personen: eindeutige lokale IDs und externe Kennungen, auch gegen den Bestand und
  // bestehende Zuordnungen. Automatische identische Duplikate derselben neuen Person sind erlaubt.
  const bestehendLokal = new Set(bestehend.keys());
  const bestehendExtern = new Set<string>();
  for (const e of eintraege) if (e.art === 'bestehend') for (const x of e.externeIds ?? []) if (x) bestehendExtern.add(x);

  const neueNachLokal = new Map<string, ZuordnungsEintrag[]>();
  for (const e of neue) {
    const lokalId = e.lokalId ?? '';
    if (!neueNachLokal.has(lokalId)) neueNachLokal.set(lokalId, []);
    neueNachLokal.get(lokalId)!.push(e);
  }
  for (const [lokalId, gruppe] of neueNachLokal) {
    if (!lokalId || vorhandeneLokal.has(lokalId) || bestehendLokal.has(lokalId)) {
      konflikte.push({
        art: 'kennung_belegt', ...(lokalId ? { lokalId } : {}),
        quellen: gruppe.map((e, i) => quelleVon(e, `Quelle ${i + 1}`)),
        text: TEXTE.kennung_belegt
      });
      continue;
    }
    const manuell = gruppe.some((e) => !e.automatisch);
    if (gruppe.length > 1 && manuell) {
      konflikte.push({
        art: 'mehrfachneuanlage', lokalId,
        quellen: gruppe.map((e, i) => quelleVon(e, `Quelle ${i + 1}`)),
        text: TEXTE.mehrfachneuanlage
      });
      continue;
    }
    const externe = [...new Set(gruppe.flatMap((e) => e.externeIds ?? []).filter(Boolean))];
    const externKonflikt = externeKonflikt(gruppe, lokalId);
    if (externKonflikt) konflikte.push(externKonflikt);
    if (externe.some((x) => vorhandeneExtern.has(x) || bestehendExtern.has(x))) {
      konflikte.push({
        art: 'kennung_belegt', lokalId, externeIds: externe.filter((x) => vorhandeneExtern.has(x) || bestehendExtern.has(x)),
        quellen: gruppe.map((e, i) => quelleVon(e, `Quelle ${i + 1}`)),
        text: TEXTE.kennung_belegt
      });
    }
    // Felder derselben neuen Person müssen übereinstimmen (automatische Duplikate).
    const felder = new Map<ZuordnungsFeld, string>();
    const widerspruch: ZuordnungsFeld[] = [];
    for (const e of gruppe) {
      for (const a of e.aenderungen ?? []) {
        const alt = felder.get(a.feld);
        if (alt === undefined) felder.set(a.feld, a.wert);
        else if (!texteGleich(alt, a.wert) && !widerspruch.includes(a.feld)) widerspruch.push(a.feld);
      }
    }
    if (widerspruch.length) {
      konflikte.push({
        art: 'feld_widerspruch', lokalId, felder: widerspruch,
        quellen: gruppe.map((e, i) => quelleVon(e, `Quelle ${i + 1}`)),
        text: TEXTE.feld_widerspruch
      });
    }
  }

  // Dieselbe externe Kennung darf nicht in zwei verschiedenen neuen Datensätzen verwendet werden.
  const externeBesitzer = new Map<string, Set<string>>();
  for (const e of neue) {
    const lokalId = e.lokalId ?? '';
    for (const x of e.externeIds ?? []) {
      if (!x) continue;
      if (!externeBesitzer.has(x)) externeBesitzer.set(x, new Set());
      externeBesitzer.get(x)!.add(lokalId);
    }
  }
  for (const [extern, besitzer] of externeBesitzer) {
    if (besitzer.size <= 1) continue;
    const gruppe = neue.filter((e) => (e.externeIds ?? []).includes(extern));
    konflikte.push({
      art: 'mehrfachneuanlage', externeIds: [extern],
      quellen: gruppe.map((e, i) => quelleVon(e, `Quelle ${i + 1}`)),
      text: TEXTE.mehrfachneuanlage
    });
  }
  // Mehrfachneuanlagen mit derselben Kennung nicht doppelt melden.
  const gesehen = new Set<string>();
  const eindeutig = konflikte.filter((k) => {
    const key = `${k.art}|${k.lokalId ?? ''}|${(k.externeIds ?? []).join(',')}|${(k.felder ?? []).join(',')}`;
    if (gesehen.has(key)) return false;
    gesehen.add(key);
    return true;
  });
  return { ok: eindeutig.length === 0, konflikte: eindeutig };
}

/** Kurzer Text für eine Konfliktliste, ohne Personendaten. */
export function zuordnungsKonfliktText(pruefung: ZuordnungsPruefung): string | undefined {
  return pruefung.konflikte[0]?.text;
}
