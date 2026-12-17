// @ts-nocheck
// Browser-Regressionstests für asynchrone Feedback-Abläufe.
// Läuft im Seitenkontext der gebauten App und prüft den echten gemeinsamen Kern mit
// künstlich verzögerten Antworten und unterschiedlichen Abschlussreihenfolgen.
export async function feedbackAsyncBrowserTests(p, optionen) {
  return await p.evaluate(async ({ modPfad, app }) => {
    const m = await import(modPfad);
    const out = [];
    const check = (name, ok, extra) => out.push({ name, ok: !!ok, extra });
    const warte = (ms = 30) => new Promise((r) => setTimeout(r, ms));
    function verzoegert() {
      let resolve, reject;
      const p = new Promise((res, rej) => { resolve = res; reject = rej; });
      return { p, resolve, reject };
    }
    function ablageMit(konto, titelListe) {
      const a = m.neueAblage(app, konto, 1);
      for (let i = 0; i < titelListe.length; i++) {
        const msg = m.neueMeldung({ nr: i + 1, projekt: app, projektName: 'Test', version: '0', seite: '/test', zeit: 1 });
        msg.titel = titelListe[i];
        msg.verlauf.push({ id: 'e' + (i + 1), rolle: 'nutzer', text: 'Text ' + titelListe[i], zeit: '2026-12-17T10:00:00.000Z', anhaenge: [] });
        a.meldungen.push(msg);
      }
      return { text: JSON.stringify(a), ids: a.meldungen.map((x) => x.id) };
    }
    function speicher(initial = {}) {
      const daten = new Map(Object.entries(initial));
      const log = [];
      const ladeHooks = {};
      const speicherHooks = {};
      return {
        art: 'geschuetzt', daten, log, ladeHooks, speicherHooks,
        async laden(konto) {
          log.push(['laden', konto]);
          if (ladeHooks[konto]) return await ladeHooks[konto](konto);
          return daten.has(konto) ? daten.get(konto) : null;
        },
        async speichern(konto, text) {
          log.push(['speichern', konto, text]);
          if (speicherHooks[konto]) await speicherHooks[konto](konto, text);
          daten.set(konto, text);
        },
        async loeschen(konto) { daten.delete(konto); }
      };
    }
    const letzteWurzel = () => { const alle = document.querySelectorAll('.fb-wurzel'); return alle[alle.length - 1]; };
    const eintraege = (w) => [...w.querySelectorAll('[data-fb="eintrag"]')].map((x) => x.innerText);
    const basis = (extra = {}) => ({ app, projektName: 'Test', version: () => '0', seite: () => '/test', aktiv: () => true, ...extra });
    const origDisplay = navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia;
    const origClip = Object.getOwnPropertyDescriptor(navigator, 'clipboard');

    try {
      // ---------- 1. Kontowechsel während verzögertem Laden, beide Abschlussreihenfolgen ----------
      for (const reihenfolge of ['A_zuerst', 'A_zuletzt']) {
        let k;
        try {
          const dA = verzoegert(), dB = verzoegert();
          const s = speicher({});
          s.ladeHooks.A = () => dA.p;
          s.ladeHooks.B = () => dB.p;
          const datenA = ablageMit('A', ['Meldung von Konto A']).text;
          const datenB = ablageMit('B', ['Meldung von Konto B']).text;
          let konto = 'A';
          k = m.createFeedback(basis({ konto: () => konto, speicher: s }));
          k.setzeAktiv(true);
          await warte(20);
          const aGestartet = s.log.some((x) => x[0] === 'laden' && x[1] === 'A');
          k.abmelden();
          konto = 'B';
          const pB = k.setzeAktiv(true);
          await warte(20);
          let zwischen = [];
          if (reihenfolge === 'A_zuerst') {
            dA.resolve(datenA);
            await warte(40);
            zwischen = eintraege(letzteWurzel());
          }
          dB.resolve(datenB);
          await pB;
          await warte(30);
          if (reihenfolge === 'A_zuletzt') {
            k.oeffnen(); await warte(20);
            dA.resolve(datenA); await warte(50);
          } else {
            k.oeffnen(); await warte(20);
          }
          const w = letzteWurzel();
          const texte = eintraege(w);
          const zeigtB = texte.some((t) => t.includes('Meldung von Konto B')) && !texte.some((t) => t.includes('Meldung von Konto A'));
          const zwischenOk = reihenfolge !== 'A_zuerst' || !zwischen.some((t) => t.includes('Meldung von Konto A'));
          k.neueMeldung();
          await warte(20);
          await k.spuelen();
          await warte(20);
          let titelB = [];
          try { titelB = (JSON.parse(s.daten.get('B') || '{}').meldungen || []).map((x) => x.titel).filter(Boolean); } catch { /* leer */ }
          const bSauber = titelB.includes('Meldung von Konto B') && !titelB.includes('Meldung von Konto A');
          check('Kontowechsel beim Laden (' + reihenfolge + '): A-Ladevorgang gestartet', aGestartet, s.log.map((x) => x.slice(0, 2)));
          check('Kontowechsel beim Laden (' + reihenfolge + '): nur Konto B sichtbar', zeigtB && zwischenOk, { texte, zwischen });
          check('Kontowechsel beim Laden (' + reihenfolge + '): Speichern bleibt bei Konto B', bSauber, titelB);
        } catch (e) {
          check('Kontowechsel beim Laden (' + reihenfolge + ')', false, String(e && e.message || e));
        } finally { try { k?.zerstoeren(); } catch { /* egal */ } }
      }

      // ---------- Abmelden während verzögertem Laden ----------
      {
        let k;
        try {
          const d = verzoegert();
          const s = speicher({});
          s.ladeHooks.A = () => d.p;
          let konto = 'A';
          k = m.createFeedback(basis({ konto: () => konto, speicher: s }));
          k.setzeAktiv(true);
          await warte(20);
          k.abmelden();
          d.resolve(ablageMit('A', ['Meldung von Konto A']).text);
          await warte(50);
          const st = k.stand();
          const text = letzteWurzel().innerText;
          check('Abmelden beim Laden: späte Antwort wird verworfen', st.geladen === false && st.anzahl === 0 && !text.includes('Meldung von Konto A'), { st, text: text.slice(0, 160) });
        } catch (e) {
          check('Abmelden beim Laden', false, String(e && e.message || e));
        } finally { try { k?.zerstoeren(); } catch { /* egal */ } }
      }

      // ---------- Fremde Kontodaten aus dem Speicher ----------
      {
        let k;
        try {
          const datenA = ablageMit('A', ['Fremder A-Titel']).text;
          const s = speicher({});
          s.ladeHooks.B = async () => datenA;
          let konto = 'B';
          k = m.createFeedback(basis({ konto: () => konto, speicher: s }));
          await k.setzeAktiv(true);
          k.oeffnen(); await warte(20);
          const w = letzteWurzel();
          const texte = eintraege(w);
          const text = w.innerText;
          check('Fremde Kontodaten werden nicht übernommen', !texte.some((t) => t.includes('Fremder A-Titel')) && !text.includes('Fremder A-Titel'), { texte, text: text.slice(0, 200) });
        } catch (e) {
          check('Fremde Kontodaten', false, String(e && e.message || e));
        } finally { try { k?.zerstoeren(); } catch { /* egal */ } }
      }

      // ---------- Verspätete Speicherantwort und Speicherfehler beim Kontowechsel ----------
      {
        let k;
        try {
          const dSave = verzoegert();
          const s = speicher({ A: ablageMit('A', ['Meldung von Konto A']).text, B: ablageMit('B', ['Meldung von Konto B']).text });
          s.speicherHooks.A = async () => { await dSave.p; };
          let konto = 'A';
          k = m.createFeedback(basis({ konto: () => konto, speicher: s }));
          await k.setzeAktiv(true);
          k.oeffnen(); await warte(20);
          k.neueMeldung(); await warte(20);
          const pSave = k.spuelen(); await warte(20);
          const saveGestartet = s.log.some((x) => x[0] === 'speichern' && x[1] === 'A');
          konto = 'B';
          const pB = k.pruefen();
          await warte(50);
          const w = letzteWurzel();
          const standB = k.stand();
          const texteB = eintraege(w);
          const bVorher = s.daten.get('B');
          const bGeladen = standB.konto === 'B' && standB.geladen === true && texteB.some((t) => t.includes('Meldung von Konto B'));
          dSave.resolve();
          await warte(80);
          await Promise.allSettled([pSave, pB]);
          await warte(20);
          let aNach = {};
          try { aNach = JSON.parse(s.daten.get('A') || '{}'); } catch { /* leer */ }
          const titelA = (aNach.meldungen || []).map((x) => x.titel).filter(Boolean);
          const bNach = s.daten.get('B') || '';
          check('Laufende Speicherung blockiert Kontowechsel nicht', saveGestartet && bGeladen, { saveGestartet, standB, texteB });
          check('Verspätete Speicherantwort landet unter Konto A', titelA.includes('Meldung von Konto A') && (aNach.meldungen || []).length >= 2, titelA);
          check('Verspätete Speicherantwort schreibt nicht nach Konto B', bNach === bVorher && !bNach.includes('Meldung von Konto A'), { bVorher: String(bVorher).slice(0, 80), bNach: String(bNach).slice(0, 80) });
        } catch (e) {
          check('Verspätete Speicherantwort', false, String(e && e.message || e));
        } finally { try { k?.zerstoeren(); } catch { /* egal */ } }
      }
      {
        let k;
        try {
          const dF = verzoegert();
          const s = speicher({ A: ablageMit('A', ['Meldung A']).text, B: ablageMit('B', ['Meldung B']).text });
          s.speicherHooks.A = async () => { await dF.p; throw new Error('später Speicherfehler A'); };
          let konto = 'A';
          k = m.createFeedback(basis({ konto: () => konto, speicher: s }));
          await k.setzeAktiv(true);
          k.oeffnen(); await warte(20);
          k.neueMeldung(); await warte(20);
          const pSave = k.spuelen(); await warte(20);
          konto = 'B';
          const pB = k.pruefen(); await warte(40);
          dF.reject(new Error('später Speicherfehler A'));
          await warte(80);
          await Promise.allSettled([pSave, pB]);
          await warte(20);
          const w = letzteWurzel();
          const st = k.stand();
          const text = w.innerText;
          check('Verspäteter Speicherfehler erscheint nicht im neuen Konto', st.konto === 'B' && st.geladen === true && !text.includes('später Speicherfehler A') && !text.includes('Speichern fehlgeschlagen'), { st, text: text.slice(0, 220) });
        } catch (e) {
          check('Verspäteter Speicherfehler', false, String(e && e.message || e));
        } finally { try { k?.zerstoeren(); } catch { /* egal */ } }
      }

      // ---------- 2. Verzögerter Diktatstart ----------
      for (const art of ['deaktivieren', 'schliessen', 'konto', 'meldung']) {
        let k;
        try {
          const d = verzoegert();
          const q = { startCount: 0, starts: [], verworfen: 0, gestoppt: 0 };
          q.verfuegbar = () => d.p;
          q.starten = (cb) => { q.startCount++; q.starts.push(cb); };
          q.stoppen = () => { q.gestoppt++; };
          q.verwerfen = () => { q.verworfen++; };
          q.laeuft = () => q.startCount > 0;
          const daten = ablageMit('A', ['Meldung A', 'Meldung B']);
          const s = speicher({ A: daten.text, B: ablageMit('B', ['Meldung von Konto B']).text });
          let konto = 'A';
          k = m.createFeedback(basis({ konto: () => konto, speicher: s, diktat: q }));
          await k.setzeAktiv(true);
          k.oeffnen(); await warte(20);
          k.oeffneMeldung(daten.ids[0]); await warte(20);
          const w = letzteWurzel();
          w.querySelector('[data-fb="diktat-knopf"]').click();
          await warte(15);
          if (art === 'deaktivieren') await k.setzeAktiv(false);
          else if (art === 'schliessen') k.schliessen();
          else if (art === 'konto') { konto = 'B'; await k.pruefen(); }
          else if (art === 'meldung') { k.oeffneMeldung(daten.ids[1]); await warte(10); }
          await warte(20);
          d.resolve({ ok: true });
          await warte(60);
          const aufnahme = !!w.querySelector('[data-fb="aufnahme-an"]');
          check('Verzögerter Diktatstart (' + art + '): Erkennung startet nicht', q.startCount === 0 && !aufnahme, { startCount: q.startCount, aufnahme, verworfen: q.verworfen });
        } catch (e) {
          check('Verzögerter Diktatstart (' + art + ')', false, String(e && e.message || e));
        } finally { try { k?.zerstoeren(); } catch { /* egal */ } }
      }
      {
        let k;
        try {
          const q = { startCount: 0, starts: [], verworfen: 0, gestoppt: 0 };
          q.verfuegbar = async () => ({ ok: true });
          q.starten = (cb) => { q.startCount++; q.starts.push(cb); };
          q.stoppen = () => { q.gestoppt++; };
          q.verwerfen = () => { q.verworfen++; };
          q.laeuft = () => q.startCount > 0;
          const daten = ablageMit('A', ['Meldung A']);
          const s = speicher({ A: daten.text });
          let konto = 'A';
          k = m.createFeedback(basis({ konto: () => konto, speicher: s, diktat: q }));
          await k.setzeAktiv(true);
          k.oeffnen(); await warte(20);
          k.oeffneMeldung(daten.ids[0]); await warte(20);
          let w = letzteWurzel();
          w.querySelector('[data-fb="diktat-knopf"]').click();
          await warte(30);
          const ersterStart = q.startCount;
          k.schliessen(); await warte(20);
          const nachSchliessenVerworfen = q.verworfen;
          k.oeffnen(); await warte(20);
          k.oeffneMeldung(daten.ids[0]); await warte(20);
          w = letzteWurzel();
          w.querySelector('[data-fb="diktat-knopf"]').click();
          await warte(30);
          const zweiterStart = q.startCount;
          const alterCb = q.starts[0];
          if (alterCb) { alterCb.onText?.('später Text alt', ''); alterCb.onFehler?.(''); alterCb.onEnde?.(); }
          await warte(20);
          const wert = w.querySelector('[data-fb="diktat-text"]')?.value || '';
          check('Laufendes Diktat wird beim Schließen beendet', ersterStart === 1 && nachSchliessenVerworfen >= 1, { ersterStart, nachSchliessenVerworfen });
          check('Späte Diktatantwort stört neues Diktat nicht', zweiterStart === 2 && !wert.includes('später Text alt'), { zweiterStart, wert });
        } catch (e) {
          check('Späte Diktatantwort', false, String(e && e.message || e));
        } finally { try { k?.zerstoeren(); } catch { /* egal */ } }
      }

      // ---------- 3. Verzögerte Bildschirmfreigabe ----------
      function stromMachen() {
        const c = document.createElement('canvas');
        c.width = 320; c.height = 200;
        const x = c.getContext('2d');
        x.fillStyle = '#eef'; x.fillRect(0, 0, 320, 200);
        x.fillStyle = '#123'; x.font = '20px sans-serif'; x.fillText('Simulierter Screenshot', 12, 100);
        const stream = c.captureStream(10);
        const spur = stream.getVideoTracks()[0];
        const orig = spur.stop.bind(spur);
        const info = { stopps: 0 };
        spur.stop = () => { info.stopps++; orig(); };
        return { stream, info };
      }
      for (const art of ['deaktivieren', 'schliessen', 'konto', 'meldung']) {
        let k;
        try {
          const d = verzoegert();
          const r = stromMachen();
          let aufrufe = 0;
          navigator.mediaDevices.getDisplayMedia = async () => { aufrufe++; return d.p.then(() => r.stream); };
          const daten = ablageMit('A', ['Meldung A', 'Meldung B']);
          const s = speicher({ A: daten.text, B: ablageMit('B', ['Meldung von Konto B']).text });
          let konto = 'A';
          k = m.createFeedback(basis({ konto: () => konto, speicher: s }));
          await k.setzeAktiv(true);
          k.oeffnen(); await warte(20);
          k.oeffneMeldung(daten.ids[0]); await warte(20);
          const w = letzteWurzel();
          w.querySelector('[data-fb="screenshot"]').click();
          await warte(20);
          if (art === 'deaktivieren') await k.setzeAktiv(false);
          else if (art === 'schliessen') k.schliessen();
          else if (art === 'konto') { konto = 'B'; await k.pruefen(); }
          else if (art === 'meldung') { k.oeffneMeldung(daten.ids[1]); await warte(10); }
          await warte(20);
          d.resolve();
          await warte(850);
          const dialog = w.querySelector('[data-fb="bild-dialog"]');
          const offen = !!(dialog && dialog.open);
          const versteckt = !!w.querySelector('.fb-wurzel')?.classList.contains('fb-versteckt');
          check('Verzögerte Bildschirmfreigabe (' + art + '): kein Editor, Stream beendet', aufrufe === 1 && r.info.stopps > 0 && !offen && !versteckt, { aufrufe, stopps: r.info.stopps, offen, versteckt });
        } catch (e) {
          check('Verzögerte Bildschirmfreigabe (' + art + ')', false, String(e && e.message || e));
        } finally { try { k?.zerstoeren(); } catch { /* egal */ } }
      }
      for (const art of ['deaktivieren', 'schliessen']) {
        let k;
        try {
          const r = stromMachen();
          navigator.mediaDevices.getDisplayMedia = async () => r.stream;
          const daten = ablageMit('A', ['Meldung A']);
          const s = speicher({ A: daten.text });
          let konto = 'A';
          k = m.createFeedback(basis({ konto: () => konto, speicher: s }));
          await k.setzeAktiv(true);
          k.oeffnen(); await warte(20);
          k.oeffneMeldung(daten.ids[0]); await warte(20);
          const w = letzteWurzel();
          w.querySelector('[data-fb="screenshot"]').click();
          await warte(80);
          if (art === 'deaktivieren') await k.setzeAktiv(false);
          else k.schliessen();
          await warte(30);
          const sofort = r.info.stopps;
          await warte(750);
          const dialog = w.querySelector('[data-fb="bild-dialog"]');
          const offen = !!(dialog && dialog.open);
          const versteckt = !!w.querySelector('.fb-wurzel')?.classList.contains('fb-versteckt');
          check('Laufende Bildschirmfreigabe (' + art + '): Medienstrom sofort beendet', sofort > 0 && !offen && !versteckt, { sofort, stopps: r.info.stopps, offen, versteckt });
        } catch (e) {
          check('Laufende Bildschirmfreigabe (' + art + ')', false, String(e && e.message || e));
        } finally { try { k?.zerstoeren(); } catch { /* egal */ } }
      }

      // ---------- Verzögerte Bildantwort (Zwischenablage) ----------
      for (const art of ['deaktivieren', 'schliessen', 'meldung', 'konto']) {
        let k;
        try {
          const d = verzoegert();
          const c = document.createElement('canvas'); c.width = 8; c.height = 8;
          c.getContext('2d').fillStyle = '#f00'; c.getContext('2d').fillRect(0, 0, 8, 8);
          const blob = await new Promise((res) => c.toBlob(res, 'image/png'));
          Object.defineProperty(navigator, 'clipboard', { value: { read: () => d.p }, configurable: true });
          const daten = ablageMit('A', ['Meldung A', 'Meldung B']);
          const s = speicher({ A: daten.text, B: ablageMit('B', ['Meldung von Konto B']).text });
          let konto = 'A';
          k = m.createFeedback(basis({ konto: () => konto, speicher: s }));
          await k.setzeAktiv(true);
          k.oeffnen(); await warte(20);
          k.oeffneMeldung(daten.ids[0]); await warte(20);
          const w = letzteWurzel();
          w.querySelector('[data-fb="bild-einfuegen"]').click();
          await warte(20);
          if (art === 'deaktivieren') await k.setzeAktiv(false);
          else if (art === 'schliessen') k.schliessen();
          else if (art === 'konto') { konto = 'B'; await k.pruefen(); }
          else if (art === 'meldung') { k.oeffneMeldung(daten.ids[1]); await warte(10); }
          await warte(20);
          d.resolve([{ types: ['image/png'], getType: async () => blob }]);
          await warte(350);
          const dialog = w.querySelector('[data-fb="bild-dialog"]');
          const offen = !!(dialog && dialog.open);
          check('Verzögerte Bildantwort (' + art + '): kein Bildeditor', !offen, { offen });
        } catch (e) {
          check('Verzögerte Bildantwort (' + art + ')', false, String(e && e.message || e));
        } finally {
          try { k?.zerstoeren(); } catch { /* egal */ }
          if (origClip) Object.defineProperty(navigator, 'clipboard', origClip); else { try { delete navigator.clipboard; } catch { /* egal */ } }
        }
      }

      // ---------- Verspätete Serverantworten und laufende Übertragungen ----------
      async function sendeFall(art, anzahl) {
        let k;
        try {
          const d = verzoegert();
          const calls = [];
          const srv = {
            status: async () => ({ ok: true, ziele: { github: { konfiguriert: true, repo: 'owner/privat' }, hermes: { konfiguriert: true } } }),
            github: async (auftrag, opt) => { calls.push({ auftrag, signal: opt && opt.signal }); return await d.p; },
            hermes: async () => ({ ok: false, fehler: 'nicht genutzt' })
          };
          const daten = ablageMit('A', ['Meldung A', 'Meldung B']);
          const s = speicher({ A: daten.text, B: ablageMit('B', ['Meldung von Konto B']).text });
          let konto = 'A';
          k = m.createFeedback(basis({ konto: () => konto, speicher: s, server: srv }));
          await k.setzeAktiv(true);
          k.oeffnen(); await warte(20);
          const w = letzteWurzel();
          const boxen = [...w.querySelectorAll('[data-fb="eintrag"] input[type=checkbox]')];
          boxen[0].click();
          if (anzahl > 1) boxen[1].click();
          await warte(20);
          w.querySelector('[data-fb="auswahl-vorschau"]').click();
          await warte(80);
          const best = w.querySelector('[data-fb="bestaetigt"]');
          if (best) best.click();
          await warte(40);
          const btn = w.querySelector('[data-fb="senden-github"]');
          if (btn) btn.click();
          await warte(50);
          const gestartet = calls.length === 1;
          if (art === 'schliessen') k.schliessen();
          else if (art === 'deaktivieren') await k.setzeAktiv(false);
          else if (art === 'konto') { konto = 'B'; await k.pruefen(); }
          else if (art === 'abmelden') k.abmelden();
          await warte(20);
          const abgebrochen = !!(calls[0] && calls[0].signal && calls[0].signal.aborted === true);
          d.resolve({ ok: true, url: 'http://127.0.0.1/issues/9' });
          await warte(100);
          try { await k.spuelen(); } catch { /* egal */ }
          await warte(20);
          let aDaten = {};
          try { aDaten = JSON.parse(s.daten.get('A') || '{}'); } catch { /* leer */ }
          const sendung = (aDaten.meldungen || []).some((x) => x.sendungen && x.sendungen.github);
          check('Laufende Übertragung (' + art + '): abgebrochen und lokal nicht übernommen', gestartet && abgebrochen && !sendung, { gestartet, abgebrochen, sendung, calls: calls.length });
          if (anzahl > 1) check('Laufende Sammelübertragung (' + art + '): zweiter Eintrag startet nicht', calls.length === 1, { calls: calls.length });
        } catch (e) {
          check('Laufende Übertragung (' + art + ')', false, String(e && e.message || e));
        } finally { try { k?.zerstoeren(); } catch { /* egal */ } }
      }
      await sendeFall('schliessen', 2);
      await sendeFall('deaktivieren', 1);
      await sendeFall('konto', 1);
      await sendeFall('abmelden', 1);

      // ---------- Verspätete Serverstatus-Antwort nach Schließen ----------
      {
        let k;
        try {
          const d = verzoegert();
          const srv = {
            status: async () => await d.p,
            github: async () => ({ ok: false, fehler: 'x' }),
            hermes: async () => ({ ok: false, fehler: 'x' })
          };
          const daten = ablageMit('A', ['Meldung A']);
          const s = speicher({ A: daten.text });
          let konto = 'A';
          k = m.createFeedback(basis({ konto: () => konto, speicher: s, server: srv }));
          await k.setzeAktiv(true);
          k.oeffnen(); await warte(20);
          const w = letzteWurzel();
          w.querySelector('[data-fb="eintrag"] input[type=checkbox]').click();
          await warte(20);
          w.querySelector('[data-fb="auswahl-vorschau"]').click();
          await warte(30);
          k.schliessen(); await warte(20);
          d.resolve({ ok: true, ziele: { github: { konfiguriert: true, repo: 'owner/privat' }, hermes: { konfiguriert: true } } });
          await warte(80);
          const radio = w.querySelector('[data-fb="ziel-github"]');
          const sendBtn = w.querySelector('[data-fb="senden-github"]');
          const radioAktiv = !!(radio && !radio.disabled);
          const sendAktiv = !!(sendBtn && !sendBtn.disabled);
          check('Verspätete Serverantwort (Status) wird nach Schließen ignoriert', !radioAktiv && !sendAktiv, { radioVorhanden: !!radio, radioAktiv, sendAktiv });
        } catch (e) {
          check('Verspätete Serverantwort (Status)', false, String(e && e.message || e));
        } finally { try { k?.zerstoeren(); } catch { /* egal */ } }
      }
    } finally {
      if (navigator.mediaDevices) navigator.mediaDevices.getDisplayMedia = origDisplay;
      if (origClip) Object.defineProperty(navigator, 'clipboard', origClip); else { try { delete navigator.clipboard; } catch { /* egal */ } }
    }
    return out;
  }, optionen);
}
