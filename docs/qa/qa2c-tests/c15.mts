// QA 2C · C15: Einstiegspunkte, Sperren und Wiederanlauf der Nachprüfung.
// C15-01 prüft nur die Hilfsfunktion starteUntisAbgleich. C15-02 bis C15-09
// prüfen die tatsächlichen Aufrufwege (WebUntis-Seite, Anmeldungen-Seite,
// Automatik) über den Quelltext-Harness in aufrufwege.mts: echte Funktionen,
// synthetische Doubles für Anmeldung, Abruf, Speicherung, Abmeldung und
// Rückfrage, kontrolliert angehaltene Promises. Kein Browser.
import { FallSammler } from './fall.mts';
import {
  neueAufrufUmgebung, starteWeg, starteManuell, starteAutomatisch, starteAnmeldung,
  tor, warte, warteAuf, zaehlerKurz, ABGLEICH_LAEUFT_TEXT
} from './aufrufwege.mts';

const WEGE = ['manuell', 'automatisch', 'Anmeldung'] as const;

async function sicheresErgebnis(p: Promise<any>): Promise<{ ok: boolean; wert?: any; fehler?: string; art?: string }> {
  try { return { ok: true, wert: await p }; }
  catch (e) { return { ok: false, fehler: e instanceof Error ? e.message : String(e), art: e instanceof Error ? e.constructor.name : typeof e }; }
}

