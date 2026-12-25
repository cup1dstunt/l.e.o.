// Ergebnisse einer Runde als Blatt zum Drucken oder „Als PDF speichern“ (E264). Reine Funktion, getestet in tests/ergebnisblatt.test.ts.
// Ohne `mitNamen` steht nur da, was auch die Tafel zeigen dürfte: keine Namen, nichts Ausgeblendetes, keine groben Wörter.
import { auswerten, artName, sichtbar, dialogImpulse, LINIE_POLE, FEEDBACK_STUFEN } from './mitmachen.ts';
import { rangliste } from './wettkampf.ts';
import type { MitAntwort, MitFrage, MitRaum } from './typen.ts';
import { mathe, graphSvg, graphFunktion, graphText, haeufigkeitSvg, boxplotSvg, zahlText } from '../../static/e/mathe.js';

const h = (t: unknown) => mathe(t); // Formeln auch auf dem Ausdruck (E308)
const n = (x: number) => x.toLocaleString('de-DE', { maximumFractionDigits: 2 });
const pz = (x: number) => `${Math.round(x * 100)} %`;
const tabelle = (zeilen: (string | number)[][], kopf?: string[]) =>
  `<table>${kopf ? `<tr>${kopf.map((k) => `<th>${h(k)}</th>`).join('')}</tr>` : ''}${zeilen.map((z) => `<tr>${z.map((x) => `<td>${h(x)}</td>`).join('')}</tr>`).join('')}</table>`;
const liste = (x: string[]) => (x.length ? `<ul>${x.map((t) => `<li>${h(t)}</li>`).join('')}</ul>` : '<p class="leise">Keine Beiträge.</p>');

