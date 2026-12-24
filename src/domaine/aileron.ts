// 6.62 : l'aileron du haut du zeppelin, à ses couleurs : une image par côté (bâbord, tribord), recadrée en
// rectangle (16:10) et gardée dans le téléphone. Un clin d'œil de rôliste : le blason de la Compagnie,
// une carte, un portrait…
import type { BaseQuete } from '../donnees/base';

export type CoteAileron = 'babord' | 'tribord';
export const COTES_AILERON: CoteAileron[] = ['babord', 'tribord'];
/** Le rectangle peint sur l'aileron : 16 de large pour 10 de haut. */
export const PROPORTION_AILERON = 1.6;

const cle = (c: CoteAileron) => `zepAileron.${c}`;

/** L'image d'un côté (une data URL JPEG), s'il y en a une. */
export async function lireAileron(db: BaseQuete, c: CoteAileron): Promise<string | undefined> {
  const v = (await db.meta.get(cle(c)))?.valeur;
  return typeof v === 'string' && v.startsWith('data:image/') ? v : undefined;
}

/** Garder (ou retirer, sans image) l'image d'un côté. */
export async function ecrireAileron(db: BaseQuete, c: CoteAileron, image: string | undefined): Promise<void> {
  if (image) await db.meta.put({ cle: cle(c), valeur: image });
  else await db.meta.delete(cle(c));
}

/** Le recadrage : le plus grand rectangle 16:10 au centre de l'image (largeur, hauteur → découpe source). */
export function recadrage(largeur: number, hauteur: number, proportion = PROPORTION_AILERON): { x: number; y: number; w: number; h: number } {
  if (largeur / hauteur > proportion) {
    const w = hauteur * proportion;
    return { x: (largeur - w) / 2, y: 0, w, h: hauteur };
  }
  const h = largeur / proportion;
  return { x: 0, y: (hauteur - h) / 2, w: largeur, h };
}
