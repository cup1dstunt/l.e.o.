// Kriterienraster für die mündlichen Leistungen (FB7, E110, Weg 2):
// Die Monatsnote kommt aus den Smileys. Sind es zu wenige (vergessen, Gruppenphase), bietet L.E.O. das Raster an,
// und dessen Ergebnis wird die Monatsnote. Freiwillig geht das Raster immer.
import type { Baustein, Daten, Kurs, Leistung, Profil, Raster, RasterEinschaetzung, RasterKriterium } from './typen.ts';
import { monatsVorschlag } from './rechnen.ts';
import { jeSchueler } from './nachschlagen.ts';

type Stufen4 = [string, string, string, string];
/** stufen: Beschreibung für die Lehrkraft (dritte Person). selbst: dieselben Stufen in Ich-Form für den Schülerbogen (E127). */
const k = (id: string, name: string, stufen: Stufen4, gewicht?: number, selbst?: Stufen4): RasterKriterium =>
  ({ id, name, stufen, ...(selbst ? { selbst } : {}), ...(gewicht ? { gewicht } : {}) });

/** Eingebaute Vorlagen (E112): höchstens 5 Kriterien, damit eine Einschätzung etwa 10 Sekunden dauert.
 *  Häufigkeit und Qualität der Beiträge sind getrennt, Qualität und Sprache zählen doppelt (E113, je Klasse änderbar).
 *  Hausaufgaben ist optional und je Klasse zuschaltbar. */
export const MAX_KRITERIEN = 5;

/** Ich-Sätze der Vorlagen bis 28.11.2026. Kopien mit genau diesen Texten werden beim Laden umgestellt (E127). */
const ICH = {
  beteiligung: ['Ich melde mich oft von selbst.', 'Ich beteilige mich regelmäßig.', 'Ich sage meist nur etwas, wenn ich gefragt werde.', 'Ich beteilige mich kaum.'] as Stufen4,
  qualitaet: ['Meine Beiträge sind treffend und bringen das Gespräch weiter.', 'Meine Beiträge sind meist richtig und sachbezogen.', 'Meine Beiträge sind oft ungenau oder kurz.', 'Meine Beiträge passen selten zum Thema.'] as Stufen4,
  arbeitsverhalten: ['Ich arbeite konzentriert, habe mein Material dabei und bin pünktlich.', 'Ich arbeite meist konzentriert, bin vorbereitet und selten zu spät.', 'Ich brauche oft Aufforderung, bin nicht vorbereitet oder komme manchmal zu spät.', 'Ich arbeite kaum mit, lenke andere ab oder komme oft zu spät.'] as Stufen4,
  zusammenarbeit: ['Ich übernehme Verantwortung in der Gruppe und helfe anderen.', 'Ich bringe mich in Gruppen ein.', 'Ich mache in Gruppen nur auf Aufforderung mit.', 'Ich bringe mich in Gruppen nicht ein.'] as Stufen4,
  sprache: ['Ich spreche flüssig, mit treffenden Wörtern und sicherer Grammatik.', 'Man versteht mich gut, Fehler stören kaum.', 'Ich spreche in kurzen, einfachen Sätzen, Fehler stören manchmal.', 'Mir fehlen oft die Wörter, man versteht mich schwer.'] as Stufen4,
  fachsprache: ['Ich nutze Fachbegriffe sicher und verstehe Aufgaben sofort.', 'Ich nutze Fachbegriffe meist richtig und verstehe das meiste.', 'Ich umschreibe Fachbegriffe und verstehe das Wichtigste.', 'Mir fehlen Fachbegriffe, Aufgaben verstehe ich oft nicht.'] as Stufen4
};
const LEHRKRAFT: Record<keyof typeof ICH, Stufen4> = {
  beteiligung: ['meldet sich oft von selbst', 'beteiligt sich regelmäßig', 'äußert sich meist nur auf Ansprache', 'beteiligt sich kaum'],
  qualitaet: ['Beiträge treffend, bringen das Gespräch weiter', 'Beiträge meist richtig und sachbezogen', 'Beiträge oft ungenau oder kurz', 'Beiträge passen selten zum Thema'],
  arbeitsverhalten: ['arbeitet konzentriert, hat Material dabei, ist pünktlich', 'arbeitet meist konzentriert, ist vorbereitet, selten zu spät', 'braucht oft Aufforderung, ist unvorbereitet oder manchmal zu spät', 'arbeitet kaum mit, lenkt andere ab oder kommt oft zu spät'],
  zusammenarbeit: ['übernimmt Verantwortung in der Gruppe, hilft anderen', 'bringt sich in Gruppen ein', 'macht in Gruppen nur auf Aufforderung mit', 'bringt sich in Gruppen nicht ein'],
  sprache: ['spricht flüssig, mit treffenden Wörtern und sicherer Grammatik', 'gut verständlich, Fehler stören kaum', 'kurze, einfache Sätze, Fehler stören manchmal', 'Wörter fehlen oft, schwer verständlich'],
  fachsprache: ['nutzt Fachbegriffe sicher, versteht Aufgaben sofort', 'nutzt Fachbegriffe meist richtig, versteht das meiste', 'umschreibt Fachbegriffe, versteht das Wichtigste', 'Fachbegriffe fehlen, versteht Aufgaben oft nicht']
};

