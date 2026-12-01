// Mise à niveau des données anciennes : utilisée par la migration de la base
// ET par l'import d'une sauvegarde faite avec une version précédente de l'app.
import { saisonReelle } from '../domaine/meteo';
import type { Quete } from '../domaine/types';

/** Quête de la V0 (schéma 1) : sans saison ni climat. */
export function normaliserQuete(q: Quete): Quete {
  if (!q.saison) q.saison = saisonReelle(new Date(q.debut));
  if (!q.climat) q.climat = 'tempere';
  return q;
}
