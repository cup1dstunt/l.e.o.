// Formate und ihre gültigen Eingaben für die Praxisläufe.
// Texte absichtlich mit Umlauten, langen Wörtern und langen Sätzen (Auftrag: lange Aufgaben, Umlaute, lange Wörter).
export const FRAGE = 'Welche Folgen hat der Massentourismus für die Menschen vor Ort, und welche Maßnahmen helfen wirklich? Berücksichtigt bitte auch den Donaudampfschifffahrtsgesellschaftskapitän.';
export const OPTIONEN = [
  'Steigende Mieten und knapper Wohnraum für Einheimische in der Altstadt',
  'Volle Straßen, überfüllte Busse und Lärm bis spät in die Nacht',
  'Müll an Stränden und in den Gassen der historischen Innenstadt',
  'Verdrängung kleiner Läden und Handwerksbetriebe aus dem Zentrum',
  'Saisonale Arbeitsplätze mit geringer Bezahlung und großer Unsicherheit',
  'Verlust von Ruhe und Wohnqualität für Familien mit kleinen Kindern'
];

export const FORMATE = {
  umfrage: { name: 'Umfrage', text: FRAGE, optionen: OPTIONEN.join('\n') },
  janein: { name: 'Ja / Nein', text: FRAGE },
  skala: { name: 'Skala 1–5', text: FRAGE },
  quiz: { name: 'Quizfrage', text: FRAGE, optionen: OPTIONEN.join('\n'), richtig: 0 },
  schaetzen: { name: 'Schätzen', text: FRAGE, ziel: '86400' },
  reihenfolge: { name: 'Reihenfolge', text: FRAGE, optionen: ['Problem benennen', 'Ursachen gründlich sammeln', 'Lösungen vorschlagen und prüfen', 'Vor- und Nachteile sorgfältig abwägen', 'Entscheidung treffen', 'Ergebnis überprüfen', 'Maßnahmen anpassen', 'Abschlussbericht schreiben'].join('\n') },
  zuordnen: { name: 'Zuordnen', text: FRAGE, begriffe: ['Übernachtungssteuer', 'Wohnraumverdrängung'], kategorien: ['Kategorie A', 'Kategorie B'] },
  graph: { name: 'Triff den Graphen', text: 'Triff den gestrichelten Graphen möglichst genau.' },
  zufall: { name: 'Zufallsexperiment', text: 'Macht den Versuch und würfelt zehnmal.' },
  daten: { name: 'Klassendaten', text: 'Wie viele Minuten dauert dein Schulweg?' },
  wortwolke: { name: 'Wortwolke', text: 'Ein Wort zu eurem letzten Urlaub mit möglichst vielen Umlauten' },
  frei: { name: 'Freie Antwort', text: 'Schreibt ein Argument für eine Kurtaxe auf.' },
  fragen: { name: 'Fragenbox', text: 'Was wollt ihr zur nächsten Klausur noch wissen?' },
  galerie: { name: 'Galerie', text: 'Stellt euer Gruppenergebnis zur Übernutzung vor.' },
  ampel: { name: 'Verständnis-Ampel', text: 'Wie gut kommt ihr gerade mit der Zinsrechnung mit?' },
  linie: { name: 'Meinungslinie', text: 'Städte sollten die Zahl der Gäste begrenzen.' },
  feedback: { name: 'Feedback', text: 'Wie war die Präsentation über den Massentourismus?', optionen: ['Verständlich erklärt und überzeugend gegliedert', 'Frei gesprochen und lebendig vorgetragen', 'Material hilfreich und anschaulich aufbereitet', 'Zeit eingehalten und Publikum einbezogen', 'Beispiele mit Umlauten und langen Wörtern'].join('\n') },
  themen: { name: 'Themenvergabe', text: 'Wählt ein Referatsthema.', themen: ['Übernutzung der historischen Altstadt', 'Wohnraum und Mietpreise für Einheimische', 'Arbeitsplätze im saisonalen Tourismus'] }
};

export const ARTEN = Object.keys(FORMATE);