const BETEILIGUNG = k('beteiligung', 'Beteiligung', LEHRKRAFT.beteiligung, undefined, ICH.beteiligung);
const QUALITAET = k('qualitaet', 'Qualität der Beiträge', LEHRKRAFT.qualitaet, 2, ICH.qualitaet);
const ARBEIT = k('arbeitsverhalten', 'Arbeitsverhalten', LEHRKRAFT.arbeitsverhalten, undefined, ICH.arbeitsverhalten);
const ZUSAMMEN = k('zusammenarbeit', 'Zusammenarbeit', LEHRKRAFT.zusammenarbeit, undefined, ICH.zusammenarbeit);
const HAUSAUFGABEN: RasterKriterium = { ...k('hausaufgaben', 'Hausaufgaben', ['immer vollständig und sorgfältig', 'meistens vollständig', 'oft lückenhaft', 'fast nie gemacht'], undefined,
  ['Meine Hausaufgaben sind immer vollständig und sorgfältig.', 'Meine Hausaufgaben sind meistens vollständig.', 'Meine Hausaufgaben sind oft lückenhaft.', 'Ich mache meine Hausaufgaben fast nie.']), optional: true };

/** Eigene Raster, die noch die alten Ich-Sätze einer Vorlage als Lehrkrafttext haben, auf die dritte Person umstellen.
 *  Die Ich-Sätze bleiben als Text für die Selbsteinschätzung erhalten. Selbst geschriebene Texte bleiben unberührt. */
export function rasterTexteUmstellen(raster: Raster[] = []): number {
  let n = 0;
  for (const r of raster) for (const b of r.bereiche) for (const kr of b.kriterien) {
    if (kr.selbst) continue;
    const art = (Object.keys(ICH) as (keyof typeof ICH)[]).find((a) => ICH[a].every((t, i) => kr.stufen[i] === t));
    if (!art) continue;
    kr.selbst = [...ICH[art]];
    kr.stufen = [...LEHRKRAFT[art]];
    n++;
  }
  return n;
}

export const VORLAGEN: Raster[] = [
  {
    id: 'v-englisch', name: 'Englisch mündlich', fach: 'Englisch', vorlage: true,
    bereiche: [
      { name: 'Beiträge', gewicht: 1, kriterien: [
        BETEILIGUNG, QUALITAET,
        k('sprache', 'Sprache', LEHRKRAFT.sprache, 2, ICH.sprache)
      ] },
      { name: 'Arbeitsweise', gewicht: 1, kriterien: [ARBEIT, ZUSAMMEN, HAUSAUFGABEN] }
    ]
  },
  {
    id: 'v-allgemein', name: 'Mündlich fachübergreifend', fach: '', vorlage: true,
    bereiche: [
      { name: 'Beiträge', gewicht: 1, kriterien: [
        BETEILIGUNG, QUALITAET,
        k('fachsprache', 'Fachsprache und Verstehen', LEHRKRAFT.fachsprache, 2, ICH.fachsprache)
      ] },
      { name: 'Arbeitsweise', gewicht: 1, kriterien: [ARBEIT, ZUSAMMEN, HAUSAUFGABEN] }
    ]
  }
];

export const STANDARD_MINDEST = 3;

/** Alle Raster: eigene zuerst, dann die Vorlagen. */
export const alleRaster = (d: Pick<Daten, 'einstellungen'>): Raster[] => [...(d.einstellungen.raster ?? []).filter((r) => r.art !== 'projekt'), ...VORLAGEN];

/** Raster der Klasse: eingestellt, sonst Vorlage passend zum Fach, sonst fachübergreifend.
 *  Eigene Raster gelten nur, wenn sie für die Klasse gewählt sind (eine neue Kopie ändert nichts still). */
