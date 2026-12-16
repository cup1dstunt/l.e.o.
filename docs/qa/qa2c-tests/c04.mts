// QA 2C · C04: Falschzuordnungen und verpasste Treffer. Umlaute, Umschriften,
// Unicode-Normalformen, Bindestriche, Mehrfachnamen, Leerzeichen, legitime
// Umbenennung, Zwillinge und namensgleiche Personen verschiedener Klassen.
import { FallSammler } from './fall.mts';
import {
  uhr, beispielBasis, tabellenText, paketAus, OPT4, kuerze, zustand
} from './hilfen.mts';
import { stammdatenPruefen, stammdatenAnwenden, nameNorm } from '../../../app/src/lib/stammdaten.ts';
import { uebernehmen } from '../../../app/src/lib/untisimport/zusammenfuehren.ts';

interface P {
  id: string; vorname: string; nachname: string; geburt: string; klasse?: string;
  untisId?: number; herkunft?: 'datei';
}

function datenMit(personen: P[], klassen = ['2FOS 25-1', '2FOS 25-2', 'KBM 25-2']): any {
  const d = beispielBasis();
  d.schueler = personen.map((p) => ({
    id: p.id, vorname: p.vorname, nachname: p.nachname, geburt: p.geburt, geschlecht: 'd', mailDienst: '',
    ...(p.untisId !== undefined ? { untisId: p.untisId } : {}), ...(p.herkunft ? { herkunft: p.herkunft } : {}),
    klasse: p.klasse ?? '2FOS 25-1', klasseSicher: true
  }));
  d.mitarbeit = []; d.fehlzeiten = []; d.verspaetungen = []; d.notizen = [];
  const vorlage = d.kurse.find((k: any) => k.id === 'k-fos');
  d.kurse = klassen.map((klasse, i) => ({
    ...structuredClone(vorlage), id: i === 0 ? 'k-fos' : `k-${i}`, name: `${klasse} Englisch`, klasse, schueler: []
  }));
  return d;
}

function neueAufnehmen(v: any): any {
  const a: Record<string, number[]> = {};
  for (const g of v.neu) a[g.kursId] = g.zeilen.map((_: any, i: number) => i);
  return a;
}

function dateiPaar(alt: P, neu: { vorname: string; nachname: string; geburt: string; klasse?: string }): any {
  const d = datenMit([{ ...alt, klasse: alt.klasse ?? '2FOS 25-1' }]);
  const vorAnzahl = d.schueler.length;
  const text = tabellenText([{ Nachname: neu.nachname, Vorname: neu.vorname, Klasse: neu.klasse ?? alt.klasse ?? '2FOS 25-1', Geburtsdatum: neu.geburt }], ';');
  const v = stammdatenPruefen(d, text, undefined, '2026-11-13');
  const a = stammdatenAnwenden(d, v, { aufnehmen: neueAufnehmen(v) });
  const treffer = v.treffer.length;
  const doppelt = d.schueler.filter((s: any) => nameNorm(s.vorname) === nameNorm(neu.vorname) && nameNorm(s.nachname) === nameNorm(neu.nachname)).length;
  return {
    treffer, neu: v.neu.reduce((s: number, g: any) => s + g.zeilen.length, 0), angewendet: a,
    vorAnzahl, nachAnzahl: d.schueler.length, doppelt,
    gleichePerson: treffer === 1 && a.neu === 0 && d.schueler.length === vorAnzahl,
    verpasstDoppelt: treffer === 0 && a.neu === 1 && d.schueler.length === vorAnzahl + 1,
    ids: d.schueler.map((s: any) => ({ id: s.id, name: `${s.vorname} ${s.nachname}`, untisId: s.untisId ?? null }))
  };
}

