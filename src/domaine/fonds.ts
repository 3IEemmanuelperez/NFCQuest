// 6.36 : les fonds d'écran. Une photo choisie derrière les écrans essentiels (la Quête, la Compagnie, le
// Bestiaire…), voilée pour que tout reste lisible. Gardée plus grande que l'écran, pour qu'elle puisse aller
// et venir doucement si on le veut (immobile par défaut).
import type { BaseQuete } from '../donnees/base';
import type { Onglet, OngletHaut } from '../ui/navigation';
import { depuisBase64, versBase64 } from './photos';

export type EcranFond = 'quete' | 'compagnie' | 'bestiaire' | 'questadex' | 'ciel' | 'atlas' | 'sorts' | 'combat' | 'regles' | 'des';
export const ECRANS_FOND: EcranFond[] = ['quete', 'compagnie', 'bestiaire', 'questadex', 'ciel', 'atlas', 'sorts', 'combat', 'regles', 'des'];

export interface FondEcran {
  id: EcranFond;
  type: string;
  donnees: ArrayBuffer;
  priseLe: string;
}
export interface FondSauvegarde extends Omit<FondEcran, 'donnees'> {
  base64: string;
}
export const fondVersSauvegarde = ({ donnees, ...f }: FondEcran): FondSauvegarde => ({ ...f, base64: versBase64(donnees) });
export const fondDepuisSauvegarde = ({ base64, ...f }: FondSauvegarde): FondEcran => ({ ...f, donnees: depuisBase64(base64) });

/** L'écran qu'on regarde : la Quête (et le mode grimoire, où tout tient côte à côte), un onglet du Grimoire, les Dés. */
export function ecranDuMoment(onglet: Onglet, haut: OngletHaut, grimoireOuvert: boolean): EcranFond {
  if (grimoireOuvert || onglet === 'quete') return 'quete';
  if (onglet === 'des') return 'des';
  return haut;
}

/** Le grand côté d'un fond : plus que la hauteur d'un iPhone en pixels réels (844 × 3). */
export const COTE_FOND = 2600;
/** La taille gardée : le grand côté ramené à COTE_FOND au plus, sans jamais agrandir. */
export function tailleFond(w: number, h: number, max = COTE_FOND): { w: number; h: number } {
  const r = Math.min(1, max / Math.max(w, h, 1));
  return { w: Math.max(1, Math.round(w * r)), h: Math.max(1, Math.round(h * r)) };
}

export const lireFond = (db: BaseQuete, id: EcranFond) => db.fonds.get(id);
export const listerFonds = (db: BaseQuete) => db.fonds.toArray();
export async function enregistrerFond(db: BaseQuete, id: EcranFond, image: { type: string; donnees: ArrayBuffer }, maintenant = new Date()) {
  await db.fonds.put({ id, ...image, priseLe: maintenant.toISOString() });
}
export const oublierFond = (db: BaseQuete, id: EcranFond) => db.fonds.delete(id);
