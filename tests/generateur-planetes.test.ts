import { describe, expect, it } from 'vitest';
import { genererMonde, PALETTES, rayonDuGlobe } from '../src/ui/monde';
import { ASPECTS_PLANETE } from '../src/domaine/lieux';

// 6.79 : le générateur de planètes.
const hasard = (g: number) => {
  let k = g;
  return () => ((k = (k * 16807) % 2147483647), k / 2147483647);
};
const couleurOk = (c: number[]) => c.length === 3 && c.every((x) => x >= 0 && x <= 255);

describe('Le générateur de planètes', () => {
  it('tire n’importe quel monde : des couleurs valides, un paysage parmi les aspects, une graine', () => {
    const h = hasard(7);
    const vus = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const m = genererMonde(h);
      expect(ASPECTS_PLANETE).toContain(m.base);
      expect(m.graine).toBeGreaterThanOrEqual(0);
      expect(m.palette.niveau).toBeGreaterThanOrEqual(0);
      expect(m.palette.niveau).toBeLessThanOrEqual(1);
      for (const c of [...m.palette.creux, ...m.palette.terres, m.palette.brume, m.palette.nuage, ...(m.palette.bandes ?? [])]) expect(couleurOk(c)).toBe(true);
      vus.add(m.base);
      if (m.palette.bandes) expect(m.base).toBe('gazeuse');
    }
    // Beaucoup de sortes de mondes sortent.
    expect(vus.size).toBeGreaterThanOrEqual(5);
  });

  it('d’après un aspect : il garde son paysage et sa nature (une géante reste une géante, des laves luisent)', () => {
    const h = hasard(11);
    for (const a of ASPECTS_PLANETE) {
      const m = genererMonde(h, a);
      expect(m.base).toBe(a);
      expect(!!m.palette.bandes).toBe(!!PALETTES[a].bandes);
      expect(!!m.palette.luisent).toBe(!!PALETTES[a].luisent);
    }
  });

  it('les mêmes tirages donnent la même planète ; les anneaux font de la place au globe', () => {
    expect(genererMonde(hasard(3))).toEqual(genererMonde(hasard(3)));
    const g = genererMonde(hasard(5), 'gazeuse');
    expect(rayonDuGlobe('gazeuse', g)).toBe(0.5);
    expect(rayonDuGlobe('tellurique')).toBe(0.86);
  });
});
