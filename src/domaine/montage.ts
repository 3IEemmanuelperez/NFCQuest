// 6.32 : le banc de montage. Un montage enchaîne des plans : des photos, chacune dans un tableau du
// Songe et pour quelques secondes, et des courtes vidéos, chacune jouée un certain nombre de tours.
// On les range, on les réordonne, on les rejoue en plein écran. C'est privé : rien ne sort du téléphone
// (sauf dans la sauvegarde).
import type { BaseQuete } from '../donnees/base';
import type { Famille } from './images';
import type { Tableau } from './songe';
import type { VideoFiche } from './videos';

export interface PlanMontage {
  id: string;
  famille: Famille;
  cibleId: string;
  nom: string;
  sorte: 'photo' | 'video';
  /** Une photo : son tableau du Songe, et combien de secondes. */
  tableau: Tableau;
  duree: number;
  /** Une vidéo : combien de fois elle boucle. */
  fois: number;
}

export interface Montage {
  id: string;
  nom: string;
  plans: PlanMontage[];
  /** Le nom de chaque plan, discret, en bas. */
  legendes: boolean;
  /** À la fin, on recommence. */
  boucle: boolean;
  creeLe: string;
}

export const DUREE_PHOTO = 5;
export const DUREES_PHOTO = { min: 2, max: 30 };
export const FOIS = { min: 1, max: 20 };

export function nouveauMontage(nom: string, maintenant = new Date()): Montage {
  return { id: crypto.randomUUID(), nom, plans: [], legendes: false, boucle: false, creeLe: maintenant.toISOString() };
}

export function nouveauPlan(f: { famille: Famille; cibleId: string; nom: string }, video: boolean, tableau: Tableau = 'derive'): PlanMontage {
  return { id: crypto.randomUUID(), ...f, sorte: video ? 'video' : 'photo', tableau, duree: DUREE_PHOTO, fois: 2 };
}

/** La durée d'un tour de vidéo : sa longueur, moins le fondu quand elle boucle en fondu. */
export function dureeTour(v: Pick<VideoFiche, 'images' | 'fps' | 'boucle' | 'fondu'>): number {
  const n = v.images.length;
  if (v.boucle !== 'fondue') return n / v.fps;
  const d = Math.max(1, Math.min(Math.floor(n / 2), Math.round(v.fondu * v.fps)));
  return (n - d) / v.fps;
}

/** Combien de secondes dure un plan (une vidéo inconnue compte comme une photo). */
export function dureePlan(p: PlanMontage, video?: Pick<VideoFiche, 'images' | 'fps' | 'boucle' | 'fondu'>): number {
  return p.sorte === 'video' && video ? dureeTour(video) * p.fois : p.duree;
}

export const dureeMontage = (m: Montage, videos: Map<string, VideoFiche>) =>
  m.plans.reduce((s, p) => s + dureePlan(p, videos.get(`${p.famille}:${p.cibleId}`)), 0);

/** Déplacer un plan d'une place (−1 : plus tôt, +1 : plus tard). */
export function deplacer(plans: PlanMontage[], id: string, sens: -1 | 1): PlanMontage[] {
  const i = plans.findIndex((p) => p.id === id);
  const j = i + sens;
  if (i < 0 || j < 0 || j >= plans.length) return plans;
  const r = [...plans];
  [r[i], r[j]] = [r[j]!, r[i]!];
  return r;
}

export async function listerMontages(db: BaseQuete): Promise<Montage[]> {
  return (await db.montages.toArray()).sort((a, b) => a.creeLe.localeCompare(b.creeLe));
}
export const enregistrerMontage = (db: BaseQuete, m: Montage) => db.montages.put(m);
export const effacerMontage = (db: BaseQuete, id: string) => db.montages.delete(id);
