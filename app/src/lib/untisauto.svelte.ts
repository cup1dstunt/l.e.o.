import { geraeteKey } from './edition.ts';
import { geprueftUebernehmen, Pruefstopp } from './untisimport/datencheck.ts';
// Automatischer WebUntis-Abgleich im Browser (WU2). Liest nur, wie „Jetzt abgleichen“; Beispieldaten bleiben unangetastet.
// Kein Dialog: Änderungen kommen als Hinweisleiste. Fehler zeigt Heute deutlich (E207), ein abgelehnter Schlüssel
// hält den automatischen Abgleich an, bis die Lehrkraft ihn neu einträgt oder „Erneut versuchen“ tippt.
import { anmelden, fehlerMeldung, fehlerCode, untisUhr, type Zugang } from './untis';
import { uhr } from './abgleich';
import { holen, bekanntAus, KURZ_TAGE } from './untisimport';
import * as untisImport from './untisimport';
import { app, abgleich, abgleichen, speichern, zeige, geheimHolen, geheimSetzen, untisMerkerAblage } from './speicher.svelte';
import { leitungOpt } from './klassenleitung';
import { starteUntisAbgleich, ABGLEICH_LAEUFT, faellig, meldung, abgleichArt, tageZurueck, statusVorher, fehlerArt, anhalten, stammMerker, type FehlerArt } from './untisauto';
const stamm = stammMerker(untisMerkerAblage);
/** Nach einem Abgleich von Hand holt auch die Automatik die Stammlisten neu (E260). */
export const untisStammVergessen = () => stamm.vergessen();

export const MERK = 'leo-untis-zugang'; // Schule, Benutzer, Art (ohne Schlüssel), gemeinsam mit Mehr › WebUntis
const ZUGANG = 'untis-zugang'; // dasselbe in den Zugangsdaten des Kontos (E214)

/** Schule, Benutzer und Art der Anmeldung. Mit Verschlüsselung aus den Zugangsdaten des Kontos (kommen so auf jedes
 *  angemeldete Gerät), sonst aus diesem Browser. Ältere Geräte haben es nur im Browser: dann einmal ins Konto übernehmen. */
export function untisZugangLesen(): Partial<Zugang> {
  let lokal: Partial<Zugang> = {};
  try { lokal = JSON.parse(localStorage.getItem(geraeteKey(MERK)) ?? '{}'); } catch { /* privat */ }
  const d = app.d;
  if (!app.verschluesselt || !d) return lokal;
  const z = d.zugaenge?.find((x) => x.id === ZUGANG);
  if (z) { try { return JSON.parse(z.wert); } catch { return {}; } }
  if (lokal.schule && lokal.benutzer) geheimSetzen(ZUGANG, JSON.stringify({ schule: lokal.schule, benutzer: lokal.benutzer, art: lokal.art })).catch(() => {});
  return lokal;
}
export function untisZugangMerken(z: Pick<Zugang, 'schule' | 'benutzer' | 'art'>) {
  const text = JSON.stringify({ schule: z.schule, benutzer: z.benutzer, art: z.art });
  try { localStorage.setItem(geraeteKey(MERK), text); } catch { /* egal */ }
  if (app.verschluesselt) geheimSetzen(ZUGANG, text).catch(() => {});
}
const HALT = 'leo-untis-halt'; // abgelehnter Schlüssel bzw. falsche Uhr: übersteht Neuladen, gilt nur für dieses Gerät

// Gemerkt werden auch Abweisungen (E258), damit die lange Pause ein Neuladen übersteht
interface Halt { art: FehlerArt; fehler: string; seit: number; uhr?: number; zeit?: number; mal?: number }
function haltLesen(): Halt | null {
  try { return JSON.parse(localStorage.getItem(geraeteKey(HALT)) ?? 'null'); } catch { return null; }
}
const halt0 = typeof localStorage === 'undefined' ? null : haltLesen();

export const untisAuto = $state({
  laeuft: false, fehler: halt0?.fehler ?? '', versucht: '' as string, letzterFehler: halt0?.zeit ?? 0, abgewiesenMal: halt0?.mal ?? 0,
  art: (halt0?.art ?? '') as FehlerArt | '', // Art des letzten Fehlers (leer = kein Fehler)
  seit: halt0?.seit ?? 0, // erster Fehler dieser Serie (ms)
  uhrAbweichung: halt0?.uhr as number | undefined,
  schluesselHier: undefined as boolean | undefined // Schlüssel auf diesem Gerät gemerkt? (undefined = noch nicht geprüft)
});

