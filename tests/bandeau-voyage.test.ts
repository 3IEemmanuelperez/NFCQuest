// 6.126.2 : le bandeau de l'accueil suit le vrai voyage où l'on est, puis revient à la quête quand on le termine.
import { beforeEach, describe, expect, it } from 'vitest';
import { marquerVoyageCourant, oublierVoyageCourant, ouDansLeVoyage, voyageCourantId } from '../src/ui/voyageCourant';
import type { Donjon } from '../src/domaine/donjon';

const memoire = new Map<string, string>();
beforeEach(() => {
  memoire.clear();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => memoire.get(k) ?? null,
    setItem: (k: string, v: string) => void memoire.set(k, v),
    removeItem: (k: string) => void memoire.delete(k),
  };
});
const dj = (nature?: object, mer?: object) => ({ id: 'v1', voyage: { vehicule: 'x', terrain: 'espace', duree: 0, depart: '' }, ...(nature ? { nature } : {}), ...(mer ? { mer } : {}) }) as unknown as Donjon;

describe('6.126.2 · le bandeau et le vrai voyage', () => {
  it('le voyage courant : marqué en y entrant, oublié en le terminant (pas un autre)', () => {
    marquerVoyageCourant('v1');
    oublierVoyageCourant('v2');
    expect(voyageCourantId()).toBe('v1');
    oublierVoyageCourant('v1');
    expect(voyageCourantId()).toBeUndefined();
  });
  it("où l'on est : l'espace, au-dessus d'une planète, à pied dessus, la route, la mer, les airs, à pied", () => {
    expect(ouDansLeVoyage(dj({ espace: { actif: true } }))).toBe('espace');
    expect(ouDansLeVoyage(dj({ espace: {}, planete: { nom: 'P' }, aBord: true }))).toBe('planeteBord');
    expect(ouDansLeVoyage(dj({ planete: { nom: 'P' } }))).toBe('planetePied');
    expect(ouDansLeVoyage(dj({ auVolant: { perso: 'x' } }))).toBe('route');
    expect(ouDansLeVoyage(dj(undefined, { nav: {} }))).toBe('mer');
    expect(ouDansLeVoyage(dj({ aBord: true }))).toBe('air');
    expect(ouDansLeVoyage(dj({}))).toBe('pied');
  });
});
