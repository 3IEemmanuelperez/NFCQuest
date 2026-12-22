// 6.17 : l'accueil du premier lancement, vu une fois, à revoir sur demande.
import { beforeEach, describe, expect, it } from 'vitest';
import { bienvenueAVoir, bienvenueVue } from '../src/ui/bienvenue';
import { fr } from '../src/i18n/fr';
import { en } from '../src/i18n/en';
import { es } from '../src/i18n/es';

const memoire = new Map<string, string>();
beforeEach(() => {
  memoire.clear();
  (globalThis as any).localStorage = {
    getItem: (k: string) => memoire.get(k) ?? null,
    setItem: (k: string, v: string) => void memoire.set(k, v),
    removeItem: (k: string) => void memoire.delete(k),
  };
});

describe('accueil (6.17)', () => {
  it('se montre une seule fois', () => {
    expect(bienvenueAVoir()).toBe(true);
    bienvenueVue();
    expect(bienvenueAVoir()).toBe(false);
  });
  it('a ses cinq écrans dans les trois langues', () => {
    for (const d of [fr, en, es] as Record<string, string>[]) {
      expect(d['bienvenue.1.phrase']).toBeTruthy();
      for (const n of [2, 3, 4, 5]) {
        expect(d[`bienvenue.${n}.phrase`]).toBeTruthy();
        expect(d[`bienvenue.${n}.texte`]).toBeTruthy();
      }
    }
  });
});
