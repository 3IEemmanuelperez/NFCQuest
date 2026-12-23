// 6.37 : le HUB effect, la mise en scène. Derrière, l'image filtrée glisse lentement, en plein cadre ;
// devant, un plan noir percé de cases (des masques), qui s'ouvrent une à une puis se referment, et à travers
// lesquelles on voit l'image. Ici, le calcul pur : les mises en page des cases et leur ouverture dans le temps.

export type Point = [number, number];
/** Une case : son contour (de 0 à 1 sur la largeur et la hauteur), et d'où elle s'ouvre. */
export interface Case {
  contour: Point[];
  depuis: 'gauche' | 'droite' | 'haut' | 'bas';
}

/** Les mises en page, comme des planches de bande dessinée aux cases penchées. */
export const MISES_EN_PAGE: Case[][] = [
  // Une grande case penchée.
  [{ contour: [[0.07, 0.15], [0.94, 0.09], [0.91, 0.86], [0.05, 0.8]], depuis: 'gauche' }],
  // Deux cases qui se répondent.
  [
    { contour: [[0.06, 0.09], [0.7, 0.09], [0.62, 0.52], [0.06, 0.52]], depuis: 'gauche' },
    { contour: [[0.38, 0.57], [0.94, 0.49], [0.94, 0.91], [0.3, 0.91]], depuis: 'droite' },
  ],
  // Trois bandes obliques.
  [
    { contour: [[0.04, 0.1], [0.96, 0.06], [0.96, 0.3], [0.04, 0.34]], depuis: 'gauche' },
    { contour: [[0.04, 0.4], [0.96, 0.36], [0.96, 0.6], [0.04, 0.64]], depuis: 'droite' },
    { contour: [[0.04, 0.7], [0.96, 0.66], [0.96, 0.9], [0.04, 0.94]], depuis: 'gauche' },
  ],
  // Une grande case et un médaillon.
  [
    { contour: [[0.05, 0.06], [0.95, 0.06], [0.95, 0.62], [0.05, 0.7]], depuis: 'haut' },
    { contour: [[0.52, 0.69], [0.93, 0.66], [0.94, 0.94], [0.5, 0.94]], depuis: 'droite' },
  ],
  // Deux colonnes penchées.
  [
    { contour: [[0.06, 0.08], [0.47, 0.08], [0.41, 0.92], [0.06, 0.92]], depuis: 'haut' },
    { contour: [[0.53, 0.08], [0.94, 0.08], [0.94, 0.92], [0.47, 0.92]], depuis: 'bas' },
  ],
];

/** La mise en page du plan de rang `k` : tour à tour. */
export const miseEnPage = (k: number) => MISES_EN_PAGE[k % MISES_EN_PAGE.length]!;

export const HUB = { ouverture: 0.75, decalage: 0.22, fermeture: 0.6 };

const borne = (x: number) => Math.max(0, Math.min(1, x));
/** Une ouverture qui part vite et se pose en douceur. */
const sortie = (x: number) => 1 - (1 - borne(x)) ** 3;

/** Combien la case `i` est ouverte (0 → 1) au temps `t` d'un plan de `d` secondes. */
export function ouvertureCase(i: number, n: number, t: number, d: number): number {
  const ouvre = sortie((t - i * HUB.decalage) / HUB.ouverture);
  // On referme dans l'ordre inverse, juste avant la fin du plan.
  const debutFermeture = d - HUB.fermeture - (n - 1 - i) * 0.12;
  const ferme = d > 2 * HUB.ouverture ? sortie((t - debutFermeture) / HUB.fermeture) : 0;
  return borne(ouvre - ferme);
}

/** Le contour d'une case ouverte à `e` : elle se déplie depuis son côté de départ. */
export function contourOuvert(c: Case, e: number): Point[] {
  const xs = c.contour.map((p) => p[0]);
  const ys = c.contour.map((p) => p[1]);
  const ancre = { gauche: Math.min(...xs), droite: Math.max(...xs), haut: Math.min(...ys), bas: Math.max(...ys) }[c.depuis];
  const enX = c.depuis === 'gauche' || c.depuis === 'droite';
  return c.contour.map(([x, y]) => (enX ? [ancre + (x - ancre) * e, y] : [x, ancre + (y - ancre) * e]));
}

/** Le lent glissement de l'image derrière les cases : un zoom qui avance et une dérive en diagonale. */
export function glissement(u: number, k: number): { s: number; dx: number; dy: number } {
  const sens = k % 2 ? -1 : 1;
  const v = borne(u);
  return { s: 1.12 + 0.1 * v, dx: sens * (-0.035 + 0.07 * v), dy: -0.02 + 0.04 * v };
}
