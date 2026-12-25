<script lang="ts">
  // Felder einer Blitzfrage für Fragenfolgen (P29, E229). Auswahl mit richtiger Antwort, Reihenfolge und Zuordnen kommen aus
  // dem Quiz-Baukasten (QuizFelder), die übrigen Arten haben hier ihre wenigen Felder. Geprüft wird mit frageAus wie in der Stunde.
  import type { MitVorlage } from '$lib/typen';
  import { dialogImpulse, MAX_LUECKEN, AMPEL_TEXT, FRAGEN_TEXT, FEEDBACK_KRITERIEN } from '$lib/mitmachen';
  import EntdeckerFelder from './EntdeckerFelder.svelte';
  import PartnerFelder from './PartnerFelder.svelte';
  import QuizFelder from './QuizFelder.svelte';
  import M from './M.svelte';
  import GraphFelder from './GraphFelder.svelte';
  import ZufallFelder from './ZufallFelder.svelte';
  let { f = $bindable() }: { f: MitVorlage } = $props();

  const PLATZ: Partial<Record<MitVorlage['art'], string>> = {
    ampel: `leer = „${AMPEL_TEXT}“`, fragen: `leer = „${FRAGEN_TEXT}“`, linie: 'These, z. B. „Homeoffice sollte ein Recht für alle sein.“',
    themen: 'Überschrift, z. B. „Referatsthemen Unit 7“', feedback: 'Wer präsentiert? z. B. „Gruppe 2: Erneuerbare Energien“',
    galerie: 'Aufgabe, z. B. „Eure drei wichtigsten Ergebnisse“', reihenfolge: 'Aufgabe, z. B. „Bringt die Schritte in die richtige Reihenfolge.“',
    zuordnen: 'Aufgabe, z. B. „Ordne zu: Aktiva oder Passiva?“', graph: 'Auftrag, z. B. „Triff die gestrichelte Parabel.“',
    zufall: 'Auftrag, z. B. „Welche Augenzahl kommt am häufigsten?“', daten: 'Frage nach einer Zahl, z. B. „Wie viele Minuten dauert dein Schulweg?“'
  };
  const abschnitte = $derived(['fehler','belege','karten'].includes(f.art));
  const zeilenArt = $derived(f.art === 'mehrfach' || f.art === 'budget' || f.art === 'umfrage' || f.art === 'themen' || f.art === 'feedback');
  const zmax = $derived(['mehrfach','budget','umfrage'].includes(f.art) ? 6 : f.art === 'themen' ? 20 : 5);
  const zmin = $derived(f.art === 'feedback' ? 0 : f.art === 'mehrfach' ? 3 : 2);
  const wort = $derived(f.art === 'themen' ? 'Thema' : f.art === 'feedback' ? 'Kriterium' : 'Antwort');
  const zahl = (n: number | undefined) => (n === undefined || !Number.isFinite(n) ? '' : String(n).replace('.', ','));
  // Vorschau, sobald irgendwo eine Formel zwischen Dollarzeichen steht (E308)
  const formeln = $derived([f.text, ...(f.optionen ?? []), ...(f.korrekturen ?? []), ...(f.kategorien ?? []), ...(f.luecken ?? [])].filter((x) => x?.includes('$')));
  function weg(i: number) {
    f.optionen?.splice(i, 1);
    if (f.art === 'fehler') f.korrekturen?.splice(i, 1);
    if (f.art === 'mehrfach' || f.art === 'belege') f.loesung = f.loesung?.filter(x => x !== i).map(x => x > i ? x - 1 : x);
  }
  function beispiel() {
    if (f.art === 'tps') Object.assign(f, { text: 'Should companies offer a four-day week?', optionen: ['Note one benefit or risk.', 'Compare your views and find common ground.', 'Share your recommendation and one reason.'] });
    if (f.art === 'interview') Object.assign(f, { text: 'Interview each other about your work placement.', optionen: ['What task did you enjoy most?', 'Which skill would you like to improve?'] });
    if (f.art === 'peer') Object.assign(f, { text: 'Read your partner’s outline and give feedback.', optionen: ['Which main idea is particularly clear?', 'Where could your partner use their own words?'] });
    if (f.art === 'werkstatt') Object.assign(f, { text: 'Write a short comment on working from home.', optionen: ['Is your position clear?', 'Check your example and linking words.'] });
    if (f.art === 'belege') Object.assign(f, { text: 'Identify evidence that flexible hours benefit staff.', optionen: ['The firm changed its opening hours in June.', 'Parents can now collect their children on time.', 'Staff report feeling less stressed.'], loesung: [1,2] });
    if (f.art === 'fehler') Object.assign(f, { text: 'Find and correct the mistakes in this email.', optionen: ['Thank you for your enquiry.', 'We has received your order.', 'I look forward to hear from you.'], korrekturen: ['', 'We have received your order.', 'I look forward to hearing from you.'] });
    if (f.art === 'argumente') f.text = 'Should trainees be allowed to work from home?';
    if (f.art === 'karten') Object.assign(f, { text: 'Prioritise the tasks for your first day at work.', optionen: ['Meet the team', 'Set up email', 'Read the handbook'], kategorien: ['First hour', 'Later today', 'This week'] });
    if (f.art === 'mehrfach') Object.assign(f, { text: 'Which phrases are suitable for a formal email?', optionen: ['Dear Ms Green,', 'Hey mate!', 'Yours sincerely,'], loesung: [0, 2] });
    if (f.art === 'budget') Object.assign(f, { text: 'Was ist bei einem Praktikumsplatz wichtig?', optionen: ['Arbeitsweg', 'Betreuung', 'Abwechslungsreiche Aufgaben'] });
    if (f.art === 'luecken') Object.assign(f, { text: 'She ___ to work by train yesterday. Today she ___ working from home.', luecken: ['went|travelled|traveled', 'is'] });
  }
