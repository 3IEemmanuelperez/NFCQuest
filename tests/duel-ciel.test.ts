import { describe, expect, it } from 'vitest';
import { AVIONS_ORIGINE, construireBiplan, construireTriplan, longueurStyle } from '../src/ui/moteurDuel';

describe('le duel aérien : les avions d’origine', () => {
  it('le Biplan et le Triplan sont là, à leur taille', () => {
    expect([...AVIONS_ORIGINE]).toEqual(['biplan', 'triplan']);
    expect(longueurStyle('biplan')).toBe(6);
    expect(longueurStyle('triplan')).toBe(5.8);
  });
  it('leurs maillages sont faits de triangles complets (10 nombres par sommet)', () => {
    for (const f of [construireBiplan(), construireTriplan()]) {
      expect(f.length % 30).toBe(0);
      expect(f.length / 30).toBeGreaterThan(200);
      // De l'hélice à la dérive, environ six mètres.
      let mn = Infinity;
      let mx = -Infinity;
      for (let i = 0; i < f.length; i += 10) {
        mn = Math.min(mn, f[i]!);
        mx = Math.max(mx, f[i]!);
      }
      expect(mx - mn).toBeGreaterThan(5.5);
      expect(mx - mn).toBeLessThan(6.5);
    }
  });
});
