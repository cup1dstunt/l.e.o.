// Ausgabe (B4, E263): derselbe Code ergibt L.E.O. oder „Leo Live“, die Interaktiv-Ausgabe ohne Notenbuch.
// Festgelegt beim Bauen (LEO_EDITION=live, siehe vite.config.ts), nicht in den Daten: Live hat einen eigenen lokalen Speicher.
// In Node-Tests fehlt der Wert, dort gilt L.E.O.
declare const __LEO_EDITION__: string | undefined;

export const LIVE: boolean = typeof __LEO_EDITION__ !== 'undefined' && __LEO_EDITION__ === 'live';
export const APP_NAME = LIVE ? 'Leo Live' : 'L.E.O.';

/** Module, die in Leo Live laufen. Alles andere ist aus, auch die Kernmodule (Klassen, Notenbuch, Halbjahr). */
export const LIVE_MODULE = ['stunde', 'zufall', 'interaktiv'];

/** Seiten von Leo Live. Alles andere (alte Links, Adresszeile) zeigt nur einen Hinweis. */
const LIVE_PFADE = ['/', '/schnellstart', '/planung', '/interaktiv', '/methoden', '/gruppen', '/tafel', '/mehr', '/geschichte', '/schreibtrainer', '/sprechkarten'];
export const livePfad = (pfad: string) => LIVE_PFADE.includes(pfad.replace(/(.)\/+$/, '$1'));

export const geraeteKey = (key: string) => LIVE ? 'live:' + key : key;
