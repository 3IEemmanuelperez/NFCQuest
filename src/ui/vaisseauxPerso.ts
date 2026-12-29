// 6.99 : ses propres vaisseaux, aux commandes. Les vaisseaux du Garage qui ont un modèle 3D importé se prennent au
// terrain d'envol comme l'USS Questerprise : on les pilote en vol, puis dans l'espace, à leur taille, et l'on monte
// dans leur intérieur importé s'ils en ont un. Ce module les garde sous la main (le moteur les lit à chaque image).
import type { BaseQuete } from '../donnees/base';
import { listerVehicules } from '../domaine/vehicules';
import { deplier, METRES_PAR_UNITE, plusLongCote, versNef, type Interieur3D } from '../domaine/modele3d';

export interface VaisseauPerso {
  id: string;
  nom: string;
  /** Ses faces, au format de la Nef (une unité vaut 1,25 m). */
  faces: Float32Array;
  /** Son plus long côté, en mètres. */
  longueur: number;
  interieur?: Interieur3D;
  /** 6.112 : les voiles d'un navire (le code de chaque triangle : déployée, serrée), pour les hisser à la barre. */
  voiles?: Int16Array;
  /** 6.102 : un vaisseau autonome, qu'on croise dans l'espace. */
  autonome?: boolean;
  /** 6.106 : sa famille (spatial, avion). */
  famille?: string;
  /** 6.107 : la propulsion d'un avion (ses bruits). */
  propulsion?: 'helice' | 'reaction' | 'supersonique';
}

/** La longueur de l'USS Questerprise (m) : les caméras sont réglées pour lui. */
export const LONGUEUR_QUESTERPRISE = 94.3;

const cache = new Map<string, VaisseauPerso>();

/** Les vaisseaux à soi qu'on peut piloter : ceux du Garage, de la famille spatiale, avec un modèle 3D. 6.106 : le
 * duel aérien y ajoute les avions. */
export async function chargerVaisseauxPerso(db: BaseQuete, familles: string[] = ['spatial']): Promise<VaisseauPerso[]> {
  const liste: VaisseauPerso[] = [];
  cache.clear();
  // 6.108 : le cache garde tous ceux du Garage qui ont un modèle 3D (on en change en route) ; la liste rendue, ceux
  // des familles demandées. 6.109 : toutes les familles (dirigeables, navires, véhicules terrestres aussi).
  for (const v of await listerVehicules(db)) {
    if (v.integre || !v.modele3d) continue;
    const t = deplier(v.modele3d);
    const p: VaisseauPerso = { id: v.id, nom: v.nom, famille: v.famille, faces: versNef(t), longueur: plusLongCote(t) * METRES_PAR_UNITE, ...(t.voile ? { voiles: t.voile } : {}), ...(v.interieur3d ? { interieur: v.interieur3d } : {}), ...(v.autonome ? { autonome: true } : {}), ...(v.propulsion ? { propulsion: v.propulsion } : {}) };
    cache.set(v.id, p);
    if (familles.includes(v.famille)) liste.push(p);
  }
  return liste;
}

/** 6.102 : les vaisseaux autonomes déjà chargés. */
export const vaisseauxAutonomes = (): VaisseauPerso[] => [...cache.values()].filter((v) => v.autonome && v.famille === 'spatial');

/** Un vaisseau à soi déjà chargé (ou rien). */
export const vaisseauPerso = (id: string | undefined): VaisseauPerso | undefined => (id ? cache.get(id) : undefined);

/** Pour les caméras : combien il est plus grand (ou plus petit) que l'USS Questerprise. */
export function echelleCamera(id: string | undefined): number {
  const p = vaisseauPerso(id);
  return p ? Math.max(0.15, Math.min(8, p.longueur / LONGUEUR_QUESTERPRISE)) : 1;
}
