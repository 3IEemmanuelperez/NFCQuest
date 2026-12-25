import { describe, expect, it } from 'vitest';
import { COTE_ENVOL, EAU, sceneEnvol, terrainEnvol } from '../src/domaine/nature';

// 6.75, simplifié en 6.81 : le terrain d'envol mis en scène sur un pré plat.
// De quel côté du regard est un point : < 0 à gauche, > 0 à droite.
const cote = (o: { x: number; y: number }, regard: number, p: { x: number; y: number }) => -Math.sin(regard) * (p.x - o.x) + Math.cos(regard) * (p.y - o.y);

describe("Le terrain d'envol", () => {
  it('le dirigeable devant nous à gauche, l’avion à droite, le nez dans notre regard, en portrait comme en paysage', () => {
    for (const large of [false, true]) {
      const s = sceneEnvol(large);
      expect(cote(s.oeil, s.regard, s.zep)).toBeLessThan(0);
      expect(cote(s.oeil, s.regard, s.av)).toBeGreaterThan(0);
      expect(s.av.cap).toBeCloseTo(s.regard);
      // Devant nous, le dirigeable plus loin que l'avion.
      const devant = (p: { x: number; y: number }) => Math.cos(s.regard) * (p.x - s.oeil.x) + Math.sin(s.regard) * (p.y - s.oeil.y);
      expect(devant(s.zep)).toBeGreaterThan(devant(s.av));
      expect(devant(s.av)).toBeGreaterThan(2);
    }
  });

  it('un pré plat autour de nous, au-dessus de l’eau ; des collines au loin', () => {
    const p = terrainEnvol();
    expect(p.hm).toHaveLength(COTE_ENVOL * COTE_ENVOL);
    const s = sceneEnvol(false);
    const h = (x: number, y: number) => p.hm[Math.round(y) * COTE_ENVOL + Math.round(x)]!;
    for (const q of [s.oeil, s.zep, s.av]) expect(h(q.x, q.y)).toBe(h(s.oeil.x, s.oeil.y));
    expect(h(s.oeil.x, s.oeil.y)).toBeGreaterThan(EAU);
    expect(Math.max(...p.hm)).toBeGreaterThan(h(s.oeil.x, s.oeil.y) + 30);
  });
});
