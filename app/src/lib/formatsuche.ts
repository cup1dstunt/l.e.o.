// Ein gemeinsamer Suchindex für die Vorbereitung und die direkt spielbaren Arten.
// Es werden ausschließlich die redaktionellen Formate durchsucht, keine persönlichen Inhalte.
import { FORMAT_BEREICHE, MIT_ARTEN, PLAN_ARTEN } from './mitmachen.ts';
import { leer, passend, sozialform, type Kriterien } from './formatwahl.ts';
import { MIT_HILFE } from './mithilfe.ts';
import type { Format } from './formatbeispiele.ts';

const synonyme: Partial<Record<Format,string>> = {
  wettkampf: 'Wettkampf Rangliste Punkte Quizspiel',
  ablauf: 'kombinieren Fragenfolge mehrere Fragen hintereinander',
  galerie: 'Gruppenergebnisse Gruppenarbeit Abgabe Beiträge zeigen',
  umfrage: 'Abstimmung Meinung Stimmungsbild Poll',
  tps: 'Partnerarbeit TPS', lesen: 'Leseverständnis Reading',
  luecken: 'Cloze Lücken ausfüllen', budget: 'Voting Prioritäten',
  mehrfach: 'Multiple Choice mehrere richtige Antworten', quiz: 'Single Choice eine richtige Antwort',
  graph: 'Funktion Parabel Gerade Mathe Graph Regler',
  zufall: 'Würfel Münze Wahrscheinlichkeit Häufigkeit Stochastik Mathe',
  daten: 'Statistik Median Mittelwert Boxplot Quartile Mathe Erhebung',
  infogap: 'Information Gap Partnerarbeit Sprechen Speaking',
  rollen: 'Role Play Sprechen Speaking Reklamation Bewerbung Telefonat Phone Call Business Englisch Small Talk Kultur',
  duell: 'Wortschatz Vokabeln', fragen: 'Fragen sammeln hochstimmen',
  wortwolke: 'Wordcloud Word Cloud Brainstorming Begriffe sammeln',
  linie: 'Position beziehen Zustimmung Diskussion', ampel: 'Verstehen Rückmeldung Lernstand',
  janein: 'Ja Nein entweder oder', reihenfolge: 'Sortieren Ablauf Schritte ordnen',
  belege: 'Textstellen markieren', bildpunkt: 'Bild markieren', karten: 'Kategorien bilden'
};
const dateien = 'Präsentation PowerPoint PPTX PDF ODP Word DOCX JPG JPEG PNG Fotos Bilder Datei Upload hochladen';
export function suchtext(s: string) {
  return s.toLocaleLowerCase('de').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .replace(/ß/g,'ss').replace(/[^a-z0-9]+/g,' ').trim();
}

type Art = { art: Format; name: string };
function schreibweisen(original: string) {
  const ersatz = original.toLocaleLowerCase('de').replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue');
  return [suchtext(original), suchtext(ersatz)];
}

function eintrag({art, name}: Art, spontan: boolean) {
  const h = art === 'wettkampf' || art === 'ablauf' ? undefined : MIT_HILFE[art];
  const dauer = h?.dauer.replace(/(\d+)( je |$)/, '$1 Min.$2') ?? 'Je nach Umfang';
  const beschreibung = art === 'galerie'
    ? (spontan ? 'Gruppen geben Text ab.' : 'Gruppen geben Text, Bilder oder Dateien ab.') + ' Du entscheidest, wann die Klasse die Ergebnisse sieht.'
    : h?.zweck ?? (art === 'ablauf' ? 'Mehrere Fragen und Formate in einer gemeinsamen Runde verbinden.' : 'Die Klasse beantwortet Quizfragen und sammelt Punkte.');
  const kategorie = FORMAT_BEREICHE.find(g => g.arten.includes(art))?.titel;
  const worte = [name, synonyme[art], !spontan && art === 'galerie' ? dateien : '', beschreibung, kategorie];
  const index = worte.map(w => schreibweisen(w ?? ''));
  return { art, name, dauer, form: art === 'ablauf' ? '' : sozialform(art), beschreibung, index };
}
const katalog: Art[] = [
  { art: 'wettkampf', name: 'Neues Quiz' }, { art: 'lesen', name: 'Neues Leserennen' },
  { art: 'ablauf', name: 'Ablauf erstellen' }, ...PLAN_ARTEN
];
const indizes = {
  sammlung: katalog.map(k => eintrag(k,false)),
  schnell: MIT_ARTEN.map(k => eintrag(k,true))
};

export function formatTreffer(suche: string, modus: keyof typeof indizes, filter: Kriterien = leer,
  kacheltext?: (art: Format) => string | undefined) {
  const wort = suchtext(suche);
  if (!wort || filter.Geräte === 'ohne Handys') return [];
  const teile = wort.split(' ');
  return indizes[modus].flatMap(({index, ...format}) => {
    if (format.art === 'ablauf' ? filter.Ziel || filter.Zeit || filter.Sozialform : !passend(format.art, filter)) return [];
    // Die Kurztexte unter den Symbolen bleiben suchbar, ohne sie im Index zu duplizieren.
    const hinweis = kacheltext?.(format.art);
    const quellen = hinweis ? [...index, schreibweisen(hinweis)] : index;
    const felder = teile.map(t => quellen.findIndex(f => f.some(text => text.includes(t))));
    if (felder.includes(-1)) return [];
    // Exakter Name vor Namensanfang, dann Treffer im Namen, in Synonymen und in Erläuterungen.
    const rang = index[0].includes(wort) ? -2 : index[0].some(text => text.startsWith(wort)) ? -1 : Math.max(...felder);
    return [{ ...format, rang }];
  }).sort((a,b) => a.rang - b.rang);
}
