import { describe, expect, it } from 'vitest';
import { EAU, peutSePoser } from '../src/domaine/nature';
import { etageDe, nouvelleNavigation } from '../src/domaine/navigation';
import { doitRecentrer, envolDepuisIle, ilePlusProche, ileSous, natureDeMer, versMer } from '../src/domaine/volMer';

const hasard = (g: number) => () => ((g = (g * 16807) % 2147483647), g / 2147483647);

describe('6.89 · les appareils volants en mer', () => {
  const nav = nouvelleNavigation(hasard(42));
  const ile = etageDe(nav.graine, nav.etage).iles[0]!;

  it('la fenêtre centrée sur une île : de la terre au milieu, la mer autour', () => {
    const nat = envolDepuisIle(nav, ile);
    const c = (nat.n - 1) / 2;
    expect(nat.hm[c * nat.n + c]!).toBeGreaterThan(EAU);
    expect(nat.hm[0]!).toBeLessThan(EAU);
    expect(peutSePoser(nat, nat.zep!.x, nat.zep!.y)).toBe(true);
    expect(ileSous(nav, nat, nat.zep!.x, nat.zep!.y)?.id).toBe(ile.id);
    expect(nat.merVol!.ileNavire).toBe(ile.id);
  });

  it('les coordonnées de mer, l’île la plus proche, le recentrage', () => {
    const nat = natureDeMer(nav, nav.etage, ile.x + 3000, ile.y, ile.id);
    const p = versMer(nat, nat.n / 2, nat.n / 2);
    expect(Math.round(p.x)).toBe(Math.round((ile.x + 3000) % 160000));
    const pr = ilePlusProche(nav, nat, nat.n / 2, nat.n / 2)!;
    expect(pr.ile.id).toBe(ile.id);
    // Elle est à l'ouest (relèvement autour de 270°).
    expect(Math.abs((pr.relevement * 180) / Math.PI - 270)).toBeLessThan(5);
    expect(doitRecentrer(nat, 10, nat.n / 2)).toBe(true);
    expect(doitRecentrer(nat, nat.n / 2, nat.n / 2)).toBe(false);
  });
});