export function rasterFuer(d: Pick<Daten, 'einstellungen'>, kurs: Kurs): Raster {
  const gewaehlt = kurs.muendlich?.rasterId && alleRaster(d).find((r) => r.id === kurs.muendlich!.rasterId);
  if (gewaehlt) return gewaehlt;
  const f = kurs.fach.toLowerCase();
  return VORLAGEN.find((r) => r.fach && f.includes(r.fach.toLowerCase())) ?? VORLAGEN[1];
}

/** Raster, mit dem eine Einschätzung gemacht wurde (falls es noch existiert), sonst das der Klasse. */
export function rasterDerEinschaetzung(d: Pick<Daten, 'einstellungen'>, kurs: Kurs, ein?: RasterEinschaetzung): Raster {
  return (ein && alleRaster(d).find((r) => r.id === ein.rasterId)) || rasterFuer(d, kurs);
}

export const mindestSmileys = (kurs: Kurs) => kurs.muendlich?.mindestSmileys ?? STANDARD_MINDEST;

/** Optionale Kriterien (z. B. Hausaufgaben) zählen nur, wenn die Klasse sie eingeschaltet hat. */
export const kriteriumAktiv = (kurs: Pick<Kurs, 'muendlich'>, kr: RasterKriterium) => !kr.optional || !!kurs.muendlich?.zusatz?.includes(kr.id);
export const aktiveKriterien = (kurs: Pick<Kurs, 'muendlich'>, r: Raster) => r.bereiche.flatMap((b) => b.kriterien).filter((kr) => kriteriumAktiv(kurs, kr));

export interface RasterErgebnis {
  schnitt: number | null; // gewichtete Stufe 1–4 (4 = beste)
  smiley: number | null; // umgerechnet auf die Smiley-Skala 1–5 (1 = beste)
  note: number | null; // Vorschlag für die Monatsnote im Profil der Klasse
  offen: number; // aktive Kriterien ohne Stufe
  weg: string[];
}

const fmt = (x: number) => x.toLocaleString('de-DE', { maximumFractionDigits: 2 });

/** Gewicht eines Kriteriums in der Klasse (E113): eigene Einstellung der Klasse, sonst aus dem Raster, sonst 1. */
export const kriteriumGewicht = (kurs: Pick<Kurs, 'muendlich'> | undefined, kr: RasterKriterium) => kurs?.muendlich?.gewichte?.[kr.id] ?? kr.gewicht ?? 1;

/**
 * Ergebnis einer Einschätzung (E113): gewichteter Durchschnitt der gewählten Stufen über die aktiven Kriterien.
 * Leere Kriterien und Gewicht 0 zählen nicht. Stufe 4 → Smiley 1, Stufe 1 → Smiley 5 (linear), danach wie die Smiley-Monatsnote (E68).
 */
export function rasterErgebnis(raster: Raster, stufen: Record<string, number>, profil: Profil, kurs?: Pick<Kurs, 'muendlich'>): RasterErgebnis {
  const weg: string[] = [];
  const ks = raster.bereiche.flatMap((b) => b.kriterien).filter((kr) => kriteriumAktiv(kurs ?? {}, kr));
  const gewertet = ks.filter((kr) => typeof stufen[kr.id] === 'number' && kriteriumGewicht(kurs, kr) > 0);
  const offen = ks.filter((kr) => typeof stufen[kr.id] !== 'number').length;
  const summe = gewertet.reduce((a, kr) => a + kriteriumGewicht(kurs, kr), 0);
  if (!summe) return { schnitt: null, smiley: null, note: null, offen, weg: ['Noch keine Stufe gewählt.'] };
  const schnitt = gewertet.reduce((a, kr) => a + stufen[kr.id] * kriteriumGewicht(kurs, kr), 0) / summe;
  weg.push(`Stufen × Gewicht: ${gewertet.map((kr) => `${kr.name} ${stufen[kr.id]} × ${fmt(kriteriumGewicht(kurs, kr))}`).join(' + ')}`);
  weg.push(`Geteilt durch die Summe der Gewichte ${fmt(summe)} = ${fmt(schnitt)}`);
  const smiley = 1 + ((4 - schnitt) * 4) / 3;
  weg.push(`Auf die Smiley-Skala: 1 + (4 − ${fmt(schnitt)}) × 4/3 = ${fmt(smiley)}`);
  const v = monatsVorschlag(profil, [smiley])!;
  weg.push(profil === 'FOS' ? `In Notenpunkte wie bei den Smileys: ${v.wert} Punkte` : `Monatsnote: ${v.wert}`);
  return { schnitt, smiley, note: v.wert, offen, weg };
}

