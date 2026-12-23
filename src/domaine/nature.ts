// 6.57 : le donjon Nature (en Bêta), d'après le Horizon Engine d'Emmanuel sur le PicoCalc : une carte de hauteurs,
// vue à la première personne par lancer de rayons (le relief devant, les collines et les montagnes derrière).
// On part d'un point A et l'on va chercher, au loin, le point B : une tour où brûle un feu. Le relief est tiré au
// hasard à chaque nouveau donjon (déplacement du point milieu, « diamant-carré »), ou lu dans un fichier CSV.
import type { Hasard } from './hasard';

/** Les seuils d'altitude (0 à 255), comme sur le PicoCalc : l'eau, les basses terres, les collines, la roche. */
export const EAU = 55;
export const BAS = 100;
export const MOYEN = 170;
export const ROC = 215;
/** Une case de la carte vaut 20 mètres. */
export const METRES_PAR_CASE = 20;
/** Arrivé au feu : à moins d'une case et demie. */
export const RAYON_ARRIVEE = 1.5;
/** Un pas : une case ; un tour : un douzième de cercle (30°), pour bien regarder le paysage. */
export const PAS = 1;
export const TOUR = Math.PI / 6;
/** Les tailles d'une carte au hasard : petite (65 × 65) et grande (129 × 129). */
export const TAILLES_NATURE = [65, 129] as const;

export interface Point {
  x: number;
  y: number;
}

export interface Nature {
  /** Le côté de la carte, en cases. */
  n: number;
  /** Les hauteurs, ligne par ligne (n × n valeurs de 0 à 255). */
  hm: number[];
  a: Point;
  b: Point;
  /** La position du héros (au centre des cases : x + 0,5) et sa direction (en radians, 0 = vers l'est). */
  px: number;
  py: number;
  dir: number;
  /** Le feu est atteint. */
  arrive?: boolean;
}

// ---------------------------------------------------------------- le relief

/** Un relief au hasard : diamant-carré sur un côté 2^k + 1, puis lissé et étalé de 0 à 255. */
export function genererRelief(n: number, h: Hasard, rugosite = 0.58): number[] {
  const g = new Float64Array(n * n);
  const at = (x: number, y: number) => g[y * n + x]!;
  const set = (x: number, y: number, v: number) => (g[y * n + x] = v);
  const r = () => h() * 2 - 1;
  set(0, 0, r());
  set(n - 1, 0, r());
  set(0, n - 1, r());
  set(n - 1, n - 1, r());
  let amp = 1;
  for (let pas = n - 1; pas > 1; pas >>= 1) {
    const m = pas >> 1;
    // Diamant : le centre de chaque carré.
    for (let y = m; y < n; y += pas)
      for (let x = m; x < n; x += pas) set(x, y, (at(x - m, y - m) + at(x + m, y - m) + at(x - m, y + m) + at(x + m, y + m)) / 4 + r() * amp);
    // Carré : le milieu de chaque arête.
    for (let y = 0; y < n; y += m)
      for (let x = (y / m) % 2 ? 0 : m; x < n; x += pas) {
        let s = 0;
        let k = 0;
        for (const [dx, dy] of [[-m, 0], [m, 0], [0, -m], [0, m]] as const) {
          const a = x + dx;
          const b = y + dy;
          if (a >= 0 && b >= 0 && a < n && b < n) {
            s += at(a, b);
            k++;
          }
        }
        set(x, y, s / k + r() * amp);
      }
    amp *= rugosite;
  }
  // Un lissage léger : des pentes qu'on peut gravir.
  const l = new Float64Array(n * n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let s = 0;
      let k = 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const a = x + dx;
          const b = y + dy;
          if (a >= 0 && b >= 0 && a < n && b < n) {
            s += at(a, b) * (dx || dy ? 1 : 2);
            k += dx || dy ? 1 : 2;
          }
        }
      l[y * n + x] = s / k;
    }
  let min = Infinity;
  let max = -Infinity;
  for (const v of l) {
    min = Math.min(min, v);
    max = Math.max(max, v);
  }
  // Une courbe douce : plus de basses terres et de collines, des sommets plus rares.
  return Array.from(l, (v) => Math.round(255 * Math.pow((v - min) / (max - min || 1), 1.25)));
}

