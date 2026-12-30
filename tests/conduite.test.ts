import { describe, expect, it } from 'vitest';
import { hasardAGraine } from '../src/domaine/hasard';
import { METRES_PAR_CASE, nouvelleNature, obstacleEn } from '../src/domaine/nature';
import { ALLURES_ROUTE,
  allureMax, bloqueEn, routePres } from '../src/ui/conduite';
import { nefVersGalion } from '../src/ui/marine';

describe('6.109 · tous les véhicules du Garage se pilotent', () => {
  it('au volant : l’eau et la roche arrêtent, la terre ferme laisse passer', () => {
    const nat = nouvelleNature(hasardAGraine(4), 65)!;
    // Le départ (6.112 : le plus proche où l'on peut rouler) est sur la terre ferme, hors de l'eau.
    const dep = routePres(nat, nat.px, nat.py);
    expect(bloqueEn(nat, dep.x * METRES_PAR_CASE, dep.y * METRES_PAR_CASE)).toBeUndefined();
    // Une case d'eau, s'il y en a une, arrête ; au désert, jamais.
    let eau: [number, number] | undefined;
    for (let y = 2; y < nat.n - 2 && !eau; y++) for (let x = 2; x < nat.n - 2 && !eau; x++) if (obstacleEn(nat.hm, nat.n, x + 0.5, y + 0.5) === 'eau') eau = [x + 0.5, y + 0.5];
    if (eau) {
      expect(bloqueEn(nat, eau[0] * METRES_PAR_CASE, eau[1] * METRES_PAR_CASE)).toBe('eau');
      expect(bloqueEn({ ...nat, desert: true }, eau[0] * METRES_PAR_CASE, eau[1] * METRES_PAR_CASE)).toBeUndefined();
    }
    expect(bloqueEn(nat, 0, 0)).toBe('bord');
  });
  it('les allures : la marche arrière, l’arrêt, puis trois vitesses (6.118 : 90 sur la route, 130 sur l’autoroute)', () => {
    expect([...ALLURES_ROUTE]).toEqual([-8, 0, 15, 40, 80, 90, 130]);
    expect(allureMax()).toBe(4);
    expect(allureMax({ sorte: 'col', p: [] })).toBe(5);
    expect(allureMax({ sorte: 'autoroute', p: [] })).toBe(6);
  });
  it('un navire du Garage passe au format du galion, la quille un peu sous l’eau', () => {
    // Un triangle de la Nef (11 nombres par sommet) : de 0 à 4 unités de haut.
    const f = new Float32Array([0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 0, 1, 4, 0, 0, 1, 0, 1, 1, 1, 0, 0, 0, 2, 3, 0, 1, 0, 1, 1, 1, 0, 0]);
    const g = nefVersGalion(f, 1);
    expect(g.length).toBe(3 * 14);
    const ys = [g[1]!, g[15]!, g[29]!];
    expect(Math.min(...ys)).toBeCloseTo(-0.8);
    expect(Math.max(...ys)).toBeCloseTo(3.2);
  });
});
