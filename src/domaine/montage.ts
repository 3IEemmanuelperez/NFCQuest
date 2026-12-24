// 6.32 : le banc de montage. Un montage enchaîne des plans : des photos, chacune dans un tableau du
// Songe et pour quelques secondes, et des courtes vidéos, chacune jouée un certain nombre de tours.
// On les range, on les réordonne, on les rejoue en plein écran. C'est privé : rien ne sort du téléphone
// (sauf dans la sauvegarde).
import type { Bandes, Effet } from './effets';
import type { BaseQuete } from '../donnees/base';
import type { Famille } from './images';
import type { Tableau } from './songe';
import type { Transition } from './transitions';
import type { SousTitre } from './sousTitres';
import type { VideoFiche } from './videos';
import { depuisBase64, versBase64 } from './photos';

/** 6.33 : comment deux médias se partagent un plan. */
export type Decoupe = 'diagonale' | 'antidiagonale' | 'verticale' | 'horizontale';
export const DECOUPES: Decoupe[] = ['diagonale', 'antidiagonale', 'verticale', 'horizontale'];

/** Un média : une photo ou une vidéo d'une fiche. */
export interface MediaPlan {
  famille: Famille;
  cibleId: string;
  nom: string;
  sorte: 'photo' | 'video';
}

/**
 * Les deux masques d'une découpe (en %, pour clip-path), et la ligne de la coupe (x1 y1 x2 y2, en %).
 * - diagonale : du coin haut gauche au coin bas droit ; antidiagonale : de haut droit à bas gauche ;
 * - verticale : séparés par le milieu, dans la hauteur (gauche | droite) ;
 * - horizontale : séparés en deux dans la largeur (haut / bas).
 */
export function masques(d: Decoupe): { a: string; b: string; ligne: [number, number, number, number] } {
  switch (d) {
    case 'diagonale':
      return { a: 'polygon(0 0, 100% 0, 100% 100%)', b: 'polygon(0 0, 100% 100%, 0 100%)', ligne: [0, 0, 100, 100] };
    case 'antidiagonale':
      return { a: 'polygon(0 0, 100% 0, 0 100%)', b: 'polygon(100% 0, 100% 100%, 0 100%)', ligne: [100, 0, 0, 100] };
    case 'verticale':
      return { a: 'polygon(0 0, 50% 0, 50% 100%, 0 100%)', b: 'polygon(50% 0, 100% 0, 100% 100%, 50% 100%)', ligne: [50, 0, 50, 100] };
    default:
      return { a: 'polygon(0 0, 100% 0, 100% 50%, 0 50%)', b: 'polygon(0 50%, 100% 50%, 100% 100%, 0 100%)', ligne: [0, 50, 100, 50] };
  }
}

/** 'neon' : le HUB effect ; 'demo' (6.35) : le Démo Quest effect. */
export type Filtre = 'aucun' | 'neon' | 'demo';

/** La musique d'un montage : un MP3 (ou tout son que le téléphone sait lire). */
export interface Musique {
  nom: string;
  type: string;
  donnees: ArrayBuffer;
}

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
  /** 6.33 : un second média sur le même plan, et la découpe qui les partage. */
  second?: MediaPlan;
  decoupe?: Decoupe;
  /** 6.33 : le filtre « HUB effect » (nom voulu par Emmanuel ; pas d’explication à l’écran). */
  filtre?: Filtre;
  /** 6.64 : les effets que l'on combine (cinéma muet, noir et blanc, Polaroïd, vignette). */
  effets?: Effet[];
  /** 6.72 : des bandes noires sur les bords, chacune la sienne (en fractions du cadre). */
  bandes?: Bandes;
  /** 6.35 : le texte qui défile dans la bordure du Démo Quest effect. */
  scroll?: string;
  /** 6.46 : la transition d'entrée (au début du plan) et celle de sortie (à la fin). Aucune par défaut. */
  entree?: Transition;
  sortie?: Transition;
  /** 6.51 : les sous-titres du plan, posés sur sa ligne de temps. */
  sousTitres?: SousTitre[];
  /** 6.53 : un combat vivant rejoué : l'action, en surimpression ; `carton` : un plan sans média, l'action seule. */
  action?: string[];
  carton?: boolean;
}

export interface Montage {
  id: string;
  nom: string;
  plans: PlanMontage[];
  /** Le nom de chaque plan, discret, en bas. */
  legendes: boolean;
  /** À la fin, on recommence. */
  boucle: boolean;
  /** 6.33 : la musique qui accompagne la projection. */
  musique?: Musique;
  /** 6.34 : le carton du début (« Présenté par… »), posé sur le premier plan. */
  generique?: LigneGenerique[];
  creeLe: string;
}

