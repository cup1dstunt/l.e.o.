// QA 2B · B4: Datei- und WebUntis-Importe derselben Personen in beiden Reihenfolgen.
import { uhr } from './welt.mts';
import { FallSammler } from './fall.mts';
import { kleinDaten, OPT } from './klein.mts';

const OPT4 = { ...OPT, beispielEntfernen: false };
import { stammdatenPruefen, stammdatenAnwenden } from '../../../app/src/lib/stammdaten.ts';
import { uebernehmen } from '../../../app/src/lib/untisimport/zusammenfuehren.ts';
import { BERICHTSPALTEN } from './klein.mts';

const KOPF = BERICHTSPALTEN.join('\t');
const csv = (rows: { id?: number | string; vorname: string; nachname: string; klasse: string; geburt: string }[]) =>
  [KOPF, ...rows.map((r) => [r.id ?? '', r.vorname, r.nachname, r.klasse, r.geburt, ''].join('\t'))].join('\n');

function neueDaten(): any {
  uhr('2026-11-13T13:00:00+01:00');
  return kleinDaten('2026-11-13T13:00:00+01:00');
}

function packet(rows: { id: number; vorname: string; nachname: string; geburt: string; klasse?: string }[]): any {
  return {
    kuerzel: 'Abc', von: '2026-08-24', bis: '2027-01-29', kurse: [],
    schueler: rows.map((r) => ({ untisId: r.id, vorname: r.vorname, nachname: r.nachname, geschlecht: 'w' as const, ...(r.geburt ? { geburt: r.geburt } : {}), ...(r.klasse ? { klasse: r.klasse } : {}) })),
    stunden: [], fehlzeiten: [], verspaetungen: [], ausfaelle: [],
    stammdaten: [[KOPF, ...rows.map((r) => [r.id, r.vorname, r.nachname, r.klasse ?? '2FOS 25-1', r.geburt, ''].join('\t'))].join('\n')]
  };
}

function suche(d: any, nachname: string, vorname?: string) {
  return d.schueler.filter((s: any) => (!vorname || s.vorname === vorname) && s.nachname === nachname);
}

function neuerName(d: any, vorname: string, nachname: string) {
  return d.schueler.find((s: any) => s.vorname === vorname && s.nachname === nachname);
}

