import { describe, expect, it } from 'vitest';
import { hasardAGraine } from '../src/domaine/hasard';
import { genererTrouvaille, libelleBourse, libelleTrouvaille, palier, proposerTrouvailles } from '../src/domaine/trouvailles';

describe('générateur de trouvailles', () => {
  it('paliers de niveau', () => {
    expect([1, 4, 5, 10, 11, 16, 17, 20].map(palier)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
  });
  it('la magie reste rare au niveau 1 (environ 4 %)', () => {
    const h = hasardAGraine(1);
    let magie = 0;
    for (let i = 0; i < 5000; i++) {
      const t = genererTrouvaille({ typeLieu: 'ruines' }, 1, h);
      if (t.type === 'objet' && (t.sorte === 'magique' || /potion|parchemin|corde d'escalade/.test(t.nom))) magie++;
    }
    expect(magie / 5000).toBeGreaterThan(0.02);
    expect(magie / 5000).toBeLessThan(0.07);
  });
  it('les pièces grossissent avec le niveau', () => {
    const total = (niveau: number) => {
      const h = hasardAGraine(4);
      let po = 0;
      for (let i = 0; i < 2000; i++) {
        const t = genererTrouvaille({}, niveau, h);
        if (t.type === 'pieces') po += t.pieces.po;
      }
      return po;
    };
    expect(total(12)).toBeGreaterThan(total(6));
    expect(total(6)).toBeGreaterThan(total(1));
  });
  it('3 propositions différentes', () => {
    const p = proposerTrouvailles({ typeLieu: 'auberge' }, 3, hasardAGraine(9));
    expect(new Set(p.map(libelleTrouvaille)).size).toBe(3);
  });
  it('libellés', () => {
    expect(libelleTrouvaille({ type: 'objet', nom: 'torche', sorte: 'consommable', quantite: 3 })).toBe('3 × torche');
    expect(libelleTrouvaille({ type: 'objet', nom: 'pierre de lune', sorte: 'tresor', quantite: 1, valeurPo: 50 })).toBe('pierre de lune (50 po)');
    expect(libelleBourse({ po: 12, pa: 0, pc: 5 })).toBe('12 po, 5 pc');
    expect(libelleBourse({ po: 0, pa: 0, pc: 0 })).toBe('bourse vide');
  });
});
