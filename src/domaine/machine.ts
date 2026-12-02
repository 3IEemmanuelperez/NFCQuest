// Machine à états (voir « Spécification technique → Machine à états »).
// Fonction pure : elle dit QUOI faire, le service de jeu le fait.
import type { BadgeId } from '../badges';
import type { Mode } from './types';

/** E0 : aucune quête · E1 : quête en cours, journée fermée · E2 : journée ouverte. */
export type EtatGlobal = 'E0' | 'E1' | 'E2';

export type Action =
  | { type: 'declarer-quete' } // Aube en E0
  | { type: 'ouvrir-journee' } // Aube en E1
  | { type: 'choisir-matin' } // Aube en E1 quand d'autres quêtes sont en pause (décidé par le service)
  | { type: 'afficher-etat' } // Aube en E2
  | { type: 'aucune-quete' } // Crépuscule en E0
  | { type: 'proposer-cloture' } // Crépuscule en E1
  | { type: 'fermer-journee' } // Crépuscule en E2
  | { type: 'memoire' } // Mémoire, partout
  | { type: 'bestiaire' } // Bestiaire, partout : consultation, rien n'est noté
  | { type: 'jalon'; badge: BadgeId; mode?: Mode } // badge de fait en E2
  | { type: 'proposer-quete'; badge: BadgeId; horsQuete: boolean } // badge de fait en E0
  | { type: 'proposer-journee'; badge: BadgeId }; // badge de fait en E1

/** Route et Lieu changent le mode de la journée. */
const CHANGEMENT_DE_MODE: Partial<Record<BadgeId, Mode>> = {
  route: 'en-route',
  lieu: 'sur-place',
};

export function decider(etat: EtatGlobal, badge: BadgeId): Action {
  switch (badge) {
    case 'aube':
      return etat === 'E0'
        ? { type: 'declarer-quete' }
        : etat === 'E1'
          ? { type: 'ouvrir-journee' }
          : { type: 'afficher-etat' };

    case 'crepuscule':
      return etat === 'E0'
        ? { type: 'aucune-quete' }
        : etat === 'E1'
          ? { type: 'proposer-cloture' }
          : { type: 'fermer-journee' };

    case 'memoire':
      return { type: 'memoire' };

    case 'bestiaire':
      return { type: 'bestiaire' };

    default: {
      // Route, Lieu, Rencontre, Combat, Trouvaille, Fil
      if (etat === 'E0') {
        // Route et Lieu n'ont pas de sens hors quête ; les faits peuvent se noter quand même.
        return { type: 'proposer-quete', badge, horsQuete: !(badge in CHANGEMENT_DE_MODE) };
      }
      if (etat === 'E1') return { type: 'proposer-journee', badge };
      const mode = CHANGEMENT_DE_MODE[badge];
      return mode ? { type: 'jalon', badge, mode } : { type: 'jalon', badge };
    }
  }
}
