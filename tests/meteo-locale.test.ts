import { describe, expect, it } from 'vitest';
import { meteoReelle } from '../src/domaine/meteo';

describe('6.118 : la météo réelle, dans nos mots', () => {
  it('le ciel, la pluie, la neige, l’orage, le brouillard', () => {
    expect(meteoReelle(0, 18, 5)).toEqual({ type: 'clair', temperature: 3 });
    expect(meteoReelle(1, 35, 5).type).toBe('canicule');
    expect(meteoReelle(3, 10, 10)).toEqual({ type: 'couvert', temperature: 2 });
    expect(meteoReelle(61, 8, 20).type).toBe('pluie');
    expect(meteoReelle(81, 8, 20).type).toBe('pluie');
    expect(meteoReelle(73, -3, 10)).toEqual({ type: 'neige', temperature: 1 });
    expect(meteoReelle(95, 25, 30).type).toBe('orage');
    expect(meteoReelle(45, 5, 3).type).toBe('brouillard');
  });
  it('le vent fort, la tempête', () => {
    expect(meteoReelle(2, 12, 55).type).toBe('vent');
    expect(meteoReelle(3, 12, 90).type).toBe('tempete');
    expect(meteoReelle(63, 12, 80).type).toBe('tempete');
    expect(meteoReelle(75, -2, 60).type).toBe('tempete');
  });
  it('les températures rangées comme dans le jeu', () => {
    expect([-25, -5, 8, 18, 30, 40].map((c) => meteoReelle(0, c, 0).temperature)).toEqual([0, 1, 2, 3, 4, 5]);
  });
});
