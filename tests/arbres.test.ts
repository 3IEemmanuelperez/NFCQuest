import { describe, expect, it } from 'vitest';
import { hasardAGraine } from '../src/domaine/hasard';
import { genererMassif, nouvelleNature } from '../src/domaine/nature';
import { TRIANGLES_MAX, TRIANGLES_VISES } from '../src/domaine/modele3d';
import { conesDesArbres, FLOTTANTS_CONE, placerArbres } from '../src/ui/aerien';
import { arbresProches, modelesArbres, PAR_SOMMET, sommetsArbres } from '../src/ui/arbres';
import { ARBRES_PACK } from '../src/ui/arbresPack';

describe('6.110 · les arbres du pack, la limite de 30 000', () => {
  it('trop de triangles : on ramène à la limite même, pas à la moitié', () => {
    expect(TRIANGLES_VISES).toBe(TRIANGLES_MAX);
    expect(TRIANGLES_MAX).toBe(30000);
  });
  it('les quatre arbres se décodent, légers, debout sur leur pied', () => {
    const m = modelesArbres();
    expect(m).toHaveLength(4);
    ARBRES_PACK.forEach((a, i) => {
      expect(m[i]!.length).toBe(a.n * 3 * PAR_SOMMET);
      expect(a.n).toBeLessThan(600);
      let bas = Infinity, haut = -Infinity;
      for (let k = 1; k < m[i]!.length; k += PAR_SOMMET) {
        bas = Math.min(bas, m[i]![k]!);
        haut = Math.max(haut, m[i]![k]!);
      }
      expect(bas).toBeCloseTo(0, 1);
      expect(haut).toBeCloseTo(1, 1);
    });
  });
  it('les forêts : chaque arbre a son cône, de même taille ; les mêmes à chaque fois', () => {
    const nat = nouvelleNature(hasardAGraine(4), 65)!;
    const a = placerArbres(nat);
    expect(a.length).toBeGreaterThan(20);
    expect(placerArbres(nat)).toEqual(a);
    expect(conesDesArbres(a).length).toBe(a.length * FLOTTANTS_CONE);
    expect(new Set(a.map((x) => x.essence)).size).toBeGreaterThanOrEqual(3);
    expect(placerArbres({ ...nat, desert: true })).toEqual([]);
  });
  it('de près : les plus proches d’abord, dans le rayon, et posés à leur place et à leur taille', () => {
    const nat = nouvelleNature(hasardAGraine(4), 65)!;
    const a = placerArbres(nat);
    const o = a[0]!;
    const liste = arbresProches(a, o.x, o.z, 900, 10);
    expect(liste[0]).toBe(0);
    expect(liste.length).toBeLessThanOrEqual(10);
    const d = liste.map((i) => Math.hypot(a[i]!.x - o.x, a[i]!.z - o.z));
    expect([...d].sort((x, y) => x - y)).toEqual(d);
    const s = sommetsArbres(a, [0]);
    expect(s.length).toBe(modelesArbres()[o.essence]!.length);
    let bas = Infinity, haut = -Infinity;
    for (let k = 1; k < s.length; k += PAR_SOMMET) {
      bas = Math.min(bas, s[k]!);
      haut = Math.max(haut, s[k]!);
    }
    expect(bas).toBeCloseTo(o.y, 0);
    expect(haut).toBeCloseTo(o.y + o.haut, 0);
  });

  it('6.116 : en montagne, des sapins enneigés tout en haut, et seulement là', () => {
    const m = genererMassif(hasardAGraine(7), 'haut', 700);
    const a = placerArbres(m);
    const neige = a.filter((x) => x.essence === 3);
    expect(neige.length).toBeGreaterThan(10);
    // Plus haut, en moyenne, que les autres sapins.
    const moy = (l: typeof a) => l.reduce((t, x) => t + x.y, 0) / l.length;
    const sapins = a.filter((x) => x.essence === 0);
    if (sapins.length) expect(moy(neige)).toBeGreaterThan(moy(sapins));
    expect(ARBRES_PACK[3]!.nom).toBe('sapin enneigé');
  });
});
