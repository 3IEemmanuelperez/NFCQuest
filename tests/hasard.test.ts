import { beforeEach, expect, it } from 'vitest';
import { choisirFrais, hasardAGraine, oublierTirages } from '../src/domaine/hasard';
import { presage } from '../src/domaine/meteo';

beforeEach(() => oublierTirages());

it('anti-répétition : pas de doublon tant que la moitié de la table n’a pas été vue', () => {
  const liste = Array.from({ length: 20 }, (_, i) => `x${i}`);
  const h = hasardAGraine(1);
  const vus = Array.from({ length: 10 }, () => choisirFrais(liste, 'test', h));
  expect(new Set(vus).size).toBe(10);
});

it('anti-répétition : une petite table tourne sans bloquer', () => {
  const h = hasardAGraine(2);
  for (let i = 0; i < 50; i++) expect(['a', 'b']).toContain(choisirFrais(['a', 'b'], 'petite', h));
});

it('les présages d’un même temps ne se répètent pas deux fois de suite', () => {
  const h = hasardAGraine(3);
  let avant = presage('pluie', h);
  for (let i = 0; i < 30; i++) {
    const p = presage('pluie', h);
    expect(p).not.toBe(avant);
    avant = p;
  }
});
