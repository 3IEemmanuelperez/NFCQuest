// 6.4 : la description d'une créature du joueur.
import { describe, expect, it } from 'vitest';
import { fabriquerCreature, lireFichierUnivers, nouvelleSaisie, normaliserSaisie, saisieDepuisCreature } from '../src/domaine/univers';

describe('la description des créatures (6.4)', () => {
  it('passe de la saisie à la fiche, sans les blancs autour', () => {
    const s = { ...nouvelleSaisie('u-x'), nom: 'Le Cavalier', description: '  Il galope.\n\nIl cherche sa tête.  ' };
    expect(fabriquerCreature('c', s).description).toBe('Il galope.\n\nIl cherche sa tête.');
  });
  it('est absente de la fiche quand elle est vide', () => {
    expect(fabriquerCreature('c', { ...nouvelleSaisie('u-x'), nom: 'A', description: '   ' }).description).toBeUndefined();
    expect(fabriquerCreature('c', { ...nouvelleSaisie('u-x'), nom: 'A' }).description).toBeUndefined();
  });
  it('voyage avec l’univers et se garde quand on part d’une créature existante', () => {
    const f = lireFichierUnivers(
      JSON.stringify({
        format: 'nfcquest-univers',
        version: 1,
        univers: { id: 'u-x', nom: 'X', couleur: '#c0563f', creeLe: '2026-12-21' },
        creatures: [{ id: 'c1', saisie: { ...nouvelleSaisie('u-x'), nom: 'B', description: 'Une ombre.' } }],
      }),
    );
    const s = normaliserSaisie('u-x', f.creatures[0]!.saisie);
    expect(s.description).toBe('Une ombre.');
    expect(saisieDepuisCreature(fabriquerCreature('c1', s), 'u-y').description).toBe('Une ombre.');
  });
});
