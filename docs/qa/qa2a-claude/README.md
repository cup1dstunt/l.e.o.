# QA 2A (Claude): Gegenproben WebUntis-Übernahme

`proben.mts` baut mit den erfundenen Hilfen aus `docs/qa/deepseek/` (Mock, Szenario) vollständige Importläufe (`holen` → `geprueftUebernehmen`, automatisch ohne Dialog und manuell mit „Ja“) und gibt je Fall eine Beobachtung aus. Keine echten Daten, kein Netz, keine Produktänderung. Der Lauf misst nur und endet mit Exitcode 0.

```
cd <Wurzel dieses Zweigs>
LEO_APP=<Arbeitskopie>/app TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2a-claude/proben.mts
```

`<Arbeitskopie>` ist ein Checkout von `main` (`e6dc38a`) oder vom Prüfbranch (`2b29818`) mit `npm ci` (Node 22). `ergebnis-main.txt` und `ergebnis-patch.txt` sind die Ausgaben beider Stände. Fallkennungen siehe `docs/qa/QA2A-Claude-Review.md`.
