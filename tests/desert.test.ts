// 6.96 : le désert, un donjon ouvert de grandes dunes.
import { describe, expect, it } from 'vitest';
import { hasardAGraine } from '../src/domaine/hasard';
import { EAU, genererDunes, nouvelleNature, obstacleEn, placerAvion, ROC, TAILLES_DESERT } from '../src/domaine/nature';

describe('Le désert (6.96)', () => {
  it('petit et moyen seulement (65 et 129), sur un seul étage', () => {
    expect([...TAILLES_DESERT]).toEqual([65, 129]);
    const nat = nouvelleNature(hasardAGraine(5), 65, undefined, 4, true)!;
    expect(nat.desert).toBe(true);
    expect(nat.etages).toBeUndefined();
    expect(nat.n).toBe(65);
  });

  it('des dunes sans une goutte d’eau, des inselbergs de roche, de vraies crêtes', () => {
    const hm = genererDunes(129, hasardAGraine(8));
    expect(Math.min(...hm)).toBeGreaterThan(EAU);
    expect(hm.some((v) => v >= ROC)).toBe(true);
    const sable = hm.filter((v) => v < ROC);
    expect(Math.max(...sable) - Math.min(...sable)).toBeGreaterThan(40);
  });

  it('le feu de B se rejoint à pied ; la caravane et les appareils attendent sur un reg plat près de A', () => {
    for (let g = 1; g <= 6; g++) {
      const nat = nouvelleNature(hasardAGraine(g), 65, undefined, 1, true)!;
      expect(obstacleEn(nat.hm, nat.n, nat.b.x + 0.5, nat.b.y + 0.5)).toBeUndefined();
      const h0 = nat.hm[nat.a.y * nat.n + nat.a.x]!;
      for (const [dx, dy] of [[3, 0], [0, 3], [-3, 0], [0, -3]] as const) {
        const x = Math.min(nat.n - 1, Math.max(0, nat.a.x + dx));
        const y = Math.min(nat.n - 1, Math.max(0, nat.a.y + dy));
        expect(Math.abs(nat.hm[y * nat.n + x]! - h0)).toBeLessThan(2);
      }
      const av = placerAvion(nat);
      expect(Math.hypot(av.x - nat.zep!.x, av.y - nat.zep!.y)).toBeGreaterThan(1);
    }
  });

  it('une Nature ordinaire n’est pas un désert', () => {
    expect(nouvelleNature(hasardAGraine(5), 65)!.desert).toBeUndefined();
  });
});
