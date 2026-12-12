import { describe, expect, it } from 'vitest';
import { ajouterDe, changerNombre, formuleComposition, lancerComposition } from '../src/domaine/des';

/** Un hasard réglé d'avance : chaque appel rend la valeur suivante. */
const suite = (...v: number[]) => {
  let i = 0;
  return () => v[i++ % v.length]!;
};

describe('les dés libres, ligne par ligne', () => {
  it('ajouter un dé crée une ligne, ou fait grossir celle du même dé', () => {
    let c = ajouterDe([], 6);
    c = ajouterDe(c, 4);
    c = ajouterDe(c, 6);
    expect(c).toEqual([
      { nombre: 2, faces: 6 },
      { nombre: 1, faces: 4 },
    ]);
  });

  it('à zéro, la ligne disparaît', () => {
    const c = changerNombre([{ nombre: 1, faces: 8 }, { nombre: 3, faces: 6 }], 0, -1);
    expect(c).toEqual([{ nombre: 3, faces: 6 }]);
  });

  it('la formule se lit en clair, bonus ou malus compris', () => {
    expect(formuleComposition([{ nombre: 2, faces: 6 }, { nombre: 1, faces: 4 }], 3)).toBe('2d6 + 1d4 + 3');
    expect(formuleComposition([{ nombre: 1, faces: 8 }], -2)).toBe('1d8 − 2');
  });

  it('lance toutes les lignes, ajoute le bonus et garde le détail de chaque ligne', () => {
    // d6 : 0,5 → 4 ; 0,9 → 6 ; d4 : 0,5 → 3
    const l = lancerComposition([{ nombre: 2, faces: 6 }, { nombre: 1, faces: 4 }], 2, 'normal', suite(0.5, 0.9, 0.5));
    expect(l.parLigne).toEqual([
      { formule: '2d6', valeurs: [4, 6], somme: 10 },
      { formule: '1d4', valeurs: [3], somme: 3 },
    ]);
    expect(l.total).toBe(15);
    expect(l.formule).toBe('2d6 + 1d4 + 2');
    expect(l.des).toHaveLength(3);
  });

  it('un d20 seul suit l’avantage et garde ses critiques', () => {
    const l = lancerComposition([{ nombre: 1, faces: 20 }], 1, 'avantage', suite(0.1, 0.99));
    expect(l.total).toBe(21);
    expect(l.critique).toBe('reussite');
    expect(l.des.filter((d) => d.garde)).toHaveLength(1);
  });
});