</script>

{#if f.art === 'infogap' || f.art === 'rollen'}
  <PartnerFelder bind:f />
{:else if ['bildpunkt','mindmap','escape','duell'].includes(f.art)}
  <EntdeckerFelder bind:f />
{:else}
{#if ['belege','fehler','argumente','karten','mehrfach','budget','luecken'].includes(f.art) && !f.text && !f.optionen?.some(Boolean) && !f.luecken?.some(Boolean) || dialogImpulse[f.art] && !f.text && JSON.stringify(f.optionen) === JSON.stringify(dialogImpulse[f.art])}
  <button type="button" class="chip" onclick={beispiel}>Beispiel einsetzen</button>
{/if}

<label class="feld"><span>{f.art === 'argumente' ? 'These' : abschnitte ? 'Arbeitsauftrag' : f.art === 'luecken' ? 'Text mit ___ für jede Lücke' : f.art === 'linie' ? 'These' : f.art === 'galerie' ? 'Arbeitsauftrag für die Gruppen' : f.art === 'themen' ? 'Aufgabe oder Überschrift' : 'Frage'}</span>
  <textarea class="eingabe" rows="2" maxlength="300" placeholder={PLATZ[f.art] ?? 'Frage tippen oder diktieren'} bind:value={f.text} data-test="fragetext"></textarea></label>

{#if f.art === 'graph'}
  <GraphFelder bind:f />
{:else if f.art === 'zufall'}
  <ZufallFelder bind:f />
{:else if f.art === 'galerie'}
  <label class="feld"><span>Abgabe pro Gruppe</span>
    <select class="eingabe" value={f.abgabe ?? 'text'} onchange={(ev) => f.abgabe = ev.currentTarget.value as MitVorlage['abgabe']}>
      <option value="text">Text</option><option value="beides">Text oder Datei</option><option value="datei">Datei erforderlich</option>
    </select>
  </label>
  <p class="klein leise">{(f.abgabe ?? 'text') === 'text' ? 'Text: Die Gruppe schreibt am Handy bis zu 600 Zeichen. Für Fotos oder Dateien „Text oder Datei“ wählen.' : f.abgabe === 'beides' ? 'Text oder Datei: Die Gruppe schreibt etwas oder hängt ein Foto bzw. Dokument an.' : 'Datei erforderlich: Die Gruppe muss ein Foto oder Dokument hochladen.'} Erst wenn du die Galerie an der Tafel freigibst, sieht die Klasse die Abgaben; es wird nichts automatisch gezeigt.</p>
  {#if f.abgabe && f.abgabe !== 'text'}
    <p class="klein leise">PDF, PowerPoint (.pptx), ODP, Word (.docx), JPG oder PNG bis 10 MB je Gerät, 64 MB pro Raum. Dateien werden unverändert gesendet, Metadaten können enthalten sein. Nur du kannst Dateien herunterladen. Sichere sie vor dem Beenden des Raums.</p>
  {/if}
{/if}
{#if dialogImpulse[f.art]}
  {@const variabel = f.art === 'interview' || f.art === 'peer'}
  <p class="klein">{f.art === 'tps' ? 'Eigene Notizen bleiben auf dem Gerät. Nur das gemeinsame Ergebnis wird gesendet.'
    : f.art === 'interview' ? 'Ein Gerät pro Paar. Beide beantworten nacheinander dieselben Fragen.'
    : f.art === 'peer' ? 'Ein Gerät pro Paar. Die Rückmeldung wird vor der Abgabe gemeinsam gelesen.'
    : 'Der gesamte Ablauf läuft ohne Namensliste. Nur die überarbeitete Fassung wird gesendet. Keine persönlichen Angaben verwenden.'}</p>
  {#each f.optionen ?? [] as _, j}
    <label class="feld"><span>{f.art === 'tps' ? ['Think','Pair','Share'][j] : (f.art === 'peer' ? 'Feedbackimpuls ' : f.art === 'interview' ? 'Interviewfrage ' : 'Prüfpunkt ') + (j+1)}</span>
      <input class="eingabe" maxlength="120" bind:value={f.optionen![j]} />
    </label>
    {#if variabel && f.optionen!.length > 1}
      <button type="button" class="chip" onclick={() => f.optionen!.splice(j,1)}>Eintrag {j+1} entfernen</button>
    {/if}
  {/each}
  {#if variabel && (f.optionen?.length ?? 0) < 4}
    <button type="button" class="chip" onclick={() => f.optionen!.push('')}>{f.art === 'peer' ? '+ Feedbackimpuls' : '+ Interviewfrage'}</button>
  {/if}
{:else if f.art === 'argumente'}
  <p class="klein">Pro oder Contra mit Begründung und optionalem Beleg. Du gibst jeden Beitrag einzeln für die Tafel frei.</p>
{:else if abschnitte}
  {#if f.art === 'karten'}
    <p class="klein">Die Klasse sortiert frei. Für feste Lösungen wähle „Zuordnen“.</p>
    {#each f.kategorien ?? [] as _, j}
      <div class="reihe"><input class="eingabe raum" aria-label="Kategorie {j+1}" placeholder="Kategorie {j+1}" maxlength="40" bind:value={f.kategorien![j]} />
        <button class="chip" aria-label="Kategorie {j+1} entfernen" disabled={f.kategorien!.length <= 2} onclick={() => f.kategorien!.splice(j,1)}>×</button></div>
    {/each}
    <button class="chip" disabled={(f.kategorien?.length ?? 0) >= 5} onclick={() => f.kategorien!.push('')}>+ Kategorie</button>
  {:else}
    <p class="klein">{f.art === 'belege' ? 'Eine Textstelle je Zeile. Markiere optional eigene Belege für den Vergleich.' : 'Ein Satz je Zeile. Trage nur bei fehlerhaften Sätzen eine Musterkorrektur ein.'}</p>
  {/if}
  {#if !f.optionen?.some(Boolean)}
    <label class="feld"><span>Mehrere Zeilen einfügen · 2 bis 8</span>
      <textarea class="eingabe" rows="2" placeholder="Eine Zeile pro Eintrag" onchange={(ev) => {
        const werte = ev.currentTarget.value.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
        if (werte.length >= 2 && werte.length <= 8 && werte.every(x => x.length <= 120)) {
          f.optionen = werte;
          if (f.art === 'belege') f.loesung = [];
          if (f.art === 'fehler') f.korrekturen = werte.map(() => '');
        } else if (werte.length) {
          ev.currentTarget.setCustomValidity('2 bis 8 Zeilen mit höchstens 120 Zeichen je Eintrag einfügen.');
          ev.currentTarget.reportValidity();
        }
      }} oninput={(ev) => ev.currentTarget.setCustomValidity('')}></textarea></label>
  {/if}
  {#each f.optionen ?? [] as _, j}
    <div class="zeilen">
      <div class="reihe">
        {#if f.art === 'belege'}
          <input type="checkbox" style="width:24px;height:24px" aria-label="Musterbeleg {j+1}" checked={f.loesung?.includes(j) ?? false}
            onchange={(ev) => f.loesung = ev.currentTarget.checked ? [...(f.loesung ?? []), j] : f.loesung?.filter(i => i !== j)} />
        {/if}
        <input class="eingabe raum" maxlength="120" placeholder="{f.art === 'karten' ? 'Karte' : 'Textstelle'} {j+1}" aria-label="Eintrag {j+1}" bind:value={f.optionen![j]} />
        <button class="chip" aria-label="Eintrag {j+1} entfernen" disabled={f.optionen!.length <= 2} onclick={() => weg(j)}>×</button>
      </div>
      {#if f.art === 'fehler'}
        <input class="eingabe" maxlength="120" placeholder="Korrektur oder leer lassen" aria-label="Korrektur {j+1}" value={f.korrekturen?.[j] ?? ''} oninput={(ev) => { f.korrekturen ??= []; f.korrekturen[j] = ev.currentTarget.value; }} />
      {/if}
    </div>
  {/each}
  <button class="chip" disabled={(f.optionen?.length ?? 0) >= 8} onclick={() => { f.optionen!.push(''); if (f.art === 'fehler') f.korrekturen?.push(''); }}>+ {f.art === 'karten' ? 'Karte' : 'Textstelle'}</button>
{:else if f.art === 'luecken'}
  <div class="reihe"><button class="chip" disabled={f.text.length > 296 || f.text.split('___').length > MAX_LUECKEN} onclick={() => f.text += ' ___'}>+ Lücke</button>
    <small>Bis zu {MAX_LUECKEN} Lücken. Alternativen mit | trennen. Großschreibung ist egal.</small>
    <small class:warn-text={f.text.split('___').length - 1 > MAX_LUECKEN} aria-live="polite">{f.text.split('___').length - 1} von {MAX_LUECKEN} Lücken{f.text.split('___').length - 1 > MAX_LUECKEN ? ` · mehr als ${MAX_LUECKEN} gehen nicht, bitte eine Lücke streichen oder den Text auf zwei Folien verteilen` : ''}</small></div>
  {#each f.text.split('___').slice(1, MAX_LUECKEN + 1) as _, i}
    <label class="feld"><span>Lösung {i+1}</span><input class="eingabe" maxlength="120" value={f.luecken?.[i] ?? ''} oninput={(ev) => { f.luecken ??= []; f.luecken[i] = ev.currentTarget.value; }} /></label>
  {/each}
{:else if f.art === 'quiz' || f.art === 'reihenfolge' || f.art === 'zuordnen'}
  <QuizFelder bind:f />
{:else if f.art === 'schaetzen'}
  <label class="feld kurz"><span>Richtige Zahl (leer = ohne Auflösung)</span>
    <input class="eingabe" inputmode="decimal" value={zahl(f.richtig)} oninput={(e) => { const t = e.currentTarget.value.trim().replace(',', '.'); f.richtig = t && Number.isFinite(Number(t)) ? Number(t) : undefined; }} /></label>
{:else if f.art === 'wortwolke'}
  <div class="reihe"><span class="klein leise">Wörter je Person</span>{#each [1, 2, 3] as n}<button class="chip" aria-pressed={(f.max ?? 3) === n} onclick={() => (f.max = n)}>{n}</button>{/each}</div>
{:else if zeilenArt}
  {#if f.art === 'mehrfach'}
    <p class="klein">Richtige Antworten anhaken. Jeder Treffer zählt einen Punkt, jede falsche Auswahl kostet einen. Mindestens null Punkte.</p>
  {:else if f.art === 'budget'}
    <div class="reihe">Punkte je Person {#each [3,5,10] as n}<button class="chip" aria-pressed={f.budget === n} onclick={() => f.budget = n}>{n}</button>{/each}</div>
  {/if}
  <div class="zeilen">
    {#each f.optionen ?? [] as _, j}
      <div class="reihe">
        <span class="klein leise nr">{f.art === 'umfrage' ? String.fromCharCode(65 + j) : j + 1}</span>
        {#if f.art === 'mehrfach'}
          <input type="checkbox" style="width:24px;height:24px" aria-label="Antwort {j+1} richtig" checked={f.loesung?.includes(j) ?? false}
            onchange={(ev) => f.loesung = ev.currentTarget.checked ? [...(f.loesung ?? []), j] : f.loesung?.filter(i => i !== j)} />
        {/if}
        <input class="eingabe raum" aria-label="{wort} {j + 1}" maxlength={f.art === 'themen' ? 120 : 80} bind:value={f.optionen![j]} />
        <button class="chip" aria-label="{wort} {j + 1} entfernen" disabled={(f.optionen?.length ?? 0) <= zmin} onclick={() => weg(j)}>×</button>
      </div>
    {/each}
    <div class="reihe"><button class="chip" disabled={(f.optionen?.length ?? 0) >= zmax} onclick={() => f.optionen!.push('')}>+ {wort}</button>
      {#if f.art === 'feedback' && !f.optionen?.length}<span class="klein leise">leer = {FEEDBACK_KRITERIEN.join(', ')}</span>{/if}</div>
  </div>
  {#if f.art === 'themen'}
    <div class="reihe"><span class="klein leise">Plätze je Thema</span>{#each [1, 2, 3, 4, 5] as n}<button class="chip" aria-pressed={(f.plaetze ?? 1) === n} onclick={() => (f.plaetze = n)}>{n}</button>{/each}
      <span class="klein">= <b class="zahl">{(f.optionen ?? []).filter((x) => x.trim()).length * (f.plaetze ?? 1)}</b> Plätze</span></div>
  {/if}
{:else if f.art !== 'graph' && f.art !== 'zufall' && f.art !== 'daten'}
  <p class="klein leise">Für diese Art reicht der Text. Die Handys zeigen die Antwortmöglichkeiten selbst.</p>
{/if}

{/if}
<details class="klein formeln">
  <summary>Formeln schreiben</summary>
  <p class="leise">Zwischen zwei Dollarzeichen: <code>$x^2$</code> Hochzahl, <code>$(x+1)/2$</code> Bruch, <code>$sqrt(9)$</code> Wurzel, <code>$x_1$</code> Index, <code>$x &lt;= 5$</code> Vergleich, <code>$graph: x^2-4$</code> Funktionsgraph (mehrere Terme mit ; trennen), <code>$tabelle: 2x+1$</code> Wertetabelle (anderer Bereich mit <code>$tabelle: 2x+1; x 0 4$</code>). Zahlen in Lösungen dürfen verschieden geschrieben sein (0,5 = 1/2).</p>
</details>
{#if formeln.length}
  <div class="karte vorschau" aria-label="So sehen die Formeln aus">
    {#each formeln as z}<p><M t={z} /></p>{/each}
  </div>
{/if}
<style>
  .formeln { margin-top: 8px; }
  .vorschau { padding: 8px 12px; }
  .vorschau p { margin: 4px 0; }
  .warn-text { color: var(--leo-warnung); }
  .feld { display: grid; gap: 4px; }
  .feld span { font-size: var(--leo-text-s); color: var(--leo-leise); }
  .feld textarea { width: 100%; font: inherit; resize: vertical; }
  .kurz input { max-width: 14em; }
  .zeilen { display: grid; gap: 6px; }
  .reihe { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-top: 6px; }
  .nr { width: 1.5em; text-align: center; }
  .raum { flex: 1; min-width: 8em; }
  [aria-pressed='true'] { background: var(--leo-akzent-hell); border-color: var(--leo-akzent); color: var(--leo-akzent); }
</style>
