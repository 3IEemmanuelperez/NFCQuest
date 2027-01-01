// 6.61 : la carte d'une Nature, dans l'Atlas : son image est dessinée par l'appli (le relief ombré, les neiges,
// les courbes de niveau), à l'échelle (20 m par case), un cadre par étage ; le héros et le zeppelin s'y posent
// par-dessus, à leur place.
import type { BaseQuete } from '../donnees/base';
import { ajouterCarte, carteDuDonjon, remplacerImage, type ImagePrete, type Position } from './cartes';
import { enregistrerDonjon, type Donjon } from './donjon';
import { lignesDe, METRES_PAR_CASE, type Nature } from './nature';
import type { Id } from './types';
import { SRD } from './univers';

/** Où tombe un point de la Nature (en cases, centres à + 0,5) sur sa carte, en fractions. */
export const versCarteNature = (nat: Pick<Nature, 'n' | 'nh'>, x: number, y: number): Position => ({ x: x / nat.n, y: y / lignesDe(nat) });

/** La largeur réelle du pays, en kilomètres. */
export const largeurKmNature = (nat: Pick<Nature, 'n'>) => (nat.n * METRES_PAR_CASE) / 1000;

/** Les dimensions de l'image : environ 9 pixels par case (une carte nette), au plus 2 600 de côté. */
export function dimensionsCarteNature(nat: Pick<Nature, 'n' | 'nh'>): { largeur: number; hauteur: number } {
  const k = Math.min(9.5, 2600 / Math.max(nat.n, lignesDe(nat)));
  return { largeur: Math.round(nat.n * k), hauteur: Math.round(lignesDe(nat) * k) };
}

/** La carte de cette Nature dans l'Atlas : la sienne (son image redessinée si elle s'est perdue), ou une nouvelle. */
export async function assurerCarteNature(
  db: BaseQuete,
  d: Donjon,
  dessiner: (nat: Nature, nom: string) => Promise<ImagePrete & { vignette?: string }>,
): Promise<{ d: Donjon; carteId: Id }> {
  d = (await db.donjons.get(d.id)) ?? d;
  const nat = d.nature;
  if (!nat) throw new Error('Pas de nature');
  if (nat.carteId && (await db.cartes.get(nat.carteId))) {
    if (!(await db.imagesCartes.get(nat.carteId))) {
      const image = await dessiner(nat, d.nom);
      await remplacerImage(db, nat.carteId, image, image.vignette);
    }
    return { d, carteId: nat.carteId };
  }
  // 6.126.1 : une seule carte par donjon : celle qui existe déjà (même si le donjon l'a oubliée), sinon une nouvelle.
  const deja = await carteDuDonjon(db, 'nature', d.id);
  if (deja) {
    if (!(await db.imagesCartes.get(deja.id))) {
      const image = await dessiner(nat, d.nom);
      await remplacerImage(db, deja.id, image, image.vignette);
    }
    const nd: Donjon = { ...d, nature: { ...nat, carteId: deja.id } };
    await enregistrerDonjon(db, nd);
    return { d: nd, carteId: deja.id };
  }
  const image = await dessiner(nat, d.nom);
  const carte = await ajouterCarte(db, d.nom, d.universId ?? SRD.id, image, new Date(), { famille: 'region', ...(image.vignette ? { vignette: image.vignette } : {}) });
  await db.cartes.update(carte.id, { echelleKm: largeurKmNature(nat), nature: d.id });
  const nd: Donjon = { ...d, nature: { ...nat, carteId: carte.id } };
  await enregistrerDonjon(db, nd);
  return { d: nd, carteId: carte.id };
}
