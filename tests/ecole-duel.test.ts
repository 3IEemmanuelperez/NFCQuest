import { describe, expect, it } from 'vitest';
import { manoeuvre } from '../src/domaine/duel';
import { bilanManoeuvre, reglesDe, trajectoire } from '../src/domaine/ecoleDuel';

const b = (l: string) => bilanManoeuvre(manoeuvre(l)!);

describe('l’école de pilotage du duel (6.131)', () => {
  it('tout droit : cap stable, pas d’altitude, un pas de croisière', () => {
    expect(b('M')).toMatchObject({ cap: 0, altitude: 0, avance: 95, cote: 0, dos: false, nez: 0 });
  });
  it('les virages tournent du bon côté', () => {
    expect(b('S').cap).toBe(60);
    expect(b('J').cap).toBe(-60);
    expect(Math.abs(b('C').cap!)).toBe(180);
  });
  it('l’Immelmann : demi-tour en montant, à l’endroit ; le looping revient au cap', () => {
    const im = b('N');
    expect(Math.abs(im.cap!)).toBe(180);
    expect(im.altitude).toBeGreaterThan(20);
    expect(im.dos).toBe(false);
    expect(b('X').cap).toBe(0);
  });
  it('cabrer finit le nez haut ; la chandelle en postcombustion presque à la verticale', () => {
    expect(b('P').nez).toBe(1);
    expect(b('2').cap).toBeUndefined();
  });
  it('les glissades décalent sans tourner', () => {
    expect(b('H').cap).toBe(0);
    expect(b('H').cote).toBeGreaterThan(40);
    expect(b('B').cote).toBeLessThan(-40);
  });
  it('la trajectoire part du départ et finit où finit la manœuvre', () => {
    const p = trajectoire(manoeuvre('M')!, 1, 10);
    expect(p).toHaveLength(11);
    expect(p[0]).toEqual([0, 0, 0]);
    expect(p[10]![0]).toBeCloseTo(95, 0);
  });
  it('les règles qui touchent chaque manœuvre', () => {
    expect(reglesDe(manoeuvre('V')!, 'boucliers')).toEqual(expect.arrayContaining(['rapides', 'tonneau', 'inertieRapide']));
    expect(reglesDe(manoeuvre('X')!, 'intercepteur')).not.toContain('boucle');
    expect(reglesDe(manoeuvre('6')!, 'boucliers', true)).toEqual(['aerofreins', 'elan']);
    expect(reglesDe(manoeuvre('M')!, 'intercepteur')).toEqual([]);
  });
});
