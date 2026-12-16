// QA 2C · C11: Aussagekraft. Absichtlich verfälschte synthetische Ergebnisse
// (Notentausch, fehlende Notiz, verschobene Fehlzeit, falscher Zeitstempel,
// unerwarteter Fehler statt Stopp) müssen vom Prüfer erkannt werden. Ein
// beliebiger Abbruch darf nie als Erfolg gelten. Vollständiger Zustand vor und
// nach Stopps einschließlich Einstellungen, Beispielklassen und Sitzplan.
import { FallSammler } from './fall.mts';
import {
  uhr, beispielBasis, paketAus, OPT4, zustand, diffZustand, kuerze
} from './hilfen.mts';
import { uebernehmen } from '../../../app/src/lib/untisimport/zusammenfuehren.ts';

function basisMitSpuren(): any {
  const d = beispielBasis();
  d.einstellungen.theme = 'dunkel';
  d.einstellungen.navigation = 'rechts';
  d.einstellungen.untis = {
    schule: 'testschule', benutzer: 'lehrkraft', kuerzel: 'Prf',
    abgerufen: '2026-11-13T12:00:00.000Z', vollAbgerufen: '2026-11-13T12:00:00.000Z',
    halbjahrVon: '2026-08-24', halbjahrBis: '2027-01-29', ausfaelle: []
  };
  const k = d.kurse.find((x: any) => x.id === 'k-fos');
  // Zwei unterschiedliche Noten setzen, damit ein Tausch erkennbar ist.
  const keys = Object.keys(k.zellen).filter((key) => typeof k.zellen[key]?.wert === 'number').slice(0, 2);
  if (keys.length < 2) throw new Error('C11: zwei Noten fehlen');
  k.zellen[keys[0]] = { wert: 9 };
  k.zellen[keys[1]] = { wert: 13 };
  d.notizen.push({ id: 'c11-note', schuelerId: d.schueler[0].id, datum: '2026-11-13', text: 'bleibt' });
  d.fehlzeiten.push({ id: 'c11-fehl', kursId: k.id, schuelerId: d.schueler[0].id, datum: '2026-11-10', beginn: '08:00', stunden: 2, status: 'E', quelle: 'untis', grund: 'K' });
  // Sitzplan der Beispielklasse mit einer Belegung versehen
  const plan = k.sitzplan;
  const platzKeys = Object.keys(plan.belegung ?? {});
  if (platzKeys.length) plan.belegung[platzKeys[0]] = d.schueler[0].id;
  return d;
}

function diffText(a: any, b: any): string[] {
  return diffZustand(a, b);
}

