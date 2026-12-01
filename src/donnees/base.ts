// Base locale IndexedDB (via Dexie). Chaque version du schéma est numérotée ;
// une nouvelle version = un nouveau bloc this.version(n) avec sa migration testée.
import Dexie, { type Table } from 'dexie';
import type { Lieu } from '../domaine/lieux';
import type { Pnj } from '../domaine/pnj';
import type { Combat, XpBonus } from '../domaine/combat';
import type { Entree, Journee, Quete } from '../domaine/types';
import { normaliserQuete } from './normaliser';

export interface Meta {
  cle: string;
  valeur: unknown;
}

export class BaseQuete extends Dexie {
  declare quetes: Table<Quete, string>;
  declare journees: Table<Journee, string>;
  declare entrees: Table<Entree, string>;
  declare meta: Table<Meta, string>;
  declare lieux: Table<Lieu, string>;
  declare pnjs: Table<Pnj, string>;
  declare combats: Table<Combat, string>;
  declare xpBonus: Table<XpBonus, string>;

  constructor(nom = 'nfcquest') {
    super(nom);
    this.version(1).stores({
      quetes: 'id, statut',
      journees: 'id, queteId, [queteId+numero]',
      entrees: 'id, queteId, journeeId, creeLe',
      meta: 'cle',
    });
    // V1 : chaque quête reçoit une saison et un climat ; les journées gagnent
    // une météo facultative (pas d'index nouveau, donc rien à déclarer).
    this.version(2)
      .stores({})
      .upgrade((tx) =>
        tx
          .table<Quete, string>('quetes')
          .toCollection()
          .modify((q) => {
            normaliserQuete(q);
          }),
      );
    // V1 (Lieu) : le carnet des lieux visités, commun à toutes les quêtes.
    this.version(3).stores({ lieux: 'id' });
    // V1 (Rencontre) : le carnet des PNJ, commun à toutes les quêtes.
    this.version(4).stores({ pnjs: 'id, lieuId' });
    // V1 (Combat) : le journal des combats et les XP bonus.
    this.version(5).stores({ combats: 'id, queteId, entreeId', xpBonus: 'id' });
  }
}

/** La base de l'app (les tests créent leurs propres bases). */
export const base = new BaseQuete();
