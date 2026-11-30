// Base locale IndexedDB (via Dexie). Chaque version du schéma est numérotée ;
// une nouvelle version = un nouveau bloc this.version(n) avec sa migration testée.
import Dexie, { type Table } from 'dexie';
import type { Entree, Journee, Quete } from '../domaine/types';

export interface Meta {
  cle: string;
  valeur: unknown;
}

export class BaseQuete extends Dexie {
  declare quetes: Table<Quete, string>;
  declare journees: Table<Journee, string>;
  declare entrees: Table<Entree, string>;
  declare meta: Table<Meta, string>;

  constructor(nom = 'nfcquest') {
    super(nom);
    this.version(1).stores({
      quetes: 'id, statut',
      journees: 'id, queteId, [queteId+numero]',
      entrees: 'id, queteId, journeeId, creeLe',
      meta: 'cle',
    });
  }
}

/** La base de l'app (les tests créent leurs propres bases). */
export const base = new BaseQuete();