/** 6.34 : une ligne du carton : le rôle (libre) et le nom. */
export interface LigneGenerique {
  role: string;
  nom: string;
}

/** Les lignes qu'on montre : celles qui ont un nom. */
export const lignesDuGenerique = (m: Pick<Montage, 'generique'>): LigneGenerique[] =>
  (m.generique ?? []).map((l) => ({ role: l.role.trim(), nom: l.nom.trim() })).filter((l) => l.nom);

/**
 * 6.34 : le temps qu'il faut au carton : une entrée, chaque ligne qui apparaît lentement et qu'on lit,
 * puis un temps pour finir de lire. Zéro sans carton.
 */
export const GENERIQUE = { entree: 0.8, parLigne: 2.4, lecture: 3.6 };
export function dureeGenerique(n: number): number {
  return n ? GENERIQUE.entree + n * GENERIQUE.parLigne + GENERIQUE.lecture : 0;
}

export interface MontageSauvegarde extends Omit<Montage, 'musique'> {
  musique?: Omit<Musique, 'donnees'> & { base64: string };
}
export const montageVersSauvegarde = ({ musique, ...m }: Montage): MontageSauvegarde => ({
  ...m,
  ...(musique ? { musique: { nom: musique.nom, type: musique.type, base64: versBase64(musique.donnees) } } : {}),
});
export const montageDepuisSauvegarde = ({ musique, ...m }: MontageSauvegarde): Montage => ({
  ...m,
  ...(musique ? { musique: { nom: musique.nom, type: musique.type, donnees: depuisBase64(musique.base64) } } : {}),
});

/** La couleur franche du filtre pour le plan de rang `i` : tour à tour. */
export const couleurDuPlan = (i: number) => i % 6;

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

/** 6.34 : la durée du plan de rang `i` dans le montage : le premier tient le temps de lire le carton. */
export function dureeDansMontage(m: Montage, i: number, video?: Pick<VideoFiche, 'images' | 'fps' | 'boucle' | 'fondu'>): number {
  const d = dureePlan(m.plans[i]!, video);
  return i === 0 ? Math.max(d, dureeGenerique(lignesDuGenerique(m).length)) : d;
}

export const dureeMontage = (m: Montage, videos: Map<string, VideoFiche>) =>
  m.plans.reduce((s, p, i) => s + dureeDansMontage(m, i, videos.get(`${p.famille}:${p.cibleId}`)), 0);

/** Déplacer un plan d'une place (−1 : plus tôt, +1 : plus tard). */
export function deplacer(plans: PlanMontage[], id: string, sens: -1 | 1): PlanMontage[] {
  const i = plans.findIndex((p) => p.id === id);
  const j = i + sens;
  if (i < 0 || j < 0 || j >= plans.length) return plans;
  const r = [...plans];
  [r[i], r[j]] = [r[j]!, r[i]!];
  return r;
}

// ---------------------------------------------------------------- 6.49 : couper, copier, coller

/** Les plans choisis, dans l'ordre du montage (pas dans l'ordre où on les a touchés). */
export const plansChoisis = (plans: PlanMontage[], ids: ReadonlySet<string>): PlanMontage[] => plans.filter((p) => ids.has(p.id));

/** Couper : les plans choisis partent dans le presse-papiers ; le montage garde le reste. */
export function couperPlans(plans: PlanMontage[], ids: ReadonlySet<string>): { reste: PlanMontage[]; presse: PlanMontage[] } {
  return { reste: plans.filter((p) => !ids.has(p.id)), presse: plansChoisis(plans, ids) };
}

/**
 * Coller : une copie fraîche de chaque plan du presse-papiers (nouvel identifiant, tout le reste à l'identique :
 * durée, découpe, filtre, texte, transitions), insérée après le plan de rang `apres` (−1 : tout au début).
 */
export function collerPlans(plans: PlanMontage[], presse: PlanMontage[], apres: number, nouvelId: () => string = () => crypto.randomUUID()): PlanMontage[] {
  const copies = presse.map((p) => ({ ...structuredClone(p), id: nouvelId() }));
  const i = Math.max(0, Math.min(plans.length, apres + 1));
  return [...plans.slice(0, i), ...copies, ...plans.slice(i)];
}

export async function listerMontages(db: BaseQuete): Promise<Montage[]> {
  return (await db.montages.toArray()).sort((a, b) => a.creeLe.localeCompare(b.creeLe));
}
export const enregistrerMontage = (db: BaseQuete, m: Montage) => db.montages.put(m);
export const effacerMontage = (db: BaseQuete, id: string) => db.montages.delete(id);
