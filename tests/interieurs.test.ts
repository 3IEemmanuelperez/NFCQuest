import { describe, expect, it } from 'vitest';
import { champ, CHAMP, directionRegard, interieurDe, POINTS_DE_VUE, pointSuivant, TYPES_INTERIEUR, versMonde, ZOOMS } from '../src/domaine/interieurs';
import { echelleQF, geometrie, geometrieVerre, pointQF, QF } from '../src/ui/interieur';
import { fr } from '../src/i18n/fr';

describe('Les intérieurs steampunk (6.81)', () => {
  it('chaque véhicule a son intérieur', () => {
    expect(interieurDe('zep', 'moderne')).toBe('dirigeable');
    expect(interieurDe('zep', 'steampunk')).toBe('questafiere');
    expect(interieurDe('zep', 'montgolfiere')).toBe('montgolfiere');
    expect(interieurDe('zep', 'questerprise')).toBe('spatial');
    expect(interieurDe('zep', 'etoiles')).toBe('spatial');
    expect(interieurDe('zep', 'ombres')).toBe('spatial');
    expect(interieurDe('avion')).toBe('avion');
    expect(interieurDe('navire')).toBe('navire');
  });

  it('cinq intérieurs, chacun avec ses points de vue nommés (devant, derrière, les deux bords)', () => {
    expect(TYPES_INTERIEUR).toHaveLength(6);
    for (const ty of TYPES_INTERIEUR) {
      const p = POINTS_DE_VUE[ty];
      expect(p.length).toBeGreaterThanOrEqual(5);
      expect(new Set(p.map((x) => x.id)).size).toBe(p.length);
      for (const x of p) expect(fr[`interieur.pdv.${ty}.${x.id}` as keyof typeof fr]).toBeTruthy();
      // Un à bâbord (regard vers z négatif), un à tribord.
      expect(p.some((x) => Math.sin(x.regard) < -0.7)).toBe(true);
      expect(p.some((x) => Math.sin(x.regard) > 0.7)).toBe(true);
      // Et chaque intérieur se construit (des triangles).
      expect(geometrie(ty).length % 30).toBe(0);
      expect(geometrie(ty).length).toBeGreaterThan(3000);
    }
    // Un escalier mène à un autre étage là où il y en a un.
    for (const ty of ['dirigeable', 'navire', 'spatial'] as const) {
      expect(POINTS_DE_VUE[ty].some((x) => x.id === 'escalier')).toBe(true);
      expect(new Set(POINTS_DE_VUE[ty].map((x) => x.niveau)).size).toBeGreaterThan(1);
    }
  });

  it('‹ › font le tour des points de vue', () => {
    const n = POINTS_DE_VUE.dirigeable.length;
    expect(pointSuivant('dirigeable', n - 1, 1)).toBe(0);
    expect(pointSuivant('dirigeable', 0, -1)).toBe(n - 1);
  });

  it('la longue-vue grossit ×2, ×4, ×6', () => {
    expect([...ZOOMS]).toEqual([2, 4, 6]);
    for (const z of ZOOMS) expect(Math.tan(champ(z) / 2) * z).toBeCloseTo(Math.tan(CHAMP / 2));
    expect(champ(1)).toBeCloseTo(CHAMP);
  });

  it('le regard, du véhicule au monde', () => {
    expect(directionRegard(0, 0)).toEqual([1, 0, 0]);
    const d = directionRegard(Math.PI / 2, 0);
    expect(d[2]).toBeCloseTo(1);
    // Cap à l'est (Nature) : l'avant est +x, tribord est +z (le sud).
    expect(versMonde([1, 0, 0], [1, 0], [0, 1])).toEqual([1, 0, 0]);
    expect(versMonde([0, 2, 1], [1, 0], [0, 1])).toEqual([0, 2, 1]);
  });

  it('6.93 : la gondole du Questafière, ses vitres et sa bulle de proue', () => {
    expect(geometrieVerre('questafiere').length).toBeGreaterThan(3000);
    expect(geometrieVerre('questafiere').length % 30).toBe(0);
    // Les autres intérieurs n'ont que des ouvertures.
    expect(geometrieVerre('dirigeable').length).toBe(0);
    // La bulle se referme jusqu'au nez ; la coque garde sa section jusqu'à la grande membrure.
    expect(echelleQF(QF.XB)).toBe(1);
    expect(echelleQF(QF.XB + QF.LB)).toBe(0);
    expect(pointQF(0, Math.PI)[1]).toBeCloseTo(QF.C + QF.B);
    expect(pointQF(0, Math.PI / 2)[2]).toBeCloseTo(QF.A);
  });
});
