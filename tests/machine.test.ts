// Chaque case du tableau « Machine à états » de la spécification.
import { describe, expect, it } from 'vitest';
import type { BadgeId } from '../src/badges';
import { decider } from '../src/domaine/machine';

const FAITS: BadgeId[] = ['rencontre', 'combat', 'trouvaille', 'fil'];

describe('Aube', () => {
  it('E0 : déclarer la quête', () => expect(decider('E0', 'aube')).toEqual({ type: 'declarer-quete' }));
  it('E1 : ouvrir le jour suivant', () => expect(decider('E1', 'aube')).toEqual({ type: 'ouvrir-journee' }));
  it('E2 : afficher l’état', () => expect(decider('E2', 'aube')).toEqual({ type: 'afficher-etat' }));
});

describe('Crépuscule', () => {
  it('E0 : aucune quête', () => expect(decider('E0', 'crepuscule')).toEqual({ type: 'aucune-quete' }));
  it('E1 : proposer de clore', () =>
    expect(decider('E1', 'crepuscule')).toEqual({ type: 'proposer-cloture' }));
  it('E2 : fermer la journée', () =>
    expect(decider('E2', 'crepuscule')).toEqual({ type: 'fermer-journee' }));
});

describe('Mémoire', () => {
  for (const etat of ['E0', 'E1', 'E2'] as const) {
    it(`${etat} : où en suis-je ?`, () => expect(decider(etat, 'memoire')).toEqual({ type: 'memoire' }));
  }
});

describe('Route et Lieu', () => {
  it('E0 : proposer une quête, sans note hors quête', () => {
    expect(decider('E0', 'route')).toEqual({ type: 'proposer-quete', badge: 'route', horsQuete: false });
    expect(decider('E0', 'lieu')).toEqual({ type: 'proposer-quete', badge: 'lieu', horsQuete: false });
  });
  it('E1 : proposer d’ouvrir la journée', () => {
    expect(decider('E1', 'route')).toEqual({ type: 'proposer-journee', badge: 'route' });
    expect(decider('E1', 'lieu')).toEqual({ type: 'proposer-journee', badge: 'lieu' });
  });
  it('Bestiaire : consultation partout', () => {
    for (const e of ['E0', 'E1', 'E2'] as const) expect(decider(e, 'bestiaire')).toEqual({ type: 'bestiaire' });
  });
  it('E2 : jalon et changement de mode', () => {
    expect(decider('E2', 'route')).toEqual({ type: 'jalon', badge: 'route', mode: 'en-route' });
    expect(decider('E2', 'lieu')).toEqual({ type: 'jalon', badge: 'lieu', mode: 'sur-place' });
  });
});

describe('Rencontre, Combat, Trouvaille, Fil', () => {
  for (const b of FAITS) {
    it(`${b} : E0 quête ou hors quête, E1 journée, E2 jalon`, () => {
      expect(decider('E0', b)).toEqual({ type: 'proposer-quete', badge: b, horsQuete: true });
      expect(decider('E1', b)).toEqual({ type: 'proposer-journee', badge: b });
      expect(decider('E2', b)).toEqual({ type: 'jalon', badge: b });
    });
  }
});
