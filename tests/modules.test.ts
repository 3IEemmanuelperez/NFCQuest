// 6.67 : l'interface épurée, complète ou à la carte.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { basculerModule, CACHES_EPUREE, cachesAuPremierLancement, modeInterface, MODULES, normaliserCaches } from '../src/domaine/modules';
import { changerReglage, lireReglages, reglageEnregistre, relireReglages } from '../src/domaine/reglages';

describe('6.67 · interface épurée ou complète', () => {
  beforeEach(() => {
    const m = new Map<string, string>();
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
      removeItem: (k: string) => void m.delete(k),
    };
    relireReglages();
  });
  afterEach(() => {
    delete (globalThis as { localStorage?: unknown }).localStorage;
    relireReglages();
  });

  it('l’épurée garde le journal, les dés, la Compagnie, le Bestiaire, les Règles, les Lieux et l’Atlas', () => {
    expect(CACHES_EPUREE).not.toContain('lieux');
    expect(CACHES_EPUREE).not.toContain('atlas');
    for (const m of CACHES_EPUREE) expect(MODULES).toContain(m);
  });

  it('les trois modes', () => {
    expect(modeInterface([])).toBe('complete');
    expect(modeInterface([...CACHES_EPUREE].reverse())).toBe('epuree');
    expect(modeInterface(['sorts'])).toBe('carte');
    expect(modeInterface(basculerModule(CACHES_EPUREE, 'sorts'))).toBe('carte');
  });

  it('basculer un module, sans doublon et dans l’ordre', () => {
    expect(basculerModule(['sorts'], 'atlas')).toEqual(['atlas', 'sorts']);
    expect(basculerModule(['atlas', 'sorts'], 'atlas')).toEqual(['sorts']);
    expect(normaliserCaches(['sorts', 'sorts', 'inconnu', 'aventures'])).toEqual(['aventures', 'sorts']);
  });

  it('premier lancement : épurée pour un nouveau venu, complète si l’app a déjà des quêtes', () => {
    expect(cachesAuPremierLancement(0)).toEqual(CACHES_EPUREE);
    expect(cachesAuPremierLancement(3)).toEqual([]);
  });

  it('le réglage se garde, même vide (l’interface complète choisie)', () => {
    expect(reglageEnregistre('modulesCaches')).toBe(false);
    expect(lireReglages().modulesCaches).toEqual([]);
    changerReglage('modulesCaches', [...CACHES_EPUREE]);
    expect(lireReglages().modulesCaches).toEqual(CACHES_EPUREE);
    changerReglage('modulesCaches', []);
    expect(reglageEnregistre('modulesCaches')).toBe(true);
    expect(lireReglages().modulesCaches).toEqual([]);
  });
});
