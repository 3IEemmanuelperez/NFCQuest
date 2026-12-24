import { describe, expect, it } from 'vitest';
import {
  changerNiveau,
  extrasCsv,
  extrasVersCsv,
  lienIci,
  lireCsv,
  MAX_COTE,
  MAX_NIVEAUX,
  nouveauDonjon,
  passages,
  posteIci,
  type Donjon,
} from '../src/domaine/donjon';

/** Un niveau de n × n : des murs autour, du couloir dedans (codes CSV 1 et 0). */
const niveau = (n: number) =>
  Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => (x === 0 || y === 0 || x === n - 1 || y === n - 1 ? '1' : '0')).join(',')).join('\n');
const csv = (niveaux: number, n: number) => Array.from({ length: niveaux }, () => niveau(n)).join('\n---\n');

describe('6.73 : les grands donjons', () => {
  it('lit 24 niveaux de 160 × 160, pas davantage', () => {
    expect(MAX_NIVEAUX).toBe(24);
    expect(MAX_COTE).toBe(160);
    const g = lireCsv(csv(24, 160));
    expect(g.largeur).toBe(160);
    expect(g.cases.length).toBe(24 * 160 * 160);
    expect(() => lireCsv(csv(25, 5))).toThrow();
    expect(() => lireCsv(csv(1, 161))).toThrow();
  });

  it('lit et réécrit les lignes « # lien » et « # poste »', () => {
    const texte = `${csv(3, 6)}\n# lien 2,2,1 > 3,4,3\n# poste 4,4,2 3 Gobelin\n`;
    const ex = extrasCsv(texte);
    expect(ex.liens).toEqual([{ a: { x: 2, y: 2, z: 0 }, b: { x: 3, y: 4, z: 2 } }]);
    expect(ex.postes).toHaveLength(1);
    expect(ex.postes[0]).toMatchObject({ x: 4, y: 4, z: 1, nombre: 3, creature: 'Gobelin' });
    expect(extrasVersCsv(ex)).toBe('# lien 2,2,1 > 3,4,3\n# poste 4,4,2 3 Gobelin');
    // Les anciens lecteurs n'y voient que des commentaires.
    expect(lireCsv(texte).cases.length).toBe(3 * 36);
  });

  it('un escalier lié mène à son autre bout, et en revient', () => {
    const g = lireCsv(csv(3, 6));
    const d: Donjon = { ...nouveauDonjon(g, 'Test', 'csv'), x: 2, y: 2, z: 0, liens: [{ a: { x: 2, y: 2, z: 0 }, b: { x: 3, y: 4, z: 2 } }] };
    expect(lienIci(d)).toEqual({ x: 3, y: 4, z: 2 });
    expect(passages(d).descendre).toBe('niveau');
    const bas = changerNiveau(d, 1);
    expect([bas.x, bas.y, bas.z]).toEqual([3, 4, 2]);
    expect(passages(bas).monter).toBe(true);
    const haut = changerNiveau(bas, -1);
    expect([haut.x, haut.y, haut.z]).toEqual([2, 2, 0]);
  });

  it('un monstre posté se rencontre une fois', () => {
    const g = lireCsv(csv(1, 6));
    const d: Donjon = { ...nouveauDonjon(g, 'Test', 'csv'), x: 3, y: 3, z: 0, postes: [{ id: 'p1', x: 3, y: 3, z: 0, creature: 'Gobelin', nombre: 2 }] };
    expect(posteIci(d)?.creature).toBe('Gobelin');
    expect(posteIci({ ...d, postesVus: ['p1'] })).toBeUndefined();
    expect(posteIci({ ...d, x: 2 })).toBeUndefined();
  });
});