/** Nach erfolgreicher Anmeldung (automatisch oder von Hand): Fehler und Halt vergessen. */
export function untisFehlerWeg() {
  untisAuto.fehler = ''; untisAuto.art = ''; untisAuto.seit = 0; untisAuto.letzterFehler = 0; untisAuto.abgewiesenMal = 0; untisAuto.uhrAbweichung = undefined;
  try { localStorage.removeItem(geraeteKey(HALT)); } catch { /* egal */ }
}

/** Fehler einer Anmeldung bzw. eines Abgleichs festhalten (auch von Hand unter Mehr › WebUntis). */
export function untisFehlerMerken(err: unknown, anmeldung: Zugang['art']) {
  const abw = untisUhr.abweichung ?? (uhr.abweichung || undefined);
  const art = fehlerArt(fehlerCode(err), anmeldung, abw);
  untisAuto.fehler = fehlerMeldung(err);
  if (!untisAuto.art) untisAuto.seit = Date.now();
  untisAuto.art = art;
  untisAuto.uhrAbweichung = abw;
  untisAuto.letzterFehler = Date.now();
  untisAuto.abgewiesenMal = art === 'abgewiesen' ? untisAuto.abgewiesenMal + 1 : 0;
  try {
    if (anhalten(art) || art === 'abgewiesen') localStorage.setItem(geraeteKey(HALT), JSON.stringify({ art, fehler: untisAuto.fehler, seit: untisAuto.seit, uhr: abw, zeit: untisAuto.letzterFehler, mal: untisAuto.abgewiesenMal } satisfies Halt));
    else localStorage.removeItem(geraeteKey(HALT));
  } catch { /* egal */ }
}

/** Ist auf diesem Gerät ein Schlüssel gemerkt? Neu nachsehen, z. B. nach dem Eintragen. */
export async function untisSchluesselPruefen(): Promise<boolean> {
  const hier = !!(await geheimHolen('untis').catch(() => null));
  untisAuto.schluesselHier = hier;
  return hier;
}

/** „Erneut versuchen“ auf Heute: Halt aufheben und gleich abgleichen, ohne die 30 Minuten abzuwarten. */
export async function untisErneut() {
  try { localStorage.removeItem(geraeteKey(HALT)); } catch { /* egal */ }
  untisAuto.letzterFehler = 0;
  await untisAutoVersuchen(true);
}


export async function untisAutoVersuchen(erzwingen = false): Promise<void> {
  const d = app.d;
  if (!d) return;
  if (untisAuto.schluesselHier === undefined) await untisSchluesselPruefen();
  if (app.d !== d) return;
  const z = untisZugangLesen();
  if (!z.schule || !z.benutzer) return;
  const lage = {
    an: erzwingen || d.einstellungen.untisAuto !== false,
    zugangGemerkt: true,
    erstUebernahme: !!d.einstellungen.untis,
    online: typeof navigator === 'undefined' || navigator.onLine !== false,
    laeuft: untisAuto.laeuft,
    abgerufen: erzwingen ? undefined : d.einstellungen.untis?.abgerufen,
    letzterFehler: untisAuto.letzterFehler,
    abgewiesenMal: untisAuto.abgewiesenMal,
    angehalten: anhalten(untisAuto.art) && !!haltLesen()
  };
  if (!faellig(lage)) return;
  // E260: Erst den eigenen Server fragen, ob ein anderes Gerät gerade abgeglichen hat. Dann nicht noch einmal WebUntis.
  if (!erzwingen && abgleich.verbunden && lage.online) {
    await abgleichen();
    if (app.d !== d || !faellig({ ...lage, abgerufen: d.einstellungen.untis?.abgerufen, laeuft: untisAuto.laeuft })) return;
  }
  await starteUntisAbgleich(d, () => automatischAbgleichen(d, z));
}