function inhalt(raum: MitRaum, f: MitFrage, mitNamen: boolean): string {
  const e = auswerten(raum, f, true);
  const nameVon = (a: MitAntwort) => a.name ?? (a.platz >= 0 ? raum.namen[a.platz]?.name : undefined);
  const wer = (w: number) => { const a = f.antworten.find((x) => x.wer === w); return (a && nameVon(a)) || '?'; };
  const von = (text: string, a?: MitAntwort) => (mitNamen && a && nameVon(a) ? `${text} (${nameVon(a)})` : text);
  switch (e.art) {
    case 'balken': return tabelle(e.balken.map((b) => [b.text + (b.richtig ? ' ✓' : ''), b.zahl, pz(b.anteil)]))
      + (e.schnitt !== undefined ? `<p>Durchschnitt ${n(e.schnitt)}</p>` : '') + (e.richtigAnteil !== undefined ? `<p>${pz(e.richtigAnteil)} richtig</p>` : '');
    case 'woerter': return liste(e.woerter.map((w) => `${w.wort} (${w.zahl})`));
    case 'texte': return liste(f.antworten.filter((a) => sichtbar(raum, f, a)).map((a) => von(String(a.wert), a)));
    case 'zahlen': return e.zahlen.length ? `<p>${e.zahlen.map(n).join(' · ')}</p><p>von ${n(e.min!)} bis ${n(e.max!)}, Mitte ${n(e.mitte!)}${f.richtig !== undefined ? `, richtig: ${n(f.richtig)}` : ''}</p>` : liste([]);
    case 'ordnen': return tabelle(e.posten.map((p, i) => [(f.art === 'reihenfolge' ? `${i + 1}. ` : '') + p.text + (p.kategorie ? ` → ${p.kategorie}` : ''), pz(p.anteil)]), ['Lösung', 'richtig'])
      + (e.ganzRichtig !== undefined ? `<p>${pz(e.ganzRichtig)} ganz richtig</p>` : '');
    case 'themen': return tabelle(e.themen.map((t) => [t.text, mitNamen && !raum.anonym ? t.wer.map(wer).join(', ') : `${t.wer.length} von ${t.plaetze}`]), ['Thema', 'vergeben']);
    case 'galerie': return liste(f.antworten.filter((a) => sichtbar(raum, f, a)).map((a) => { const w = a.wert as { g?: string; t: string }; return von(w.g ? `${w.g}: ${w.t}` : w.t, a); }));
    case 'fragenbox': return liste(e.eintraege.map((x) => `▲ ${x.stimmen}  ${x.text}`));
    case 'feedback': return tabelle(e.kriterien.map((k) => [k.text, k.schnitt === undefined ? '–' : n(Math.round(k.schnitt * 10) / 10)]))
      + `<p class="leise">Schnitt von 1 (${h(FEEDBACK_STUFEN[0])}) bis 4 (${h(FEEDBACK_STUFEN[3])})</p>` + (mitNamen ? liste(e.texte.map((t) => t.text)) : '');
    case 'zufall': return `${haeufigkeitSvg(e.typ, e.summen)}<p>${e.versuche} Versuche · gestrichelt: Wahrscheinlichkeit</p>`;
    case 'daten': return e.kennzahlen ? `${boxplotSvg(e.werte)}<p>n = ${e.kennzahlen.n} · Mittelwert ${zahlText(e.kennzahlen.mittel)} · Median ${zahlText(e.kennzahlen.median)} · Quartile ${zahlText(e.kennzahlen.q1)} und ${zahlText(e.kennzahlen.q3)} · Minimum ${zahlText(e.kennzahlen.min)} · Maximum ${zahlText(e.kennzahlen.max)}</p>` : '<p>Keine Antworten.</p>';
    case 'graph': return graphSvg([...e.kurven.map((k) => ({ f: graphFunktion(e.typ, k), art: 'viele' as const })), { f: graphFunktion(e.typ, e.ziel), art: 'ziel' as const }])
      + `<p>Vorgabe: ${h(graphText(e.typ, e.ziel))} · ${e.getroffen} von ${e.anzahl} getroffen</p>`;
    case 'linie': return e.mitte === undefined ? liste([]) : `<p>Zustimmung im Schnitt ${Math.round(e.mitte)} % (0 = ${h(LINIE_POLE[0])}, 100 = ${h(LINIE_POLE[1])})${e.vMitte !== undefined ? `, vorher ${Math.round(e.vMitte)} %` : ''}</p>`;
    case 'bildpunkt': return `<p>${e.punkte.length} Markierungen (das Bild steht nicht auf dem Blatt)</p>`;
    case 'mindmap': return tabelle(e.aeste.map((a) => [a.titel, a.knoten.map((k) => k.text + (k.zahl > 1 ? ` × ${k.zahl}` : '')).join(', ')]));
    case 'escape': return `<p>${e.anzahl} Teams haben alle Schlösser geöffnet.</p>` + tabelle((f.optionen ?? []).map((t, i) => [t, f.antwortenSoll?.[i]?.split('|').join(' / ') ?? '']));
    case 'duell': return tabelle((f.optionen ?? []).map((t, i) => [t, f.antwortenSoll?.[i]?.split('|').join(' / ') ?? '', `${e.treffer[i]} von ${e.anzahl * 2}`]), ['Aufgabe', 'Lösung', 'richtig']);
    case 'dialog': return e.beitraege.length ? e.beitraege.map((b) => `<div class="kasten">${b.zeilen.map((z) => `${z.titel ? `<b>${h(z.titel)}</b>` : ''}<p>${h(z.text)}</p>`).join('')}</div>`).join('') : liste([]);
    case 'argumente': return e.spalten.map((s) => `<h3>${h(s.seite)}</h3>${liste(s.karten.map((k) => (k.beleg ? `${k.argument} – ${k.beleg}` : k.argument)))}`).join('');
    case 'vergleich': return tabelle(e.stellen.map((s, i) => [`${i + 1}. ${s.text}`, `${s.markiert} von ${e.anzahl}`, s.korrektur || (s.muster ? 'Musterbeleg' : '')]), ['Satz', 'markiert', 'Lösung']);
    case 'karten': return tabelle(e.karten.map((k) => [k.text, k.gruppen.map((g) => `${g.name}: ${g.n}`).join(', ')]));
    case 'budget': return tabelle(e.werte.map((w) => [w.text, `${w.punkte} Punkte`]));
    case 'teilpunkte': return tabelle(e.zeilen.map((z) => [(f.art === 'mehrfach' && z.richtig ? '✓ ' : '') + z.text.split('|').join(' / '), `${z.zahl} von ${e.anzahl}`]), [f.art === 'luecken' ? 'Lücke' : 'Antwort', f.art === 'luecken' ? 'richtig' : 'gewählt'])
      + (e.anzahl ? `<p>Ø ${n(e.mittel)} von ${e.maximum} Punkten</p>` : '');
    case 'partner': return (f.aufgeloest ? tabelle((f.karten ?? []).filter((k) => !k.beobachter).map((k) => [k.name, k.text, ...(f.art === 'rollen' ? [k.ziel ?? ''] : [])])) + (f.aufloesung ? `<p>${h(f.aufloesung)}</p>` : '') : '')
      + ('ziele' in e && e.ziele!.length ? tabelle([['ja', 2], ['teilweise', 1], ['nein', 0]].map(([t, z]) => [String(t), `${e.ziele!.filter((x) => x.z === z).length}×`]), ['Ziel erreicht?', 'Personen']) : '')
      + ('punkte' in e ? tabelle(e.punkte!.map((p) => [p.text, `${p.zahl}×`]), ['Beobachtet', 'wie oft']) + liste(e.kommentare!.map((k) => k.text)) : liste(e.loesungen!.map((l) => l.text)));
    case 'lesen': return `<p>${e.fertig} von ${e.personen.length} fertig</p>`;
  }
}

