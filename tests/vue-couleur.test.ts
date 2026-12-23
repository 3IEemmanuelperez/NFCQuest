// 6.58 : la vue en couleurs : elle peint sans erreur chaque allure de donjon (un faux canvas compte les appels).
import { describe, expect, it } from 'vitest';
import { genererDonjon, nouveauDonjon, genererQuartier, type StyleDonjon } from '../src/domaine/donjon';
import { hasardAGraine } from '../src/domaine/hasard';
import { REGLAGES_DEFAUT } from '../src/domaine/reglages';
import { caustique } from '../src/ui/mer';
import { peindre } from '../src/ui/vueCouleur';

function fauxCtx() {
  let appels = 0;
  const grad = { addColorStop: () => undefined };
  return new Proxy(
    {},
    {
      get: (_, k) => {
        if (k === 'appels') return appels;
        if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => grad;
        return () => {
          appels++;
        };
      },
      set: () => true,
    },
  ) as unknown as CanvasRenderingContext2D & { appels: number };
}

describe('6.58 · la vue en couleurs', () => {
  it('est une option, décochée par défaut', () => {
    expect(REGLAGES_DEFAUT.donjonCouleurs).toBe(false);
  });
  const styles: StyleDonjon[] = ['interieur', 'foret', 'haies', 'mixte', 'marais'];
  for (const s of styles)
    it(`peint un donjon ${s}, de jour, sous la pluie et sous la neige`, () => {
      const d = nouveauDonjon(genererDonjon(1, hasardAGraine(4), 23, s), s, 'hasard');
      for (const m of [undefined, 'pluie', 'neige'] as const) {
        const ctx = fauxCtx();
        peindre(ctx, d, m, 1.5);
        expect(ctx.appels).toBeGreaterThan(20);
      }
    });
  it('peint une ville', () => {
    const q = genererQuartier(21, hasardAGraine(2));
    const d = nouveauDonjon(q, 'Ville', 'hasard', { ville: true });
    const ctx = fauxCtx();
    peindre(ctx, d, undefined, 0);
    expect(ctx.appels).toBeGreaterThan(20);
  });
  it('les caustiques de la mer restent entre 0 et 1', () => {
    for (let k = 0; k < 50; k++) {
      const v = caustique(k * 0.37, k * 0.91, k * 0.1);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
  });
});
