// 6.104 : la caméra cinématique : un plan large d'abord, puis des plans à 2, 4, 6 fois la distance, qui glissent l'un vers l'autre.
import { describe, expect, it } from 'vitest';
import { planCinema, plansCinema } from '../src/domaine/cameraCinema';

describe('6.104 : la caméra cinématique', () => {
  const plans = plansCinema(1234);
  it('commence par un plan large, puis varie les distances', () => {
    expect(planCinema(plans, 0).dist).toBe(9);
    const d = new Set(plans.map((_, i) => planCinema(plans, plans[i]!.debut + 5).dist));
    for (const x of [2, 4, 6]) expect(d.has(x)).toBe(true);
  });
  it('glisse sans à-coups, et boucle', () => {
    let avant = planCinema(plans, 0);
    const fin = plans[plans.length - 1]!;
    const total = fin.debut + fin.duree;
    for (let t = 0.05; t < total * 1.2; t += 0.05) {
      const p = planCinema(plans, t);
      const dy = Math.abs(Math.atan2(Math.sin(p.yaw - avant.yaw), Math.cos(p.yaw - avant.yaw)));
      if (Math.abs(t - total) > 0.1) {
        expect(dy).toBeLessThan(0.1);
        expect(Math.abs(Math.log(p.dist / avant.dist))).toBeLessThan(0.1);
      }
      avant = p;
    }
  });
});
