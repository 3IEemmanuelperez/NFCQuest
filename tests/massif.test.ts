import { describe, expect, it } from 'vitest';
import { altitudeCran, classeAtterrissage, EAU, genererMassif, peutSePoser, PLAFOND_DIRIGEABLE, ROC } from '../src/domaine/nature';
import { solEn } from '../src/ui/aerien';

const hasard = (k = 7) => () => ((k = (k * 16807) % 2147483647), k / 2147483647);

describe('Les plateformes des hautes montagnes (6.82)', () => {
  it('le rayon : près du sol, Sol ; plus haut, la classe suit notre altitude', () => {
    expect(PLAFOND_DIRIGEABLE).toBe(3000);
    expect(classeAtterrissage(400, 170)).toBe('sol');
    expect(classeAtterrissage(2500, 200)).toBe('sol');
    expect(classeAtterrissage(500, 400)).toBe('bas');
    expect(classeAtterrissage(1000, 800)).toBe('moyen');
    expect(classeAtterrissage(1800, 1500)).toBe('haut');
    expect(classeAtterrissage(2600, 2400)).toBe('tresHaut');
  });

  it('un massif : la plateforme d’abord, plate, praticable, à l’altitude voulue ; puis des sommets et des vallées', () => {
    for (const [cl, P] of [
      ['bas', 450],
      ['moyen', 1100],
      ['haut', 1800],
      ['tresHaut', 2700],
    ] as const) {
      const m = genererMassif(hasard(), cl, P);
      const c = m.a;
      const hp = m.hm[c.y * m.n + c.x]!;
      expect(hp).toBeGreaterThan(EAU);
      expect(hp).toBeLessThan(ROC);
      for (const [dx, dy] of [[0, 0], [2, 0], [0, -2], [-2, 1]]) expect(m.hm[(c.y + dy) * m.n + c.x + dx]).toBe(hp);
      expect(peutSePoser(m, c.x + 0.5, c.y + 0.5)).toBe(true);
      expect(Math.abs(altitudeCran(hp, m.mpc, m.socle) - P)).toBeLessThan(m.mpc!);
      // Le moteur 3D voit la plateforme à cette altitude.
      expect(Math.abs(solEn(m, (c.x + 0.5) * 20, (c.y + 0.5) * 20) - P)).toBeLessThan(m.mpc! * 2);
      // Des sommets plus hauts que nous (de la roche), et des vallées bien plus bas.
      expect(Math.max(...m.hm)).toBeGreaterThanOrEqual(ROC);
      expect(altitudeCran(Math.min(...m.hm), m.mpc, m.socle)).toBeLessThan(P - 150);
      // Plus on est haut, plus le paysage voit grand.
      expect(m.mpc).toBeGreaterThan(2);
    }
    expect(genererMassif(hasard(), 'tresHaut', 2700).mpc!).toBeGreaterThan(genererMassif(hasard(), 'bas', 450).mpc!);
  });
});
