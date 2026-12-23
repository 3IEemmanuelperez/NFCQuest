// 6.56 : le marais (en Bêta) et la case Bêta.
import { describe, expect, it } from 'vitest';
import { distances, estMur, genererDonjon, STYLES_BETA, taillesPermises, type Case } from '../src/domaine/donjon';
import { hasardAGraine } from '../src/domaine/hasard';
import { REGLAGES_DEFAUT } from '../src/domaine/reglages';

const compter = (cases: string, c: string) => [...cases].filter((x) => x === c).length;

describe('6.56 · le marais', () => {
  it('toutes les cases libres se rejoignent depuis l’entrée, avec une descente', () => {
    for (const taille of [15, 23])
      for (let graine = 1; graine <= 12; graine++) {
        const g = genererDonjon(1, hasardAGraine(graine), taille, 'marais');
        const d = g.cases.indexOf('D');
        const dist = distances(g, d % g.largeur, Math.floor(d / g.largeur));
        [...g.cases].forEach((c, i) => {
          if (!estMur(c as Case)) expect(dist[i], `graine ${graine} case ${i}`).toBeGreaterThanOrEqual(0);
        });
        expect(compter(g.cases, 'S') + compter(g.cases, 'K')).toBe(1);
      }
  });

  it('de l’eau, des roseaux, une lisière fermée, et pas un mur de pierre', () => {
    const g = genererDonjon(1, hasardAGraine(5), 23, 'marais');
    expect(compter(g.cases, 'W')).toBeGreaterThan(40);
    expect(compter(g.cases, 'H')).toBeGreaterThan(10);
    expect(compter(g.cases, '#')).toBe(0);
    const L = g.largeur;
    for (let x = 0; x < L; x++) {
      expect('AH').toContain(g.cases[x]!);
      expect('AH').toContain(g.cases[(g.hauteur - 1) * L + x]!);
    }
  });

  it('seulement petit et moyen ; en Bêta, comme la Bêta est décochée par défaut', () => {
    expect(taillesPermises('marais')).toEqual([0, 1]);
    expect(taillesPermises('foret')).toEqual([0, 1, 2]);
    expect(STYLES_BETA).toContain('marais');
    expect(REGLAGES_DEFAUT.beta).toBe(false);
  });
});
