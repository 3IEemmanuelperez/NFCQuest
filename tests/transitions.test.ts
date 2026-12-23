import { describe, expect, it } from 'vitest';
import { dureeTransition, rayonIris, TRANSITIONS, transitionAuTemps, zoomA } from '../src/domaine/transitions';

describe('6.46 : les transitions du banc de montage', () => {
  it('propose au moins cinq effets, sans doublon', () => {
    expect(TRANSITIONS.length).toBeGreaterThanOrEqual(5);
    expect(new Set(TRANSITIONS).size).toBe(TRANSITIONS.length);
  });
  it('dure une seconde, jamais plus du tiers du plan', () => {
    expect(dureeTransition(5)).toBe(1);
    expect(dureeTransition(2)).toBeCloseTo(2 / 3);
  });
  it('sans transition, rien ne se passe', () => {
    expect(transitionAuTemps({}, 0, 5)).toBeUndefined();
    expect(transitionAuTemps({}, 4.9, 5)).toBeUndefined();
  });
  it("l'entrée ouvre le plan, au début seulement", () => {
    const p = { entree: 'iris' as const };
    expect(transitionAuTemps(p, 0, 5)).toEqual({ sorte: 'iris', v: 0 });
    expect(transitionAuTemps(p, 0.5, 5)!.v).toBeCloseTo(0.5);
    expect(transitionAuTemps(p, 1.2, 5)).toBeUndefined();
    expect(transitionAuTemps(p, 4.9, 5)).toBeUndefined();
  });
  it('la sortie ferme le plan, à la fin, et reste fermée après', () => {
    const p = { sortie: 'noir' as const };
    expect(transitionAuTemps(p, 3.5, 5)).toBeUndefined();
    expect(transitionAuTemps(p, 4.5, 5)!.v).toBeCloseTo(0.5);
    expect(transitionAuTemps(p, 5, 5)!.v).toBe(0);
    expect(transitionAuTemps(p, 5.6, 5)!.v).toBe(0);
  });
  it("l'entrée et la sortie ne se croisent pas", () => {
    const p = { entree: 'volet' as const, sortie: 'store' as const };
    expect(transitionAuTemps(p, 0.3, 2)!.sorte).toBe('volet');
    expect(transitionAuTemps(p, 1.8, 2)!.sorte).toBe('store');
    expect(transitionAuTemps(p, 1, 2)).toBeUndefined();
  });
  it("l'iris passe les coins ; le zoom part petit et transparent", () => {
    expect(rayonIris(1)).toBeGreaterThan(Math.SQRT1_2);
    expect(rayonIris(0)).toBe(0);
    expect(zoomA(0)).toEqual({ s: 0.4, a: 0 });
    expect(zoomA(1)).toEqual({ s: 1, a: 1 });
  });
});
