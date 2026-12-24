import { describe, expect, it } from 'vitest';
import { angleCamera } from '../src/ui/zeppelin';

// 6.76 : les angles de caméra en vol, symétriques de part et d'autre de la vue arrière.
describe('Les angles de caméra en vol', () => {
  const repos = { haut: 0.32, dist: 150 };
  it('part de derrière, à la place de croisière', () => {
    expect(angleCamera(0, repos)).toEqual({ yaw: 0, haut: 0.32, dist: 150 });
  });
  it('a les mêmes angles des deux côtés, en miroir', () => {
    for (let n = 1; n <= 4; n++) {
      const a = angleCamera(n, repos);
      const b = angleCamera(-n, repos);
      expect(b.yaw).toBeCloseTo(-a.yaw);
      expect(b.haut).toBe(a.haut);
      expect(b.dist).toBe(a.dist);
    }
  });
  it('au-dessus, de flanc, de face et de loin, puis tout en bas', () => {
    expect(angleCamera(1, repos).haut).toBeGreaterThan(repos.haut);
    expect(angleCamera(2, repos).yaw).toBeCloseTo(Math.PI / 2);
    expect(angleCamera(3, repos).yaw).toBeGreaterThan(Math.PI / 2);
    expect(angleCamera(3, repos).dist).toBeGreaterThan(repos.dist);
    expect(angleCamera(4, repos).haut).toBeLessThan(0);
  });
});