export async function laufeC15(s: FallSammler): Promise<void> {
  // 1. Nur die Hilfsfunktion starteUntisAbgleich, ausdrücklich getrennt von den Aufrufwegen.
  await s.fallAsync('C15-01', 'Hilfsfunktion starteUntisAbgleich: alle neun Paarungen, Fehlerfreigabe, fremder Datenbestand (kein Aufrufweg-Test)', async () => {
    const mod: any = await import('../../../app/src/lib/untisauto.ts');
    const start = mod.starteUntisAbgleich;
    if (typeof start !== 'function') {
      return {
        ok: false,
        soll: 'Die Hilfsfunktion starteUntisAbgleich sperrt je Datenbestand und gibt bei Erfolg und Fehler frei; alle neun Paarungen sind getestet.',
        ist: { verfuegbar: false, exportiert: Object.keys(mod).filter((k) => k.toLowerCase().includes('abgleich') || k.includes('sperre')) },
        auswirkung: 'Auf diesem Stand fehlt die gemeinsame Sperr-Hilfsfunktion; die Aufrufwege können nicht gemeinsam sperren.',
        minimal: 'untisauto.ts exportiert kein starteUntisAbgleich.'
      };
    }
    const paare: any[] = [];
    let alle = true;
    for (const erster of WEGE) {
      for (const zweiter of WEGE) {
        const daten = {};
        const t = tor();
        const aufrufe: string[] = [];
        const p1 = start(daten, async () => { aufrufe.push(erster); await t.promise; return 'ergebnis-erst'; });
        const zweiterLauf = start(daten, async () => { aufrufe.push('zweiter:' + zweiter); return 'falsch'; });
        const blockiert = zweiterLauf === undefined && aufrufe.length === 1 && aufrufe[0] === erster;
        const fremd = await start({}, async () => 'fremd-frei');
        t.loesen();
        const ergebnis = await p1;
        const nachErfolg = await start(daten, async () => 'nach-erfolg');
        let fehlerText = '';
        const tf = tor();
        const pF = start(daten, async () => { await tf.promise; throw new Error('Netzfehler'); });
        const waehrendFehler = start(daten, async () => 'falsch') === undefined;
        tf.loesen();
        try { await pF; } catch (e) { fehlerText = e instanceof Error ? e.message : String(e); }
        const nachFehler = await start(daten, async () => 'nach-fehler');
        const ok = blockiert && fremd === 'fremd-frei' && ergebnis === 'ergebnis-erst' && nachErfolg === 'nach-erfolg' &&
          waehrendFehler && fehlerText === 'Netzfehler' && nachFehler === 'nach-fehler';
        if (!ok) alle = false;
        paare.push({ erster, zweiter, blockiert, fremdFrei: fremd === 'fremd-frei', ergebnisErhalten: ergebnis === 'ergebnis-erst', nachErfolgFrei: nachErfolg === 'nach-erfolg', waehrendFehlerGesperrt: waehrendFehler, fehlerWeitergegeben: fehlerText === 'Netzfehler', nachFehlerFrei: nachFehler === 'nach-fehler' });
      }
    }
    return {
      ok: alle,
      soll: 'Hilfsfunktion (nicht Browser, nicht Aufrufwege): neun Paarungen sperren den zweiten Lauf, fremder Datenbestand bleibt frei, Erfolg und Fehler geben den Datenbestand wieder frei und geben das Ergebnis bzw. den Fehler weiter.',
      ist: { verfuegbar: true, paare, alle },
      auswirkung: alle ? undefined : 'Die Hilfsfunktion sperrt nicht zuverlässig oder gibt nicht in allen Fällen frei.',
      minimal: paare.filter((x) => !x.blockiert || !x.nachFehlerFrei).slice(0, 2)
    };
  });

  // 2. Tatsächliche Einstiegspunkte: alle neun Paarungen mit gehaltenem Abruf.
  await s.fallAsync('C15-02', 'Tatsächliche Einstiegspunkte: alle neun Paarungen mit kontrolliert gehaltenem Abruf', async () => {
    const paare: any[] = [];
    let alle = true;
    for (const erster of WEGE) {
      for (const zweiter of WEGE) {
        const u = await neueAufrufUmgebung();
        const gate = tor();
        u.steuerung.halteAbruf = gate.promise;
        const p1 = starteWeg(u, erster);
        const p1Erg = sicheresErgebnis(p1);
        const erreicht = await warteAuf(u.zaehler, 'abruf', 1);
        const p2 = starteWeg(u, zweiter);
        const p2Erg = sicheresErgebnis(p2);
        await warte(15);
        const waehrend = zaehlerKurz(u.zaehler);
        const zweiterFehler = p2Erg;
        gate.loesen();
        const erstErg = await p1Erg;
        const zweitErg = await zweiterFehler;
        await warte(10);
        const ende = zaehlerKurz(u.zaehler);
        const nurEinLaufWaehrend = erreicht && waehrend.anmeldung === 1 && waehrend.abruf === 1 &&
          waehrend.speicherung === 0 && waehrend.abmeldung === 0 && waehrend.uebernahme === 0;
        const zweiterBlockiert =
          zweiter === 'manuell' ? u.zaehler.zeige.includes(ABGLEICH_LAEUFT_TEXT) :
          zweiter === 'Anmeldung' ? (!zweitErg.ok && zweitErg.fehler === ABGLEICH_LAEUFT_TEXT) :
          true; // Automatik kehrt still zurück (laeuft/fällig oder gemeinsame Sperre)
        const endeOk = ende.anmeldung === 1 && ende.abruf === 1 && ende.speicherung === 1 &&
          ende.abmeldung === 1 && ende.uebernahme === 1 && erstErg.ok;
        const ok = nurEinLaufWaehrend && zweiterBlockiert && endeOk;
        if (!ok) alle = false;
        paare.push({
          erster, zweiter, erreicht, nurEinLaufWaehrend, zweiterBlockiert,
          zeige: u.zaehler.zeige, zweiterErgebnis: zweitErg, erstErgebnis: erstErg,
          waehrend, ende, endeOk
        });
      }
    }
    return {
      ok: alle,
      soll: 'Neun Paarungen der tatsächlichen Einstiegspunkte (WebUntis-Seite, Automatik, Anmeldungen): während eines gehaltenen Abrufs startet der zweite Weg nicht; Zähler bleiben bei Anmeldung 1, Abruf 1, Speicherung 0, Abmeldung 0. Nach Freigabe genau ein Lauf mit Anmeldung 1, Abruf 1, Speicherung 1, Abmeldung 1, Übernahme 1.',
      ist: { paare, alle, hinweis: 'Quelltext-Harness, kein Browser: echte Handler/Module mit synthetischen Promises und Zählern.' },
      auswirkung: alle ? undefined : 'Mindestens eine Paarung startet parallel oder zählt mehr als einen Lauf; gemeinsame Sperre wirkt nicht über alle Einstiegspunkte.',
      minimal: paare.filter((x) => !x.nurEinLaufWaehrend || !x.zweiterBlockiert || !x.endeOk).slice(0, 3)
    };
  });

  // 3. Doppelklick auf der WebUntis-Seite.
  await s.fallAsync('C15-03', 'Doppelklick auf „Jetzt abgleichen“ startet nur einen Lauf', async () => {
    const u = await neueAufrufUmgebung();
    const gate = tor();
    u.steuerung.halteAbruf = gate.promise;
    const p1 = sicheresErgebnis(starteManuell(u));
    const erreicht = await warteAuf(u.zaehler, 'abruf', 1);
    const p2 = sicheresErgebnis(starteManuell(u));
    await warte(10);
    const waehrend = zaehlerKurz(u.zaehler);
    gate.loesen();
    const zweiter = await p2;
    await p1; await warte(5);
    const ende = zaehlerKurz(u.zaehler);
    const ok = erreicht && waehrend.anmeldung === 1 && waehrend.abruf === 1 && waehrend.speicherung === 0 &&
      waehrend.abmeldung === 0 && u.zaehler.zeige.includes(ABGLEICH_LAEUFT_TEXT) && zweiter.ok &&
      ende.anmeldung === 1 && ende.abruf === 1 && ende.speicherung === 1 && ende.abmeldung === 1 && ende.uebernahme === 1;
    return {
      ok,
      soll: 'Zweiter Klick während eines laufenden manuellen Abrufs zeigt die Meldung „' + ABGLEICH_LAEUFT_TEXT + '“, startet keinen zweiten Lauf und zählt weiter genau einen Lauf.',
      ist: { erreicht, waehrend, zweiter, zeige: u.zaehler.zeige, ende },
      auswirkung: ok ? undefined : 'Doppelklick startet zwei Abrufe oder der zweite Klick wird nicht abgefangen.',
      minimal: 'WebUntis-Seite: erster Abruf gehalten, zweiter Klick.'
    };
  });

  // 4. Seitenwechsel: alte Seite läuft weiter, neue Seiteninstanz wird von derselben Sperre erfasst.
  await s.fallAsync('C15-04', 'Seitenwechsel: laufender Abruf bleibt gesperrt, alte Seite schließt sauber ab', async () => {
    const u1 = await neueAufrufUmgebung();
    const gate = tor();
    u1.steuerung.halteAbruf = gate.promise;
    const p1 = sicheresErgebnis(starteManuell(u1));
    const erreicht = await warteAuf(u1.zaehler, 'abruf', 1);
    // Neue Seiteninstanz (gleicher Datenbestand, frische Module und Zähler).
    const u2 = await neueAufrufUmgebung({ d: u1.d });
    const p2 = sicheresErgebnis(starteManuell(u2));
    await warte(10);
    const waehrend2 = zaehlerKurz(u2.zaehler);
    gate.loesen();
    const zweiter = await p2;
    await p1; await warte(5);
    const ende1 = zaehlerKurz(u1.zaehler);
    const ok = erreicht && waehrend2.abruf === 0 && waehrend2.anmeldung === 0 &&
      u2.zaehler.zeige.includes(ABGLEICH_LAEUFT_TEXT) && zweiter.ok &&
      ende1.anmeldung === 1 && ende1.abruf === 1 && ende1.speicherung === 1 && ende1.abmeldung === 1 && ende1.uebernahme === 1;
    return {
      ok,
      soll: 'Startet ein manueller Abruf auf Seite 1 und wird eine neue WebUntis-Seite mit demselben Datenbestand geöffnet, bleibt der zweite Start gesperrt; der alte Lauf endet nach Freigabe mit genau einer Anmeldung, einem Abruf, einer Speicherung und einer Abmeldung.',
      ist: { erreicht, zweiteSeiteWaehrend: waehrend2, zweiteSeiteZeige: u2.zaehler.zeige, zweiter, endeErsteSeite: ende1, browserHinweis: 'Seitenwechsel hier als neue Modulinstanz mit gemeinsamem Datenobjekt simuliert, kein Svelte-Browser.' },
      auswirkung: ok ? undefined : 'Neue Seiteninstanz umgeht die Sperre oder der alte Lauf schließt nicht sauber ab.',
      minimal: 'Seite 1 hält Abruf, Seite 2 startet manuell mit demselben Datenbestand.'
    };
  });

  // 5. Abmeldung/Sperren des Datenbestands während eines Laufs.
  await s.fallAsync('C15-05', 'Abmeldung während des Abrufs: kein Speichern, aber Abmelden der Sitzung', async () => {
    const faelle: any[] = [];
    let alle = true;
    for (const weg of WEGE) {
      const u = await neueAufrufUmgebung();
      const gate = tor();
      u.steuerung.halteAbruf = gate.promise;
      const p = sicheresErgebnis(starteWeg(u, weg));
      const erreicht = await warteAuf(u.zaehler, 'abruf', 1);
      u.app.d = null;
      gate.loesen();
      const r = await p;
      await warte(5);
      const ende = zaehlerKurz(u.zaehler);
      const ok = erreicht && ende.anmeldung === 1 && ende.abruf === 1 && ende.speicherung === 0 &&
        ende.abmeldung === 1 && ende.uebernahme === 0;
      if (!ok) alle = false;
      faelle.push({ weg, erreicht, ergebnis: r, ende, ok });
    }
    return {
      ok: alle,
      soll: 'Wird der Datenbestand während des Abrufs gesperrt/abgemeldet (app.d = null), übernimmt kein Einstiegspunkt Daten und speichert nicht; die geöffnete WebUntis-Sitzung wird trotzdem abgemeldet (Abmeldung je Lauf 1).',
      ist: { faelle, alle },
      auswirkung: alle ? undefined : 'Ein Lauf speichert nach Abmeldung oder die WebUntis-Sitzung wird nicht abgemeldet.',
      minimal: 'Abruf gehalten, app.d = null setzen, Abruf freigeben.'
    };
  });

  // 6. Entsperren mit neuem Datenbestand: eigener Lauf unabhängig, alter Lauf schreibt nicht mehr.
  await s.fallAsync('C15-06', 'Entsperren mit neuem Datenbestand: neuer Lauf unabhängig, alter Lauf schreibt nicht', async () => {
    const uAlt = await neueAufrufUmgebung();
    const gate = tor();
    uAlt.steuerung.halteAbruf = gate.promise;
    const pAlt = sicheresErgebnis(starteManuell(uAlt));
    const erreichtAlt = await warteAuf(uAlt.zaehler, 'abruf', 1);
    const dNeu = structuredClone(uAlt.d);
    dNeu.einstellungen.untis = { schule: 'testschule', benutzer: 'lehrkraft', abgerufen: new Date(Date.now() - 3600_000).toISOString() };
    uAlt.app.d = dNeu;
    const uNeu = await neueAufrufUmgebung({ d: dNeu });
    const ergNeu = await sicheresErgebnis(starteManuell(uNeu));
    await warte(10);
    const endeNeu = zaehlerKurz(uNeu.zaehler);
    gate.loesen();
    await pAlt; await warte(5);
    const endeAlt = zaehlerKurz(uAlt.zaehler);
    const ok = erreichtAlt && ergNeu.ok && endeNeu.anmeldung === 1 && endeNeu.abruf === 1 &&
      endeNeu.speicherung === 1 && endeNeu.abmeldung === 1 && endeNeu.uebernahme === 1 &&
      endeAlt.speicherung === 0 && endeAlt.uebernahme === 0 && endeAlt.abmeldung === 1 &&
      endeAlt.anmeldung === 1 && endeAlt.abruf === 1;
    return {
      ok,
      soll: 'Nach einem Entsperren mit neuem Datenbestand läuft der neue Abruf normal (1 Anmeldung, 1 Abruf, 1 Speicherung, 1 Abmeldung). Der alte, noch gehaltene Lauf auf dem alten Datenbestand speichert nicht mehr, meldet seine Sitzung aber ab.',
      ist: { erreichtAlt, alterLauf: endeAlt, neuerLauf: endeNeu, ergebnisNeu: ergNeu },
      auswirkung: ok ? undefined : 'Alter Lauf schreibt in den neuen Stand oder der neue Lauf wird durch den alten blockiert.',
      minimal: 'Alten Lauf halten, app.d = neuer Bestand setzen, neuen Lauf starten, alten freigeben.'
    };
  });

  // 7. Netzfehler bei Anmeldung und Abruf, je Einstiegspunkt, danach Wiederanlauf.
  await s.fallAsync('C15-07', 'Netzfehler bei Anmeldung und Abruf: Freigabe und Wiederanlauf über alle Einstiegspunkte', async () => {
    const faelle: any[] = [];
    let alle = true;
    for (const phase of ['anmelden', 'abruf'] as const) {
      for (const weg of WEGE) {
        const u = await neueAufrufUmgebung();
        if (phase === 'anmelden') u.steuerung.anmeldenFehler = 'Netzfehler Anmeldung';
        else u.steuerung.holenFehler = 'Netzfehler Abruf';
        const r1 = await sicheresErgebnis(starteWeg(u, weg));
        await warte(5);
        const nachFehler = zaehlerKurz(u.zaehler);
        const erwartetFehler = phase === 'anmelden'
          ? { anmeldung: 1, abruf: 0, speicherung: 0, abmeldung: 0, uebernahme: 0 }
          : { anmeldung: 1, abruf: 1, speicherung: 0, abmeldung: 1, uebernahme: 0 };
        const fehlerZaehlerOk = Object.entries(erwartetFehler).every(([k, v]) => nachFehler[k] === v);
        // Fehler zurücksetzen und denselben Weg erneut starten.
        u.steuerung.anmeldenFehler = undefined; u.steuerung.holenFehler = undefined;
        if (weg === 'automatisch') {
          await u.autoMod.untisErneut();
        } else {
          await sicheresErgebnis(starteWeg(u, weg));
        }
        await warte(10);
        const nachWiederholung = zaehlerKurz(u.zaehler);
        const okRun = fehlerZaehlerOk && (weg === 'manuell' || weg === 'automatisch' ? r1.ok : !r1.ok);
        // Nach dem Wiederanlauf: ein weiterer vollständiger Lauf wurde gezählt.
        const erwartetEnde = phase === 'anmelden'
          ? { anmeldung: 2, abruf: 1, speicherung: 1, abmeldung: 1, uebernahme: 1 }
          : { anmeldung: 2, abruf: 2, speicherung: 1, abmeldung: 2, uebernahme: 1 };
        const endeOk = Object.entries(erwartetEnde).every(([k, v]) => nachWiederholung[k] === v);
        const ok = okRun && endeOk;
        if (!ok) alle = false;
        faelle.push({ phase, weg, erstErgebnis: r1, nachFehler, fehlerZaehlerOk, okRun, nachWiederholung, endeOk, ok });
      }
    }
    return {
      ok: alle,
      soll: 'Netzfehler bei Anmeldung oder Abruf geben die Sperre frei; je Einstiegspunkt wird genau ein Fehlerlauf gezählt (Anmeldung ohne Abmeldung, Abruf mit Abmeldung), danach läuft derselbe Weg wieder erfolgreich mit einer Speicherung.',
      ist: { faelle, alle, hinweis: 'Fehler sind synthetische Promise-Fehler; kein echter Netzaufruf.' },
      auswirkung: alle ? undefined : 'Nach einem Netzfehler bleibt die Sperre hängen, wird doppelt gezählt oder der Wiederanlauf scheitert.',
      minimal: faelle.filter((x) => !x.ok).slice(0, 3)
    };
  });

  // 8. Abgelehnte Rückfrage (Pruefstopp) und Wiederanlauf; Automatik hat keinen Dialog.
  await s.fallAsync('C15-08', 'Abgelehnte Rückfrage stoppt ohne Speicherung, Abmeldung erfolgt, danach Wiederanlauf', async () => {
    const faelle: any[] = [];
    let alle = true;
    for (const weg of WEGE) {
      const u = await neueAufrufUmgebung();
      u.steuerung.warnung = true;
      u.bestaetigung.antwort = false;
      const r1 = await sicheresErgebnis(starteWeg(u, weg));
      await warte(5);
      const nachAblehnung = zaehlerKurz(u.zaehler);
      const okAblehnung = nachAblehnung.anmeldung === 1 && nachAblehnung.abruf === 1 &&
        nachAblehnung.uebernahme === 1 && nachAblehnung.rueckfrage === 1 && nachAblehnung.speicherung === 0 &&
        nachAblehnung.abmeldung === 1;
      u.steuerung.warnung = false; u.bestaetigung.antwort = true;
      if (weg === 'automatisch') await u.autoMod.untisErneut();
      else await sicheresErgebnis(starteWeg(u, weg));
      await warte(10);
      const nachWiederholung = zaehlerKurz(u.zaehler);
      const okEnde = nachWiederholung.speicherung === 1 && nachWiederholung.abmeldung === 2 &&
        nachWiederholung.anmeldung === 2 && nachWiederholung.abruf === 2;
      const ok = okAblehnung && okEnde;
      if (!ok) alle = false;
      faelle.push({
        weg, erstErgebnis: r1, nachAblehnung, okAblehnung,
        dialogTexte: [...u.bestaetigung.texte], nachWiederholung, okEnde, ok,
        hinweis: weg === 'automatisch' ? 'Automatik fragt nicht nach; der Datencheck stoppt still als Pruefstopp.' : undefined
      });
    }
    return {
      ok: alle,
      soll: 'Abgelehnte Rückfrage (Pruefstopp) verhindert Speichern und Übernahme, meldet die WebUntis-Sitzung ab und gibt die Sperre frei; danach läuft derselbe Weg mit Zustimmung erfolgreich. Die Automatik hat keinen Dialog und stoppt still.',
      ist: { faelle, alle },
      auswirkung: alle ? undefined : 'Abgelehnte Rückfrage speichert, lässt die Sitzung offen oder blockiert den Wiederanlauf.',
      minimal: 'Warnung erzeugen, Rückfrage mit Nein beantworten, danach mit Ja wiederholen.'
    };
  });

  // 9. Wiederanlauf/Neustart: neuer Modulstand und neuer Datenbestand.
  await s.fallAsync('C15-09', 'Wiederanlauf und Neustart: neuer Modulstand mit neuem Datenbestand startet frei', async () => {
    const u1 = await neueAufrufUmgebung();
    const gate = tor();
    u1.steuerung.halteAbruf = gate.promise;
    const p1 = sicheresErgebnis(starteManuell(u1));
    const erreicht1 = await warteAuf(u1.zaehler, 'abruf', 1);
    gate.loesen();
    await p1; await warte(5);
    const ende1 = zaehlerKurz(u1.zaehler);
    // Neustart: neuer Modulstand (leere WeakSet/Sequenz) mit neuem Datenbestand.
    const u2 = await neueAufrufUmgebung();
    const r2 = await sicheresErgebnis(starteWeg(u2, 'manuell'));
    await warte(5);
    const ende2 = zaehlerKurz(u2.zaehler);
    // Neuer Modulstand mit demselben Datenbestand (Neuladen) ist ebenfalls frei, weil die Sperre nur im Arbeitsspeicher liegt.
    const u3 = await neueAufrufUmgebung({ d: u1.d });
    const r3 = await sicheresErgebnis(starteWeg(u3, 'manuell'));
    await warte(5);
    const ende3 = zaehlerKurz(u3.zaehler);
    const ok = erreicht1 && ende1.anmeldung === 1 && ende1.abruf === 1 && ende1.speicherung === 1 &&
      ende1.abmeldung === 1 && r2.ok && ende2.speicherung === 1 && ende2.abmeldung === 1 && r3.ok &&
      ende3.speicherung === 1 && ende3.abmeldung === 1;
    return {
      ok,
      soll: 'Nach Abschluss eines Laufs startet ein neuer Modulstand mit neuem Datenbestand frei (Wiederanlauf/Neustart). Die Sperre ist bewusst nur im Arbeitsspeicher und schützt nicht über Tabs oder Neuladen hinweg; das wird hier ausdrücklich als Grenze gemessen.',
      ist: {
        ersterLauf: ende1,
        neuerBestand: { ergebnis: r2, zaehler: ende2 },
        neuerModulstandGleicherBestand: { ergebnis: r3, zaehler: ende3 },
        grenze: 'Neu geladene Seite oder zweiter Tab hat eine eigene WeakSet-Sperre; kein Schutz über Tabs, Geräte oder Neustart.'
      },
      auswirkung: ok ? undefined : 'Wiederanlauf oder neuer Datenbestand ist blockiert.',
      minimal: 'Lauf abschließen, neuen Modulstand mit neuem bzw. gleichem Datenbestand starten.'
    };
  });
}