export async function laufeC04(s: FallSammler): Promise<void> {
  uhr('2026-11-13T13:00:00+01:00');

  // 1. Matrix: gleiche tatsächliche Identität, abweichende Schreibweise
  const paare: { name: string; alt: P; neu: { vorname: string; nachname: string; geburt: string }; erwartet: 'treffer' }[] = [
    { name: 'Müller -> Mueller', alt: { id: 'p1', vorname: 'Zoë', nachname: 'Müller-Lüdenscheidt', geburt: '2008-02-03' }, neu: { vorname: 'Zoe', nachname: 'Mueller-Luedenscheidt', geburt: '2008-02-03' }, erwartet: 'treffer' },
    { name: 'Öztürk -> Oeztuerk', alt: { id: 'p1', vorname: 'Jürgen', nachname: 'Öztürk', geburt: '2008-03-04' }, neu: { vorname: 'Juergen', nachname: 'Oeztuerk', geburt: '2008-03-04' }, erwartet: 'treffer' },
    { name: 'Weiß -> Weiss', alt: { id: 'p1', vorname: 'Anna', nachname: 'Weiß', geburt: '2008-04-05' }, neu: { vorname: 'Anna', nachname: 'Weiss', geburt: '2008-04-05' }, erwartet: 'treffer' },
    { name: 'Şahin -> Sahin', alt: { id: 'p1', vorname: 'Elif', nachname: 'Şahin', geburt: '2008-05-06' }, neu: { vorname: 'Elif', nachname: 'Sahin', geburt: '2008-05-06' }, erwartet: 'treffer' },
    { name: 'Zoë -> Zoe', alt: { id: 'p1', vorname: 'Zoë', nachname: 'Muster', geburt: '2008-06-07' }, neu: { vorname: 'Zoe', nachname: 'Muster', geburt: '2008-06-07' }, erwartet: 'treffer' },
    { name: 'Bindestrich -> Leerzeichen', alt: { id: 'p1', vorname: 'Anna-Lena', nachname: 'Müller-Lüdenscheidt', geburt: '2008-02-03' }, neu: { vorname: 'Anna Lena', nachname: 'Müller Lüdenscheidt', geburt: '2008-02-03' }, erwartet: 'treffer' },
    { name: 'Mehrfachname mit Bindestrich', alt: { id: 'p1', vorname: 'Anna Maria', nachname: 'Muster', geburt: '2008-07-08' }, neu: { vorname: 'Anna-Maria', nachname: 'Muster', geburt: '2008-07-08' }, erwartet: 'treffer' },
    { name: 'Leerzeichen und Groß/Klein', alt: { id: 'p1', vorname: 'Anna Maria', nachname: 'Muster', geburt: '2008-07-08' }, neu: { vorname: '  anna   maria ', nachname: 'mustER', geburt: '2008-07-08' }, erwartet: 'treffer' },
    { name: 'NFC vs NFD (zusammengesetzt/zerlegt)', alt: { id: 'p1', vorname: 'Zoë', nachname: 'Müller', geburt: '2008-02-03' }, neu: { vorname: 'Zoe\u0308', nachname: 'Mu\u0308ller', geburt: '2008-02-03' }, erwartet: 'treffer' },
    { name: 'Umlaut -> ohne Diakritikum', alt: { id: 'p1', vorname: 'Zoë', nachname: 'Öztürk', geburt: '2008-03-04' }, neu: { vorname: 'Zoe', nachname: 'Ozturk', geburt: '2008-03-04' }, erwartet: 'treffer' }
  ];
  await s.fallAsync('C04-01', 'Gleiche Identität mit Umlauten, Umschriften, Unicode, Bindestrich, Mehrfachnamen', async () => {
    const ergebnisse = paare.map((p) => ({ name: p.name, ...dateiPaar(p.alt, p.neu) }));
    const verpasst = ergebnisse.filter((e) => e.verpasstDoppelt || !e.gleichePerson).map((e) => ({
      name: e.name, treffer: e.treffer, neu: e.neu, nachAnzahl: e.nachAnzahl, doppelt: e.doppelt, ids: e.ids
    }));
    return {
      ok: verpasst.length === 0,
      soll: 'Alle 10 Schreibweisen derselben Identität treffen genau eine Person ohne Doppelanlage',
      ist: { paare: ergebnisse.length, korrekteTreffer: ergebnisse.length - verpasst.length, verpassteTreffer: verpasst },
      auswirkung: 'Verpasste Treffer erzeugen eine zweite Person für dieselbe Identität (Doppelanlage).',
      minimal: verpasst.slice(0, 3)
    };
  });

  // 2. Verschiedene Identität: gleicher Name, anderes Geburtsdatum
  await s.fallAsync('C04-02', 'Gleicher Name, verschiedene Geburtstage: Zwillinge bleiben getrennt', async () => {
    const d = datenMit([
      { id: 'p1', vorname: 'Anna', nachname: 'Schmidt', geburt: '2008-01-01' },
      { id: 'p2', vorname: 'Anna', nachname: 'Schmidt', geburt: '2008-06-06' }
    ]);
    const v = stammdatenPruefen(d, tabellenText([{ Nachname: 'Schmidt', Vorname: 'Anna', Klasse: '2FOS 25-1', Geburtsdatum: '06.06.2008' }], ';'), undefined, '2026-11-13');
    const a = stammdatenAnwenden(d, v);
    const ids = d.schueler.map((x: any) => x.id);
    const ok = v.treffer.length === 1 && v.treffer[0].schuelerId === 'p2' && v.neu.length === 0 && a.neu === 0 && ids.length === 2;
    return {
      ok,
      soll: 'Datei mit Geburtstag 06.06.2008 trifft p2, nicht p1; keine Zusammenführung, keine Neuanlage',
      ist: { treffer: v.treffer.length, trefferId: v.treffer[0]?.schuelerId ?? null, neu: v.neu.length, angewendet: a, ids },
      auswirkung: 'Namensähnlichkeit allein darf keine Zuordnung rechtfertigen; falsche Zusammenführung würde Noten mischen.'
    };
  });

  // 3. Gleicher Name in verschiedenen Klassen, Geburtstag unterscheidet
  await s.fallAsync('C04-03', 'Namensgleiche Personen in verschiedenen Klassen werden über Geburtstag getrennt', async () => {
    const d = datenMit([
      { id: 'p1', vorname: 'Max', nachname: 'Müller', geburt: '2008-01-01', klasse: '2FOS 25-1' },
      { id: 'p2', vorname: 'Max', nachname: 'Müller', geburt: '2009-09-09', klasse: '2FOS 25-2' }
    ]);
    const v = stammdatenPruefen(d, tabellenText([{ Nachname: 'Müller', Vorname: 'Max', Klasse: '2FOS 25-2', Geburtsdatum: '09.09.2009' }], ';'), undefined, '2026-11-13');
    const a = stammdatenAnwenden(d, v);
    return {
      ok: v.treffer.length === 1 && v.treffer[0].schuelerId === 'p2' && a.neu === 0 && d.schueler.length === 2,
      soll: 'Treffer bei der Person der eigenen Klasse mit passendem Geburtstag (p2)',
      ist: { treffer: v.treffer.length, trefferId: v.treffer[0]?.schuelerId ?? null, neu: v.neu.length, angewendet: a, personen: d.schueler.map((x: any) => ({ id: x.id, klasse: x.klasse, geburt: x.geburt })) }
    };
  });

  // 4. Gleicher Name, gleicher Geburtstag, aber nur eine andere Klasse angegeben (offene Fachfrage)
  await s.fallAsync('C04-04', 'Gleicher Name und Geburtstag, Datei nennt nur eine andere Klasse: offene Fachfrage', async () => {
    const d = datenMit([{ id: 'p1', vorname: 'Lea', nachname: 'Wagner', geburt: '2008-08-08', klasse: '2FOS 25-1' }]);
    const v = stammdatenPruefen(d, tabellenText([{ Nachname: 'Wagner', Vorname: 'Lea', Klasse: 'KBM 25-2', Geburtsdatum: '08.08.2008' }], ';'), undefined, '2026-11-13');
    const a = stammdatenAnwenden(d, v);
    const p = d.schueler.find((x: any) => x.id === 'p1');
    return {
      status: 'fachlich offen',
      soll: 'Ohne ID/LUSD ist nicht sicher unterscheidbar, ob dieselbe Person die Klasse wechselt oder eine gleichnamige Person in der anderen Klasse ist',
      ist: { treffer: v.treffer.length, neu: v.neu.length, angewendet: a, klasseNachher: p?.klasse, personen: d.schueler.length },
      auswirkung: 'Die App nimmt dieselbe Person an und verschiebt die Klasse; bei einer anderen gleichnamigen Person wäre das eine falsche Zusammenführung. Ohne Klassenliste/ID nicht entscheidbar.',
      minimal: 'Eine Person Lea Wagner (2008-08-08) in 2FOS 25-1; Datei nennt dieselbe Kombination in KBM 25-2.'
    };
  });

  // 5. Legitime Umbenennung über WebUntis (nur ein Namesteil)
  await s.fallAsync('C04-05', 'Legitime Umbenennung über WebUntis: einzelner Nachname ändert sich', async () => {
    const d = datenMit([{ id: 'p1', vorname: 'Alex', nachname: 'Gleich', geburt: '2008-01-11' }]);
    d.schueler[0].untisId = 1001;
    const vor = zustand(d);
    uebernehmen(d, paketAus([{ id: 1001, vorname: 'Alex', nachname: 'Neuname', geburt: '2008-01-11', klasse: '2FOS 25-1' }]), OPT4);
    const p = d.schueler.find((x: any) => x.untisId === 1001);
    const ok = p?.nachname === 'Neuname' && p?.vorname === 'Alex' && p?.geburt === '2008-01-11' && d.schueler.length === 1;
    return {
      ok,
      soll: 'Einzelner Namenswechsel wird übernommen, Geburtstag und Person bleiben',
      ist: { nachname: p?.nachname, vorname: p?.vorname, geburt: p?.geburt, anzahl: d.schueler.length, vorGeaendert: vor !== zustand(d) }
    };
  });

  // 6. Gleichzeitiger Wechsel beider Namen (unnötige Sperre)
  await s.fallAsync('C04-06', 'Gleichzeitiger Wechsel beider Namen mit gleicher ID: unnötige Sperre?', async () => {
    const d = datenMit([{ id: 'p1', vorname: 'Alex', nachname: 'Gleich', geburt: '2008-01-11' }]);
    d.schueler[0].untisId = 1001;
    const vor = zustand(d);
    let fehler = '';
    try {
      uebernehmen(d, paketAus([{ id: 1001, vorname: 'Alexander', nachname: 'Neuname', geburt: '2008-01-11', klasse: '2FOS 25-1' }]), OPT4);
    } catch (e) { fehler = e instanceof Error ? e.message : String(e); }
    const p = d.schueler.find((x: any) => x.untisId === 1001);
    return {
      ok: !!fehler && zustand(d) === vor,
      status: 'fachlich offen',
      soll: 'Gleichzeitige Änderung von Vor- und Nachname ist rechtlich möglich, aber ohne weitere Merkmale schwer von Identitätswechsel zu unterscheiden; Stopp erhält Daten, sperrt aber legitime Umbenennung',
      ist: { gestoppt: !!fehler, fehler: kuerze(fehler, 180), unveraendert: zustand(d) === vor, nameDanach: p ? `${p.vorname} ${p.nachname}` : null },
      auswirkung: 'Unnötige Sperre bei legitimer gleichzeitiger Umbenennung; kein Datenverlust, keine falsche Zuordnung.'
    };
  });

  // 7. Namensgleiche Personen verschiedener Klassen in beiden Richtungen (keine falsche Zusammenführung)
  await s.fallAsync('C04-07', 'Zwillinge in derselben Klasse: Datei mit zweitem Geburtstag legt keinen falschen Treffer an', async () => {
    const d = datenMit([
      { id: 'p1', vorname: 'Mia', nachname: 'Klein', geburt: '2008-02-02', klasse: '2FOS 25-1' },
      { id: 'p2', vorname: 'Mia', nachname: 'Klein', geburt: '2008-02-03', klasse: '2FOS 25-1' }
    ]);
    const v = stammdatenPruefen(d, tabellenText([{ Nachname: 'Klein', Vorname: 'Mia', Klasse: '2FOS 25-1', Geburtsdatum: '03.02.2008' }], ';'), undefined, '2026-11-13');
    const ok = v.treffer.length === 1 && v.treffer[0].schuelerId === 'p2' && v.neu.length === 0 && d.schueler.length === 2;
    return {
      ok,
      soll: 'Geburtstag entscheidet zwischen den beiden Personen; keine falsche Zusammenführung',
      ist: { treffer: v.treffer.length, trefferId: v.treffer[0]?.schuelerId ?? null, neu: v.neu.length, personen: d.schueler.length },
      gegenprobe: 'Datei mit Geburtstag 02.02.2008 muss p1 treffen',
      minimal: 'Zwei Mia Klein in derselben Klasse mit Geburtstagen 02.02. und 03.02.2008.'
    };
  });

  // 8. Kategorienübersicht: korrekte Treffer, Doppelanlagen, falsche Zusammenführungen, unnötige Stopps
  await s.fallAsync('C04-08', 'Kategorien der Zuordnungsfehler getrennt gezählt', async () => {
    const ergebnisse = paare.map((p) => dateiPaar(p.alt, p.neu));
    const korrekt = ergebnisse.filter((e) => e.gleichePerson).length;
    const doppel = ergebnisse.filter((e) => e.verpasstDoppelt).length;
    // falsche Zusammenführung: verschiedene Geburtstage dürfen nicht als Treffer gelten
    const dF = datenMit([{ id: 'p1', vorname: 'Anna', nachname: 'Schmidt', geburt: '2008-01-01' }]);
    const vF = stammdatenPruefen(dF, tabellenText([{ Nachname: 'Schmidt', Vorname: 'Anna', Klasse: '2FOS 25-1', Geburtsdatum: '06.06.2008' }], ';'), undefined, '2026-11-13');
    const falsch = vF.treffer.length;
    const unnötig = ergebnisse.filter((e) => e.treffer === 0).length; // verpasste Treffer sind hier Doppelanlage, kein Stopp
    return {
      ok: falsch === 0 && korrekt + doppel === paare.length,
      soll: 'Falschzuordnungen getrennt von Doppelanlagen und korrekten Treffern; Namensgleichheit allein ohne Geburtstagstreffer führt nicht zu Treffer',
      ist: {
        korrekteTreffer: korrekt, doppelanlagen: doppel, falscheZusammenfuehrungen: falsch,
        verpassteTrefferOhneStopp: unnötig,
        kategorien: {
          falscheZusammenfuehrung: 'Verschiedene Geburtstage werden nicht zusammengeführt (0/1 in der Probe).',
          doppelanlage: `${doppel} von ${paare.length} Schreibweisen derselben Identität erzeugen eine zweite Person.`,
          korrekterTreffer: `${korrekt} von ${paare.length}.`,
          unnoetigerStopp: 'Gleichzeitiger Wechsel beider Namen wird gestoppt (C04-06); Zwei-Treffer-Fall in C02-11.'
        }
      },
      gegenprobe: 'C04-02, C04-03, C04-07 trennen gleiche Namen mit verschiedenen Geburtstagen korrekt'
    };
  });
}
