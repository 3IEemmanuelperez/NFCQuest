import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { changerReglage, lireReglages, reglages, relireReglages, REGLAGES_DEFAUT } from '../src/domaine/reglages';
import { evenementSur, nouveauDonjon, grilleVide, poserCase, position } from '../src/domaine/donjon';

class Memoire {
  m = new Map<string, string>();
  getItem(k: string) {
    return this.m.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, v);
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
}

describe('les réglages', () => {
  let s: Memoire;
  beforeEach(() => {
    s = new Memoire();
    (globalThis as { localStorage?: unknown }).localStorage = s;
    relireReglages();
  });
  afterEach(() => {
    delete (globalThis as { localStorage?: unknown }).localStorage;
    relireReglages();
  });

  it('valent par défaut : fiches repliées, position affichée', () => {
    expect(lireReglages()).toEqual(REGLAGES_DEFAUT);
    expect(REGLAGES_DEFAUT.ficheRepliee).toBe(true);
  });

  it('gardent la couleur du Donjon, vert par défaut, et ignorent une valeur inconnue', () => {
    expect(lireReglages().donjonCouleur).toBe('vert');
    changerReglage('donjonCouleur', 'orange');
    expect(s.getItem('nfcquest.donjonCouleur')).toBe('orange');
    relireReglages();
    expect(reglages().donjonCouleur).toBe('orange');
    s.setItem('nfcquest.donjonCouleur', 'violet');
    expect(lireReglages().donjonCouleur).toBe('vert');
  });

  it('reprennent les anciennes clés (bruit des dés, journal replié)', () => {
    s.setItem('nfcquest.son', 'non');
    s.setItem('nfcquest.journal', 'ferme');
    expect(lireReglages()).toMatchObject({ son: false, journalOuvert: false });
  });

  it('se gardent et se relisent', () => {
    changerReglage('ficheRepliee', false);
    changerReglage('donjonRencontres', 'jamais');
    changerReglage('journalOuvert', false);
    expect(s.getItem('nfcquest.journal')).toBe('ferme');
    relireReglages();
    expect(reglages()).toMatchObject({ ficheRepliee: false, donjonRencontres: 'jamais' });
  });
});

describe('le Donjon et ses réglages', () => {
  const g = poserCase(grilleVide(12, 12), 1, 1, '.');
  const d = { ...nouveauDonjon({ ...grilleVide(12, 12), cases: poserCase({ ...grilleVide(12, 12), cases: g }, 1, 2, '.') }, 'Essai', 'dessin', {}), x: 1, y: 2, cap: 0 as const };

  it('affiche la position et la direction', () => {
    expect(position({ x: 3, y: 12, cap: 1 })).toBe('Pos 03/12 · Dir Est');
    expect(position(d)).toBe('Pos 01/02 · Dir Nord');
  });

  it('ne fait plus surgir de monstres si le réglage dit « Jamais »', () => {
    const loin = { ...d, pas: 50 };
    expect(evenementSur(loin, () => 0, 0)).toBeUndefined();
    expect(evenementSur(loin, () => 0, 1)).toEqual({ type: 'rencontre' });
  });
});