/**
 * Une carte de hauteurs lue dans un CSV : des nombres de 0 à 255 séparés par des virgules, des points-virgules,
 * des espaces ou des retours à la ligne (n lignes de n valeurs, ou n × n lignes d'une valeur, comme les hm65x65).
 */
export function lireHauteurs(texte: string): { n: number; hm: number[] } {
  const v = texte
    .split(/[\s,;]+/)
    .filter(Boolean)
    .map(Number)
    .filter((x) => Number.isFinite(x));
  const n = Math.floor(Math.sqrt(v.length));
  if (n < 9) throw new Error('relief trop petit');
  if (n > 257) throw new Error('relief trop grand');
  return { n, hm: v.slice(0, n * n).map((x) => Math.max(0, Math.min(255, Math.round(x)))) };
}

/** La hauteur d'une case (les bords prolongent la carte). */
export const hauteurCase = (hm: number[], n: number, x: number, y: number) => hm[Math.max(0, Math.min(n - 1, y)) * n + Math.max(0, Math.min(n - 1, x))]!;

/** La hauteur en un point quelconque, entre quatre cases. */
export function hauteurEn(hm: number[], n: number, x: number, y: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const a = hauteurCase(hm, n, x0, y0);
  const b = hauteurCase(hm, n, x0 + 1, y0);
  const c = hauteurCase(hm, n, x0, y0 + 1);
  const d = hauteurCase(hm, n, x0 + 1, y0 + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

/** Ce qui arrête la marche : l'eau, la roche des sommets, le bord du monde. */
export type Obstacle = 'eau' | 'roc' | 'bord';
export function obstacleEn(hm: number[], n: number, x: number, y: number): Obstacle | undefined {
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  if (cx < 1 || cy < 1 || cx > n - 2 || cy > n - 2) return 'bord';
  const v = hauteurCase(hm, n, cx, cy);
  if (v <= EAU) return 'eau';
  if (v >= ROC) return 'roc';
  return undefined;
}

/** Les distances en pas (4 voisins) depuis une case, sur les cases praticables ; −1 : hors d'atteinte. */
export function distancesNature(hm: number[], n: number, depart: Point): Int32Array {
  const d = new Int32Array(n * n).fill(-1);
  const i0 = depart.y * n + depart.x;
  d[i0] = 0;
  const file = [i0];
  for (let k = 0; k < file.length; k++) {
    const i = file[k]!;
    const x = i % n;
    const y = (i - x) / n;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const a = x + dx;
      const b = y + dy;
      const j = b * n + a;
      if (obstacleEn(hm, n, a + 0.5, b + 0.5) || d[j]! >= 0) continue;
      d[j] = d[i]! + 1;
      file.push(j);
    }
  }
  return d;
}

/**
 * Les points A et B : A sur une case praticable près d'un bord, B loin de A et joignable à pied (parmi les
 * plus lointaines). Rien si la carte n'offre pas assez de terre ferme d'un seul tenant.
 */
export function placerAB(hm: number[], n: number, h: Hasard): { a: Point; b: Point } | undefined {
  const libres: Point[] = [];
  const marge = Math.max(2, Math.floor(n / 10));
  for (let y = 1; y < n - 1; y++)
    for (let x = 1; x < n - 1; x++) if (!obstacleEn(hm, n, x + 0.5, y + 0.5) && (x < marge || y < marge || x >= n - marge || y >= n - marge)) libres.push({ x, y });
  for (let essai = 0; essai < 12 && libres.length; essai++) {
    const a = libres[Math.floor(h() * libres.length)]!;
    const d = distancesNature(hm, n, a);
    const joignables: [number, number][] = [];
    d.forEach((v, i) => v > 0 && joignables.push([i, v]));
    if (joignables.length < n * 2) continue;
    joignables.sort((p, q) => q[1] - p[1]);
    const loin = joignables.slice(0, Math.max(1, Math.floor(joignables.length * 0.08)));
    const [i, v] = loin[Math.floor(h() * loin.length)]!;
    if (v < n * 0.6) continue;
    return { a, b: { x: i % n, y: Math.floor(i / n) } };
  }
  return undefined;
}

/** Une nature neuve : un relief au hasard (on retire tant que A et B ne se trouvent pas), ou celui d'un fichier. */
export function nouvelleNature(h: Hasard, n: number, hm?: number[]): Nature | undefined {
  for (let essai = 0; essai < (hm ? 1 : 20); essai++) {
    const relief = hm ?? genererRelief(n, h);
    const ab = placerAB(relief, n, h);
    if (!ab) continue;
    const { a, b } = ab;
    return { n, hm: relief, a, b, px: a.x + 0.5, py: a.y + 0.5, dir: Math.atan2(b.y - a.y, b.x - a.x) };
  }
  return undefined;
}

// ---------------------------------------------------------------- la marche

export type GesteNature = 'avancer' | 'reculer' | 'gauche' | 'droite' | 'pas-gauche' | 'pas-droite';

const tourner = (a: number) => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);