async function automatischAbgleichen(d: NonNullable<typeof app.d>, z: Partial<Zugang>) {
  if (!z.schule || !z.benutzer) return;
  untisAuto.laeuft = true;
  try {
    const geheim = await geheimHolen('untis');
    untisAuto.schluesselHier = !!geheim;
    if (!geheim) return; // Schlüssel nicht gemerkt: nur von Hand (Heute warnt, wenn der Stand alt wird)
    const sz = await anmelden({ schule: z.schule, benutzer: z.benutzer, art: z.art ?? 'schluessel', geheim });
    try {
      // einmal am Tag das ganze Halbjahr, sonst nur die letzten Wochen (E119)
      const kurz = abgleichArt(d.einstellungen.untis?.vollAbgerufen) === 'kurz';
      const paket = await holen(await stamm.mit(sz, `${z.schule}|${z.benutzer}`), () => {}, { bekannt: bekanntAus(d), leitung: leitungOpt(d.einstellungen), ohneEintraege: true, ...(kurz ? { ab: tageZurueck(KURZ_TAGE) } : {}) });
      const ziel = app.d;
      if (!ziel || ziel !== d) return; // inzwischen gesperrt
      await stamm.sichern();
      untisFehlerWeg(); // Verbindung steht: eine frühere Abweisung zählt nicht mehr
      // Automatik darf niemals eine Identität oder Korrektur bestätigen: vor jeder Änderung anhalten.
      const konflikte = untisImport.identitaetsKonflikte?.(ziel, paket) ?? [];
      if (konflikte.length) {
        await stamm.vergessen(); // nächstes Mal mit frischen Listen prüfen
        untisAuto.fehler = 'Personen prüfen · Der automatische Abgleich hat vor jeder Änderung gestoppt. Bitte unter Mehr › WebUntis die Konflikte einzeln bestätigen, als andere Person anlegen oder verwerfen. Der bisherige Stand bleibt erhalten.';
        untisAuto.letzterFehler = Date.now();
        zeige(untisAuto.fehler);
        return;
      }
      const unsere = ziel.fehlzeiten.filter((f) => f.quelle === 'untis');
      const vorher = { fehlzeiten: unsere.length, offen: unsere.filter((f) => f.status === 'offen').length,
        verspaetungen: ziel.verspaetungen.filter((v) => v.quelle === 'untis').length, status: statusVorher(ziel.fehlzeiten) };
      const e = geprueftUebernehmen(ziel, paket, { beispielEntfernen: false, benutzer: z.benutzer, schule: z.schule });
      speichern();
      untisFehlerWeg();
      const text = meldung(vorher, e, ziel.fehlzeiten);
      if (text) zeige(text);
    } finally { await sz.abmelden(); }
  } catch (err) {
    await stamm.vergessen(); // ein gemerkter Stand darf keinen Fehler für den ganzen Tag festhalten
    if (err instanceof Pruefstopp) {
      untisAuto.fehler = 'Datencheck · Der bisherige Stand bleibt erhalten. Bitte unter Mehr › WebUntis manuell abgleichen.';
      untisAuto.letzterFehler = Date.now();
      zeige(untisAuto.fehler);
      return;
    }
    untisFehlerMerken(err, z.art ?? 'schluessel');
  } finally {
    untisAuto.versucht = new Date().toISOString();
    untisAuto.laeuft = false;
  }
}

/**
 * Von Hand anmelden und abgleichen (Seite Anmeldungen, E188): merkt Schule, Benutzer und auf Wunsch den Schlüssel
 * wie Mehr › WebUntis und gleicht danach einmal ab. Rückgabe: Ergebnis der Übernahme.
 */
export async function untisAnmeldenUndAbgleichen(z: Zugang, merken: boolean, beispielEntfernen: boolean, schritt: (t: string) => void = () => {}) {
  const d = app.d;
  if (!d) throw new Error('Nicht entsperrt.');
  const lauf = starteUntisAbgleich(d, () => anmeldenUndLaden(d, z, merken, beispielEntfernen, schritt));
  if (!lauf) throw new Error(ABGLEICH_LAEUFT);
  return lauf;
}

async function anmeldenUndLaden(d: NonNullable<typeof app.d>, z: Zugang, merken: boolean, beispielEntfernen: boolean, schritt: (t: string) => void) {
  untisZugangMerken(z);
  await stamm.vergessen(); // von Hand: alles frisch, auch für die nächsten automatischen Abgleiche (E260)
  await geheimSetzen('untis', merken ? z.geheim : null);
  untisAuto.schluesselHier = merken;
  schritt('Anmeldung');
  let sz;
  try { sz = await anmelden(z); } catch (err) { untisFehlerMerken(err, z.art); throw err; }
  try {
    const paket = await holen(sz, schritt, { bekannt: bekanntAus(d), leitung: leitungOpt(d.einstellungen) });
    schritt('Übernehmen');
    if (app.d !== d) throw new Error('Daten wurden inzwischen gesperrt oder gewechselt.');
    const e = geprueftUebernehmen(d, paket, { beispielEntfernen, benutzer: z.benutzer, schule: z.schule }, text => window.confirm(text));
    speichern();
    untisFehlerWeg();
    return e;
  } finally { await sz.abmelden(); }
}