/** Eingaben in die Mitmachen-Karte des Schnellstarts. */
export async function lehrerEingabe(p, art) {
  const f = FORMATE[art];
  await p.getByRole('button', { name: 'Starte …', exact: true }).waitFor({ state: 'detached' }).catch(() => {});
  const weiter = p.locator('details.weitere');
  if (await weiter.count()) {
    if (!(await weiter.evaluate((el) => el.open))) await weiter.locator('summary').click();
  }
  await p.locator('.frageneditor').getByRole('button', { name: f.name, exact: true }).click();
  const frageFeld = p.getByLabel('Frage', { exact: true });
  if (await frageFeld.inputValue() !== (f.text ?? '')) await frageFeld.fill(f.text ?? '');
  if (art === 'umfrage' || art === 'quiz' || art === 'reihenfolge' || art === 'feedback') {
    await p.getByLabel('Antworten', { exact: true }).fill(f.optionen);
  }
  if (art === 'quiz') {
    await p.getByRole('group', { name: 'Richtige Antwort' }).getByRole('button').first().click();
  }
  if (art === 'schaetzen') {
    await p.getByLabel(/Richtige Zahl/).fill(f.ziel);
  }
  if (art === 'zuordnen') {
    for (let i = 1; i <= f.begriffe.length; i++) await p.getByLabel(`Begriff ${i}`, { exact: true }).fill(f.begriffe[i - 1]);
  }
  if (art === 'themen') {
    // Standard: zwei Felder; drittes ergänzen
    await p.getByLabel('Thema 1', { exact: true }).fill(f.themen[0]);
    await p.getByLabel('Thema 2', { exact: true }).fill(f.themen[1]);
    if (await p.getByLabel('Thema 3', { exact: true }).count() === 0) await p.getByRole('button', { name: '+ Thema' }).click();
    await p.getByLabel('Thema 3', { exact: true }).fill(f.themen[2]);
  }
}

/** Eine gültige Antwort auf der Schülerseite abgeben. */
export async function schuelerAntwort(p, art) {
  await p.getByText('Angekommen').waitFor({ timeout: 1000 }).catch(() => {});
  const los = p.locator('button.los');
  if (art === 'umfrage' || art === 'quiz' || art === 'janein') {
    await p.locator('.wahl button').first().click();
    await los.click();
  } else if (art === 'skala') {
    await p.locator('.skala button').nth(2).click();
    await los.click();
  } else if (art === 'schaetzen' || art === 'daten') {
    await p.locator('input.feld').first().fill('42');
    await los.click();
  } else if (art === 'reihenfolge') {
    const n = await p.locator('.wahl.folge button').count();
    for (let i = 0; i < n; i++) await p.locator('.wahl.folge button').nth(i).click();
    await los.click();
  } else if (art === 'zuordnen') {
    const n = await p.locator('.krit .kat').count();
    for (let i = 0; i < n; i++) await p.locator('.krit .kat').nth(i).locator('button').first().click();
    await los.click();
  } else if (art === 'graph') {
    const r = p.locator('.reglerzeile input[type=range]').first();
    await r.evaluate((el) => { el.value = String(Number(el.value) + Number(el.step || 1)); el.dispatchEvent(new Event('input', { bubbles: true })); });
    await los.click();
  } else if (art === 'zufall') {
    await p.locator('[data-test=ziehen]').click();
    await los.click();
  } else if (art === 'wortwolke') {
    await p.locator('input.feld').first().fill('Massentourismus');
    await los.click();
  } else if (art === 'frei') {
    await p.locator('textarea').first().fill('Eine Kurtaxe schützt Einheimische vor Verdrängung durch Ferienwohnungen.');
    await los.click();
  } else if (art === 'galerie') {
    await p.locator('textarea').first().fill('Gruppe 1: Städte brauchen Obergrenzen und mehr Dauerwohnraum.');
    await los.click();
  } else if (art === 'ampel') {
    await p.locator('.ampel button').first().click();
  } else if (art === 'linie') {
    await p.locator('input.regler').evaluate((el) => { el.value = '72'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await los.click();
  } else if (art === 'feedback') {
    const gruppen = p.locator('.skala.vier');
    const n = await gruppen.count();
    for (let i = 0; i < n; i++) await gruppen.nth(i).locator('button').nth(3).click();
    await los.click();
  } else if (art === 'themen') {
    await p.locator('.wahl button').first().click();
    await p.getByText(/Du hast:/).waitFor({ timeout: 8000 });
  } else if (art === 'fragen') {
    await p.locator('textarea').first().fill('Wird das Thema in der Klausur ausführlich vorkommen?');
    await p.getByRole('button', { name: 'Frage abschicken' }).click();
    await p.getByText('Angekommen').waitFor({ timeout: 8000 });
  } else {
    throw new Error('Unbekannte Art für die Schülerantwort: ' + art);
  }
}
