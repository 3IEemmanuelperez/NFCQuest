import { describe, expect, it } from 'vitest';
import { trajetHorsEcran } from '../src/domaine/voyageLibre';

const pays = { n: 257 };

describe('6.114 : le voyage continue sans nous', () => {
  it('reste dans le pays quand le chemin est court', () => {
    const r = trajetHorsEcran(pays, 100, 128, 0, 50);
    expect(r.pays).toBe(0);
    expect(r.x).toBeCloseTo(150);
    expect(r.y).toBeCloseTo(128);
  });
  it('traverse des pays entiers vers l’est, et entre par l’ouest', () => {
    // De x = 100 au bord (marge 10) : 147 cases ; puis 233 par pays (de 14 à 247).
    const r = trajetHorsEcran(pays, 100, 128, 0, 147 + 233 * 3 + 20);
    expect(r.pays).toBe(4);
    expect(r.x).toBeCloseTo(34, 0);
  });
  it('vers le nord (cap négatif), on entre par le sud', () => {
    const r = trajetHorsEcran(pays, 128, 128, -Math.PI / 2, 200);
    expect(r.pays).toBe(1);
    expect(r.y).toBeGreaterThan(150);
  });
  it('garde la position dans les bornes, en diagonale, sur un long voyage', () => {
    const r = trajetHorsEcran(pays, 50, 60, 0.7, 50000);
    expect(r.pays).toBeGreaterThan(100);
    expect(r.x).toBeGreaterThanOrEqual(14);
    expect(r.x).toBeLessThanOrEqual(243);
    expect(r.y).toBeGreaterThanOrEqual(14);
    expect(r.y).toBeLessThanOrEqual(243);
  });
  it('à l’arrêt, rien ne bouge', () => {
    expect(trajetHorsEcran(pays, 80, 90, 1, 0)).toEqual({ x: 80, y: 90, pays: 0 });
  });
});
