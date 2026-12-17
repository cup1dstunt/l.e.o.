import { dabei } from './klassenzeiten.ts';
import type { LeitungGespraech, LeitungKlasse } from './typen.ts';
import { fehlprofil } from './klassenleitung.ts';

export function gespraechId(schule: string, k: LeitungKlasse, id: number) {
  if (!k.klasseId || !k.von || !id || k.schueler.filter(s => s.untisId === id).length !== 1) return '';
  return JSON.stringify([schule.trim().toLowerCase(), k.klasseId, k.von, id]);
}

export function bericht(k: LeitungKlasse, id: number, abgerufen: string) {
  if (!gespraechId('', k, id)) return null;
  const person = k.schueler.find(s => s.untisId === id)!;
  const stand = Number.isFinite(Date.parse(abgerufen))
    ? new Date(abgerufen).toLocaleDateString('sv-SE', { timeZone:'Europe/Berlin' }) : '';
  const profil = fehlprofil(k, id, abgerufen);
  const fehl = k.fehl.filter(f => f.untisId === id);
  const versp = k.versp.filter(v => v.untisId === id);
  const offen = [...new Set(fehl.filter(f => f.status === 'offen').map(f => f.datum))].sort();
  const sicher = !profil.unsicher && !k.planFehlt && k.liste === 'export' &&
    stand >= k.von && k.bis >= k.von && k.basis?.every(b => b.datum >= k.von && b.datum <= stand && b.datum <= k.bis);
  const gesamt = sicher ? profil.gesamt : null;
  const rest = k.geplant - k.gehalten;
  const termine = k.kommende ?? [];
  const restPerson = termine.reduce((n,b)=>n+(dabei(k,id,b.datum)?b.stunden:0),0);
  const geplant = (gesamt?.soll ?? 0) + restPerson;
  const szenario = gesamt && restPerson > 0 && rest > 0 && Number.isSafeInteger(k.geplant) &&
    termine.every(b => b.datum > (k.auswertung?.bis || stand) && b.datum <= k.bis && Number.isSafeInteger(b.stunden) && b.stunden > 0) &&
    new Set(termine.map(b => b.datum + '/' + b.beginn)).size === termine.length &&
    termine.reduce((n,b) => n+b.stunden,0) === rest ? gesamt.fehl / geplant : null;
  return {
    name: person.vorname + ' ' + person.nachname, stand, gesamt, szenario, geplant, offen,
    anzahl: versp.length, minuten: versp.reduce((n,v) => n+v.minuten,0),
    monate: sicher ? profil.monate : [], woche: sicher ? profil.woche : [],
    faecher: sicher && !profil.fachUnklar
      ? profil.faecher.sort((a,b) => (b.quote ?? 0)-(a.quote ?? 0) || b.fehl-a.fehl) : []
  };
}

const datum = (s: string) => s ? s.split('-').reverse().join('.') : 'unbekannt';
const prozent = (q: number | null) => q === null ? '–' : q.toLocaleString('de-DE',{style:'percent',maximumFractionDigits:1});
const esc = (s: string) => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');

// Alle variablen Texte ausschließlich in Textknoten. Vorschau und Ausdruck nutzen dasselbe Dokument.
export function druckblatt(k: LeitungKlasse, id: number, stand: string, g: LeitungGespraech, mitNotiz: boolean) {
  const r = bericht(k,id,stand);
  if (!r) return '';
  const z = r.gesamt;
  function balken(liste: ReturnType<typeof fehlprofil>['faecher']) {
    return liste.map(x => `<div class="reihe"><span>${esc(x.name)}</span><i style="width:${100*(x.quote ?? 0)}%"></i>
      <span>${x.fehl} / ${x.soll}</span><b>${prozent(x.quote)}</b></div>`).join('');
  }
  return `<!doctype html><html lang="de"><meta charset="utf-8"><title>Gesprächsbericht</title>
  <style>
    @page{size:A4;margin:16mm}
    body{font:10.5pt/1.45 system-ui,sans-serif;color:#193337;margin:24px;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
    @media print{body{margin:0}}
    header{border-bottom:2pt solid #146860;padding-bottom:10px}
    h1{font-size:18pt;margin:6px 0} h2{font-size:12pt;color:#146860;margin:15px 0 5px;break-after:avoid}
    small{font-size:9pt;color:#435659} p{margin:4px 0;white-space:pre-wrap}
    .paar{display:grid;grid-template-columns:1fr 1fr;gap:24px}
    .reihe{display:grid;grid-template-columns:minmax(5em,1fr) 1fr 5em 4em;align-items:center;text-align:right;gap:4px;break-inside:avoid;border-bottom:1px solid #dfe7e7;padding:3px 0}
    .reihe span:first-child{text-align:left}
    i{border-top:6px solid #18786f}
    @media screen and (max-width:640px){.paar{display:block}body{margin:14px}}
  </style>
  <header>L.E.O. · Klassenleitung · Gespräch am ${esc(datum(g.datum))}
    <h1>${esc(r.name)} · ${esc(k.name)}</h1>
    Halbjahr ${esc(datum(k.von))} – ${esc(datum(k.bis))} · Datenstand ${esc(datum(r.stand))}</header>
  <h2>Fehlzeiten im Halbjahr</h2>
  ${z ? `<b>${z.fehl} von ${z.soll} Stunden · ${prozent(z.quote)}</b>
    <p>${z.fehl-z.ue-z.offen} entschuldigt · ${z.ue} unentschuldigt · ${z.offen} offen</p>`
    : '<p>Die Daten sind unvollständig oder widersprüchlich. Quoten entfallen. Bitte in WebUntis prüfen.</p>'}
  <p>Verspätungen · ${r.anzahl} (${Number(r.minuten)} Minuten)</p>
  ${r.offen.length ? '<p>Entschuldigung offen für ' + r.offen.map(d=>esc(datum(d))).join(', ') + '</p>' : ''}
  ${z ? `<div class="paar"><div><h2>Verlauf nach Monat</h2>${balken(r.monate)}</div>
    <div><h2>Nach Wochentag</h2>${balken(r.woche)}</div></div>
    <h2>Fächer nach Fehlquote</h2>${balken(r.faecher) || 'Die Fachzuordnung ist unklar.'}
    <small>${k.auswertung ? 'Fehlstunden / Unterrichtsstunden bis '+esc(datum(k.auswertung.bis))+' · Bestätigte Zugehörigkeit '+k.auswertung.zeiten[id].map(z=>esc(datum(z.von))+' – '+esc(datum(z.bis))).join(', ') : 'Fehlstunden / Unterrichtsstunden laut Klassenplan bis zum Datenstand. Individuelle Ein- und Austritte sind nicht berücksichtigt.'}</small>
    ${r.szenario !== null ? `<h2>Szenario bei durchgehender Anwesenheit</h2>
      <p>Bleibt der Plan unverändert und kommen nach dem letzten ausgewerteten Tag keine Fehlstunden hinzu, liegt die Quote am Halbjahresende bei <b>${prozent(r.szenario)}</b> (${z.fehl} von ${r.geplant} Stunden).</p>` : ''}` : ''}
  ${mitNotiz && g.notiz ? '<h2>Gesprächsnotizen</h2><p>'+esc(g.notiz)+'</p>' : ''}
  <h2>Vereinbarungen</h2><p>${esc(g.vereinbarung) || '____________________________________'}</p>
  ${g.wieder ? '<p>Wiedervorlage am '+esc(datum(g.wieder))+'</p>' : ''}
  </html>`;
}
