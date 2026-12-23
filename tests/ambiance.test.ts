import { describe, expect, it } from 'vitest';
import { couches, sceneDuVoyage, sonsDuPaysage, type Scene } from '../src/domaine/paysage';
import type { Quete } from '../src/domaine/types';

const quete = (ambiance?: 'urbain'): Quete => ({
  id: 'q', titre: 'Q', objectif: '', statut: 'active', debut: '2026-12-01T00:00:00Z', jourCourant: 3, saison: 'hiver', climat: 'tempere',
  ...(ambiance ? { ambiance } : {}),
});

describe('6.52 : une quête urbaine', () => {
  it('la scène sait qu’elle est en ville', () => {
    expect(sceneDuVoyage(quete('urbain'), undefined, undefined).urbain).toBe(true);
    expect(sceneDuVoyage(quete(), undefined, undefined).urbain).toBeUndefined();
  });
  it('la ville : trois rangs d’immeubles puis la rue, sans neige de montagne ni arbres', () => {
    const s: Scene = { graine: 42, terrain: 'montagne', climat: 'tempere', saison: 'hiver', heure: 22, eau: false, camp: false, urbain: true, enneige: true };
    const cs = couches(s);
    expect(cs).toHaveLength(4);
    expect(cs.slice(0, 3).every((c) => c.blocs!.length > 3 && c.arbres === undefined && c.neige === undefined)).toBe(true);
    expect(cs[3]!.rue).toBe(true);
    // Les immeubles couvrent toute la largeur, et le lointain est plus haut que le proche.
    for (const c of cs.slice(0, 3)) {
      expect(c.blocs![0]!.x0).toBeLessThanOrEqual(0);
      expect(c.blocs!.at(-1)!.x1).toBeGreaterThanOrEqual(1);
    }
    expect(Math.min(...cs[0]!.y)).toBeLessThan(Math.min(...cs[2]!.y));
  });
  it('en ville, on n’entend que la météo', () => {
    const s: Scene = { graine: 1, terrain: 'plaine', climat: 'tempere', saison: 'ete', heure: 23, eau: false, camp: true, urbain: true };
    expect(sonsDuPaysage(s)).toEqual([]);
    expect(sonsDuPaysage({ ...s, meteo: 'pluie' })).toEqual(['pluie']);
  });
});
