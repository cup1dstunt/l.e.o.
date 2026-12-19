// Such- und Rankinglogik für Strg+K (E90, E180, erweitert um Inhalte & Schnellaktionen).
import { datumKurz, name } from './hilfen.ts';
import { leitungKlassen } from './klassenleitung.ts';
import { istAn, MODULE, type ModulId } from './module.ts';
import { aufgabenFinden, aufgabeZiel, normal, type AufgabenKontext } from './aufgaben.ts';
import type { Daten } from './typen.ts';

export type SuchAktion = { art: 'sichtschutz' } | { art: 'notiz'; text: string };

export interface SuchTreffer {
  text: string;
  neben: string;
  href?: string;
  aktion?: SuchAktion;
  sensibel?: boolean;
  sensibelMehr?: boolean; // nur mit „Auch Fehlzeiten und Notizen“ verdeckt (E218)
  gruppe?: 'Aufgaben'; // Aufgabensuche (E232): eigene Überschrift über den übrigen Treffern
  aufgabe?: { id: string; kontext: AufgabenKontext }; // braucht noch Klasse oder Fall (Wahl in Suche.svelte)
}

function kuerzen(text: string, max = 56): string {
  const s = text.replace(/\s+/g, ' ').trim();
  return s.length <= max ? s : s.slice(0, max - 1).trimEnd() + '…';
}

