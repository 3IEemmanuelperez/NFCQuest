// 6.81 : les intérieurs des véhicules, tous steampunk (du bois, du laiton, du cuir). On y passe de point de vue
// en point de vue (‹ ›), on tourne la tête, et l'on sort la longue-vue (×2, ×4, ×6). Rien que de la première
// personne, comme dans un donjon. Ici, les données : quel intérieur pour quel véhicule, et ses points de vue.

/** Les intérieurs génériques (6.93 : et la gondole du Questafière, à lui seul). */
export type TypeInterieur = 'dirigeable' | 'questafiere' | 'montgolfiere' | 'avion' | 'navire' | 'spatial';
export const TYPES_INTERIEUR: TypeInterieur[] = ['dirigeable', 'questafiere', 'montgolfiere', 'avion', 'navire', 'spatial'];

/** Un point de vue : où l'on se tient (en mètres, dans le repère du véhicule : x vers l'avant, y vers le haut,
 * z vers tribord), vers où l'on regarde en arrivant (0 : l'avant ; + : vers tribord), et son étage. */
export interface PointDeVue {
  id: string;
  pos: [number, number, number];
  regard: number;
  /** Un peu vers le bas (négatif) ou le haut, en arrivant. */
  site?: number;
  niveau: number;
}

const D = Math.PI / 2;
/** La hauteur des yeux, debout, et assis. */
export const OEIL = 1.65;
const ASSIS = 1.25;

export const POINTS_DE_VUE: Record<TypeInterieur, PointDeVue[]> = {
  // La gondole sous l'enveloppe : la passerelle devant, le salon au milieu, le fumoir à l'arrière ; un escalier
  // en colimaçon monte à la galerie, dans l'enveloppe, entre les membrures.
  dirigeable: [
    { id: 'pilotage', pos: [5.2, OEIL, 0], regard: 0, site: -0.12, niveau: 0 },
    { id: 'proue', pos: [7.6, OEIL, 0.6], regard: 0, site: -0.3, niveau: 0 },
    { id: 'babord', pos: [0.8, OEIL, -0.2], regard: -D, site: -0.15, niveau: 0 },
    { id: 'tribord', pos: [-0.8, OEIL, 0.2], regard: D, site: -0.15, niveau: 0 },
    { id: 'poupe', pos: [-5.6, OEIL, 0], regard: Math.PI, site: -0.15, niveau: 0 },
    { id: 'escalier', pos: [-0.6, OEIL, 0], regard: -2.6, niveau: 0 },
    { id: 'galerie', pos: [0, 3.4 + OEIL, 0], regard: D, site: -0.05, niveau: 1 },
  ],
  // 6.93 : la gondole du Questafière, toute en courbes et en verre ; la bulle de proue et son belvédère.
  questafiere: [
    { id: 'pilotage', pos: [2.5, OEIL, 0], regard: 0, site: -0.1, niveau: 0 },
    { id: 'belvedere', pos: [4.8, ASSIS, 0], regard: 0, site: -0.3, niveau: 0 },
    { id: 'babord', pos: [-0.6, OEIL, 0.5], regard: -D, site: -0.1, niveau: 0 },
    { id: 'tribord', pos: [0.6, OEIL, -0.5], regard: D, site: -0.1, niveau: 0 },
    { id: 'salon', pos: [-4.8, OEIL, 0], regard: 0, site: -0.06, niveau: 0 },
    { id: 'poupe', pos: [-3.2, OEIL, 0], regard: Math.PI, site: 0.02, niveau: 0 },
  ],
  // La nacelle d'osier, à ciel ouvert : le brûleur au-dessus, l'enveloppe tout en haut.
  montgolfiere: [
    { id: 'avant', pos: [-0.3, OEIL, 0], regard: 0, site: -0.25, niveau: 0 },
    { id: 'babord', pos: [0, OEIL, -0.3], regard: -D, site: -0.3, niveau: 0 },
    { id: 'arriere', pos: [0.3, OEIL, 0], regard: Math.PI, site: -0.25, niveau: 0 },
    { id: 'tribord', pos: [0, OEIL, 0.3], regard: D, site: -0.3, niveau: 0 },
    { id: 'bruleur', pos: [0, OEIL, 0], regard: 0, site: 1.25, niveau: 0 },
  ],
  // Le poste de pilotage, puis la cabine des passagers, ses fauteuils de cuir et ses hublots.
  avion: [
    { id: 'pilotage', pos: [3.3, 1.55, 0], regard: 0, site: -0.1, niveau: 0 },
    { id: 'babord', pos: [0.4, ASSIS, -0.55], regard: -D + 0.2, site: -0.2, niveau: 0 },
    { id: 'tribord', pos: [-1.2, ASSIS, 0.55], regard: D - 0.2, site: -0.2, niveau: 0 },
    { id: 'cabine', pos: [-3.6, 1.6, 0], regard: 0, site: -0.05, niveau: 0 },
    { id: 'arriere', pos: [-3.2, 1.6, 0], regard: Math.PI, site: -0.1, niveau: 0 },
  ],
  // Le pont : la barre sur la dunette, la proue, les deux bords, le couronnement ; l'échelle descend à la
  // chambre du capitaine, sous la dunette, avec ses grandes fenêtres sur la mer.
  navire: [
    { id: 'barre', pos: [-7.2, 2.4 + OEIL, 0], regard: 0, site: -0.12, niveau: 1 },
    { id: 'proue', pos: [9.6, 1.2 + OEIL, 0.9], regard: -0.15, site: -0.15, niveau: 0 },
    { id: 'babord', pos: [1.5, OEIL, -1.4], regard: -D, site: -0.2, niveau: 0 },
    { id: 'tribord', pos: [-1.5, OEIL, 1.4], regard: D, site: -0.2, niveau: 0 },
    { id: 'poupe', pos: [-10.2, 2.4 + OEIL, 0], regard: Math.PI, site: -0.2, niveau: 1 },
    { id: 'escalier', pos: [-3.4, OEIL, 0.9], regard: Math.PI - 0.4, site: -0.2, niveau: 0 },
    { id: 'cabine', pos: [-7.4, -0.3 + OEIL, 0], regard: Math.PI, site: -0.05, niveau: -1 },
  ],
  // La passerelle : le fauteuil du capitaine face à la grande verrière, la barre, les postes de chaque bord ;
  // l'escalier monte à l'observatoire, sous une coupole de verre.
  spatial: [
    { id: 'fauteuil', pos: [-1.4, ASSIS + 0.25, 0], regard: 0, site: -0.05, niveau: 0 },
    { id: 'barre', pos: [2.6, OEIL, 0], regard: 0, site: -0.15, niveau: 0 },
    { id: 'babord', pos: [0, OEIL, -0.7], regard: -D, site: -0.1, niveau: 0 },
    { id: 'tribord', pos: [0, OEIL, 0.7], regard: D, site: -0.1, niveau: 0 },
    { id: 'arriere', pos: [3.2, OEIL, 0], regard: Math.PI, site: -0.05, niveau: 0 },
    { id: 'escalier', pos: [-2.4, OEIL, 1.3], regard: Math.PI - 0.6, niveau: 0 },
    { id: 'observatoire', pos: [-4.6, 3.2 + OEIL, 0], regard: 0, site: 0.35, niveau: 1 },
  ],
};

