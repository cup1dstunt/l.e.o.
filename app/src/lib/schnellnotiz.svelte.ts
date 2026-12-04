// Gemeinsamer Zustand der Schnellnotiz (D8): Heute öffnet sie mit einem Eintrag aus dem Eingang zum Zuordnen.
export const schnell = $state<{ offen: boolean; text: string; eingangId: string }>({ offen: false, text: '', eingangId: '' });
export function schnellOeffnen(text = '', eingangId = '') {
  schnell.text = text;
  schnell.eingangId = eingangId;
  schnell.offen = true;
}
