// QA 2C · C05: noch offen (wird in dieser Etappe ausgefüllt).
import { FallSammler } from './fall.mts';
export async function laufeC05(s: FallSammler): Promise<void> {
  s.fall('C05-00', 'C05 noch nicht implementiert', () => ({
    status: 'blockiert', soll: 'Arbeitspaket C05 ausführen', ist: 'noch nicht implementiert',
    auswirkung: 'Unvollständiger Lauf.'
  }));
}