/** La longue-vue : ses grossissements. */
export const ZOOMS = [2, 4, 6] as const;
/** L'angle de vue de nos yeux, et dans la longue-vue (en radians, à la verticale). */
export const CHAMP = (64 * Math.PI) / 180;
export const champ = (zoom: number) => 2 * Math.atan(Math.tan(CHAMP / 2) / Math.max(1, zoom));

/** Jusqu'où l'on penche la tête (vers le bas, vers le haut). */
export const SITE_MIN = -1.2;
export const SITE_MAX = 1.35;
export const borneSite = (s: number) => Math.max(SITE_MIN, Math.min(SITE_MAX, s));

/** Quel intérieur pour quel véhicule (la montgolfière a sa nacelle ; les vaisseaux, leur passerelle). */
export function interieurDe(appareil: 'zep' | 'avion' | 'navire', style?: string): TypeInterieur {
  if (appareil === 'avion') return 'avion';
  if (appareil === 'navire') return 'navire';
  if (style === 'montgolfiere') return 'montgolfiere';
  if (style === 'steampunk') return 'questafiere';
  if (style === 'questerprise' || style === 'etoiles' || style === 'ombres') return 'spatial';
  return 'dirigeable';
}

/** Le point de vue suivant (ou précédent), en boucle. */
export const pointSuivant = (type: TypeInterieur, i: number, pas: number) => {
  const n = POINTS_DE_VUE[type].length;
  return (((i + pas) % n) + n) % n;
};

/** Le regard (vecteur unitaire, repère du véhicule) pour une tête tournée de `yaw` et penchée de `site`. */
export function directionRegard(yaw: number, site: number): [number, number, number] {
  const c = Math.cos(site);
  return [c * Math.cos(yaw), Math.sin(site), c * Math.sin(yaw)];
}

/** Du repère du véhicule au monde : l'avant `f`, le haut (0, 1, 0), et tribord `r`, au sol. */
export function versMonde(local: [number, number, number], f: [number, number], r: [number, number]): [number, number, number] {
  return [f[0] * local[0] + r[0] * local[2], local[1], f[1] * local[0] + r[1] * local[2]];
}