export async function laufeB4(s: FallSammler): Promise<void> {
  const neue = [
    { vorname: 'Zoë', nachname: 'Müller-Lüdenscheidt', klasse: '2FOS 25-1', geburt: '2008-02-03' },
    { vorname: 'Jürgen', nachname: 'Öztürk', klasse: '2FOS 25-1', geburt: '2008-03-04' }
  ];

  await s.fallAsync('B4-01', 'Dateiimport zeigt neue Personen mit Umlauten und Bindestrich exakt in der Vorschau', async () => {
    const d = neueDaten();
    const text = csv(neue);
    const v = stammdatenPruefen(d, text);
    const gruppe = v.neu.find((g) => g.kursId === 'k-fos');
    const vorher = d.schueler.length;
    const a = stammdatenAnwenden(d, v, { aufnehmen: gruppe ? { [gruppe.kursId]: gruppe.zeilen.map((_, i) => i) } : {} });
    const beide = neue.map((n) => neuerName(d, n.vorname, n.nachname));
    const ok = v.fehlt.length === 0 && gruppe?.zeilen.length === 2 && a.neu === 2 && beide.every((x) => !!x) && d.schueler.length === vorher + 2 &&
      beide.every((x, i) => x?.geburt === neue[i].geburt && x?.herkunft === 'datei');
    return {
      ok,
      soll: 'Vorschau zeigt 2 neue Zeilen in k-fos; Anwenden legt genau diese 2 Personen mit Geburt und herkunft datei an',
      ist: { vorschauNeu: v.neu.map((g) => [g.kursId, g.zeilen.length]), angewendet: a, personen: beide.map((x) => x ? { id: x.id, geburt: x.geburt, herkunft: x.herkunft } : null), vorher, nachher: d.schueler.length }
    };
  });

  await s.fallAsync('B4-02', 'Doppelte Dateizeilen erzeugen keine stillen Doppelpersonen', async () => {
    const d = neueDaten();
    const text = csv([neue[0], neue[0]]);
    const v = stammdatenPruefen(d, text);
    const gruppe = v.neu.find((g) => g.kursId === 'k-fos');
    const a = stammdatenAnwenden(d, v, { aufnehmen: gruppe ? { [gruppe.kursId]: gruppe.zeilen.map((_, i) => i) } : {} });
    const personen = suche(d, 'Müller-Lüdenscheidt', 'Zoë');
    return {
      ok: personen.length === 1,
      soll: 'eine Person, Vorschau und Ergebnis ohne Doppelperson',
      ist: { vorschauNeu: gruppe?.zeilen.length ?? 0, angewendet: a, personen: personen.map((x: any) => x.id) },
      auswirkung: 'Gleiche Zeile wird zweimal als neu geführt und kann zwei Datensätze anlegen.'
    };
  });

  await s.fallAsync('B4-03', 'Gleicher Name mit verschiedenem Geburtsdatum bleibt getrennt', async () => {
    const d = neueDaten();
    const rows = [
      { vorname: 'Anna', nachname: 'Schmidt', klasse: '2FOS 25-1', geburt: '2008-01-01' },
      { vorname: 'Anna', nachname: 'Schmidt', klasse: '2FOS 25-1', geburt: '2008-06-06' }
    ];
    const v = stammdatenPruefen(d, csv(rows));
    const gruppe = v.neu.find((g) => g.kursId === 'k-fos');
    stammdatenAnwenden(d, v, { aufnehmen: gruppe ? { [gruppe.kursId]: gruppe.zeilen.map((_, i) => i) } : {} });
    const personen = suche(d, 'Schmidt', 'Anna');
    return {
      ok: personen.length === 2 && new Set(personen.map((x: any) => x.geburt)).size === 2,
      soll: 'zwei getrennte Personen mit verschiedenen Geburtsdaten',
      ist: { vorschau: gruppe?.zeilen.length ?? 0, personen: personen.map((x: any) => ({ id: x.id, geburt: x.geburt })) }
    };
  });

  await s.fallAsync('B4-04', 'Datei zuerst, dann WebUntis: gleiche Personen werden nicht doppelt angelegt', async () => {
    const d = neueDaten();
    const rows = [{ id: 4001, vorname: 'Zoë', nachname: 'Müller-Lüdenscheidt', klasse: '2FOS 25-1', geburt: '2008-02-03' },
      { id: 4002, vorname: 'Jürgen', nachname: 'Öztürk', klasse: '2FOS 25-1', geburt: '2008-03-04' }];
    const v = stammdatenPruefen(d, csv(rows));
    const gruppe = v.neu.find((g) => g.kursId === 'k-fos');
    stammdatenAnwenden(d, v, { aufnehmen: gruppe ? { [gruppe.kursId]: gruppe.zeilen.map((_, i) => i) } : {} });
    const vor = d.schueler.length;
    uebernehmen(d, packet(rows), OPT4);
    const personen = rows.map((r) => neuerName(d, r.vorname, r.nachname));
    return {
      ok: d.schueler.length === vor && personen.every((x) => x?.untisId !== undefined) && personen.every((x) => x?.herkunft === 'datei') && new Set(personen.map((x) => x?.id)).size === 2,
      soll: 'keine neuen Datensätze, beide Dateipersonen erhalten ihre WebUntis-Nummer',
      ist: { vor, nach: d.schueler.length, personen: personen.map((x) => x ? { id: x.id, untisId: x.untisId, herkunft: x.herkunft, geburt: x.geburt } : null) }
    };
  });

  await s.fallAsync('B4-05', 'WebUntis zuerst, dann Datei: Vorschau trifft dieselben Personen und ändert exakt', async () => {
    const d = neueDaten();
    const rows = [{ id: 4001, vorname: 'Zoë', nachname: 'Müller-Lüdenscheidt', klasse: '2FOS 25-1', geburt: '2008-02-03' },
      { id: 4002, vorname: 'Jürgen', nachname: 'Öztürk', klasse: '2FOS 25-1', geburt: '2008-03-04' }];
    uebernehmen(d, packet(rows), OPT4);
    const vor = d.schueler.length;
    const v = stammdatenPruefen(d, csv(rows));
    const a = stammdatenAnwenden(d, v);
    const personen = rows.map((r) => neuerName(d, r.vorname, r.nachname));
    return {
      ok: v.treffer.length === 2 && v.neu.length === 0 && a.neu === 0 && d.schueler.length === vor && personen.every((x) => !!x?.untisId),
      soll: '2 Treffer in der Vorschau, 0 neue, keine Doppelperson',
      ist: { vorschauTreffer: v.treffer.length, vorschauNeu: v.neu.length, angewendet: a, vor, nach: d.schueler.length, personen: personen.map((x) => x ? { id: x.id, untisId: x.untisId } : null) }
    };
  });

  await s.fallAsync('B4-06', 'WebUntis zuerst, Datei mit widersprüchlichem Geburtsdatum führt nicht still zusammen', async () => {
    const d = neueDaten();
    const wt = [{ id: 4001, vorname: 'Zoë', nachname: 'Müller-Lüdenscheidt', klasse: '2FOS 25-1', geburt: '2008-02-03' }];
    uebernehmen(d, packet(wt), OPT4);
    const v = stammdatenPruefen(d, csv([{ ...wt[0], geburt: '2009-12-12' }]));
    const person = neuerName(d, 'Zoë', 'Müller-Lüdenscheidt');
    const a = stammdatenAnwenden(d, v);
    const nach = neuerName(d, 'Zoë', 'Müller-Lüdenscheidt');
    return {
      ok: v.treffer.length === 0 || nach?.geburt === '2008-02-03' || a.geburtsAenderung === 0,
      soll: 'Widerspruch wird nicht als Treffer behandelt oder überschreibt keinen bestätigten Geburtstag',
      ist: { treffer: v.treffer.length, neu: v.neu.length, vorGeburt: person?.geburt, nachGeburt: nach?.geburt, angewendet: a },
      auswirkung: 'Gleiche ID und Name gelten trotz abweichendem Geburtsdatum als dieselbe Person; das Datum wird still überschrieben.'
    };
  });

  await s.fallAsync('B4-07', 'Datei zuerst, WebUntis mit widersprüchlichem Geburtsdatum führt nicht still zusammen', async () => {
    const d = neueDaten();
    const file = [{ id: 4001, vorname: 'Zoë', nachname: 'Müller-Lüdenscheidt', klasse: '2FOS 25-1', geburt: '2008-02-03' }];
    const v = stammdatenPruefen(d, csv(file));
    const gruppe = v.neu.find((g) => g.kursId === 'k-fos');
    stammdatenAnwenden(d, v, { aufnehmen: gruppe ? { [gruppe.kursId]: gruppe.zeilen.map((_, i) => i) } : {} });
    const vorGeburt = neuerName(d, 'Zoë', 'Müller-Lüdenscheidt')?.geburt;
    uebernehmen(d, packet([{ ...file[0], geburt: '2009-12-12' }]), OPT4);
    const nach = neuerName(d, 'Zoë', 'Müller-Lüdenscheidt');
    return {
      ok: nach?.geburt === '2008-02-03' && !!nach?.untisId,
      soll: 'WebUntis ordnet dieselbe Person zu, überschreibt aber das abweichende Geburtsdatum nicht still',
      ist: { vorGeburt, nachGeburt: nach?.geburt, untisId: nach?.untisId, anzahl: suche(d, 'Müller-Lüdenscheidt', 'Zoë').length },
      auswirkung: 'Abweichendes WebUntis-Geburtsdatum ersetzt still das aus der Datei bestätigte Datum.'
    };
  });

  await s.fallAsync('B4-08', 'Umlaut- und Bindestrich-Schreibweise wird zwischen Datei und WebUntis erkannt', async () => {
    const d = neueDaten();
    const file = [{ vorname: 'Zoë', nachname: 'Müller-Lüdenscheidt', klasse: '2FOS 25-1', geburt: '2008-02-03' }];
    const v = stammdatenPruefen(d, csv(file));
    const gruppe = v.neu.find((g) => g.kursId === 'k-fos');
    stammdatenAnwenden(d, v, { aufnehmen: gruppe ? { [gruppe.kursId]: gruppe.zeilen.map((_, i) => i) } : {} });
    const vor = d.schueler.length;
    uebernehmen(d, packet([{ id: 4001, vorname: 'Zoe', nachname: 'Mueller-Luedenscheidt', klasse: '2FOS 25-1', geburt: '2008-02-03' }]), OPT4);
    const personen = suche(d, 'Müller-Lüdenscheidt', 'Zoë').concat(suche(d, 'Mueller-Luedenscheidt', 'Zoe'));
    return {
      ok: d.schueler.length === vor && personen.length === 1,
      soll: 'eine Person trotz Umlaut-/Bindestrich-Schreibweise',
      ist: { vor, nach: d.schueler.length, personen: personen.map((x: any) => ({ id: x.id, name: `${x.vorname} ${x.nachname}`, untisId: x.untisId })) },
      auswirkung: 'Die WebUntis-Zuordnung vergleicht nur klein und getrimmt, nicht namensnormalisiert.'
    };
  });

  await s.fallAsync('B4-09', 'Wechsel und Rückkehr über Datei behalten dieselbe Person', async () => {
    const d = neueDaten();
    const r1 = [{ vorname: 'Wechsel', nachname: 'Kind', klasse: '2FOS 25-1', geburt: '2008-04-04' }];
    const v1 = stammdatenPruefen(d, csv(r1));
    const g1 = v1.neu.find((g) => g.kursId === 'k-fos');
    stammdatenAnwenden(d, v1, { aufnehmen: g1 ? { [g1.kursId]: g1.zeilen.map((_, i) => i) } : {} });
    const ersteId = neuerName(d, 'Wechsel', 'Kind')?.id;
    const v2 = stammdatenPruefen(d, csv([{ ...r1[0], klasse: 'KBM 25-2' }]));
    stammdatenAnwenden(d, v2);
    const v3 = stammdatenPruefen(d, csv(r1));
    const a3 = stammdatenAnwenden(d, v3);
    const personen = suche(d, 'Kind', 'Wechsel');
    return {
      ok: personen.length === 1 && personen[0].id === ersteId && v3.treffer.length === 1 && a3.neu === 0,
      soll: 'eine gleichbleibende Person, Rückkehr als Treffer ohne Neuanlage',
      ist: { ersteId, personen: personen.map((x: any) => ({ id: x.id, klasse: x.klasse })), vorschauRueckkehr: { treffer: v3.treffer.length, neu: v3.neu.length }, angewendet: a3 }
    };
  });

  await s.fallAsync('B4-10', 'Vorschau entspricht exakt den späteren Änderungen bei Treffern', async () => {
    const d = neueDaten();
    const rows = [{ id: 4001, vorname: 'Vorschau', nachname: 'Test', klasse: '2FOS 25-1', geburt: '2008-05-05' }];
    uebernehmen(d, packet(rows), OPT4);
    const sVor = neuerName(d, 'Vorschau', 'Test');
    const vorGeburt = sVor?.geburt;
    const v = stammdatenPruefen(d, csv([{ ...rows[0], geburt: '2008-05-06' }]));
    const a = stammdatenAnwenden(d, v);
    const sNach = neuerName(d, 'Vorschau', 'Test');
    const geaendert = vorGeburt !== sNach?.geburt;
    return {
      ok: v.treffer.length === 1 && a.geburt === (geaendert ? 1 : 0),
      soll: 'Vorschau zeigt genau den Treffer und die spätere Geburtsänderung',
      ist: { treffer: v.treffer.length, vorschauGeburt: v.treffer[0]?.zeile.geburt, angewendet: a, vor: vorGeburt, nach: sNach?.geburt }
    };
  });
}