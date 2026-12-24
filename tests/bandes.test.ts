// 6.72 : les bandes noires du banc de montage, quatre bords indépendants.
import { describe, expect, it } from 'vitest';
import { aDesBandes, AUCUNE_BANDE, BANDE_MAX, bandesDe, bordLePlusProche, tirerBande } from '../src/domaine/effets';

describe('6.72 · les bandes noires', () => {
  it('absentes : aucune ; bornées entre 0 et 40 %', () => {
    expect(bandesDe({})).toEqual(AUCUNE_BANDE);
    expect(aDesBandes({})).toBe(false);
    expect(bandesDe({ bandes: { haut: 0.9, bas: -1, gauche: Number.NaN, droite: 0.1 } })).toEqual({ haut: BANDE_MAX, bas: 0, gauche: 0, droite: 0.1 });
    expect(aDesBandes({ bandes: { haut: 0, bas: 0, gauche: 0, droite: 0.05 } })).toBe(true);
  });

  it('le doigt prend le bord le plus proche', () => {
    expect(bordLePlusProche(0.5, 0.05)).toBe('haut');
    expect(bordLePlusProche(0.5, 0.97)).toBe('bas');
    expect(bordLePlusProche(0.02, 0.5)).toBe('gauche');
    expect(bordLePlusProche(0.9, 0.5)).toBe('droite');
  });

  it('tirer une bande ne touche pas aux autres', () => {
    const b = { haut: 0.1, bas: 0.1, gauche: 0, droite: 0 };
    expect(tirerBande(b, 'bas', 0.5, 0.8)).toEqual({ haut: 0.1, bas: 0.2, gauche: 0, droite: 0 });
    expect(tirerBande(b, 'droite', 0.95, 0.5).droite).toBeCloseTo(0.05, 6);
    expect(tirerBande(b, 'gauche', 0.9, 0.5).gauche).toBe(BANDE_MAX);
    expect(tirerBande(b, 'haut', 0.5, -0.2).haut).toBe(0);
  });
});
