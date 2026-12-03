import { describe, expect, it } from 'vitest';
import { ABSENCE_DEMARRAGE, doitAccueillir } from '../src/accueil';

const T = 1_000_000_000;
const min = 60_000;

describe("l'écran de démarrage", () => {
  it("à l'ouverture : oui, sauf badge touché il y a moins de 2 minutes", () => {
    expect(doitAccueillir(T)).toBe(true);
    expect(doitAccueillir(T, T - 30_000)).toBe(false);
    expect(doitAccueillir(T, T - 3 * min)).toBe(true);
  });
  it("au retour : seulement après 2 minutes d'absence", () => {
    expect(doitAccueillir(T, undefined, T - 90_000)).toBe(false);
    expect(doitAccueillir(T, undefined, T - ABSENCE_DEMARRAGE)).toBe(true);
    expect(doitAccueillir(T, undefined, T - 10 * min)).toBe(true);
  });
  it('au retour : pas si un badge a été touché depuis moins de 2 minutes', () => {
    expect(doitAccueillir(T, T - min, T - 10 * min)).toBe(false);
    expect(doitAccueillir(T, T - 5 * min, T - 10 * min)).toBe(true);
  });
});
