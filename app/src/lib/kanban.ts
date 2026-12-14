import type { ProjektGruppe, ProjektKarte } from './typen.ts';

export const spalten = ['Offen', 'In Arbeit', 'Erledigt'] as const;
export function stand(karten: ProjektKarte[], heute: string) {
  const fertig = karten.filter(k => k.status === 'Erledigt').length;
  const faellig = karten.filter(k => k.status !== 'Erledigt' && k.termin && k.termin < heute).length;
  return { fertig, gesamt: karten.length, faellig };
}

export function materialLink(wert: string) {
  try {
    const url = new URL(wert);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch { return ''; }
}

// Rückgaben enthalten nur Statusänderungen. Weder Aufgabentexte noch Personen übernehmen.
export function rueckgabe(g: ProjektGruppe, daten: unknown) {
  if (!Array.isArray(daten) || !daten.length || daten.length > (g.karten?.length ?? 0)) return null;
  const gesehen = new Set<string>();
  const aenderungen: { karte: ProjektKarte; status: ProjektKarte['status'] }[] = [];
  for (const x of daten) {
    const karte = g.karten?.find(k => k.id === x?.id);
    if (!karte || gesehen.has(karte.id) || karte.version !== x.version || !spalten.includes(x.status)) return null;
    gesehen.add(karte.id);
    if (karte.status !== x.status) aenderungen.push({ karte, status: x.status });
  }
  return aenderungen;
}

const esc = (s: string) => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');

// Eigenständige Offline-Kopie. Ausschließlich explizit ausgewählte Felder dieser Gruppe ausgeben.
export function gruppenDatei(titel: string, g: ProjektGruppe, kn: (id: string) => string) {
  const karten = (g.karten ?? []).map(k => {
    const wer = k.person && g.mitglieder.includes(k.person) ? kn(k.person) : '';
    const link = materialLink(k.material);
    return `<article data-id="${esc(k.id)}" data-version="${esc(k.version)}" data-start="${esc(k.status)}">
      <strong>${esc(k.titel)}</strong>
      <p>${esc([wer,k.termin].filter(Boolean).join(' · '))}</p>
      ${link ? `<a href="${esc(link)}" target="_blank" rel="noreferrer">Material öffnen ↗</a>` : esc(k.material)}
      <select aria-label="Status für ${esc(k.titel)}">${spalten.map(s=>`<option ${s===k.status?'selected':''}>${s}</option>`).join('')}</select>
    </article>`;
  });
  return `<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titel)} · ${esc(g.name)}</title>
<style>
*{box-sizing:border-box}body{margin:4vw auto;padding:0 4vw;max-width:1600px;font:17px/1.45 system-ui;color:#18323a;background:#f6f7f5;overflow-wrap:anywhere}
main{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}section{border-top:4px solid #71808c}section+section{border-color:#ad7319}section:last-child{border-color:#117663}
article{background:white;border:1px solid #d5dfdd;padding:16px;border-radius:12px;margin-bottom:12px;white-space:pre-line}
button,select{font:inherit;border:1px solid #94aaa9;border-radius:8px;min-height:44px;padding:8px}select{display:block;width:100%;margin-top:12px;background:white;color:inherit}
button{color:white;background:#075e59;padding-inline:20px}button:disabled{opacity:.55}a{color:#075e59}
@media(max-width:700px){main{grid-template-columns:1fr}}
</style>
<h1>${esc(g.name)} · ${esc(titel)}</h1><p>${esc(g.thema)}</p>
<p>Ändert den Status eurer Aufgaben gemeinsam an diesem Gerät. Speichert eure Änderungen vor dem Schließen und gebt die JSON-Datei an die Lehrkraft zurück. Es gibt keinen automatischen Abgleich.</p>
<button disabled>Änderungen speichern</button>
<main>${spalten.map(s=>`<section><h2>${s}</h2>${karten.filter((_,i)=>g.karten![i].status===s).join('')}</section>`).join('')}</main>
<script>
const karten = [...document.querySelectorAll('article')], speichern = document.querySelector('button');
const stand = () => karten.filter(k=>k.querySelector('select').value!==k.dataset.start).map(k=>({id:k.dataset.id,version:k.dataset.version,status:k.querySelector('select').value}));
for(const k of karten){
  const feld=k.querySelector('select');
  feld.onchange=()=>{
    document.querySelectorAll('section')[feld.selectedIndex].append(k);
    feld.focus();
    speichern.disabled=!stand().length;
  };
}
speichern.onclick=()=>{
  const a=document.createElement('a');
  a.download='Kanban-Rückgabe.json';
  a.href=URL.createObjectURL(new Blob([JSON.stringify(stand())],{type:'application/json'}));
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
};
</script></html>`;
}