export const einschaetzungSchluessel = (monat: string, sid: string) => `${monat}:${sid}`;

export function einschaetzungVon(kurs: Kurs, monat: string, sid: string): RasterEinschaetzung | undefined {
  return kurs.einschaetzungen?.[einschaetzungSchluessel(monat, sid)];
}

/** Smileys eines Schülers in einem Monat (Stufen 1–5). */
export const smileysImMonat = (d: Pick<Daten, 'mitarbeit'>, kursId: string, sid: string, monat: string) =>
  jeSchueler(d.mitarbeit, kursId, sid).filter((e) => e.zeit.startsWith(monat));

/** Belege je Kriterium aus dem Monat: Bausteine mit passendem Kriterium, Verspätungen bei Arbeitsverhalten bzw. Pünktlichkeit. */
export function belege(
  d: Pick<Daten, 'mitarbeit' | 'verspaetungen'>, bausteine: Baustein[], kursId: string, sid: string, monat: string, kriterium: RasterKriterium
): string[] {
  const name = kriterium.name.toLowerCase();
  const zaehler = new Map<string, number>();
  for (const e of smileysImMonat(d, kursId, sid, monat))
    for (const t of e.bausteine) {
      const b = bausteine.find((x) => x.text === t);
      if (b?.kriterium?.toLowerCase() === name) zaehler.set(t, (zaehler.get(t) ?? 0) + 1);
    }
  const out = [...zaehler.entries()].sort((a, b) => b[1] - a[1]).map(([t, n]) => `${n}× „${t}“`);
  if (name === 'pünktlichkeit' || name === 'arbeitsverhalten') {
    const v = jeSchueler(d.verspaetungen, kursId, sid).filter((x) => x.datum.startsWith(monat));
    const tage = v.map((x) => x.datum.slice(8, 10) + '.' + x.datum.slice(5, 7) + '.').sort().join(', ');
    out.push(v.length ? `${v.length}× zu spät, ${v.reduce((a, x) => a + x.minuten, 0)} Min. (${tage})` : 'keine Verspätung');
  }
  return out;
}

export const monatsName = (m: string) => new Date(m + '-01T12:00').toLocaleDateString('de-DE', { month: 'short' }).replace('.', '');
export const monatsNameLang = (m: string) => new Date(m + '-01T12:00').toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });

/** Feste Kennung der Monatsspalte (Zwei-Geräte-Test 08.12.2026): legen iPad und PC die Spalte für denselben Monat an,
 *  ist es nach dem Abgleich eine Spalte mit allen Noten statt zwei halbvoller. Nur falls belegt, eine zufällige. */
export const monatsId = (kurs: Pick<Kurs, 'leistungen'>, monat: string, neueId: () => string) =>
  kurs.leistungen.some((x) => x.id === `mn-${monat}`) ? neueId() : `mn-${monat}`;

/** Spalte für die Monatsnote suchen, auf Wunsch anlegen (wie „Monatsnote vorschlagen“ im Notenbuch). */
export function monatsSpalte(kurs: Kurs, monat: string, neueId?: () => string): Leistung | undefined {
  let l = kurs.leistungen.find((x) => x.gruppe === 'mitarbeit' && x.monat === monat);
  if (!l && neueId) {
    l = { id: monatsId(kurs, monat, neueId), name: monatsName(monat), art: 'Monatsnote', gruppe: 'mitarbeit', gewicht: 1, monat };
    // nach Monat einsortieren
    const ma = kurs.leistungen.filter((x) => x.gruppe === 'mitarbeit');
    const nach = ma.filter((x) => !x.monat || x.monat < monat).at(-1) ?? kurs.leistungen.filter((x) => x.gruppe !== 'mitarbeit').at(-1);
    kurs.leistungen.splice(nach ? kurs.leistungen.indexOf(nach) + 1 : kurs.leistungen.length, 0, l);
  }
  return l;
}

/** Leeres eigenes Raster bzw. Kopie einer Vorlage (neue ids, damit Einschätzungen eindeutig bleiben). */
export function rasterKopie(r: Raster, id: string): Raster {
  const kopie: Raster = JSON.parse(JSON.stringify(r));
  delete kopie.vorlage;
  kopie.id = id;
  kopie.name = r.vorlage ? r.name : `${r.name} (Kopie)`;
  return kopie;
}

