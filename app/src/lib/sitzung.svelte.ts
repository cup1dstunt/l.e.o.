// Zustand nur für diesen Tab (nicht gespeichert): entsperrt, Suche offen
// wachHalten (E139): Tafel-Ansicht zeigt laufenden Timer oder Klausur-Uhr, dann keine Sperre nach Inaktivität.
// vorTafel (E176): zuletzt besuchte Seite außerhalb der Tafel, für „Zurück“ im Auswahlscreen nach dem Beenden.
export const sitzung = $state<{ entsperrt: boolean; suche: boolean; wachHalten: boolean; vorTafel?: { pfad: string; titel: string }; tour?: boolean }>({ entsperrt: false, suche: false, wachHalten: false });