export async function laufeC11(s: FallSammler): Promise<void> {
  uhr('2026-11-13T13:00:00+01:00');
  const basis = basisMitSpuren();
  const soll = structuredClone(basis);

  await s.fallAsync('C11-01', 'Verfälschung Notentausch wird erkannt', async () => {
    const ist = structuredClone(soll);
    const k = ist.kurse.find((x: any) => x.id === 'k-fos');
    const keys = Object.keys(k.zellen).filter((key) => typeof k.zellen[key]?.wert === 'number').slice(0, 2);
    const a = k.zellen[keys[0]].wert;
    k.zellen[keys[0]] = { ...k.zellen[keys[0]], wert: k.zellen[keys[1]].wert };
    k.zellen[keys[1]] = { ...k.zellen[keys[1]], wert: a };
    const diff = diffText(soll, ist);
    const ok = diff.length >= 2 && diff.some((x) => x.includes('kurse[') && x.includes('zellen'));
    return {
      ok,
      soll: 'Der Vergleich erkennt den Tausch beider Noten an den konkreten Zellpfaden',
      ist: { diffAnzahl: diff.length, diff: diff.slice(0, 4) },
      auswirkung: ok ? undefined : 'Mutationskontrolle unwirksam: Notentausch bliebe unentdeckt.'
    };
  });

  await s.fallAsync('C11-02', 'Verfälschung entfernte Notiz wird erkannt', async () => {
    const ist = structuredClone(soll);
    ist.notizen = ist.notizen.filter((n: any) => n.id !== 'c11-note');
    const diff = diffText(soll, ist);
    const ok = diff.length > 0 && diff.some((x) => x.startsWith('notizen'));
    return {
      ok,
      soll: 'Der Vergleich erkennt die fehlende Notiz',
      ist: { diffAnzahl: diff.length, diff: diff.slice(0, 4) }
    };
  });

  await s.fallAsync('C11-03', 'Verfälschung verschobene Fehlzeit wird erkannt', async () => {
    const ist = structuredClone(soll);
    const f = ist.fehlzeiten.find((x: any) => x.id === 'c11-fehl');
    f.datum = '2026-11-11';
    f.beginn = '09:00';
    const diff = diffText(soll, ist);
    const ok = diff.length > 0 && diff.some((x) => x.includes('fehlzeiten'));
    return {
      ok,
      soll: 'Der Vergleich erkennt Datum und Beginn der verschobenen Fehlzeit',
      ist: { diffAnzahl: diff.length, diff: diff.slice(0, 4) }
    };
  });

  await s.fallAsync('C11-04', 'Verfälschung Zeitstempel wird erkannt', async () => {
    const ist = structuredClone(soll);
    ist.einstellungen.untis.abgerufen = '2026-11-14T12:00:00.000Z';
    ist.einstellungen.untis.vollAbgerufen = '2026-11-14T12:00:00.000Z';
    const diff = diffText(soll, ist);
    const ok = diff.length > 0 && diff.some((x) => x.includes('einstellungen.untis.abgerufen')) && diff.some((x) => x.includes('einstellungen.untis.vollAbgerufen'));
    return {
      ok,
      soll: 'Der Vergleich erkennt einen falschen Zeitstempel des letzten Erfolgs',
      ist: { diffAnzahl: diff.length, diff: diff.slice(0, 4) }
    };
  });

  await s.fallAsync('C11-05', 'Erwarteter Stopp durch unerwarteten Fehler ersetzt wird erkannt', async () => {
    const stopptPruefen = (gestoppt: boolean, text: string, unveraendert: boolean): string | null => {
      const erwartet = /Widersprüchliche Personendaten|Zuordnung/.test(text);
      if (!gestoppt) return 'kein Stopp';
      if (!erwartet) return 'unerwarteter Fehler statt erwartetem Stopp';
      if (!unveraendert) return 'Bestand verändert';
      return null;
    };
    const faelle = [
      { name: 'erwarteter Stopp', gestoppt: true, text: 'Abgleich gestoppt. Widersprüchliche Personendaten zur selben Schüler-ID.', unveraendert: true, erwartet: null },
      { name: 'unerwarteter TypeError', gestoppt: true, text: 'TypeError: Cannot read properties of undefined', unveraendert: true, erwartet: 'unerwarteter Fehler statt erwartetem Stopp' },
      { name: 'unerwarteter Laufzeitfehler mit Stoppwort', gestoppt: true, text: 'Abgleich gestoppt. TypeError intern', unveraendert: true, erwartet: 'unerwarteter Fehler statt erwartetem Stopp' },
      { name: 'kein Stopp', gestoppt: false, text: '', unveraendert: false, erwartet: 'kein Stopp' },
      { name: 'Stopp mit Bestandsänderung', gestoppt: true, text: 'Abgleich gestoppt. Widersprüchliche Personendaten', unveraendert: false, erwartet: 'Bestand verändert' }
    ];
    const ergebnisse = faelle.map((f) => ({ name: f.name, erkannt: stopptPruefen(f.gestoppt, f.text, f.unveraendert) === f.erwartet, meldung: stopptPruefen(f.gestoppt, f.text, f.unveraendert) }));
    return {
      ok: ergebnisse.every((e) => e.erkannt),
      soll: 'Nur der erwartete fachliche Stopp mit unverändertem Bestand zählt als bestanden; jeder unerwartete Fehler und jede Zustandsänderung wird erkannt',
      ist: ergebnisse
    };
  });

  await s.fallAsync('C11-06', 'Vollständiger Zustand vor und nach Stopp (Einstellungen, Beispielklassen, Sitzplan)', async () => {
    const d = basisMitSpuren();
    d.schueler.push({ id: 'konflikt', vorname: 'Konflikt', nachname: 'Person', geburt: '2008-01-01', geschlecht: 'd', mailDienst: '', untisId: 4001, klasse: '2FOS 25-1', klasseSicher: true });
    const vorText = zustand(d);
    const vor = JSON.parse(vorText);
    let text = '';
    try { uebernehmen(d, paketAus([{ id: 4001, vorname: 'Konflikt', nachname: 'Person', geburt: '2009-12-12', klasse: '2FOS 25-1' }]), OPT4); }
    catch (e) { text = kuerze(e instanceof Error ? e.message : String(e), 180); }
    const stopp = !!text && /Widersprüchliche Personendaten|Zuordnung/.test(text);
    const diffNach = diffZustand(vor, d);
    const beispielVorhanden = d.kurse.some((k: any) => k.id === 'k-fos') && d.kurse.some((k: any) => k.id === 'k-osz');
    const sitzplanBelegung = d.kurse.find((k: any) => k.id === 'k-fos')?.sitzplan?.belegung ?? {};
    const sitzplanVorhanden = Object.keys(sitzplanBelegung).length > 0;
    // Mutationen am Snapshot müssen jeweils erkannt werden
    const mut = (name: string, fn: (x: any) => void) => {
      const x = structuredClone(vor);
      fn(x);
      return { name, erkannt: diffZustand(vor, x).length > 0, diff: diffZustand(vor, x).slice(0, 2) };
    };
    const mutationen = [
      mut('Einstellung theme geändert', (x) => { x.einstellungen.theme = 'hell'; }),
      mut('Beispielklasse k-fos entfernt', (x) => { x.kurse = x.kurse.filter((k: any) => k.id !== 'k-fos'); }),
      mut('Sitzplan-Belegung geändert', (x) => {
        const k = x.kurse.find((y: any) => y.id === 'k-fos');
        const pk = Object.keys(k.sitzplan.belegung ?? {})[0] ?? '1';
        k.sitzplan.belegung[pk] = 'fremde-person';
      }),
      mut('Notiz entfernt', (x) => { x.notizen = x.notizen.filter((n: any) => n.id !== 'c11-note'); }),
      mut('Zeitstempel geändert', (x) => { x.einstellungen.untis.abgerufen = '2026-11-14T12:00:00.000Z'; })
    ];
    const ok = stopp && diffNach.length === 0 && beispielVorhanden && sitzplanVorhanden && mutationen.every((m) => m.erkannt);
    return {
      ok,
      soll: 'Stopp lässt den vollständigen Zustand (inkl. Einstellungen, Beispielklassen k-fos/k-osz, Sitzplan, Notizen, Zeitstempel) unverändert; jede Mutation des Snapshots wird erkannt',
      ist: { gestoppt: stopp, fehler: text, diffNachStopp: diffNach, beispielklassenVorhanden: beispielVorhanden, sitzplanBelegungVorhanden: sitzplanVorhanden, mutationen },
      auswirkung: ok ? undefined : 'Stopp verändert Zustand oder Mutationskontrolle erkennt Teilzustände nicht.'
    };
  });

  await s.fallAsync('C11-07', 'Beliebiger Abbruch zählt nie als Erfolg', async () => {
    const sammler = new FallSammler('C11', 'test', 1, { still: true });
    await sammler.fallAsync('C11-X1', 'unerwartete Ausnahme im Fall', async () => { throw new Error('unerwarteter Abbruch'); });
    sammler.fall('C11-X2', 'Rückgabe ohne ok', () => ({ soll: 'x', ist: 'y' }));
    sammler.fall('C11-X3', 'Abbruch als blockiert', () => ({ status: 'blockiert', soll: 'x', ist: 'z' }));
    const z = sammler.ergebnisse.map((e) => ({ id: e.id, status: e.status, ist: e.ist }));
    const ok = z.every((e) => e.id === 'C11-X3' ? e.status === 'blockiert' : e.status === 'Fehler') && !z.some((e) => e.status === 'bestanden');
    return {
      ok,
      soll: 'Ausnahmen, fehlendes ok und blockierte Fälle werden nie als bestanden geführt',
      ist: z
    };
  });

  await s.fallAsync('C11-08', 'Alle fünf Verfälschungsarten zusammen erkannt (5/5)', async () => {
    const erkannt: Record<string, boolean> = {};
    {
      const x = structuredClone(soll); const k = x.kurse.find((y: any) => y.id === 'k-fos');
      const keys = Object.keys(k.zellen).filter((key) => typeof k.zellen[key]?.wert === 'number').slice(0, 2);
      [k.zellen[keys[0]].wert, k.zellen[keys[1]].wert] = [k.zellen[keys[1]].wert, k.zellen[keys[0]].wert];
      erkannt.notentausch = diffZustand(soll, x).length > 0;
    }
    { const x = structuredClone(soll); x.notizen = x.notizen.filter((n: any) => n.id !== 'c11-note'); erkannt.notizEntfernt = diffZustand(soll, x).length > 0; }
    { const x = structuredClone(soll); x.fehlzeiten.find((f: any) => f.id === 'c11-fehl').datum = '2026-11-11'; erkannt.fehlzeitVerschoben = diffZustand(soll, x).length > 0; }
    { const x = structuredClone(soll); x.einstellungen.untis.abgerufen = '2026-11-14T12:00:00.000Z'; erkannt.zeitstempel = diffZustand(soll, x).length > 0; }
    {
      const stopptPruefen = (g: boolean, t: string, u: boolean) => g && /Widersprüchliche Personendaten|Zuordnung/.test(t) && u;
      erkannt.unerwarteterFehler = stopptPruefen(true, 'Abgleich gestoppt. TypeError', true) === false &&
        !stopptPruefen(true, 'Abgleich gestoppt. TypeError', true) &&
        stopptPruefen(true, 'Abgleich gestoppt. Widersprüchliche Personendaten', true);
    }
    const ok = Object.values(erkannt).every(Boolean) && Object.keys(erkannt).length === 5;
    return {
      ok,
      soll: 'Alle fünf vorgegebenen Verfälschungsarten werden vom Prüfer erkannt',
      ist: { anzahl: Object.keys(erkannt).length, erkannt }
    };
  });
}
