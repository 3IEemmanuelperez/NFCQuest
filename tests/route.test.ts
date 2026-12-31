import { describe, expect, it } from 'vitest';
import { hasardAGraine } from '../src/domaine/hasard';
import { obstacleEn } from '../src/domaine/nature';
import { paysDeVoyage } from '../src/domaine/voyageLibre';
import { AVANT_PANNEAU, DEMI_LARGEUR, aireAPortee, aireDeRoute, departDeRoute, longueurRoute, placeSurAire, plusProcheSurRoute, poserRoute, sorteDeRoute, surLaRoute, tracerRoute } from '../src/domaine/route';

describe('6.118 : les routes du voyage', () => {
  for (const terrain of ['campagne', 'montagnes', 'desert'] as const)
    it(`${terrain} : la route traverse le pays, au sec, en pente douce`, () => {
      for (const g of [1, 2, 3]) {
        const nat = paysDeVoyage(terrain, hasardAGraine(g))!;
        const d0 = departDeRoute(nat);
        const r = tracerRoute(nat, d0, d0.cap, sorteDeRoute(terrain), hasardAGraine(g + 10));
        const fin = surLaRoute(r, longueurRoute(r));
        // Elle va jusqu'au bord d'en face.
        expect(fin.x).toBeGreaterThan(nat.n - 14);
        const avec = poserRoute(nat, r);
        // Sur la route, ni eau ni roche (hors désert, l'eau ne compte pas).
        let mauvais = 0;
        for (let s = 0; s < longueurRoute(r); s += 2) {
          const q = surLaRoute(r, s);
          const o = obstacleEn(avec.hm, avec.n, q.x, q.y, avec.nh ?? avec.n);
          if (o && !(o === 'eau' && nat.desert)) mauvais++;
        }
        expect(mauvais).toBe(0);
        // La pente reste douce d'un point au suivant.
        const mpc = nat.mpc ?? 2.6;
        for (let i = 1; i < r.p.length / 3; i++) expect(Math.abs(r.p[i * 3 + 2]! - r.p[(i - 1) * 3 + 2]!) * mpc).toBeLessThan(20 * 0.1);
      }
    });
  it('se retrouve sur la route, et l’on se repère dessus', () => {
    const nat = paysDeVoyage('campagne', hasardAGraine(4))!;
    const r = tracerRoute(nat, { x: 14, y: 128 }, 0, 'autoroute', hasardAGraine(5));
    const q = surLaRoute(r, 40);
    const p = plusProcheSurRoute(r, q.x, q.y);
    expect(Math.abs(p.s - 40)).toBeLessThanOrEqual(1);
    expect(p.d).toBeLessThan(1);
    expect(sorteDeRoute('montagnes')).toBe('col');
    expect(sorteDeRoute('desert')).toBe('droite');
  });
});

describe('6.126 : les aires de la route', () => {
  it("une aire par pays, à sa sorte, à portée avant elle, et sa place hors de la chaussée sur du sec", () => {
    for (const [terrain, sorte] of [['campagne', 'aire'], ['montagnes', 'belvedere'], ['desert', 'halte']] as const) {
      const nat = paysDeVoyage(terrain, hasardAGraine(4))!;
      const d0 = departDeRoute(nat);
      const avec = poserRoute(nat, tracerRoute(nat, d0, d0.cap, sorteDeRoute(terrain), hasardAGraine(14)));
      const a = aireDeRoute(avec.route, avec)!;
      expect(a.sorte).toBe(sorte);
      expect(a.s).toBeGreaterThan(AVANT_PANNEAU);
      expect(a.s).toBeLessThan(longueurRoute(avec.route));
      expect(aireAPortee(a, a.s - 20)).toBe(true);
      expect(aireAPortee(a, a.s + 20)).toBe(false);
      const p = placeSurAire(avec.route, a);
      const proche = plusProcheSurRoute(avec.route, p.x / 20, p.z / 20);
      expect(proche.d * 20).toBeGreaterThan(DEMI_LARGEUR[avec.route.sorte]);
      expect(proche.d).toBeLessThan(4);
      // Toujours la même aire pour la même route.
      expect(aireDeRoute(avec.route, avec)).toEqual(a);
    }
  });
});
