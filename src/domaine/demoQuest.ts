// 6.35 : le Démo Quest effect, le calcul pur : les barres de raster (la palette 16 couleurs des machines
// 8 bits, mesurée), la hauteur des bordures, la marche du texte qui défile.

/** Les seize couleurs, telles qu'on les mesure couramment sur un écran de l'époque. */
export const PALETTE_8BITS = {
  noir: '#000000',
  blanc: '#ffffff',
  rouge: '#68372b',
  cyan: '#70a4b2',
  violet: '#6f3d86',
  vert: '#588d43',
  bleu: '#352879',
  jaune: '#b8c76f',
  orange: '#6f4f25',
  brun: '#433900',
  rougeClair: '#9a6759',
  grisFonce: '#444444',
  gris: '#6c6c6c',
  vertClair: '#9ad284',
  bleuClair: '#6c5eb5',
  grisClair: '#959595',
} as const;

const P = PALETTE_8BITS;
/** Les barres : chacune monte vers le blanc et redescend, une couleur par ligne. */
export const BARRES_RASTER: string[][] = [
  [P.bleu, P.bleuClair, P.cyan, P.blanc, P.cyan, P.bleuClair, P.bleu],
  [P.brun, P.rouge, P.rougeClair, P.blanc, P.rougeClair, P.rouge, P.brun],
  [P.grisFonce, P.vert, P.vertClair, P.blanc, P.vertClair, P.vert, P.grisFonce],
  [P.brun, P.orange, P.jaune, P.blanc, P.jaune, P.orange, P.brun],
  [P.bleu, P.violet, P.bleuClair, P.blanc, P.bleuClair, P.violet, P.bleu],
];

/** La hauteur d'une bordure (13 % du côté le plus long, au moins 48 px) et la taille d'une ligne de balayage. */
export function bandeDemo(w: number, h: number): { haut: number; px: number } {
  const haut = Math.max(48, Math.round(Math.max(w, h) * 0.13));
  const px = Math.max(2, Math.round(haut / 48));
  return { haut, px };
}

/** Le texte avance de 30 pixels d'origine par seconde ; il reprend au début après sa longueur. */
export const VITESSE_SCROLL = 30;
export function positionScroll(t: number, longueur: number, echelle: number): number {
  if (longueur <= 0) return 0;
  return (t * VITESSE_SCROLL * echelle) % longueur;
}
