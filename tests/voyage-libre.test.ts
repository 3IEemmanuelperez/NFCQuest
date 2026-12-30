import { describe, expect, it } from 'vitest';
import { hasardAGraine } from '../src/domaine/hasard';
import {
  aBordDuVoyage,
  COTE_VOYAGE,
  dureeLisible,
  entreeDuPays,
  paysDeVoyage,
  resteDuVoyage,
  sortieDuPays,
  styleEspace,
  terrainsDe,
} from '../src/domaine/voyageLibre';
import { vehiculesIntegres } from '../src/domaine/vehicules';
import { canopeeDe, type Arbre } from '../src/ui/arbres';

const vehicule = (id: string) => vehiculesIntegres().find((v) => v.id === id)!;

describe('6.111 · le vrai voyage', () => {
  it('chaque famille a ses terrains : les airs et la route sur terre, la mer pour les navires, l’espace pour les vaisseaux', () => {
    expect(terrainsDe('avion')).toEqual(['campagne', 'montagnes', 'desert']);
    expect(terrainsDe('terrestre')).toEqual(['campagne', 'montagnes', 'desert']);
    expect(terrainsDe('navire')).toEqual(['mer']);
    expect(terrainsDe('spatial')[0]).toBe('espace');
  });

  it('un pays de voyage : grand (257 cases), de son terrain', () => {
    const c = paysDeVoyage('campagne', hasardAGraine(3))!;
    expect(c.n).toBe(COTE_VOYAGE);
    expect(c.nh ?? c.n).toBe(COTE_VOYAGE);
    const d = paysDeVoyage('desert', hasardAGraine(3))!;
    expect(d.desert).toBe(true);
    expect(d.n).toBe(COTE_VOYAGE);
    const m = paysDeVoyage('montagnes', hasardAGraine(3))!;
    expect(m.mpc).toBeGreaterThan(2.6);
  });

  it('à bord dès le départ : l’avion sur sa piste, rien d’autre de garé ; en montagne, en vol', () => {
    const nat = paysDeVoyage('campagne', hasardAGraine(5))!;
    const a = aBordDuVoyage(nat, vehicule('avion'), 'campagne');
    expect(a.aBordAvion).toBe(true);
    expect(a.av?.pose).toBe(true);
    expect(a.zep).toBeUndefined();
    expect(a.avionPerso).toBeUndefined();
    const m = aBordDuVoyage(paysDeVoyage('montagnes', hasardAGraine(5))!, vehicule('avion'), 'montagnes');
    expect(m.av?.pose).toBe(false);
    const z = aBordDuVoyage(nat, vehicule('zeppelin-vapeur'), 'campagne');
    expect(z.aBord).toBe(true);
    expect(z.zepStyle).toBe('steampunk');
    expect(z.zep?.pose).toBe(true);
    expect(z.av).toBeUndefined();
    expect(aBordDuVoyage(nat, vehicule('questagolfiere'), 'campagne').zepStyle).toBe('montgolfiere');
    expect(aBordDuVoyage(nat, vehicule('quest-of-shadows'), 'campagne').zepStyle).toBe('ombres');
    expect(styleEspace(vehicule('quest-of-the-stars'))).toBe('etoiles');
  });

  it('les siens sous leur forme : l’avion, le vaisseau, le véhicule terrestre', () => {
    const nat = paysDeVoyage('campagne', hasardAGraine(6))!;
    const modele3d = { faces: [] } as never;
    const avion = aBordDuVoyage(nat, { id: 'mon-avion', famille: 'avion', modele3d }, 'campagne');
    expect(avion.avionPerso).toBe('mon-avion');
    const vaisseau = aBordDuVoyage(nat, { id: 'mon-vaisseau', famille: 'spatial', modele3d }, 'campagne');
    expect(vaisseau.vaisseauPerso).toBe('mon-vaisseau');
    expect(vaisseau.zepStyle).toBe('questerprise');
    const auto = aBordDuVoyage(nat, { id: 'ma-voiture', famille: 'terrestre' }, 'campagne');
    // 6.118 : sur la route du pays, qui la suit de lui-même.
    expect(auto.auVolant).toMatchObject({ perso: 'ma-voiture', auto: true });
    expect(auto.route?.sorte).toBe('autoroute');
  });

  it('le bord : seulement si l’on va vers lui ; et l’on entre de l’autre côté', () => {
    const nat = { n: 257 };
    expect(sortieDuPays(nat, 250, 100, 0, 10)).toBe('e');
    expect(sortieDuPays(nat, 250, 100, Math.PI, 10)).toBeUndefined();
    expect(sortieDuPays(nat, 250, 100, Math.PI / 2, 10)).toBeUndefined();
    expect(sortieDuPays(nat, 100, 3, -Math.PI / 2, 10)).toBe('n');
    expect(sortieDuPays(nat, 100, 100, 0, 10)).toBeUndefined();
    const e = entreeDuPays(nat, { n: 129 }, 250, 128, 'e', 10);
    expect(e.x).toBeLessThan(20);
    expect(e.y).toBeCloseTo(64.25, 1);
    const o = entreeDuPays(nat, { n: 129 }, 3, 1, 'o', 10);
    expect(o.x).toBeGreaterThan(100);
    expect(o.y).toBeGreaterThanOrEqual(14);
  });

  it('le temps : ce qui reste, et en clair', () => {
    expect(resteDuVoyage(30, 600)).toBe(1200);
    expect(resteDuVoyage(30, 4000)).toBe(0);
    expect(resteDuVoyage(0, 99999)).toBe(Infinity);
    expect(dureeLisible(720)).toBe('12 min');
    expect(dureeLisible(3900)).toBe('1 h 05');
    expect(dureeLisible(7200)).toBe('2 h');
  });

  it('au ras des arbres : la cime la plus haute autour d’un point', () => {
    const a: Arbre[] = [{ x: 100, y: 20, z: 100, haut: 15, angle: 0, essence: 0, teinte: 1 }];
    const c = canopeeDe(a);
    expect(c(100, 100)).toBe(35);
    expect(c(1000, 1000)).toBe(-Infinity);
  });
});
