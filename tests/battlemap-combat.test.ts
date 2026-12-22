import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { campDuPion, tailleDuPion } from '../src/ui/battlemapCombat';
import { choisirBattlemapCombat } from '../src/ui/melee';

describe('6.21 · la battlemap du combat', () => {
  it('donne aux pions la taille de la créature (Moyen par défaut)', () => {
    expect(tailleDuPion('G')).toBe('G');
    expect(tailleDuPion('M ou P')).toBe('M');
    expect(tailleDuPion('Gig')).toBe('Gig');
    expect(tailleDuPion(undefined)).toBe('M');
    expect(tailleDuPion('Huge')).toBe('M');
  });

  it('range les combattants par camp : Compagnie, alliés, ennemis', () => {
    expect(campDuPion({ sorte: 'heros' })).toBe('heros');
    expect(campDuPion({ sorte: 'creature' })).toBe('ennemi');
    expect(campDuPion({ sorte: 'creature', camp: 'nous' })).toBe('allie');
    expect(campDuPion({ sorte: 'heros', camp: 'eux' })).toBe('ennemi');
  });

  it('retient la battlemap choisie, puis l’oublie', () => {
    const m = new Map<string, string>();
    (globalThis as any).localStorage = {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
      removeItem: (k: string) => void m.delete(k),
    };
    choisirBattlemapCombat('c1');
    expect(localStorage.getItem('nfcquest.battlemapCombat')).toBe('c1');
    choisirBattlemapCombat(undefined);
    expect(localStorage.getItem('nfcquest.battlemapCombat')).toBeNull();
    delete (globalThis as any).localStorage;
  });
});