// ---------- Vorbefüllen (FB7c, E165) ----------
export interface RasterVorschlag {
  stufe: 1 | 2 | 3 | 4;
  quelle: 'bausteine' | 'hausaufgaben' | 'smileys';
  text: string; // Begründung in einem Satz
}

/** Smiley-Stufe 1 (sehr gut) … 5 (sehr schwach) auf die Rasterstufe 4 (beste) … 1. */
export const smileyZuStufe = (s: number) => 4 - ((s - 1) * 3) / 4;
const runden4 = (x: number) => Math.min(4, Math.max(1, Math.round(x + 1e-9))) as 1 | 2 | 3 | 4;

/**
 * Vorschlag je aktivem Kriterium aus dem Monat (FB7c, E165). Die Lehrkraft bestätigt oder tippt um, nichts wird von selbst gesetzt.
 * - Bausteine, die dem Kriterium zugeordnet sind: Schnitt ihrer Smiley-Stufen, umgerechnet auf die Rasterstufe.
 * - Hausaufgaben: Anteil gemachter Hausaufgaben an den im Monat aufgegebenen (Lernstoff), unvollständig zählt halb.
 * - Sonst, wenn es Smileys gibt: der Smiley-Schnitt des Monats (schwächer, als solcher gekennzeichnet).
 * Kriterien ohne jeden Anhaltspunkt bekommen keinen Vorschlag.
 */
export function rasterVorschlaege(
  d: Pick<Daten, 'mitarbeit'>, kurs: Kurs, raster: Raster, bausteine: Baustein[], sid: string, monat: string
): Record<string, RasterVorschlag> {
  const raus: Record<string, RasterVorschlag> = {};
  const sm = smileysImMonat(d, kurs.id, sid, monat);
  const smSchnitt = sm.length ? sm.reduce((a, e) => a + e.stufe, 0) / sm.length : null;
  for (const kr of aktiveKriterien(kurs, raster)) {
    const name = kr.name.toLowerCase();
    if (kr.id === 'hausaufgaben' || name === 'hausaufgaben') {
      const aufgegeben = Object.entries(kurs.lernstoff ?? {}).filter(([datum, l]) => datum.startsWith(monat) && l?.hausaufgabe?.trim()).length;
      if (aufgegeben) {
        let fehlt = 0, teils = 0;
        for (const [k, st] of Object.entries(kurs.hausaufgaben ?? {})) {
          const [datum, s] = k.split(':');
          if (s === sid && datum.startsWith(monat)) { if (st === 'fehlt') fehlt++; else teils++; }
        }
        const anteil = Math.max(0, (aufgegeben - fehlt - teils / 2) / aufgegeben);
        const stufe = anteil >= 0.9 ? 4 : anteil >= 0.7 ? 3 : anteil >= 0.4 ? 2 : 1;
        raus[kr.id] = { stufe, quelle: 'hausaufgaben', text: `${aufgegeben} aufgegeben, ${fehlt ? `${fehlt}× ohne` : 'keine fehlte'}${teils ? `, ${teils}× unvollständig` : ''}` };
        continue;
      }
    }
    const treffer = sm.flatMap((e) => e.bausteine.map((t) => bausteine.find((b) => b.text === t)).filter((b): b is Baustein => b?.kriterium?.toLowerCase() === name));
    if (treffer.length) {
      const st = treffer.reduce((a, b) => a + smileyZuStufe(b.stufe), 0) / treffer.length;
      raus[kr.id] = { stufe: runden4(st), quelle: 'bausteine', text: `aus ${treffer.length} Baustein${treffer.length === 1 ? '' : 'en'}` };
    } else if (smSchnitt !== null) {
      raus[kr.id] = { stufe: runden4(smileyZuStufe(smSchnitt)), quelle: 'smileys', text: `aus dem Smiley-Schnitt (${sm.length})` };
    }
  }
  return raus;
}

/** Vorschläge in die leeren Kriterien übernehmen; schon gewählte Stufen bleiben. Gibt die Zahl der übernommenen zurück. */
export function vorschlaegeEinsetzen(stufen: Record<string, 1 | 2 | 3 | 4>, v: Record<string, RasterVorschlag>): number {
  let n = 0;
  for (const [kid, x] of Object.entries(v)) if (stufen[kid] === undefined) { stufen[kid] = x.stufe; n++; }
  return n;
}