export function suchen(
  d: Pick<Daten, 'schueler' | 'kurse' | 'notizen' | 'einstellungen'>,
  eingabe: string,
  opt?: { sichtschutzAn?: boolean; max?: number }
): SuchTreffer[] {
  const roh = eingabe.trim();
  const t = roh.toLowerCase();
  const max = opt?.max ?? 12;
  const aktionen: SuchTreffer[] = [];

  if (t === 'notiz' || t.startsWith('notiz ')) {
    const notizText = roh.slice(5).trim();
    aktionen.push({
      text: notizText ? `Schnellnotiz: „${kuerzen(notizText, 40)}“` : 'Schnellnotiz öffnen',
      neben: 'Aktion · + Notiz',
      aktion: { art: 'notiz', text: notizText }
    });
  }
  if (t && ('sichtschutz'.includes(t) || t.startsWith('sicht'))) {
    aktionen.push({
      text: opt?.sichtschutzAn ? 'Sichtschutz ausschalten' : 'Sichtschutz einschalten',
      neben: 'Aktion · Alt+S',
      aktion: { art: 'sichtschutz' }
    });
  }

  const liste: (SuchTreffer & { suchText?: string; katRang: number })[] = [];
  const an = (m: ModulId) => istAn(d.einstellungen, m);

  const seiten: [string, string, ModulId?][] = [
    ['Heute', '/'], ['Klassen', '/klassen'], ['Schüler', '/schueler'], ['Halbjahresende', '/halbjahr'],
    ['Stundenplan', '/stundenplan', 'stundenplan'], ['Kalender', '/kalender', 'kalender'],
    ['Nachschreiben', '/nachschreiben', 'nachschreiben'], ['Interaktiver Unterricht (Quiz, Umfragen vorbereiten)', '/planung?reiter=interaktiv', 'interaktiv'], ['Jetzt starten ohne Klasse (Schnellstart Interaktiv)', '/schnellstart', 'interaktiv'], ['Planung · Woche', '/planung', 'planung'],
    ['Auswertung', '/auswertung', 'statistik'], ['Klassen und Noten übernehmen', '/import', 'import'],
    ['Tafel', '/tafel'], ['Einstellungen und Sicherung', '/mehr']
  ];
  if (an('klassenleitung') && leitungKlassen(d.einstellungen).length) seiten.push(['Klassenleitung', '/klassenleitung']);
  for (const [text, href, m] of seiten) if (!m || an(m)) liste.push({ text, neben: 'Seite', href, katRang: 1 });

  const aktiveKurse = d.kurse.filter((x) => !x.archiviert);
  const kursZiele: [ModulId, string, string][] = [
    ['notenbuch', 'Notenbuch', '/kurs/'], ['stunde', 'Stunde', '/stunde/'],
    ['sitzplan', 'Sitzplan', '/sitzplan/'], ['muendlich', 'Mündlich', '/muendlich/'],
    ['anwesenheit', 'Anwesenheit', '/anwesenheit/'], ['planung', 'Planung', '/planung/']
  ];
  for (const k of aktiveKurse) {
    for (const [m, text, pfad] of kursZiele) {
      if (an(m)) liste.push({ text: k.name, neben: `Klasse · ${text}`, href: `${pfad}${k.id}`, katRang: 2 });
    }
  }

  // Interaktiver Unterricht (P29, E229): Neu-Aktionen und vorbereitete Elemente nach Titel
  if (an('interaktiv')) {
    for (const [text, neu, such] of [['Neues Quiz', 'quiz', 'quiz erstellen anlegen kahoot'], ['Neue Umfrage', 'umfrage', 'umfrage abstimmung erstellen'], ['Neue Fragenfolge', 'folge', 'fragenfolge mehrere fragen erstellen']] as const)
      liste.push({ text, neben: 'Aktion · Interaktiver Unterricht', href: `/planung?reiter=interaktiv&neu=${neu}`, suchText: `${text} ${such}`, katRang: 1 });
    for (const r of d.einstellungen.mitRunden ?? [])
      liste.push({ text: r.titel, neben: `Mitmachen · ${r.art === 'quiz' ? 'Quiz' : r.art === 'lesen' ? 'Leserennen' : 'Fragen'}`, href: `/planung?reiter=interaktiv&id=${encodeURIComponent(r.id)}`, suchText: `${r.titel} ${r.folien.map((f) => f.text).join(' ')}`, katRang: 3 });
  }

  if (!t) {
    return liste.filter((x) => x.neben === 'Seite' || x.neben === 'Klasse · Notenbuch');
  }

  const schuelerMap = new Map(d.schueler.map((s) => [s.id, s]));
  const namen = new Map<string, number>();
  for (const s of d.schueler) namen.set(name(s), (namen.get(name(s)) ?? 0) + 1);
  for (const s of d.schueler) {
    const k = aktiveKurse.find((x) => x.schueler.includes(s.id)) ?? d.kurse.find((x) => x.schueler.includes(s.id));
    const zusatz = (namen.get(name(s)) ?? 0) > 1 ? (s.geburt ? ` · geb. ${s.geburt.slice(0, 4)}` : ' · gleicher Name') : '';
    liste.push({
      text: name(s),
      neben: `Schüler · ${k?.klasse ?? ''}${zusatz}`,
      href: `/schueler/${s.id}${k ? `?kurs=${k.id}` : ''}`,
      katRang: 2
    });
  }

  // Leistungen (Klausuren, Tests, …) -> springt direkt ins Notenbuch der Klasse
  if (an('notenbuch')) {
    for (const k of aktiveKurse) {
      for (const l of k.leistungen) {
        const thema = l.klausur?.thema?.trim();
        const titel = thema ? `${l.name} (${thema})` : l.name;
        liste.push({
          text: titel,
          neben: `Leistung · ${k.name}${l.datum ? ` · ${datumKurz(l.datum)}` : ''}`,
          href: `/kurs/${k.id}?spalte=${l.id}`,
          suchText: `${l.name} ${l.art} ${thema ?? ''} ${k.name}`,
          katRang: 3
        });
      }
    }
  }

  // Lernstoff (Thema, Stand, Hausaufgabe) -> springt zur passenden Stunde/Planung
  if (an('planung') || an('stunde')) {
    for (const k of aktiveKurse) {
      for (const [schluessel, stoff] of Object.entries(k.lernstoff ?? {})) {
        const datum = schluessel.split('#')[0];
        const teile = [stoff.text, stoff.stand, stoff.hausaufgabe].map((x) => x?.trim()).filter(Boolean) as string[];
        if (!teile.length) continue;
        const trefferTeil = teile.find((x) => x.toLowerCase().includes(t)) ?? teile[0];
        const href = an('planung') ? `/planung/${k.id}` : `/stunde/${k.id}?datum=${datum}`;
        liste.push({
          text: kuerzen(trefferTeil),
          neben: `Stoff · ${k.name} · ${datumKurz(datum)}`,
          href,
          suchText: teile.join(' '),
          katRang: 4
        });
      }
    }
  }

  // Schülernotizen -> springt zur Schülerkarte
  for (const n of d.notizen ?? []) {
    const s = schuelerMap.get(n.schuelerId);
    const k = aktiveKurse.find((x) => x.schueler.includes(n.schuelerId)) ?? d.kurse.find((x) => x.schueler.includes(n.schuelerId));
    const sName = s ? name(s) : 'Schüler';
    liste.push({
      text: kuerzen(n.text),
      neben: `Notiz · ${sName} · ${datumKurz(n.datum)}`,
      href: `/schueler/${n.schuelerId}${k ? `?kurs=${k.id}` : ''}#notizen`,
      suchText: `${n.text} ${sName}`,
      sensibelMehr: true,
      katRang: 5
    });
  }

  // Module selbst: „Sitzplan“ findet auch ein ausgeschaltetes Modul und führt zum Schalter
  for (const m of MODULE.filter((x) => !x.kern && !x.bald)) {
    liste.push({
      text: m.name,
      neben: an(m.id) ? 'Modul · an' : 'Modul · aus, hier einschalten',
      href: '/mehr#module',
      katRang: 6
    });
  }

  const treffer = liste
    .map((eintrag, idx) => {
      const titel = eintrag.text.toLowerCase();
      const voll = `${eintrag.text} ${eintrag.neben} ${eintrag.suchText ?? ''}`.toLowerCase();
      if (!voll.includes(t)) return null;
      const matchRang = titel.startsWith(t) ? 1 : titel.includes(t) ? 2 : 3;
      return { eintrag, matchRang, idx };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => a.matchRang - b.matchRang || a.eintrag.katRang - b.eintrag.katRang || a.idx - b.idx)
    .map(({ eintrag }): SuchTreffer => ({ text: eintrag.text, neben: eintrag.neben, href: eintrag.href, aktion: eintrag.aktion, sensibel: eintrag.sensibel, sensibelMehr: eintrag.sensibelMehr }));

  // Aufgaben (E232): Tätigkeiten zuerst, höchstens 3. Namen aus Schülern und Klassen schützen die Namenssuche.
  const namenWoerter = new Set<string>();
  for (const s of d.schueler) for (const w of normal(`${s.vorname} ${s.nachname}`).split(' ')) if (w) namenWoerter.add(w);
  for (const k of d.kurse) for (const w of normal(k.name).split(' ')) if (w) namenWoerter.add(w);
  const aufgaben: SuchTreffer[] = aufgabenFinden(d.einstellungen, roh, { namen: namenWoerter }).map(({ aufgabe: a }) => ({
    text: a.text,
    neben: `Aufgabe · ${a.ziel}`,
    gruppe: 'Aufgaben',
    ...(a.kontext === 'keiner' ? { href: aufgabeZiel(a) } : { aufgabe: { id: a.id, kontext: a.kontext } })
  }));
  const schonDa = new Set(aufgaben.map((x) => x.href).filter(Boolean));
  const rest = treffer.filter((x) => !x.href || !schonDa.has(x.href));
  return [...aufgaben, ...aktionen, ...rest].slice(0, max + aufgaben.length);
}
