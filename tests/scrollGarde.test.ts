import { describe, expect, it } from 'vitest';
import { MODELES_SCROLL, MOTS_GARDE, modeleSuivant, passagesAuHasard, positionGarde, TEXTE_GARDE, vitesseScroll } from '../src/domaine/scrollGarde';

describe('6.47 : le scroll de la page de garde', () => {
  it('dit bonjour et paix dans six langues, japonais compris', () => {
    expect(MOTS_GARDE.map((m) => m.langue)).toEqual(['fr', 'en', 'es', 'ja', 'de', 'it']);
    for (const m of MOTS_GARDE) {
      expect(TEXTE_GARDE).toContain(m.bonjour);
      expect(TEXTE_GARDE).toContain(m.paix);
    }
    expect(TEXTE_GARDE.indexOf('Buongiorno')).toBeLessThan(TEXTE_GARDE.indexOf('Paix'));
  });
  it('trois modèles, jamais deux fois le même de suite', () => {
    expect(MODELES_SCROLL).toHaveLength(3);
    for (const m of MODELES_SCROLL) for (const r of [0, 0.5, 0.999]) expect(modeleSuivant(m, () => r)).not.toBe(m);
    expect(MODELES_SCROLL).toContain(modeleSuivant(undefined, () => 0.999));
  });
  it('de un à trois passages entiers', () => {
    expect(passagesAuHasard(() => 0)).toBe(1);
    expect(passagesAuHasard(() => 0.5)).toBe(2);
    expect(passagesAuHasard(() => 0.9999)).toBe(3);
  });
  it('le texte entre par la droite et sort entier à gauche, autant de fois que prévu', () => {
    const w = 800;
    const l = 2400;
    const v = vitesseScroll(w);
    expect(positionGarde(0, w, l, 2)).toEqual({ x: w, fini: false });
    expect(positionGarde((w + l) / 2 / v, w, l, 2).x).toBeCloseTo(w - (w + l) / 2);
    expect(positionGarde(((w + l) * 1.25) / v, w, l, 2).fini).toBe(false);
    expect(positionGarde(((w + l) * 2) / v, w, l, 2).fini).toBe(true);
  });
});
