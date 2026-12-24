import { describe, expect, it } from 'vitest';
import { hausseEnvol, nouvelleNature, pisteEn, placerAvion, placerZeppelin, terrainDEnvol } from '../src/domaine/nature';

// 6.75 : le terrain d'envol, vu de nos yeux (le dirigeable à gauche, l'avion à droite).
const pays = (g: number) => {
  let k = g;
  const hasard = () => ((k = (k * 16807) % 2147483647), k / 2147483647);
  let nat = nouvelleNature(hasard, 65, undefined, 1)!;
  nat = { ...nat, zep: placerZeppelin(nat) };
  nat = { ...nat, av: placerAvion(nat) };
  return { ...nat, px: nat.zep!.x + 1, py: nat.zep!.y };
};
// De quel côté du regard est un point : < 0 à gauche, > 0 à droite.
const cote = (o: { x: number; y: number }, regard: number, p: { x: number; y: number }) => -Math.sin(regard) * (p.x - o.x) + Math.cos(regard) * (p.y - o.y);

describe("Le terrain d'envol", () => {
  it('trouve toujours d’où les voir, le dirigeable à gauche et l’avion à droite', () => {
    for (let g = 1; g <= 12; g++)
      for (const large of [false, true]) {
        const nat = pays(g);
        const s = terrainDEnvol(nat, nat.zep, nat.av, large);
        expect(s).toBeDefined();
        expect(s!.zep).toBeDefined();
        expect(s!.av).toBeDefined();
        expect(s!.plus).toBeGreaterThanOrEqual(0);
        expect(cote(s!.oeil, s!.regard, s!.zep!)).toBeLessThan(0);
        expect(cote(s!.oeil, s!.regard, s!.av!)).toBeGreaterThan(0);
        // L'avion qu'on a déplacé a une piste devant lui ; le dirigeable reste où il est garé.
        if (s!.av !== nat.av) expect(pisteEn(nat, s!.av!.x, s!.av!.y, s!.av!.cap, 5)).toBe(true);
        expect(s!.zep).toBe(nat.zep);
      }
  });

  it('un seul appareil : on le regarde, lui', () => {
    const nat = pays(3);
    expect(terrainDEnvol(nat, nat.zep, undefined, false)?.av).toBeUndefined();
    expect(terrainDEnvol(nat, undefined, nat.av, false)?.av).toBe(nat.av);
    expect(terrainDEnvol(nat, undefined, undefined, false)).toBeUndefined();
  });

  it('monte l’œil juste ce qu’il faut par-dessus une butte', () => {
    const plat = () => 0;
    expect(hausseEnvol(plat, { x: 0, y: 0 }, 4, { x: 10, y: 0 }, 4)).toBe(0);
    const butte = (x: number) => (Math.abs(x - 5) < 1 ? 30 : 0);
    const h = hausseEnvol(butte, { x: 0, y: 0 }, 4, { x: 10, y: 0 }, 2);
    expect(h).toBeGreaterThan(20);
    expect(h).toBeLessThan(80);
  });
});
