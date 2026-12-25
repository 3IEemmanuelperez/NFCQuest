import { describe, expect, it } from 'vitest';
import { arrivee, CLASSES, DUREES_SAUT, dureeSaut, galaxieDe, galaxiesDe, lancerSaut, MAISON, systemeDe } from '../src/domaine/galaxies';
import { etatDeDepart, genererSysteme } from '../src/domaine/espace';
import { genererMonde } from '../src/ui/monde';

const G = 123456;

describe('6.87 · les galaxies et l’hyperespace', () => {
  it('la nôtre et huit autres, deux par distance, toujours les mêmes', () => {
    const g = galaxiesDe(G);
    expect(g).toHaveLength(9);
    expect(g[0]!.id).toBe(MAISON);
    for (const c of CLASSES) expect(g.filter((x) => x.classe === c)).toHaveLength(2);
    expect(JSON.stringify(galaxiesDe(G))).toBe(JSON.stringify(g));
  });

  it('les durées : 5, 10, 20, 30 minutes ; pour rentrer, la distance d’où l’on vient', () => {
    expect(Object.values(DUREES_SAUT)).toEqual([5, 10, 20, 30]);
    const loin = galaxiesDe(G).find((x) => x.classe === 'tresLointaine')!;
    expect(dureeSaut(galaxieDe(G), loin)).toBe(30);
    expect(dureeSaut(loin, galaxieDe(G))).toBe(30);
  });

  it('un saut, puis l’arrivée dans un autre système, sans « maison », aux astres bien à lui', () => {
    const sys0 = genererSysteme(G, 'Essai', genererMonde);
    const e0 = etatDeDepart(sys0, 'questerprise');
    const proche = galaxiesDe(G).find((x) => x.classe === 'proche')!;
    const e1 = lancerSaut(e0, G, proche.id, 1000);
    expect(e1.saut!.fin - e1.saut!.debut).toBe(5 * 60000);
    const sys1 = systemeDe(G, proche.id, 'Essai', genererMonde);
    expect(sys1.corps.some((c) => c.maison)).toBe(false);
    expect(sys1.corps.every((c) => c.id.startsWith(`${proche.id}-`))).toBe(true);
    const e2 = arrivee(e1, sys1, proche.id);
    expect(e2.saut).toBeUndefined();
    expect(e2.galaxie).toBe(proche.id);
    expect(e2.sortie).toBe(true);
    expect(e2.graine).toBe(G);
    expect(e2.visitees).toContain(proche.id);
    // Et retour chez nous.
    const e3 = arrivee(lancerSaut(e2, G, MAISON, 0), systemeDe(G, undefined, 'Essai', genererMonde), MAISON);
    expect(e3.galaxie).toBeUndefined();
  });
});
