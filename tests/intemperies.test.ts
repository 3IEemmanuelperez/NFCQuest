// 6.5 : la météo des donjons à ciel ouvert.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { lireCsv, nouveauDonjon, type Cap } from '../src/domaine/donjon';
import { eauGelee, meteoDuDonjon, METEOS_DONJON, porteeDehors } from '../src/domaine/intemperies';
import { changerReglage, lireReglages, relireReglages } from '../src/domaine/reglages';
import { lignesVue, type Dalle } from '../src/ui/donjon';

describe('la météo du donjon (6.5)', () => {
  it('reprend la météo du jour quand elle se dessine et qu’elle est permise', () => {
    expect(meteoDuDonjon('pluie', METEOS_DONJON)).toBe('pluie');
    expect(meteoDuDonjon('neige', ['pluie'])).toBeUndefined();
    expect(meteoDuDonjon('clair', METEOS_DONJON)).toBeUndefined();
    expect(meteoDuDonjon('couvert', METEOS_DONJON)).toBeUndefined();
    expect(meteoDuDonjon(undefined, METEOS_DONJON)).toBeUndefined();
  });
  it('voile la vue : brouillard 2, neige 3, pluie et orage 4, sinon 5', () => {
    expect(porteeDehors('brouillard')).toBe(2);
    expect(porteeDehors('neige')).toBe(3);
    expect(porteeDehors('pluie')).toBe(4);
    expect(porteeDehors('orage')).toBe(4);
    expect(porteeDehors('vent')).toBe(5);
    expect(porteeDehors(undefined)).toBe(5);
    expect(eauGelee('neige')).toBe(true);
    expect(eauGelee('pluie')).toBe(false);
  });
});

describe('le réglage des météos (6.5)', () => {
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
  it('toutes cochées par défaut ; on en décoche, on peut toutes les décocher', () => {
    expect(lireReglages().donjonMeteos).toEqual(METEOS_DONJON);
    changerReglage('donjonMeteos', ['pluie', 'neige']);
    expect(lireReglages().donjonMeteos).toEqual(['pluie', 'neige']);
    changerReglage('donjonMeteos', []);
    expect(lireReglages().donjonMeteos).toEqual([]);
    memoire.set('nfcquest.donjonMeteos', 'neige,grêle');
    expect(lireReglages().donjonMeteos).toEqual(['neige']);
  });
});

describe('la neige et la glace dans la vue (6.5)', () => {
  const g = '8,8,8,8,8\n8,12,11,12,8\n8,12,12,12,8\n8,12,12,12,8\n8,12,5,12,8\n8,8,8,8,8';
  const vue = (meteo?: 'neige' | 'pluie') => {
    const D: Dalle[] = [];
    const L = lignesVue({ ...nouveauDonjon(lireCsv(g), 'essai', 'csv'), x: 2, y: 4, cap: 0 as Cap }, D, meteo);
    return { D, L };
  };
  it('sous la neige, le sol du dehors blanchit, avec ses aspérités turquoise', () => {
    const { D, L } = vue('neige');
    expect(D.filter((p) => p.sorte === 'neige').length).toBeGreaterThanOrEqual(3);
    expect(L.filter((l) => l[5] === 'asperite').length).toBeGreaterThanOrEqual(12);
  });
  it('sous la neige, l’eau gèle : de la glace fendue, plus de rides', () => {
    const { D, L } = vue('neige');
    expect(D.some((p) => p.sorte === 'glace')).toBe(true);
    expect(L.some((l) => l[5] === 'fissure')).toBe(true);
    expect(L.some((l) => l[5] === 'ride')).toBe(false);
  });
  it('sans neige, rien ne change : l’eau reste de l’eau, le sol reste nu', () => {
    for (const m of [undefined, 'pluie'] as const) {
      const { D, L } = vue(m);
      expect(D.some((p) => p.sorte === 'neige' || p.sorte === 'glace')).toBe(false);
      expect(L.some((l) => l[5] === 'ride')).toBe(true);
    }
  });
});

describe('les sons de la météo (6.6)', () => {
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
  it('activés par défaut, et l’on peut les couper', () => {
    expect(lireReglages().donjonMeteoSon).toBe(true);
    changerReglage('donjonMeteoSon', false);
    expect(memoire.get('nfcquest.donjonMeteoSon')).toBe('non');
    relireReglages();
    expect(lireReglages().donjonMeteoSon).toBe(false);
  });
  it('sans son possible (pas de Web Audio), l’ambiance ne casse rien', async () => {
    const { ambiance } = await import('../src/ui/intemperies');
    for (const m of METEOS_DONJON) {
      const eteindre = ambiance(m);
      expect(typeof eteindre).toBe('function');
      expect(() => eteindre()).not.toThrow();
    }
  });
});
