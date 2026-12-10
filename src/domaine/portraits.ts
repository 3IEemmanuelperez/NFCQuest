// Le portrait d'une créature : une photo carrée, prise quand et comme on le veut (la figurine sur la
// table, le croquis du carnet…). Un par créature, du SRD comme des univers du joueur. Il reste dans le
// téléphone ; la sauvegarde l'emporte en base64.
import type { BaseQuete } from '../donnees/base';
import { depuisBase64, versBase64 } from './photos';

/** Le côté du carré : net en vignette comme en grand, léger dans la sauvegarde. */
export const COTE_PORTRAIT = 720;

export interface Portrait {
  creatureId: string;
  type: string;
  donnees: ArrayBuffer;
  priseLe: string;
}

export interface PortraitSauvegarde extends Omit<Portrait, 'donnees'> {
  base64: string;
}

export function lirePortrait(db: BaseQuete, creatureId: string): Promise<Portrait | undefined> {
  return db.portraits.get(creatureId);
}

export async function enregistrerPortrait(
  db: BaseQuete,
  creatureId: string,
  image: { type: string; donnees: ArrayBuffer },
  maintenant = new Date(),
): Promise<Portrait> {
  const p: Portrait = { creatureId, type: image.type, donnees: image.donnees, priseLe: maintenant.toISOString() };
  await db.portraits.put(p);
  return p;
}

/** Les créatures qui ont une photo (leurs identifiants seulement, sans lire les images). */
export async function creaturesAvecPortrait(db: BaseQuete): Promise<Set<string>> {
  return new Set((await db.portraits.toCollection().primaryKeys()) as string[]);
}

export async function retirerPortrait(db: BaseQuete, creatureId: string): Promise<void> {
  await db.portraits.delete(creatureId);
}

export const portraitVersSauvegarde = ({ donnees, ...reste }: Portrait): PortraitSauvegarde => ({ ...reste, base64: versBase64(donnees) });
export const portraitDepuisSauvegarde = ({ base64, ...reste }: PortraitSauvegarde): Portrait => ({ ...reste, donnees: depuisBase64(base64) });

/**
 * Le carré gardé d'une photo : le plus grand carré centré, réduit à COTE_PORTRAIT au plus.
 * (sx, sy) : le coin haut-gauche dans la photo ; cote : son côté dans la photo ; sortie : le côté final.
 */
export function carreCentre(largeur: number, hauteur: number, max = COTE_PORTRAIT) {
  const cote = Math.min(largeur, hauteur);
  return { sx: Math.round((largeur - cote) / 2), sy: Math.round((hauteur - cote) / 2), cote, sortie: Math.min(cote, max) };
}
