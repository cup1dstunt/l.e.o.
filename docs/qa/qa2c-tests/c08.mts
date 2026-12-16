// QA 2C · C08: noch offen (wird in dieser Etappe ausgefüllt).
import { FallSammler } from './fall.mts';
export async function laufeC08(s: FallSammler): Promise<void> {
  s.fall('C08-00', 'C08 noch nicht implementiert', () => ({
    status: 'blockiert', soll: 'Arbeitspaket C08 ausführen', ist: 'noch nicht implementiert',
    auswirkung: 'Unvollständiger Lauf.'
  }));
}
