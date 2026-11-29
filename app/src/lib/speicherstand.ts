// Speicherstand sichtbar machen (P2, I23): Ist alles gesichert, läuft gerade etwas, oder wartet etwas auf das Netz?
// Ohne Oberfläche, damit die Texte testbar sind. Angezeigt in der Navigation (Baustein Speicherstand).

export interface Lage {
  gespeichert: boolean; // Eingaben sind in diesem Gerät geschrieben
  fehler: string; // Speichern fehlgeschlagen
  verbunden: boolean; // Abgleich mit dem eigenen Server eingerichtet
  online: boolean; // Browser meldet Netz
  laeuft: boolean; // Abgleich läuft gerade
  abgleichFehler: string;
  warten: number; // Änderungen, die noch nicht beim Server sind
  zuletzt: string; // ISO-Zeit des letzten erfolgreichen Abgleichs
}

export interface Stand {
  stufe: 'ok' | 'laeuft' | 'wartet' | 'fehler';
  kurz: string; // ein, zwei Wörter für die Navigation
  zusatz: string; // zweite Zeile, z. B. „3 Änderungen warten“
  lang: string; // ganzer Satz (Titel, Bildschirmleser, Mehr)
}

const aenderungen = (n: number) => (n === 1 ? '1 Änderung' : `${n} Änderungen`);
const uhr = (iso: string) => new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

export function speicherstand(l: Lage): Stand {
  if (l.fehler) return { stufe: 'fehler', kurz: 'Nicht gespeichert', zusatz: 'bitte prüfen', lang: `${l.fehler}. Die letzte Eingabe ist noch nicht auf diesem Gerät gespeichert. Seite nicht schließen, unter Mehr eine Sicherungsdatei anlegen.` };
  if (!l.gespeichert) return { stufe: 'laeuft', kurz: 'Speichert …', zusatz: '', lang: 'Die letzte Eingabe wird gerade auf diesem Gerät gespeichert.' };
  if (!l.verbunden) return { stufe: 'ok', kurz: 'Gespeichert', zusatz: 'auf diesem Gerät', lang: 'Alles ist auf diesem Gerät gespeichert. Ein Abgleich mit anderen Geräten ist nicht eingerichtet, gegen Geräteverlust hilft eine Sicherungsdatei (Mehr).' };
  const warten = l.warten > 0 ? `${aenderungen(l.warten)} ${l.warten === 1 ? 'wartet' : 'warten'}` : '';
  const hier = 'Alles ist auf diesem Gerät gespeichert';
  if (!l.online) return { stufe: 'wartet', kurz: 'Offline', zusatz: warten || 'nichts offen', lang: `Kein Netz. ${hier}${l.warten ? `, ${warten} auf den Abgleich und gehen mit, sobald wieder Netz da ist` : ', es wartet nichts'}.` };
  if (l.laeuft) return { stufe: 'laeuft', kurz: 'Gleicht ab …', zusatz: warten, lang: `${hier}. Der Abgleich mit deinen Geräten läuft gerade.` };
  if (l.abgleichFehler) return { stufe: 'wartet', kurz: 'Abgleich gestört', zusatz: warten || 'nichts offen', lang: `${l.abgleichFehler} ${hier}${l.warten ? `, ${warten} und gehen beim nächsten Abgleich mit` : ''}.` };
  if (l.warten) return { stufe: 'laeuft', kurz: 'Gleicht gleich ab', zusatz: warten, lang: `${hier}, ${warten} auf den nächsten Abgleich (in wenigen Sekunden).` };
  return { stufe: 'ok', kurz: 'Alles gesichert', zusatz: l.zuletzt ? `abgeglichen ${uhr(l.zuletzt)}` : '', lang: `Alles ist auf diesem Gerät gespeichert und mit deinen Geräten abgeglichen${l.zuletzt ? ` (zuletzt ${uhr(l.zuletzt)} Uhr)` : ''}.` };
}