export function ergebnisHtml(raum: MitRaum, titel: string, datum: string, mitNamen: boolean): string {
  const fragen = raum.fragen.filter((f) => f.art !== 'einsatz');
  const rang = mitNamen && raum.wettkampf?.art === 'quiz' && raum.namen.length ? rangliste(raum) : [];
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>${h(titel)} ${h(datum)}</title><style>
@page{margin:16mm}body{font:11pt/1.45 system-ui,sans-serif;color:#1d2125;margin:0}h1{font-size:18pt;margin:0 0 2mm}h2{font-size:12pt;margin:7mm 0 2mm;break-after:avoid}h3{font-size:11pt;margin:3mm 0 1mm}
table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #ccc;padding:1.2mm 2mm;text-align:left;vertical-align:top}tr,li,.kasten{break-inside:avoid}ul{margin:1mm 0;padding-left:5mm}p{margin:1.5mm 0}.leise{color:#666}.kasten{border:1px solid #ccc;border-radius:2mm;padding:2mm;margin:2mm 0}
</style></head><body><h1>${h(titel)}</h1><p class="leise">${h(datum)} · ${fragen.length} ${fragen.length === 1 ? 'Frage' : 'Fragen'}${mitNamen ? ' · mit Namen, nur für dich' : ' · ohne Namen'}</p>
${fragen.map((f, i) => `<h2>${i + 1}. ${h(f.text)}</h2><p class="leise">${h(artName(f.art))} · ${f.antworten.length} ${f.antworten.length === 1 ? 'Antwort' : 'Antworten'}</p>${dialogImpulse[f.art] ? '<p class="leise">Nur freigegebene Beiträge.</p>' : ''}${inhalt(raum, f, mitNamen)}`).join('\n')}
${rang.length ? `<h2>Rangliste</h2>${tabelle(rang.map((p) => [p.platz, p.name, p.punkte]), ['Platz', 'Name', 'Punkte'])}` : ''}
</body></html>`;
}

/** Druckdialog für das Blatt: eigener unsichtbarer Rahmen, damit die Seite nicht mitgedruckt wird. */
export function blattDrucken(html: string) {
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0';
  f.srcdoc = html;
  f.onload = () => { f.contentWindow?.focus(); f.contentWindow?.print(); setTimeout(() => f.remove(), 60_000); };
  document.body.append(f);
}
