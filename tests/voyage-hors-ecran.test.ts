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

import { DUREES_ESPACE, dureeVoisine } from '../src/domaine/espace';
describe('6.115 : de 1 à 30 minutes, puis de 1 h à 8 h', () => {
  it('propose les bonnes durées', () => {
    expect(DUREES_ESPACE[0]).toBe(1);
    expect(DUREES_ESPACE).toContain(30);
    expect(DUREES_ESPACE).toContain(60);
    expect(DUREES_ESPACE.at(-1)).toBe(480);
    expect(DUREES_ESPACE).not.toContain(31);
  });
  it('passe de 30 min à 1 h, de 1 h à 2 h, et s’arrête aux bornes', () => {
    expect(dureeVoisine(30, 1)).toBe(60);
    expect(dureeVoisine(60, -1)).toBe(30);
    expect(dureeVoisine(60, 1)).toBe(120);
    expect(dureeVoisine(480, 1)).toBe(480);
    expect(dureeVoisine(1, -1)).toBe(1);
    expect(dureeVoisine(5, 1)).toBe(6);
  });
});

import { entrerEnOrbite, surOrbite, TOUR_ORBITE } from '../src/domaine/espace';
describe('6.115 : le vaisseau attend en orbite', () => {
  const c = { id: 'p', pos: [100, 0, 50] as [number, number, number], rayon: 10 };
  it('se met en orbite à une distance où l’on peut se poser', () => {
    const o = entrerEnOrbite(c, [120, 2, 50], 0);
    const d = Math.hypot(o.r, o.h);
    expect(d).toBeGreaterThanOrEqual(13);
    expect(d).toBeLessThanOrEqual(26 * 0.85 + 1e-9);
    expect(surOrbite(o, c, 0).pos[0]).toBeCloseTo(100 + o.r);
  });
  it('fait le tour en TOUR_ORBITE secondes, à distance constante', () => {
    const o = entrerEnOrbite(c, [118, 0, 50], 0);
    const a = surOrbite(o, c, 0).pos;
    const mi = surOrbite(o, c, (TOUR_ORBITE / 2) * 1000).pos;
    const b = surOrbite(o, c, TOUR_ORBITE * 1000).pos;
    expect(mi[0]).toBeCloseTo(100 - o.r);
    expect(b[0]).toBeCloseTo(a[0]);
    expect(b[2]).toBeCloseTo(a[2]);
  });
});
