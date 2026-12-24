import { describe, expect, it } from 'vitest';
import { PAVILLONS } from '../src/domaine/navigation';
import { construireAncre, construireGalion, construirePavillons, couleurPavillon } from '../src/ui/galion';

describe('6.59 : le galion', () => {
  it('a une coque, des voiles et un gréement', () => {
    const g = construireGalion();
    expect(g.tri.length % 14).toBe(0);
    expect(g.tri.length / 14).toBeGreaterThan(3000);
    expect(g.lignes.length).toBeGreaterThan(0);
    expect(g.tri.every((v) => Number.isFinite(v))).toBe(true);
    expect(construireAncre().length).toBeGreaterThan(0);
  });
  it('chaque pavillon a ses couleurs, et ils sont tous différents', () => {
    const empreintes = PAVILLONS.map((p) => {
      construirePavillons(p);
      return [0.1, 0.5, 0.9].flatMap((u) => [0.2, 0.5, 0.8].flatMap((v) => couleurPavillon(p, u, v).map((c) => Math.round(c * 10)))).join();
    });
    expect(new Set(empreintes).size).toBe(PAVILLONS.length);
    for (const p of PAVILLONS) for (const c of couleurPavillon(p, 0.3, 0.3)) expect(c).toBeGreaterThanOrEqual(0);
  });
});
