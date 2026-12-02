import { describe, expect, it } from 'vitest';
import { ICONES, ICONES_AUTO } from '../src/ui/icones';

describe('icônes des boutons', () => {
  it('chaque libellé courant pointe vers une icône qui existe', () => {
    for (const [libelle, n] of Object.entries(ICONES_AUTO)) {
      expect(ICONES[n], libelle).toBeTruthy();
    }
  });

  it('les signes qui ont une forme emoji sur iOS sont forcés en texte', () => {
    for (const n of ['combat', 'surprise', 'repos', 'reprendre', 'clore', 'pnj'] as const) {
      expect(ICONES[n].endsWith('︎')).toBe(true);
    }
  });
});
