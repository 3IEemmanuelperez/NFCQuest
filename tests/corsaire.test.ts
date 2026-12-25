import { describe, expect, it } from 'vitest';
import { construireGalion, FLOTTANTS } from '../src/ui/galion';
import { trajetCorsaire, DUREE_ARRIVEE_CORSAIRE, DUREE_DEPART_CORSAIRE } from '../src/ui/voyageCorsaire';
import { vehiculesIntegres } from '../src/domaine/vehicules';
import { aUneCinematique, cleRevoir } from '../src/ui/cineVehicule';

// 6.77 : le Quest of the Seas, le navire pirate noir.
const couleurs = (tri: Float32Array) => {
  const c = new Set<string>();
  for (let i = 0; i < tri.length; i += FLOTTANTS) c.add(`${tri[i + 6]!.toFixed(2)},${tri[i + 7]!.toFixed(2)},${tri[i + 8]!.toFixed(2)}`);
  return c;
};

describe('Le Quest of the Seas', () => {
  it('est un navire à part, noir, ourlé de pâle, avec ses quatre carrés rouges', () => {
    const avant = construireGalion();
    const c = construireGalion(true);
    expect(c.tri.length).toBeGreaterThan(avant.tri.length);
    const cc = couleurs(c.tri);
    expect(cc.has('0.07,0.07,0.08')).toBe(true); // la toile noire
    expect(cc.has('0.82,0.80,0.76')).toBe(true); // l'ourlet
    expect(cc.has('0.78,0.10,0.10')).toBe(true); // les carrés de Questaria
    expect(couleurs(avant.tri).has('0.07,0.07,0.08')).toBe(false);
  });

  it('ne déteint pas sur le galion des flibustiers', () => {
    const a = construireGalion();
    construireGalion(true);
    const b = construireGalion();
    expect(Array.from(b.tri)).toEqual(Array.from(a.tri));
  });

  it('hisse ses voiles avant de partir, et les cargue en arrivant', () => {
    expect(trajetCorsaire('depart', 0).allure).toBe(0);
    expect(trajetCorsaire('depart', 0).d).toBe(0);
    expect(trajetCorsaire('depart', 7).allure).toBeCloseTo(3);
    expect(trajetCorsaire('depart', DUREE_DEPART_CORSAIRE).d).toBeGreaterThan(30);
    expect(trajetCorsaire('arrivee', 0).brume).toBeLessThan(500);
    expect(trajetCorsaire('arrivee', DUREE_ARRIVEE_CORSAIRE).allure).toBe(0);
    expect(trajetCorsaire('arrivee', DUREE_ARRIVEE_CORSAIRE).d).toBeCloseTo(0);
  });

  it('a sa fiche au Garage, et sa cinématique', () => {
    const v = vehiculesIntegres().find((x) => x.id === 'questacorsaire')!;
    expect(v.famille).toBe('navire');
    expect(v.armes).toHaveLength(1);
    expect(aUneCinematique(v)).toBe(true);
    expect(cleRevoir(v)).toBe('garage.appareillage');
  });
});
