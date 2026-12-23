import { describe, expect, it } from 'vitest';
import { aDesIntitules, caracCourt, caracLong, competenceDe, nettoyerIntitules } from '../src/domaine/intitules';
import { NOMS_CARACS, NOMS_CARACS_LONGS } from '../src/domaine/bestiaire';
import { nomCompetence } from '../src/domaine/heros';
import { fabriquerCreature, nouvelleSaisie } from '../src/domaine/univers';

describe('6.39 · les intitulés des fiches', () => {
  it('sans intitulés, les noms habituels', () => {
    expect(caracCourt('for')).toBe(NOMS_CARACS.for);
    expect(caracLong('sag')).toBe(NOMS_CARACS_LONGS.sag);
    expect(competenceDe('Discrétion')).toBe(nomCompetence('Discrétion'));
    expect(aDesIntitules(undefined)).toBe(false);
  });
  it('les noms renommés remplacent les habituels, un vide garde l’habituel', () => {
    const i = { caracs: { for: { court: 'MUS', long: 'Muscle' }, dex: { court: ' ', long: '' } }, competences: { Discrétion: 'Ombre' } };
    expect(caracCourt('for', i)).toBe('MUS');
    expect(caracLong('for', i)).toBe('Muscle');
    expect(caracCourt('dex', i)).toBe(NOMS_CARACS.dex);
    expect(competenceDe('Discrétion', i)).toBe('Ombre');
    expect(competenceDe('Arcanes', i)).toBe(nomCompetence('Arcanes'));
  });
  it('se nettoient : trois lettres au plus, rien s’il ne reste rien', () => {
    expect(nettoyerIntitules({ caracs: { for: { court: 'MUSCLE ' } } })).toEqual({ caracs: { for: { court: 'MUS' } } });
    expect(nettoyerIntitules({ caracs: { for: { court: ' ', long: '' } }, competences: { Nature: ' ' } })).toBeUndefined();
    expect(nettoyerIntitules({ competences: { Inconnue: 'x', Survie: 'Pistage' } })).toEqual({ competences: { Survie: 'Pistage' } });
  });
  it('une créature créée garde ses intitulés et écrit ses compétences sous leur nouveau nom', () => {
    const s = { ...nouvelleSaisie('u1'), nom: 'Rôdeur', competences: [{ nom: 'Discrétion', bonus: 5 }], intitules: { competences: { Discrétion: 'Ombre' }, caracs: { dex: { court: 'AGI' } } } };
    const c = fabriquerCreature('c1', s);
    expect(c.competences).toBe('Ombre +5');
    expect(c.intitules?.caracs?.dex?.court).toBe('AGI');
    // Les calculs ne changent pas.
    expect(c.carac.dex.mod).toBe(0);
  });
});