/** Un geste : un pas (une case) ou un douzième de tour. Le pas s'arrête devant l'eau, la roche ou le bord. */
export function marcher(nat: Nature, g: GesteNature): { nat: Nature; obstacle?: Obstacle; pas: boolean } {
  if (g === 'gauche' || g === 'droite') return { nat: { ...nat, dir: tourner(nat.dir + (g === 'gauche' ? -TOUR : TOUR)) }, pas: false };
  const angle = nat.dir + (g === 'reculer' ? Math.PI : g === 'pas-gauche' ? -Math.PI / 2 : g === 'pas-droite' ? Math.PI / 2 : 0);
  const x = nat.px + Math.cos(angle) * PAS;
  const y = nat.py + Math.sin(angle) * PAS;
  // Le milieu du pas aussi : on ne saute pas par-dessus un ruisseau d'une case.
  const o = obstacleEn(nat.hm, nat.n, (nat.px + x) / 2, (nat.py + y) / 2) ?? obstacleEn(nat.hm, nat.n, x, y);
  if (o) return { nat, obstacle: o, pas: false };
  const arrive = nat.arrive || Math.hypot(x - (nat.b.x + 0.5), y - (nat.b.y + 0.5)) <= RAYON_ARRIVEE;
  return { nat: { ...nat, px: x, py: y, ...(arrive ? { arrive: true } : {}) }, pas: true };
}

/** La distance jusqu'au feu, en mètres. */
export const distanceAuFeu = (nat: Nature) => Math.round(Math.hypot(nat.b.x + 0.5 - nat.px, nat.b.y + 0.5 - nat.py) * METRES_PAR_CASE);

/** L'angle du feu par rapport au regard, de −π à π (0 : droit devant ; positif : sur la droite). */
export function angleDuFeu(nat: Pick<Nature, 'px' | 'py' | 'dir' | 'b'>): number {
  const a = Math.atan2(nat.b.y + 0.5 - nat.py, nat.b.x + 0.5 - nat.px) - nat.dir;
  return Math.atan2(Math.sin(a), Math.cos(a));
}

/** Le relief en CSV (n lignes de n valeurs), pour le partager ou le reprendre. */
export const hauteursVersCsv = (nat: Pick<Nature, 'n' | 'hm'>) =>
  Array.from({ length: nat.n }, (_, y) => nat.hm.slice(y * nat.n, (y + 1) * nat.n).join(',')).join('\n') + '\n';
