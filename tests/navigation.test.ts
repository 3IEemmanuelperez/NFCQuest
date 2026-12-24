// 6.59 : la navigation : la mer repliée, les étages, les îles, les maelströms, les navires, le temps réel.
import { describe, expect, it } from 'vitest';
import { hasardAGraine } from '../src/domaine/hasard';
import {
  ALLURES,
  COTE_MER,
  distanceMer,
  ecart,
  etageDe,
  heler,
  ileVisible,
  naviguer,
  naviresEnVue,
  NOEUD,
  nouvelleNavigation,
  positionNavire,
  rattraper,
  relevement,
  replier,
  type Navigation,
} from '../src/domaine/navigation';

describe('6.59 · la mer repliée', () => {
  it('le plus court chemin passe par le bord quand c’est plus court', () => {
    expect(ecart(1000, COTE_MER - 1000)).toBe(-2000);
    expect(distanceMer(100, 100, COTE_MER - 100, 100)).toBe(200);
    expect(replier(-5)).toBe(COTE_MER - 5);
    expect(relevement(0, 1000, 0, 0)).toBeCloseTo(0);
    expect(relevement(0, 0, 1000, 0)).toBeCloseTo(Math.PI / 2);
  });

  it('chaque étage a ses îles bien espacées, deux maelströms (vers le suivant et le précédent) et huit navires', () => {
    for (let e = 0; e < 4; e++) {
      const et = etageDe(42, e);
      expect(et.iles.length).toBeGreaterThanOrEqual(10);
      for (const a of et.iles) for (const b of et.iles) if (a !== b) expect(distanceMer(a.x, a.y, b.x, b.y)).toBeGreaterThanOrEqual(14000);
      expect(et.maelstroms.map((m) => m.vers).sort()).toEqual([(e + 1) % 4, (e + 3) % 4].sort());
      expect(et.navires).toHaveLength(8);
    }
    expect(etageDe(42, 0)).toEqual(etageDe(42, 0));
  });

  it('une île haute se voit de plus loin qu’une basse ; aucune au-delà de 45 km', () => {
    expect(ileVisible(20000, 300)).toBe(true);
    expect(ileVisible(40000, 30)).toBe(false);
    expect(ileVisible(60000, 2000)).toBe(false);
  });
});

describe('6.59 · à la barre', () => {
  const base = (): Navigation => ({ ...nouvelleNavigation(hasardAGraine(9)), x: 80000, y: 80000, cap: 0 });

  it('à l’ancre, on ne bouge pas ; à toutes voiles, 8 nœuds vers le cap', () => {
    const n = { ...base(), vues: etageDe(base().graine, 0).iles.map((i) => i.id) };
    const libre = etageDe(n.graine, 0).iles.every((i) => distanceMer(80000, 80000, i.x, i.y) > i.r + 2000) && etageDe(n.graine, 0).maelstroms.every((m) => distanceMer(80000, 80000, m.x, m.y) > 2000);
    expect(naviguer(n, 100, 0).nav.y).toBe(80000);
    if (libre) {
      const r = naviguer({ ...n, allure: 3 }, 100, 0).nav;
      expect(80000 - r.y).toBeCloseTo(ALLURES[3] * NOEUD * 100, 0);
    }
  });

  it('la barre fait tourner, mieux à toutes voiles, pas à l’ancre', () => {
    const n = base();
    expect(naviguer(n, 10, 1).nav.cap).toBe(0);
    expect(naviguer({ ...n, allure: 3 }, 10, 1).nav.cap).toBeGreaterThan(naviguer({ ...n, allure: 1 }, 10, 1).nav.cap);
  });

  it('on s’arrête devant une plage, et l’on note la terre en vue', () => {
    const n = base();
    const ile = etageDe(n.graine, 0).iles[3]!;
    const depart = { ...n, x: ile.x, y: replier(ile.y + ile.r + 3000), cap: 0, allure: 3 as const, vues: [] };
    const r = naviguer(depart, 3600, 0);
    expect(r.nav.allure).toBe(0);
    expect(distanceMer(r.nav.x, r.nav.y, ile.x, ile.y)).toBeGreaterThan(ile.r);
    expect(r.evenements.some((e) => e.sorte === 'ile')).toBe(true);
    expect(r.nav.vues).toContain(ile.id);
  });

  it('un maelström mène à l’étage voisin', () => {
    const n = base();
    const m = etageDe(n.graine, 0).maelstroms[0]!;
    const depart = { ...n, x: m.x, y: replier(m.y + 300), cap: 0, allure: 1 as const };
    const r = naviguer(depart, 300, 0);
    expect(r.nav.etage).toBe(m.vers);
    expect(r.evenements.some((e) => e.sorte === 'maelstrom')).toBe(true);
  });

  it('au retour, le navire a navigué pendant l’absence, à son échelle de temps', () => {
    const n = { ...base(), allure: 2 as const, maj: '2026-12-24T00:00:00.000Z', echelle: 1 as const };
    const r = rattraper(n, new Date('2026-12-24T00:10:00.000Z'));
    expect(r.secondes).toBe(600);
    const r60 = rattraper({ ...n, echelle: 60 }, new Date('2026-12-24T00:10:00.000Z'));
    expect(r60.secondes).toBe(36000);
    expect(rattraper({ ...n, allure: 0 }, new Date('2026-12-25T00:00:00.000Z')).nav.x).toBe(n.x);
  });
});

describe('6.59 · les autres navires', () => {
  it('chacun suit sa grande boucle en temps réel', () => {
    const m = etageDe(7, 1).navires[0]!;
    const a = positionNavire(m, 0);
    const b = positionNavire(m, 60);
    expect(distanceMer(a.x, a.y, b.x, b.y)).toBeCloseTo(m.vitesse * 60, -1);
  });

  it('hélé, un navire nous suit, en formation, d’un étage à l’autre', () => {
    const n = nouvelleNavigation(hasardAGraine(3));
    const id = etageDe(n.graine, 0).navires[2]!.id;
    const s = heler(n, id);
    const autre = { ...s, etage: 2 };
    const vus = naviresEnVue(autre, new Date());
    const lui = vus.find((v) => v.id === id)!;
    expect(lui.suit).toBe(true);
    expect(distanceMer(lui.x, lui.y, autre.x, autre.y)).toBeLessThan(400);
    expect(vus.filter((v) => !v.suit).every((v) => v.id.startsWith('e2n'))).toBe(true);
    expect(heler(s, id).suiveurs).toEqual([]);
  });
});
