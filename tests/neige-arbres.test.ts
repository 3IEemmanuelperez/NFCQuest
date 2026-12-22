import { describe, expect, it } from 'vitest';
import { hasardAGraine } from '../src/domaine/hasard';
import { bordDeNeige, neigeSurArbres } from '../src/domaine/paysage';

describe('6.22 · la neige sur les arbres', () => {
  it('plus il fait froid, plus il y a de neige', () => {
    const base = { saison: 'ete', climat: 'tempere', terrain: 'foret' } as const;
    expect(neigeSurArbres(base)).toBe(0);
    expect(neigeSurArbres({ ...base, saison: 'hiver' })).toBe(0.35);
    expect(neigeSurArbres({ ...base, climat: 'froid' })).toBe(0.65);
    expect(neigeSurArbres({ ...base, enneige: true })).toBe(1);
    expect(neigeSurArbres({ ...base, terrain: 'neige' })).toBe(1);
    expect(neigeSurArbres({ ...base, meteo: 'neige' })).toBe(1);
  });

  it('le bord de la neige ondule (point milieu), entre −1 et 1, et reste le même pour une même graine', () => {
    const a = bordDeNeige(hasardAGraine(7), 16);
    expect(a).toHaveLength(17);
    expect(Math.max(...a.map(Math.abs))).toBeCloseTo(1);
    expect(new Set(a.map((v) => v.toFixed(3))).size).toBeGreaterThan(8);
    expect(bordDeNeige(hasardAGraine(7), 16)).toEqual(a);
  });
});
