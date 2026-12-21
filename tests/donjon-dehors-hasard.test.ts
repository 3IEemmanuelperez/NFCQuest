// 6.3 : le dehors au hasard (forêt, haies, ruines dans les bois), la nage, les monstres du dehors, les fuites.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import habitats from '../data/habitats.json';
import { chargerBestiaire } from '../src/domaine/bestiaire';
import {
  caseEn,
  dehorsEn,
  distances,
  estMur,
  genererDonjon,
  lireCsv,
  nouveauDonjon,
  rivedEnFace,
  traverser,
  type Case,
  type StyleDonjon,
} from '../src/domaine/donjon';
import { hasardAGraine } from '../src/domaine/hasard';
import { rencontreDuDonjon } from '../src/domaine/peuplement';
import { changerReglage, lireReglages, reglages, relireReglages } from '../src/domaine/reglages';

const compter = (cases: string, c: string) => [...cases].filter((x) => x === c).length;

describe('le donjon au hasard, dehors (6.3)', () => {
  const styles: StyleDonjon[] = ['interieur', 'foret', 'haies', 'mixte'];
  for (const style of styles)
    it(`${style} : toutes les cases libres se rejoignent depuis l’entrée, et il y a une descente`, () => {
      for (let graine = 1; graine <= 12; graine++) {
        const g = genererDonjon(1, hasardAGraine(graine), 23, style);
        const d = g.cases.indexOf('D');
        expect(d).toBeGreaterThanOrEqual(0);
        const dist = distances(g, d % g.largeur, Math.floor(d / g.largeur));
        [...g.cases].forEach((c, i) => {
          if (!estMur(c as Case)) expect(dist[i], `${style} graine ${graine} case ${i}`).toBeGreaterThanOrEqual(0);
        });
        expect(compter(g.cases, 'S') + compter(g.cases, 'K')).toBe(1);
      }
    });

  it('chaque allure a son visage', () => {
    const h = (s: StyleDonjon) => genererDonjon(1, hasardAGraine(7), 23, s).cases;
    expect(h('interieur')).toBe(genererDonjon(1, hasardAGraine(7), 23).cases);
    expect(compter(h('interieur'), 'O')).toBe(0);
    const foret = h('foret');
    expect(compter(foret, '.')).toBe(0);
    expect(compter(foret, 'A')).toBeGreaterThan(20);
    const haies = h('haies');
    expect(compter(haies, 'H')).toBeGreaterThan(compter(haies, 'A'));
    expect(compter(haies, 'W')).toBe(0);
    const mixte = h('mixte');
    for (const c of ['.', '#', 'O', 'A']) expect(compter(mixte, c), c).toBeGreaterThan(0);
    // Dehors, l'escalier est une entrée de caverne.
    expect(foret.includes('K')).toBe(true);
    expect(foret.includes('S')).toBe(false);
  });

  it('une entrée, un coffre ou un piège posés dehors sont à ciel ouvert ; un couloir de pierre jamais', () => {
    const g = lireCsv('8,8,8,8,8\n8,12,2,0,1\n8,12,12,0,1\n8,8,8,8,1');
    expect(dehorsEn(g, 2, 1)).toBe(true);
    expect(dehorsEn(g, 3, 1)).toBe(false);
    expect(dehorsEn(g, 1, 1)).toBe(true);
  });
});

describe('la nage (6.3)', () => {
  const g = lireCsv('8,8,8,8,8,8,8\n8,12,11,11,12,9,8\n8,12,11,12,11,8,8\n8,8,8,8,8,8,8');
  it('traverse une ou plusieurs cases d’eau jusqu’à la rive d’en face', () => {
    const d = { ...nouveauDonjon(g, 'Lac', 'csv'), x: 1, y: 1, cap: 1 as const };
    expect(rivedEnFace(d)).toEqual({ x: 4, y: 1 });
    const x = traverser(d);
    expect([x.x, x.y]).toEqual([4, 1]);
    expect(caseEn(x, x.x, x.y)).toBe('O');
  });
  it('ne nage pas vers une rive où l’on ne peut pas prendre pied', () => {
    const d = { ...nouveauDonjon(g, 'Lac', 'csv'), x: 3, y: 2, cap: 1 as const };
    expect(rivedEnFace(d)).toBeUndefined();
    expect(traverser(d)).toBe(d);
  });
});

describe('les monstres du dehors (6.3)', () => {
  it('sous le ciel, ceux de la forêt ; dessous, ceux des souterrains', async () => {
    const b = await chargerBestiaire();
    const foret = new Set(habitats.terrains.foret);
    const souterrain = new Set(habitats.lieux.souterrain);
    let h = 0.321;
    const hasard = () => (h = (h * 9301 + 0.49297) % 1);
    for (let i = 0; i < 40; i++) {
      const dehors = rencontreDuDonjon(b, {}, [3, 3], hasard, true);
      const dedans = rencontreDuDonjon(b, {}, [3, 3], hasard, false);
      if (dehors) expect(foret.has(dehors.creature.nomFr ?? dehors.creature.nom), dehors.creature.nom).toBe(true);
      if (dedans) expect(souterrain.has(dedans.creature.nomFr ?? dedans.creature.nom), dedans.creature.nom).toBe(true);
    }
  });
});

describe('les fuites permises (6.3)', () => {
  const memoire = new Map<string, string>();
  beforeEach(() => {
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (k: string) => memoire.get(k) ?? null,
      setItem: (k: string, v: string) => memoire.set(k, v),
    };
    relireReglages();
  });
  afterEach(() => {
    delete (globalThis as { localStorage?: unknown }).localStorage;
    memoire.clear();
    relireReglages();
  });
  it('sans limite par défaut ; 1, 3 ou 5 se gardent ; une valeur inconnue est ignorée', () => {
    expect(lireReglages().donjonFuites).toBe(0);
    changerReglage('donjonFuites', 3);
    relireReglages();
    expect(reglages().donjonFuites).toBe(3);
    memoire.set('nfcquest.donjonFuites', '4');
    expect(lireReglages().donjonFuites).toBe(0);
  });
});
