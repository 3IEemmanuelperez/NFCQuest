// La photo du jour : prise (ou choisie) à l'Aube, ou au départ d'une sortie de nuit, elle orne la journée
// d'un bandeau paysage. Une par journée, facultative. Elle reste dans le téléphone ; la sauvegarde
// l'emporte, réduite, encodée en base64.
import type { BaseQuete } from '../donnees/base';
import type { ImagePrete } from './cartes';
import { lireEtat } from './jeu';
import type { Id } from './types';

/** Le côté le plus long d'une photo du jour : assez pour un bandeau net, assez léger pour la sauvegarde. */
export const COTE_PHOTO = 1600;

/** Le point de la photo gardé au centre du bandeau, en fractions (0,5 ; 0,5 = le milieu). */
export interface Cadrage {
  x: number;
  y: number;
}

export interface PhotoJour {
  journeeId: Id;
  type: string;
  donnees: ArrayBuffer;
  largeur: number;
  hauteur: number;
  cadrage: Cadrage;
  priseLe: string;
}

/** La forme d'une photo dans le fichier de sauvegarde (JSON) : l'image en base64. */
export interface PhotoSauvegardee extends Omit<PhotoJour, 'donnees'> {
  base64: string;
}

const borner = (v: number) => Math.min(1, Math.max(0, v));

export function lirePhoto(db: BaseQuete, journeeId: Id): Promise<PhotoJour | undefined> {
  return db.photos.get(journeeId);
}

/** Une nouvelle photo pour la journée (remplace l'ancienne) ; cadrée au milieu. */
export async function enregistrerPhoto(db: BaseQuete, journeeId: Id, image: ImagePrete, maintenant = new Date()): Promise<PhotoJour> {
  const photo: PhotoJour = {
    journeeId,
    type: image.type,
    donnees: image.donnees,
    largeur: image.largeur,
    hauteur: image.hauteur,
    cadrage: { x: 0.5, y: 0.5 },
    priseLe: maintenant.toISOString(),
  };
  await db.photos.put(photo);
  return photo;
}

export async function cadrerPhoto(db: BaseQuete, journeeId: Id, cadrage: Cadrage): Promise<void> {
  await db.photos.update(journeeId, { cadrage: { x: borner(cadrage.x), y: borner(cadrage.y) } });
}

export async function retirerPhoto(db: BaseQuete, journeeId: Id): Promise<void> {
  await db.photos.delete(journeeId);
}

/** La journée de la veille (pour « Précédemment… »). */
export async function journeeDeLaVeille(db: BaseQuete): Promise<Id | undefined> {
  const { quete } = await lireEtat(db);
  if (!quete || quete.jourCourant < 2) return undefined;
  const veille = await db.journees.where('[queteId+numero]').equals([quete.id, quete.jourCourant - 1]).first();
  return veille?.id;
}

// ---------------------------------------------------------------- base64, pour la sauvegarde

export function versBase64(donnees: ArrayBuffer): string {
  const octets = new Uint8Array(donnees);
  let binaire = '';
  for (let i = 0; i < octets.length; i += 0x8000) {
    binaire += String.fromCharCode(...octets.subarray(i, i + 0x8000));
  }
  return btoa(binaire);
}

export function depuisBase64(texte: string): ArrayBuffer {
  const binaire = atob(texte);
  const octets = new Uint8Array(binaire.length);
  for (let i = 0; i < binaire.length; i++) octets[i] = binaire.charCodeAt(i);
  return octets.buffer;
}

export function photoVersSauvegarde({ donnees, ...reste }: PhotoJour): PhotoSauvegardee {
  return { ...reste, base64: versBase64(donnees) };
}

export function photoDepuisSauvegarde({ base64, ...reste }: PhotoSauvegardee): PhotoJour {
  return { ...reste, donnees: depuisBase64(base64) };
}
