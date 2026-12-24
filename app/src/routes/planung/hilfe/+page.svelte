<script lang="ts">
  // Hilfe zur Planung (E237): bebilderte Anleitung in 6 Schritten. Die Bilder sind kleine Nachbauten der echten Bedienelemente.
  import Seitenkopf from '$lib/ui/Seitenkopf.svelte';
  import { page } from '$app/state';
  const zurueck = $derived(page.url.searchParams.get('von') ? { href: page.url.searchParams.get('von')!, text: 'Zurück' } : { href: '/planung', text: 'Planung' });
  const schritte = [
    ['halbjahr', 'Halbjahr ansehen'], ['reihen', 'Reihen anlegen'], ['faehigkeiten', 'Fähigkeiten festlegen'],
    ['ziehen', 'Auf Blöcke ziehen'], ['klausuren', 'Klausuren eintragen'], ['stunden', 'Stunden vorbereiten']
  ] as const;
</script>

<svelte:head><title>Hilfe zur Planung</title></svelte:head>
<Seitenkopf titel="Hilfe zur Planung" info="So planst du eine Klasse" {zurueck} />

<div class="seite" data-test="planung-hilfe-seite">
  <nav class="inhalt karte" aria-label="Schritte">
    <b>Planung in 6 Schritten</b>
    {#each schritte as [id, name], i}<a href="#{id}"><span class="nr kl">{i + 1}</span>{name}</a>{/each}
  </nav>

  <p class="einleitung">Von oben nach unten: erst das Halbjahr, dann die Stunden. Alles steht auf einer Seite, und nichts muss in einer festen Reihenfolge passieren. Das Fragezeichen oben rechts bringt dich jederzeit hierher.</p>

  <section class="karte schritt" id="halbjahr">
    <span class="nr">1</span>
    <div>
      <h2>Halbjahr ansehen</h2>
      <p>Öffne unter <b>Klassen</b> die Klasse und dort <b>Planung</b>. Oben siehst du die Zahlen: wie viele Blöcke das Halbjahr hat, wie viele gehalten sind und ob noch Puffer bleibt. Darunter folgt der Zeitstrahl mit Ferien, Feiertagen und Ausfällen. Ein Klick auf einen Block öffnet die Stunde.</p>
      <div class="bild" aria-hidden="true">
        <div class="zahlen"><span><b>19</b> Blöcke</span><span><b>7</b> gehalten</span><span><b>12</b> übrig</span><span><b>2</b> Puffer</span></div>
        <div class="gitter"><i>1</i><i>2</i><i>3</i><i class="ka">KA</i><i>4</i><i class="fe"></i><i>5</i><i>6</i></div>
        <div class="gitter"><em class="b1">Unit 5 · Tourism</em><em class="b2">Unit 6</em></div>
      </div>
    </div>
  </section>

  <section class="karte schritt" id="reihen">
    <span class="nr">2</span>
    <div>
      <h2>Reihen anlegen</h2>
          <p>Bei leerer Planung siehst du drei Beispiele. Erst „3 Beispiele übernehmen“ plant sie ein. Über „Beispiele zeigen“ kannst du sie auch an bestehende Reihen anhängen. Die kommenden Stunden tragen dieselbe Farbe und zeigen die Reihenfolge der Blöcke. Auf breiten Bildschirmen stehen sie rechts neben den Reihen.</p>
      <p>Unter dem Zeitstrahl legst du mit <b>+ Reihe</b> Unterrichtsreihen an: Titel und Anzahl der Blöcke. Klausur- und Ausfallblöcke überspringt L.E.O. von selbst. Den rechten Rand eines Balkens ziehst du länger oder kürzer, den ganzen Balken ziehst du nach oben oder unten, um die Reihenfolge zu ändern. Reihen, die du noch nicht einplanen willst, legst du in den Vorrat.</p>
      <p>An jeder Reihe erstellst du mit <b>+ Kann-Liste erstellen</b> die „Ich kann …“-Sätze für die Klasse. Aus den Themen der Reihe schlägt L.E.O. Punkte vor. Alle Kann-Listen einer Klasse findest du auch oben unter „Mehr“.</p>
      <div class="bild" aria-hidden="true"><div class="gitter"><em class="b1 lang">Unit 5 · Tourism <u></u></em><em class="b2">Unit 6</em></div></div>
      <p class="tipp">Tipp: Reihen aus dem Vorjahr übernimmst du mit „Übernehmen …“ oder aus „Meine Reihen“.</p>
    </div>
  </section>

  <section class="karte schritt" id="faehigkeiten">
    <span class="nr">3</span>
    <div>
      <h2>Fähigkeiten festlegen</h2>
          <p>Wähle bei der Unterrichtsreihe <b>+ Fähigkeit</b>. Tippe vorhandene Ziele an oder gib eine neue Fähigkeit ein. Mehrere Ziele sind möglich. Wenn du die Reihe verschiebst, bleiben ihre Ziele dabei. Für die Grobplanung genügt das.</p>
      <div class="bild" aria-hidden="true"><span class="fkc c1">Erörtern <small>Pro und Contra, Stellung beziehen</small></span><span class="fkc c2">Mediation</span><span class="fkc an">+ Fähigkeit anlegen</span></div>
    </div>
  </section>

  <section class="karte schritt" id="ziehen">
    <span class="nr">4</span>
    <div>
      <h2>Fähigkeiten auf Blöcke ziehen</h2>
      <p>Öffne unter dem Zeitstrahl „Einzelne Stunden markieren und Übungsstand ansehen“. Nur konkrete Stunden zählen für den Übungsstand. Ziehe eine Fähigkeit aus der Leiste auf einen Block in der Spur „Fähigkeiten“. Ein Block darf mehrere haben. Wenn Ziehen auf deinem Gerät hakt, tippe die Fähigkeit an und dann den Block. Zum Entfernen tippst du den farbigen Streifen im Block an. Im Stundenblatt steht sie unter „Fähigkeit“ und zählt dort als geübt.</p>
      <div class="bild" aria-hidden="true"><div class="gitter"><i>1</i><i>2</i><i>3</i><i>4</i></div><div class="gitter"><span class="fz"><s class="c1"></s></span><span class="fz ziel"></span><span class="fz"><s class="c1"></s><s class="c2"></s></span><span class="fz"></span></div><span class="fkc c1 zieht">Erörtern</span></div>
    </div>
  </section>

  <section class="karte schritt" id="klausuren">
    <span class="nr">5</span>
    <div>
      <h2>Klausuren eintragen</h2>
      <p>Klausuren stehen als eigene Blöcke im selben Zeitstrahl. Darunter zeigt die Karte „Klausuren“ je Klausur den <b>Weg zur Klausur</b>: Termin, Stoff, Kann-Liste und Checkliste. So siehst du, welche Fähigkeiten bis dahin noch nicht geübt wurden.</p>
      <div class="bild" aria-hidden="true"><span class="ka">KA 1<small>Do 8.10.</small></span><span class="amp">Stoff 3 von 5 Fähigkeiten geübt</span></div>
    </div>
  </section>

  <section class="karte schritt" id="stunden">
    <span class="nr">6</span>
    <div>
      <h2>Stunden vorbereiten</h2>
      <p>Weiter unten stehen die <b>Kommenden Stunden</b>. Ein Klick öffnet das Stundenblatt: Thema, Ziel und Ablauf sind sofort da, alles andere klappst du bei Bedarf auf. Dort hängst du auch Quiz, Umfragen und Material an. Fällt eine Stunde aus, fragt L.E.O. nach, ob der Stoff nachrücken soll.</p>
      <div class="bild" aria-hidden="true"><div class="kz"><b>Mo 14.12.</b><span>Unit 5 · Tourism: Overtourism<small>Ablauf 90′ · Quiz · Erörtern</small></span><em>fertig</em></div></div>
    </div>
  </section>

  <section class="karte">
    <h2>Noch Fragen?</h2>
    <p>Die <b>Woche</b> (zweiter Reiter) zeigt diese Woche nur für die eine Klasse. In der Planung unter Klassen siehst du dagegen alle Klassen auf einmal. „Interaktiver Unterricht“ erklärt sich auf seiner Seite selbst.</p>
    <p><a class="link" href="/planung">Zur Planung ›</a></p>
  </section>
</div>

<style>
  .seite { padding: 24px 32px 48px; display: flex; flex-direction: column; gap: 16px; max-width: 980px; }
  .inhalt { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  .inhalt a { display: inline-flex; align-items: center; gap: 8px; padding: 6px 12px; border-radius: var(--leo-r-pill); border: 1px solid var(--leo-linie); color: var(--leo-tinte); text-decoration: none; font-size: 14px; }
  .inhalt a:hover { border-color: var(--leo-akzent); }
  .einleitung { margin: 0; max-width: 70ch; line-height: 1.5; color: var(--leo-leise); }
  .schritt { display: grid; grid-template-columns: 44px 1fr; gap: 16px; scroll-margin-top: 90px; }
  .nr { width: 40px; height: 40px; border-radius: 50%; background: var(--leo-akzent); color: var(--leo-auf-akzent); display: grid; place-items: center; font-weight: 700; font-size: 18px; }
  .nr.kl { width: 22px; height: 22px; font-size: 12px; }
  h2 { margin: 0 0 6px; font-size: 18px; }
  p { margin: 0 0 8px; line-height: 1.5; max-width: 70ch; }
  .tipp { background: var(--leo-stern-hell); color: var(--leo-stern-text); border-radius: var(--leo-r-m); padding: 8px 12px; font-size: 14px; }
  .bild { margin: 10px 0; padding: 14px; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-l); background: var(--leo-flaeche-leise); max-width: 720px; display: flex; flex-direction: column; gap: 8px; position: relative; }
  .zahlen { display: flex; gap: 24px; font-size: 13px; color: var(--leo-leise); }
  .zahlen b { font-size: 22px; color: var(--leo-tinte); margin-right: 2px; }
  .gitter { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 3px; }
  .gitter i { font-style: normal; font-size: 11px; text-align: center; padding: 5px 0; background: var(--leo-karte); border: 1px solid var(--leo-linie-fein); border-radius: 4px; color: var(--leo-leise); }
  .gitter i.ka { background: var(--leo-akzent); color: var(--leo-auf-akzent); font-weight: 700; }
  .gitter i.fe { background: repeating-linear-gradient(135deg, var(--leo-linie-fein) 0 5px, transparent 5px 10px); }
  .gitter em { font-style: normal; font-size: 12px; color: #fff; border-radius: 7px; padding: 6px 10px; position: relative; }
  .b1 { background: var(--leo-akzent); grid-column: span 5; } .b2 { background: #5d8a8e; grid-column: span 3; }
  .b1.lang { grid-column: span 6; } .b1 u { position: absolute; right: 0; top: 0; bottom: 0; width: 12px; background: rgba(255, 255, 255, .4); border-radius: 0 7px 7px 0; }
  .fkc { display: inline-flex; align-items: baseline; gap: 6px; background: var(--leo-karte); border: 1px solid var(--leo-linie); border-left: 5px solid var(--c, #5d8a8e); border-radius: var(--leo-r-pill); padding: 6px 12px; font-weight: 600; font-size: 13px; width: fit-content; }
  .fkc small { color: var(--leo-leise); font-weight: 400; font-size: 12px; }
  .fkc.c1 { --c: #5d8a8e; } .fkc.c2 { --c: #d9a441; }
  .fkc.an { border: 1px solid var(--leo-akzent); background: var(--leo-akzent-hell); color: var(--leo-akzent); }
  .fkc.zieht { position: absolute; left: 36%; top: 62px; box-shadow: var(--leo-schatten-pop); transform: rotate(-2deg); border-color: var(--leo-akzent); border-left-color: #5d8a8e; }
  .fz { min-height: 32px; border: 1px solid var(--leo-linie-fein); border-radius: 4px; padding: 3px; display: flex; flex-direction: column; gap: 3px; background: var(--leo-karte); }
  .fz.ziel { background: var(--leo-akzent-hell); outline: 2px dashed var(--leo-akzent); outline-offset: -3px; }
  .fz s { display: block; height: 8px; border-radius: 3px; background: #5d8a8e; } .fz s.c2 { background: #d9a441; }
  .ka { background: var(--leo-akzent); color: var(--leo-auf-akzent); border-radius: 8px; padding: 6px 12px; font-weight: 700; width: fit-content; }
  .ka small { display: block; font-weight: 500; font-size: 11px; }
  .amp { background: var(--leo-stern-hell); color: var(--leo-stern-text); border-radius: var(--leo-r-m); padding: 6px 12px; font-weight: 600; width: fit-content; font-size: 13px; }
  .kz { display: grid; grid-template-columns: 90px 1fr auto; gap: 12px; align-items: center; font-size: 13px; }
  .kz small { display: block; color: var(--leo-leise); font-size: 12px; }
  .kz em { font-style: normal; font-weight: 700; color: var(--leo-akzent); background: var(--leo-akzent-hell); padding: 3px 10px; border-radius: var(--leo-r-pill); font-size: 12px; }
  @media (max-width: 719px) { .seite { padding: 12px; } .schritt { grid-template-columns: 1fr; } }
</style>
