// The end credits: the duration follows the length of the text, so the speed never changes.
import { describe, expect, it } from 'vitest';
import { parcours } from '../src/ui/generique';

describe('générique', () => {
  it('garde la même vitesse, texte court ou long', () => {
    const a = parcours(2000, 800, 40);
    const b = parcours(5000, 800, 40);
    expect(b.course / b.duree).toBeCloseTo(a.course / a.duree);
    expect(b.duree).toBeGreaterThan(a.duree);
  });

  it('laisse la dernière ligne s’éloigner avant de boucler', () => {
    expect(parcours(2000, 800, 40).course).toBeGreaterThan(2800);
  });
});
