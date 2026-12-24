// 6.31 : les courtes vidéos (1 à 4 secondes ; 6.71 : jusqu'à 10), muettes. Elles animent le cadre d'une fiche : un portrait
// vivant. Leur première image est rangée comme la photo de la fiche (le Questadex et le Songe la voient).
// Chaque vidéo se joue une fois, en boucle simple, ou en boucle fondue : les dernières images se fondent
// dans les premières, et la couture disparaît (le tour des petits budgets d'antan).
import type { BaseQuete } from '../donnees/base';
import { depuisBase64, versBase64 } from './photos';
import { enregistrerImage, retirerImage, type Famille } from './images';

export type Boucle = 'non' | 'simple' | 'fondue';
export const BOUCLES: Boucle[] = ['non', 'simple', 'fondue'];

/** Les bornes : de 1 à 10 secondes (6.71, plus souple pour le banc de montage), 20 images par seconde, en carré. */
export const DUREE_MIN = 1;
export const DUREE_MAX = 10;
export const IMAGES_PAR_SECONDE = 20;
export const COTE_VIDEO = 360;
export const FONDU_DEFAUT = 0.5;
export const FONDU_MIN = 0.2;

export interface VideoFiche {
  /** `famille:cibleId`, comme la photo. */
  id: string;
  famille: Famille;
  cibleId: string;
  /** Les images, une par une, en JPEG. */
  images: ArrayBuffer[];
  fps: number;
  cote: number;
  boucle: Boucle;
  /** La durée du fondu de la boucle, en secondes. */
  fondu: number;
  priseLe: string;
}

export interface VideoSauvegarde extends Omit<VideoFiche, 'images'> {
  images64: string[];
}

export const videoVersSauvegarde = ({ images, ...reste }: VideoFiche): VideoSauvegarde => ({ ...reste, images64: images.map(versBase64) });
export const videoDepuisSauvegarde = ({ images64, ...reste }: VideoSauvegarde): VideoFiche => ({ ...reste, images: images64.map(depuisBase64) });

export const idVideo = (famille: Famille, cibleId: string) => `${famille}:${cibleId}`;

export const lireVideo = (db: BaseQuete, famille: Famille, cibleId: string) => db.videos.get(idVideo(famille, cibleId));

/** La durée la plus longue que peut prendre le fondu : la moitié de la vidéo. */
export const fonduMax = (images: number, fps: number) => Math.max(FONDU_MIN, Math.floor(images / 2) / fps);

/** Ranger une vidéo, et sa première image comme photo de la fiche. */
export async function enregistrerVideo(
  db: BaseQuete,
  famille: Famille,
  cibleId: string,
  v: { images: ArrayBuffer[]; fps: number; cote: number },
  maintenant = new Date(),
): Promise<VideoFiche> {
  if (!v.images.length) throw new Error('vidéo vide');
  await enregistrerImage(db, famille, cibleId, { type: 'image/jpeg', donnees: v.images[0]! }, maintenant);
  const video: VideoFiche = {
    id: idVideo(famille, cibleId),
    famille,
    cibleId,
    images: v.images,
    fps: v.fps,
    cote: v.cote,
    boucle: 'fondue',
    fondu: Math.min(FONDU_DEFAUT, fonduMax(v.images.length, v.fps)),
    priseLe: maintenant.toISOString(),
  };
  await db.videos.put(video);
  return video;
}

/** Les réglages d'une vidéo : sa boucle, son fondu. */
export async function reglerVideo(db: BaseQuete, famille: Famille, cibleId: string, r: { boucle?: Boucle; fondu?: number }) {
  const v = await lireVideo(db, famille, cibleId);
  if (!v) return;
  const fondu = r.fondu === undefined ? v.fondu : Math.max(FONDU_MIN, Math.min(fonduMax(v.images.length, v.fps), r.fondu));
  await db.videos.put({ ...v, ...(r.boucle ? { boucle: r.boucle } : {}), fondu });
}

/** Retirer la vidéo seule (une photo prend sa place). */
export const oublierVideo = (db: BaseQuete, famille: Famille, cibleId: string) => db.videos.delete(idVideo(famille, cibleId));

/** Retirer tout le média d'une fiche : la vidéo et sa photo. */
export async function retirerMedia(db: BaseQuete, famille: Famille, cibleId: string) {
  await oublierVideo(db, famille, cibleId);
  await retirerImage(db, famille, cibleId);
}

/** Les fiches d'une famille qui ont une vidéo. */
export async function avecVideo(db: BaseQuete, famille: Famille): Promise<Set<string>> {
  const ids = (await db.videos.where('famille').equals(famille).primaryKeys()) as string[];
  return new Set(ids.map((id) => id.slice(famille.length + 1)));
}

/**
 * L'image à montrer à l'instant `t` (secondes) : `a`, et par-dessus `b` avec l'opacité `w`.
 * - une fois : on s'arrête sur la dernière image ;
 * - en boucle simple : on recommence ;
 * - en boucle fondue : sur un tour de n − D images, les D premières mêlent la fin (qui s'efface) au
 *   début (qui paraît) ; la dernière image d'un tour enchaîne donc sans saut sur la première du suivant.
 */
export function imageAuTemps(t: number, n: number, fps: number, boucle: Boucle, fondu: number): { a: number; b?: number; w: number } {
  if (n <= 1) return { a: 0, w: 0 };
  const k = Math.max(0, Math.floor(t * fps));
  if (boucle === 'non') return { a: Math.min(n - 1, k), w: 0 };
  if (boucle === 'simple') return { a: k % n, w: 0 };
  const d = Math.max(1, Math.min(Math.floor(n / 2), Math.round(fondu * fps)));
  const c = n - d;
  const i = k % c;
  if (i >= d) return { a: i, w: 0 };
  // La fondue elle-même, à l'image près (plus douce à 30 ou 60 images par seconde, entre deux images).
  const u = ((t * fps) % c) / d;
  return { a: n - d + i, b: i, w: Math.max(0, Math.min(1, u)) };
}
