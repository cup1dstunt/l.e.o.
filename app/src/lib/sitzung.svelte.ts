// Zustand nur für diesen Tab (nicht gespeichert): entsperrt, Suche offen
// wachHalten (E139): Beamer zeigt laufenden Timer oder Klausur-Uhr, dann keine Sperre nach Inaktivität.
export const sitzung = $state({ entsperrt: false, suche: false, wachHalten: false });
