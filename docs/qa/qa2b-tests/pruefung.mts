// QA 2A DeepSeek: kleine Pruefhilfe mit Fehlerstatus. Jede verletzte Zusicherung zaehlt als Fehler.

export interface PruefZeile {
  id: string;
  name: string;
  ok: boolean;
  ist: string;
  soll: string;
}

export function pruefer(titel: string) {
  const zeilen: PruefZeile[] = [];
  const kurz = (x: unknown, max = 700) => {
    let s: string;
    try { s = typeof x === 'string' ? x : JSON.stringify(x); } catch { s = String(x); }
    if (s === undefined) s = String(x);
    return s.length > max ? s.slice(0, max) + '...' : s;
  };
  const eintrag = (id: string, name: string, ok: boolean, ist: unknown, soll: unknown) => {
    const z: PruefZeile = { id, name, ok, ist: kurz(ist), soll: kurz(soll) };
    zeilen.push(z);
    if (!ok) console.log(`FEHLER [${id}] ${name} | ist=${kurz(ist)} | soll=${kurz(soll)}`);
    else console.log(`OK     [${id}] ${name}`);
    return ok;
  };
  const gleich = (id: string, name: string, ist: unknown, soll: unknown) => {
    const a = JSON.stringify(ist), b = JSON.stringify(soll);
    return eintrag(id, name, a === b, ist, soll);
  };
  const wahr = (id: string, name: string, ist: boolean, hinweis = '') =>
    eintrag(id, name + (hinweis ? ' (' + hinweis + ')' : ''), !!ist, !!ist, true);
  const ende = () => {
    const fehl = zeilen.filter((z) => !z.ok);
    console.log(`\n${titel}: ${zeilen.length - fehl.length} ok, ${fehl.length} Fehler`);
    return { titel, zeilen, ok: zeilen.length - fehl.length, fehl: fehl.length };
  };
  return { eintrag, gleich, wahr, ende, zeilen };
}

export function enthaeltPersonendaten(text: string, personen: { vorname: string; nachname: string; geburt?: string }[], ids: number[] = []): string[] {
  const treffer: string[] = [];
  const quelle = text ?? '';
  // Nur ganze Namensteile suchen: "Gleich" steckt sonst in "Abgleich".
  const ganz = (wort: string) => {
    const esc = wort.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?<![A-Za-zÄÖÜäöüß])${esc}(?![A-Za-zÄÖÜäöüß])`, 'i').test(quelle);
  };
  for (const p of personen) {
    for (const w of [p.vorname, p.nachname, `${p.vorname} ${p.nachname}`]) {
      if (w && ganz(w)) treffer.push(w);
    }
    if (p.geburt && quelle.includes(p.geburt)) treffer.push(p.geburt);
  }
  for (const id of ids) {
    const esc = String(id).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`(?<!\\d)${esc}(?!\\d)`).test(quelle)) treffer.push(String(id));
  }
  return [...new Set(treffer)];
}

export function formFehler(e: unknown): string {
  if (e instanceof Error) return e.message;
  return String(e);
}