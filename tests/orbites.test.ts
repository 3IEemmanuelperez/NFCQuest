import { describe, expect, it } from 'vitest';
import { actionsPossibles, caseDe, chances, choixOrdinateur, deplacements, issueDe, jouer, nouvellePartie, pousseeOrdinateur, pousser, voisines, type Partie } from '../src/domaine/orbites';

const hasard = (g: number) => () => ((g = (g * 16807) % 2147483647), g / 2147483647);

describe('6.86 · Orbites', () => {
  it('le plateau : le cœur touche les douze cases intérieures ; on ne va jamais en diagonale', () => {
    expect(voisines(0)).toHaveLength(12);
    expect(voisines(caseDe(1, 0)).sort((a, b) => a - b)).toEqual([0, caseDe(1, 1), caseDe(1, 11), caseDe(2, 0)].sort((a, b) => a - b));
    expect(voisines(caseDe(2, 5)).sort((a, b) => a - b)).toEqual([caseDe(1, 5), caseDe(2, 4), caseDe(2, 6)].sort((a, b) => a - b));
  });

  it('le tableau des issues', () => {
    expect(issueDe(7)).toBe('miseAMort');
    expect(issueDe(6)).toBe('poussee');
    expect(issueDe(0)).toBe('contrePoussee');
    expect(issueDe(-6)).toBe('contrePoussee');
    expect(issueDe(-7)).toBe('contreMiseAMort');
    const c = chances(8, 8);
    expect(c.miseAMort).toBeCloseTo(c.contreMiseAMort, 5);
    expect(c.miseAMort + c.poussee + c.contrePoussee + c.contreMiseAMort).toBeCloseTo(1, 6);
  });

  it('la mise en place : quatre chacun, sur les quatre cases extérieures de son côté ; un déplacement fait tout le mouvement', () => {
    const p = nouvellePartie(hasard(7));
    expect(p.pieces.filter((x) => x.camp === 0).map((x) => x.case).sort()).toEqual([17, 18, 19, 20]);
    expect(p.pieces.filter((x) => x.camp === 1).map((x) => x.case).sort()).toEqual([13, 14, 23, 24]);
    const tortue = p.pieces.find((x) => x.espece === 'tortue')!;
    for (const c of deplacements(p, tortue.id)) expect(voisines(tortue.case)).toContain(c);
  });

  it('deux ordinateurs jouent des parties jusqu’au bout (victoire ou nulle)', () => {
    for (let g = 1; g <= 2; g++) {
      const h = hasard(g * 97);
      let p: Partie = nouvellePartie(h);
      let n = 0;
      while (p.gagnant === undefined && n < 600) {
        if (p.poussee) p = pousser(p, pousseeOrdinateur(p), h);
        else {
          const a = choixOrdinateur(p, h);
          if (!a) break;
          expect(actionsPossibles(p)).toContainEqual(a);
          p = jouer(p, a, h);
        }
        n++;
      }
      expect(p.gagnant).toBeDefined();
    }
  });
});
