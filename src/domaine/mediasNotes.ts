// 6.38 : les photos et les vidéos des notes. Sous « Mes notes » d'une créature, d'un sort ou d'un objet,
// un petit album : ce que tu as vu, dessiné, filmé. Comme la note, il reste chez toi (dans la sauvegarde,
// jamais dans un univers qu'on partage).
import type { BaseQuete } from '../donnees/base';
import { idNote, type FamilleNote } from './notes';
import { depuisBase64, versBase64 } from './photos';
import { FONDU_DEFAUT, type Boucle, type VideoFiche } from './videos';
import type { Famille } from './images';

export interface MediaNote {
  id: string;
  /** La note qui le porte : « famille:cible ». */
  noteId: string;
  sorte: 'photo' | 'video';
  /** Une photo : son image (JPEG). */
  type?: string;
  donnees?: ArrayBuffer;
  /** Une vidéo : ses images (JPEG), comme les vidéos des fiches. */
  images?: ArrayBuffer[];
  fps?: number;
  cote?: number;
  boucle?: Boucle;
  fondu?: number;
  ajouteLe: string;
}

/** Un album, pas une photothèque. */
export const MEDIAS_PAR_NOTE = 24;
/** Le grand côté d'une photo d'album. */
export const COTE_PHOTO_NOTE = 1600;

export async function mediasDeLaNote(db: BaseQuete, famille: FamilleNote, cibleId: string): Promise<MediaNote[]> {
  const l = await db.mediasNotes.where('noteId').equals(idNote(famille, cibleId)).toArray();
  return l.sort((a, b) => a.ajouteLe.localeCompare(b.ajouteLe));
}

export async function ajouterPhotoNote(db: BaseQuete, famille: FamilleNote, cibleId: string, image: { type: string; donnees: ArrayBuffer }, maintenant = new Date()) {
  const m: MediaNote = { id: crypto.randomUUID(), noteId: idNote(famille, cibleId), sorte: 'photo', ...image, ajouteLe: maintenant.toISOString() };
  await db.mediasNotes.add(m);
  return m;
}

export async function ajouterVideoNote(db: BaseQuete, famille: FamilleNote, cibleId: string, v: { images: ArrayBuffer[]; fps: number; cote: number }, maintenant = new Date()) {
  const m: MediaNote = { id: crypto.randomUUID(), noteId: idNote(famille, cibleId), sorte: 'video', ...v, boucle: 'fondue', fondu: FONDU_DEFAUT, ajouteLe: maintenant.toISOString() };
  await db.mediasNotes.add(m);
  return m;
}

export const retirerMediaNote = (db: BaseQuete, id: string) => db.mediasNotes.delete(id);

/** Une vidéo d'album, telle que le lecteur des vidéos la comprend. */
export function commeVideo(m: MediaNote): VideoFiche {
  return {
    id: `note:${m.id}`,
    famille: 'moment' as Famille,
    cibleId: m.id,
    images: m.images ?? [],
    fps: m.fps ?? 20,
    cote: m.cote ?? 360,
    boucle: m.boucle ?? 'fondue',
    fondu: m.fondu ?? FONDU_DEFAUT,
    priseLe: m.ajouteLe,
  };
}

export interface MediaNoteSauvegarde extends Omit<MediaNote, 'donnees' | 'images'> {
  base64?: string;
  images64?: string[];
}
export const mediaNoteVersSauvegarde = ({ donnees, images, ...m }: MediaNote): MediaNoteSauvegarde => ({
  ...m,
  ...(donnees ? { base64: versBase64(donnees) } : {}),
  ...(images ? { images64: images.map(versBase64) } : {}),
});
export const mediaNoteDepuisSauvegarde = ({ base64, images64, ...m }: MediaNoteSauvegarde): MediaNote => ({
  ...m,
  ...(base64 ? { donnees: depuisBase64(base64) } : {}),
  ...(images64 ? { images: images64.map(depuisBase64) } : {}),
});
