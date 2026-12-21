// 6.4.1 : le dehors redessiné : l'eau en dalles bleues, les haies basses et arrondies, les arbres morts.
import { describe, expect, it } from 'vitest';
import { lireCsv, nouveauDonjon, type Cap } from '../src/domaine/donjon';
import { arbreMort, lignesVue, type Dalle } from '../src/ui/donjon';

const partie = (csv: string, x: number, y: number, cap: Cap) => ({ ...nouveauDonjon(lireCsv(csv), 'essai', 'csv'), x, y, cap });

describe('la vue du dehors (6.4.1)', () => {
  it('l’eau devant est un sol de dalles bleues, avec ses joints et des rides blanches', () => {
    const D: Dalle[] = [];
    const L = lignesVue(partie('8,8,8,8,8\n8,12,11,12,8\n8,12,11,12,8\n8,12,12,12,8\n8,12,5,12,8\n8,8,8,8,8', 2, 4, 0), D);
    expect(D.filter((p) => !p.sorte).length).toBeGreaterThanOrEqual(2);
    expect(L.filter((l) => l[5] === 'ride').length).toBeGreaterThanOrEqual(10);
    expect(L.filter((l) => l[5] === 'joint').length).toBeGreaterThanOrEqual(4);
    // Les dalles sont au sol : sous la ligne d'horizon.
    for (const p of D.filter((x) => !x.sorte)) for (const [, y] of p.pts) expect(y).toBeGreaterThanOrEqual(160);
  });

  it('une haie ne dépasse jamais la moitié du cadre', () => {
    const L = lignesVue(partie('8,8,8,8,8\n8,8,8,8,8\n8,8,12,8,8\n8,8,12,8,8\n8,8,5,8,8\n8,8,8,8,8', 2, 4, 0));
    // Bien au-dessus du milieu, il n’y a que les étoiles, tout en haut (une haie lointaine frôle l’horizon).
    for (const [, y1, , y2] of L) if (Math.min(y1, y2) < 150) expect(Math.max(y1, y2)).toBeLessThan(45);
  });

  it('pas de plafond au-dessus de l’eau', () => {
    const L = lignesVue(partie('8,8,8,8,8\n8,11,11,11,8\n8,11,11,11,8\n8,12,12,12,8\n8,12,5,12,8\n8,8,8,8,8', 2, 4, 0));
    for (const [, y1, , y2] of L) if (Math.min(y1, y2) < 150) expect(Math.max(y1, y2)).toBeLessThan(45);
  });

  it('environ un arbre sur quatre est mort, toujours le même', () => {
    const morts = Array.from({ length: 2000 }, (_, i) => arbreMort(i)).filter(Boolean).length;
    expect(morts).toBeGreaterThan(400);
    expect(morts).toBeLessThan(650);
    expect(arbreMort(137)).toBe(arbreMort(137));
  });
});
