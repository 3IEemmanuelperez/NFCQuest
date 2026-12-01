import { describe, expect, it } from 'vitest';
import { lancerD20, lancerFormule, segmenter } from '../src/domaine/des';
import { hasardAGraine } from '../src/domaine/hasard';

describe('dés', () => {
  it('d20 + mod, avec critique sur 20 ou 1 naturel', () => {
    const h = hasardAGraine(1);
    for (let i = 0; i < 500; i++) {
      const l = lancerD20('x', 5, 'normal', h);
      const d = l.des[0]!.valeur;
      expect(d).toBeGreaterThanOrEqual(1);
      expect(d).toBeLessThanOrEqual(20);
      expect(l.total).toBe(d + 5);
      if (d === 20) expect(l.critique).toBe('reussite');
      if (d === 1) expect(l.critique).toBe('echec');
    }
  });
  it('Avantage garde le meilleur, Désavantage le pire', () => {
    const h = hasardAGraine(2);
    for (let i = 0; i < 200; i++) {
      const a = lancerD20('x', 0, 'avantage', h);
      expect(a.total).toBe(Math.max(...a.des.map((d) => d.valeur)));
      const b = lancerD20('x', 0, 'desavantage', h);
      expect(b.total).toBe(Math.min(...b.des.map((d) => d.valeur)));
    }
  });
  it('formules, et dés doublés au critique', () => {
    const h = hasardAGraine(3);
    const l = lancerFormule('Dégâts', '2d6 + 5', h);
    expect(l.des).toHaveLength(2);
    expect(l.total).toBe(l.des[0]!.valeur + l.des[1]!.valeur + 5);
    expect(lancerFormule('Dégâts', '2d6 + 5', h, true).des).toHaveLength(4);
    expect(lancerFormule('x', 'd8', h).des).toHaveLength(1);
    expect(lancerFormule('x', '1d4 − 1', h).mod).toBe(-1);
  });
});

describe('jets repérés dans un profil', () => {
  it('attaque, dégâts, recharge', () => {
    const s = segmenter('Corps à corps : +9, allonge 4,50 m. Touché : 12 (2d6 + 5) dégâts contondants plus 3 (1d6) dégâts d’acide.');
    expect(s.filter((x) => x.type !== 'texte')).toEqual([
      { type: 'toucher', t: '+9', mod: 9 },
      { type: 'degats', t: '12 (2d6 + 5)', formule: '2d6 + 5' },
      { type: 'degats', t: '3 (1d6)', formule: '1d6' },
    ]);
    expect(s.map((x) => x.t).join('')).toBe('Corps à corps : +9, allonge 4,50 m. Touché : 12 (2d6 + 5) dégâts contondants plus 3 (1d6) dégâts d’acide.');
    expect(segmenter('Souffle (recharge 5–6)').find((x) => x.type === 'recharge')).toEqual({ type: 'recharge', t: 'recharge 5–6', min: 5 });
  });
});
